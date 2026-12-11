import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { BooksAccounts } from '../../db/booksOrders.js';
import type { CloseView } from './booksClose.js';
import type { FiscalYear } from '../../db/booksClose.js';
import type { StartingBalances, StartAccount } from '../../db/booksStart.js';
import { booksMay, type Viewer } from '../../core/conversation/people.js';
import { t } from './say.js';
import { esc } from './layout.js';
import * as show from './values.js';
import {
  pageHead, setSection, setRow, setNotice, saveForm, saveActs, rowAction, searchList, listRow, pickList, pickField,
  type PickOption,
} from './settingsPage.js';

/**
 * THE SETTINGS OVERHAUL (rule 104) — the BOOKS pages that were rebuilt on the one template: Accounts (and the chart it
 * opens), Starting balances, Invoices. Only where controls are drawn changed: every form posts what it posted, to a
 * route that calls the save function it called.
 */

type Row = { readonly id: string; readonly code: string; readonly name: string };
export type MoneyChoice = Row & { readonly marked: boolean; readonly byRule: boolean };

/** An account as a searchable choice: what is sent is its number and name, the words the person saw. */
export const accountOption = (a: Row): PickOption => ({ value: a.id, label: `${a.code} · ${a.name}` });
/** The accounts the owner may ADD to those that hold money: the choices not yet ticked, and not counted by their name. */
export const moneyCandidates = (money: readonly MoneyChoice[]): readonly MoneyChoice[] => money.filter((a) => !a.marked && !a.byRule);

/** The four posting accounts chosen by search: the form field, and its label. */
export const POSTING_FIELDS = [
  ['receivable', 'books.accounts.receivable', 'receivableAccountId'],
  ['sales', 'books.accounts.sales', 'salesAccountId'],
  ['fxLoss', 'books.accounts.fxLoss', 'fxLossAccountId'],
  ['fxGain', 'books.accounts.fxGain', 'fxGainAccountId'],
] as const satisfies readonly (readonly [string, MessageKey, keyof BooksAccounts])[];

/** A form sent back: what was typed in each field, and the refusal under the field it is about. */
export type AccountsDraft = { readonly values: Readonly<Record<string, string>>; readonly errors: Readonly<Record<string, string>> };

const CHART_LIST = 'chart-accounts';
const MONEY_LIST = 'money-accounts';
const account = (a: Row): string => `<bdi dir="ltr">${esc(a.code)}</bdi> · <bdi>${esc(a.name)}</bdi>`;
const fieldErr = (id: string, text: string | undefined): string | undefined =>
  text ? `<span class="fielderr" role="alert" id="${esc(id)}">${esc(text)}</span>` : undefined;
const invalid = (id: string, text: string | undefined): string => text ? ` aria-invalid="true" aria-describedby="${esc(id)}"` : '';

/**
 * ACCOUNTS. Three subjects, in the order they are needed: the chart itself (its state, the action that loads it, a
 * door to see it), the accounts that hold money (a short list: each row acts at once), and LAST the accounts Nomi
 * posts to, whose fields the page's ONE Save sends, so the Save ends the page (rule 104). An account counted by its
 * name says so on a line of its own under the name, on every row and at every width. The chart is written ONCE, as the list the four search fields complete from: the page
 * used to write it four times as dropdowns and once more as 210 tick boxes.
 */
