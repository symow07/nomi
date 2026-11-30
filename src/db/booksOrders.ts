import { sql } from 'kysely';
import type { Tx } from './client.js';
import { parseDecimal } from '../core/types/decimal.js';
import type { EntryRefusal } from './booksEntries.js';
import { draftInvoice } from './booksInvoices.js';

/**
 * A NOMI ORDER INTO THE BOOKS — through an INVOICE (D0, 0187; was C1's party-less entry). A confirmed order
 * (confirmed, in production or shipped — never one waiting, never one cancelled) is a sale, and a sale is owed by
 * someone: so it becomes a DRAFT INVOICE for the customer the owner chooses among the books' parties, one line —
 * the order's reference, its total, the owner's sales account, and the tax code the owner chooses (or none) — on the
 * day it was confirmed. Issuing it posts what every invoice posts: the receivable debited WITH THE CUSTOMER on it, so
 * receivables age by customer and a payment has its invoice to meet; the sale and its tax credited.
 *
 * Once per order: the database keeps one invoice per order that is not discarded (0187), and an order entered the
 * old way (C1, `journal_entries.source_order_id`) is not offered again either. The buyer's name is shown to the owner
 * on the page and NEVER written into the books: a party is the books' own record, not a buyer (docs/PHASE-5.md,
 * "Decisions — a party is not a buyer").
 */
export type OrderToEnter = {
  readonly id: string; readonly reference: string; readonly confirmedOn: string; readonly total: string; readonly currency: string;
  readonly buyer: string | null;
};

/**
 * The orders that wait for the books, oldest first, a hundred at most — or, with `only`, that ONE order if it waits
 * (the draft of a single order must find it however many are ahead of it: 2026-11-30, the tester's finding — the
 * order just confirmed is the newest, and with a hundred waiting it was not on the list). The day it was confirmed is
 * the WORKSPACE's day (`businesses.timezone`), not the database's: late on a month's last day in UTC, a workspace
 * east of it is already in the next month.
 */
export async function ordersToEnter(tx: Tx, businessId: string, only?: string): Promise<OrderToEnter[]> {
  return (await sql<OrderToEnter>`
    select o.id::text as id, o.order_reference as reference,
           (coalesce(o.confirmed_at, o.created_at) at time zone coalesce((select b.timezone from businesses b where b.id = o.business_id), 'UTC'))::date::text as "confirmedOn",
           o.total_value_usd::text as total, o.currency, c.display_name as buyer
      from orders o left join clients c on c.id = o.client_id
     where o.business_id = ${businessId}::uuid and o.status in ('confirmed', 'in_production', 'shipped')
       and o.total_value_usd > 0 and (${only ?? null}::uuid is null or o.id = ${only ?? null}::uuid)
       and not exists (select 1 from journal_entries e where e.business_id = o.business_id and e.source_order_id = o.id and e.state <> 'discarded')
       and not exists (select 1 from invoices i where i.business_id = o.business_id and i.source_order_id = o.id and i.state <> 'discarded')
     order by coalesce(o.confirmed_at, o.created_at), o.order_reference limit 100`.execute(tx)).rows;
}

export type BooksAccounts = {
  readonly salesJournalId: string | null; readonly receivableAccountId: string | null; readonly salesAccountId: string | null;
  readonly fxLossAccountId: string | null; readonly fxGainAccountId: string | null;
};

export async function booksAccountsOf(tx: Tx, businessId: string): Promise<BooksAccounts> {
  const r = (await sql<{ sj: string | null; ra: string | null; sa: string | null; fl: string | null; fg: string | null }>`
    select sales_journal_id::text as sj, receivable_account_id::text as ra, sales_account_id::text as sa,
           fx_loss_account_id::text as fl, fx_gain_account_id::text as fg
      from books_settings where business_id = ${businessId}::uuid`.execute(tx)).rows[0];
  return { salesJournalId: r?.sj ?? null, receivableAccountId: r?.ra ?? null, salesAccountId: r?.sa ?? null,
    fxLossAccountId: r?.fl ?? null, fxGainAccountId: r?.fg ?? null };
}

