import { sql } from 'kysely';
import { withTenantTx, lockConversation, type Db, type Tx } from '../db/client.js';
import { tenantRepos } from '../db/repos.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';
import { confirmableFromProposal } from '../core/commerce/confirmable.js';
import { orderConfirmedReply } from '../core/conversation/templates.js';
import { fixedLanguage } from '../core/conversation/gateLanguage.js';
import { lockProposal, decideProposal } from '../db/orderProposals.js';
import { assistantHold, HOLD_OUTCOME } from '../db/assistantStop.js';
import { invoiceSendingOn } from '../db/invoiceSending.js';
import { takeOver } from '../conversations/takeover.js';
import { noteSurveyDue } from '../db/surveys.js';
import { draftInvoiceOnConfirm, type OrderInvoiceSkip } from '../db/booksOrders.js';

/**
 * 0080 — THE OWNER'S TAP ON AN ORDER.
 *
 * A customer's "yes" to "shall I confirm?" is written down as a proposal
 * (db/orderProposals.ts) and nothing else happens. The owner decides it here,
 * in one of two ways, and nowhere else:
 *
 *   confirm  — the order is created from exactly what the customer said yes
 *              to, through the one order writer; the conversation closes; and
 *              only now is the customer told it is confirmed. The message goes
 *              through the existing outbound path like an approved draft, so
 *              every gate still applies to it.
 *   step in  — the owner takes the conversation, and the proposal is set
 *              aside. Nothing is created and nothing is sent: the owner answers
 *              the customer in their own words.
 *
 * Idempotent: the proposal is locked FOR UPDATE and decided only while it is
 * pending, so a double tap or a refresh cannot create or send twice.
 *
 * 2026-11-30 (the owner: "Draft it automatically") — where the caller names the books' stand-in customer
 * (`invoiceFor`), confirming also DRAFTS the order's invoice, in this transaction (db/booksOrders.ts,
 * `draftInvoiceOnConfirm`). A draft only: issuing stays the owner's tap. It can never stop the order — books not
 * set up, or any refusal, and the order waits on "Orders into the books" as before. Practice names no stand-in
 * (its copy has no books to draft in), and neither does a staff member's tap: the books are closed to staff.
 *
 * Not owner-only, by the rule in core/conversation/people.ts: a sales
 * assistant "can record an order". The price was set when the customer said
 * yes; nothing here changes one.
 */

export type ProposalOutcome =
  | 'confirmed'          // the order exists and the confirmation is queued
  | 'set_aside'          // the owner stepped in; nothing created, nothing sent
  | 'not_found'          // no such proposal on this conversation
  | 'already_decided'    // someone decided it already (idempotent no-op)
  | 'incomplete'         // the proposal cannot make an order (a product or price is gone)
  | 'order_open'         // the conversation already holds an order that is not cancelled: it stays waiting
  | 'assistant_stopped'  // 0070 — stopped on every channel: it stays waiting
  | 'assistant_silenced' // 0071 — ops paused sending: it stays waiting
  | 'allowance_used'     // G3 — the day's allowance is used: it stays waiting
  | 'billing_lapsed'     // BILL — the payment lapsed: it stays waiting
  | 'billing_trial_over'; // 4.1 (0240) — the trial ended with no card saved: it stays waiting

export type ProposalDeps = {
  readonly db: Db;
  readonly now: () => Date;
  /** The existing outbound path (main.ts), in the confirmation's own transaction (audit batch 1, B7). */
  readonly kickOutbound: (businessId: string, conversationId: string, reply: string, asks: null, notice: null, tx: Tx) => Promise<void>;
};

