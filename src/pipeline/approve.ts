import { decideBanked } from '../db/answerBank.js';
import { stampRungs } from '../db/ramp.js';
import { sameWords } from '../db/ownerWords.js';
import { sql } from 'kysely';
import { withTenantTx, lockConversation, type Db, type Tx } from '../db/client.js';
import { parseOwnerReply } from '../core/conversation/cards.js';
import type { BusinessId } from '../core/types/ids.js';
import { ensureSpotChecks } from './spotChecks.js';
import { assistantHold, HOLD_OUTCOME } from '../db/assistantStop.js';
import { keepDraftEdit } from '../db/ownerWords.js';
import type { PendingQuestion } from '../core/types/conversation.js';

/**
 * M9.3 (Option B) — the ONE draft-resolution service. Completes the trust
 * loop that was only half-wired: computeTurn creates a pending draft →
 * the owner issues a command → this service resolves the draft and sends
 * through the EXISTING outbound path.
 *
 * Reuse, not reinvention:
 *   - parseOwnerReply is the command parser (发送 / 改 / 不回 / 收回). Unchanged.
 *   - Sending goes through the existing QUEUES.outbound worker via the injected
 *     kickOutbound (main.ts passes boss.send) — no second send path, no direct
 *     provider call, no duplicate outbound logic.
 *   - Idempotency: the draft is resolved FOR UPDATE and only when 'pending', so
 *     a double-submit or a page refresh cannot send twice.
 *   - Audit/trust reuse existing patterns: decided_at on the draft (who, in the event), the
 *     training_examples view derives from 'edited' drafts, 收回 writes a
 *     capability_events row and flips autonomy_policy (the M5 reduction path).
 *
 * BOTH the future WhatsApp webhook reply handler and the Command Center inbox
 * call this same service.
 */

export type ApplyOutcome =
  | 'sent'            // 发送 — approved draft enqueued
  | 'edited_sent'     // 改 — owner's text enqueued, edit recorded for learning
  | 'skipped'         // 不回 — draft rejected, nothing sent
  | 'revoked'         // 收回 — capability pulled back to draft, nothing sent
  | 'unknown'         // command not understood — no change
  | 'not_found'       // no such draft for this business
  | 'needs_edit'      // a disclosure went to the buyer instead of this text
  | 'assistant_stopped' // 0070 — stopped on every channel: the draft stays pending
  | 'assistant_silenced' // 0071 — ops paused sending: the draft stays pending
  | 'allowance_used'   // G3 — the day's allowance is used: the draft stays pending
  | 'billing_lapsed'   // BILL — the payment lapsed: the draft stays pending
  | 'billing_trial_over' // 4.1 (0240) — the trial ended with no card saved: the draft stays pending
  | 'already_resolved'; // draft already decided (idempotent no-op)

export type ApplyResult = {
  readonly outcome: ApplyOutcome;
  readonly conversationId: string | null;
  readonly messageZh: string;   // owner-facing, no technical vocabulary
};

export type ApplyDeps = {
  readonly db: Db;
  readonly now: () => Date;
  /**
   * Existing outbound path (main.ts: the reply's row and the drive's job).
   * 0080 — `asks`: the question the draft asks, carried to the message so the
   * conversation's pending question is set when it actually leaves.
   * Audit batch 1 (B7) — `tx` is the decision's own transaction: the reply is queued with the draft marked sent, or
   * neither happens and the draft can be approved again.
   */
  readonly kickOutbound: (businessId: string, conversationId: string, reply: string, asks: PendingQuestion | null, notice: 'handoff' | 'opt_out' | null, tx: Tx,
    /** 0224 — the quote the draft carries, when it is sent as written; an edit carries none. */
    quoteId?: string | null) => Promise<void>;
};

