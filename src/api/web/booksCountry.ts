import type { Locale } from '../../core/owner/i18n/locale.js';
import { countryName, type MessageKey } from '../../core/owner/i18n/messages.js';
import { BOOKS_COUNTRIES, COUNTRY_PACKS, US_STATES, US_STATE_NAMES, defaultTaxBasis, isBooksCountry, taxBasisChosen, type BooksCountry } from '../../core/books/countryPacks.js';
import type { CountryBooksView, SalesTaxRow } from '../../db/booksCountry.js';
import { t } from './say.js';
import { esc } from './layout.js';
import { plainRows } from './patterns.js';
import { fieldRow } from './rows.js';
import { pageHead, setSection, setNotice, saveForm, saveActs, SAVE_KEY } from './settingsPage.js';
import * as show from './values.js';

/**
 * THE COUNTRY PAGE (Block 2 PR 1; 0225) — Layout 7: one subject, its fields, one Save. The country, the currency (read
 * here, changed on its own page), the period length (chosen once: `books_start()`), the first financial year (the first
 * `fiscal_years` row), the pack's tax scheme, how long the records are kept, and the identifier the pack asks for. What
 * is already decided is shown as a value, not a control. Below it, for the United States only, the second subject with
 * its own Save: a sales-tax rate per state.
 */
export type CountryForm = {
  readonly values: Readonly<Record<string, string>>;
  readonly errors: Readonly<Partial<Record<'company_number' | 'ein' | 'vat_number', string>>>;
};

const day = (locale: Locale, ymd: string) => show.dateYear(locale, new Date(`${ymd}T12:00:00Z`));
const value = (inner: string) => `<span class="fr-value">${inner}</span>`;
const muted = (s: string) => `<span class="muted">${esc(s)}</span>`;
const err = (id: string, text: string | undefined) => (text ? `<span class="fielderr" role="alert" id="${id}">${esc(text)}</span>` : undefined);
/** A stored rate ("8.2500") as the owner typed it ("8.25%"): the text itself, never a float (A1). */
const plainRate = (rate: string) => `${rate.includes('.') ? rate.replace(/0+$/, '').replace(/\.$/, '') : rate}%`;
const rateOf = (locale: Locale, rate: string) => show.isolate(locale, plainRate(rate));

