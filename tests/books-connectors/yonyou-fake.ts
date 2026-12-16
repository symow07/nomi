import { createHmac } from 'node:crypto';
import type { OAuthFetch } from '../../src/connectors/oauth.js';
import { booksToLedger, type LedgerRaw } from '../../src/books/connectors/chinaLedger.js';
import { YONYOU_API, YONYOU_AUTH, YONYOU_GATEWAY_LOOKUP } from '../../src/books/connectors/yonyou.js';
import type { BooksData } from '../../src/core/books/interchange.js';

/**
 * Rule 202 — a recorded fake of YonSuite's Open API for a self-built app: getTenantId and getAccessToken signed as
 * Yonyou's own demo signs them (the signature checked against the appSecret), the data-centre lookup naming the
 * tenant's gateway and token address, and the business calls on that gateway with `?access_token=`, each answered in
 * Yonyou's envelope `{ code: "200", message, data: { recordList } }`. Amounts are JSON numbers.
 */
export const YONYOU_KEYS = { appKey: 'f0b5f5b6-21fb-4156-8b73-3ec3ac389ab7', appSecret: 'yy-secret-of-the-shop', book: 'SILK01' };
const GATEWAY = 'https://c2.yonyoucloud.com/iuap-api-gateway';
const TOKEN_URL = 'https://c2.yonyoucloud.com/iuap-api-auth';
const N = '~#n#~';
const json = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && 'number' in x && Object.keys(x).length === 1 ? `${N}${(x as { number: string }).number}` : x))
  .replace(new RegExp(`"${N}(-?[0-9.]+)"`, 'g'), '$1');
const answer = (body: unknown, status = 200) => ({ status, text: async () => json(body) });

export type YonyouFake = {
  readonly fetch: OAuthFetch;
  publish(data: BooksData): void;
  readonly added: Record<string, unknown>[];
  readonly calls: string[];
  /** The data-centre lookup names a gateway outside Yonyou's domains. */
  foreignGateway(): void;
};

export function yonyouFake(): YonyouFake {
  let raw: LedgerRaw = booksToLedger({ accounts: [], journals: [], parties: [], taxCodes: [], entries: [] }, 'CNY');
  const added: Record<string, unknown>[] = []; const calls: string[] = [];
  let gateway = GATEWAY; let nextId = 1;
  const signedOk = (q: URLSearchParams) => {
    const p = { appKey: q.get('appKey') ?? '', timestamp: q.get('timestamp') ?? '' };
    const want = createHmac('sha256', YONYOU_KEYS.appSecret).update(`appKey${p.appKey}timestamp${p.timestamp}`).digest('base64');
    return p.appKey === YONYOU_KEYS.appKey && q.get('signature') === want;
  };
  const refusedSign = answer({ code: '310036', message: 'signature check failed (appKey or appSecret wrong)' });
  const fetch: OAuthFetch = async (url, init) => {
    const u = new URL(url);
    calls.push(u.pathname);
    if (`${u.origin}${u.pathname}` === `${YONYOU_AUTH}/open-auth/selfAppAuth/getTenantId`) return signedOk(u.searchParams) ? answer({ code: '00000', message: '成功！', data: 'tnt0042' }) : refusedSign;
    if (`${u.origin}${u.pathname}` === YONYOU_GATEWAY_LOOKUP) return answer({ code: '00000', data: { gatewayUrl: gateway, tokenUrl: TOKEN_URL } });
    if (`${u.origin}${u.pathname}` === `${TOKEN_URL}/open-auth/selfAppAuth/getAccessToken`) {
      return signedOk(u.searchParams) ? answer({ code: '00000', message: '成功！', data: { access_token: 'tok-1', expire: { number: '7200' } } }) : refusedSign;
    }
    if (!url.startsWith(GATEWAY)) return answer({ code: '404' }, 404);
    if (u.searchParams.get('access_token') !== 'tok-1') return answer({ code: '1090003500065', message: 'access_token 非法' });
    const path = u.pathname.slice(new URL(GATEWAY).pathname.length);
    const body = JSON.parse(init.body ?? '{}') as Record<string, unknown>;
    const page = (rows: readonly unknown[]) => { const i = Number(body['pageIndex'] ?? 1); const n = Number(body['pageSize'] ?? 500); return answer({ code: '200', message: '操作成功', data: { recordList: rows.slice((i - 1) * n, i * n) } }); };
    if (path === YONYOU_API.accounts) return page(body['accbookCode'] === YONYOU_KEYS.book ? raw.accounts : []);
    if (path === YONYOU_API.customers) return page(raw.customers.map((c) => ({ code: c.code, name: { zh_CN: c.name } })));
    if (path === YONYOU_API.suppliers) return page(raw.suppliers);
    if (path === YONYOU_API.queryVouchers) {
      return page(raw.vouchers.map((v) => ({ header: { id: v.id, displaybillcode: `记-${v.number}`, maketime: `${v.date} 00:00:00`, voucherstatus: v.audited ? '03' : '01' },
        body: v.lines.map((l) => ({ description: l.explanation, accsubject: { code: l.account }, debitorg: { number: l.debit ?? '0' }, creditorg: { number: l.credit ?? '0' } })) })));
    }
    if (path === YONYOU_API.addVoucher) {
      added.push(body);
      const id = `v${nextId++}`;
      const zero = (x: unknown) => /^0(\.0+)?$/.test(String(x));
      raw = { ...raw, vouchers: [...raw.vouchers, { id, number: id, date: String(body['makeTime']), audited: false,
        lines: (body['bodies'] as Record<string, unknown>[]).map((l) => ({ explanation: String(l['description']), account: String(l['accsubjectCode']),
          debit: zero(l['debitOrg']) ? null : String(l['debitOrg']) as never, credit: zero(l['creditOrg']) ? null : String(l['creditOrg']) as never })) }] };
      return answer({ code: '200', message: '操作成功', data: { id } });
    }
    return answer({ code: '999', message: 'no such API' });
  };
  return { fetch, added, calls, publish(d) { raw = booksToLedger(d, 'CNY'); }, foreignGateway() { gateway = 'https://yonyou.example-proxy.com/gw'; } };
}
