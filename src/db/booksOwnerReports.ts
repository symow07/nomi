import { sql } from 'kysely';
import type { Tx } from './client.js';
import { decimal, addDecimal, subDecimal, compareDecimal, signOf, type Decimal } from '../core/types/decimal.js';
import { defaultPeriod, type Period } from './booksReports.js';
import { moneyAccountIds } from './booksOverview.js';
import { defaultTaxBasis, type TaxBasis } from '../core/books/countryPacks.js';

/**
 * REPORTS IN THE OWNER'S WORDS (Block 2 PR 5 of the finishing roadmap; 2026-11-06; no migration). Five readers, each a
 * query over posted entries for a period, each the sum of the rows it shows, each with a download:
 *   · made      — "What you made": income less spending, by account.
 *   · money     — "Money in and out": what came into and left the bank and cash accounts (0225's `holds_money` or rule
 *                 91's words), a transfer between two of them counted on neither side; opening balances said apart.
 *   · tax       — "Tax you owe": collected less deductible, by code, from the lines that carry a code.
 *   · customers — "Top customers": what each was invoiced in the period, net of credit notes, top ten.
 *   · unpaid    — "Unpaid invoices by age": what customers still owe, by how long past due.
 * The accountant's trial balance and pack are untouched; `tests/integration/books-owner-reports.test.ts` holds each
 * figure to the trial balance's over the same rows.
 */
export type Span = 'month' | 'last_month' | 'quarter' | 'last_quarter' | 'year' | 'last_year';
export const SPANS: readonly Span[] = ['month', 'last_month', 'quarter', 'last_quarter', 'year', 'last_year'];
export const isSpan = (v: unknown): v is Span => typeof v === 'string' && (SPANS as readonly string[]).includes(v);
/**
 * Jury fix I1 (BOOKS-2) — a period is a span (this or last month, quarter, year) or any two days the owner names, so
 * a closed quarter (a UK stagger ending in April, a Moroccan month) can be read after it ends.
 */
export type PeriodPick = { readonly span: Span } | { readonly from: string; readonly to: string };
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`))
  && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
/** The pick a page's address carries: two real days, in order, at most five years apart; else its span; else this month. */
export function pickOf(q: Readonly<Record<string, unknown>>): PeriodPick {
  const from = q['from'], to = q['to'];
  if (isDay(from) && isDay(to) && from <= to && Date.parse(to) - Date.parse(from) <= 5 * 366 * 86_400_000) return { from, to };
  return { span: isSpan(q['period']) ? q['period'] : 'month' };
}
export const pickQuery = (p: PeriodPick): string => ('span' in p ? `period=${p.span}` : `from=${p.from}&to=${p.to}`);
export const pickName = (p: PeriodPick): string => ('span' in p ? p.span : `${p.from}_${p.to}`);

const dayBefore = (ymd: string): string => { const d = new Date(`${ymd}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
const monthStart = (ymd: string): string => `${ymd.slice(0, 7)}-01`;
const quarterStart = (ymd: string): string => { const m = Number(ymd.slice(5, 7)); return `${ymd.slice(0, 4)}-${String(m - ((m - 1) % 3)).padStart(2, '0')}-01`; };

/** This month, quarter or fiscal year up to today; or the last whole one; or the two days named. */
export async function periodFor(tx: Tx, businessId: string, today: string, pick: PeriodPick): Promise<Period> {
  if (!('span' in pick)) return { from: pick.from, to: pick.to };
  switch (pick.span) {
    case 'month': return { from: monthStart(today), to: today };
    case 'quarter': return { from: quarterStart(today), to: today };
    case 'year': return defaultPeriod(tx, businessId, today);
    case 'last_month': { const to = dayBefore(monthStart(today)); return { from: monthStart(to), to }; }
    case 'last_quarter': { const to = dayBefore(quarterStart(today)); return { from: quarterStart(to), to }; }
    case 'last_year': { const to = dayBefore((await defaultPeriod(tx, businessId, today)).from); return { from: (await defaultPeriod(tx, businessId, to)).from, to }; }
  }
}

/**
 * Jury fix I10 (BOOKS-14, BOOKS-M3; rule 144) — the period a report is compared with: the same days one span earlier
 * (a month, a quarter, a year back; a day past a shorter month's end is its last day), or, for two days the owner
 * chose, the same number of days just before them.
 */
