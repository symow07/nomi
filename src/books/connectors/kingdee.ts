import { createHmac } from 'node:crypto';
import { readStoreAddress } from '../../core/onboard/storeAddress.js';
import { refused, type BooksConnector, type ConnectRefusal, type Grant } from '../../core/books/connector.js';
import type { BooksData, CustomValues } from '../../core/books/interchange.js';
import type { Decimal } from '../../core/types/decimal.js';
import type { PublicPost } from '../../net/publicFetch.js';
import { excelNumber } from './excel.js';
import { exactBody, parseExact } from './exactJson.js';
import { booksToLedger, ledgerToBooks, markedKeys, voucherLines, type LedgerRaw, type LedgerVoucher } from './chinaLedger.js';

/**
 * Rule 202 — THE SHOP'S OWN KINGDEE (金蝶云·星空, Kingdee Cloud Galaxy), over its WebAPI, with the shop's own
 * "third-party system login" (第三方系统登录授权): the shop's administrator registers Nomi there and gives Nomi the
 * data centre id, the integration user, the app id and the app secret. Nothing of Nomi's own is registered with
 * Kingdee, and nothing is set in Nomi's environment for it: like Odoo, a key the shop gives.
 *
 * WHERE THIS WAS READ (2026-12-16): Kingdee's own SDKs, as published (the Ruby k3cloud-sdk 0.6.0, whose signing is
 * Kingdee's Java/Python SDK's line for line): every call is a POST of `{ "parameters": [...] }` to
 * `<server>/Kingdee.BOS.WebApi.ServicesStub.<Service>.<Method>.common.kdsvc`, the server the shop's own (a private
 * cloud's address ends in /K3Cloud) or, for Kingdee's public cloud, the gateway https://api.kingdee.com/galaxyapi. Each
 * call is signed in its headers, no session kept:
 *   · X-Kd-Appkey: the app id; X-Kd-Appdata: base64("<data centre>,<user>,<lcid>,<org>");
 *   · X-Kd-Signature: base64(hex(HMAC-SHA256(app id + that data, app secret)));
 *   · X-Api-ClientID: the app id's part before "_"; X-Api-Auth-Version 2.0; x-api-timestamp and x-api-nonce (seconds);
 *     x-api-signheaders "X-Api-TimeStamp,X-Api-Nonce"; X-Api-Signature: base64(hex(HMAC-SHA256("POST\n<path,
 *     URL-encoded>\n\nx-api-nonce:<n>\nx-api-timestamp:<t>\n", the gateway secret))) — the gateway secret is the app
 *     id's part after "_", base64-decoded, XORed with Kingdee's fixed protocol key, base64 again (empty when the app id
 *     has no such part, and then the signature is empty, as the SDK sends it).
 * The forms and fields (BD_AccountBook, BD_Account, BD_Customer, BD_Supplier, GL_VOUCHER with FEntity, FEXPLANATION,
 * FACCOUNTID, FDEBIT, FCREDIT, FAMOUNTFOR, FCURRENCYID, FVOUCHERGROUPID "PRE001" = 记, FEXCHANGERATETYPE
 * "HLTX01_SYS" = the fixed rate) are Kingdee's published voucher-save fields. Built against a recorded fake of those
 * answers (tests/books-connectors/kingdee-fake.ts); confirmed on the first real data centre connected (the owner's
 * step, docs/guides/BOOKS-CHINA-LEDGERS.md).
 *
 * WHAT CONNECTING CHECKS, before anything is saved: the address a public https one (a server on a private network is
 * never called); the accounting book named exists in that data centre (`source_missing` if not); a wrong data centre,
 * user, app id or secret is Kingdee's own refusal (`wrong_credentials` / `wrong_database`), never its words repeated.
 *
 * WRITING BACK: each posted entry of Nomi's is SAVED there as a voucher (记), in the book's currency, with Nomi's mark
 * — and left for the shop's accountant to submit and audit (审核): in China the person who makes a voucher does not
 * audit it. Never over anything: a voucher already carrying that entry's mark, or an account Kingdee does not have,
 * is a conflict, shown and waiting. What Kingdee holds of the books: src/books/connectors/chinaLedger.ts.
 */

