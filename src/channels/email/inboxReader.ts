import { sql } from 'kysely';
import { withTenantTx, lockConversation, type Db, type Tx } from '../../db/client.js';
import { billingHeld } from '../../db/billing.js';
import { liveMailAccount, markInboxRead, markMailAccountNeedsAttention } from '../../db/mailAccounts.js';
import { ensureConversation } from '../../db/channels.js';
import { recordConsent } from '../../db/contacts.js';
import { decryptSecret } from '../../security/credentials.js';
import { refreshAccessToken, type OAuthClients, type OAuthFetch } from '../../connectors/oauth.js';
import { readGmailMessage, type GmailMessage, type ReadMail } from './gmailMessage.js';
import type { BusinessId, ConversationId } from '../../core/types/ids.js';
import { tenantRepos } from '../../db/repos.js';
import { handToPerson } from '../../pipeline/received.js';
import { senderConfirmed, GMAIL_AUTHSERV } from './senderAuth.js';

/**
 * E1 — SHE READS THE INBOX, once a minute, for a mailbox whose owner granted it.
 *
 * Until now a buyer's e-mail landed in the owner's Gmail unread by this
 * product. This asks Google for what arrived since the last look, records each
 * mail as a message on the buyer's e-mail conversation — the same rows a
 * webhook writes — and queues the same turn a WhatsApp message gets. Her answer
 * then leaves through the same mailbox, "Re:" what he wrote.
 *
 * WHAT IS NEVER ANSWERED: her own mail (the mailbox's address and its
 * aliases), and anything a machine wrote — bounces, vacation notices, lists,
 * the installation's own sign-in codes. Those are skipped, not recorded.
 *
 * WHAT LIMITS IT: the same watermark logic as every poller (`inbox_read_at`,
 * with a five-minute overlap, and the message id as the true dedupe), at most
 * `MAX_PER_READ` mails a minute so one flood cannot take the minute, and the
 * sweep's own budget. A dead token is recorded on the account once, the way a
 * failed send records it, so the page asks her to connect again.
 *
 * Google only: the one reader built. A Microsoft mailbox reads as `not_reading`.
 */

export const MAX_PER_READ = 25;
const OVERLAP_MS = 5 * 60 * 1000;
const LOOKBACK_MS = 2 * 24 * 60 * 60 * 1000;
/**
 * EVERY CALL IS BOUNDED. A read happens inside the minute sweep, which also
 * sends her follow-ups; a provider that accepts a connection and then says
 * nothing would hold the whole minute (the lesson the domain check already
 * paid for: a name that does not resolve waits out its timeout). Nothing here
 * is worth a minute, so nothing here gets one.
 */
const CALL_TIMEOUT_MS = 8_000;
/**
 * And the whole read is bounded too, not only each call: twenty-five mails at
 * eight seconds each is two hundred seconds, which is not a minute's work by
 * any reading. Past this, it stops where it is. Mails are read OLDEST FIRST, so the
 * watermark moves as far as the last one read and the next minute goes on from
 * there; the message id makes a mail read twice a mail recorded once.
 *
 * 2026-12-16 — Gmail lists newest first, and only the first twenty-five were asked
 * for: after a night's backlog the watermark moved to the newest and the older ones
 * were never read. One that Gmail failed to hand over was passed the same way. Now
 * the whole list is asked for, and a mail that did not come stops the read there and
 * is asked again next minute, five times at most.
 */
const READ_BUDGET_MS = 10_000;

/** Ids listed in one read: twenty pages of a hundred. Gmail lists the newest first and the read starts from the oldest,
 *  so a page never asked for is mail the watermark would pass unread. */
const LIST_PAGES = 20;
const MAX_ASKS = 5;
/** What one process remembers of an account: the Gmail ids already dealt with, and how often one failed to come. */
export type InboxSeen = { readonly done: Set<string>; readonly failed: Map<string, number> };
const SEEN_KEPT = 2_000;

type Cached = { readonly token: string; readonly until: number };

export type InboxReadDeps = {
  readonly db: Db;
  readonly credentialKey: Buffer;
  readonly clients: OAuthClients;
  readonly fetchImpl: OAuthFetch;
  readonly cache: Map<string, Cached>;
  readonly now?: () => Date;
  /** The same queue a webhook message goes to, in the transaction that records the mail: both, or neither. */
  readonly enqueue: (job: { businessId: string; conversationId: string; messageId: string; text: string }, tx: Tx) => Promise<void>;
  /** Per account, what this process has read already (the overlap asks for it again). Absent: nothing is remembered. */
  readonly seen?: Map<string, InboxSeen>;
  /** Addresses that are hers besides the mailbox's own (aliases such as no-reply@…). */
  readonly ownAddresses?: readonly string[];
  /**
   * Rule 182 — the shop's helpdesk answering a website-chat hand-off (pipeline/helpdesk.ts). Asked first for a mail
   * whose subject carries a helpdesk reference; anything but 'not_helpdesk' means it was the helpdesk's and is not
   * recorded as a customer's mail. Looked at before the "a machine wrote it" skip: helpdesks mark their own mail so.
   */
  readonly helpdesk?: (mail: { readonly from: string; readonly subject: string; readonly text: string; readonly confirmed: boolean }) => Promise<string>;
};