export function renderBooksCountry(locale: Locale, v: CountryBooksView, form: CountryForm | null, states: readonly SalesTaxRow[], today: string, currencyFixed = false, invoice = false): string {
  const chosen = form?.values['country'] ?? v.country;
  const pack = isBooksCountry(chosen) ? COUNTRY_PACKS[chosen] : null;
  const name = (c: string) => countryName(locale, c) ?? c;
  const option = (code: string, label: string) => `<option value="${esc(code)}"${code === chosen ? ' selected' : ''}>${esc(label)}</option>`;
  const options = [
    ...(chosen && !isBooksCountry(chosen) ? [option(chosen, name(chosen))] : []),
    ...(!chosen ? [`<option value="" selected>${esc(t(locale, 'books.country.none'))}</option>`] : []),
    ...BOOKS_COUNTRIES.map((c) => option(c, name(c))),
  ].join('');
  const notYet = chosen && !isBooksCountry(chosen) ? `<span class="fr-need">${esc(t(locale, 'books.country.notYet', { country: name(chosen) }))}</span>` : '';
  // Jury fix I11 (SELLER-15; rule 144) — help that matches the workspace's country: Morocco's month-by-month close is
  // said to a Moroccan workspace only.
  const periodWhy = t(locale, chosen === 'MA' ? 'books.country.periodWhy' : 'booksCountry.periodWhyOther');
  const periodLabel = (l: 'month' | 'quarter') => t(locale, `books.country.period.${l}` as MessageKey);
  const periodValue = form?.values['period'] ?? pack?.periodDefault ?? 'month';
  const yearValue = form?.values['year_start'] ?? `${today.slice(0, 4)}-01-01`;
  const rows: string[] = [
    fieldRow({ label: t(locale, 'books.country.country'), forId: 'bc-country', desc: t(locale, 'books.country.countryWhy'),
      control: `<select id="bc-country" name="country">${options}</select>${notYet}` }),
    fieldRow({ label: t(locale, 'books.country.currency'), desc: t(locale, 'books.country.currencyWhy'),
      // Jury fix S4 (2026-12-04): no "Change the currency" once it can no longer change.
      control: value(v.currency ? `<bdi dir="ltr">${esc(v.currency)}</bdi>` : muted(t(locale, 'books.country.none'))) +
        (currencyFixed ? '' : ` <a class="deeper" href="/app/settings/business/currency">${esc(t(locale, 'books.country.currencyDoor'))}</a>`) }),
    v.start
      ? fieldRow({ label: t(locale, 'books.country.period'), desc: periodWhy,
        control: value(esc(t(locale, 'books.country.periodStarted', { length: periodLabel(v.start.length), day: day(locale, v.start.day) }))) })
      : fieldRow({ label: t(locale, 'books.country.period'), forId: 'bc-period', desc: periodWhy,
        control: `<select id="bc-period" name="period">${(['month', 'quarter'] as const).map((l) =>
          `<option value="${l}"${l === periodValue ? ' selected' : ''}>${esc(periodLabel(l))}</option>`).join('')}</select>` }),
    v.firstYear
      ? fieldRow({ label: t(locale, 'books.country.yearStart'), desc: t(locale, 'books.country.yearStartWhy'),
        control: value(esc(t(locale, 'books.country.yearRange', { from: day(locale, v.firstYear.startsOn), to: day(locale, v.firstYear.endsOn) }))) })
      : fieldRow({ label: t(locale, 'books.country.yearStart'), forId: 'bc-year', desc: t(locale, 'books.country.yearStartWhy'),
        control: `<input id="bc-year" name="year_start" type="date" value="${esc(yearValue)}" required />` }),
    // Jury fix I7 (BOOKS-13): the books may begin on any day inside the first year; the time before comes in as starting
    // balances. Empty: they begin with the year, as before.
    // Folded, so the country stays one phone screen from Save (A3); open when the form came back with a day in it.
    ...(v.start ? [] : [`<details class="bk-more" id="books-from"${form?.values['books_from'] ? ' open' : ''}><summary>${esc(t(locale, 'booksStart.fromOpen'))}</summary>${fieldRow({ label: t(locale, 'booksStart.from'), forId: 'bc-from', desc: t(locale, 'booksStart.fromWhy'),
      control: `<input id="bc-from" name="books_from" type="date" value="${esc(form?.values['books_from'] ?? '')}" />` })}</details>`]),
    fieldRow({ label: t(locale, 'books.country.tax'),
      control: value(esc(pack ? t(locale, `books.country.tax.${pack.country}` as MessageKey) : t(locale, 'books.country.tax.none'))) }),
    fieldRow({ label: t(locale, 'books.country.chart'),
      control: value(v.accounts > 0 ? esc(t(locale, 'books.country.chartCount', { n: v.accounts })) : muted(t(locale, 'books.country.chartNone'))) }),
    ...(pack ? [fieldRow({ label: t(locale, 'books.country.kept'), control: value(esc(t(locale, 'books.country.keptYears', { n: pack.retentionYears }))) })] : []),
    // Jury fix I6 (BOOKS-28): the setup step "Tax and business details" opens this row.
    ...identifierRow(locale, pack?.country ?? null, v, form).map((r, i) => i === 0 ? `<div id="identifier">${r}</div>` : r),
    ...basisRow(locale, pack?.country ?? null, v, form),
  ];
  const statesBlock = v.country === 'US' && pack ? renderStateTaxes(locale, states, today) : '';
  const limitsBlock = pack && hasLimits(pack.country) ? setSection({ id: 'limits', title: t(locale, 'booksPack.limits.title'),
    rows: LIMITS[pack.country].map((k) => setNotice({ text: t(locale, k) })) }) : '';
  // Rule 104: the template. The title is the menu label; one line under it; "chosen once" and "nothing is sent to any
  // authority" stay on the page, beside the fields they are about; ONE Save at the end of the form.
  return pageHead(t(locale, 'books.country.nav'), t(locale, invoice ? 'discover.intro' : 'setBooks.country.lede'))
    + (invoice ? `<p><a class="deeper" href="/app/books/invoices/new" onclick="if(history.length &lt;= 2) window.close()">${esc(t(locale,'discover.return'))}</a></p>` : '')
    + saveForm('/app/books/country', (invoice ? '<input type="hidden" name="from" value="invoice" />' : '') + setSection({ id: 'country', title: t(locale, 'books.country.country'),
      rows: setNotice({ text: t(locale, 'setBooks.country.once') }) + rows.join('') }) + saveActs(locale))
    + statesBlock
    // Jury fix I5 (rule 144): Books on or off, at the foot of the books' first settings page.
    + setNotice({ text: t(locale, 'booksOn.stateOn'), door: { href: '/app/settings/books/switch', label: t(locale, 'booksOn.nav') } })
    // Rule 200 — what the pack does NOT do, said where the country is chosen: the e-invoicing, VERI*FACTU and fapiao
    // systems Nomi is not, and what the owner keeps doing elsewhere.
    + limitsBlock;
}

