import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { SURVEY_CLOSED_EVERY_MS, SURVEY_DELAY_MS } from '../core/conversation/survey.js';

/**
 * Jury fix K4 (0260) — "How did we do?" after a closed conversation, and what Reports reads of every question asked.
 * Kept apart from `surveys.ts` (which queues the question for sending) so that the pages and the advisor that read
 * these reach nothing that sends.
 */

/**
 * Jury fix K4 (0260) — a conversation marked done: with the after-close switch on, one question is due ten minutes
 * later, unless this customer was asked after a closed conversation within the month, already has one due, or never
 * wrote in this conversation. Written in the transaction that marks it done.
 */
export async function noteSurveyAfterClose(tx: Tx, businessId: BusinessId, conversationId: string, now: Date): Promise<boolean> {
  const r = await sql`insert into survey_asks (business_id, client_id, conversation_id, due_at, trigger)
    select c.business_id, c.client_id, c.id, ${new Date(now.getTime() + SURVEY_DELAY_MS)}, 'closed'
      from conversations c join businesses b on b.id = c.business_id
     where c.business_id = ${businessId}::uuid and c.id = ${conversationId}::uuid and b.surveys_after_close
       and exists (select 1 from messages m where m.conversation_id = c.id and m.direction = 'inbound')
       and not exists (select 1 from survey_asks a where a.client_id = c.client_id and a.trigger = 'closed'
                        and (a.state = 'due' or a.created_at > ${new Date(now.getTime() - SURVEY_CLOSED_EVERY_MS)}))`.execute(tx);
  return (r.numAffectedRows ?? 0n) > 0n;
}

export type Satisfaction = { readonly asked: number; readonly answered: number; readonly average: number | null };

/** Jury fix K4 — for Reports: questions asked in the window (either kind), how many were answered, the average score. */
export async function satisfactionBetween(tx: Tx, businessId: BusinessId, from: Date, to: Date): Promise<Satisfaction> {
  const r = (await sql<{ asked: number; answered: number; average: string | null }>`
    select count(*)::int as asked, count(*) filter (where s.state = 'answered')::int as answered,
           round(avg(s.score), 1)::text as average
      from survey_asks s where s.business_id = ${businessId}::uuid and s.state in ('sent', 'answered')
       and s.asked_at >= ${from} and s.asked_at < ${to}`.execute(tx)).rows[0];
  return { asked: r?.asked ?? 0, answered: r?.answered ?? 0, average: r?.average == null ? null : Number(r.average) };
}
