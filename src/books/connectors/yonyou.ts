import { createHmac } from 'node:crypto';
import { OAUTH_TIMEOUT_MS, type OAuthFetch } from '../../connectors/oauth.js';
import { refused, type BooksConnector, type ConnectRefusal, type Grant } from '../../core/books/connector.js';
import type { BooksData } from '../../core/books/interchange.js';
import type { Decimal } from '../../core/types/decimal.js';
import { excelNumber } from './excel.js';
import { exactBody, parseExact } from './exactJson.js';
import { booksToLedger, ledgerToBooks, markedKeys, type LedgerRaw, type LedgerVoucher } from './chinaLedger.js';
import { linesOut, type LedgerEntryOut, type LedgerSent, type LedgerWriteConflict } from './kingdee.js';

/**
 * Rule 202 — THE SHOP'S OWN YONYOU (用友 YonSuite / YonBIP), over its Open API, with the shop's own SELF-BUILT APP
 * (自建应用): the shop's administrator creates it in YonSuite's developer centre and gives Nomi its appKey and
 * appSecret. Nothing of Nomi's own is registered with Yonyou, and nothing is set in Nomi's environment for it: like
 * Odoo and Kingdee, a key the shop gives.
 *
 * WHERE THIS WAS READ (2026-12-16):
 *   · SIGNING IN, from Yonyou's own published demo for self-built apps (github.com/yonyoucloud-open/corp-demo):
 *     GET /open-auth/selfAppAuth/getAccessToken?appKey&timestamp&signature, the signature
 *     base64(HMAC-SHA256("appKey<key>timestamp<ms>", appSecret)) (the parameters sorted by name, each name and value
 *     run together); the answer `{ code: "00000", data: { access_token, expire: 7200 } }`. The same signing gives
 *     /open-auth/selfAppAuth/getTenantId. A tenant lives in one of Yonyou's data centres: its gateway and its token
 *     address are asked of /open-auth/dataCenter/getGatewayAddress?tenantId (answered `{ gatewayUrl, tokenUrl }`),
 *     and every business call goes to the gateway with `?access_token=`. A gateway Yonyou names outside its own
 *     domains is never called;
 *   · SAVING A VOUCHER: /yonbip/fi/ficloud/openapi/voucher/addVoucher (YonSuite's voucher API, as integrators name it).
 *   · READING (vouchers, accounts, customers, suppliers): the paths and fields below, from YonSuite's API centre as far
 *     as it can be read from outside a tenant. EVERY ONE of them is confirmed against the first real tenant connected
 *     (the owner's step, docs/guides/BOOKS-CHINA-LEDGERS.md), before any shop relies on it; they live in `YONYOU_API`
 *     so that confirming them changes one table. Built against a recorded fake of these answers
 *     (tests/books-connectors/yonyou-fake.ts).
 *
 * The book's currency is the books' own: the read takes every voucher in it, and writing sends it as the currency.
 * What Yonyou holds of the books: src/books/connectors/chinaLedger.ts. Writing back is as for Kingdee: SAVED there
 * for the shop's accountant to audit, never over a voucher already carrying that entry's mark.
 */
export const YONYOU_AUTH = 'https://api.diwork.com';
export const YONYOU_GATEWAY_LOOKUP = 'https://apigateway.yonyoucloud.com/open-auth/dataCenter/getGatewayAddress';
export const YONYOU_API = {
  addVoucher: '/yonbip/fi/ficloud/openapi/voucher/addVoucher',
  queryVouchers: '/yonbip/fi/ficloud/openapi/voucher/queryVouchers',
  accounts: '/yonbip/fi/fipub/basedoc/querybd/accsubject',
  customers: '/yonbip/digitalModel/merchant/list',
  suppliers: '/yonbip/digitalModel/vendor/list',
  /** A voucher audited (03) or posted to the ledger (04) reads as posted; any other status as a draft. */
  audited: ['03', '04'],
} as const;
/** Every entry read from Yonyou is in this journal of Nomi's. */
export const YONYOU_JOURNAL = 'YONYOU';
const PAGE = 500;

export type YonyouDeps = { readonly fetch: OAuthFetch; readonly now?: () => number };
export type YonyouKeys = { readonly appKey: string; readonly appSecret: string };
export type YonyouSource = YonyouKeys & { readonly gateway: string; readonly tokenUrl: string; readonly book: string };

