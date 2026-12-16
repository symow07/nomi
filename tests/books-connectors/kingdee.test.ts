import { describe, it, expect } from 'vitest';
import {
  KINGDEE_JOURNAL, KINGDEE_PUBLIC_GATEWAY, kingdeeBase, kingdeeConnector, kingdeeGatewaySecret, kingdeeHeaders, kingdeeSourceOf, sendEntriesToKingdee,
  type LedgerEntryOut,
} from '../../src/books/connectors/kingdee.js';
import { chinaAccountKind, ledgerChartOf } from '../../src/books/connectors/chinaLedger.js';
import { recordsOf } from '../../src/core/books/interchange.js';
import type { Decimal } from '../../src/core/types/decimal.js';
import { conformance } from './conformance.js';
import { CHINA_BOOKS, chinaHolds } from './china-sample.js';
import { kingdeeFake, KINGDEE_KEYS } from './kingdee-fake.js';

/**
 * Rule 202 — the shop's own Kingdee Cloud Galaxy (金蝶云·星空), over its WebAPI, against a recorded fake of what its
 * SDKs send and get: the conformance suite, the signing, what connecting refuses before anything is saved, and the
 * write-back of posted entries as vouchers saved for the accountant to audit, never over one already there.
 */
const GOOD = { url: 'https://erp.silk-shop.cn/k3cloud', ...KINGDEE_KEYS };
const d = (s: string) => s as Decimal;

const kd = kingdeeFake();
conformance({
  name: 'the shop\'s own Kingdee (WebAPI)',
  connector: kingdeeConnector(kd.post, 'CNY'),
  sample: CHINA_BOOKS,
  holds: chinaHolds(KINGDEE_JOURNAL, 'Kingdee'),
  connectTo: (data) => { kd.publish(data); return GOOD; },
  refusedWith: { values: { ...GOOD, appSecret: 'not-the-secret' }, reason: 'wrong_credentials' },
});

describe('rule 202 · China\'s charts give an account its kind', () => {
  it('the Enterprise chart (any account in 6) and the Small Enterprise chart (none) each read by their own codes', () => {
    expect(ledgerChartOf(['1002', '6001'])).toBe('enterprise');
    expect(ledgerChartOf(['1002', '5001'])).toBe('small');
    const e = (c: string) => chinaAccountKind(c, 'enterprise');
    expect([e('1122'), e('2202'), e('3101'), e('4001'), e('5001'), e('6001'), e('6111'), e('6301'), e('6401'), e('6602'), e('6801')])
      .toEqual(['asset', 'liability', 'asset', 'equity', 'asset', 'income', 'income', 'income', 'expense', 'expense', 'expense']);
    const s = (c: string) => chinaAccountKind(c, 'small');
    expect([s('1001'), s('2211'), s('3001'), s('4001'), s('5001'), s('5111'), s('5301'), s('5401'), s('5602'), s('5801')])
      .toEqual(['asset', 'liability', 'equity', 'asset', 'income', 'income', 'income', 'expense', 'expense', 'expense']);
  });
  it('a code the chart does not place is a problem, never a guess', () => {
    expect(chinaAccountKind('7111', 'enterprise')).toBeNull();
    expect(chinaAccountKind('A1', 'small')).toBeNull();
    const f = kingdeeFake(); f.publish({ ...CHINA_BOOKS, accounts: [...CHINA_BOOKS.accounts, { code: '9001', name: '?', kind: 'asset', parent: null }] });
    const read = kingdeeConnector(f.post, 'CNY').toBooks({ currency: 'CNY', accounts: [{ code: '9001', name: '?' }], customers: [], suppliers: [], vouchers: [] });
    expect(read.problems).toMatchObject([{ column: 'code', reason: 'unknown_kind' }]);
  });
});

describe('rule 202 · signing a call as Kingdee\'s SDKs do', () => {
  it('the app data and its signature; the gateway secret from the app id\'s second part', () => {
    const h = kingdeeHeaders({ base: KINGDEE_PUBLIC_GATEWAY, ...KINGDEE_KEYS }, `${KINGDEE_PUBLIC_GATEWAY}/Kingdee.BOS.WebApi.ServicesStub.DynamicFormService.ExecuteBillQuery.common.kdsvc`, 1_765_000_000_000);
    expect(h['X-Kd-Appdata']).toBe(Buffer.from(`${KINGDEE_KEYS.acctId},${KINGDEE_KEYS.user},2052,`).toString('base64'));
    expect(h['X-Api-ClientID']).toBe('312345');
    expect(h['x-api-timestamp']).toBe('1765000000');
    expect(h['X-Api-Signature']).toMatch(/^[A-Za-z0-9+/]+=*$/);
    expect(Buffer.from(h['X-Kd-Signature']!, 'base64').toString()).toMatch(/^[0-9a-f]{64}$/);   // base64 of the hex, Kingdee's double encoding
    expect(kingdeeGatewaySecret('312345')).toBe('');
  });
  it('the address: empty is Kingdee\'s public cloud; a private server is never called; the path is kept', () => {
    expect(kingdeeBase('')).toBe(KINGDEE_PUBLIC_GATEWAY);
    expect(kingdeeBase('https://erp.silk-shop.cn/k3cloud/')).toBe('https://erp.silk-shop.cn/k3cloud');
    for (const u of ['http://erp.silk-shop.cn/k3cloud', 'https://192.168.1.20/k3cloud', 'https://erp.local/k3cloud', 'https://erp.silk-shop.cn:8443/k3cloud']) expect(kingdeeBase(u), u).toBeNull();
  });
});

