import { withTenantTx, type Db } from '../db/client.js';
import type { BusinessId } from '../core/types/ids.js';
import { conversationOfVisitor, markMailed, shopCanMail, unseenReplies } from '../db/webChatVisits.js';
import { chatPageKey } from '../db/webChat.js';
import { fixedLanguage } from '../core/conversation/gateLanguage.js';
import { replyMail } from '../core/conversation/supportAsks.js';
import { tenantRepos } from '../db/repos.js';
import type { ConversationId } from '../core/types/ids.js';

/**
 * RULE 179 — A REPLY THE WEBSITE-CHAT CUSTOMER DID NOT SEE GOES BY E-MAIL (website support, block 3).
 *
 * Queued a few minutes after each reply on the website chat (`WEB_CHAT_MAIL_AFTER_S`). It sends only when every one
 * of these holds, else nothing:
 *   · the customer typed an e-mail in this conversation (never one a merge or an import gave);
 *   · their chat has not been open since the newest reply, and that reply has stood for the quiet time;
 *   · the shop's own mailbox is connected (the owner, 2026-12-14: from the shop's mailbox only, never Nomi's address);
 *   · the replies are newer than any already mailed: one reply is never mailed twice.
 * The mail carries the replies as written and the way back to the same conversation, in the customer's language.
 * The conversation records that it went ('web_chat_mailed', with how many replies), never the address.
 */
export const WEB_CHAT_MAIL_AFTER_S = 180;
export const WEB_CHAT_QUIET_MS = 150_000;

export type WebChatMailJob = { readonly businessId: string; readonly visitor: string };

export async function mailUnseenReplies(deps: {
  readonly db: Db;
  readonly businessId: BusinessId;
  readonly visitor: string;
  readonly now: Date;
  /** Nomi's public address, for the link back; null: the mail carries no link. */
  readonly publicBaseUrl: string | null;
  /** The shop's own mailbox. */
  readonly send: (mail: { readonly to: string; readonly subject: string; readonly text: string }) => Promise<{ readonly ok: boolean }>;
}): Promise<'sent' | 'nothing' | 'no_mailbox' | 'failed' | { readonly laterMs: number }> {
  const ready = await withTenantTx(deps.db, deps.businessId, async (tx) => {
    const conv = await conversationOfVisitor(tx, deps.businessId, deps.visitor);
    if (!conv) return null;
    const unseen = await unseenReplies(tx, deps.businessId, conv);
    if (!unseen) return null;
    // Still being written to: looked at again when the newest reply has stood unseen for the quiet time.
    const stood = deps.now.getTime() - unseen.lines.at(-1)!.at.getTime();
    if (stood < WEB_CHAT_QUIET_MS) return { laterMs: WEB_CHAT_QUIET_MS - stood };
    if (!(await shopCanMail(tx, deps.businessId))) return 'no_mailbox' as const;
    return { conv, unseen, key: await chatPageKey(tx, deps.businessId) };
  });
  if (ready === null) return 'nothing';
  if (ready === 'no_mailbox') return 'no_mailbox';
  if (ready.laterMs !== undefined) return { laterMs: ready.laterMs };
  const { conv, unseen, key } = ready;
  const base = deps.publicBaseUrl?.replace(/\/$/, '') ?? null;
  const link = base && key ? `${base}/chat/${key}?v=${unseen.visitor}` : null;
  const mail = replyMail(fixedLanguage(unseen.language), unseen.business, unseen.lines.map((x) => x.text), link);
  const r = await deps.send({ to: unseen.to, ...mail });
  if (!r.ok) return 'failed';
  await withTenantTx(deps.db, deps.businessId, async (tx) => {
    await markMailed(tx, deps.businessId, unseen.visitor, unseen.newestId);
    await tenantRepos(tx, deps.businessId).events.append(conv as ConversationId, 'web_chat_mailed', { replies: unseen.lines.length });
  });
  return 'sent';
}
