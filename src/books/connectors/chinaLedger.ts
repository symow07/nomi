import type { Located } from '../../core/books/connector.js';
import {
  booksProblems, type BooksAccount, type BooksData, type BooksEntry, type BooksLine, type BooksParty, type BooksProblem, type CustomValues, type RecordKind,
} from '../../core/books/interchange.js';
import type { Decimal } from '../../core/types/decimal.js';
import { nomiMark, readNomiMark } from './mark.js';

/**
 * Rule 202 — THE BOOKS IN A CHINESE LEDGER (Yonyou, Kingdee): what the two have in common, said once.
 *
 * Both keep a shop's books as an ACCOUNTING BOOK (账簿) of the chart of accounts (会计科目), customers and suppliers
 * (客户, 供应商) and VOUCHERS (凭证), each voucher a list of lines with a summary (摘要), an account, a debit and a credit.
 * The connectors read their vendor's answers into this one neutral form (`LedgerRaw`), and this file maps it to the
 * books and back, so the two can never drift apart.
 *
 * WHAT A CHINESE LEDGER HOLDS OF THE BOOKS, in the open (tests/books-connectors/kingdee.test.ts and tests/books-connectors/yonyou.test.ts):
 *   · ACCOUNTS: a code and a name. The KIND is read from the code, as China's charts fix it (the Ministry of Finance's
 *     first-level codes): the Enterprise Accounting Standards chart (企业会计准则) — 1 assets, 2 liabilities, 3 the
 *     "common" class (an asset here), 4 equity, 5 costs (work in progress: an asset), 6 profit and loss, income at
 *     60–63 and expenses from 64 — or the Small Enterprise chart (小企业会计准则) — 1 assets, 2 liabilities, 3 equity,
 *     4 costs, 5 profit and loss, income at 50–53 and expenses from 54. A chart with any account in 6 is the
 *     Enterprise one: the Small Enterprise chart has none. An account whose kind the code does not give is a problem,
 *     never a guess. No parent: the code's own levels say it, and Nomi keeps its accounts flat for these systems;
 *   · CUSTOMERS AND SUPPLIERS: a code and a name. No country, tax number or custom values (they do not travel);
 *   · NO TAX CODES: a ledger's tax is an account (应交税费), not a rate a line names. A line's tax code travels in
 *     Nomi's mark;
 *   · VOUCHERS: one journal of Nomi's for each system (every voucher, whatever its word 记/收/付/转). In the books'
 *     currency only, as Xero: a foreign line is sent in Nomi's converted amounts. A line names no customer: the party,
 *     the tax code and the custom values travel in Nomi's mark, "[nomi:…]", at the end of the line's summary (src/books/
 *     connectors/mark.ts). The FIRST line's mark carries the entry too (its key `k`, its label `L`, its values `C`); a
 *     line with no label of its own shows the entry's (a summary is required on every line there) and says so (`n`);
 *   · A voucher AUDITED there (审核) reads as posted; any other state as a draft. Amounts never pass through a float.
 */

export type LedgerChart = 'enterprise' | 'small';
/** The chart these codes are of: the Enterprise chart has profit and loss in 6, the Small Enterprise chart has no 6. */
export const ledgerChartOf = (codes: readonly string[]): LedgerChart => (codes.some((c) => c.startsWith('6')) ? 'enterprise' : 'small');

/** An account's kind, as China's chart fixes it by its code — or null when the code does not say. */
export function chinaAccountKind(code: string, chart: LedgerChart): BooksAccount['kind'] | null {
  const first = code[0]; const two = Number(code.slice(0, 2));
  if (!/^\d{4}/.test(code)) return null;
  if (first === '1') return 'asset';
  if (first === '2') return 'liability';
  if (chart === 'enterprise') {
    if (first === '3' || first === '5') return 'asset';
    if (first === '4') return 'equity';
    if (first === '6') return two <= 63 ? 'income' : 'expense';
    return null;
  }
  if (first === '3') return 'equity';
  if (first === '4') return 'asset';
  if (first === '5') return two <= 53 ? 'income' : 'expense';
  return null;
}