/** The owner's choice; ids the workspace does not hold are refused by the database's own keys. */
export async function saveBooksAccounts(tx: Tx, businessId: string, a: BooksAccounts): Promise<void> {
  await sql`insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id, fx_loss_account_id, fx_gain_account_id)
    values (${businessId}::uuid, ${a.salesJournalId}::uuid, ${a.receivableAccountId}::uuid, ${a.salesAccountId}::uuid, ${a.fxLossAccountId}::uuid, ${a.fxGainAccountId}::uuid)
    on conflict (business_id) do update set sales_journal_id = excluded.sales_journal_id, receivable_account_id = excluded.receivable_account_id,
      sales_account_id = excluded.sales_account_id, fx_loss_account_id = excluded.fx_loss_account_id, fx_gain_account_id = excluded.fx_gain_account_id`.execute(tx);
}

export async function draftInvoiceFromOrder(tx: Tx, businessId: string, orderId: string, partyId: string, taxCodeId: string | null, by: string):
  Promise<{ readonly kind: 'drafted'; readonly id: string } | EntryRefusal | { readonly kind: 'refused'; readonly reason: 'accounts_not_set' | 'not_an_order' | 'no_customer' | 'tax_not_found'; readonly detail: null }> {
  const a = await booksAccountsOf(tx, businessId);
  if (!a.salesJournalId || !a.receivableAccountId || !a.salesAccountId) return { kind: 'refused', reason: 'accounts_not_set', detail: null };
  const order = (await ordersToEnter(tx, businessId, orderId))[0];
  const total = order ? parseDecimal(order.total) : null;
  if (!order || total === null) return { kind: 'refused', reason: 'not_an_order', detail: null };
  const party = (await sql<{ id: string }>`select id::text as id from parties where business_id = ${businessId}::uuid and id = ${partyId}::uuid
    and kind = 'customer' and is_active`.execute(tx)).rows[0];
  if (!party) return { kind: 'refused', reason: 'no_customer', detail: null };
  // A tax code is the workspace's own, asked before the line is written: the line's key (business_id, tax_code_id)
  // would refuse any other, and that refusal inside this transaction was a 500 (found by the authorization walk).
  if (taxCodeId !== null && !(await sql<{ id: string }>`select id::text as id from tax_codes where business_id = ${businessId}::uuid and id = ${taxCodeId}::uuid`
    .execute(tx)).rows[0]) return { kind: 'refused', reason: 'tax_not_found', detail: null };
  // Two drafts of one order at once: the database's index keeps one; the other is told it is already entered.
  try {
    return await draftInvoice(tx, businessId, by, {
      sourceOrderId: order.id, partyId: party.id, issueDate: order.confirmedOn, dueDate: null, currency: order.currency, label: order.reference,
      lines: [{ label: order.reference, quantity: parseDecimal('1')!, unitPrice: total, accountId: a.salesAccountId, taxCodeId }],
    });
  } catch (e) {
    if (String((e as { code?: unknown } | null)?.code ?? '') === '23505') return { kind: 'refused', reason: 'not_an_order', detail: null };
    throw e;
  }
}

/**
 * A CONFIRMED ORDER DRAFTS ITS INVOICE BY ITSELF (the owner, 2026-11-30: "Draft it automatically").
 *
 * The owner's tap that confirms an order (pipeline/orderProposal.ts) drafts the order's invoice in the same
 * transaction — the same one line `draftInvoiceFromOrder` writes, with no tax code. A DRAFT ONLY: it posts nothing
 * and takes no number; checking it, changing it and issuing it stay the owner's.
 *
 * WHO IT IS MADE OUT TO. A party is not a buyer and is never linked to one (docs/PHASE-5.md, decision 17), and the
 * buyer's name is never written into the books — so the draft cannot be for "this customer". It is for ONE STAND-IN
 * customer the workspace's books hold under the code `ORDERS`, made the first time it is needed and named in the
 * language of whoever confirmed. It is the owner's party from then on: renamed on its page like any other, and
 * changed on each draft, before issuing, where an invoice has to name who it is to.
 *
 * NOTHING HERE CAN STOP AN ORDER. The books not set up (no sales journal, receivable or sales account), the stand-in
 * switched off or its code taken by a supplier, a locked period, a failure of any kind: the order is confirmed all
 * the same, nothing is drafted, and the order waits on "Orders into the books" as every order did before. All of it
 * runs inside a savepoint, so whatever it wrote before a refusal is taken back (the stand-in too).
 *
 * ONLY FOR SOMEONE WHO MAY POST IN THE BOOKS. Staff record orders and the books are closed to them by the database
 * itself (the `not_for_staff` policy on parties and invoices): the caller does not ask for a draft on a staff
 * member's tap, and the order waits on "Orders into the books" for the owner.
 */