export function renderBooksAccountsPage(locale: Locale, o: {
  readonly accounts: readonly Row[]; readonly journals: readonly Row[]; readonly chosen: BooksAccounts;
  readonly money: readonly MoneyChoice[]; readonly cgnc: boolean; readonly draft?: AccountsDraft | null;
}): string {
  const options = o.accounts.map(accountOption);
  const d = o.draft ?? null;
  const posting = [
    setRow(locale, { label: t(locale, 'books.accounts.salesJournal'), forId: 'acc-salesJournal',
      control: `<select id="acc-salesJournal" name="salesJournal"><option value=""></option>${o.journals.map((j) =>
        `<option value="${esc(j.id)}"${(d ? d.values['salesJournal'] : o.chosen.salesJournalId) === j.id ? ' selected' : ''}>${esc(j.code)} · ${esc(j.name)}</option>`).join('')}</select>` }),
    ...POSTING_FIELDS.map(([name, label, column]) => {
      const typed = d?.values[name];
      const current = typed !== undefined ? { value: '', label: typed } : options.find((x) => x.value === o.chosen[column]) ?? null;
      const error = d?.errors[name];
      return setRow(locale, { label: t(locale, label), forId: `acc-${name}`,
        desc: name === 'fxLoss' ? t(locale, 'setBooks.acc.fxLossHelp') : name === 'fxGain' ? t(locale, 'setBooks.acc.fxGainHelp') : undefined,
        control: pickField(locale, { id: `acc-${name}`, name, list: CHART_LIST, current, invalid: invalid(`acc-${name}-err`, error) }),
        error: fieldErr(`acc-${name}-err`, error) });
    }),
  ];

  const held = o.money.filter((a) => a.marked || a.byRule);
  const can = moneyCandidates(o.money);
  const heldList = held.length === 0
    ? `<p class="muted">${esc(t(locale, o.money.length === 0 ? 'books.country.moneyNone' : 'setupList.moneyNone'))}</p>`
    : searchList(locale, `<ul class="rows bk-held">${held.map((a) => `<li class="row"${listRow(`${a.code} ${a.name}`)}><span class="bk-acc"><span>${account(a)}</span>${a.byRule
      ? `<span class="caption muted">${esc(t(locale, 'setBooks.acc.byName'))}</span></span>`
      : `</span>${rowAction({ action: '/app/books/accounts/money/remove', label: t(locale, 'setBooks.acc.remove'), hidden: { account: a.id },
        ariaLabel: t(locale, 'setBooks.acc.removeOf', { account: `${a.code} · ${a.name}` }),
        confirm: t(locale, 'setBooks.acc.removeAsk', { account: `${a.code} · ${a.name}` }) })}`}</li>`).join('')}</ul>`);
  const addError = d?.errors['account'];
  const add = can.length === 0 ? '' : `<form method="post" action="/app/books/accounts/money/add" class="bk-addform" id="money-add">${
    setRow(locale, { label: t(locale, 'setBooks.acc.addMoney'), forId: 'acc-money',
      desc: t(locale, 'setBooks.acc.addMoneyHelp', { n: show.count(locale, can.length) }),
      control: `<div class="bk-add">${pickField(locale, { id: 'acc-money', name: 'account', list: MONEY_LIST, required: true,
        current: d?.values['account'] !== undefined ? { value: '', label: d.values['account'] } : null, invalid: invalid('acc-money-err', addError) })
      }<button class="btn" type="submit">${esc(t(locale, 'setBooks.acc.add'))}</button></div>`,
      error: fieldErr('acc-money-err', addError) })}</form>${pickList(MONEY_LIST, can.map(accountOption))}`;

  const chart = [
    setRow(locale, { label: t(locale, 'books.country.chart'),
      control: o.accounts.length > 0
        ? `<span class="fr-value">${esc(t(locale, 'books.country.chartCount', { n: show.count(locale, o.accounts.length) }))}</span> <a class="deeper" href="/app/settings/books/accounts/chart">${esc(t(locale, 'setBooks.acc.seeChart'))}</a>`
        : `<span class="muted">${esc(t(locale, 'books.country.chartNone'))}</span>` }),
    ...(o.cgnc ? [setRow(locale, { label: t(locale, 'books.chart.title'), desc: t(locale, 'setBooks.acc.cgncLine'),
      control: rowAction({ action: '/app/books/chart/cgnc', label: t(locale, 'books.chart.apply') }) })] : []),
    setRow(locale, { label: t(locale, 'books.orders.title'),
      control: `<a class="deeper" href="/app/books/orders" aria-label="${esc(t(locale, 'books.orders.title'))}">${esc(t(locale, 'setBooks.conn.open'))}</a>` }),
  ];

  // The page's one Save ends the page: the two subjects whose rows act at once come first.
  return pageHead(t(locale, 'booksArea.accounts'), t(locale, 'setBooks.acc.lede'))
    + pickList(CHART_LIST, options)
    + setSection({ id: 'chart', title: t(locale, 'books.country.chart'), rows: chart })
    + setSection({ id: 'money', title: t(locale, 'books.country.money'), rows: setNotice({ text: t(locale, 'setBooks.acc.moneyRule') }) + heldList + add })
    + saveForm('/app/books/settings/accounts', setSection({ id: 'posting', title: t(locale, 'setBooks.acc.posting'), rows: posting }) + saveActs(locale), { id: 'accounts' });
}

