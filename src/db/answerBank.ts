/**
 * Rule 153 (0272) — the answer bank's queries: find a kept answer, keep a reply (whatever became of it), count a use,
 * and learn the owner's own replies. The rules of what may be said again and what counts as the same question are in
 * src/core/conversation/answerBank.ts; the one reading of "close enough" is `answer_bank_find`
 * (migrations/0272_answer_bank.sql).
 */
import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { AnswerBankRepo } from './ports.js';
import type { BusinessId } from '../core/types/ids.js';
import { namesAnAssistant, questionKey, sayableToOthers } from '../core/conversation/answerBank.js';
import { notOwnerTesting } from './handled.js';

/** How long an answer sent alone waits before it counts: a person who stepped in within the day corrected it. */
export const SENT_ALONE_WAIT_HOURS = 24;
/** The owner's replies learned in one go, newest first; the rest wait for the next turn. */
const OWNER_REPLIES_A_TURN = 20;
/** How far back the owner's replies are learned from. */
const OWNER_REPLIES_DAYS = 90;

const KEPT_AS = {
  sent_alone: { source: 'sent_alone', status: 'active' },
  draft: { source: 'model_draft', status: 'awaiting' },
  unsent: { source: 'model_unsent', status: 'retired' },
  refused: { source: 'model_refused', status: 'refused' },
  owner_typed: { source: 'owner_typed', status: 'active' },
} as const;