/** Yonyou's signature for its auth calls (see the header): the parameters by name, HMAC-SHA256, base64. */
export function yonyouSignature(params: Readonly<Record<string, string>>, secret: string): string {
  const text = Object.keys(params).sort().map((k) => `${k}${params[k]}`).join('');
  return createHmac('sha256', secret).update(text, 'utf8').digest('base64');
}
/** One of Yonyou's own addresses: https, on its own domains — a gateway named anywhere else is never called. */
export const yonyouOwn = (u: string): boolean => {
  try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)(yonyoucloud\.com|diwork\.com|yonyou\.com)$/.test(x.hostname) && !x.username && !x.port; } catch { return false; }
};

type Answer = { readonly status: number; readonly text: string } | null;
async function send(deps: YonyouDeps, url: string, method: 'GET' | 'POST', body?: unknown): Promise<Answer> {
  try {
    const res = await deps.fetch(url, { method, headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
      ...(body ? { body: exactBody(body) } : {}), signal: AbortSignal.timeout(OAUTH_TIMEOUT_MS) });
    return { status: res.status, text: await res.text() };
  } catch { return null; }
}
/** Yonyou's envelope: `{ code, message, data }`, "00000" or "200" its success. Its message is never repeated. */
function dataOf(a: Answer): { readonly data: unknown } | ConnectRefusal {
  if (!a || a.status >= 500 || a.status === 429) return refused('unreachable');
  if (a.status === 401 || a.status === 403) return refused('wrong_credentials');
  if (a.status !== 200) return refused('unreadable');
  let v: Record<string, unknown>;
  try { v = parseExact(a.text) as Record<string, unknown>; } catch { return refused('unreadable'); }
  if (!v || typeof v !== 'object') return refused('unreadable');
  const code = typeof v['code'] === 'string' ? v['code'] : v['code'] && typeof v['code'] === 'object' ? String((v['code'] as { number: string }).number) : '';
  if (code === '00000' || code === '200') return { data: v['data'] };
  // a signature, key or token refused (Yonyou's own codes are in the 3xxxx/4xxxx/1xxxxx families: never repeated)
  if (/sign|签名|appkey|app ?secret|token|令牌|授权|auth/i.test(String(v['message'] ?? ''))) return refused('wrong_credentials');
  return refused('unreadable');
}
const signed = (keys: YonyouKeys, now: number) => {
  const p = { appKey: keys.appKey, timestamp: String(now) };
  return new URLSearchParams({ ...p, signature: yonyouSignature(p, keys.appSecret) }).toString();
};

/** The tenant's data centre: its gateway and token addresses, asked of Yonyou with the shop's own key. */
export async function yonyouDataCentre(deps: YonyouDeps, keys: YonyouKeys): Promise<{ readonly gateway: string; readonly tokenUrl: string } | ConnectRefusal> {
  const now = (deps.now ?? Date.now)();
  const tenant = dataOf(await send(deps, `${YONYOU_AUTH}/open-auth/selfAppAuth/getTenantId?${signed(keys, now)}`, 'GET'));
  if ('kind' in tenant) return tenant;
  if (typeof tenant.data !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(tenant.data)) return refused('unreadable');
  const dc = dataOf(await send(deps, `${YONYOU_GATEWAY_LOOKUP}?${new URLSearchParams({ tenantId: tenant.data }).toString()}`, 'GET'));
  if ('kind' in dc) return dc;
  const d = (dc.data ?? {}) as Record<string, unknown>;
  const gateway = String(d['gatewayUrl'] ?? '').replace(/\/+$/, ''); const tokenUrl = String(d['tokenUrl'] ?? '').replace(/\/+$/, '');
  return yonyouOwn(gateway) && yonyouOwn(tokenUrl) ? { gateway, tokenUrl } : refused('unreadable');
}
/** An access token (two hours), from the tenant's own token address. */
export async function yonyouToken(deps: YonyouDeps, s: YonyouSource): Promise<string | ConnectRefusal> {
  const r = dataOf(await send(deps, `${s.tokenUrl}/open-auth/selfAppAuth/getAccessToken?${signed(s, (deps.now ?? Date.now)())}`, 'GET'));
  if ('kind' in r) return r;
  const t = (r.data as Record<string, unknown> | null)?.['access_token'];
  return typeof t === 'string' && t !== '' ? t : refused('wrong_credentials');
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : v && typeof v === 'object' && 'number' in v ? String((v as { number: string }).number)
  : v && typeof v === 'object' ? str((v as Record<string, unknown>)['zh_CN'] ?? (v as Record<string, unknown>)['en_US'] ?? Object.values(v)[0]) : '');
