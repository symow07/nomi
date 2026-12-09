import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { type Money, moneyFromRow } from '../core/types/money.js';
import { readCustomerSelection, type CustomerSelection } from './customers.js';
import { personRowsOf } from './persons.js';
import { labelsOf } from './labels.js';
import { WAITING_SINCE } from './buyersList.js';
import { invoiceKey } from './booksInvoices.js';
import { readDetails } from './customerEdits.js';

/**
 * Rule 148 (2026-12-09) — THE CUSTOMER PREVIEW: the card a face opens, over any page.
 *
 * The owner: the card "doesn't have anything useful, and it looks ugly, misaligned". He picked design A, a profile
 * card with what a seller wants at a glance: their last words, how long they have waited, orders, what they spent,
 * what they still owe on an invoice, their labels, the language they write in. Every figure is a row the product
 * keeps; nothing is guessed. The record's own facts (`readCustomerSelection`) are read the one way they always are,
 * so the card and the customer's page never disagree.
 */
export type CustomerPreview = {
  readonly selection: CustomerSelection;
  /** Their newest words to the business, on any of the person's conversations; null if they never wrote. */
  readonly lastSaid: { readonly text: string | null; readonly at: Date } | null;
  /** Since when the conversation the card opens has waited for an answer; null when nobody waits on a reply. */
  readonly waitingSince: Date | null;
  /** The language they write in (a stated one first), as a code; null when unknown. */
  readonly language: string | null;
  readonly labels: readonly { readonly id: string; readonly name: string }[];
  /** What they owe on issued invoices, by currency; one invoice is named so the card can open it. Null without Books. */
  readonly owed: readonly { readonly money: Money; readonly invoices: number; readonly one: { readonly id: string; readonly key: string } | null }[] | null;
};

export async function loadCustomerPreview(tx: Tx, o: { readonly businessId: BusinessId; readonly clientId: string; readonly viewerId?: string; readonly books: boolean }):
  Promise<CustomerPreview | null> {
  const selection = await readCustomerSelection(tx, { businessId: o.businessId, clientId: o.clientId, ...(o.viewerId ? { viewerId: o.viewerId } : {}) });
  if (!selection) return null;
  const id = selection.card.clientId;
  const said = (await sql<{ text: string | null; at: Date }>`
    select m.text_content as text, m.sent_at as at from messages m join conversations c on c.id = m.conversation_id
     where c.client_id in ${personRowsOf(id)} and not c.owner_testing and m.direction = 'inbound'
     order by m.sent_at desc, m.id desc limit 1`.execute(tx)).rows[0] ?? null;
  const conversation = selection.card.waiting ? selection.card.conversationId : null;
  const waitingSince = conversation ? (await sql<{ since: Date | null }>`
    select ${WAITING_SINCE} as since from conversations c where c.id = ${conversation}::uuid`.execute(tx)).rows[0]?.since ?? null : null;
  // The language the customer's page shows (a stated one first): the same reading, never a second one.
  const language = (await readDetails(tx, o.businessId, id))?.language || null;
  const labels = await labelsOf(tx, o.businessId, id);
  const owed = o.books ? (await sql<{ currency: string; owed: string; invoices: number; one_id: string | null; one_year: number | null; one_number: number | null }>`
    with open as (
      select i.id, i.year, i.number, i.currency, (invoice_total(i.id) - invoice_credited(i.id) - invoice_paid(i.id)) as owed
        from invoices i join parties p on p.business_id = i.business_id and p.id = i.party_id
       where i.business_id = ${o.businessId}::uuid and i.state = 'issued' and p.client_id in ${personRowsOf(id)})
    select currency, sum(owed)::text as owed, count(*)::int as invoices,
           (array_agg(id::text order by year desc, number desc))[1] as one_id,
           (array_agg(year order by year desc, number desc))[1] as one_year,
           (array_agg(number order by year desc, number desc))[1] as one_number
      from open where owed > 0 group by currency order by sum(owed) desc`.execute(tx)).rows
    .flatMap((r) => { const money = moneyFromRow(r.owed, r.currency); return money ? [{ money, invoices: r.invoices,
      one: r.invoices === 1 && r.one_id && r.one_year !== null && r.one_number !== null ? { id: r.one_id, key: invoiceKey(r.one_year, r.one_number) } : null }] : []; }) : null;
  return { selection, lastSaid: said, waitingSince, language: language && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(language) ? language : null, labels, owed };
}
