import { sql } from 'kysely';
import type { Tx } from './client.js';
import { applyCgncChart } from './booksOrders.js';
import { holdsMoney } from '../core/books/moneyAccounts.js';
import { COUNTRY_PACKS, defaultTaxBasis, localTaxCode, stateOfLocalTaxCode, stateOfTaxCode, stateTaxCode, type BooksCountry, type CountryPack, type TaxBasis } from '../core/books/countryPacks.js';

/**
 * THE COUNTRY PAGE'S ROWS (Block 2 PR 1; 0225). What the page shows and what Save writes, over the workspace's own
 * rows: the country (`businesses.country`, the one column every reader of the books' country uses — retention, the
 * Moroccan gate, the FEC), the chart and tax codes the pack adds (idempotent: a code or account already there is left
 * as the owner has it), the identifier, which accounts hold money.
 */
export type CountryBooksView = {
  readonly country: string | null;
  readonly currency: string | null;
  readonly start: { readonly day: string; readonly length: 'month' | 'quarter' } | null;
  readonly firstYear: { readonly startsOn: string; readonly endsOn: string } | null;
  readonly companyNumber: string | null;
  readonly ein: string | null;
  /** Jury fix I1 (0266) — the UK seller's VAT registration number, printed on its invoices. */
  readonly vatNumber: string | null;
  /** When tax is due: the owner's choice (0266), else the country's default (Morocco cash, others invoice). */
  readonly taxBasis: TaxBasis;
  readonly taxBasisChosen: boolean;
  /** Morocco's identifiers on record (0206): any of the three. */
  readonly moroccanIds: boolean;
  /** Entries posted: once any is, the country stays. */
  readonly posted: number;
  readonly accounts: number;
  /** The tax codes on record, by code (the newest version of each). */
  readonly taxCodes: readonly { readonly code: string; readonly label: string; readonly rate: string }[];
};

export async function countryBooksOf(tx: Tx, businessId: string): Promise<CountryBooksView> {
  const b = (await sql<{ country: string | null; currency: string | null; company_number: string | null; ein: string | null; vat_number: string | null; ids: boolean;
    day: string | null; length: 'month' | 'quarter' | null; tax_basis: TaxBasis | null }>`
    select b.country, b.currency, b.company_number, b.ein, b.vat_number, s.tax_basis, (b.legal_ice is not null or b.legal_if is not null or b.legal_rc is not null) as ids,
           s.books_start::text as day, s.period_length as length
      from businesses b left join books_settings s on s.business_id = b.id where b.id = ${businessId}::uuid`.execute(tx)).rows[0];
  const year = (await sql<{ starts_on: string; ends_on: string }>`select starts_on::text as starts_on, ends_on::text as ends_on from fiscal_years
    where business_id = ${businessId}::uuid order by starts_on limit 1`.execute(tx)).rows[0];
  const counts = (await sql<{ posted: number; accounts: number }>`select
      (select count(*)::int from journal_entries where business_id = ${businessId}::uuid and state = 'posted') as posted,
      (select count(*)::int from accounts where business_id = ${businessId}::uuid) as accounts`.execute(tx)).rows[0]!;
  const taxCodes = (await sql<{ code: string; label: string; rate: string }>`select distinct on (code) code, label, rate::text as rate from tax_codes
    where business_id = ${businessId}::uuid order by code, valid_from desc`.execute(tx)).rows;
  return {
    country: b?.country ?? null, currency: b?.currency ?? null,
    start: b?.day ? { day: b.day, length: b.length ?? 'month' } : null,
    firstYear: year ? { startsOn: year.starts_on, endsOn: year.ends_on } : null,
    companyNumber: b?.company_number ?? null, ein: b?.ein ?? null, vatNumber: b?.vat_number ?? null,
    taxBasis: b?.tax_basis ?? defaultTaxBasis(b?.country ?? null), taxBasisChosen: !!b?.tax_basis, moroccanIds: b?.ids ?? false,
    posted: counts.posted, accounts: counts.accounts, taxCodes,
  };
}