const LIMITS = {
  FR: ['booksPack.limits.FR.einvoice', 'booksPack.limits.FR.cash', 'booksPack.limits.FR.fec', 'booksPack.limits.FR.mentions'],
  ES: ['booksPack.limits.ES.verifactu', 'booksPack.limits.ES.sii', 'booksPack.limits.ES.irpf', 'booksPack.limits.ES.canarias'],
  CN: ['booksPack.limits.CN.fapiao', 'booksPack.limits.CN.pdf', 'booksPack.limits.CN.default'],
} as const satisfies Partial<Record<BooksCountry, readonly MessageKey[]>>;
const hasLimits = (c: BooksCountry): c is keyof typeof LIMITS => c in LIMITS;

function identifierRow(locale: Locale, country: BooksCountry | null, v: CountryBooksView, form: CountryForm | null): string[] {
  if (country === 'GB') {
    return [fieldRow({ label: t(locale, 'booksTax.vatNumber'), forId: 'bc-vat', desc: t(locale, 'booksTax.vatNumberWhy'),
      error: err('bc-vat-err', form?.errors.vat_number),
      control: `<input id="bc-vat" name="vat_number" dir="ltr" autocomplete="off" value="${esc(form?.values['vat_number'] ?? v.vatNumber ?? '')}"${form?.errors.vat_number ? ' aria-invalid="true" aria-describedby="bc-vat-err"' : ''} />` }),
      fieldRow({ label: t(locale, 'books.country.companyNumber'), forId: 'bc-company', desc: t(locale, 'books.country.companyNumberWhy'),
      error: err('bc-company-err', form?.errors.company_number),
      control: `<input id="bc-company" name="company_number" dir="ltr" value="${esc(form?.values['company_number'] ?? v.companyNumber ?? '')}"${form?.errors.company_number ? ' aria-invalid="true" aria-describedby="bc-company-err"' : ''} />` })];
  }
  if (country === 'US') {
    return [fieldRow({ label: t(locale, 'books.country.ein'), forId: 'bc-ein', desc: t(locale, 'books.country.einWhy'),
      error: err('bc-ein-err', form?.errors.ein),
      control: `<input id="bc-ein" name="ein" dir="ltr" inputmode="numeric" value="${esc(form?.values['ein'] ?? v.ein ?? '')}"${form?.errors.ein ? ' aria-invalid="true" aria-describedby="bc-ein-err"' : ''} />` })];
  }
  // Rule 200 — France's SIREN and TVA number, Spain's NIF and VAT number, China's 统一社会信用代码: the registry number
  // in `company_number`, the VAT number in `vat_number`, each named as its own country names it.
  if (country === 'FR' || country === 'ES' || country === 'CN') {
    const input = (id: string, name: 'company_number' | 'vat_number', label: MessageKey, why: MessageKey, saved: string | null) => fieldRow({
      label: t(locale, label), forId: id, desc: t(locale, why), error: err(`${id}-err`, form?.errors[name]),
      control: `<input id="${id}" name="${name}" dir="ltr" autocomplete="off" value="${esc(form?.values[name] ?? saved ?? '')}"${form?.errors[name] ? ` aria-invalid="true" aria-describedby="${id}-err"` : ''} />` });
    const reg = input('bc-company', 'company_number', `booksPack.id.${country}` as MessageKey, `booksPack.idWhy.${country}` as MessageKey, v.companyNumber);
    return country === 'CN' ? [reg] : [reg, input('bc-vat', 'vat_number', `booksPack.vat.${country}` as MessageKey, `booksPack.vatWhy.${country}` as MessageKey, v.vatNumber)];
  }
  if (country === 'MA') {
    return [fieldRow({ label: t(locale, 'books.country.ids'),
      control: value(esc(t(locale, v.moroccanIds ? 'books.country.idsGiven' : 'books.country.idsMissing'))) +
        ` <a class="deeper" href="/app/settings/business/profile/details#identifiers">${esc(t(locale, 'books.country.idsDoor'))}</a>` })];
  }
  return [];
}

/**
 * Jury fix I1 (BOOKS-4) — when tax is due, for Morocco: when paid (encaissement, the default) or when invoiced (débits).
 * The UK and US packs count on the invoice and show no choice.
 */
function basisRow(locale: Locale, country: BooksCountry | null, v: CountryBooksView, form: CountryForm | null): string[] {
  // Rule 200: France (services on payment, an option for débits) and Spain (the criterio de caja) choose too.
  if (!taxBasisChosen(country)) return [];
  const chosen = form?.values['tax_basis'] ?? v.taxBasis;
  const def = defaultTaxBasis(country);
  const option = (b: 'cash' | 'invoice') => `<option value="${b}"${b === chosen ? ' selected' : ''}>${esc(t(locale, `booksTax.basis.${b}` as MessageKey))}${b === def ? ` ${esc(t(locale, 'booksTax.basis.default'))}` : ''}</option>`;
  return [`<div id="basis">${fieldRow({ label: t(locale, 'booksTax.basis'), forId: 'bc-basis', desc: t(locale, country === 'MA' ? 'booksTax.basisWhy' : `booksPack.basisWhy.${country}` as MessageKey),
    control: `<select id="bc-basis" name="tax_basis">${option('cash')}${option('invoice')}</select>` })}</div>`];
}