const num = (v: unknown): Decimal | null => (v && typeof v === 'object' && 'number' in v ? excelNumber((v as { number: string }).number) : typeof v === 'string' ? excelNumber(v.trim()) : null);

/** Every page of one list. */
async function list(deps: YonyouDeps, s: YonyouSource, token: string, path: string, extra: Record<string, unknown>): Promise<Record<string, unknown>[] | ConnectRefusal> {
  const out: Record<string, unknown>[] = [];
  for (let page = 1; page <= 2000; page++) {
    const r = dataOf(await send(deps, `${s.gateway}${path}?access_token=${encodeURIComponent(token)}`, 'POST', { ...extra, pageIndex: page, pageSize: PAGE }));
    if ('kind' in r) return r;
    const rows = (r.data as Record<string, unknown> | null)?.['recordList'];
    if (!Array.isArray(rows)) return refused('unreadable');
    out.push(...(rows as Record<string, unknown>[]));
    if (rows.length < PAGE) return out;
  }
  return out;
}

/** Everything the books take from this accounting book, in the neutral form. */
export async function readYonyou(deps: YonyouDeps, s: YonyouSource, currency: string, token?: string): Promise<LedgerRaw | ConnectRefusal> {
  const t = token ?? await yonyouToken(deps, s);
  if (typeof t !== 'string') return t;
  const accounts = await list(deps, s, t, YONYOU_API.accounts, { accbookCode: s.book }); if (!Array.isArray(accounts)) return accounts;
  const customers = await list(deps, s, t, YONYOU_API.customers, {}); if (!Array.isArray(customers)) return customers;
  const suppliers = await list(deps, s, t, YONYOU_API.suppliers, {}); if (!Array.isArray(suppliers)) return suppliers;
  const raw = await list(deps, s, t, YONYOU_API.queryVouchers, { accbookCode: s.book }); if (!Array.isArray(raw)) return raw;
  const pair = (r: Record<string, unknown>) => ({ code: str(r['code']), name: str(r['name']) });
  const vouchers: LedgerVoucher[] = raw.map((v) => {
    const h = (v['header'] ?? {}) as Record<string, unknown>;
    const body = Array.isArray(v['body']) ? v['body'] as Record<string, unknown>[] : [];
    return { id: str(h['id']), number: str(h['displaybillcode'] ?? h['billcode']), date: str(h['maketime']).slice(0, 10),
      audited: (YONYOU_API.audited as readonly string[]).includes(str(h['voucherstatus'])),
      lines: body.map((l) => ({ explanation: str(l['description']), account: str((l['accsubject'] as Record<string, unknown> | undefined)?.['code']),
        debit: num(l['debitorg']), credit: num(l['creditorg']) })) };
  });
  return { currency, accounts: accounts.map(pair), customers: customers.map(pair), suppliers: suppliers.map(pair), vouchers };
}

export const yonyouSecret = (k: YonyouKeys): string => JSON.stringify({ appKey: k.appKey, appSecret: k.appSecret });
export function yonyouSourceOf(settings: Readonly<Record<string, string>>, secret: string): YonyouSource | null {
  let k: Record<string, unknown>;
  try { k = JSON.parse(secret) as Record<string, unknown>; } catch { return null; }
  const { gateway, tokenUrl, book } = settings;
  return typeof k['appKey'] === 'string' && typeof k['appSecret'] === 'string' && gateway && tokenUrl && book && yonyouOwn(gateway) && yonyouOwn(tokenUrl)
    ? { appKey: k['appKey'], appSecret: k['appSecret'], gateway, tokenUrl, book } : null;
}

