import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { VISITOR } from './webChat.js';
import { isThisPage, pageIsFresh, type VisitorPageNow } from '../core/conversation/visitorPage.js';
import { clashWith } from '../core/owner/siteClash.js';
import { taughtFacts } from './siteReading.js';

/**
 * RULE 179 — A WEBSITE-CHAT VISITOR'S PAGE AND PRESENCE (0283), and what was mailed to them.
 *
 * Keyed by the visitor's handle (S7): the page they wrote from, the last time their open chat asked for news, the
 * newest reply already sent to them by e-mail. Nothing else, and nothing read from their browser beyond the path.
 */

/** The shop's page path as the widget sent it: a path only (no query, no fragment), at most 200 characters; else null. */
export function cleanPagePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const path = raw.split(/[?#]/)[0]!.trim();
  if (!path.startsWith('/') || path.startsWith('//') || path.length > 200 || /[\u0000-\u001f\s]/.test(path)) return null;
  return path;
}

/** The visitor wrote from this page (a message reached the chat). */
export async function notePage(tx: Tx, businessId: BusinessId, visitor: string, path: string | null): Promise<void> {
  if (!VISITOR.test(visitor) || path === null) return;
  await sql`insert into web_chat_visits (business_id, identity, page_path, page_at, seen_at)
    values (${businessId}::uuid, ${visitor}, ${path}, now(), now())
    on conflict (business_id, identity) do update set page_path = excluded.page_path, page_at = now(), seen_at = now()`.execute(tx);
}

/** The visitor's open chat asked for news: they are there. Written at most every 15 s per visitor. */
export async function noteSeen(tx: Tx, businessId: BusinessId, visitor: string): Promise<void> {
  if (!VISITOR.test(visitor)) return;
  await sql`insert into web_chat_visits (business_id, identity, seen_at) values (${businessId}::uuid, ${visitor}, now())
    on conflict (business_id, identity) do update set seen_at = now()
     where web_chat_visits.seen_at is null or web_chat_visits.seen_at < now() - interval '15 seconds'`.execute(tx);
}

/** The page a conversation's customer last wrote from on the website chat, or null. */
export async function pageOf(tx: Tx, businessId: BusinessId, conversationId: string): Promise<string | null> {
  return (await sql<{ p: string }>`
    select v.page_path as p
      from conversations c
      join client_channels cc on cc.client_id = c.client_id and cc.channel = 'web_chat' and cc.business_id = c.business_id
      join web_chat_visits v on v.business_id = c.business_id and v.identity = cc.channel_user_id
     where c.id = ${conversationId}::uuid and c.business_id = ${businessId}::uuid and c.channel = 'web_chat'
       and v.page_path is not null
     order by v.page_at desc nulls last limit 1`.execute(tx)).rows[0]?.p ?? null;
}

/**
 * The owner's choice (2026-12-14): a reply reaches a customer who left by e-mail ONLY from the shop's own mailbox. True
 * while one is connected and not waiting on a fresh sign-in.
 */
export async function shopCanMail(tx: Tx, businessId: BusinessId): Promise<boolean> {
  // Read here, not through db/mailAccounts.ts: the conversation path must never import the connectors (C5).
  return (await sql<{ n: number }>`select count(*)::int as n from mail_accounts
    where business_id = ${businessId}::uuid and archived_at is null and last_error is null`.execute(tx)).rows[0]!.n > 0;
}

export type UnseenReplies = {
  readonly to: string;
  readonly visitor: string;
  readonly business: string;
  readonly language: string | null;
  /** The replies they did not see, oldest first: what a person (or the assistant) wrote after they last looked. */
  readonly lines: readonly { readonly text: string; readonly at: Date }[];
  /** The newest of those replies' message id: what `markMailed` records as mailed, at the database's precision. */
  readonly newestId: string;
};

/**
 * What a website-chat customer has not seen, when it may go by e-mail: an e-mail they gave in this conversation, and
 * replies newer than any already mailed and than their chat's last look. Null when either fails. Reads only; the job
 * decides whether the newest has stood long enough, and `markMailed` records the send.
 */
export async function unseenReplies(tx: Tx, businessId: BusinessId, conversationId: string): Promise<UnseenReplies | null> {
  const who = (await sql<{ email: string | null; visitor: string; business: string; language: string | null; captured: boolean }>`
    select cl.email, cc.channel_user_id as visitor, b.name as business, cl.preferred_language as language,
           exists (select 1 from conversation_events e where e.conversation_id = c.id and e.type = 'email_captured') as captured
      from conversations c
      join businesses b on b.id = c.business_id
      join clients cl on cl.id = c.client_id
      join client_channels cc on cc.client_id = c.client_id and cc.channel = 'web_chat' and cc.business_id = c.business_id
     where c.id = ${conversationId}::uuid and c.business_id = ${businessId}::uuid and c.channel = 'web_chat'
     order by cc.last_inbound_at desc nulls last limit 1`.execute(tx)).rows[0];
  // Only an address the customer typed in this very conversation: never one a merge or an import put on the record.
  if (!who || !who.email || !who.captured || !VISITOR.test(who.visitor)) return null;
  // Compared in SQL, at the database's own precision: a reply mailed is never newer than its own mark.
  const rows = (await sql<{ id: string; text: string; at: Date }>`
    select m.id::text as id, m.text_content as text, m.sent_at as at from messages m
     where m.conversation_id = ${conversationId}::uuid and m.direction = 'outbound'
       and coalesce(m.text_content, '') <> ''
       and m.sent_at > (select greatest(coalesce(v.seen_at, '-infinity'), coalesce(v.mailed_at, '-infinity'))
                          from (select 1) one left join web_chat_visits v on v.business_id = ${businessId}::uuid and v.identity = ${who.visitor})
     order by m.sent_at desc, m.id desc limit 20`.execute(tx)).rows.reverse();
  if (!rows.length) return null;
  const lines = rows.map((r) => ({ text: r.text, at: new Date(r.at) }));
  return { to: who.email, visitor: who.visitor, business: who.business, language: who.language, lines, newestId: rows.at(-1)!.id };
}

export async function markMailed(tx: Tx, businessId: BusinessId, visitor: string, messageId: string): Promise<void> {
  await sql`insert into web_chat_visits (business_id, identity, mailed_at)
    select ${businessId}::uuid, ${visitor}, m.sent_at from messages m where m.id = ${messageId}::uuid
    on conflict (business_id, identity) do update
      set mailed_at = greatest(coalesce(web_chat_visits.mailed_at, excluded.mailed_at), excluded.mailed_at)`.execute(tx);
}

/** The visitor's newest website-chat conversation, or null. */
export async function conversationOfVisitor(tx: Tx, businessId: BusinessId, visitor: string): Promise<string | null> {
  if (!VISITOR.test(visitor)) return null;
  return (await sql<{ id: string }>`
    select c.id::text as id from conversations c
      join client_channels cc on cc.client_id = c.client_id and cc.channel = 'web_chat' and cc.channel_user_id = ${visitor}
     where c.business_id = ${businessId}::uuid and c.channel = 'web_chat'
     order by c.created_at desc limit 1`.execute(tx)).rows[0]?.id ?? null;
}

/**
 * Rule 193 — the page a website-chat customer is looking at now: the path the widget sent with their latest message,
 * when it is recent (`pageIsFresh`), and the facts the owner approved from that very page of her own site (rule 175),
 * less any that disagree with what she taught. Null on any other channel, or with no recent page.
 */
export async function pageNow(tx: Tx, businessId: BusinessId, conversationId: string, now: Date): Promise<VisitorPageNow | null> {
  const r = (await sql<{ p: string; at: Date; hosts: string[] | null }>`
    select v.page_path as p, v.page_at as at, l.site_hosts as hosts
      from conversations c
      join client_channels cc on cc.client_id = c.client_id and cc.channel = 'web_chat' and cc.business_id = c.business_id
      join web_chat_visits v on v.business_id = c.business_id and v.identity = cc.channel_user_id
      left join web_chat_look l on l.business_id = c.business_id
     where c.id = ${conversationId}::uuid and c.business_id = ${businessId}::uuid and c.channel = 'web_chat'
       and v.page_path is not null and v.page_at is not null
     order by v.page_at desc limit 1`.execute(tx)).rows[0];
  if (!r || !pageIsFresh(new Date(r.at), now)) return null;
  const hosts = (r.hosts ?? []).map((h) => h.toLowerCase());
  if (hosts.length === 0) return { path: r.p, facts: [] };
  const lines = (await sql<{ id: string; kind: string; label: string; content: string; source: string; page: string }>`
    select k.id::text as id, k.kind, k.label, k.content, k.source, p.source as page
      from product_knowledge k join knowledge_proposals p on p.id = k.from_proposal and p.business_id = k.business_id
     where k.business_id = ${businessId}::uuid and k.status = 'active' and k.product_id is null
       and p.source ~ '^https?://'
       and lower(substring(p.source from '^https?://(?:www\\.)?([^/:?#]+)')) = any(${sql.val(hosts.map((h) => h.replace(/^www\./, '')))}::text[])
     order by k.created_at desc limit 200`.execute(tx)).rows.filter((l) => isThisPage(l.page, r.p, hosts));
  if (lines.length === 0) return { path: r.p, facts: [] };
  // Rule 175 — what she taught wins: a line from the page that disagrees with it is left out.
  const taught = await taughtFacts(tx, businessId);
  const facts = lines.filter((l) => clashWith(l.content, taught) === null).slice(0, 8)
    .map((l) => ({ id: l.id, kind: l.kind, label: l.label, content: l.content, source: l.source }));
  return { path: r.p, facts };
}