export async function applyOwnerCommand(
  deps: ApplyDeps,
  input: {
    businessId: BusinessId; draftId: string; rawReply: string; decidedBy: string;
    /** R2 — the conversation the command was given on: a draft of any other is not found. Absent: any of the workspace's. */
    conversationId?: string;
  },
): Promise<ApplyResult> {
  const cmd = parseOwnerReply(input.rawReply);
  const now = deps.now();
  // G9b — `drafts.decided_by` is a foreign key to `agents` (0009), a table of
  // the pre-M47 handoff model that no route writes. It is NEVER written from
  // here: `decidedBy` is a PERSON id since M47, and the old guard passed any
  // UUID straight through — every approval by a person with a `people` row,
  // the owner included, would have failed the foreign key and approved
  // nothing. Who decided lives where it always also lived, as text: the
  // `draft_resolved` event payload and `capability_events.actor`.

  const decide = async (tx: Tx): Promise<{
    outcome: ApplyOutcome; conversationId: string | null; sendText: string | null; asks?: PendingQuestion | null; notice?: 'handoff' | 'opt_out' | null;
    quoteId?: string | null;
  }> => {
    // The conversation first, then the draft: the order every other writer takes them in. The other way round, this held
    // the draft and waited for the conversation, while a turn recording the buyer's "stop" (or an echo) held the
    // conversation and waited for the draft; the database then ended one of the two (2026-12-16).
    const at = (await sql<{ conversation_id: string }>`select conversation_id from drafts where id = ${input.draftId}`.execute(tx)).rows[0];
    if (at) await lockConversation(tx, at.conversation_id);
    // FOR UPDATE + status='pending' is the idempotency guard: a second submit
    // finds it no longer pending and does nothing.
    const dr = await sql<{
      id: string; conversation_id: string; status: string; capability: string; draft_text: string;
      replaced_by_disclosure: boolean; asks: PendingQuestion | null; notice: 'handoff' | 'opt_out' | null; quote_id: string | null;
    }>`
      select id, conversation_id, status, capability, draft_text, replaced_by_disclosure, asks, notice, quote_id
        from drafts where id = ${input.draftId}
         and (${input.conversationId ?? null}::uuid is null or conversation_id = ${input.conversationId ?? null}::uuid)
         for update
    `.execute(tx);
    const draft = dr.rows[0];
    if (!draft) return { outcome: 'not_found', conversationId: null, sendText: null };
    if (draft.status !== 'pending') {
      return { outcome: 'already_resolved', conversationId: draft.conversation_id, sendText: null };
    }

    /*
     * 0070 — WHILE THE ASSISTANT IS STOPPED, NOTHING IT WROTE IS SENT.
     *
     * Refused here, before anything is resolved, for the reason `needs_edit`
     * is refused here: this is the one module that decides whether a draft
     * becomes an outbound message. Queued instead, the send gate would cancel
     * it — after this draft had been marked sent, which takes the buyer off
     * "Needs you" while nobody answers. Left pending, the buyer stays there.
     * 不回 and 收回 send nothing and stay allowed. The owner's own reply is
     * not a draft and is never bound by Stop.
     */
    // 0071 — and the same while ops has paused sending: the gate would
    // refuse it as 'silenced', with the same consequence for "Needs you".
    const hold = cmd.kind === 'approve' || cmd.kind === 'edit' ? await assistantHold(tx, input.businessId) : null;
    if (hold) {
      // CC-24 — an edit is the owner's words: refused, it is kept on the draft,
      // and the edit box opens with it when the owner comes back.
      if (cmd.kind === 'edit') await keepDraftEdit(tx, input.businessId, draft.id, cmd.text);
      return { outcome: HOLD_OUTCOME[hold], conversationId: draft.conversation_id, sendText: null };
    }

    const resolve = async (status: string, sentText: string | null) => {
      await sql`
        update drafts set status = ${status},
               decided_at = ${now}, sent_text = ${sentText}
         where id = ${draft.id}
      `.execute(tx);
      await sql`
        insert into conversation_events (business_id, conversation_id, type, payload)
        values (${input.businessId}, ${draft.conversation_id}, 'draft_resolved',
                ${JSON.stringify({ draftId: draft.id, status, actor: input.decidedBy })}::jsonb)
      `.execute(tx);
      // R3 (0107) — the owner sent a quote of this product: its price may go
      // out alone from now on (until it changes). Staff do not vet a price.
      if (status === 'approved' || status === 'edited') {
        await sql`
          update products set quote_vetted_at = now()
           where quote_vetted_at is null
             and id = (select (e.payload->>'productId')::uuid from conversation_events e
                        where e.conversation_id = ${draft.conversation_id} and e.type = 'draft_pending'
                          and e.payload->>'draftId' = ${draft.id}::text and e.payload ? 'productId'
                        order by e.id desc limit 1)
             and (${input.decidedBy} = 'owner'
                  or exists (select 1 from people p where p.business_id = ${input.businessId}::uuid
                                and p.is_owner and p.id::text = ${input.decidedBy}))`.execute(tx);
      }
      // Rule 153 (0272) — the reply kept with this draft counts from now, as sent or in the owner's words; a draft not
      // sent is never said again.
      await decideBanked(tx, input.businessId, draft.id, status === 'approved' || status === 'edited' ? status : 'rejected', sentText);
      // R2 (0106) — every decision counts toward the ramp: a rung earned by it is
      // stamped in this same transaction (a workspace that signed itself up only).
      await stampRungs(tx, input.businessId);
    };

    switch (cmd.kind) {
      case 'approve':
        /*
         * 发送 IS REFUSED ON A REPLY THE DISCLOSURE REPLACED.
         *
         * The buyer asked what he was talking to, this text twice failed to
         * say, and he has since been sent the disclosure instead. Sending this
         * exact wording now would follow an honest answer with the evasion it
         * replaced — and it would read, to him, as the answer to his question.
         *
         * Refused here rather than hidden in the UI, because this is the one
         * module that decides whether a draft becomes an outbound message, and
         * a rule enforced anywhere else is a rule the next caller can miss.
         * 改 sends her own words, 不回 skips, 收回 pulls the capability back:
         * only "send this exact text" is refused.
         */
        if (draft.replaced_by_disclosure) {
          return { outcome: 'needs_edit', conversationId: draft.conversation_id, sendText: null };
        }
        await resolve('approved', draft.draft_text);
        // M34.7 — completed work becomes checkable work. This is the producer
        // for 抽查: until it existed, spot_checks had no writer outside the demo
        // seed and no capability in a real tenant could ever be promoted.
        // Capped at three a week and silent — nothing is pushed to the owner.
        await ensureSpotChecks(tx, input.businessId);
        // 0080 — sent as written, it asks what the draft asked.
        return { outcome: 'sent', conversationId: draft.conversation_id, sendText: draft.draft_text, asks: draft.asks, notice: draft.notice, quoteId: draft.quote_id };
      case 'edit':
        // R1 (fix 1) — "Edit & send" with the words unchanged is the draft sent
        // as written, and counts so: the box opens with the draft in it.
        if (sameWords(draft.draft_text, cmd.text)) {
          // G2 (the messaging-policy audit, 2026-10-10) — the draft's own words
          // ARE "send this exact text", so the refusal above holds here too: a
          // reply the disclosure replaced is not sent unchanged through 改. The
          // Send button was covered; the command, typed or posted, was not.
          if (draft.replaced_by_disclosure) {
            return { outcome: 'needs_edit', conversationId: draft.conversation_id, sendText: null };
          }
          await resolve('approved', draft.draft_text);
          await ensureSpotChecks(tx, input.businessId);
          return { outcome: 'sent', conversationId: draft.conversation_id, sendText: draft.draft_text, asks: draft.asks, notice: draft.notice, quoteId: draft.quote_id };
        }
        // sent_text ≠ draft_text is exactly what the training_examples view reads.
        // 0080 — the owner's words ask whatever they ask, which Nomi cannot
        // know: an edit carries no pending question.
        await resolve('edited', cmd.text);
        await ensureSpotChecks(tx, input.businessId);
        return { outcome: 'edited_sent', conversationId: draft.conversation_id, sendText: cmd.text };
      case 'skip':
        await resolve('rejected', null);
        return { outcome: 'skipped', conversationId: draft.conversation_id, sendText: null };
      case 'revoke': {
        await resolve('rejected', null);
        // 收回 = pull the capability back to draft (M5 reduction path, reused).
        await sql`
          update autonomy_policy set mode = 'draft', updated_at = ${now}
           where business_id = ${input.businessId} and capability = ${draft.capability} and mode = 'auto'
        `.execute(tx);
        await sql`
          insert into capability_events (business_id, capability, action, from_mode, to_mode, reasons, actor)
          values (${input.businessId}, ${draft.capability}, 'pause', 'auto', 'draft',
                  array['owner_revoked'], ${input.decidedBy})
        `.execute(tx);
        return { outcome: 'revoked', conversationId: draft.conversation_id, sendText: null };
      }
      case 'unknown':
      default:
        return { outcome: 'unknown', conversationId: draft.conversation_id, sendText: null };
    }
  };

  const result = await withTenantTx(deps.db, input.businessId, async (tx) => {
    const r = await decide(tx);
    // Through the existing worker path, IN THIS TRANSACTION (B7): only approve/edit send. 0135 — the line that
    // answers a stop keeps its mark when it is sent as written; an edit is the owner's own words.
    if (r.sendText && r.conversationId) {
      await deps.kickOutbound(input.businessId, r.conversationId, r.sendText, r.asks ?? null, r.notice ?? null, tx, r.quoteId ?? null);
    }
    return r;
  });

  return { outcome: result.outcome, conversationId: result.conversationId, messageZh: messageFor(result.outcome) };
}