export const KINGDEE_PUBLIC_GATEWAY = 'https://api.kingdee.com/galaxyapi';
/** Every entry read from Kingdee is in this journal of Nomi's. */
export const KINGDEE_JOURNAL = 'KINGDEE';
/** Kingdee's fixed protocol key for the gateway secret inside an app id (published in its SDKs). */
const XOR_KEY = '0054f397c6234378b09ca7d3e5debce7';
const LCID = '2052';                          // the data centre's Simplified Chinese: Kingdee's default
const VOUCHER_WORD = 'PRE001';                // 记 — Kingdee's preset voucher word
const FIXED_RATE = 'HLTX01_SYS';              // Kingdee's preset fixed exchange rate type
const PAGE = 2000;

export type KingdeeSource = {
  /** The server, without a trailing slash: the shop's own …/K3Cloud, or Kingdee's public gateway. */
  readonly base: string;
  readonly acctId: string; readonly user: string; readonly appId: string; readonly appSecret: string;
  /** The accounting book's number (账簿编码). */
  readonly book: string;
};

const hexB64 = (data: string, key: string | Buffer) => Buffer.from(createHmac('sha256', key).update(data, 'utf8').digest('hex'), 'utf8').toString('base64');
/** The gateway secret an app id carries after its "_", decoded as Kingdee's SDKs do. */
export function kingdeeGatewaySecret(appId: string): string {
  const part = appId.split('_')[1];
  if (!part) return '';
  const bytes = Buffer.from(part, 'base64');
  const key = Buffer.from(XOR_KEY, 'utf8');
  for (let i = 0; i < bytes.length; i++) bytes[i] = bytes[i]! ^ key[i % key.length]!;
  return bytes.toString('base64');
}

/** The headers one call is signed with (see the header), at second `now`. */
export function kingdeeHeaders(s: KingdeeSource, url: string, now: number): Record<string, string> {
  const ts = String(Math.floor(now / 1000));
  const path = url.slice(url.indexOf('/', 10));
  const gw = kingdeeGatewaySecret(s.appId);
  const context = `POST\n${encodeURIComponent(path)}\n\nx-api-nonce:${ts}\nx-api-timestamp:${ts}\n`;
  const data = `${s.acctId},${s.user},${LCID},`;
  return {
    'content-type': 'application/json', accept: 'application/json',
    'X-Api-ClientID': s.appId.split('_')[0] ?? '', 'X-Api-Auth-Version': '2.0',
    'x-api-timestamp': ts, 'x-api-nonce': ts, 'x-api-signheaders': 'X-Api-TimeStamp,X-Api-Nonce',
    'X-Api-Signature': gw === '' ? '' : hexB64(context, gw),
    'X-Kd-Appkey': s.appId, 'X-Kd-Appdata': Buffer.from(data, 'utf8').toString('base64'),
    'X-Kd-Signature': hexB64(`${s.appId}${data}`, s.appSecret),
  };
}

/** Kingdee's error object, wherever it sits in an answer: its MsgCode and message, read and never repeated. */
function errorOf(v: unknown): { readonly code: number | null; readonly message: string } | null {
  const first = Array.isArray(v) ? (Array.isArray(v[0]) ? v[0][0] : v[0]) : v;
  if (!first || typeof first !== 'object') return null;
  const o = first as Record<string, unknown>;
  const status = ((o['Result'] as Record<string, unknown> | undefined)?.['ResponseStatus'] ?? null) as Record<string, unknown> | null;
  if (status && status['IsSuccess'] === false) {
    const errors = Array.isArray(status['Errors']) ? status['Errors'] as Record<string, unknown>[] : [];
    const code = status['MsgCode'];
    return { code: code && typeof code === 'object' && 'number' in code ? Number((code as { number: string }).number) : null,
      message: errors.map((e) => String(e['Message'] ?? '')).join(' ') };
  }
  if ('Message' in o || 'InnerExWrapper' in o || 'InnerException' in o) return { code: null, message: String(o['Message'] ?? '') };
  return null;
}
/** A refusal by Kingdee's answer: its status, its MsgCode (1 the login lost, 2 no permission), or its own words. */
function refusalOfError(e: { readonly code: number | null; readonly message: string }): ConnectRefusal {
  if (e.code === 1 || e.code === 2) return refused('wrong_credentials');
  if (/数据中心|data ?cent(er|re)|acctid/i.test(e.message)) return refused('wrong_database');
  if (/签名|sign|授权|auth|app ?id|app ?sec|密钥|登录|login|会话|session|用户|user/i.test(e.message)) return refused('wrong_credentials');
  return refused('unreadable');
}

