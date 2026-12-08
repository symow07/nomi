import { esc } from './layout.js';
import { t } from './say.js';
import * as show from './values.js';
import { booksDay } from './booksOverview.js';
import { moneyFromRow } from '../../core/types/money.js';
import type { Decimal } from '../../core/types/decimal.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { booksMay, type Viewer } from '../../core/conversation/people.js';
import { EVERY, isNoref } from '../../core/books/spending.js';
import type { Category, Proposal, Recurring, SpendingChoices, UnpaidBill } from '../../db/booksSpending.js';

/**
 * THE SPENDING BOOK (Block 2 PR 3; 0227) — what the owner sees above the receipts and bills the reader keeps: the
 * recurring costs waiting for a tick, the form for a bill, the bills not paid yet, the schedule, the categories. One
 * subject a form, the settings idiom (`.pform`, `.pq`, `.btn send`), no new CSS. Staff and the accountant read; only
 * the owner's forms are drawn (`booksMay(viewer, 'post')`).
 */
type Who = Viewer & { readonly kind?: 'team' | 'lead' | 'accountant' };
export type SpendingBook = {
  readonly today: string;
  readonly proposals: readonly Proposal[];
  readonly unpaid: readonly UnpaidBill[];
  readonly recurring: readonly Recurring[];
  readonly spentThisMonth: Decimal;
  readonly monthFrom: string;
  /** 0238 — the bill form filled from a month's ad spend (`?ads=`): marked estimated, linked back when posted. */
  readonly prefill?: BillPrefill;
};
/** `ads` (0238): a month's ad spend; `bank` (F23 fix): a bank line nothing matched, paid from its own account. */
export type BillPrefill = { readonly label: string; readonly date: string; readonly gross: string | null; readonly notes: readonly string[] }
  & ({ readonly ads: string; readonly bank?: undefined } | { readonly ads?: undefined; readonly bank: { readonly line: string; readonly account: string; readonly seen: number } });

const money = (locale: Locale, d: Decimal, currency: string): string => { const m = moneyFromRow(d, currency); return esc(m ? show.money(locale, m) : d); };
const owner = (v: Who): boolean => booksMay({ id: v.id ?? '', name: '', ...v }, 'post');
const option = (value: string, label: string, selected = false) => `<option value="${esc(value)}"${selected ? ' selected' : ''}>${esc(label)}</option>`;
const select = (name: string, label: string, options: string, extra = '') => `<label class="pq"><span>${esc(label)}</span><select name="${name}"${extra}>${options}</select></label>`;
const input = (name: string, label: string, type = 'text', extra = '') => `<label class="pq"><span>${esc(label)}</span><input type="${type}" name="${name}"${extra} /></label>`;

/**
 * Jury fix I8 (BOOKS-M14 / DESIGN-25; rule 144) — one form open at a time: each form of the spending book sits in a
 * `<details>` of one shared name, so opening one closes the others (the browser's own exclusive accordion).
 */
const oneForm = (summary: string, open: boolean, body: string): string =>
  `<details class="bs-form" name="spend-form"${open ? ' open' : ''}><summary>${esc(summary)}</summary>${body}</details>`;

function supplierFields(locale: Locale, c: SpendingChoices): string {
  return select('supplier', t(locale, 'booksSpending.bill.supplier'), option('', t(locale, 'booksSpending.bill.supplierNone')) + c.suppliers.map((s) => option(s.id, `${s.code} · ${s.name}`)).join(''))
    + input('newSupplier', t(locale, 'booksSpending.bill.newSupplier'), 'text', ' maxlength="200" autocomplete="off"');
}
function costFields(locale: Locale, c: SpendingChoices, paidFrom?: string): string {
  const category = select('category', t(locale, 'booksSpending.bill.category'), option('', t(locale, 'booksSpending.bill.categoryNone')) + c.categories.map((x) => option(x.id, x.name)).join(''));
  const account = select('account', t(locale, 'booksSpending.bill.account'), option('', '—') + c.expenseAccounts.map((a) => option(a.id, `${a.code} · ${a.name}`)).join(''));
  const tax = select('tax', t(locale, 'booksSpending.bill.tax'), option('', t(locale, 'booksSpending.bill.taxNone')) + c.taxCodes.map((x) => option(x.id, `${x.code} · ${x.label}`)).join(''));
  const payFrom = select('payFrom', t(locale, 'booksSpending.bill.payFrom'), option('', t(locale, 'booksSpending.bill.notPaid'), !paidFrom) + c.payAccounts.map((a) => option(a.id, `${a.code} · ${a.name}`, a.id === paidFrom)).join(''));
  return category + account + tax + payFrom;
}