/** THE CHART, to look at: every active account by number, 50 at a time, with a search box. Nothing is changed here. */
export function renderBooksChartPage(locale: Locale, accounts: readonly Row[]): string {
  const table = `<table class="team-table bk-chart"><thead><tr><th scope="col">${esc(t(locale, 'setBooks.chart.number'))}</th><th scope="col">${esc(t(locale, 'setBooks.chart.name'))}</th></tr></thead><tbody>${
    accounts.map((a) => `<tr${listRow(`${a.code} ${a.name}`)}><th scope="row"><bdi dir="ltr">${esc(a.code)}</bdi></th><td><bdi>${esc(a.name)}</bdi></td></tr>`).join('')}</tbody></table>`;
  return pageHead(t(locale, 'books.country.chart'), t(locale, 'setBooks.chart.lede'))
    + `<p><a class="deeper" href="/app/settings/books/accounts#chart">${esc(t(locale, 'setBooks.chart.back'))}</a></p>`
    + (accounts.length === 0 ? `<p class="muted">${esc(t(locale, 'books.country.chartNone'))}</p>` : searchList(locale, table, { step: 50 }));
}

type Who = Viewer & { readonly kind?: 'team' | 'lead' | 'accountant' };
const owner = (v: Who): boolean => booksMay({ id: v.id ?? '', name: '', ...v }, 'post');
const dayOf = (locale: Locale, iso: string): string => show.dateYear(locale, new Date(`${iso}T12:00:00Z`));
/** The year after one ending on `endsOn`: the next day, for twelve months. */
function nextYear(endsOn: string): { starts: string; ends: string } {
  const s = new Date(`${endsOn}T12:00:00Z`); s.setUTCDate(s.getUTCDate() + 1);
  const e = new Date(s); e.setUTCFullYear(e.getUTCFullYear() + 1); e.setUTCDate(e.getUTCDate() - 1);
  return { starts: s.toISOString().slice(0, 10), ends: e.toISOString().slice(0, 10) };
}

/**
 * STARTING BALANCES. When the books begin (set once: a day and a period length, started by a button that asks first),
 * the fiscal years (a list, and "Open this fiscal year"), and, for a Moroccan workspace, how its books are best
 * started: one line each on the page, the long form in the page's help (`help.g.booksStart`).
 */
/**
 * Jury fix I7 (BOOKS-12, 0269; rule 144) — the balances themselves: each bank and cash account, what customers owed,
 * what was owed, and the rest to the owner's own money, posted once as the opening entry. Or "started with nothing".
 */