type Call = { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly refusal: ConnectRefusal };
async function call(post: PublicPost, s: KingdeeSource, service: string, parameters: unknown[], now: () => number): Promise<Call> {
  const url = `${s.base}/Kingdee.BOS.WebApi.ServicesStub.${service}.common.kdsvc`;
  const a = await post(url, kingdeeHeaders(s, url, now()), exactBody({ parameters }));
  if (!a || a.status >= 500 || a.status === 429) return { ok: false, refusal: refused('unreachable') };
  if (a.status === 401 || a.status === 403) return { ok: false, refusal: refused('wrong_credentials') };
  if (a.status !== 200) return { ok: false, refusal: refused('unreadable') };
  let v: unknown;
  try { v = parseExact(a.text.replace(/^response_error:/, '')); } catch { return { ok: false, refusal: refused('unreadable') }; }
  const e = errorOf(v);
  return e ? { ok: false, refusal: refusalOfError(e) } : { ok: true, value: v };
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : v && typeof v === 'object' && 'number' in v ? String((v as { number: string }).number) : '');
const num = (v: unknown): Decimal | null => (v && typeof v === 'object' && 'number' in v ? excelNumber((v as { number: string }).number) : typeof v === 'string' ? excelNumber(v.trim()) : null);
const quoted = (s: string) => `'${s.replace(/'/g, "''")}'`;

/** One form's rows, every page of them, each row an object by its field key. */
async function query(post: PublicPost, s: KingdeeSource, now: () => number, form: string, fields: readonly string[], filter: string, order = ''):
  Promise<Record<string, unknown>[] | ConnectRefusal> {
  const out: Record<string, unknown>[] = [];
  for (let start = 0; start < 1_000_000; start += PAGE) {
    const r = await call(post, s, 'DynamicFormService.ExecuteBillQuery',
      [{ FormId: form, FieldKeys: fields.join(','), FilterString: filter, OrderString: order, TopRowCount: 0, StartRow: start, Limit: PAGE }], now);
    if (!r.ok) return r.refusal;
    if (!Array.isArray(r.value) || !r.value.every(Array.isArray)) return refused('unreadable');
    const rows = r.value as unknown[][];
    out.push(...rows.map((row) => Object.fromEntries(fields.map((f, i) => [f, row[i]]))));
    if (rows.length < PAGE) return out;
  }
  return out;
}

const VOUCHER_FIELDS = ['FVOUCHERID', 'FVOUCHERGROUPID.FName', 'FVOUCHERGROUPNO', 'FDate', 'FDocumentStatus', 'FEXPLANATION', 'FACCOUNTID.FNumber', 'FDEBIT', 'FCREDIT'] as const;

/** The book's currency, or why not: the book named must be in this data centre. */
async function bookCurrency(post: PublicPost, s: KingdeeSource, now: () => number): Promise<string | ConnectRefusal> {
  const rows = await query(post, s, now, 'BD_AccountBook', ['FNumber', 'FCURRENCYID.FNumber'], `FNumber=${quoted(s.book)}`);
  if (!Array.isArray(rows)) return rows;
  const currency = str(rows[0]?.['FCURRENCYID.FNumber']).toUpperCase();
  if (rows.length === 0) return refused('source_missing');
  return /^[A-Z]{3}$/.test(currency) ? currency : refused('unreadable');
}

/** Everything the books take from this book, in the neutral form. */
export async function readKingdee(post: PublicPost, s: KingdeeSource, now: () => number = Date.now): Promise<LedgerRaw | ConnectRefusal> {
  const currency = await bookCurrency(post, s, now);
  if (typeof currency !== 'string') return currency;
  const live = "FForbidStatus='A'";
  const accounts = await query(post, s, now, 'BD_Account', ['FNumber', 'FName'], live, 'FNumber'); if (!Array.isArray(accounts)) return accounts;
  const customers = await query(post, s, now, 'BD_Customer', ['FNumber', 'FName'], live, 'FNumber'); if (!Array.isArray(customers)) return customers;
  const suppliers = await query(post, s, now, 'BD_Supplier', ['FNumber', 'FName'], live, 'FNumber'); if (!Array.isArray(suppliers)) return suppliers;
  const rows = await query(post, s, now, 'GL_VOUCHER', VOUCHER_FIELDS, `FAccountBookID.FNumber=${quoted(s.book)}`, 'FDate,FVOUCHERID');
  if (!Array.isArray(rows)) return rows;
  const byId = new Map<string, { head: Record<string, unknown>; lines: Record<string, unknown>[] }>();
  for (const r of rows) {
    const id = str(r['FVOUCHERID']);
    const v = byId.get(id) ?? { head: r, lines: [] };
    v.lines.push(r); byId.set(id, v);
  }
  const vouchers: LedgerVoucher[] = [...byId.entries()].map(([id, { head, lines }]) => ({
    id, number: `${str(head['FVOUCHERGROUPID.FName'])}-${str(head['FVOUCHERGROUPNO'])}`, date: str(head['FDate']).slice(0, 10),
    audited: str(head['FDocumentStatus']) === 'C',
    lines: lines.map((l) => ({ explanation: str(l['FEXPLANATION']), account: str(l['FACCOUNTID.FNumber']), debit: num(l['FDEBIT']), credit: num(l['FCREDIT']) })),
  }));
  // one account table per book is read; the same code in another table is the same account, kept once
  const firstOf = <T extends { code: string }>(xs: T[]) => xs.filter((x, i) => xs.findIndex((y) => y.code === x.code) === i);
  const pair = (r: Record<string, unknown>) => ({ code: str(r['FNumber']), name: str(r['FName']) });
  return { currency, accounts: firstOf(accounts.map(pair)), customers: customers.map(pair), suppliers: suppliers.map(pair), vouchers };
}

