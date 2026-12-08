import { describe, it, expect } from 'vitest';
import { renderBooksOverview } from '../../src/api/web/booksOverview.js';
import type { BooksOverview } from '../../src/db/booksOverview.js';
import { decimal } from '../../src/core/types/decimal.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * F17 (UI correction, Block 5) — the Books home: what needs you, then the three actions, then one setup step, then the
 * money in three groups (cash, owed, profit), each figure with its period and the report it is read from; a figure the
 * records cannot give is its link, never a zero; each figure's basis is kept word for word under one disclosure.
 * The text pass (the owner, 2026-11-26): the day is said ONCE, under the title; "Needs you" shows only when something
 * waits; a figure says a period only when it has its own; the cash group's three figures share one link to their
 * source; and before the books have a year, a figure with nothing behind it is "Not on record", never $0.00.
 */
const owner = { id: 'o', name: 'Mei', isOwner: true };
const accountant = { id: 'a', name: 'Amal', isOwner: false, kind: 'accountant' as const };
const base: BooksOverview = {
  today: '2026-11-19', bookCurrency: 'USD', month: { from: '2026-11-01', to: '2026-11-19' }, fiscalYear: null,
  needsYou: { overdueInvoices: 1, unmatchedLines: 4, papers: { unread: 2, problem: 0, ready: 0, draft: 0, posted: 0, setAside: 0, pending: 2 } },
  customerOwed: { byCurrency: [{ currency: 'USD', owed: decimal('1876943.70'), refundDue: decimal('0'), count: 3, overdue: 1 }] },
  profit: { amount: decimal('1875713.20'), from: '2026-01-01', to: '2026-11-19', basis: 'fiscal' },
  cashToday: { state: 'available', balance: decimal('24110'), defaulted: true, byAccount: [] },
  cash: { state: 'available', defaulted: true, received: decimal('310'), paidOut: decimal('1200'), selectedIds: [], transferIds: [], reviewEntryIds: [], reviewCount: 0, excludedTransferCount: 0 },
  supplierOwed: { state: 'available', owed: decimal('340.50'), advances: decimal('0'), knownOwed: decimal('340.50'), knownAdvances: decimal('0'), unassignedOwed: decimal('0'), unassignedAdvances: decimal('0'), selectedIds: [] },
};
const unset: BooksOverview = {
  ...base,
  cashToday: { state: 'needs_setup', balance: null, defaulted: false, byAccount: [] },
  cash: { ...base.cash, state: 'needs_review', received: null, paidOut: null },
  supplierOwed: { ...base.supplierOwed, state: 'unavailable', owed: null },
};
const page = (o: BooksOverview, who: typeof owner | typeof accountant = owner, setup = { year: true, accounts: true }) =>
  renderBooksOverview('en', who, o, { today: o.today }, [], [], setup);
// Each figure, from its opening to the next figure (or the end of its group).
const figures = (html: string) => html.split('<div class="ba-fig">').slice(1).map((f) => f.split('</dl>')[0]!);