/** The country, written once nothing is posted; audited by field name, as the profile's writes are. */
export async function saveBooksCountry(tx: Tx, businessId: string, country: BooksCountry, actor: string): Promise<'saved' | 'unchanged' | 'posted'> {
  const cur = (await sql<{ country: string | null; posted: number }>`select country,
      (select count(*)::int from journal_entries where business_id = ${businessId}::uuid and state = 'posted') as posted
    from businesses where id = ${businessId}::uuid`.execute(tx)).rows[0];
  if (!cur || cur.country === country) return 'unchanged';
  if (cur.posted > 0) return 'posted';
  await sql`update businesses set country = ${country} where id = ${businessId}::uuid`.execute(tx);
  await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
    values (${businessId}::uuid, null, 'update_profile', ${actor}, ${JSON.stringify({ fields: ['country'] })}::jsonb)`.execute(tx);
  return 'saved';
}

/**
 * The pack loaded: its chart (the CGNC exactly as `applyCgncChart` applies it; a plain chart through the same
 * `apply_chart_template`, then the accounts Nomi drafts with where the owner has not chosen), and its tax codes where
 * the workspace has none of that code — valid from the first fiscal year's start, else today.
 */
export async function loadCountryPack(tx: Tx, businessId: string, pack: CountryPack, validFrom: string):
  Promise<{ readonly accounts: number; readonly journals: number; readonly taxCodes: number }> {
  const chart = pack.chart === 'cgnc-normal' ? await applyCgncChart(tx, businessId) : await applyPlainChart(tx, businessId, pack);
  let taxCodes = 0;
  for (const c of pack.taxCodes) {
    // A code whose law ended before the books start is not loaded at all (rule 200: China's temporary 1 %).
    const r = await sql`insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from, valid_to)
      select ${businessId}::uuid, ${c.code}, ${c.label}, ${c.rate}::numeric, ${c.kind},
             ${c.account === null ? sql`null` : sql`(select id from accounts where business_id = ${businessId}::uuid and code = ${c.account})`}, ${validFrom}::date,
             ${c.validTo ?? null}::date
       where (${c.validTo ?? null}::date is null or ${c.validTo ?? null}::date > ${validFrom}::date)
         and not exists (select 1 from tax_codes where business_id = ${businessId}::uuid and code = ${c.code})
         and (${c.account === null} or exists (select 1 from accounts where business_id = ${businessId}::uuid and code = ${c.account}))`.execute(tx);
    taxCodes += Number(r.numAffectedRows ?? 0);
  }
  return { ...chart, taxCodes };
}

async function applyPlainChart(tx: Tx, businessId: string, pack: CountryPack): Promise<{ readonly accounts: number; readonly journals: number }> {
  const r = (await sql<{ accounts_added: number; journals_added: number }>`select * from apply_chart_template(${pack.chart})`.execute(tx)).rows[0]!;
  const id = (table: 'accounts' | 'journals', code: string) => sql`(select id from ${sql.table(table)} where business_id = ${businessId}::uuid and code = ${code})`;
  const d = pack.drafts;
  await sql`insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id, fx_loss_account_id, fx_gain_account_id)
    values (${businessId}::uuid, ${id('journals', d.salesJournal)}, ${id('accounts', d.receivable)}, ${id('accounts', d.sales)}, ${id('accounts', d.fxLoss)}, ${id('accounts', d.fxGain)})
    on conflict (business_id) do update set
      sales_journal_id = coalesce(books_settings.sales_journal_id, excluded.sales_journal_id),
      receivable_account_id = coalesce(books_settings.receivable_account_id, excluded.receivable_account_id),
      sales_account_id = coalesce(books_settings.sales_account_id, excluded.sales_account_id),
      fx_loss_account_id = coalesce(books_settings.fx_loss_account_id, excluded.fx_loss_account_id),
      fx_gain_account_id = coalesce(books_settings.fx_gain_account_id, excluded.fx_gain_account_id)`.execute(tx);
  return { accounts: r.accounts_added, journals: r.journals_added };
}

/** The pack's identifier, already checked (`checkRegistry` for GB, `isEin` for US); null clears it. Audited by name. */
export async function saveCountryIdentifier(tx: Tx, businessId: string, field: 'company_number' | 'ein' | 'vat_number', value: string | null, actor: string): Promise<void> {
  const cur = (await sql<{ v: string | null }>`select ${sql.ref(field)} as v from businesses where id = ${businessId}::uuid`.execute(tx)).rows[0]?.v ?? null;
  if (cur === value) return;
  await sql`update businesses set ${sql.ref(field)} = ${value} where id = ${businessId}::uuid`.execute(tx);
  await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
    values (${businessId}::uuid, null, 'update_profile', ${actor}, ${JSON.stringify({ fields: [field] })}::jsonb)`.execute(tx);
}

/**
 * Jury fix I1 (0266) — when tax is due, the owner's choice; audited by name. Saving the country's default clears the
 * choice (null), so the page always reads "the default" until the owner picks the other.
 */
