import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { Money } from '../core/types/money.js';
import { compareDecimal, decimal } from '../core/types/decimal.js';

const ZERO = decimal('0');
import { needsOwnerFor } from './buyersList.js';
import { customerValues, SPEND_STATUSES, REGULAR_ORDERS } from './customerValue.js';
import { faceVersions } from './faces.js';
import { PRICE_GIVEN } from './quotesGiven.js';

/**
 * Surface one follow-up per customer, excluding deletion requests and anyone
 * who needs this reader now. Prefer an unanswered quote, then an unanswered
 * outbound question (3–30 days), then an overdue regular customer.
 * Share the quote rule with Today and the regular-customer rule with profiles.
 * An unanswered inbound message belongs in Needs you, regardless of punctuation.
 */

export type AttentionKind = 'quote' | 'reply' | 'asked' | 'regular';

export type AttentionItem = {
  readonly clientId: string;
  readonly name: string | null;
  readonly photo: string | null;
  /** The conversation a word to them goes into: their newest. */
  readonly conversationId: string;
  readonly kind: AttentionKind;
  /** When the quote or the question went out; for a regular, their last order. */
  readonly since: Date;
  readonly spent: Money | null;
};

export const QUIET_AFTER_DAYS = 3;
export const QUIET_UNTIL_DAYS = 30;
/** A ceiling, not a page: the band shows five and counts the rest. */
const MOST = 200;

/** Nobody already waiting for the reader (as the list counts them), and nobody who asked to be deleted. */
const SLIPPING = (client: ReturnType<typeof sql.ref>, viewerId?: string) => sql<boolean>`(
  not exists (select 1 from conversations c where c.client_id = ${client} and ${needsOwnerFor(viewerId)})
  and not exists (select 1 from deletion_requests dr
                   where dr.client_id = ${client} and dr.scope = 'buyer' and dr.state = 'open')
  -- Jury fix C7 (0248) — a sender set aside as spam, blocked or not a customer has not "gone quiet" on anyone.
  and not exists (select 1 from clients nq where nq.id = ${client} and nq.not_customer_at is not null))`;

export async function readAttention(tx: Tx, now: Date, viewerId?: string): Promise<readonly AttentionItem[]> {
  const from = new Date(now.getTime() - QUIET_UNTIL_DAYS * 86_400_000);
  const to = new Date(now.getTime() - QUIET_AFTER_DAYS * 86_400_000);

  const quotes = (await sql<{ client_id: string; since: Date }>`
    with sent as (
      select distinct on (c.client_id) c.client_id, q.created_at as since
        from quotes q
        join conversations c on c.id = q.conversation_id and c.is_active
       where ${PRICE_GIVEN}
       order by c.client_id, q.created_at desc
    )
    select s.client_id::text as client_id, s.since from sent s
     where s.since >= ${from}::timestamptz and s.since <= ${to}::timestamptz
       and not exists (select 1 from messages m join conversations c on c.id = m.conversation_id
                        where c.client_id = s.client_id and m.direction = 'inbound' and m.sent_at > s.since)
       and ${SLIPPING(sql.ref('s.client_id'), viewerId)}
     limit ${MOST}`.execute(tx)).rows;

  // Our question unanswered (REPLY), or theirs (ASKED): the newest message of all their conversations, either way.
  const replies = (await sql<{ client_id: string; since: Date; direction?: string }>`
    select cl.id::text as client_id, lw.sent_at as since, lw.direction
      from clients cl
      cross join lateral (select m.direction, m.sent_at, m.text_content
                            from messages m join conversations c on c.id = m.conversation_id
                           where c.client_id = cl.id
                           order by m.sent_at desc, m.id desc limit 1) lw
     where lw.sent_at >= ${from}::timestamptz and lw.sent_at <= ${to}::timestamptz
       and lw.text_content ~ '[?？؟]'
       -- Jury fix C1 (DESK-1): a customer WE never answered is not "quiet" — they are in "Needs you" from the first
       -- minute (UNANSWERED, buyersList.ts). Only our own unanswered question is a relationship slipping.
       and lw.direction = 'outbound'
       and ${SLIPPING(sql.ref('cl.id'), viewerId)}
     limit ${MOST}`.execute(tx)).rows;

  // Regulars: found by the same rule customerValue.ts counts by; judged by it.
  const regulars = (await sql<{ client_id: string }>`
    select o.client_id::text as client_id from orders o
     where o.status = any(${[...SPEND_STATUSES]}::text[])
       and ${SLIPPING(sql.ref('o.client_id'), viewerId)}
     group by o.client_id having count(*) >= ${REGULAR_ORDERS}
     limit ${MOST}`.execute(tx)).rows;

  const kindOf = new Map<string, { kind: AttentionKind; since: Date }>();
  for (const r of quotes) kindOf.set(r.client_id, { kind: 'quote', since: r.since });
  for (const r of replies) if (!kindOf.has(r.client_id)) kindOf.set(r.client_id, { kind: r.direction === 'inbound' ? 'asked' : 'reply', since: r.since });
  const values = await customerValues(tx, [...new Set([...kindOf.keys(), ...regulars.map((r) => r.client_id)])], now);
  for (const r of regulars) {
    const quiet = values.get(r.client_id)?.quietSince ?? null;
    if (quiet && !kindOf.has(r.client_id)) kindOf.set(r.client_id, { kind: 'regular', since: quiet });
  }
  const ids = [...kindOf.keys()];
  if (ids.length === 0) return [];

  // Who they are, and the conversation a word to them goes into: the one with the newest message.
  const who = new Map((await sql<{ id: string; name: string | null; conversation_id: string | null }>`
    select cl.id::text as id, cl.display_name as name,
           (select c.id::text from conversations c where c.client_id = cl.id
             order by (select max(m.sent_at) from messages m where m.conversation_id = c.id) desc nulls last,
                      c.created_at desc, c.id desc
             limit 1) as conversation_id
      from clients cl where cl.id = any(${ids}::uuid[])`.execute(tx)).rows.map((r) => [r.id, r]));
  const photos = await faceVersions(tx, ids);

  return ids.flatMap((id): AttentionItem[] => {
    const w = who.get(id);
    const k = kindOf.get(id)!;
    if (!w?.conversation_id) return [];
    return [{
      clientId: id, name: w.name, photo: photos.get(id) ?? null, conversationId: w.conversation_id,
      kind: k.kind, since: k.since, spent: values.get(id)?.spent ?? null,
    }];
  }).sort((a, b) => compareDecimal(b.spent?.amount ?? ZERO, a.spent?.amount ?? ZERO)
    || b.since.getTime() - a.since.getTime() || (a.clientId < b.clientId ? -1 : 1));
}

/**
 * Today's "went quiet after a price" (phase 9, w4-customers-02): the band's
 * first customer of the QUOTE kind, in the band's own order — read by the
 * band's own function, so the two cannot name different people. Null when
 * the band holds none.
 */
export async function quietAfterPrice(tx: Tx, now: Date, viewerId?: string): Promise<AttentionItem | null> {
  return (await readAttention(tx, now, viewerId)).find((a) => a.kind === 'quote') ?? null;
}