export function periodBefore(p: Period, pick: PeriodPick): Period {
  const back = (ymd: string, months: number): string => {
    const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
    const last = new Date(Date.UTC(y, m - 1 - months + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 - months, Math.min(d, last))).toISOString().slice(0, 10);
  };
  const months = !('span' in pick) ? 0 : pick.span === 'month' || pick.span === 'last_month' ? 1 : pick.span === 'quarter' || pick.span === 'last_quarter' ? 3 : 12;
  if (months > 0) {
    // a period that ends on its month's last day compares with the earlier month's last day, whatever its length
    const endsMonth = dayBefore(`${back(p.to, -1).slice(0, 7)}-01`) === p.to;
    const to = endsMonth ? dayBefore(`${back(p.to, months - 1).slice(0, 7)}-01`) : back(p.to, months);
    return { from: back(p.from, months), to };
  }
  const days = Math.round((Date.parse(`${p.to}T12:00:00Z`) - Date.parse(`${p.from}T12:00:00Z`)) / 86_400_000) + 1;
  const to = dayBefore(p.from);
  const from = new Date(Date.parse(`${to}T12:00:00Z`) - (days - 1) * 86_400_000).toISOString().slice(0, 10);
  return { from, to };
}

const dec = (v: string | null): Decimal => decimal(v ?? '0');
const ZERO = decimal('0');
const sum = (xs: readonly Decimal[]): Decimal => xs.reduce((s, x) => addDecimal(s, x), ZERO);
const min = (a: Decimal, b: Decimal): Decimal => (compareDecimal(a, b) <= 0 ? a : b);

export type MadeRow = { readonly code: string; readonly name: string; readonly kind: 'income' | 'expense'; readonly amount: Decimal };
export type Made = { readonly period: Period; readonly income: Decimal; readonly spending: Decimal; readonly result: Decimal; readonly rows: readonly MadeRow[] };
/** Income as credits less debits, spending as debits less credits, per account, posted in the period; the closing journal is not a result. */
export async function madeReport(tx: Tx, businessId: string, period: Period): Promise<Made> {
  const rows = (await sql<{ code: string; name: string; kind: 'income' | 'expense'; amount: string }>`
    select a.code, a.name, a.kind, (case when a.kind = 'income' then sum(l.book_credit - l.book_debit) else sum(l.book_debit - l.book_credit) end)::text as amount
      from journal_lines l join journal_entries e on e.id = l.entry_id and e.business_id = l.business_id join journals j on j.id = e.journal_id
      join accounts a on a.id = l.account_id and a.business_id = l.business_id
     where l.business_id = ${businessId}::uuid and e.state = 'posted' and j.kind <> 'closing' and a.kind in ('income', 'expense')
       and e.entry_date between ${period.from}::date and ${period.to}::date
     group by a.code, a.name, a.kind having sum(l.book_credit - l.book_debit) <> 0 order by a.kind desc, a.code`.execute(tx)).rows;
  const shown = rows.map((r) => ({ ...r, amount: dec(r.amount) }));
  const income = sum(shown.filter((r) => r.kind === 'income').map((r) => r.amount)), spending = sum(shown.filter((r) => r.kind === 'expense').map((r) => r.amount));
  return { period, income, spending, result: subDecimal(income, spending), rows: shown };
}

export type MoneyRow = { readonly id: string; readonly date: string; readonly label: string; readonly in: Decimal; readonly out: Decimal };
export type Money = { readonly period: Period; readonly state: 'available' | 'needs_setup'; readonly in: Decimal; readonly out: Decimal; readonly opening: Decimal; readonly rows: readonly MoneyRow[] };
/**
 * Per posted entry in the period: what its money-account lines took in less what they paid out, with the part that
 * merely moved between two money accounts (the smaller side) counted on neither. Opening-journal lines are the balance
 * brought forward, said apart, never money that came in. So in − out + opening = the trial balance's period movement
 * on the money accounts.
 */