async function whose(tx: Tx, businessId: BusinessId | string, conversationId: string): Promise<{ name: string | null; testing: boolean }> {
  const r = (await sql<{ n: string | null; t: boolean }>`
    select cl.display_name as n, coalesce(c.owner_testing, false) as t from conversations c join clients cl on cl.id = c.client_id
     where c.id = ${conversationId}::uuid and c.business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  return { name: r?.n ?? null, testing: r?.t === true };
}
const customerName = async (tx: Tx, businessId: BusinessId | string, conversationId: string): Promise<string | null> =>
  (await whose(tx, businessId, conversationId)).name;

/** Rule 154 — every name this workspace's assistants carry: an answer that says one is never said again. */
const assistantNames = async (tx: Tx, businessId: BusinessId | string): Promise<string[]> =>
  (await sql<{ name: string }>`select name from assistants where business_id = ${businessId}::uuid`.execute(tx)).rows.map((r) => r.name);

export function answerBankRepo(tx: Tx, businessId: BusinessId): AnswerBankRepo {
  let names: Promise<string[]> | null = null;
  const named = async (answer: string): Promise<boolean> => namesAnAssistant(answer, await (names ??= assistantNames(tx, businessId)));
  type Keep = Parameters<AnswerBankRepo['keep']>[0];
  const insert = async (e: Omit<Keep, 'as'> & { as: keyof typeof KEPT_AS }): Promise<boolean> => {
    if (!e.key || !e.answer.trim()) return false;
    const how = KEPT_AS[e.as];
    const who = await whose(tx, businessId, e.conversationId);
    const whyNot = [...new Set([
      ...e.whyNot,
      ...(sayableToOthers(e.answer, who.name) ? [] : ['personal']),
      ...(await named(e.answer) ? ['identity'] : []),
      ...(who.testing ? ['test_conversation'] : []),
      ...(/^[a-z]{2}$/.test(e.language) ? [] : ['language_unknown']),
    ])];
    // Said again only from what reached a customer, or will once the owner decides.
    const reusable = whyNot.length === 0 && (e.as === 'sent_alone' || e.as === 'draft' || e.as === 'owner_typed');
    const r = await sql`
      insert into answer_bank (business_id, conversation_id, turn_message_id, attempt, draft_id, question, question_key,
                               language, product_id, phase, first_message, priced, answer, source, status, reusable,
                               why_not, active_from, meaning, retired_at, retired_by)
      values (${businessId}::uuid, ${e.conversationId}::uuid, ${e.turnMessageId}, ${e.attempt ?? 0}, ${e.draftId}::uuid,
              ${e.question.slice(0, 4000)}, ${e.key}, ${e.language}, ${e.productId}::uuid, ${e.phase}, ${e.first},
              ${e.priced}, ${e.answer.slice(0, 8000)}, ${how.source}, ${how.status}, ${reusable}, ${whyNot}::text[],
              now() + ${e.as === 'sent_alone' ? `${SENT_ALONE_WAIT_HOURS} hours` : '0 hours'}::interval,
              ${e.meaning ? [...e.meaning] : null}::real[],
              ${how.status === 'retired' ? sql`now()` : null}, ${how.status === 'retired' ? 'not_sent' : null})
      on conflict (business_id, turn_message_id, attempt) do nothing`.execute(tx);
    return Number(r.numAffectedRows ?? 0) > 0;
  };

  return {
    async find(q) {
      const r = (await sql<{ id: string; question: string; answer: string; closeness: number; via: string }>`
        select id, question, answer, closeness, via from answer_bank_find(
          ${q.language}, ${q.productId}::uuid, ${q.phase}, ${q.first}, ${q.priced}, ${q.key},
          ${q.meaning ? [...q.meaning] : null}::real[], ${q.meaningMin}::real, ${q.wordsMin}::real)`.execute(tx)).rows[0];
      // Rule 154 — kept before the assistant lost its name, an answer may still say one: never said again.
      if (r && await named(r.answer)) return null;
      return r ? { id: r.id, question: r.question, answer: r.answer, closeness: Number(r.closeness), via: r.via === 'meaning' ? 'meaning' : 'words' } : null;
    },

    async keep(e) { await insert(e); },

    async used(id) {
      await sql`update answer_bank set uses = uses + 1, last_used_at = now()
                 where id = ${id}::uuid and business_id = ${businessId}::uuid`.execute(tx);
    },

    /*
     * The owner's own words to a customer — typed in Nomi (an outbound row of origin 'owner') or in the channel's own
     * app (Meta's echo) — each with the customer's last message before it, when they are the first thing said after
     * it and within the day (a follow-up is not an answer); the conversation's stage and product as they are now. A
     * test conversation's are kept and never said again.
     */
    async learnOwnerReplies() {
      const rows = (await sql<{
        id: string; conversation_id: string; answer: string; question: string; language: string | null;
        phase: string; product_id: string | null; first: boolean; testing: boolean;
      }>`
        select m.id::text as id, m.conversation_id::text as conversation_id, m.text_content as answer, q.text_content as question,
               coalesce(q.detected_language, cl.preferred_language) as language,
               c.phase, cs.identified_product_id::text as product_id,
               not exists (select 1 from messages p where p.conversation_id = m.conversation_id and p.direction = 'outbound'
                                                     and p.sent_at < q.sent_at) as first,
               not (${notOwnerTesting('m.conversation_id')}) as testing
          from messages m
          join conversations c on c.id = m.conversation_id and c.business_id = ${businessId}::uuid
          join clients cl on cl.id = c.client_id
          left join conversation_state cs on cs.conversation_id = c.id
          left join outbound_messages o on m.external_id = 'out:' || o.id::text
          join lateral (select i.text_content, i.detected_language, i.sent_at from messages i
                         where i.conversation_id = m.conversation_id and i.direction = 'inbound' and i.sent_at <= m.sent_at
                           and coalesce(btrim(i.text_content), '') <> ''
                         order by i.sent_at desc limit 1) q on true
         where m.direction = 'outbound' and (o.origin = 'owner' and o.kind = 'text' or o.id is null and m.external_id like 'echo:%')
           -- The first thing said after the question, within the day: an answer to it, not a follow-up.
           and m.sent_at <= q.sent_at + interval '24 hours'
           and not exists (select 1 from messages b where b.conversation_id = m.conversation_id and b.direction = 'outbound'
                                                      and b.sent_at >= q.sent_at and b.sent_at < m.sent_at)
           and coalesce(btrim(m.text_content), '') <> ''
           and m.sent_at > now() - make_interval(days => ${OWNER_REPLIES_DAYS})
           and not exists (select 1 from answer_bank b where b.business_id = ${businessId}::uuid
                                                       and b.turn_message_id = 'owner:' || m.id::text)
         order by m.sent_at desc limit ${OWNER_REPLIES_A_TURN}`.execute(tx)).rows;
      let learned = 0;
      for (const r of rows) {
        const head = (r.language ?? '').slice(0, 2).toLowerCase();
        const known = /^[a-z]{2}$/.test(head) && head !== 'un';
        const ok = await insert({
          conversationId: r.conversation_id, turnMessageId: `owner:${r.id}`, draftId: null,
          question: r.question, key: questionKey(r.question), language: known ? head : 'und',
          productId: r.product_id, phase: r.phase, first: r.first, priced: false, answer: r.answer, meaning: null,
          as: 'owner_typed',
          whyNot: [...(known ? [] : ['language_unknown']), ...(r.testing ? ['test_conversation'] : [])],
        });
        if (ok) learned++;
      }
      return learned;
    },
  };
}

/**
 * The owner decided a draft (src/pipeline/approve.ts): its kept reply counts from now, as sent or in the owner's own
 * words, and an older answer to the same question gives way to it; a draft not sent stays kept and is never said.
 */
export async function decideBanked(tx: Tx, businessId: string, draftId: string, decision: 'approved' | 'edited' | 'rejected', words: string | null): Promise<void> {
  const row = (await sql<{ id: string; conversation_id: string; why_not: string[] }>`
    select id, conversation_id::text as conversation_id, why_not from answer_bank
     where business_id = ${businessId}::uuid and draft_id = ${draftId}::uuid and status = 'awaiting' limit 1`.execute(tx)).rows[0];
  if (!row) return;
  if (decision === 'rejected') {
    await sql`update answer_bank set status = 'retired', reusable = false, retired_at = now(), retired_by = 'not_sent'
               where id = ${row.id}::uuid`.execute(tx);
    return;
  }
  // The owner's words are judged as any other: one that names the customer is kept, never said to another.
  const said = decision === 'edited' ? (words ?? '') : null;
  const whyNot = said === null ? row.why_not : [...new Set([
    ...row.why_not.filter((w) => w !== 'personal'),
    ...(sayableToOthers(said, await customerName(tx, businessId, row.conversation_id)) ? [] : ['personal']),
  ])];
  await sql`
    update answer_bank set status = 'active', active_from = now(),
           source = ${decision === 'edited' ? 'owner_edited' : 'approved'},
           answer = coalesce(${said}, answer), why_not = ${whyNot}::text[], reusable = ${whyNot.length === 0}
     where id = ${row.id}::uuid`.execute(tx);
  if (whyNot.length > 0) return;
  await sql`
    update answer_bank o set status = 'retired', retired_at = now(), retired_by = 'replaced'
      from answer_bank n
     where n.id = ${row.id}::uuid and o.business_id = n.business_id and o.id <> n.id and o.status = 'active' and o.reusable
       and o.question_key = n.question_key and o.language = n.language and o.phase = n.phase
       and o.first_message = n.first_message and o.priced = n.priced and o.product_id is not distinct from n.product_id`.execute(tx);
}