export function renderSpendingBook(locale: Locale, viewer: Who, d: SpendingBook, c: SpendingChoices): string {
  const may = owner(viewer);
  const cur = c.bookCurrency;
  const waiting = d.proposals.length === 0 ? '' : `<section class="block" id="waiting"><h2>${esc(t(locale, 'booksSpending.waiting.title'))}</h2><p class="muted">${esc(t(locale, 'booksSpending.waiting.lede'))}</p>
    <ul class="rows">${d.proposals.map((p) => `<li class="row"><span><bdi>${esc(p.label)}</bdi> · ${esc(booksDay(locale, p.dueOn))}${p.category ? ` · <bdi>${esc(p.category)}</bdi>` : ''}${p.payFrom ? ` · ${esc(t(locale, 'booksSpending.waiting.payFrom', { account: p.payFrom }))}` : ` · ${esc(t(locale, 'booksSpending.bill.notPaid'))}`}</span><b>${money(locale, p.amount, p.currency)}</b>${may ? `
      <form method="post" action="/app/books/spending/proposals/${esc(p.id)}/post" class="inline"><button class="btn send" type="submit">${esc(t(locale, 'booksSpending.waiting.post'))}</button></form>
      <form method="post" action="/app/books/spending/proposals/${esc(p.id)}/skip" class="inline"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'booksSpending.waiting.skipAsk'))}">${esc(t(locale, 'booksSpending.waiting.skip'))}</button></form>` : ''}</li>`).join('')}</ul></section>`;
  const month = `<p class="caption muted">${esc(t(locale, 'booksSpending.month', { amount: show.money(locale, moneyFromRow(d.spentThisMonth, cur)!) , from: booksDay(locale, d.monthFrom) }))}</p>`;
  const pf = d.prefill;
  const bill = !may ? '' : `<section class="block" id="bill"><h2>${esc(t(locale, pf?.ads ? 'adSpend.prefill.title' : pf?.bank ? 'booksSpending.fromBank.title' : 'booksSpending.bill.title'))}</h2><p class="muted">${esc(t(locale, 'booksSpending.bill.lede'))}</p>
    ${pf ? pf.notes.map((n) => `<p class="caption" role="note">${esc(n)}</p>`).join('') : ''}
    ${c.purchasesJournal && (c.payableAccount || c.payAccounts.length) ? oneForm(t(locale, 'booksSpending.bill.open'), Boolean(pf), `<form method="post" action="/app/books/spending/bills" class="pform">${pf?.ads ? `<input type="hidden" name="ads" value="${esc(pf.ads)}" />` : ''}${pf?.bank ? `<input type="hidden" name="bankLine" value="${esc(pf.bank.line)}" /><input type="hidden" name="bankAccount" value="${esc(pf.bank.account)}" /><input type="hidden" name="bankSeen" value="${pf.bank.seen}" />` : ''}
      ${input('date', t(locale, 'books.entry.date'), 'date', ` value="${esc(pf?.date ?? d.today)}" required`)}
      ${input('label', t(locale, 'books.entry.label'), 'text', ` maxlength="200" required${pf ? ` value="${esc(pf.label)}"` : ''}`)}
      ${input('ref', t(locale, 'booksSpending.bill.ref'), 'text', ' maxlength="120" autocomplete="off"')}
      <label class="pq"><span><input type="checkbox" name="noref" value="1" /> ${esc(t(locale, 'booksSpending.bill.noRef'))}</span><small class="muted">${esc(t(locale, 'booksSpending.bill.noRefHint'))}</small></label>
      ${input('gross', t(locale, 'booksSpending.bill.gross', { currency: cur }), 'text', ` inputmode="decimal" required${pf?.gross ? ` value="${esc(pf.gross)}"` : ''}`)}
      ${pf?.ads ? input('newSupplier', t(locale, 'booksSpending.bill.newSupplier'), 'text', ' maxlength="200" autocomplete="off" value="Meta"') : supplierFields(locale, c)}${costFields(locale, c, pf?.bank?.account)}
      <button class="btn send" type="submit">${esc(t(locale, 'verb.record'))}</button></form>`) : `<p>${esc(t(locale, 'booksSpending.bill.noChart'))}</p><p><a class="deeper" href="/app/settings/books/country">${esc(t(locale, 'books.country.nav'))}</a></p>`}</section>`;
  const unpaid = `<section class="block" id="unpaid"><h2>${esc(t(locale, 'booksSpending.unpaid.title'))}</h2>${d.unpaid.length === 0 ? `<p class="muted">${esc(t(locale, 'booksSpending.unpaid.none'))}</p>` : `<ul class="rows">${d.unpaid.map((b) =>
    `<li class="row"><span><a class="bs-bill-key" href="/app/books/advanced/entries/${esc(b.entryId)}"><bdi>${esc(b.key)}</bdi></a> · <bdi>${esc(booksDay(locale, b.date))}</bdi> · <bdi>${esc(b.label)}</bdi>${b.supplier ? ` · <bdi>${esc(b.supplier)}</bdi>` : ''}${b.noNumber ? ` · ${esc(t(locale, 'booksSpending.bill.noRefShown', { ref: b.documentRef ?? '' }))}` : ''}</span><b>${money(locale, b.gross, b.currency)}</b>${may && c.payAccounts.length ? `
      <form method="post" action="/app/books/spending/bills/${esc(b.id)}/pay" class="pform inline">${input('date', t(locale, 'books.invoice.paidOn'), 'date', ` value="${esc(d.today)}" required`)}
      ${select('account', t(locale, 'books.invoice.bank'), option('', t(locale, 'books.invoice.bankChoose')) + c.payAccounts.map((a) => option(a.id, `${a.code} · ${a.name}`)).join(''), ' required')}
      <button class="btn" type="submit">${esc(t(locale, 'booksSpending.unpaid.pay'))}</button></form>` : ''}</li>`).join('')}</ul>`}</section>`;
  const recurring = `<section class="block" id="recurring"><h2>${esc(t(locale, 'booksSpending.recurring.title'))}</h2><p class="muted">${esc(t(locale, 'booksSpending.recurring.lede'))}</p>
    ${d.recurring.length === 0 ? `<p class="muted">${esc(t(locale, 'booksSpending.recurring.none'))}</p>` : `<ul class="rows">${d.recurring.map((r) =>
    `<li class="row"><span><bdi>${esc(r.label)}</bdi> · ${esc(t(locale, `booksSpending.every.${r.every}` as MessageKey))} · ${esc(t(locale, 'booksSpending.recurring.next', { date: booksDay(locale, r.nextOn) }))}${r.category ? ` · <bdi>${esc(r.category)}</bdi>` : ''}</span><b>${money(locale, r.amount, r.currency)}</b>${may ? `
      <form method="post" action="/app/books/spending/recurring/${esc(r.id)}/archive" class="inline"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'booksSpending.recurring.stopAsk'))}">${esc(t(locale, 'booksSpending.recurring.stop'))}</button></form>` : ''}</li>`).join('')}</ul>`}
    ${may && c.purchasesJournal ? oneForm(t(locale, 'booksSpending.recurring.add'), false, `<form method="post" action="/app/books/spending/recurring" class="pform">
      ${input('label', t(locale, 'books.entry.label'), 'text', ' maxlength="120" required')}
      ${input('amount', t(locale, 'booksSpending.bill.gross', { currency: cur }), 'text', ' inputmode="decimal" required')}
      ${select('every', t(locale, 'booksSpending.recurring.every'), EVERY.map((e) => option(e, t(locale, `booksSpending.every.${e}` as MessageKey), e === 'month')).join(''))}
      ${input('firstOn', t(locale, 'booksSpending.recurring.firstOn'), 'date', ` value="${esc(d.today)}" required`)}
      ${supplierFields(locale, c)}${costFields(locale, c)}
      <button class="btn" type="submit">${esc(t(locale, 'autonomy.save'))}</button></form>`) : ''}</section>`;
  const categories = `<section class="block" id="categories"><h2>${esc(t(locale, 'booksSpending.categories.title'))}</h2><p class="muted">${esc(t(locale, 'booksSpending.categories.lede'))}</p>
    ${c.categories.length === 0 ? '' : `<ul class="rows">${c.categories.map((x: Category) => `<li class="row"><span><bdi>${esc(x.name)}</bdi> · <bdi>${esc(x.accountCode)}</bdi> · <bdi>${esc(x.accountName)}</bdi></span>${may ? `
      <form method="post" action="/app/books/spending/categories/${esc(x.id)}/archive" class="inline"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'booksSpending.categories.removeAsk'))}">${esc(t(locale, 'booksSpending.categories.remove'))}</button></form>` : ''}</li>`).join('')}</ul>`}
    ${may && c.expenseAccounts.length ? oneForm(t(locale, 'booksSpending.categories.open'), false, `<form method="post" action="/app/books/spending/categories" class="pform">${input('name', t(locale, 'booksSpending.categories.name'), 'text', ' maxlength="60" required')}
      ${select('account', t(locale, 'booksSpending.bill.account'), c.expenseAccounts.map((a) => option(a.id, `${a.code} · ${a.name}`)).join(''), ' required')}
      <button class="btn" type="submit">${esc(t(locale, 'verb.add'))}</button></form>`) : ''}</section>`;
  // Jury fix I8 (BOOKS-25) — the lists before the forms: what waits, what is unpaid, then a bill to record.
  return `<section class="books-spending-book">${month}${waiting}${unpaid}${bill}${recurring}${categories}</section>`;
}