export const ORDER_PARTY_CODE = 'ORDERS';
export type OrderInvoiceSkip = 'accounts_not_set' | 'stand_in_off' | 'refused' | 'failed';
export type OrderInvoiceOutcome = { readonly kind: 'drafted'; readonly id: string } | { readonly kind: 'skipped'; readonly reason: OrderInvoiceSkip; /** What was thrown, for the error recorder: only with `failed`. */ readonly error?: unknown };

/** The stand-in's id: found by its code, made where the code is free; null where the owner switched it off or it is not a customer. */
async function orderPartyOf(tx: Tx, businessId: string, name: string): Promise<string | null> {
  const made = (await sql<{ id: string }>`insert into parties (business_id, code, name, kind)
    values (${businessId}::uuid, ${ORDER_PARTY_CODE}, ${name}, 'customer')
    on conflict (business_id, code) do nothing returning id::text as id`.execute(tx)).rows[0];
  if (made) return made.id;
  return (await sql<{ id: string }>`select id::text as id from parties where business_id = ${businessId}::uuid and code = ${ORDER_PARTY_CODE}
    and kind = 'customer' and is_active`.execute(tx)).rows[0]?.id ?? null;
}

export async function draftInvoiceOnConfirm(tx: Tx, businessId: string, orderId: string, by: string, standInName: string): Promise<OrderInvoiceOutcome> {
  await sql`savepoint order_invoice`.execute(tx);
  const skip = async (reason: OrderInvoiceSkip, error?: unknown): Promise<OrderInvoiceOutcome> => {
    await sql`rollback to savepoint order_invoice`.execute(tx);
    await sql`release savepoint order_invoice`.execute(tx);
    return { kind: 'skipped', reason, ...(error === undefined ? {} : { error }) };
  };
  try {
    const a = await booksAccountsOf(tx, businessId);
    if (!a.salesJournalId || !a.receivableAccountId || !a.salesAccountId) return await skip('accounts_not_set');
    const party = await orderPartyOf(tx, businessId, standInName);
    if (party === null) return await skip('stand_in_off');
    const out = await draftInvoiceFromOrder(tx, businessId, orderId, party, null, by);
    if (out.kind !== 'drafted') return await skip('refused');
    await sql`release savepoint order_invoice`.execute(tx);
    return out;
  } catch (e) {
    return await skip('failed', e);
  }
}

/**
 * D4 (0190) — the books started from the CGNC chart: its accounts and Nomi's six journals added where the workspace
 * lacks them (the owner's own are never changed), then — only where the owner has not chosen yet — the accounts
 * Nomi drafts with: the sales journal VE, the receivable 3421 Clients, sales 7111, exchange loss 6331 and gain 7331.
 */
export async function applyCgncChart(tx: Tx, businessId: string): Promise<{ readonly accounts: number; readonly journals: number }> {
  const r = (await sql<{ accounts_added: number; journals_added: number }>`select * from apply_chart_template('cgnc-normal')`.execute(tx)).rows[0]!;
  const id = (table: 'accounts' | 'journals', code: string) => sql`(select id from ${sql.table(table)} where business_id = ${businessId}::uuid and code = ${code})`;
  await sql`insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id, fx_loss_account_id, fx_gain_account_id)
    values (${businessId}::uuid, ${id('journals', 'VE')}, ${id('accounts', '3421')}, ${id('accounts', '7111')}, ${id('accounts', '6331')}, ${id('accounts', '7331')})
    on conflict (business_id) do update set
      sales_journal_id = coalesce(books_settings.sales_journal_id, excluded.sales_journal_id),
      receivable_account_id = coalesce(books_settings.receivable_account_id, excluded.receivable_account_id),
      sales_account_id = coalesce(books_settings.sales_account_id, excluded.sales_account_id),
      fx_loss_account_id = coalesce(books_settings.fx_loss_account_id, excluded.fx_loss_account_id),
      fx_gain_account_id = coalesce(books_settings.fx_gain_account_id, excluded.fx_gain_account_id)`.execute(tx);
  return { accounts: r.accounts_added, journals: r.journals_added };
}
