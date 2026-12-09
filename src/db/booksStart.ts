import { sql } from 'kysely';
import type { Tx } from './client.js';
import { addDecimal, compareDecimal, decimal, parseDecimal, signOf, subDecimal, type Decimal } from '../core/types/decimal.js';
import { draftEntry, postEntry, type DraftLine, type EntryRefusal } from './booksEntries.js';

/**
 * Jury fix I7 (BOOKS-12, 0269; rule 144) — STARTING BALANCES THAT ARE BALANCES. What the business had on the day the
 * books begin: each bank and cash account, what customers owed, what was owed to suppliers and lenders; the difference
 * is the owner's own money, on an equity account the owner picks. Written as the opening entry (the opening journal,
 * 0216) on the start day and posted, or recorded as "started with nothing". Either one is what makes the step done.
 */
export type StartAccount = { readonly id: string; readonly code: string; readonly name: string };
export type StartingBalances = {
  readonly day: string | null;
  readonly currency: string | null;
  readonly journalId: string | null;
  /** The opening entry already posted (its key), or null. */
  readonly posted: { readonly id: string; readonly key: string } | null;
  readonly none: boolean;
  /** The start day lies in a locked month (rule 144): a locked month is never written, so nothing can be posted. */
  readonly locked: boolean;
  readonly money: readonly StartAccount[];
  readonly receivable: StartAccount | null;
  readonly liabilities: readonly StartAccount[];
  readonly equity: readonly StartAccount[];
  /** The likeliest supplier account and owner's-money account, for the form's first choice. */
  readonly payableDefault: string | null;
  readonly equityDefault: string | null;
};

const PAYABLE = /supplier|fournisseur|proveedor|payable|供应|موردين|الموردين/i;
const OWNERS = /opening|capital|owner|retained|report à nouveau|apertura|propietario|资本|رأس/i;

/** True when the step is done: an opening entry posted, or the owner's "started with nothing". */
export async function startingBalancesDone(tx: Tx, businessId: string): Promise<boolean> {
  return (await sql<{ ok: boolean }>`select exists (
      select 1 from journal_entries e join journals j on j.id = e.journal_id
       where e.business_id = ${businessId}::uuid and j.kind = 'opening' and e.state = 'posted')
    or exists (select 1 from books_settings s where s.business_id = ${businessId}::uuid and s.opening_none_at is not null) as ok`.execute(tx)).rows[0]?.ok === true;
}

export async function startingBalancesOf(tx: Tx, businessId: string): Promise<StartingBalances> {
  const head = (await sql<{ day: string | null; currency: string | null; none: boolean; receivable: string | null }>`
    select s.books_start::text as day, books_currency(b.id) as currency, s.opening_none_at is not null as none, s.receivable_account_id::text as receivable
      from businesses b left join books_settings s on s.business_id = b.id where b.id = ${businessId}::uuid`.execute(tx)).rows[0];
  const journalId = (await sql<{ id: string }>`select id::text as id from journals where business_id = ${businessId}::uuid and kind = 'opening' order by code limit 1`.execute(tx)).rows[0]?.id ?? null;
  const posted = (await sql<{ id: string; key: string }>`select e.id::text as id, j.code || '-' || extract(year from f.starts_on)::int || '-' || e.number as key
      from journal_entries e join journals j on j.id = e.journal_id join fiscal_years f on f.id = e.fiscal_year_id
     where e.business_id = ${businessId}::uuid and j.kind = 'opening' and e.state = 'posted' order by e.entry_date, e.number limit 1`.execute(tx)).rows[0] ?? null;
  const leaf = (kind: string) => sql<StartAccount>`select a.id::text as id, a.code, a.name from accounts a
      where a.business_id = ${businessId}::uuid and a.kind = ${kind} and a.is_active
        and not exists (select 1 from accounts c where c.business_id = a.business_id and c.parent_id = a.id and c.is_active)
      order by a.code`.execute(tx).then((r) => r.rows);
  const money = (await sql<StartAccount>`select a.id::text as id, a.code, a.name from accounts a
      where a.business_id = ${businessId}::uuid and a.kind = 'asset' and a.is_active and a.holds_money
        and not exists (select 1 from accounts c where c.business_id = a.business_id and c.parent_id = a.id and c.is_active)
      order by a.code`.execute(tx)).rows;
  const liabilities = await leaf('liability');
  const equity = await leaf('equity');
  const receivable = head?.receivable ? (await sql<StartAccount>`select id::text as id, code, name from accounts where id = ${head.receivable}::uuid`.execute(tx)).rows[0] ?? null : null;
  const locked = head?.day ? await dayLocked(tx, businessId, head.day) : false;
  return {
    day: head?.day ?? null, currency: head?.currency ?? null, journalId, posted, none: head?.none === true, locked,
    money, receivable, liabilities, equity,
    payableDefault: liabilities.find((a) => PAYABLE.test(a.name))?.id ?? null,
    equityDefault: equity.find((a) => OWNERS.test(a.name))?.id ?? equity[0]?.id ?? null,
  };
}

/**
 * True when `day` may not be written: outside any open year, or on or before its year's lock (the owner's lock, the
 * books' start, or Avis 24's periods). The database's own predicate (`books_day_writable`), asked before anything is
 * drafted: a locked month is never modified (the owner, 2026-12-09).
 */
export async function dayLocked(tx: Tx, businessId: string, day: string): Promise<boolean> {
  const r = await sql<{ why: string | null }>`select books_day_writable(${businessId}::uuid,
      (select f.id from fiscal_years f where f.business_id = ${businessId}::uuid and ${day}::date between f.starts_on and f.ends_on
        order by f.starts_on desc limit 1), ${day}::date) as why`.execute(tx);
  return r.rows[0]?.why != null;
}

