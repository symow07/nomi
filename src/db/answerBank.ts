/**
 * Rule 153 (0272) — the answer bank's queries: find a kept answer, keep a reply, count a use. The rules of what is
 * kept and what counts as the same question are in src/core/conversation/answerBank.ts; the one reading of "close
 * enough" is `answer_bank_find` (migrations/0272_answer_bank.sql).
 */
import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { AnswerBankRepo } from './ports.js';
import type { BusinessId } from '../core/types/ids.js';
import { keepable } from '../core/conversation/answerBank.js';

/** How long an answer sent alone waits before it counts: a person who stepped in within the day corrected it. */
export const SENT_ALONE_WAIT_HOURS = 24;

export function answerBankRepo(tx: Tx, businessId: BusinessId): AnswerBankRepo {
  return {
    async find(q) {
      const r = (await sql<{ id: string; question: string; answer: string; closeness: number; via: string }>`
        select id, question, answer, closeness, via from answer_bank_find(
          ${q.language}, ${q.productId}::uuid, ${q.phase}, ${q.first}, ${q.key},
          ${q.meaning ? [...q.meaning] : null}::real[], ${q.meaningMin}::real, ${q.wordsMin}::real)`.execute(tx)).rows[0];
      return r ? { id: r.id, question: r.question, answer: r.answer, closeness: Number(r.closeness), via: r.via === 'meaning' ? 'meaning' : 'words' } : null;
    },

    async keep(e) {
      // The customer's first name, so a reply that greets them by it is never said to anyone else.
      const name = (await sql<{ n: string | null }>`
        select cl.display_name as n from conversations c join clients cl on cl.id = c.client_id
         where c.id = ${e.conversationId}::uuid and c.business_id = ${businessId}::uuid`.execute(tx)).rows[0]?.n ?? null;
      if (!keepable(e.answer, name)) return;
      await sql`
        insert into answer_bank (business_id, conversation_id, turn_message_id, draft_id, question, question_key, language,
                                 product_id, phase, first_message, answer, source, status, active_from, meaning)
        values (${businessId}::uuid, ${e.conversationId}::uuid, ${e.turnMessageId}, ${e.draftId}::uuid,
                ${e.question.slice(0, 2000)}, ${e.key}, ${e.language}, ${e.productId}::uuid, ${e.phase}, ${e.first},
                ${e.answer}, ${e.draftId === null ? 'sent_alone' : 'approved'},
                ${e.draftId === null ? 'active' : 'awaiting'},
                now() + ${e.draftId === null ? `${SENT_ALONE_WAIT_HOURS} hours` : '0 hours'}::interval,
                ${e.meaning ? [...e.meaning] : null}::real[])
        on conflict (business_id, turn_message_id) do nothing`.execute(tx);
    },

    async used(id) {
      await sql`update answer_bank set uses = uses + 1, last_used_at = now()
                 where id = ${id}::uuid and business_id = ${businessId}::uuid`.execute(tx);
    },
  };
}

/**
 * The owner decided a draft (src/pipeline/approve.ts): its kept reply counts from now, as sent or in the owner's own
 * words, and an older answer to the same question gives way to it; a draft not sent is never said again.
 */
export async function decideBanked(tx: Tx, businessId: string, draftId: string, decision: 'approved' | 'edited' | 'rejected', words: string | null): Promise<void> {
  if (decision === 'rejected') {
    await sql`update answer_bank set status = 'retired', retired_at = now(), retired_by = 'not_sent'
               where business_id = ${businessId}::uuid and draft_id = ${draftId}::uuid and status = 'awaiting'`.execute(tx);
    return;
  }
  const kept = (await sql<{ id: string }>`
    update answer_bank set status = 'active', active_from = now(),
           source = ${decision === 'edited' ? 'owner_edited' : 'approved'},
           answer = case when ${decision === 'edited'} then ${words ?? ''} else answer end
     where business_id = ${businessId}::uuid and draft_id = ${draftId}::uuid and status = 'awaiting'
       and (${decision} = 'approved' or length(btrim(${words ?? ''})) between 2 and 1200)
     returning id`.execute(tx)).rows[0];
  if (!kept) {
    await sql`update answer_bank set status = 'retired', retired_at = now(), retired_by = 'not_kept'
               where business_id = ${businessId}::uuid and draft_id = ${draftId}::uuid and status = 'awaiting'`.execute(tx);
    return;
  }
  await sql`
    update answer_bank o set status = 'retired', retired_at = now(), retired_by = 'replaced'
      from answer_bank n
     where n.id = ${kept.id}::uuid and o.business_id = n.business_id and o.id <> n.id and o.status = 'active'
       and o.question_key = n.question_key and o.language = n.language and o.phase = n.phase
       and o.first_message = n.first_message and o.product_id is not distinct from n.product_id`.execute(tx);
}
