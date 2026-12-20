import { sql } from 'kysely';
import type { Tx } from './client.js';
import { faceVersions } from './faces.js';
import { customerValues, SPEND_STATUSES, type CustomerValue, type CustomerReadScope } from './customerValue.js';
import { needsOwnerFor } from './buyersList.js';
import { askedAbout as askedAboutOf } from './askedAbout.js';
import { personRowsOf } from './persons.js';

/**
 * THE WARMTH RUN (2026-10-03), phase 3 — THE PROFILE CARD's facts: who this
 * customer is, at a glance, from any face in the product.
 *
 * The owner: "large photo, name, channel, when they last talked, what they
 * have bought or asked about, total spent, order count, and a flag if they are
 * one of the people waiting on you. One clear action at the bottom: open the
 * full conversation."
 *
 * Every fact is a row the product keeps; nothing is guessed. Spent, orders and
 * "regular" are `customerValues`' (one definition for the whole product);
 * "waiting on you" is the Inbox's own rule AS THE READER SEES IT
 * (`needsOwnerFor` — phase 9: a conversation a colleague holds is theirs, not
 * this reader's "Needs you", and the card said "Waiting for you" over a list
 * that did not), so the card and the list never disagree about who waits.
 * "Asked about" is `askedAbout.ts`'s one reading (phase 9, w4-customers-25):
 * the analysed turns, the prices worked out and what their conversation is
 * about — the card said "Nothing bought or asked about yet" over a quote.
 */
export type CustomerCard = {
  readonly clientId: string;
  readonly name: string | null;
  /** Their country (ISO code), shown on the card — not in the conversation's head (the owner, 2026-11-30). */
  readonly country?: string | null;
  readonly photo: string | null;
  /** The channels they write on, newest conversation first. */
  readonly channels: readonly string[];
  /** Their newest message to the business; null if they never wrote (a contact written to first). */
  readonly lastWrote: Date | null;
  /** What their orders that stand were for (newest first), else what they asked about. */
  readonly bought: readonly { readonly name: string | null; readonly nameZh: string | null; readonly quantity: number | null; readonly unit: string | null }[];
  readonly askedAbout: readonly { readonly name: string | null; readonly nameZh: string | null }[];
  readonly value: CustomerValue;
  readonly waiting: boolean;
  /** The conversation the card's one action opens: the one that needs the reader, else their newest — the Inbox row's door. */
  readonly conversationId: string | null;
};

export async function loadCustomerCard(tx: Tx, clientId: string, viewerId?: string, scope: CustomerReadScope = {}): Promise<CustomerCard | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clientId)) return null;
  const who = (await sql<{ name: string | null; country: string | null }>`
    select coalesce((select m.display_name from clients m where m.id = clients.person_id), display_name) as name,
           coalesce((select m.country from clients m where m.id = clients.person_id), country) as country
      from clients where id = ${clientId}::uuid
      ${scope.realOnly ? sql`and (not exists (select 1 from conversations c where c.client_id = clients.id)
        or exists (select 1 from conversations c where c.client_id = clients.id and not c.owner_testing))` : sql``}`.execute(tx)).rows[0];
  if (!who) return null;

  const conversations = (await sql<{ id: string; channel: string; waiting: boolean }>`
    select c.id::text as id, c.channel, ${needsOwnerFor(viewerId)} as waiting
      from conversations c
     where c.client_id in ${personRowsOf(clientId)}
       ${scope.realOnly ? sql`and not c.owner_testing` : sql``}
     order by 3 desc, (select max(m.sent_at) from messages m where m.conversation_id = c.id and not m.is_duplicate) desc nulls last, c.id
       ${scope.realOnly ? sql`limit 1` : sql``}`.execute(tx)).rows;
  // Where they write: newest conversation first, whichever needs the reader.
  const channels = (await sql<{ channel: string }>`
    select c.channel from conversations c
     where c.client_id in ${personRowsOf(clientId)}
       ${scope.realOnly ? sql`and not c.owner_testing` : sql``}
     group by c.channel
     order by max((select max(m.sent_at) from messages m where m.conversation_id = c.id and not m.is_duplicate)) desc nulls last, c.channel`.execute(tx)).rows;

  const lastWrote = (await sql<{ at: Date | null }>`
    select max(m.sent_at) as at from messages m join conversations c on c.id = m.conversation_id
     where c.client_id in ${personRowsOf(clientId)} and m.direction = 'inbound' and not m.is_duplicate
       ${scope.realOnly ? sql`and not c.owner_testing` : sql``}`.execute(tx)).rows[0]?.at ?? null;

  const bought = (await sql<{ name: string | null; name_zh: string | null; quantity: number | null; unit: string | null }>`
    select p.name, p.name_zh, sum(o.quantity)::int as quantity, min(o.unit) as unit
      from orders o left join products p on p.id = o.product_id
     where o.client_id in ${personRowsOf(clientId)} and o.status = any(${[...SPEND_STATUSES]}::text[])
       ${scope.realOnly ? sql`and not exists (select 1 from conversations tc where tc.id = o.conversation_id and tc.owner_testing)` : sql``}
     group by p.id, p.name, p.name_zh${scope.realOnly ? sql`, o.unit` : sql``}
     order by max(coalesce(o.confirmed_at, o.created_at)) desc${scope.realOnly ? sql`,p.id,o.unit` : sql``} limit 3`.execute(tx)).rows
    .map((r) => ({ name: r.name, nameZh: r.name_zh, quantity: r.quantity, unit: r.unit }));

  const askedAbout = bought.length > 0 ? [] : await askedAboutOf(tx, clientId, 3, scope);

  const [values, faces] = await Promise.all([customerValues(tx, [clientId], new Date(), scope), faceVersions(tx, [clientId])]);
  return {
    clientId, name: who.name, country: who.country, photo: faces.get(clientId) ?? null,
    channels: channels.map((c) => c.channel),
    lastWrote, bought, askedAbout,
    value: values.get(clientId)!,
    waiting: conversations.some((c) => c.waiting),
    conversationId: conversations[0]?.id ?? null,
  };
}