export async function saveTaxBasis(tx: Tx, businessId: string, basis: TaxBasis, actor: string): Promise<void> {
  const country = (await sql<{ c: string | null }>`select country as c from businesses where id = ${businessId}::uuid`.execute(tx)).rows[0]?.c ?? null;
  const stored = basis === defaultTaxBasis(country) ? null : basis;
  const r = await sql`insert into books_settings (business_id, tax_basis) values (${businessId}::uuid, ${stored})
    on conflict (business_id) do update set tax_basis = excluded.tax_basis where books_settings.tax_basis is distinct from excluded.tax_basis`.execute(tx);
  if (Number(r.numAffectedRows ?? 0) > 0) await sql`insert into channel_audit (business_id, channel_id, action, actor, detail)
    values (${businessId}::uuid, null, 'update_profile', ${actor}, ${JSON.stringify({ fields: ['tax_basis'] })}::jsonb)`.execute(tx);
}

const salesTaxAccountId = async (tx: Tx, businessId: string): Promise<string | null> =>
  (await sql<{ id: string }>`select id::text as id from accounts where business_id = ${businessId}::uuid and code = ${COUNTRY_PACKS.US.salesTaxAccount!} and is_active`.execute(tx)).rows[0]?.id ?? null;

/** A state's sales tax: one code per state, collected on the pack's sales-tax account, valid from the day given. */
export async function addStateTax(tx: Tx, businessId: string, state: string, rate: string, day: string): Promise<'added' | 'exists' | 'no_account'> {
  const acc = await salesTaxAccountId(tx, businessId);
  if (!acc) return 'no_account';
  const code = stateTaxCode(state);
  const r = await sql`insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from)
    select ${businessId}::uuid, ${code}, ${`Sales tax ${state}`}, ${rate}::numeric, 'collected', ${acc}::uuid, ${day}::date
     where not exists (select 1 from tax_codes where business_id = ${businessId}::uuid and code = ${code})`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0 ? 'added' : 'exists';
}

/**
 * Jury fix I1 (BOOKS-3) — a local rate (county, city, district): one more code on the sales-tax account, named by the
 * owner, `LT_<state><n>`. Its label carries the place, as the owner wrote it.
 */
export async function addLocalTax(tx: Tx, businessId: string, state: string, place: string, rate: string, day: string): Promise<'added' | 'no_account' | 'full'> {
  const acc = await salesTaxAccountId(tx, businessId);
  if (!acc) return 'no_account';
  const n = (await sql<{ n: number }>`select count(distinct code)::int as n from tax_codes where business_id = ${businessId}::uuid and code like ${`LT\\_${state}%`}`.execute(tx)).rows[0]!.n + 1;
  if (n > 999) return 'full';
  await sql`insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from)
    values (${businessId}::uuid, ${localTaxCode(state, n)}, ${`Local tax ${state} · ${place}`.slice(0, 120)}, ${rate}::numeric, 'collected', ${acc}::uuid, ${day}::date)`.execute(tx);
  return 'added';
}

/**
 * Jury fix I1 (BOOKS-3) — a rate that changes: the version in force is closed the day before `from`, and a new version
 * starts on `from` (0170: a version a posted line uses keeps its rate for good; the database refuses a close that would
 * cut off a day a posted line already used). `from` is after the current version's first day; a later change on the
 * same day as one waiting replaces it.
 */
export async function changeSalesTaxRate(tx: Tx, businessId: string, code: string, rate: string, from: string): Promise<'changed' | 'unknown' | 'too_early' | 'used'> {
  if (stateOfTaxCode(code) === null && stateOfLocalTaxCode(code) === null) return 'unknown';
  const versions = (await sql<{ id: string; label: string; kind: string; account_id: string | null; valid_from: string; valid_to: string | null; used: boolean }>`
    select t.id::text as id, t.label, t.kind, t.account_id::text as account_id, t.valid_from::text as valid_from, t.valid_to::text as valid_to,
           exists (select 1 from journal_lines l where l.tax_code_id = t.id) or exists (select 1 from invoice_lines il where il.tax_code_id = t.id) as used
      from tax_codes t where t.business_id = ${businessId}::uuid and t.code = ${code} order by t.valid_from`.execute(tx)).rows;
  const last = versions[versions.length - 1];
  if (!last) return 'unknown';
  // a change already waiting on that very day, unused: its rate is replaced
  if (last.valid_from === from && !last.used) {
    await sql`update tax_codes set rate = ${rate}::numeric where id = ${last.id}::uuid and business_id = ${businessId}::uuid`.execute(tx);
    return 'changed';
  }
  if (from <= last.valid_from) return 'too_early';
  try {
    await sql`savepoint rate_change`.execute(tx);
    await sql`update tax_codes set valid_to = ${from}::date where id = ${last.id}::uuid and business_id = ${businessId}::uuid`.execute(tx);
    await sql`insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from)
      values (${businessId}::uuid, ${code}, ${last.label}, ${rate}::numeric, ${last.kind}, ${last.account_id}::uuid, ${from}::date)`.execute(tx);
    await sql`release savepoint rate_change`.execute(tx);
    return 'changed';
  } catch (e) {
    await sql`rollback to savepoint rate_change`.execute(tx);
    if ((e as { code?: string }).code === 'NB012') return 'used';
    throw e;
  }
}