/** The sealed secret: the app id and the app secret together (the id carries the gateway's own secret). */
export const kingdeeSecret = (appId: string, appSecret: string): string => JSON.stringify({ appId, appSecret });
export function kingdeeSecretOf(secret: string): { readonly appId: string; readonly appSecret: string } | null {
  try {
    const v = JSON.parse(secret) as Record<string, unknown>;
    return typeof v['appId'] === 'string' && typeof v['appSecret'] === 'string' ? { appId: v['appId'], appSecret: v['appSecret'] } : null;
  } catch { return null; }
}
/** The source a saved connection names: its settings and its sealed secret. */
export function kingdeeSourceOf(settings: Readonly<Record<string, string>>, secret: string): KingdeeSource | null {
  const k = kingdeeSecretOf(secret);
  const { base, acctId, user, book } = settings;
  return k && base && acctId && user && book ? { base, acctId, user, book, ...k } : null;
}

/** The address given, read: empty is Kingdee's public cloud; anything else a public https server, its path kept. */
export function kingdeeBase(raw: string): string | null {
  const t = raw.trim();
  if (t === '') return KINGDEE_PUBLIC_GATEWAY;
  const a = readStoreAddress(t);
  if (!a.ok) return null;
  const path = new URL(/^https:\/\//i.test(t) ? t : `https://${t}`).pathname.replace(/\/+$/, '');
  return /^[A-Za-z0-9/_.-]*$/.test(path) ? `${a.origin}${path}` : null;
}

export function kingdeeConnector(post: PublicPost, bookCurrencyOfBooks: string, now: () => number = Date.now): BooksConnector<KingdeeSource, LedgerRaw> {
  const toBooks = (raw: LedgerRaw) => ledgerToBooks(raw, { journal: KINGDEE_JOURNAL, journalName: 'Kingdee', bookCurrency: bookCurrencyOfBooks, system: 'Kingdee' });
  return {
    config: {
      system: 'kingdee', signIn: 'key',
      fields: [{ name: 'url', kind: 'url', required: false }, { name: 'acctId', kind: 'text', required: true }, { name: 'user', kind: 'text', required: true },
        { name: 'appId', kind: 'secret', required: true }, { name: 'appSecret', kind: 'secret', required: true }, { name: 'book', kind: 'text', required: true }],
    },
    async connect(values) {
      const [url, acctId, user, appId, appSecret, book] = ['url', 'acctId', 'user', 'appId', 'appSecret', 'book'].map((k) => values[k]);
      if (typeof acctId !== 'string' || typeof user !== 'string' || typeof appId !== 'string' || typeof appSecret !== 'string' || typeof book !== 'string') return refused('wrong_credentials');
      const base = kingdeeBase(typeof url === 'string' ? url : '');
      if (!base) return refused('not_an_address');
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(acctId.trim())) return refused('wrong_database');
      if (!/^[A-Za-z0-9_.-]{1,40}$/.test(book.trim())) return refused('source_missing');
      const source: KingdeeSource = { base, acctId: acctId.trim(), user: user.trim(), appId: appId.trim(), appSecret: appSecret.trim(), book: book.trim() };
      const probe = await bookCurrency(post, source, now);
      if (typeof probe !== 'string') return probe;
      return { kind: 'connected', source, grant: { secret: kingdeeSecret(source.appId, source.appSecret), expiresAt: null } };
    },
    // An app secret is not refreshed: it lasts until the shop's administrator resets it in Kingdee.
    async refresh(grant: Grant) { return grant; },
    async revoke() { return 'nothing_held' as const; /* the authorisation is the shop's to disable in Kingdee; Nomi forgets it */ },
    toBooks,
    fromBooks: (d: BooksData) => booksToLedger(d, bookCurrencyOfBooks),
    async changedSince(source) {
      // Kingdee's vouchers are read whole: the read-in keeps only what changed, record by record (B5).
      const raw = await readKingdee(post, source, now);
      if ('kind' in raw) return raw;
      const { data, problems, where } = toBooks(raw);
      return { kind: 'read', data, problems, where, cursor: null };
    },
  };
}

