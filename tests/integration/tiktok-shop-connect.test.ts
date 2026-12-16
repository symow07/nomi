import {settingsHref} from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomBytes, randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import { TIKTOK_SHOP_APP, tiktokShopFake } from '../channels/tiktok-shop-fake.js';
import { purgeBusinesses } from './books-db.js';

/**
 * Rule 201 (0290) — A BUSINESS CONNECTS ITS OWN TIKTOK SHOP, through the real routes, against the fake of TikTok Shop's
 * documented answers: owner only; TikTok Shop's own authorization link with our state; back here, the state checked,
 * the code exchanged, the grant sealed and the shop routed to this business; a consent without the chat permission, an
 * account with no shop, or a shop another workspace holds is refused; disconnecting switches the routing off (TikTok
 * Shop has no revoke call: the owner is told to remove the app in Seller Center); a practice copy can hold no shop.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const ADMIN_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && ADMIN_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `72730000-0000-4000-8000-${RUN}0001`;
const OTHER = `72730000-0000-4000-8000-${RUN}0002`;
const CODE = `tts-owner-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const KEY = randomBytes(32);
const SHOP = `7495${RUN.replace(/[^0-9]/g, '1').padEnd(8, '1')}0001`;
const ALL = ['seller.authorization.info', 'seller.customer_service'];

d('0290 · connecting a TikTok Shop (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let owner = '';
  let staff = '';
  const tts = tiktokShopFake();
  const cookiesOf = (r: { headers: Record<string, unknown> }) =>
    ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!);
  const session = (r: { headers: Record<string, unknown> }) => cookiesOf(r).find((c) => c.startsWith('yf_session=')) ?? '';
  const notice = async (r: { headers: Record<string, unknown> }) => {
    const to = String(r.headers['location']).split('#')[0]!;
    return (await app.inject({ method: 'GET', url: settingsHref(to), headers: { cookie: `${owner}; ${cookiesOf(r).join('; ')}` } })).body;
  };
  const screen = async (who = owner) => (await app.inject({ method: 'GET', url: '/app/settings/channels/tiktok-shop', headers: { cookie: who } })).body;
  const connect = async (o: { nonce?: string } = {}) => {
    const start = await app.inject({ method: 'GET', url: '/app/connect/tiktok-shop/start', headers: { cookie: owner } });
    const to = new URL(String(start.headers['location']));
    const state = cookiesOf(start).find((c) => c.startsWith('yf_tiktok_shop='))!;
    return app.inject({ method: 'GET', url: `/app/connect/tiktok-shop/callback?code=${encodeURIComponent(tts.code())}&state=${encodeURIComponent(o.nonce ?? to.searchParams.get('state')!)}`,
      headers: { cookie: `${owner}; ${state}` } });
  };
  const live = async (biz = BIZ) => (await admin.query(`select shop_id, shop_cipher, token_ciphertext from tiktok_shop_accounts where business_id = $1 and archived_at is null`, [biz])).rows[0] ?? null;
  const routed = async (shopId: string) => (await admin.query(`select business_id::text as b from resolve_tenant('tiktok_shop', $1)`, [shopId])).rows[0]?.b ?? null;
  const shopsAre = (id: string) => tts.shops([{ id, cipher: `ROW_${id.slice(-6)}`, name: 'Westlake Canvas', region: 'GB' }]);

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL }); await admin.connect();
    for (const b of [BIZ, OTHER]) await admin.query(`insert into businesses (id, name, engine) values ($1, $2, 'service')`, [b, `TikTok Shop ${RUN} ${b.slice(-1)}`]);
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { addPerson } = await import('../../src/api/web/people.js');
    db = createDb(DATABASE_URL!);
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    shopsAre(SHOP);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, factsTtlMs: 0,
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
      publicBaseUrl: 'https://app.example', credentialKey: KEY,
      tiktokShopConnect: { db, credentialKey: KEY, app: TIKTOK_SHOP_APP, fetchImpl: tts.fetch },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const login = (code: string) => app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    owner = session(await login(CODE));
    const person = await addPerson(db, BIZ, SECRET, `Staff ${RUN}`, 'team');
    if (person.code !== 'added') throw new Error('fixture');
    staff = session(await login(person.accessCode));
  });
  afterAll(async () => {
    await app?.close(); await db?.destroy();
    await purgeBusinesses(admin, [BIZ, OTHER, `72730000-0000-4000-8000-${RUN}0009`], 'tiktok-shop-connect-test');
    await admin?.end();
  });

  it('the owner is offered Connect; staff see the same page and cannot start it', async () => {
    expect(await screen()).toContain('action="/app/connect/tiktok-shop/start"');
    expect(await screen(staff)).not.toContain('action="/app/connect/tiktok-shop/start"');
    const tried = await app.inject({ method: 'GET', url: '/app/connect/tiktok-shop/start', headers: { cookie: staff } });
    expect(String(tried.headers['location'] ?? '')).not.toContain('tiktokshop.com');
  });

  it('START: TikTok Shop\'s own authorization link, with this browser\'s state', async () => {
    const start = await app.inject({ method: 'GET', url: '/app/connect/tiktok-shop/start', headers: { cookie: owner } });
    const to = new URL(String(start.headers['location']));
    expect(to.origin).toBe('https://services.tiktokshop.com');
    expect(to.searchParams.get('service_id')).toBe('7300000000000000002');
    expect(to.searchParams.get('state')).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(cookiesOf(start).some((c) => c.startsWith('yf_tiktok_shop='))).toBe(true);
  });

  it('a callback that is not this browser\'s connects nothing', async () => {
    expect(await notice(await connect({ nonce: 'someone-elses-state' }))).toContain('Connect again');
    expect(await live()).toBeNull();
  });

  it('A CONSENT WITHOUT THE CHAT PERMISSION is refused, and nothing is kept', async () => {
    tts.grant(['seller.authorization.info']);
    expect(await notice(await connect())).toContain('the permission to read and answer customer chats was not granted');
    expect(await live()).toBeNull();
    // the chat alone: the seller's shops cannot be listed, so it is refused before asking for them
    tts.grant(['seller.customer_service']);
    expect(await notice(await connect())).toContain('the permission to read and answer customer chats was not granted');
    expect(await live()).toBeNull();
    tts.grant(ALL);
  });

  it('AN ACCOUNT WITH NO SHOP is refused', async () => {
    tts.shops([]);
    expect(await notice(await connect())).toContain('has no shop');
    expect(await live()).toBeNull();
    shopsAre(SHOP);
  });

  it('CONNECTED: the grant sealed, never as it came; the shop routes to this business; the screen says so', async () => {
    expect(await notice(await connect())).toContain('TikTok Shop is connected.');
    const row = await live();
    expect(row?.shop_id).toBe(SHOP);
    expect(row?.shop_cipher).toBe(`ROW_${SHOP.slice(-6)}`);
    expect(await routed(SHOP)).toBe(BIZ);
    expect(String(row?.token_ciphertext).startsWith('v1.')).toBe(true);
    expect(String(row?.token_ciphertext)).not.toContain('TTP_');
    expect(String(row?.token_ciphertext)).not.toContain('TTR_');
    const page = await screen();
    expect(page).toContain('Westlake Canvas');
    expect(page).toContain('action="/app/connect/tiktok-shop/disconnect"');
  });

  it('A SHOP ANOTHER WORKSPACE HOLDS is refused; theirs and ours are untouched', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { connectTikTokShopAccount, linkTikTokShopCredential } = await import('../../src/db/tiktokShopAccounts.js');
    const taken = `${SHOP.slice(0, -4)}0777`;
    await withTenantTx(db, OTHER as never, async (tx) => {
      const s = await connectTikTokShopAccount(tx, OTHER as never, { shopId: taken, shopCipher: 'ROW_other', shopName: 'Other', region: 'GB', openId: 'ROW_other_seller',
        ciphertext: 'v1.x', fingerprint: '0123456789ab', scopes: ALL.join(','), by: 'other' });
      if (!s.ok) throw new Error('fixture');
      await linkTikTokShopCredential(tx, OTHER as never, { accountId: s.id, shopId: taken, actor: 'other' });
    });
    shopsAre(taken);
    expect(await notice(await connect())).toContain('connected to another workspace');
    expect(await routed(taken)).toBe(OTHER);
    expect((await live())?.shop_id).toBe(SHOP);
    shopsAre(SHOP);
  });

  it('DISCONNECT switches the routing off here, and tells the owner to remove the app in Seller Center', async () => {
    expect(await notice(await app.inject({ method: 'POST', url: '/app/connect/tiktok-shop/disconnect', headers: { cookie: owner } })))
      .toContain('remove Nomi from your apps in Seller Center');
    expect(await live()).toBeNull();
    expect(await routed(SHOP)).toBeNull();
    // and it connects again
    expect(await notice(await connect())).toContain('TikTok Shop is connected.');
    expect(await routed(SHOP)).toBe(BIZ);
  });

  it('A PRACTICE COPY holds no TikTok Shop: the database refuses it', async () => {
    const copy = `72730000-0000-4000-8000-${RUN}0009`;
    await admin.query(`insert into businesses (id, name, engine, practice_of) values ($1, 'copy', 'service', $2)`, [copy, BIZ]);
    const tried = await admin.query(`insert into tiktok_shop_accounts (business_id, shop_id, shop_cipher, open_id, token_ciphertext, fingerprint, scopes, connected_by)
      values ($1, '7495000000000099999', 'ROW_x', 'ROW_practice_seller', 'v1.x', '0123456789ab', '', 'x')`, [copy]).then(() => 'written', (e: { code?: string }) => e.code);
    expect(tried).toBe('42501');
  });
});