export function yonyouConnector(deps: YonyouDeps, bookCurrency: string): BooksConnector<YonyouSource, LedgerRaw> {
  const toBooks = (raw: LedgerRaw) => ledgerToBooks(raw, { journal: YONYOU_JOURNAL, journalName: 'Yonyou', bookCurrency, system: 'Yonyou' });
  return {
    config: {
      system: 'yonyou', signIn: 'key',
      fields: [{ name: 'appKey', kind: 'secret', required: true }, { name: 'appSecret', kind: 'secret', required: true }, { name: 'book', kind: 'text', required: true }],
    },
    async connect(values) {
      const [appKey, appSecret, book] = [values['appKey'], values['appSecret'], values['book']];
      if (typeof appKey !== 'string' || typeof appSecret !== 'string' || typeof book !== 'string') return refused('wrong_credentials');
      if (!/^[A-Za-z0-9_.-]{1,40}$/.test(book.trim())) return refused('source_missing');
      const keys = { appKey: appKey.trim(), appSecret: appSecret.trim() };
      const dc = await yonyouDataCentre(deps, keys);
      if ('kind' in dc) return dc;
      const source: YonyouSource = { ...keys, ...dc, book: book.trim() };
      const token = await yonyouToken(deps, source);
      if (typeof token !== 'string') return token;
      // the book named must hold a chart: one with no account is not this tenant's book
      const accounts = await list(deps, source, token, YONYOU_API.accounts, { accbookCode: source.book });
      if (!Array.isArray(accounts)) return accounts;
      if (accounts.length === 0) return refused('source_missing');
      return { kind: 'connected', source, grant: { secret: yonyouSecret(keys), expiresAt: null } };
    },
    // An appSecret is not refreshed: a token is asked for each time it is used, and the secret lasts until reset there.
    async refresh(grant: Grant) { return grant; },
    async revoke() { return 'nothing_held' as const; /* the self-built app is the shop's to stop in YonSuite; Nomi forgets its key */ },
    toBooks,
    fromBooks: (d: BooksData) => booksToLedger(d, bookCurrency),
    async changedSince(source) {
      const raw = await readYonyou(deps, source, bookCurrency);
      if ('kind' in raw) return raw;
      const { data, problems, where } = toBooks(raw);
      return { kind: 'read', data, problems, where, cursor: null };
    },
  };
}

/** Nomi's posted entries saved in the shop's Yonyou as vouchers (记), left for its accountant to audit. */
export async function sendEntriesToYonyou(deps: YonyouDeps, s: YonyouSource, booksCurrency: string, entries: readonly LedgerEntryOut[]):
  Promise<{ readonly written: readonly LedgerSent[]; readonly conflicts: readonly LedgerWriteConflict[] } | ConnectRefusal> {
  const token = await yonyouToken(deps, s);
  if (typeof token !== 'string') return token;
  const there = await readYonyou(deps, s, booksCurrency, token);
  if ('kind' in there) return there;
  const accounts = new Set(there.accounts.map((a) => a.code));
  const already = markedKeys(there.vouchers);
  const written: LedgerSent[] = []; const conflicts: LedgerWriteConflict[] = [];
  for (const e of entries) {
    if (already.has(e.key)) { conflicts.push({ key: e.key, reason: 'already_there', detail: e.key }); continue; }
    const missing = e.lines.find((l) => !accounts.has(l.account));
    if (missing) { conflicts.push({ key: e.key, reason: 'no_account', detail: missing.account }); continue; }
    const n = (x: Decimal | null) => ({ number: x ?? '0' });
    const body = { accbookCode: s.book, voucherTypeCode: '1', makeTime: e.date, bodies: linesOut(e).map((l) => ({
      description: l.explanation, accsubjectCode: l.account, currencyCode: booksCurrency, rateType: '01', rate: n('1' as Decimal),
      debitOriginal: n(l.debit), creditOriginal: n(l.credit), debitOrg: n(l.debit), creditOrg: n(l.credit) })) };
    const r = dataOf(await send(deps, `${s.gateway}${YONYOU_API.addVoucher}?access_token=${encodeURIComponent(token)}`, 'POST', body));
    if ('kind' in r) {
      if (r.reason === 'unreachable' || r.reason === 'wrong_credentials') return r;
      conflicts.push({ key: e.key, reason: 'refused', detail: e.key }); continue;
    }
    const id = str((r.data as Record<string, unknown> | null)?.['id']);
    if (!id) { conflicts.push({ key: e.key, reason: 'refused', detail: e.key }); continue; }
    written.push({ key: e.key, voucherId: id });
  }
  return { written, conflicts };
}