/** One of Nomi's posted entries, as a voucher takes it: amounts in the books' own currency (as Xero's). */
export type LedgerEntryOut = {
  readonly key: string; readonly date: string; readonly label: string; readonly custom?: CustomValues;
  readonly lines: readonly { readonly account: string; readonly party: string | null; readonly taxCode: string | null; readonly label: string | null;
    readonly bookDebit: Decimal; readonly bookCredit: Decimal; readonly custom?: CustomValues }[];
};
export type LedgerSent = { readonly key: string; readonly voucherId: string };
export type LedgerWriteConflict = { readonly key: string; readonly reason: 'already_there' | 'no_account' | 'no_currency' | 'refused'; readonly detail: string };

/** The neutral voucher of one entry out: Nomi's mark, amounts as the book holds them. */
export const linesOut = (e: LedgerEntryOut) => voucherLines({ key: e.key, label: e.label, ...(e.custom ? { custom: e.custom } : {}),
  lines: e.lines.map((l) => ({ account: l.account, party: l.party, taxCode: l.taxCode, label: l.label, debit: l.bookDebit, credit: l.bookCredit,
    ...(l.custom ? { custom: l.custom } : {}) })) });

/**
 * Nomi's posted entries saved in the shop's Kingdee as vouchers (记), left for its accountant to audit. The book's
 * currency must be the books' own (else every entry is a conflict: nothing is converted twice).
 */
export async function sendEntriesToKingdee(post: PublicPost, s: KingdeeSource, booksCurrency: string, entries: readonly LedgerEntryOut[], now: () => number = Date.now):
  Promise<{ readonly written: readonly LedgerSent[]; readonly conflicts: readonly LedgerWriteConflict[] } | ConnectRefusal> {
  const there = await readKingdee(post, s, now);
  if ('kind' in there) return there;
  const accounts = new Set(there.accounts.map((a) => a.code));
  const already = markedKeys(there.vouchers);
  const written: LedgerSent[] = []; const conflicts: LedgerWriteConflict[] = [];
  for (const e of entries) {
    if (there.currency !== booksCurrency) { conflicts.push({ key: e.key, reason: 'no_currency', detail: there.currency }); continue; }
    if (already.has(e.key)) { conflicts.push({ key: e.key, reason: 'already_there', detail: e.key }); continue; }
    const missing = e.lines.find((l) => !accounts.has(l.account));
    if (missing) { conflicts.push({ key: e.key, reason: 'no_account', detail: missing.account }); continue; }
    const n = (x: Decimal) => ({ number: x });
    const model = { FAccountBookID: { FNumber: s.book }, FDate: e.date, FVOUCHERGROUPID: { FNumber: VOUCHER_WORD },
      FEntity: linesOut(e).map((l) => ({ FEXPLANATION: l.explanation, FACCOUNTID: { FNumber: l.account }, FCURRENCYID: { FNumber: there.currency },
        FEXCHANGERATETYPE: { FNumber: FIXED_RATE }, FEXCHANGERATE: n('1' as Decimal), FAMOUNTFOR: n((l.debit ?? l.credit ?? '0') as Decimal),
        FDEBIT: n((l.debit ?? '0') as Decimal), FCREDIT: n((l.credit ?? '0') as Decimal) })) };
    const r = await call(post, s, 'DynamicFormService.Save', ['GL_VOUCHER', { NeedUpDateFields: [], IsDeleteEntry: true, Model: model }], now);
    if (!r.ok) {
      if (r.refusal.reason === 'unreachable' || r.refusal.reason === 'wrong_credentials') return r.refusal;
      conflicts.push({ key: e.key, reason: 'refused', detail: e.key }); continue;
    }
    const result = (r.value as Record<string, unknown> | null)?.['Result'] as Record<string, unknown> | undefined;
    const id = str(result?.['Id']);
    if (!id) { conflicts.push({ key: e.key, reason: 'refused', detail: e.key }); continue; }
    written.push({ key: e.key, voucherId: id });
  }
  return { written, conflicts };
}
