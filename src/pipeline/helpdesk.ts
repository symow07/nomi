import { withTenantTx, type Db } from '../db/client.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';
import { helpdeskCase, helpdeskConversation } from '../db/helpdesk.js';
import { shopCanMail } from '../db/webChatVisits.js';
import { loadLook } from '../db/webChatLook.js';
import { tenantRepos } from '../db/repos.js';
import { fromHelpdesk, helpdeskMail, helpdeskRef, helpdeskReplyText, readHelpdeskRef } from '../core/channel/helpdesk.js';
import { parseLocale, type Locale } from '../core/owner/i18n/locale.js';
import { t } from '../core/owner/i18n/messages.js';
import { ownershipOf } from '../core/conversation/ownership.js';
import { takeOver } from '../conversations/takeover.js';
import { ownerReply } from '../outbound/ownerReply.js';
import type { HandoffBrief } from '../db/handoffBrief.js';

/**
 * RULE 182 — A HAND-OFF ON THE WEBSITE CHAT ALSO GOES TO THE SHOP'S HELPDESK, AND ITS REPLY COMES BACK TO THE CHAT.
 *
 * OUT (`sendHelpdeskCase`, queued after a hand-off commits): the brief and the conversation, mailed from the shop's
 * own connected mailbox (the owner, 2026-12-14: never Nomi's address) to the helpdesk address on Your website, once
 * per hand-off. No mailbox, no helpdesk, not the website chat, or taken back by the assistant: nothing is sent. The
 * conversation records 'helpdesk_sent' (never the address).
 *
 * BACK (`takeHelpdeskReply`, from the mailbox reader): a mail with a good signed reference, a confirmed sender on the
 * helpdesk's own domain, and words above the quote, is the team's reply. A hand-off still waiting is taken (the
 * helpdesk answered it), then the words go through the ONE owner path (ownerReply → the outbound queue → the chat,
 * and by e-mail when the customer left, rule 179). A conversation the assistant holds again is not written to.
 */

export type HelpdeskJob = { readonly businessId: string; readonly conversationId: string };

type Mail = { readonly to: string; readonly subject: string; readonly text: string };

function briefLines(l: Locale, b: HandoffBrief | null): string[] {
  if (!b) return [];
  return [
    b.asked ? `${t(l, 'brief.asked')}: ${b.asked}` : '',
    b.order ? `${t(l, 'brief.order')}: ${b.order.name} (${t(l, b.order.checked ? 'brief.order.checked' : 'brief.order.unchecked')})` : '',
    b.page !== null ? `${t(l, 'brief.page')}: ${b.page}` : '',
    b.web ? `${t(l, 'brief.email')}: ${t(l, b.emailGiven ? 'brief.email.yes' : 'brief.email.no')}` : '',
  ].filter(Boolean);
}

export async function sendHelpdeskCase(deps: {
  readonly db: Db;
  readonly businessId: BusinessId;
  readonly conversationId: string;
  readonly sign: (conversationId: string) => string;
  /** The shop's own mailbox. */
  readonly send: (mail: Mail) => Promise<{ readonly ok: boolean }>;
}): Promise<'sent' | 'nothing' | 'no_mailbox' | 'failed'> {
  const ready = await withTenantTx(deps.db, deps.businessId, async (tx) => {
    const c = await helpdeskCase(tx, deps.businessId, deps.conversationId);
    if (!c) return null;
    if (!(await shopCanMail(tx, deps.businessId))) return 'no_mailbox' as const;
    return c;
  });
  if (ready === null) return 'nothing';
  if (ready === 'no_mailbox') return 'no_mailbox';
  const l: Locale = parseLocale(ready.locale) ?? 'en';
  const mail = helpdeskMail({
    subject: (customer) => t(l, 'helpdesk.mail.subject', { customer }),
    lead: (shop) => t(l, 'helpdesk.mail.lead', { shop }),
    brief: t(l, 'helpdesk.mail.brief'),
    conversation: t(l, 'helpdesk.mail.conversation'),
    customer: t(l, 'helpdesk.mail.customer'),
  }, {
    ref: helpdeskRef(deps.conversationId, deps.sign),
    customer: ready.customer?.trim() || t(l, 'helpdesk.mail.someone'),
    shop: ready.shop,
    brief: briefLines(l, ready.brief),
    lines: ready.lines,
  });
  const r = await deps.send({ to: ready.helpdesk, ...mail });
  if (!r.ok) return 'failed';
  await withTenantTx(deps.db, deps.businessId, (tx) =>
    tenantRepos(tx, deps.businessId).events.append(deps.conversationId as ConversationId, 'helpdesk_sent', { lines: ready.lines.length }));
  return 'sent';
}

export type HelpdeskReplyOutcome =
  /** Not a helpdesk reply: read as ordinary mail. */
  | 'not_helpdesk'
  /** A helpdesk reply, handled: shown in the chat, or nothing to show (only a quote), or the assistant holds it again. */
  | 'shown' | 'empty' | 'assistant_holds';

export async function takeHelpdeskReply(deps: {
  readonly db: Db;
  readonly businessId: BusinessId;
  readonly sign: (conversationId: string) => string;
  readonly kickDrive: (businessId: string, conversationId: string) => Promise<void>;
  readonly now: () => Date;
}, mail: { readonly from: string; readonly subject: string; readonly text: string; readonly confirmed: boolean }): Promise<HelpdeskReplyOutcome> {
  const conversationId = readHelpdeskRef(mail.subject, deps.sign);
  if (!conversationId || !mail.confirmed) return 'not_helpdesk';
  const at = await withTenantTx(deps.db, deps.businessId, async (tx) => {
    const look = await loadLook(tx, deps.businessId);
    if (!look.helpdesk || !fromHelpdesk(mail.from, look.helpdesk)) return null;
    return helpdeskConversation(tx, deps.businessId, conversationId);
  });
  if (!at) return 'not_helpdesk';
  const words = helpdeskReplyText(mail.text);
  if (!words) return 'empty';
  const holds = ownershipOf(at.assigned);
  if (holds === 'AI') return 'assistant_holds';
  if (holds === 'WAITING_HUMAN') {
    const took = await takeOver({ db: deps.db, now: deps.now }, { businessId: deps.businessId, conversationId, actor: 'owner' });
    if (took.outcome !== 'taken_over') return 'assistant_holds';
  }
  const r = await ownerReply({ db: deps.db, now: deps.now, kickDrive: deps.kickDrive },
    { businessId: deps.businessId, conversationId, text: words, actor: 'helpdesk' });
  return r.outcome === 'sent' ? 'shown' : 'assistant_holds';
}