export async function moneyReport(tx: Tx, businessId: string, period: Period): Promise<Money> {
  const ids = await moneyAccountIds(tx, businessId);
  if (!ids.length) return { period, state: 'needs_setup', in: decimal('0'), out: decimal('0'), opening: decimal('0'), rows: [] };
  const rows = (await sql<{ id: string; date: string; label: string; dr: string; cr: string; opening: boolean }>`
    select e.id::text as id, e.entry_date::text as date, e.label, sum(l.book_debit)::text as dr, sum(l.book_credit)::text as cr, j.kind = 'opening' as opening
      from journal_entries e join journals j on j.id = e.journal_id join journal_lines l on l.entry_id = e.id and l.business_id = e.business_id
     where e.business_id = ${businessId}::uuid and e.state = 'posted' and l.account_id = any(${ids}::uuid[])
       and e.entry_date between ${period.from}::date and ${period.to}::date
     group by e.id, e.entry_date, e.label, j.kind order by e.entry_date desc, e.id`.execute(tx)).rows;
  let inn = ZERO, out = ZERO, opening = ZERO;
  const shown: MoneyRow[] = [];
  for (const r of rows) {
    const dr = dec(r.dr), cr = dec(r.cr);
    if (r.opening) { opening = addDecimal(opening, subDecimal(dr, cr)); continue; }
    const moved = min(dr, cr);
    const i = subDecimal(dr, moved), o = subDecimal(cr, moved);
    inn = addDecimal(inn, i); out = addDecimal(out, o);
    if (signOf(i) !== 0 || signOf(o) !== 0) shown.push({ id: r.id, date: r.date, label: r.label, in: i, out: o });
  }
  return { period, state: 'available', in: inn, out, opening, rows: shown };
}

export type TaxRow = { readonly code: string; readonly label: string; readonly rate: Decimal; readonly kind: string; readonly base: Decimal; readonly tax: Decimal };
export type Tax = {
  readonly period: Period; readonly collected: Decimal; readonly deductible: Decimal; readonly owed: Decimal; readonly rows: readonly TaxRow[];
  /** Jury fix I1 (BOOKS-4) — counted on the invoice, or when the money moved (Morocco's default). */
  readonly basis: TaxBasis;
  readonly country: string | null;
  /**
   * Jury fix I1 (BOOKS-38) — what the tax accounts hold at the period's end (credits less debits, every posted entry up
   * to that day): the ledger's own figure, beside the one worked out from the codes. They differ when tax was paid to
   * the authority, adjusted by hand, or (on the cash basis) is not yet due. Null when no code has an account.
   */
  readonly ledger: Decimal | null;
};
/**
 * The pack's own tax reading (D3): each code's base and its tax at its rate, from the lines that carry it.
 *
 * Jury fix I1 (BOOKS-4) — on the CASH basis a line counts when its money moved, not on its entry's day: an invoice's
 * lines by each payment received (and less each refund) in the period, in the share that payment is of the invoice's
 * total; a bill's lines on the day it was paid (the day it was recorded, when it was paid at once), and not at all while
 * it waits. Every other entry (a credit note, a receipt read, an entry typed by hand) counts on its own day.
 */