/** One voucher line, as both systems have it: its summary, its account, and its amounts in the book's currency. */
export type LedgerLine = { readonly explanation: string; readonly account: string; readonly debit: Decimal | null; readonly credit: Decimal | null };
export type LedgerVoucher = {
  /** The system's own id for the voucher, and the number it shows (记-12). */
  readonly id: string; readonly number: string; readonly date: string;
  readonly audited: boolean; readonly lines: readonly LedgerLine[];
};
/** A system's books in the neutral form: the book's currency and the four lists. */
export type LedgerRaw = {
  readonly currency: string;
  readonly accounts: readonly { readonly code: string; readonly name: string }[];
  readonly customers: readonly { readonly code: string; readonly name: string }[];
  readonly suppliers: readonly { readonly code: string; readonly name: string }[];
  readonly vouchers: readonly LedgerVoucher[];
};

const CODE = /^[0-9A-Za-z][0-9A-Za-z.\-]{0,19}$/;
const textOf = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const valuesOf = (v: unknown): CustomValues | undefined =>
  (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length > 0 && Object.values(v).every((x) => typeof x === 'string')
    ? Object.fromEntries(Object.entries(v as Record<string, string>).sort(([a], [b]) => a.localeCompare(b))) : undefined);
const isZero = (d: Decimal | null) => d === null || /^-?0(\.0+)?$/.test(d);

/** A system's records as the books (B1's shape), every problem located at the system's own object and id. */
export function ledgerToBooks(raw: LedgerRaw, o: { readonly journal: string; readonly journalName: string; readonly bookCurrency: string; readonly system: string }):
  { data: BooksData; problems: BooksProblem[]; where: Located } {
  const problems: BooksProblem[] = [];
  const at = new Map<string, { sheet: string; row: number }>();
  const lineAt = new Map<string, number[]>();
  const note = (kind: RecordKind, key: string, object: string) => at.set(`${kind}:${key}`, { sheet: object, row: 0 });
  const bad = (object: string, column: string, reason: BooksProblem['reason']) => problems.push({ sheet: object, row: 0, column, reason });

  const chart = ledgerChartOf(raw.accounts.map((a) => a.code));
  const accounts: BooksAccount[] = [];
  for (const a of raw.accounts) {
    if (!CODE.test(a.code)) { bad(`${o.system} account ${a.name}`, 'code', 'bad_code'); continue; }
    const kind = chinaAccountKind(a.code, chart);
    if (!kind) { bad(`${o.system} account ${a.code}`, 'code', 'unknown_kind'); continue; }
    accounts.push({ code: a.code, name: a.name || a.code, kind, parent: null });
    note('account', a.code, `${o.system} account`);
  }
  const parties: BooksParty[] = [];
  const seen = new Set<string>();
  for (const [list, kind] of [[raw.customers, 'customer'], [raw.suppliers, 'supplier']] as const) {
    for (const p of list) {
      if (!CODE.test(p.code)) { bad(`${o.system} ${kind} ${p.name}`, 'code', 'bad_code'); continue; }
      if (seen.has(p.code)) { bad(`${o.system} ${kind} ${p.code}`, 'code', 'duplicate'); continue; }
      seen.add(p.code);
      parties.push({ code: p.code, name: p.name || p.code, kind, country: null, ice: null, taxNumber: null });
      note('party', p.code, `${o.system} ${kind}`);
    }
  }
  const entries: BooksEntry[] = [];
  for (const v of raw.vouchers) {
    const first = readNomiMark(v.lines[0]?.explanation ?? null);
    const key = textOf(first.mark['k']) ?? `${o.journal}-${v.number || v.id}`;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) { bad(`${o.system} voucher ${v.number}`, 'date', 'not_a_date'); continue; }
    const entryLabel = textOf(first.mark['L']) ?? first.rest ?? key;
    const lines: BooksLine[] = v.lines.flatMap((l): BooksLine[] => {
      if (isZero(l.debit) && isZero(l.credit)) return [];
      const m = readNomiMark(l.explanation);
      const custom = valuesOf(m.mark['c']);
      return [{
        account: l.account, party: textOf(m.mark['p']) ?? null, taxCode: textOf(m.mark['t']) ?? null, currency: raw.currency,
        debit: isZero(l.debit) ? null : l.debit, credit: isZero(l.credit) ? null : l.credit,
        label: m.mark['n'] === '1' ? null : m.rest, ...(custom ? { custom } : {}),
      }];
    });
    const custom = valuesOf(first.mark['C']);
    entries.push({ key, journal: o.journal, date: v.date, label: entryLabel, documentRef: key, documentDate: null,
      state: v.audited ? 'posted' : 'draft', lines, ...(custom ? { custom } : {}) });
    note('entry', key, `${o.system} voucher ${v.number || v.id}`);
    lineAt.set(key, lines.map((_, i) => i + 1));
  }
  const data: BooksData = { accounts, journals: entries.length > 0 ? [{ code: o.journal, name: o.journalName, kind: 'general' }] : [], parties, taxCodes: [], entries };
  const where: Located = (kind, key, line) => {
    const w = at.get(`${kind}:${key}`) ?? { sheet: '', row: 0 };
    return kind === 'entry' && line !== undefined ? { sheet: `${w.sheet} line`, row: lineAt.get(key)?.[line] ?? 0 } : w;
  };
  const none = new Set<string>();
  problems.push(...booksProblems(data, { accounts: none, journals: none, parties: none, taxCodes: none, bookCurrency: o.bookCurrency }, where)
    .filter((p) => !['unknown_account', 'unknown_party', 'unknown_tax_code', 'unknown_field'].includes(p.reason)));
  return { data, problems, where };
}