export type InboxReadResult =
  | { readonly outcome: 'not_reading' | 'needs_attention' | 'unavailable' }
  | { readonly outcome: 'read'; readonly recorded: number; readonly skipped: number };

export async function readNewMail(deps: InboxReadDeps, businessId: BusinessId): Promise<InboxReadResult> {
  const now = deps.now ?? (() => new Date());
  // D4 (2026-10-12) — a frozen workspace (its subscription lapsed) reads no mail: nothing new is stored.
  if (await withTenantTx(deps.db, businessId, (tx) => billingHeld(tx))) return { outcome: 'not_reading' };
  const account = await withTenantTx(deps.db, businessId, (tx) => liveMailAccount(tx, businessId));
  if (!account || !account.readsInbox || account.provider !== 'google') return { outcome: 'not_reading' };
  if (account.needsAttention) return { outcome: 'needs_attention' };
  const client = deps.clients.google;
  if (!client) return { outcome: 'not_reading' };

  let refreshToken: string;
  try { refreshToken = decryptSecret(account.ciphertext, deps.credentialKey).plain; }
  catch { return { outcome: 'needs_attention' }; }

  // The token refresh is a network call too, and it is the first one.
  const fetchImpl: OAuthFetch = (url, init) =>
    deps.fetchImpl(url, { ...init, ...(init.signal ? {} : { signal: AbortSignal.timeout(CALL_TIMEOUT_MS) }) });

  // The access token, cached beside the sender's so one refresh serves both.
  let token = deps.cache.get(account.id);
  if (!token || token.until <= now().getTime()) {
    const r = await refreshAccessToken('google', client, refreshToken, fetchImpl);
    if (!r.ok) {
      if (r.reason === 'revoked') {
        await withTenantTx(deps.db, businessId, (tx) => markMailAccountNeedsAttention(tx, account.id, 'revoked'));
        return { outcome: 'needs_attention' };
      }
      return { outcome: 'unavailable' };
    }
    token = { token: r.accessToken, until: now().getTime() + (r.expiresInSec - 60) * 1000 };
    deps.cache.set(account.id, token);
  }
  const auth = { Authorization: `Bearer ${token.token}` };
  const call = async (url: string): Promise<unknown | null> => {
    try {
      const res = await fetchImpl(url, { method: 'GET', headers: auth });
      if (res.status === 401) return 'unauthorized';
      if (res.status === 404 || res.status === 410) return 'gone';
      if (res.status !== 200) return null;
      return JSON.parse(await res.text()) as unknown;
    } catch { return null; }
  };

  // Newer than the last look, with an overlap; the message id is the real dedupe.
  const since = Math.floor(((account.inboxReadAt?.getTime() ?? now().getTime() - LOOKBACK_MS) - OVERLAP_MS) / 1000);
  const q = encodeURIComponent(`in:inbox after:${since}`);
  const listedAt = now().getTime();
  const ids: string[] = [];
  let pageToken = '';
  for (let page = 0; page < LIST_PAGES; page++) {
    const list = await call(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${q}&maxResults=100${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`);
    if (list === 'unauthorized') {
      // Reading needs its own scope: a mailbox connected before it was asked for
      // is "sends only" — the page says so, and this is not a dead token.
      return { outcome: 'not_reading' };
    }
    if (!list || typeof list !== 'object') return { outcome: 'unavailable' };
    const l = list as { messages?: { id?: string }[]; nextPageToken?: unknown };
    ids.push(...(l.messages ?? []).map((m) => m.id).filter((x): x is string => typeof x === 'string'));
    if (typeof l.nextPageToken !== 'string' || l.nextPageToken === '') break;
    pageToken = l.nextPageToken;
  }
  if (ids.length === 0) {
    await withTenantTx(deps.db, businessId, (tx) => markInboxRead(tx, account.id, now()));
    return { outcome: 'read', recorded: 0, skipped: 0 };
  }

  const own = new Set([account.address.toLowerCase(), ...(deps.ownAddresses ?? []).map((a) => a.toLowerCase())]);
  const memory: InboxSeen = deps.seen?.get(account.id) ?? { done: new Set(), failed: new Map() };
  deps.seen?.set(account.id, memory);
  const done = (id: string): void => {
    memory.done.add(id); memory.failed.delete(id);
    if (memory.done.size > SEEN_KEPT) memory.done.delete(memory.done.values().next().value!);
  };
  let recorded = 0, skipped = 0, read = 0, finished = true, newest = account.inboxReadAt?.getTime() ?? 0;
  const until = now().getTime() + READ_BUDGET_MS;
  for (const gmailId of ids.reverse()) {
    if (memory.done.has(gmailId)) continue;
    if (read >= MAX_PER_READ || now().getTime() > until) { finished = false; break; }
    read++;
    const full = await call(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(gmailId)}?format=full`);
    if (full === 'gone') { done(gmailId); skipped++; continue; }   // deleted since it was listed
    if (!full || typeof full !== 'object') {
      const asks = (memory.failed.get(gmailId) ?? 0) + 1;
      if (deps.seen && asks < MAX_ASKS) { memory.failed.set(gmailId, asks); finished = false; break; }   // asked again next minute, before anything newer
      done(gmailId); skipped++; continue;
    }
    const mail = readGmailMessage(full as GmailMessage);
    if ('skipped' in mail) { done(gmailId); skipped++; continue; }
    if (deps.helpdesk && mail.subject.includes('[#ws-') && !own.has(mail.from)) {
      const h = await deps.helpdesk({ from: mail.from, subject: mail.subject, text: mail.text, confirmed: senderConfirmed(mail.authResults, mail.from, GMAIL_AUTHSERV) });
      if (h !== 'not_helpdesk') { if (h === 'shown') recorded++; else skipped++; done(gmailId); newest = Math.max(newest, mail.receivedAt.getTime()); continue; }
    }
    if (mail.automatic || own.has(mail.from)) skipped++;
    else {
      const r = await recordInboundMail(deps, businessId, mail);
      if (r === 'recorded' || r === 'held') recorded++; else skipped++;
    }
    // Dealt with: only now may the watermark pass it.
    done(gmailId);
    newest = Math.max(newest, mail.receivedAt.getTime());
  }
  // The whole list dealt with: seen up to when it was asked for, as an empty one is. Left at the last mail, a quiet
  // mailbox stayed the longest unread, and three of them took every minute from all the others (`inboxes_to_read`).
  if (finished) newest = Math.max(newest, listedAt);
  if (newest > (account.inboxReadAt?.getTime() ?? 0)) {
    await withTenantTx(deps.db, businessId, (tx) => markInboxRead(tx, account.id, new Date(newest)));
  }
  return { outcome: 'read', recorded, skipped };
}

/**
 * The buyer's mail becomes a message on his e-mail conversation, and a turn is
 * queued for it — exactly what a webhook does for a WhatsApp message, in one
 * transaction: the row and the job, or neither.
 *
 * R1 (0132) — only when Google confirmed the sender (senderAuth.ts). A mail whose
 * From line Google could not confirm may be anyone's: it is kept on that
 * address's conversation, marked, and handed to a person — no consent is
 * recorded, nothing about the address is updated, and no turn is queued, so
 * nothing is drafted or sent to the address it names.
 */
async function recordInboundMail(deps: InboxReadDeps, businessId: BusinessId, mail: ReadMail): Promise<'recorded' | 'held' | 'duplicate'> {
  const externalId = `email:${mail.messageId}`;
  const confirmed = senderConfirmed(mail.authResults, mail.from, GMAIL_AUTHSERV);
  const conversationId = await withTenantTx(deps.db, businessId, async (tx) => {
    const conv = await ensureConversation(tx, businessId, mail.from, mail.fromName, 'email');
    await lockConversation(tx, conv.conversationId);
    const inserted = await sql<{ id: string }>`
      insert into messages (conversation_id, external_id, direction, input_type, text_content, subject, sent_at, ai_analysis)
      values (${conv.conversationId}, ${externalId}, 'inbound', 'text', ${mail.text}, ${mail.subject || null}, ${mail.receivedAt},
              ${confirmed ? null : JSON.stringify({ sender: 'unconfirmed' })}::jsonb)
      on conflict do nothing
      returning id`.execute(tx);
    if (inserted.rows.length === 0) return null;
    if (!confirmed) {
      await handToPerson(tenantRepos(tx, businessId), conv.conversationId as ConversationId, { kind: 'email_unconfirmed' },
        [{ messageId: externalId, text: mail.text }]);
      return 'held' as const;
    }
    await sql`update client_channels
                 set last_inbound_at = greatest(coalesce(last_inbound_at, '-infinity'::timestamptz), ${mail.receivedAt})
               where channel = 'email' and channel_user_id = ${mail.from}`.execute(tx);
    // He wrote first: the strongest consent there is, recorded once.
    const already = (await sql<{ yes: boolean }>`
      select exists (select 1 from contact_consent
                      where business_id = ${businessId}::uuid and channel = 'email' and identity = ${mail.from}) as yes`
      .execute(tx)).rows[0]?.yes === true;
    if (!already) {
      await recordConsent(tx, businessId, { channel: 'email', identity: mail.from, evidence: 'inbound_message', note: null, recordedBy: 'buyer' });
    }
    // Queued with the mail's own row: a queue that failed after it left the mail recorded, its retry "a duplicate", and
    // nobody answering (as A2 found for the webhooks).
    await deps.enqueue({ businessId, conversationId: conv.conversationId, messageId: externalId, text: mail.text }, tx);
    return conv.conversationId;
  });
  if (!conversationId) return 'duplicate';
  return conversationId === 'held' ? 'held' : 'recorded';
}