function renderBalancesForm(locale: Locale, sb: StartingBalances): string {
  const title = t(locale, 'booksStart.title', { day: sb.day ? dayOf(locale, sb.day) : '' });
  if (sb.posted) return setSection({ id: 'balances', title, rows: setNotice({ text: t(locale, 'booksStart.posted', { key: sb.posted.key }), door: { href: `/app/books/advanced/entries/${sb.posted.id}`, label: sb.posted.key } }) });
  if (sb.none) return setSection({ id: 'balances', title, rows: setNotice({ text: t(locale, 'booksStart.noneSaid') }) });
  // A locked month is never written (the owner, 2026-12-09): no form that could only be refused, and the way out named.
  if (sb.locked) return setSection({ id: 'balances', title, rows: setNotice({ text: t(locale, 'booksStart.locked'), door: { href: '/app/books/year-end', label: t(locale, 'booksStart.lockedDoor') } }) });
  const amount = (id: string, name: string) => `<input id="${esc(id)}" name="${esc(name)}" inputmode="decimal" dir="ltr" autocomplete="off" />`;
  const pick = (id: string, name: string, list: readonly StartAccount[], chosen: string | null) =>
    `<select id="${esc(id)}" name="${esc(name)}">${list.map((a) => `<option value="${esc(a.id)}"${a.id === chosen ? ' selected' : ''}>${esc(`${a.code} · ${a.name}`)}</option>`).join('')}</select>`;
  const cur = sb.currency ? ` <span class="caption muted"><bdi dir="ltr">${esc(sb.currency)}</bdi></span>` : '';
  const money = sb.money.length === 0
    ? [setNotice({ text: t(locale, 'booksStart.noMoney'), door: { href: '/app/settings/books/accounts#money', label: t(locale, 'booksStart.noMoneyDoor') } })]
    : sb.money.map((a) => setRow(locale, { label: `${a.code} · ${a.name}`, forId: `sb-m-${a.id}`, desc: t(locale, 'booksStart.moneyWhy'), control: amount(`sb-m-${a.id}`, `m_${a.id}`) + cur }));
  const rows = [
    ...money,
    ...(sb.receivable ? [setRow(locale, { label: t(locale, 'booksStart.receivable'), forId: 'sb-rec', control: amount('sb-rec', 'receivable') + cur })] : []),
    ...(sb.liabilities.length ? [
      setRow(locale, { label: t(locale, 'booksStart.payable'), forId: 'sb-pay', control: amount('sb-pay', 'payable') + cur + ' ' + pick('sb-pay-acc', 'payableAccount', sb.liabilities, sb.payableDefault) }),
      setRow(locale, { label: t(locale, 'booksStart.loans'), forId: 'sb-loan', control: amount('sb-loan', 'loans') + cur + ' ' + pick('sb-loan-acc', 'loansAccount', sb.liabilities, null) }),
    ] : []),
    ...(sb.equity.length ? [setRow(locale, { label: t(locale, 'booksStart.equity'), forId: 'sb-eq', desc: t(locale, 'booksStart.equityWhy'), control: pick('sb-eq', 'equityAccount', sb.equity, sb.equityDefault) })] : []),
  ];
  return setSection({ id: 'balances', title, help: t(locale, 'booksStart.help'), rows:
    `<form method="post" action="/app/books/closing/starting-balances" class="bk-form">${rows.join('')}<div class="bk-acts"><button class="btn send" type="submit" data-confirm="${esc(t(locale, 'booksStart.ask'))}">${esc(t(locale, 'booksStart.save'))}</button></div></form>`
    + `<form method="post" action="/app/books/closing/start-nothing" class="bk-form"><div class="bk-acts"><button class="btn" type="submit" data-confirm="${esc(t(locale, 'booksStart.nothingAsk'))}">${esc(t(locale, 'booksStart.nothing'))}</button></div></form>` });
}

export function renderStartingBalances(locale: Locale, viewer: Who, v: Pick<CloseView, 'years' | 'start' | 'morocco' | 'openingJournals' | 'today'>, sb: StartingBalances | null = null): string {
  const openYears = v.years.filter((y) => y.state === 'open');
  const length = (l: 'month' | 'quarter'): string => t(locale, `books.close.length.${l}`);
  const avis = v.morocco ? setNotice({ text: t(locale, 'setBooks.start.avis') }) : '';
  const start = v.start
    ? setSection({ id: 'start', title: t(locale, 'books.close.start.title'),
      rows: `<p>${esc(t(locale, 'books.close.started', { day: dayOf(locale, v.start.day), length: length(v.start.length) }))}</p>${avis}` })
    : !owner(viewer) || openYears.length === 0 ? ''
    : setSection({ id: 'start', title: t(locale, 'books.close.start.title'), help: t(locale, 'books.close.start.explain'),
      rows: `<form method="post" action="/app/books/closing/start" class="bk-form">${
        setRow(locale, { label: t(locale, 'books.close.start.day'), forId: 'start-day',
          control: `<input id="start-day" type="date" name="day" min="${esc(openYears[openYears.length - 1]!.startsOn)}" max="${esc(openYears[0]!.endsOn)}" required />` })}${
        setRow(locale, { label: t(locale, 'books.close.start.length'), forId: 'start-length',
          control: `<select id="start-length" name="length"><option value="month">${esc(length('month'))}</option><option value="quarter">${esc(length('quarter'))}</option></select>` })}${avis}
        <div class="bk-acts"><button class="btn" type="submit" data-confirm="${esc(t(locale, 'books.close.start.ask'))}">${esc(t(locale, 'books.close.start.save'))}</button></div></form>` });
  const next = v.years[0] ? nextYear(v.years[0].endsOn) : { starts: `${v.today.slice(0, 4)}-01-01`, ends: `${v.today.slice(0, 4)}-12-31` };
  const yearRow = (y: FiscalYear): string =>
    `<li class="row"><span>${esc(dayOf(locale, y.startsOn))} – ${esc(dayOf(locale, y.endsOn))}</span><span class="pill ${y.state === 'closed' ? 'ok' : 'muted'}">${esc(t(locale, `books.close.year.${y.state}` as MessageKey))}</span></li>`;
  const years = setSection({ id: 'years', title: t(locale, 'books.close.years'), rows:
    (v.years.length === 0 ? `<p role="status"><span class="pill warn long">${esc(t(locale, 'books.close.noYear'))}</span></p>` : `<ul class="rows">${v.years.map(yearRow).join('')}</ul>`)
    + (owner(viewer) && openYears.length < 2 ? `<form method="post" action="/app/books/closing/open-year" class="bk-form">${
      setRow(locale, { label: t(locale, 'books.trial.from'), forId: 'year-from', control: `<input id="year-from" type="date" name="startsOn" value="${esc(next.starts)}" required />` })}${
      setRow(locale, { label: t(locale, 'books.trial.to'), forId: 'year-to', control: `<input id="year-to" type="date" name="endsOn" value="${esc(next.ends)}" required />` })}
      <div class="bk-acts"><button class="btn" type="submit">${esc(t(locale, 'books.close.openYear'))}</button></div></form>` : '')
    + (owner(viewer) && v.openingJournals !== undefined && v.openingJournals.length === 0
      ? setNotice({ text: t(locale, 'books.close.needOpening'), act: rowAction({ action: '/app/books/closing/opening-journal', label: t(locale, 'books.close.addOpening') }) }) : '') });
  const morocco = !v.morocco ? '' : setSection({ id: 'morocco-start', title: t(locale, 'books.morocco.title'),
    rows: (['when', 'rule', 'systems'] as const).map((k) => setNotice({ text: t(locale, `setBooks.start.${k}`) })).join('') });
  const balances = v.start && sb && owner(viewer) ? renderBalancesForm(locale, sb) : '';
  return pageHead(t(locale, 'booksArea.opening'), t(locale, 'setBooks.start.lede')) + start + balances + years + morocco;
}

