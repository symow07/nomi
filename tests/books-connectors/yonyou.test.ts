import { describe, it, expect } from 'vitest';
import { YONYOU_JOURNAL, sendEntriesToYonyou, yonyouConnector, yonyouOwn, yonyouSignature, yonyouSourceOf } from '../../src/books/connectors/yonyou.js';
import type { LedgerEntryOut } from '../../src/books/connectors/kingdee.js';
import type { Decimal } from '../../src/core/types/decimal.js';
import { conformance } from './conformance.js';
import { CHINA_BOOKS, chinaHolds } from './china-sample.js';
import { yonyouFake, YONYOU_KEYS } from './yonyou-fake.js';

/**
 * Rule 202 — the shop's own Yonyou (YonSuite), over its Open API with the shop's self-built app, against a recorded
 * fake: the conformance suite, Yonyou's own signature, the tenant's data centre found and only Yonyou's own addresses
 * called, and the write-back of posted entries as vouchers saved for the accountant, never over one already there.
 */
const d = (s: string) => s as Decimal;
const yy = yonyouFake();
conformance({
  name: 'the shop\'s own Yonyou (YonSuite Open API)',
  connector: yonyouConnector({ fetch: yy.fetch }, 'CNY'),
  sample: CHINA_BOOKS,
  holds: chinaHolds(YONYOU_JOURNAL, 'Yonyou'),
  connectTo: (data) => { yy.publish(data); return YONYOU_KEYS; },
  refusedWith: { values: { ...YONYOU_KEYS, appSecret: 'not-the-secret' }, reason: 'wrong_credentials' },
});

describe('rule 202 · signing in to Yonyou as its own demo does', () => {
  it('the signature is base64(HMAC-SHA256) of the parameters by name, each name and value run together', () => {
    // Yonyou's published example: appKey fbb5f5b6-…, timestamp 1547192727928 — the shape, recomputed with a known secret
    expect(yonyouSignature({ timestamp: '1547192727928', appKey: 'fbb5f5b6-21fb-4156-8b73-3ec3ac389ab7' }, 'secret'))
      .toBe(yonyouSignature({ appKey: 'fbb5f5b6-21fb-4156-8b73-3ec3ac389ab7', timestamp: '1547192727928' }, 'secret'));
    expect(yonyouSignature({ appKey: 'k', timestamp: '1' }, 's')).toMatch(/^[A-Za-z0-9+/]{43}=$/);
  });
  it('only Yonyou\'s own https addresses are called: a gateway it names elsewhere is refused', async () => {
    expect(yonyouOwn('https://c2.yonyoucloud.com/iuap-api-gateway')).toBe(true);
    for (const u of ['http://c2.yonyoucloud.com', 'https://yonyoucloud.com.evil.cn', 'https://c2.yonyoucloud.com:8443/x']) expect(yonyouOwn(u), u).toBe(false);
    const f = yonyouFake(); f.publish(CHINA_BOOKS); f.foreignGateway();
    expect(await yonyouConnector({ fetch: f.fetch }, 'CNY').connect(YONYOU_KEYS)).toMatchObject({ reason: 'unreadable' });
    expect(f.calls.some((c) => c.includes('/yonbip/'))).toBe(false);
  });
  it('a wrong key, a book with no chart: each its own reason; the grant seals both keys; Yonyou\'s silence is unreachable', async () => {
    const f = yonyouFake(); f.publish(CHINA_BOOKS);
    const c = yonyouConnector({ fetch: f.fetch }, 'CNY');
    expect(await c.connect({ ...YONYOU_KEYS, appKey: 'another' })).toMatchObject({ reason: 'wrong_credentials' });
    expect(await c.connect({ ...YONYOU_KEYS, book: 'OTHER' })).toMatchObject({ reason: 'source_missing' });
    const ok = await c.connect(YONYOU_KEYS);
    if (ok.kind !== 'connected') throw new Error(ok.reason);
    expect(yonyouSourceOf({ gateway: ok.source.gateway, tokenUrl: ok.source.tokenUrl, book: ok.source.book }, ok.grant!.secret)).toEqual(ok.source);
    const silent = yonyouConnector({ fetch: async () => { throw new Error('down'); } }, 'CNY');
    expect(await silent.connect(YONYOU_KEYS)).toEqual({ kind: 'refused', reason: 'unreachable', retryable: true });
  });
});

describe('rule 202 · writing back to Yonyou: saved for the accountant, never over anything', () => {
  const entry = (key: string, account = '6001'): LedgerEntryOut => ({ key, date: '2026-05-02', label: '销售 F-2026-0050', lines: [
    { account: '1122', party: 'C001', taxCode: null, label: null, bookDebit: d('226'), bookCredit: d('0') },
    { account, party: null, taxCode: 'VAT13', label: '丝巾', bookDebit: d('0'), bookCredit: d('226') },
  ] });
  it('a new entry is a voucher in the book, read back as Nomi\'s own; one there already or naming an unknown account waits', async () => {
    const f = yonyouFake(); f.publish(CHINA_BOOKS);
    const c = await yonyouConnector({ fetch: f.fetch }, 'CNY').connect(YONYOU_KEYS);
    if (c.kind !== 'connected') throw new Error(c.reason);
    expect(await sendEntriesToYonyou({ fetch: f.fetch }, c.source, 'CNY', [entry('JZ-2026-9')])).toMatchObject({ written: [{ key: 'JZ-2026-9', voucherId: 'v1' }], conflicts: [] });
    expect(f.added[0]).toMatchObject({ accbookCode: 'SILK01', voucherTypeCode: '1', makeTime: '2026-05-02' });
    const r = await sendEntriesToYonyou({ fetch: f.fetch }, c.source, 'CNY', [entry('JZ-2026-9'), entry('JZ-2026-10', '6999')]);
    expect(r).toMatchObject({ written: [], conflicts: [{ reason: 'already_there' }, { reason: 'no_account', detail: '6999' }] });
    const back = await yonyouConnector({ fetch: f.fetch }, 'CNY').changedSince(c.source, null);
    if (back.kind !== 'read') throw new Error(back.reason);
    expect(back.data.entries.find((e) => e.key === 'JZ-2026-9')).toMatchObject({ state: 'draft', lines: [{ party: 'C001' }, { taxCode: 'VAT13', label: '丝巾' }] });
  });
});