describe('rule 202 · connecting Kingdee says what is wrong, before anything is saved', () => {
  it('a private address, a book that is not there, a wrong secret: each its own reason; the grant seals both keys', async () => {
    const f = kingdeeFake(); f.publish(CHINA_BOOKS);
    const c = kingdeeConnector(f.post, 'CNY');
    expect(await c.connect({ ...GOOD, url: 'https://10.0.0.5/k3cloud' })).toMatchObject({ reason: 'not_an_address' });
    expect(f.calls).toEqual([]);
    expect(await c.connect({ ...GOOD, book: '999' })).toMatchObject({ reason: 'source_missing' });
    expect(await c.connect({ ...GOOD, appSecret: 'nope' })).toMatchObject({ reason: 'wrong_credentials' });
    const ok = await c.connect(GOOD);
    if (ok.kind !== 'connected') throw new Error(ok.reason);
    expect(ok.grant!.secret).not.toContain(GOOD.acctId);
    expect(kingdeeSourceOf({ base: ok.source.base, acctId: GOOD.acctId, user: GOOD.user, book: GOOD.book }, ok.grant!.secret)).toEqual(ok.source);
  });
  it('a server that does not answer is unreachable (to try again); one that is not Kingdee is unreadable', async () => {
    expect(await kingdeeConnector(async () => null, 'CNY').connect(GOOD)).toEqual({ kind: 'refused', reason: 'unreachable', retryable: true });
    expect(await kingdeeConnector(async () => ({ status: 200, text: '<html>hello</html>' }), 'CNY').connect(GOOD)).toMatchObject({ reason: 'unreadable' });
  });
});

describe('rule 202 · writing back to Kingdee: saved for the accountant, never over anything', () => {
  const entry = (key: string, account = '6001'): LedgerEntryOut => ({ key, date: '2026-05-02', label: '销售 F-2026-0050', lines: [
    { account: '1122', party: 'C001', taxCode: null, label: null, bookDebit: d('226'), bookCredit: d('0') },
    { account, party: null, taxCode: 'VAT13', label: '丝巾', bookDebit: d('0'), bookCredit: d('226') },
  ] });
  it('a new entry is saved as a voucher (记) in the book\'s currency, its mark on the first line, and read back as Nomi\'s own entry', async () => {
    const f = kingdeeFake(); f.publish(CHINA_BOOKS);
    const c = await kingdeeConnector(f.post, 'CNY').connect(GOOD);
    if (c.kind !== 'connected') throw new Error(c.reason);
    const sent = await sendEntriesToKingdee(f.post, c.source, 'CNY', [entry('JZ-2026-9')]);
    expect(sent).toMatchObject({ written: [{ key: 'JZ-2026-9' }], conflicts: [] });
    expect(f.saved[0]).toMatchObject({ FAccountBookID: { FNumber: '001' }, FDate: '2026-05-02', FVOUCHERGROUPID: { FNumber: 'PRE001' } });
    const back = await kingdeeConnector(f.post, 'CNY').changedSince(c.source, null);
    if (back.kind !== 'read') throw new Error(back.reason);
    const e = back.data.entries.find((x) => x.key === 'JZ-2026-9')!;
    expect(e).toMatchObject({ label: '销售 F-2026-0050', state: 'draft', lines: [{ party: 'C001', label: null, debit: '226' }, { taxCode: 'VAT13', label: '丝巾', credit: '226' }] });
  });
  it('one already there, an account Kingdee lacks, another currency, a voucher Kingdee refuses: each a conflict, and the rest still go', async () => {
    const f = kingdeeFake(); f.publish(CHINA_BOOKS);
    const c = await kingdeeConnector(f.post, 'CNY').connect(GOOD);
    if (c.kind !== 'connected') throw new Error(c.reason);
    await sendEntriesToKingdee(f.post, c.source, 'CNY', [entry('JZ-2026-9')]);
    f.refuseNextSave();
    const r = await sendEntriesToKingdee(f.post, c.source, 'CNY', [entry('JZ-2026-9'), entry('JZ-2026-10', '6999'), entry('JZ-2026-11'), entry('JZ-2026-12')]);
    expect(r).toMatchObject({ written: [{ key: 'JZ-2026-12' }],
      conflicts: [{ key: 'JZ-2026-9', reason: 'already_there' }, { key: 'JZ-2026-10', reason: 'no_account', detail: '6999' }, { key: 'JZ-2026-11', reason: 'refused' }] });
    expect(await sendEntriesToKingdee(f.post, c.source, 'MAD', [entry('JZ-2026-13')])).toMatchObject({ written: [], conflicts: [{ reason: 'no_currency', detail: 'CNY' }] });
  });
  it('the books read from Kingdee hold every record of the sample it can hold', async () => {
    const f = kingdeeFake(); f.publish(CHINA_BOOKS);
    const c = kingdeeConnector(f.post, 'CNY');
    const r = await c.connect(GOOD); if (r.kind !== 'connected') throw new Error(r.reason);
    const read = await c.changedSince(r.source, null); if (read.kind !== 'read') throw new Error(read.reason);
    expect(recordsOf(read.data)).toEqual(recordsOf(chinaHolds(KINGDEE_JOURNAL, 'Kingdee')(CHINA_BOOKS)));
  });
});