/**
 * INVOICES (0226): the workspace's one switch, the owner's alone. Off: nothing is sent and the order-confirmed reply
 * promises no invoice; that line is on the page, beside the switch. How an invoice goes and when it is reminded are one
 * line each; their long form is in the page's help (`help.g.booksInvoices`).
 */
export function renderInvoicesOutPage(locale: Locale, v: import('../../db/invoiceSending.js').InvoiceSettings, mayChange: boolean, problem?: string, logo: string | null = null): string {
  const on = v.on;
  const lines = setNotice({ text: t(locale, on ? 'invoice.settings.stateOn' : 'invoice.settings.stateOff'), id: 'invoices-state' })
    + setNotice({ text: t(locale, 'booksSend.settings.reminders') }) + setNotice({ text: t(locale, 'invoice.settings.promise') });
  const head = pageHead(t(locale, 'side.booksInvoices'), t(locale, 'setBooks.inv.lede'));
  // 0274 (the owner, 2026-12-11) — the business's logo, printed at the head of every invoice and credit note. Its own
  // form, sent at once: a file is chosen, uploaded and shown here; Remove sits apart and asks first.
  const picture = logo ? `<img class="inv-logo-shot" src="/app/books/logo?v=${esc(logo)}" alt="${esc(t(locale, 'invoiceLook.logo.label'))}" />`
    : `<p class="inv-logo-none">${esc(t(locale, 'invoiceLook.logo.none'))}</p>`;
  const logoBlock = setSection({ id: 'logo', title: t(locale, 'invoiceLook.logo.title'), help: t(locale, 'invoiceLook.logo.why'), rows:
    `<div class="inv-logo">${picture}${mayChange ? `<div class="inv-logo-acts"><form method="post" action="/app/settings/books/invoices-out/logo" enctype="multipart/form-data" class="inv-logo-form">
      <label class="inv-logo-pick"><span class="sr">${esc(t(locale, 'invoiceLook.logo.label'))}</span><input type="file" name="logo" accept="image/png,image/jpeg" required /></label>
      <button class="btn" type="submit">${esc(t(locale, logo ? 'invoiceLook.logo.replace' : 'invoiceLook.logo.upload'))}</button></form>${logo ? rowAction({ action: '/app/settings/books/invoices-out/logo/remove',
      label: t(locale, 'invoiceLook.logo.remove'), danger: true, confirm: t(locale, 'invoiceLook.logo.remove') }) : ''}</div>` : ''}</div>` });
  if (!mayChange) return head + lines + logoBlock + `<p class="muted">${esc(t(locale, 'staff.ownerDecides'))}</p>`;
  const paperDefault = t(locale, v.country === 'US' ? 'booksSend.settings.paperDefaultLetter' : 'booksSend.settings.paperDefaultA4');
  // Jury fixes I2–I3 (rule 142): the terms that set every new invoice's due date, the owner's own payment details on
  // every invoice and its e-mail, the paper, and who a confirmed order's invoice is drafted for.
  const terms = setSection({ id: 'terms', title: t(locale, 'booksSend.settings.termsTitle'), rows: [
    setRow(locale, { label: t(locale, 'booksSend.settings.terms'), forId: 'inv-terms', desc: t(locale, 'booksSend.settings.termsWhy'),
      control: `<input id="inv-terms" type="number" name="termsDays" min="0" max="365" step="1" inputmode="numeric" value="${esc(String(v.termsDays))}" required />` }),
    setRow(locale, { label: t(locale, 'booksSend.settings.payment'), forId: 'inv-payment', desc: t(locale, 'booksSend.settings.paymentWhy'),
      control: `<textarea id="inv-payment" name="paymentDetails" rows="3" maxlength="600">${esc(v.paymentDetails ?? '')}</textarea>${problem ? `<span class="field-error" role="alert">${esc(problem)}</span>` : ''}` }),
    setRow(locale, { label: t(locale, 'booksSend.settings.paper'), forId: 'inv-paper',
      control: `<select id="inv-paper" name="paper"><option value="">${esc(paperDefault)}</option><option value="a4"${v.paper === 'a4' ? ' selected' : ''}>A4</option><option value="letter"${v.paper === 'letter' ? ' selected' : ''}>${esc(t(locale, 'booksSend.settings.letter'))}</option></select>` }),
    setRow(locale, { label: t(locale, 'booksSend.settings.orderTo'), forId: 'inv-order-to', desc: t(locale, 'booksSend.settings.orderToWhy'),
      control: `<select id="inv-order-to" name="orderTo"><option value="customer"${v.orderTo === 'customer' ? ' selected' : ''}>${esc(t(locale, 'booksSend.settings.orderToCustomer'))}</option><option value="stand_in"${v.orderTo === 'stand_in' ? ' selected' : ''}>${esc(t(locale, 'booksSend.settings.orderToStandIn'))}</option></select>` }),
  ] });
  // The state and what a reminder does stand above the form, so every field stays within a phone screen of its Save.
  return head + lines + logoBlock + saveForm('/app/settings/books/invoices-out', terms + setSection({ id: 'invoices-out', title: t(locale, 'invoice.settings.title'), rows: [
    setRow(locale, { label: t(locale, 'booksSend.settings.switch'), forId: 'inv-on', desc: t(locale, 'booksSend.settings.switchWhy'),
      control: `<label class="chkbox"><input id="inv-on" type="checkbox" name="on" value="1"${on ? ' checked' : ''} /> <span>${esc(t(locale, 'followUp.on'))}</span></label>` }),
  ] }) + saveActs(locale));
}

/**
 * COUNTRY AND TAX, its second subject: the business's legal details (kept on the business profile, linked by name),
 * and the dates the owner confirmed for a connected source's taxes. `forms` is the existing confirmation form, one
 * per source that has confirmed dates.
 */
export function renderTaxSection(locale: Locale, forms: string): string {
  return setSection({ id: 'tax', title: t(locale, 'booksArea.taxDates'), help: t(locale, 'setBooks.tax.help'), rows:
    setNotice({ text: t(locale, 'setBooks.tax.details'), door: { href: '/app/settings/business/profile/details#identifiers', label: t(locale, 'setBooks.tax.detailsDoor') } })
    + setNotice({ text: t(locale, 'setBooks.tax.rules'), door: { href: '/app/settings/books/connections', label: t(locale, 'booksArea.connections') } })
    + '<span id="tax-start"></span>' + (forms || `<p class="muted">${esc(t(locale, 'setBooks.tax.none'))}</p>`) });
}