function messageFor(outcome: ApplyOutcome): string {
  switch (outcome) {
    case 'sent': return '已发送。';
    case 'edited_sent': return '已按你的修改发送，这次改法已记下。';
    case 'skipped': return '好的，这条不回。';
    case 'revoked': return '已收回，这项以后先等你确认。';
    case 'already_resolved': return '这条已经处理过了。';
    case 'not_found': return '找不到这条待办。';
    case 'assistant_silenced': return '我们在查一件事，暂时停了助手的发送：这条草稿没有发出，仍留在待办里。你自己发的回复照常送达。';
    case 'assistant_stopped': return '你的助手已在所有渠道停下：这条草稿没有发出，仍留在待办里。你可以直接回复买家，或在「我的公司」让助手重新回复。';
    case 'allowance_used': return '今天的额度已经用完：这条草稿没有发出，仍留在待办里。你自己发的回复照常送达；额度恢复后，这条也可以再发。';
    case 'billing_lapsed': return '付款没有成功，助手暂停了：这条草稿没有发出，仍留在待办里。你自己发的回复照常送达；在「付款」里更新银行卡后，这条也可以再发。';
    case 'billing_trial_over': return '试用已经结束，还没有保存银行卡，所以工作台冻结了：这条草稿没有发出，仍留在待办里。在「账单」里保存一张银行卡后，一切恢复原样，这条也可以再发。';
    case 'needs_edit': return '这条不能照原样发送：买家问她是不是真人，这条没有回答，已经先发了说明。改一下再发。';
    case 'unknown': return '没听懂，回复「发送」照发、「改+内容」改一下、或「不回」跳过。';
  }
}
