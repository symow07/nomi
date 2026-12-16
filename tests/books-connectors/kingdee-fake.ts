import { createHmac } from 'node:crypto';
import type { PublicPost } from '../../src/net/publicFetch.js';
import { booksToLedger, type LedgerRaw } from '../../src/books/connectors/chinaLedger.js';
import type { BooksData } from '../../src/core/books/interchange.js';

/**
 * Rule 202 — a recorded fake of Kingdee Cloud Galaxy's WebAPI, as its SDKs call it: a POST of `{ parameters }` to
 * `…/Kingdee.BOS.WebApi.ServicesStub.DynamicFormService.<Method>.common.kdsvc`, signed in the headers (X-Kd-Appkey,
 * X-Kd-Appdata, X-Kd-Signature checked against the app secret). ExecuteBillQuery answers rows of values in the
 * FieldKeys' order, amounts as JSON numbers and dates as "2026-04-02T00:00:00"; a wrong secret is Kingdee's error
 * object with MsgCode 1; Save of GL_VOUCHER answers `{ Result: { ResponseStatus: { IsSuccess }, Id, Number } }`.
 */
export const KINGDEE_KEYS = { acctId: '6512a0e9b3c1d4', user: 'nomi-sync', appId: '312345_x4bC9e+NsoEUL6lOvP1oYM2aSmIu1mo6', appSecret: 'kd-secret-of-the-shop', book: '001' };
const N = '~#n#~';
const json = (v: unknown) => JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && 'number' in x && Object.keys(x).length === 1 ? `${N}${(x as { number: string }).number}` : x))
  .replace(new RegExp(`"${N}(-?[0-9.]+)"`, 'g'), '$1');
const hexB64 = (data: string, key: string) => Buffer.from(createHmac('sha256', key).update(data).digest('hex')).toString('base64');
const kdError = (code: number, message: string) => [[{ Result: { ResponseStatus: { ErrorCode: 500, IsSuccess: false, MsgCode: code, Errors: [{ FieldName: null, Message: message, DIndex: 0 }] } } }]];

export type KingdeeFake = {
  readonly post: PublicPost;
  publish(data: BooksData, currency?: string): void;
  readonly saved: Record<string, unknown>[];
  readonly calls: string[];
  /** The next Save of a voucher is refused, as Kingdee refuses one it will not take (a closed period, an account that takes a dimension). */
  refuseNextSave(): void;
};

export function kingdeeFake(): KingdeeFake {
  let raw: LedgerRaw = booksToLedger({ accounts: [], journals: [], parties: [], taxCodes: [], entries: [] }, 'CNY');
  const saved: Record<string, unknown>[] = []; const calls: string[] = [];
  let refuse = false; let nextId = 1000;
  const rowsOf = (form: string, filter: string): Record<string, unknown>[] => {
    if (form === 'BD_AccountBook') return filter.includes(`'${KINGDEE_KEYS.book}'`) ? [{ FNumber: KINGDEE_KEYS.book, 'FCURRENCYID.FNumber': raw.currency }] : [];
    if (form === 'BD_Account') return raw.accounts.map((a) => ({ FNumber: a.code, FName: a.name }));
    if (form === 'BD_Customer') return raw.customers.map((a) => ({ FNumber: a.code, FName: a.name }));
    if (form === 'BD_Supplier') return raw.suppliers.map((a) => ({ FNumber: a.code, FName: a.name }));
    if (form === 'GL_VOUCHER') {
      return raw.vouchers.flatMap((v) => v.lines.map((l) => ({ FVOUCHERID: { number: v.id }, 'FVOUCHERGROUPID.FName': '记', FVOUCHERGROUPNO: v.number,
        FDate: `${v.date}T00:00:00`, FDocumentStatus: v.audited ? 'C' : 'A', FEXPLANATION: l.explanation, 'FACCOUNTID.FNumber': l.account,
        FDEBIT: { number: l.debit ?? '0' }, FCREDIT: { number: l.credit ?? '0' } })));
    }
    return [];
  };
  const post: PublicPost = async (url, headers, body) => {
    const m = /^https:\/\/[^/]+(\/[^?]*)?\/Kingdee\.BOS\.WebApi\.ServicesStub\.DynamicFormService\.(\w+)\.common\.kdsvc$/.exec(url);
    if (!m) return { status: 404, text: '<html>Not Found</html>' };
    calls.push(m[2]!);
    const data = `${KINGDEE_KEYS.acctId},${KINGDEE_KEYS.user},2052,`;
    if (headers['X-Kd-Appkey'] !== KINGDEE_KEYS.appId || headers['X-Kd-Appdata'] !== Buffer.from(data).toString('base64')
        || headers['X-Kd-Signature'] !== hexB64(`${KINGDEE_KEYS.appId}${data}`, KINGDEE_KEYS.appSecret)) {
      return { status: 200, text: json(kdError(1, '会话信息已丢失，请重新登录 (the signature does not match)')) };
    }
    const p = (JSON.parse(body) as { parameters: unknown[] }).parameters;
    if (m[2] === 'ExecuteBillQuery') {
      const q = p[0] as { FormId: string; FieldKeys: string; FilterString: string; StartRow: number; Limit: number };
      const keys = q.FieldKeys.split(',');
      const rows = rowsOf(q.FormId, q.FilterString).slice(q.StartRow, q.StartRow + q.Limit);
      return { status: 200, text: json(rows.map((r) => keys.map((k) => r[k] ?? null))) };
    }
    if (m[2] === 'Save' && p[0] === 'GL_VOUCHER') {
      const model = (p[1] as { Model: Record<string, unknown> }).Model;
      saved.push(model);
      if (refuse) { refuse = false; return { status: 200, text: json({ Result: { ResponseStatus: { IsSuccess: false, MsgCode: 11, Errors: [{ Message: '期间已结账' }] } } }) }; }
      const id = String(nextId++);
      const lines = (model['FEntity'] as Record<string, unknown>[]).map((l) => ({ explanation: String(l['FEXPLANATION']), account: String((l['FACCOUNTID'] as { FNumber: string }).FNumber),
        debit: /^0(\.0+)?$/.test(String(l['FDEBIT'])) ? null : String(l['FDEBIT']) as never, credit: /^0(\.0+)?$/.test(String(l['FCREDIT'])) ? null : String(l['FCREDIT']) as never }));
      raw = { ...raw, vouchers: [...raw.vouchers, { id, number: id, date: String(model['FDate']), audited: false, lines }] };
      return { status: 200, text: json({ Result: { ResponseStatus: { IsSuccess: true, Errors: [], SuccessEntitys: [{ Id: { number: id }, Number: `记-${id}` }] }, Id: { number: id }, Number: `记-${id}` } }) };
    }
    return { status: 200, text: json(kdError(4, 'unknown operation')) };
  };
  return {
    post, saved, calls,
    publish(d, currency = 'CNY') { raw = booksToLedger(d, currency); },
    refuseNextSave() { refuse = true; },
  };
}