export async function taxReport(tx: Tx, businessId: string, period: Period): Promise<Tax> {
  const settings = (await sql<{ country: string | null; basis: TaxBasis | null }>`select b.country, s.tax_basis as basis
    from businesses b left join books_settings s on s.business_id = b.id where b.id = ${businessId}::uuid`.execute(tx)).rows[0];
  const country = settings?.country ?? null;
  const basis: TaxBasis = settings?.basis ?? defaultTaxBasis(country);
  const weights = basis === 'invoice'
    ? sql`select e.id as entry_id, 1::numeric as w from journal_entries e
           where e.business_id = ${businessId}::uuid and e.state = 'posted' and e.entry_date between ${period.from}::date and ${period.to}::date`
    : sql`select i.entry_id, sum(case when p.kind = 'refund' then -p.amount else p.amount end / nullif(invoice_total(i.id), 0)) as w
            from invoices i join invoice_payments p on p.invoice_id = i.id
           where i.business_id = ${businessId}::uuid and i.entry_id is not null and p.paid_on between ${period.from}::date and ${period.to}::date
           group by i.entry_id
          union all
          select b.entry_id, 1::numeric from spending_bills b join journal_entries pe on pe.id = b.paid_entry_id
           where b.business_id = ${businessId}::uuid and pe.state = 'posted' and pe.entry_date between ${period.from}::date and ${period.to}::date
          union all
          select e.id, 1::numeric from journal_entries e
           where e.business_id = ${businessId}::uuid and e.state = 'posted' and e.entry_date between ${period.from}::date and ${period.to}::date
             and not exists (select 1 from invoices i where i.business_id = e.business_id and i.entry_id = e.id)
             and not exists (select 1 from spending_bills b where b.business_id = e.business_id and b.entry_id = e.id)`;
  const rows = (await sql<{ code: string; label: string; rate: string; kind: string; base: string; tax: string }>`
    with w as (${weights})
    select t.code, t.label, t.rate::text as rate, t.kind,
           round(sum(case when t.kind = 'deductible' then l.book_debit - l.book_credit else l.book_credit - l.book_debit end * w.w), 2)::text as base,
           round(round(sum(case when t.kind = 'deductible' then l.book_debit - l.book_credit else l.book_credit - l.book_debit end * w.w), 2) * t.rate / 100, 2)::text as tax
      from w join journal_entries e on e.id = w.entry_id and e.state = 'posted'
      join journal_lines l on l.entry_id = e.id and l.business_id = e.business_id join tax_codes t on t.id = l.tax_code_id
     where e.business_id = ${businessId}::uuid
     group by t.code, t.label, t.rate, t.kind having round(sum(case when t.kind = 'deductible' then l.book_debit - l.book_credit else l.book_credit - l.book_debit end * w.w), 2) <> 0
     order by t.kind, t.code`.execute(tx)).rows;
  const shown = rows.map((r) => ({ code: r.code, label: r.label, kind: r.kind, rate: dec(r.rate), base: dec(r.base), tax: dec(r.tax) }));
  const collected = sum(shown.filter((r) => r.kind === 'collected').map((r) => r.tax)), deductible = sum(shown.filter((r) => r.kind === 'deductible').map((r) => r.tax));
  const ledger = (await sql<{ v: string | null }>`
    select sum(l.book_credit - l.book_debit)::text as v from journal_lines l join journal_entries e on e.id = l.entry_id and e.business_id = l.business_id
      join journals j on j.id = e.journal_id
     where l.business_id = ${businessId}::uuid and e.state = 'posted' and j.kind <> 'closing' and e.entry_date <= ${period.to}::date
       and l.account_id in (select distinct account_id from tax_codes where business_id = ${businessId}::uuid and account_id is not null)`.execute(tx)).rows[0]?.v;
  const hasAccounts = (await sql<{ n: number }>`select count(*)::int as n from tax_codes where business_id = ${businessId}::uuid and account_id is not null`.execute(tx)).rows[0]!.n > 0;
  return { period, collected, deductible, owed: subDecimal(collected, deductible), rows: shown, basis, country, ledger: hasAccounts ? dec(ledger ?? '0') : null };
}

/**
 * Jury fix I1 (BOOKS-1, the accountant juror's VAT summary) — a UK VAT return's first seven boxes, from the tax report
 * of the same period: box 1 the VAT on sales, box 4 the VAT reclaimed on purchases, box 5 the difference, box 6 the
 * sales before VAT (standard, reduced, zero-rated and exempt), box 7 the purchases before VAT carrying a VAT code.
 * Boxes 2, 8 and 9 (Northern Ireland's EU trade) and box 3 are not kept by these books: box 3 equals box 1 here. Nomi
 * files nothing; the page says so.
 */
export type VatBoxes = { readonly box1: Decimal; readonly box3: Decimal; readonly box4: Decimal; readonly box5: Decimal; readonly box6: Decimal; readonly box7: Decimal };
export const vatBoxes = (t: Tax): VatBoxes => {
  const box1 = t.collected, box4 = t.deductible;
  const box6 = sum(t.rows.filter((r) => r.kind === 'collected' || r.kind === 'exempt').map((r) => r.base));
  const box7 = sum(t.rows.filter((r) => r.kind === 'deductible').map((r) => r.base));
  return { box1, box3: box1, box4, box5: subDecimal(box1, box4), box6, box7 };
};