export async function confirmOrderProposal(
  deps: ProposalDeps,
  input: { businessId: BusinessId; conversationId: string; proposalId: string; decidedBy: string;
    /** The name the books' stand-in customer is given the first time it is made; absent, no invoice is drafted. */
    invoiceFor?: string },
): Promise<{ outcome: ProposalOutcome; orderReference?: string; orderId?: string; invoiceId?: string; invoiceSkipped?: OrderInvoiceSkip; invoiceError?: unknown }> {
  const now = deps.now();
  const r = await withTenantTx(deps.db, input.businessId, async (tx): Promise<{
    outcome: ProposalOutcome; orderReference?: string; orderId?: string; sendText: string | null;
    invoiceId?: string; invoiceSkipped?: OrderInvoiceSkip; invoiceError?: unknown;
  }> => {
    // The conversation before the proposal, as approve.ts: a turn holds the first while it writes the second.
    await lockConversation(tx, input.conversationId);
    const p = await lockProposal(tx, input.conversationId, input.proposalId);
    if (!p) return { outcome: 'not_found', sendText: null };
    if (p.state !== 'pending') return { outcome: 'already_decided', sendText: null };

    // The confirmation is Nomi's sentence, sent in the assistant's place: while
    // the assistant is stopped (0070) or ops has paused sending (0071), the
    // send gate would refuse it after the order was made and the conversation
    // closed. Refused here instead, before anything changes; it stays waiting.
    const hold = await assistantHold(tx, input.businessId);
    if (hold) return { outcome: HOLD_OUTCOME[hold], sendText: null };

    const confirmable = confirmableFromProposal(p);
    if (!confirmable.ok) return { outcome: 'incomplete', sendText: null };

    // A conversation holds one order that is not cancelled (orders_one_open_per_conversation, ADR-0004). Asked here,
    // under the conversation's lock, BEFORE the insert: the order writer met the index by inserting, and a failed insert
    // aborts the transaction — its catch then queried an aborted transaction and the owner's tap answered 500 (found by
    // the authorization walk, 2026-11-12). The owner is told which order is open; the proposal stays waiting.
    const open = (await sql<{ id: string; reference: string }>`
      select id::text as id, order_reference as reference from orders
       where conversation_id = ${input.conversationId}::uuid and business_id = ${input.businessId}::uuid and status <> 'cancelled'
       order by created_at limit 1`.execute(tx)).rows[0];
    if (open) return { outcome: 'order_open', orderReference: open.reference, orderId: open.id, sendText: null };

    const repos = tenantRepos(tx, input.businessId);
    const cid = input.conversationId as ConversationId;
    const created = await repos.orders.create(cid, confirmable.value, input.decidedBy);
    await decideProposal(tx, { proposalId: p.id, state: 'confirmed', orderId: created.orderId, by: input.decidedBy, at: now });
    await repos.events.append(cid, 'order_created', {
      orderId: created.orderId, alreadyExisted: created.alreadyExisted, proposalId: p.id, actor: input.decidedBy,
    });
    if (!created.alreadyExisted) {
      await repos.conversations.close(cid);
      // S6 (0202) — with surveys on, one question is due ten minutes after the order: the confirmation goes first.
      await noteSurveyDue(tx, input.businessId, input.conversationId, now);
    }
    const sendText = created.alreadyExisted ? null : orderConfirmedReply({
      orderReference: created.orderReference,
      productName: p.productName,
      quantity: p.quantity,
      unit: p.unit,
      // LG — in the customer's language where it is one of the three.
      language: fixedLanguage(p.customerLanguage),
      // 0226 — "the invoice next" only where this workspace sends invoices from Nomi.
      invoiceNext: await invoiceSendingOn(tx, input.businessId),
    });
    // B7 — queued in this transaction: the order and the message that tells the customer commit together.
    if (sendText) await deps.kickOutbound(input.businessId, input.conversationId, sendText, null, null, tx);
    // Last, and inside its own savepoint: the order, its message and the conversation's close are already written,
    // and nothing the books refuse can take them back.
    const invoice = !created.alreadyExisted && input.invoiceFor !== undefined
      ? await draftInvoiceOnConfirm(tx, input.businessId, created.orderId, input.decidedBy, input.invoiceFor) : null;
    return { outcome: 'confirmed', orderReference: created.orderReference, sendText,
      ...(invoice?.kind === 'drafted' ? { invoiceId: invoice.id } : {}), ...(invoice?.kind === 'skipped' ? { invoiceSkipped: invoice.reason, ...(invoice.error === undefined ? {} : { invoiceError: invoice.error }) } : {}) };
  });

  return { outcome: r.outcome, ...(r.orderReference ? { orderReference: r.orderReference } : {}), ...(r.orderId ? { orderId: r.orderId } : {}),
    ...(r.invoiceId ? { invoiceId: r.invoiceId } : {}), ...(r.invoiceSkipped ? { invoiceSkipped: r.invoiceSkipped } : {}),
    ...(r.invoiceError === undefined ? {} : { invoiceError: r.invoiceError }) };
}

/**
 * The other answer to a proposal: the owner steps into the conversation. The
 * proposal is set aside in the same transaction as it is read, then the
 * conversation is taken over by the same service as the take-over button. If
 * the owner already holds it, it stays theirs.
 */
export async function stepIntoOrder(
  deps: Pick<ProposalDeps, 'db' | 'now'>,
  input: { businessId: BusinessId; conversationId: string; proposalId: string; decidedBy: string },
): Promise<{ outcome: ProposalOutcome }> {
  const now = deps.now();
  const r = await withTenantTx(deps.db, input.businessId, async (tx): Promise<ProposalOutcome> => {
    const p = await lockProposal(tx, input.conversationId, input.proposalId);
    if (!p) return 'not_found';
    if (p.state !== 'pending') return 'already_decided';
    await decideProposal(tx, { proposalId: p.id, state: 'set_aside', orderId: null, by: input.decidedBy, at: now });
    await sql`
      insert into conversation_events (business_id, conversation_id, type, payload)
      values (${input.businessId}, ${input.conversationId}, 'order_set_aside',
              ${JSON.stringify({ proposalId: p.id, actor: input.decidedBy })}::jsonb)`.execute(tx);
    return 'set_aside';
  });
  if (r !== 'set_aside') return { outcome: r };
  await takeOver({ db: deps.db, now: deps.now }, {
    businessId: input.businessId, conversationId: input.conversationId, actor: input.decidedBy,
  });
  return { outcome: 'set_aside' };
}