const stateName = (s: string) => `${US_STATE_NAMES[s] ?? s} (${s})`;
/**
 * The United States' second subject: a rate per state and local rates (a county, a city, a district), each a tax code
 * on the sales-tax account; each rate can change from a day the owner names (jury fix I1, BOOKS-3, STRAT-27). The
 * section says plainly that Nomi looks nothing up: what it shows is the owner's own rates.
 */
function renderStateTaxes(locale: Locale, rows: readonly SalesTaxRow[], today: string): string {
  const taken = new Set(rows.filter((r) => r.place === null).map((r) => r.state));
  const options = US_STATES.filter((s) => !taken.has(s)).map((s) => `<option value="${s}">${esc(stateName(s))}</option>`).join('');
  const withState = [...new Set(rows.map((r) => r.state))];
  const row = (r: SalesTaxRow) => {
    const name = r.place === null ? stateName(r.state) : `${r.place} · ${r.state}`;
    const now = r.rate === null ? '' : `${rateOf(locale, r.rate)} <span class="caption muted">${`<bdi>${esc(t(locale, 'booksTax.since', { date: day(locale, r.since!) }))}</bdi>`}</span>`;
    const first = r.rate === null && r.next ? `${rateOf(locale, r.next.rate)} <span class="caption muted">${`<bdi>${esc(t(locale, 'booksTax.notYet', { date: day(locale, r.next.from) }))}</bdi>`}</span>` : '';
    const next = r.rate !== null && r.next ? ` <span class="caption muted">${`<bdi>${esc(t(locale, 'booksTax.next', { rate: plainRate(r.next.rate), date: day(locale, r.next.from) }))}</bdi>`}</span>` : '';
    const change = `<details class="bk-more"><summary>${esc(t(locale, 'booksTax.changeRate'))}</summary><form method="post" action="/app/books/country/tax-rate" class="bk-form"><input type="hidden" name="code" value="${esc(r.code)}" />${
      fieldRow({ label: t(locale, 'booksTax.newRate'), forId: `bc-r-${esc(r.code)}`, control: `<input id="bc-r-${esc(r.code)}" name="rate" inputmode="decimal" required dir="ltr" />` })}${
      fieldRow({ label: t(locale, 'booksTax.from'), forId: `bc-f-${esc(r.code)}`, control: `<input id="bc-f-${esc(r.code)}" name="from" type="date" required value="${esc(today)}" />` })}<div class="bk-acts"><button class="btn" type="submit">${esc(t(locale, SAVE_KEY))}</button></div></form></details>`;
    return `<span><bdi>${esc(name)}</bdi><br /><span class="caption muted">${esc(t(locale, r.place === null ? 'booksTax.stateRate' : 'booksTax.localRate'))}</span></span><span>${now}${first}${next}${change}</span>`;
  };
  const addState = options ? `<form method="post" action="/app/books/country/state-tax" class="bk-form">${
    fieldRow({ label: t(locale, 'books.country.state'), forId: 'bc-state', control: `<select id="bc-state" name="state" required>${options}</select>` })}${
    fieldRow({ label: t(locale, 'books.country.rate'), forId: 'bc-rate', control: '<input id="bc-rate" name="rate" inputmode="decimal" required dir="ltr" />' })}
    <div class="bk-acts"><button class="btn" type="submit">${esc(t(locale, 'verb.add'))}</button></div></form>` : '';
  const addLocal = withState.length ? `<details class="bk-more"><summary>${esc(t(locale, 'booksTax.local'))}</summary><form method="post" action="/app/books/country/local-tax" class="bk-form">${
    fieldRow({ label: t(locale, 'books.country.state'), forId: 'bc-lstate', control: `<select id="bc-lstate" name="state" required>${withState.map((s) => `<option value="${s}">${esc(stateName(s))}</option>`).join('')}</select>` })}${
    fieldRow({ label: t(locale, 'booksTax.place'), forId: 'bc-place', control: '<input id="bc-place" name="place" required maxlength="80" />' })}${
    fieldRow({ label: t(locale, 'books.country.rate'), forId: 'bc-lrate', control: '<input id="bc-lrate" name="rate" inputmode="decimal" required dir="ltr" />' })}
    <div class="bk-acts"><button class="btn" type="submit">${esc(t(locale, 'verb.add'))}</button></div></form></details>` : '';
  return setSection({ id: 'states', title: t(locale, 'books.country.states'), help: t(locale, 'booksTax.statesWhy'), rows:
    (rows.length === 0 ? `<p class="muted">${esc(t(locale, 'books.country.noStates'))}</p>` : plainRows(rows.map(row)))
    + addState + addLocal });
}