export type CustomerRow = { readonly partyId: string; readonly name: string; readonly invoices: number; readonly billed: Decimal; readonly currency: string };
export type Customers = { readonly period: Period; readonly rows: readonly CustomerRow[]; readonly others: { readonly customers: number; readonly billed: Decimal } | null; readonly total: Decimal };
/** Issued invoices in the period by customer, less the credit notes issued against them in the period; the ten largest, the rest counted. */
export async function customersReport(tx: Tx, businessId: string, period: Period, top = 10): Promise<Customers> {
  const rows = (await sql<{ party_id: string; name: string; invoices: number; billed: string; currency: string }>`
    select i.party_id::text as party_id, coalesce(i.party_name, p.name) as name, count(*)::int as invoices, i.currency,
           (sum(invoice_total(i.id)) - coalesce(sum((select coalesce(sum(credit_note_total(c.id)), 0) from credit_notes c where c.invoice_id = i.id and c.state = 'issued'
             and c.issue_date between ${period.from}::date and ${period.to}::date)), 0))::text as billed
      from invoices i join parties p on p.id = i.party_id
     where i.business_id = ${businessId}::uuid and i.state = 'issued' and i.issue_date between ${period.from}::date and ${period.to}::date
     group by i.party_id, coalesce(i.party_name, p.name), i.currency`.execute(tx)).rows;
  // Largest first, by the figure (the text cast above would sort "600" above "3360"), then by name.
  const all = rows.map((r) => ({ partyId: r.party_id, name: r.name, invoices: r.invoices, billed: dec(r.billed), currency: r.currency }))
    .sort((a, b) => compareDecimal(b.billed, a.billed) || a.name.localeCompare(b.name));
  const rest = all.slice(top);
  return { period, rows: all.slice(0, top), total: sum(all.map((r) => r.billed)),
    others: rest.length ? { customers: rest.length, billed: sum(rest.map((r) => r.billed)) } : null };
}

export type AgeBucket = 'not_due' | 'd1_30' | 'd31_60' | 'd61_90' | 'over_90';
export const AGE_BUCKETS: readonly AgeBucket[] = ['not_due', 'd1_30', 'd31_60', 'd61_90', 'over_90'];
/** Days past due, counted from the day after the due date; no due date is "not due". */
export const ageBucket = (daysPastDue: number | null): AgeBucket =>
  daysPastDue === null || daysPastDue <= 0 ? 'not_due' : daysPastDue <= 30 ? 'd1_30' : daysPastDue <= 60 ? 'd31_60' : daysPastDue <= 90 ? 'd61_90' : 'over_90';
export type UnpaidRow = { readonly id: string; readonly key: string; readonly name: string; readonly dueDate: string | null; readonly daysPastDue: number | null; readonly bucket: AgeBucket; readonly owed: Decimal; readonly currency: string };
export type Unpaid = { readonly today: string; readonly rows: readonly UnpaidRow[]; readonly byBucket: Readonly<Record<AgeBucket, Decimal>>; readonly total: Decimal };
/** What is still owed on each issued invoice as of today (payments and credit notes to date), by how long past due. */
export async function unpaidReport(tx: Tx, businessId: string, today: string): Promise<Unpaid> {
  const rows = (await sql<{ id: string; year: number; number: number; name: string; due_date: string | null; days: number | null; owed: string; currency: string }>`
    select i.id::text as id, i.year, i.number, coalesce(i.party_name, p.name) as name, i.due_date::text as due_date,
           case when i.due_date is null then null else (${today}::date - i.due_date) end as days, i.currency,
           (invoice_total(i.id)
             - coalesce((select sum(credit_note_total(c.id)) from credit_notes c where c.invoice_id = i.id and c.state = 'issued' and c.issue_date <= ${today}::date), 0)
             - coalesce((select sum(signed) from (select case when kind = 'refund' then -amount else amount end as signed from invoice_payments where invoice_id = i.id and paid_on <= ${today}::date) paid), 0))::text as owed
      from invoices i join parties p on p.id = i.party_id
     where i.business_id = ${businessId}::uuid and i.state = 'issued' and i.issue_date <= ${today}::date`.execute(tx)).rows
    .map((r) => ({ ...r, owed: dec(r.owed) })).filter((r) => signOf(r.owed) > 0)
    .map((r): UnpaidRow => ({ id: r.id, key: `F-${r.year}-${String(r.number).padStart(4, '0')}`, name: r.name, dueDate: r.due_date, daysPastDue: r.days, bucket: ageBucket(r.days), owed: r.owed, currency: r.currency }))
    .sort((a, b) => (b.daysPastDue ?? -1) - (a.daysPastDue ?? -1));
  const byBucket = Object.fromEntries(AGE_BUCKETS.map((b) => [b, sum(rows.filter((r) => r.bucket === b).map((r) => r.owed))])) as Record<AgeBucket, Decimal>;
  return { today, rows, byBucket, total: sum(rows.map((r) => r.owed)) };
}