/** One of Nomi's posted entries as a voucher's lines: summaries with Nomi's mark, amounts in the book's currency. */
export function voucherLines(e: { readonly key: string; readonly label: string; readonly custom?: CustomValues;
  readonly lines: readonly { readonly account: string; readonly party: string | null; readonly taxCode: string | null; readonly label: string | null;
    readonly debit: Decimal | null; readonly credit: Decimal | null; readonly custom?: CustomValues }[] }): LedgerLine[] {
  return e.lines.map((l, i) => {
    const mark = nomiMark({
      ...(i === 0 ? { k: e.key, L: e.label, C: e.custom } : {}),
      p: l.party ?? undefined, t: l.taxCode ?? undefined, c: l.custom, n: l.label === null ? '1' : undefined,
    });
    return { explanation: [l.label ?? e.label, mark].filter(Boolean).join(' '), account: l.account,
      debit: isZero(l.debit) ? null : l.debit, credit: isZero(l.credit) ? null : l.credit };
  });
}

/** The books as a Chinese ledger's records: what such a ledger can hold of them (see the header), the mapping's way back. */
export function booksToLedger(d: BooksData, currency: string): LedgerRaw {
  return {
    currency,
    accounts: d.accounts.filter((a) => a.kind !== 'off_balance').map((a) => ({ code: a.code, name: a.name })),
    customers: d.parties.filter((p) => p.kind === 'customer').map((p) => ({ code: p.code, name: p.name })),
    suppliers: d.parties.filter((p) => p.kind === 'supplier').map((p) => ({ code: p.code, name: p.name })),
    vouchers: d.entries.filter((e) => e.lines.every((l) => l.currency === currency)).map((e, i) => ({
      id: String(i + 1), number: String(i + 1), date: e.date, audited: e.state === 'posted', lines: voucherLines(e),
    })),
  };
}

/** The entry keys Nomi's mark names in a system's vouchers: what is already there, never sent again. */
export const markedKeys = (vouchers: readonly LedgerVoucher[]): ReadonlySet<string> =>
  new Set(vouchers.map((v) => textOf(readNomiMark(v.lines[0]?.explanation ?? null).mark['k'])).filter((k): k is string => k !== undefined));
