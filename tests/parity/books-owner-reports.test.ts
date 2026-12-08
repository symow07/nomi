import { describe, it, expect } from 'vitest';
import { ageBucket, isSpan, SPANS, pickOf, pickQuery, vatBoxes, type Tax } from '../../src/db/booksOwnerReports.js';
import { renderOwnerReport, ownerReportSheet } from '../../src/api/web/booksOwnerReports.js';
import { decimal } from '../../src/core/types/decimal.js';

describe('Block 2 PR 5 · reports in the owner\'s words', () => {
  it('an unpaid invoice is aged from the day after its due date; no due date is not due', () => {
    expect(ageBucket(null)).toBe('not_due'); expect(ageBucket(0)).toBe('not_due'); expect(ageBucket(-5)).toBe('not_due');
    expect(ageBucket(1)).toBe('d1_30'); expect(ageBucket(30)).toBe('d1_30'); expect(ageBucket(31)).toBe('d31_60'); expect(ageBucket(60)).toBe('d31_60');
    expect(ageBucket(61)).toBe('d61_90'); expect(ageBucket(90)).toBe('d61_90'); expect(ageBucket(91)).toBe('over_90'); expect(ageBucket(400)).toBe('over_90');
  });
  it('the period switch knows six spans (this and last month, quarter, year) and refuses anything else', () => {
    expect(SPANS).toEqual(['month', 'last_month', 'quarter', 'last_quarter', 'year', 'last_year']);
    for (const s of SPANS) expect(isSpan(s)).toBe(true);
    for (const s of ['week', '', null, 2026, 'MONTH']) expect(isSpan(s)).toBe(false);
  });
  it('the page names the report plainly, shows the figures and a download; a loss is called a loss; a refund is owed to you', () => {
    const period = { from: '2026-11-01', to: '2026-11-06' };
    const made = renderOwnerReport('en', { kind: 'made', data: { period, income: decimal('300'), spending: decimal('380'), result: decimal('-80'), rows: [{ code: '7111', name: 'Sales', kind: 'income', amount: decimal('300') }] } }, { span: 'month' }, 'USD');
    expect(made).toContain('<h1 class="page">Profit and loss</h1>'); expect(made).toContain('Loss'); /* jury fix I10: one name for profit */ expect(made).toContain('$300.00'); expect(made).toContain('href="/app/books/reports/made.xlsx?period=month"');
    expect(made).toContain('aria-current="page">This month'); expect(made).toContain('?period=quarter'); expect(made).not.toMatch(/P&amp;L|P&L|debit|credit/i);
    const tax = renderOwnerReport('en', { kind: 'tax', data: { period, collected: decimal('10'), deductible: decimal('40'), owed: decimal('-30'), rows: [], basis: 'invoice', country: 'MA', ledger: null } }, { span: 'quarter' }, 'MAD');
    expect(tax).toContain('Owed to you'); expect(tax).not.toContain('>You owe<'); expect(tax).toContain('Nothing in this period.');
    const unpaid = renderOwnerReport('en', { kind: 'unpaid', data: { today: '2026-11-06', total: decimal('0'), rows: [], byBucket: { not_due: decimal('0'), d1_30: decimal('0'), d31_60: decimal('0'), d61_90: decimal('0'), over_90: decimal('0') } } }, { span: 'month' }, 'USD');
    expect(unpaid).toContain('Every invoice is paid.'); expect(unpaid).not.toContain('days late');
  });
  it('the spreadsheet carries the figures as numbers and the rows under a header line', () => {
    const sheet = ownerReportSheet('en', { kind: 'customers', data: { period: { from: '2026-11-01', to: '2026-11-06' }, total: decimal('450'), others: { customers: 2, billed: decimal('50') }, rows: [{ partyId: 'p', name: 'Rif Coton', invoices: 2, billed: decimal('400'), currency: 'USD' }] } }, 'USD');
    expect(sheet.name).toBe('Top customers');
    expect(sheet.rows).toContainEqual(['Total', { number: '450' }]);
    expect(sheet.rows).toContainEqual(['Rif Coton', { number: '2' }, { number: '400' }]);
    expect(sheet.rows.at(-1)).toEqual(['2 other customers: 50']);
  });

  describe('jury fix I1 · tax that is right in each country', () => {
    const period = { from: '2026-04-01', to: '2026-06-30' };
    const row = (code: string, kind: string, base: string, tax: string) => ({ code, label: code, kind, rate: decimal('20'), base: decimal(base), tax: decimal(tax) });
    const uk: Tax = { period, collected: decimal('200'), deductible: decimal('50'), owed: decimal('150'), basis: 'invoice', country: 'GB', ledger: decimal('150'),
      rows: [row('VAT20', 'collected', '1000', '200'), row('VAT0', 'collected', '300', '0'), row('EXEMPT', 'exempt', '100', '0'), row('VAT20_D', 'deductible', '250', '50')] };
    it('the address carries a span or two real days in order; anything else is this month', () => {
      expect(pickOf({ from: '2026-05-01', to: '2026-07-31' })).toEqual({ from: '2026-05-01', to: '2026-07-31' });
      expect(pickOf({ period: 'last_quarter' })).toEqual({ span: 'last_quarter' });
      for (const q of [{ from: '2026-07-31', to: '2026-05-01' }, { from: '2026-02-30', to: '2026-03-01' }, { from: '2010-01-01', to: '2026-01-01' }, { period: 'week' }, {}])
        expect(pickOf(q)).toEqual({ span: 'month' });
      expect(pickQuery({ from: '2026-05-01', to: '2026-07-31' })).toBe('from=2026-05-01&to=2026-07-31');
    });
    it('a UK VAT return\'s boxes, from the same rows: 1 sales VAT, 4 purchase VAT, 5 the difference, 6 sales before VAT (zero-rated and exempt too), 7 purchases', () => {
      const b = vatBoxes(uk);
      expect([b.box1, b.box4, b.box5, b.box6, b.box7].map(String)).toEqual(['200', '50', '150', '1400', '250']);
      const html = renderOwnerReport('en', { kind: 'tax', data: uk }, { from: period.from, to: period.to }, 'GBP');
      expect(html).toContain('For your VAT return'); expect(html).toContain('Box 6 · Sales before VAT'); expect(html).toContain('Nomi does not file the return.');
      expect(html).toContain('In your tax accounts on'); expect(html).toContain('href="/app/books/reports/tax.xlsx?from=2026-04-01&amp;to=2026-06-30"');
      expect(html).toContain('name="from" value="2026-04-01"'); expect(html).not.toContain('aria-current="page"');
    });
    it('Morocco says it counts on payment and links to the choice; the United States calls its figure an estimate; nobody else gets VAT boxes', () => {
      const ma = renderOwnerReport('fr', { kind: 'tax', data: { ...uk, country: 'MA', basis: 'cash', rows: [] } }, { span: 'last_month' }, 'MAD');
      expect(ma).toContain('Comptée quand l’argent bouge'); expect(ma).toContain('href="/app/settings/books/country#basis"'); expect(ma).not.toContain('Case 6');
      expect(ma).toContain('aria-current="page">Le mois dernier');
      const us = renderOwnerReport('en', { kind: 'tax', data: { ...uk, country: 'US', rows: [] } }, { span: 'month' }, 'USD');
      expect(us).toContain('An estimate from the rates you entered.'); expect(us).not.toContain('For your VAT return');
    });
  });
});
