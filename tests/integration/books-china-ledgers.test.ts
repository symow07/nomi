import { settingsHref } from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import { asTenant, purgeBusinesses, type Q } from './books-db.js';
import { kingdeeFake, KINGDEE_KEYS } from '../books-connectors/kingdee-fake.js';
import { yonyouFake, YONYOU_KEYS } from '../books-connectors/yonyou-fake.js';
import { CHINA_BOOKS } from '../books-connectors/china-sample.js';

/**
 * Rule 202 — the shop's own Yonyou and Kingdee, through the real routes against recorded fakes: offered only where the
 * installation wired them; a wrong key or a private address said before anything is saved; connected, the keys sealed;
 * read in, entries as drafts; disconnecting forgets the key.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const ADMIN_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && ADMIN_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `c202c000-0000-4000-8000-${RUN}0001`;
const BARE = `c202c000-0000-4000-8000-${RUN}0002`;
const CODE = `china-owner-${RUN}`;
const CODE_BARE = `china-bare-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const form = (o: Record<string, string>) => new URLSearchParams(o).toString();
const KD = (o: Record<string, string> = {}) => form({ url: 'https://erp.silk-shop.cn/k3cloud', ...KINGDEE_KEYS, ...o });
const YY = (o: Record<string, string> = {}) => form({ ...YONYOU_KEYS, ...o });

d('Rule 202 · the shop\'s own Yonyou and Kingdee, through the routes (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let app: import('fastify').FastifyInstance;
  let bare: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let tenant: pg.Client;
  let owner = '';
  let bareOwner = '';
  const kd = kingdeeFake();
  const yy = yonyouFake();
  const as = <T>(fn: (q: Q) => Promise<T>) => asTenant(tenant, BIZ, fn);
  const notice = async (r: { headers: Record<string, unknown> }) => {
    const set = ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).join('; ');
    return (await app.inject({ method: 'GET', url: settingsHref(String(r.headers['location']).split('#')[0]!), headers: { cookie: `${owner}; ${set}` } })).body;
  };
  const post = (url: string, body = '') => app.inject({ method: 'POST', url, payload: body,
    headers: { cookie: owner, 'content-type': 'application/x-www-form-urlencoded' } });
  const home = async () => (await app.inject({ method: 'GET', url: '/app/settings/books/connections', headers: { cookie: owner } })).body;
  const keys = async (system: string) => (await admin.query(
    `select count(*)::int as n from connector_credentials where business_id = $1 and connector = $2 and archived_at is null`, [BIZ, system])).rows[0].n as number;
  const login = async (a: import('fastify').FastifyInstance, code: string) => {
    const r = await a.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    return ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_session='))!;
  };

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL });
    await admin.connect();
    tenant = new pg.Client({ connectionString: DATABASE_URL });
    await tenant.connect();
    for (const id of [BIZ, BARE]) {
      await admin.query(`insert into businesses (id, name, engine, country, currency, books_area) values ($1, $2, 'service', 'MA', 'CNY', true)`, [id, `China ${RUN}`]);
      await asTenant(tenant, id, (q) => q(`insert into fiscal_years (business_id, starts_on, ends_on) values (current_business_id(), '2026-01-01', '2026-12-31')`));
    }
    // Vouchers as a shop keys them in Kingdee or Yonyou: no custom values and no tax code (taxes are not read; only
    // a voucher Nomi saved there carries them back, in its mark). tests/books-connectors keeps the round trip with them.
    const plain = { ...CHINA_BOOKS, fields: [], entries: CHINA_BOOKS.entries.map(({ custom: _c, ...e }) => ({ ...e,
      lines: e.lines.map(({ custom: _l, ...l }) => ({ ...l, taxCode: null })) })) } as typeof CHINA_BOOKS;
    kd.publish(plain);
    yy.publish(plain);
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    const base = { db, sessionSecret: SECRET, factsTtlMs: 0, employeeName: 'Nomi', avatar: '👩‍💼', provider: 'disabled', secureCookie: false,
      messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {}, credentialKey: randomBytes(32) };
    app = Fastify({ logger: false });
    registerWebApp(app, { ...base, businessId: BIZ, accessCode: CODE, chinaLedgers: { yonyou: { fetch: yy.fetch }, kingdee: { post: kd.post } } } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    bare = Fastify({ logger: false });
    registerWebApp(bare, { ...base, businessId: BARE, accessCode: CODE_BARE } as unknown as Parameters<typeof registerWebApp>[1]);
    await bare.ready();
    owner = await login(app, CODE);
    bareOwner = await login(bare, CODE_BARE);
  });
  afterAll(async () => {
    await app?.close(); await bare?.close(); await db?.destroy(); await tenant?.end();
    await purgeBusinesses(admin, [BIZ, BARE], 'books-china-ledgers-test');
    await admin?.end();
  });

  it('NOT SWITCHED ON: no row, no form, and the doors refuse before anything is read', async () => {
    const page = (await bare.inject({ method: 'GET', url: '/app/settings/books/connections', headers: { cookie: bareOwner } })).body;
    expect(page).not.toContain('/app/books/yonyou/connect');
    expect(page).not.toContain('/app/books/kingdee/connect');
    expect(page).not.toMatch(/>Yonyou<|>Kingdee</);
    const r = await bare.inject({ method: 'POST', url: '/app/books/kingdee/connect', payload: KD(), headers: { cookie: bareOwner, 'content-type': 'application/x-www-form-urlencoded' } });
    expect(r.statusCode).toBe(302);
    expect(kd.calls.length).toBe(0);
  });

  it('SWITCHED ON: both forms, every key named, the secrets as password fields', async () => {
    const page = await home();
    expect(page).toContain('action="/app/books/yonyou/connect"');
    expect(page).toContain('action="/app/books/kingdee/connect"');
    expect(page).toMatch(/<input type="password" name="appSecret" required autocomplete="off"/);
    expect(page).toContain('third-party system login authorization');
    expect(page).toContain('self-built app');
  });

  it('KINGDEE: a private address and a wrong secret each said, nothing saved; then connected, read in as drafts', async () => {
    expect(await notice(await post('/app/books/kingdee/connect', KD({ url: 'https://10.0.0.5/k3cloud' })))).toContain('That is not an https address on the internet.');
    expect(await notice(await post('/app/books/kingdee/connect', KD({ appSecret: 'not-the-secret' })))).toContain('Kingdee was not connected. Kingdee did not accept the sign-in.');
    expect(await keys('kingdee')).toBe(0);
    expect(await notice(await post('/app/books/kingdee/connect', KD()))).toContain('Kingdee is connected.');
    const sealed = (await admin.query(`select secret_ciphertext from connector_credentials where business_id = $1 and connector = 'kingdee' and archived_at is null`, [BIZ])).rows[0].secret_ciphertext as string;
    expect(sealed).not.toContain(KINGDEE_KEYS.appSecret);
    expect(await notice(await post('/app/books/kingdee/read'))).toMatch(/Read in: \d+ new, 0 replaced, 0 already here\./);
    const entries = await as((q) => q(`select state, count(*)::int as n from journal_entries group by state`));
    expect(entries.rows.every((r: { state: string }) => r.state === 'draft')).toBe(true);
    expect(await notice(await post('/app/books/kingdee/read'))).toMatch(/Read in: 0 new, 0 replaced, \d+ already here\./);
    const page = await home();
    expect(page).toContain('action="/app/books/kingdee/write"');
    expect(page).toContain('Your accountant submits and audits it there.');
  });

  it('YONYOU: a wrong secret said, nothing saved; then connected and read', async () => {
    expect(await notice(await post('/app/books/yonyou/connect', YY({ appSecret: 'nope' })))).toContain('Yonyou was not connected.');
    expect(await keys('yonyou')).toBe(0);
    expect(await notice(await post('/app/books/yonyou/connect', YY()))).toContain('Yonyou is connected.');
    expect(await keys('yonyou')).toBe(1);
    expect(await notice(await post('/app/books/yonyou/read'))).toMatch(/Read in: \d+ new, \d+ replaced, \d+ already here\./);
  });

  it('disconnecting asks first and forgets the key', async () => {
    for (const [system, name] of [['kingdee', 'Kingdee'], ['yonyou', 'Yonyou']] as const) {
      expect(await home()).toMatch(new RegExp(`data-confirm="Disconnect ${name}\\?`));
      expect(await notice(await post(`/app/books/${system}/disconnect`))).toContain(`${name} is disconnected.`);
      expect(await keys(system)).toBe(0);
    }
  });
});