describe('F17 · the Books home', () => {
  it('needs you, then the three actions, then the money', () => {
    const html = page(base);
    const at = (s: string) => { const i = html.indexOf(s); expect(i, s).toBeGreaterThan(-1); return i; };
    expect(at('class="ba-waiting"')).toBeLessThan(at('class="ba-actions"'));
    expect(at('class="ba-actions"')).toBeLessThan(at('class="ba-sum"'));
    expect(at('href="/app/books/invoices?state=overdue"')).toBeLessThan(at('href="/app/books/invoices/new"'));
  });
  it('the day is said once; a figure says its own period only; every group links to its source', () => {
    const html = page(base);
    const f = figures(html);
    expect(f).toHaveLength(6);
    expect(html.match(/As of /g)).toHaveLength(1);
    expect(html).toContain('<p class="muted ba-asof">As of Thu, Nov 19, 2026</p>');
    expect(f[0]).not.toContain('ba-period');
    expect(f[1]).toContain('<p class="ba-period">This month</p>'); expect(f[2]).toContain('<p class="ba-period">This month</p>');
    expect(f[3]).not.toContain('ba-period'); expect(f[4]).not.toContain('ba-period');
    expect(f[5]).toContain('Jan 1 to Nov 19, 2026');
    // The source: once for the cash group's three figures, and under each of the others.
    const cash = html.slice(html.indexOf('id="ba-cash"'), html.indexOf('id="ba-owed"'));
    expect(cash.match(/class="ba-source"/g)).toHaveLength(1);
    expect(cash).toMatch(/<\/dl><p class="ba-source"><a class="deeper" href="\/app\/books\/reports\/cash"/);
    expect(f[3]).toMatch(/<p class="ba-source"><a class="deeper" href="\/app\/books\/invoices\?state=unpaid"/);
    expect(f[4]).toMatch(/<p class="ba-source"><a class="deeper" href="\/app\/books\/reports\/suppliers"/);
    expect(f[5]).toMatch(/<p class="ba-source"><a class="deeper" href="\/app\/books\/reports\/made\?period=year"/); // jury fix I10: the profit figure opens the profit and loss
  });
  it('"Needs you" shows only when something waits', () => {
    expect(page(base)).toContain('id="ba-waiting"');
    const calm = page({ ...base, needsYou: { overdueInvoices: 0, unmatchedLines: 0, papers: { ...base.needsYou.papers, pending: 0 } } });
    expect(calm).not.toContain('id="ba-waiting"');
    expect(calm).not.toContain('Nothing waiting');
    expect(calm).toContain('class="ba-actions"');
  });
  // Jury fix I6 (BOOKS-30, DESIGN-24): before the books have a year and their accounts, the home is the setup alone —
  // no figure (none can be true yet), no action, never a zero; the area says what it is in one sentence.
  it('before the books are set up, the home is the setup steps alone: no figure, no action, never a zero', () => {
    const zero = decimal('0');
    const empty: BooksOverview = { ...base, customerOwed: { byCurrency: [] }, profit: { ...base.profit, amount: zero },
      cashToday: { ...base.cashToday, balance: zero }, cash: { ...base.cash, received: zero, paidOut: zero }, supplierOwed: { ...base.supplierOwed, owed: zero } };
    const before = page(empty, owner, { year: false, accounts: true });
    expect(before).not.toMatch(/\$0\.00/);
    expect(before).not.toContain('class="ba-fig"');
    expect(before).not.toContain('class="ba-actions"');
    expect(before).toContain('class="ba-setup"');
    expect(before).toContain('Books keeps your invoices, receipts, bank lines and tax in one place, next to your sales.');
    expect(page(base, accountant, { year: false, accounts: true })).toContain('The owner is setting up the books.');
    // With a year, zero is a real figure and is shown as one.
    expect(page(empty)).toContain('$0.00');
  });
  // Jury fix I6 (BOOKS-15): the confirmed orders not in the books yet are the first thing waiting.
  it('confirmed orders not in the books come first under "Needs you", with their total', () => {
    const html = renderBooksOverview('en', owner, base, { today: base.today }, [], [], { year: true, accounts: true }, null, { n: 3, total: decimal('29950'), currency: 'USD' });
    const waiting = html.slice(html.indexOf('class="ba-waiting"'));
    expect(waiting.indexOf('href="/app/books/orders"')).toBeGreaterThan(-1);
    expect(waiting.indexOf('href="/app/books/orders"')).toBeLessThan(waiting.indexOf('state=overdue'));
    expect(waiting).toContain('3 confirmed orders are not in the books yet');
    expect(waiting).toContain('$29,950.00');
    expect(renderBooksOverview('en', accountant, base, { today: base.today }, [], [], { year: true, accounts: true }, null, { n: 3, total: null, currency: null })).not.toContain('href="/app/books/orders"');
  });
  it('one main action (New invoice); no "settings moved" line', () => {
    const html = page(base);
    expect(html).toContain('<a class="btn send" data-books-action href="/app/books/invoices/new">');
    expect(html.match(/class="btn send"/g)).toHaveLength(1);
    expect(html).not.toContain('Connections and setup now live in Books settings.');
  });
  it('cash and profit are apart, and profit says it is not cash', () => {
    const html = page(base);
    const cash = html.slice(html.indexOf('id="ba-cash"'), html.indexOf('id="ba-owed"'));
    const profit = html.slice(html.indexOf('id="ba-profit"'), html.indexOf('class="ba-how"'));
    expect(cash).not.toContain('Profit');
    expect(profit).toContain('This is not cash received.');
  });
  it('an unavailable figure is its link, never a zero', () => {
    const html = page(unset);
    const f = figures(html);
    expect(f[0]).toContain('href="#figure-accounts">Choose accounts</a>');
    expect(f[1]).toContain('Check the supporting entries'); expect(f[2]).toContain('Check the supporting entries');
    expect(f[4]).toContain('Not available from these records');
    for (const i of [0, 1, 2, 4]) expect(f[i]).not.toMatch(/\$0\.00|\b0\.00\b/);
  });
  it('the basis of every figure is kept, word for word, under one disclosure', () => {
    const html = page({ ...base, profit: { ...base.profit, basis: 'calendar' } });
    const how = html.slice(html.indexOf('<details class="ba-how">'), html.indexOf('</details>', html.indexOf('<details class="ba-how">')));
    for (const s of ['What your bank and cash accounts hold from the entries saved up to Thu, Nov 19, 2026: every posted line on them, opening balances included.',
      'Your bank and cash accounts, as the chart marks them; choose others below for this view.',
      'Saved entries in the selected bank and cash accounts, from Sun, Nov 1, 2026 to Thu, Nov 19, 2026. Transfers between these accounts are excluded.',
      'Issued invoices, with payments and credit notes recorded by Thu, Nov 19, 2026.',
      'Saved balances in the selected supplier accounts, through Thu, Nov 19, 2026.',
      'Income less expenses saved from Thu, Jan 1, 2026 to Thu, Nov 19, 2026. Unpaid sales can be included; this is not cash received.',
      'No fiscal year covers today. This uses the calendar year.']) expect(how).toContain(s);
    expect(html.match(/class="ba-how"/g)).toHaveLength(1);
  });
  it('one setup notice: the first step still missing, for the owner only', () => {
    const both = page(base, owner, { year: false, accounts: false });
    expect(both.match(/class="ba-setup"/g)).toHaveLength(1);
    expect(both).toContain('href="/app/settings/books/starting-balances"');
    expect(both).not.toContain('href="/app/settings/books/accounts"');
    expect(page(base, owner, { year: true, accounts: false })).toContain('<p class="ba-setup"><strong>Setting up</strong> <a href="/app/settings/books/accounts">');
    expect(page(base, owner)).not.toContain('class="ba-setup"');
    expect(page(base, accountant, { year: false, accounts: false })).not.toContain('class="ba-setup"');
    expect(page(base, accountant)).not.toContain('class="ba-actions"');
  });
  it('the new words are in all five languages', () => {
    for (const k of ['booksHome.actions', 'booksHome.cash', 'booksHome.owed', 'booksHome.profit', 'booksHome.notCash', 'booksHome.span', 'booksHome.how', 'booksHome.srcUnpaid'] as const)
      for (const l of LOCALES) { expect(messages[l][k], `${l} ${k}`).toBeTruthy(); if (l !== 'en') expect(messages[l][k], `${l} ${k}`).not.toBe(messages.en[k]); }
  });
});
