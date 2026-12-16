import type { Decimal } from '../../src/core/types/decimal.js';
import type { BooksData } from '../../src/core/books/interchange.js';

const d = (s: string) => s as Decimal;

/**
 * Rule 202 — books kept in CNY on China's Enterprise chart (企业会计准则), for the Yonyou and Kingdee connectors: a sale
 * with VAT (增值税 13 %), a supplier's bill left as a draft, and a USD receipt (which a Chinese ledger is sent in the
 * book's own amounts, so the mapping does not hold it). A record of every kind, custom fields among them (D7).
 */
export const CHINA_BOOKS: BooksData = {
  accounts: [
    { code: '1002', name: '银行存款', kind: 'asset', parent: null },
    { code: '1122', name: '应收账款', kind: 'asset', parent: null },
    { code: '2202', name: '应付账款', kind: 'liability', parent: null },
    { code: '222101', name: '应交税费—应交增值税（销项税额）', kind: 'liability', parent: null },
    { code: '4001', name: '实收资本', kind: 'equity', parent: null },
    { code: '6001', name: '主营业务收入', kind: 'income', parent: null },
    { code: '6401', name: '主营业务成本', kind: 'expense', parent: null },
    { code: '6603', name: '财务费用', kind: 'expense', parent: null },
  ],
  journals: [{ code: 'JZ', name: '记账凭证', kind: 'general' }],
  parties: [
    { code: 'C001', name: '杭州丝绸有限公司', kind: 'customer', country: null, ice: null, taxNumber: null, custom: { segment: 'wholesale' } },
    { code: 'S001', name: '苏州棉纺厂', kind: 'supplier', country: null, ice: null, taxNumber: null },
    { code: 'C002', name: 'Hamburg Taschen GmbH', kind: 'customer', country: null, ice: null, taxNumber: null },
  ],
  taxCodes: [{ code: 'VAT13', label: '增值税 13%', rate: d('13'), kind: 'collected', account: '222101', validFrom: '2026-01-01', validTo: null }],
  fields: [
    { appliesTo: 'entry', key: 'project', label: 'Project', kind: 'text', choices: null, required: false },
    { appliesTo: 'line', key: 'weight_kg', label: 'Weight (kg)', kind: 'number', choices: null, required: false },
  ],
  entries: [
    { key: 'JZ-2026-1', journal: 'JZ', date: '2026-04-02', label: '销售丝巾 F-2026-0042', documentRef: 'F-2026-0042', documentDate: '2026-04-02', state: 'posted',
      custom: { project: '广交会' },
      lines: [
        { account: '1122', party: 'C001', taxCode: null, currency: 'CNY', debit: d('1130.5'), credit: null, label: null },
        { account: '6001', party: null, taxCode: 'VAT13', currency: 'CNY', debit: null, credit: d('1000.44'), label: '丝巾', custom: { weight_kg: '12.50' } },
        { account: '222101', party: null, taxCode: null, currency: 'CNY', debit: null, credit: d('130.06'), label: null },
      ] },
    { key: 'JZ-2026-2', journal: 'JZ', date: '2026-04-05', label: '采购棉布', documentRef: null, documentDate: null, state: 'draft',
      lines: [
        { account: '6401', party: null, taxCode: null, currency: 'CNY', debit: d('380'), credit: null, label: null },
        { account: '2202', party: 'S001', taxCode: null, currency: 'CNY', debit: null, credit: d('380'), label: null },
      ] },
    { key: 'JZ-2026-3', journal: 'JZ', date: '2026-04-09', label: 'Hamburg Taschen 汇款', documentRef: 'SWIFT-0409', documentDate: '2026-04-09', state: 'posted',
      lines: [
        { account: '1002', party: null, taxCode: null, currency: 'USD', debit: d('100'), credit: null, label: null },
        { account: '1122', party: 'C002', taxCode: null, currency: 'USD', debit: null, credit: d('100'), label: null },
      ] },
  ],
};

/**
 * What a Chinese ledger holds of these books (src/books/connectors/chinaLedger.ts): no parent account; customers and
 * suppliers with neither custom values nor numbers; no tax codes (a line's code travels in Nomi's mark); one journal
 * of Nomi's; only the entries in the book's currency, each its own document; no custom fields (the values travel).
 */
export function chinaHolds(journal: string, journalName: string) {
  return (dd: BooksData): BooksData => {
    const entries = dd.entries.filter((e) => e.lines.every((l) => l.currency === 'CNY'))
      .map((e) => ({ ...e, journal, documentRef: e.key, documentDate: null }));
    return {
      accounts: dd.accounts.map((a) => ({ ...a, parent: null })),
      journals: entries.length > 0 ? [{ code: journal, name: journalName, kind: 'general' }] : [],
      parties: [...dd.parties.filter((p) => p.kind === 'customer'), ...dd.parties.filter((p) => p.kind === 'supplier')]
        .map(({ custom: _c, ...p }) => ({ ...p, country: null, ice: null, taxNumber: null })),
      taxCodes: [],
      entries,
    };
  };
}