export type SalesTaxRow = {
  readonly code: string;
  readonly state: string;
  /** The place a local rate is for, as the owner named it; null for the state's own rate. */
  readonly place: string | null;
  /** The rate in force on `today`, and since when; null when its first version starts later. */
  readonly rate: string | null;
  readonly since: string | null;
  /** A change waiting (a version that starts after today). */
  readonly next: { readonly rate: string; readonly from: string } | null;
};
/** The US sales-tax codes, state rates first then local ones, each with the rate in force today and any change waiting. */
export async function salesTaxesOf(tx: Tx, businessId: string, today: string): Promise<readonly SalesTaxRow[]> {
  const rows = (await sql<{ code: string; label: string; rate: string; valid_from: string; valid_to: string | null }>`select code, label, rate::text as rate, valid_from::text as valid_from, valid_to::text as valid_to
    from tax_codes where business_id = ${businessId}::uuid and (code like 'ST\\_%' or code like 'LT\\_%') order by code, valid_from`.execute(tx)).rows;
  const codes = [...new Set(rows.map((r) => r.code))];
  return codes.flatMap((code): SalesTaxRow[] => {
    const state = stateOfTaxCode(code) ?? stateOfLocalTaxCode(code);
    if (!state) return [];
    const vs = rows.filter((r) => r.code === code);
    const now = vs.find((v) => v.valid_from <= today && (v.valid_to === null || v.valid_to > today)) ?? null;
    const next = vs.find((v) => v.valid_from > today) ?? null;
    const label = vs[vs.length - 1]!.label;
    const place = code.startsWith('LT_') ? (label.split(' · ').slice(1).join(' · ') || label) : null;
    return [{ code, state, place, rate: now?.rate ?? null, since: now?.valid_from ?? null, next: next ? { rate: next.rate, from: next.valid_from } : null }];
  }).sort((a, b) => a.state.localeCompare(b.state) || (a.place === null ? -1 : b.place === null ? 1 : a.place.localeCompare(b.place)));
}

/**
 * Which accounts hold money: the active asset accounts with nothing under them (the ones a payment can land in), each
 * with the chart's marker and whether the code's rules already recognise it (`holdsMoney`: the CGNC's numbering or
 * the word bank / cash in its name).
 */
export async function moneyAccountChoices(tx: Tx, businessId: string):
  Promise<readonly { readonly id: string; readonly code: string; readonly name: string; readonly marked: boolean; readonly byRule: boolean }[]> {
  const rows = (await sql<{ id: string; code: string; name: string; holds_money: boolean }>`select a.id::text as id, a.code, a.name, a.holds_money from accounts a
    where a.business_id = ${businessId}::uuid and a.kind = 'asset' and a.is_active
      and not exists (select 1 from accounts c where c.business_id = a.business_id and c.parent_id = a.id and c.is_active)
    order by a.code`.execute(tx)).rows;
  return rows.map((a) => ({ id: a.id, code: a.code, name: a.name, marked: a.holds_money, byRule: holdsMoney(a.code, a.name) }));
}

/**
 * The owner's ticks: the ticked accounts hold money, the rest of the choices do not. Only the accounts the rule does not
 * already recognise are moved (those are drawn ticked and fixed, and keep the marker the chart gave them).
 */
export async function setMoneyAccounts(tx: Tx, businessId: string, ticked: readonly string[]): Promise<void> {
  const choices = (await moneyAccountChoices(tx, businessId)).filter((a) => !a.byRule).map((a) => a.id);
  const yes = choices.filter((id) => ticked.includes(id));
  await sql`update accounts set holds_money = (id = any(${yes}::uuid[])) where business_id = ${businessId}::uuid and id = any(${choices}::uuid[])`.execute(tx);
}