/**
 * The day the books begin when the owner names none: the year's first day — or, in Morocco, where Avis 24 locks every
 * period but the current one and the one before as soon as the books begin, the first day of the first period still
 * open (the same arithmetic as `books_period_floors`). A locked month is never written, so the starting balances must
 * land in an open one (the owner, 2026-12-09; rule 144).
 */
export async function firstOpenStart(tx: Tx, businessId: string, country: string | null, yearStart: string, yearEnd: string, length: 'month' | 'quarter'): Promise<string> {
  if (country !== 'MA') return yearStart;
  const r = await sql<{ day: string }>`select (case when x.today < x.s then x.s when x.cur = x.s then x.s else books_period_start(x.s, ${length}, x.cur - 1) end)::text as day
      from (select ${yearStart}::date as s, books_today(${businessId}::uuid) as today,
                   books_period_start(${yearStart}::date, ${length}, least(greatest(books_today(${businessId}::uuid), ${yearStart}::date), ${yearEnd}::date)) as cur) x`.execute(tx);
  return r.rows[0]?.day ?? yearStart;
}

export type StartingInput = {
  /** Each money account's balance (an overdraft is negative). */
  readonly money: Readonly<Record<string, string>>;
  readonly receivable: string; readonly payable: string; readonly payableAccount: string;
  readonly loans: string; readonly loansAccount: string; readonly equityAccount: string;
};
export type StartingOutcome = { readonly kind: 'posted'; readonly key: string }
  | { readonly kind: 'bad'; readonly why: 'amount' | 'nothing' | 'account' | 'not_started' | 'done' | 'locked' }
  | EntryRefusal;

/** The amounts, read: empty is nothing; anything else must be a number with at most two decimals. */
const amountOf = (raw: string): Decimal | null | 'bad' => {
  const s = raw.trim().replace(/[\s,]/g, '');
  if (s === '') return null;
  const d = parseDecimal(s);
  return d === null || !/^-?\d+(\.\d{1,2})?$/.test(s) ? 'bad' : d;
};

export async function postStartingBalances(tx: Tx, businessId: string, by: string, input: StartingInput): Promise<StartingOutcome> {
  const v = await startingBalancesOf(tx, businessId);
  if (!v.day || !v.journalId || !v.currency) return { kind: 'bad', why: 'not_started' };
  if (v.posted || v.none) return { kind: 'bad', why: 'done' };
  if (v.locked) return { kind: 'bad', why: 'locked' };
  const lines: DraftLine[] = [];
  const line = (accountId: string, amount: Decimal, debitSide: boolean): void => {
    const debit = debitSide === (signOf(amount) > 0);
    const abs = signOf(amount) < 0 ? subDecimal(decimal('0'), amount) : amount;
    lines.push({ accountId, partyId: null, taxCodeId: null, currency: v.currency!, debit: debit ? abs : null, credit: debit ? null : abs, label: null, isFx: false });
  };
  const own = (id: string, list: readonly StartAccount[]) => list.some((a) => a.id === id);
  for (const a of v.money) {
    const x = amountOf(input.money[a.id] ?? '');
    if (x === 'bad') return { kind: 'bad', why: 'amount' };
    if (x !== null && signOf(x) !== 0) line(a.id, x, true);
  }
  const receivable = amountOf(input.receivable), payable = amountOf(input.payable), loans = amountOf(input.loans);
  if (receivable === 'bad' || payable === 'bad' || loans === 'bad') return { kind: 'bad', why: 'amount' };
  if (receivable !== null && signOf(receivable) !== 0) { if (!v.receivable) return { kind: 'bad', why: 'account' }; line(v.receivable.id, receivable, true); }
  if (payable !== null && signOf(payable) !== 0) { if (!own(input.payableAccount, v.liabilities)) return { kind: 'bad', why: 'account' }; line(input.payableAccount, payable, false); }
  if (loans !== null && signOf(loans) !== 0) { if (!own(input.loansAccount, v.liabilities)) return { kind: 'bad', why: 'account' }; line(input.loansAccount, loans, false); }
  if (lines.length === 0) return { kind: 'bad', why: 'nothing' };
  if (!own(input.equityAccount, v.equity)) return { kind: 'bad', why: 'account' };
  // What is left over is the owner's own money: on the equity account, on whichever side balances the entry.
  const debits = lines.reduce((s, l) => addDecimal(s, l.debit ?? decimal('0')), decimal('0'));
  const credits = lines.reduce((s, l) => addDecimal(s, l.credit ?? decimal('0')), decimal('0'));
  const rest = subDecimal(debits, credits);
  if (compareDecimal(rest, decimal('0')) !== 0) line(input.equityAccount, rest, false);
  const drafted = await draftEntry(tx, businessId, by, { journalId: v.journalId, date: v.day, label: 'Starting balances',
    documentRef: 'Starting balances', documentDate: v.day, lines });
  if (drafted.kind !== 'drafted') return drafted;
  return postEntry(tx, businessId, drafted.id, by);
}

/** The owner's "the business started with nothing": the step is done with no entry. */
export async function startWithNothing(tx: Tx, businessId: string, by: string): Promise<void> {
  await sql`insert into books_settings (business_id, opening_none_at, opening_none_by) values (${businessId}::uuid, now(), ${by})
    on conflict (business_id) do update set opening_none_at = coalesce(books_settings.opening_none_at, now()),
      opening_none_by = coalesce(books_settings.opening_none_by, excluded.opening_none_by), updated_at = now()`.execute(tx);
}
