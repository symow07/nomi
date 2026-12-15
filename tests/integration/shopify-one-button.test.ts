import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import pg from 'pg';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';
import type { ShopifyAnswer, ShopifyRequest } from '../../src/net/shopifyAdmin.js';
import { SHOPIFY_API_VERSION } from '../../src/core/onboard/shopifyGraphql.js';
import { SHOPIFY_SCOPES_QUERY } from '../../src/core/commerce/shopifyOrders.js';
import { SHOPIFY_ORDERS_PAGE } from '../../src/api/web/shopifyOrders.js';
import { deriveKey } from '../../src/security/credentials.js';
import { openShopifyGrant, sealShopifyGrant } from '../../src/db/shopifyConnections.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Rule 194 (0286) — A SHOPIFY STORE CONNECTS WITH ONE BUTTON, over Postgres, with a fake Shopify that records every
 * request. The pieces alone are tests/parity/shopify-one-button. Here:
 *
 *   · the page leads with the button where the installation has an app; staff cannot start;
 *   · start → Shopify's approve page, with a state cookie; the callback refuses a forged signature, another store, a
 *     lost state and a denial, writing nothing; a good answer is spent once, checked, and saved as `oauth`, sealed;
 *   · a token about to expire is refreshed once, under the row lock, and the new grant replaces the old;
 *   · Shopify's webhook: unsigned refused; `app/uninstalled` archives that store's connection and only that one.
 *   · `shop/redact` after that: the store's sales totals go, another store's stay.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const A = `dd19300a-0000-4000-8000-${RUN}0001`;
const B = `dd19300a-0000-4000-8000-${RUN}0002`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const CODE = `shopify-one-owner-${RUN}`;
const STAFF_CODE = `SHONE-${RUN.toUpperCase()}`;
const NAME = `verbena-${RUN}`;
const SHOP = `https://${NAME}.myshopify.com`;
const OTHER = `https://other-${RUN}.myshopify.com`;
const APP = { clientId: '0123456789abcdef0123456789abcdef', clientSecret: `shpss_test_${RUN}` };
const KEY = deriveKey(randomBytes(32).toString('hex'));
const BASE = 'https://app.example.test';

const signQuery = (q: Record<string, string>): string => createHmac('sha256', APP.clientSecret)
  .update(Object.keys(q).sort().map((k) => `${k}=${q[k]}`).join('&')).digest('hex');

d('rule 194 · Shopify with one button over Postgres (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let owner = '';
  let staff = '';

  // ── the fake Shopify ──────────────────────────────────────────────────────────────────────────────────────────
  const seen: ShopifyRequest[] = [];
  let exchangeStatus = 200;
  let issued = 0;
  const answer = (status: number, body: unknown): ShopifyAnswer => ({ status, location: null, version: SHOPIFY_API_VERSION, body: JSON.stringify(body) });
  const transport = async (req: ShopifyRequest): Promise<ShopifyAnswer> => {
    seen.push(req);
    const url = new URL(req.url);
    if (req.method === 'POST' && url.pathname === '/admin/oauth/access_token') {
      if (exchangeStatus !== 200) return answer(exchangeStatus, { error: 'invalid_request' });
      issued += 1;
      return answer(200, { access_token: `shpat_${RUN}_${issued}`, refresh_token: `shprt_${RUN}_${issued}`, expires_in: 3600,
        refresh_token_expires_in: 7_776_000, scope: 'read_products,read_orders' });
    }
    if (req.method === 'POST' && url.pathname === `/admin/api/${SHOPIFY_API_VERSION}/graphql.json`) {
      const { query } = JSON.parse(req.body ?? '{}') as { query: string };
      if (query === SHOPIFY_SCOPES_QUERY && String(req.headers['x-shopify-access-token'] ?? '').startsWith(`shpat_${RUN}_`)) {
        return answer(200, { data: { currentAppInstallation: { accessScopes: [{ handle: 'read_products' }, { handle: 'read_orders' }] } } });
      }
    }
    return answer(404, {});
  };

  const get = (cookie: string, url: string) => app.inject({ method: 'GET', url, headers: { cookie } });
  const login = async (code: string) => String((await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`,
    headers: { 'content-type': 'application/x-www-form-urlencoded' } })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
  const connections = (biz: string) => admin.query(`select way, shop, archived_at is null as live, credential_ciphertext as c, scopes from shopify_connections where business_id = $1 order by connected_at`, [biz]).then((r) => r.rows as { way: string; shop: string; live: boolean; c: string | null; scopes: string[] }[]);
  /** Press the button: the state cookie and the nonce Shopify is to echo. */
  const start = async () => {
    const r = await get(owner, `/app/connect/shopify/start?shop=${NAME}`);
    expect(r.statusCode).toBe(302);
    const to = new URL(String(r.headers.location));
    const cookie = String(r.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    return { to, cookie, state: to.searchParams.get('state') ?? '' };
  };
  const back = (cookie: string, q: Record<string, string>, signed = true) => {
    const query = new URLSearchParams(signed ? { ...q, hmac: signQuery(q) } : q).toString();
    return get(`${owner}; ${cookie}`, `/app/connect/shopify/callback?${query}`);
  };

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { hashCode } = await import('../../src/api/web/people.js');
    db = createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`insert into businesses (id, name, owner_locale, timezone) values ($1, $2, 'en', 'UTC'), ($3, $4, 'en', 'UTC')`,
      [A, `One Button ${RUN}`, B, `Other ${RUN}`]);
    await admin.query(`insert into people (business_id, name, code_hash) values ($1, 'Xiao Chen', $2)`, [A, hashCode(SECRET, STAFF_CODE)]);
    process.env['PILOT_BUSINESS_ID'] = A;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: A, accessCode: CODE, sessionSecret: SECRET,
      employeeName: 'Nomi', avatar: '👩‍💼', provider: 'disabled', factsTtlMs: 0,
      secureCookie: false, messagingEnabled: false, shopifyTransport: transport, credentialKey: KEY,
      shopifyApp: APP, publicBaseUrl: BASE,
      kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    owner = await login(CODE);
    staff = await login(STAFF_CODE);
    expect([owner, staff].every((c) => c !== '') && owner !== staff).toBe(true);
  }, 60_000);
  afterAll(async () => {
    await app?.close(); await db?.destroy(); await admin?.end();
  });

  it('the page leads with one field and "Connect with Shopify"; staff cannot start', async () => {
    const o = await get(owner, SHOPIFY_ORDERS_PAGE);
    expect(o.body).toContain('action="/app/connect/shopify/start"');
    expect(o.body).toContain(esc(t('en', 'shopifyOrders.install.button')));
    seen.length = 0;
    const s = await get(staff, `/app/connect/shopify/start?shop=${NAME}`);
    expect(s.statusCode).toBe(302);
    expect(String(s.headers.location)).not.toContain('myshopify.com');
    expect(seen).toHaveLength(0);
  });

  it('start sends the owner to the store\'s own approve page; a name that is no store goes nowhere', async () => {
    const { to, cookie } = await start();
    expect(`${to.origin}${to.pathname}`).toBe(`${SHOP}/admin/oauth/authorize`);
    expect(to.searchParams.get('redirect_uri')).toBe(`${BASE}/app/connect/shopify/callback`);
    expect(to.searchParams.get('scope')).toBe('read_products,read_orders');
    expect(cookie.startsWith('yf_shopify=')).toBe(true);
    const bad = await get(owner, '/app/connect/shopify/start?shop=evil.example.com');
    expect(flashSaid(bad, SECRET)).toContain(t('en', 'shopifyOrders.install.refused.name'));
  });

  it('a forged signature, another store, a lost state or a denial connects nothing and spends no code', async () => {
    const { cookie, state } = await start();
    const q = { code: 'c1', shop: `${NAME}.myshopify.com`, state, timestamp: '1765780000' };
    seen.length = 0;
    expect(flashSaid(await back(cookie, { ...q }, false), SECRET)).toContain(t('en', 'connect.flash.rejected'));
    expect(flashSaid(await back(cookie, { ...q, shop: OTHER.replace('https://', '') }), SECRET)).toContain(t('en', 'connect.flash.rejected'));
    expect(flashSaid(await back('', q), SECRET)).toContain(t('en', 'connect.flash.expired'));
    const { cookie: c2, state: s2 } = await start();
    expect(flashSaid(await back(c2, { error: 'access_denied', shop: `${NAME}.myshopify.com`, state: s2 }), SECRET)).toContain(t('en', 'connect.flash.denied'));
    expect(seen.filter((r) => r.url.endsWith('/admin/oauth/access_token'))).toHaveLength(0);
    expect(await connections(A)).toEqual([]);
  });

  it('Shopify refusing the code saves nothing', async () => {
    const { cookie, state } = await start();
    exchangeStatus = 400;
    const r = await back(cookie, { code: 'c-refused', shop: `${NAME}.myshopify.com`, state, timestamp: '1765780000' });
    exchangeStatus = 200;
    expect(flashSaid(r, SECRET)).toContain(t('en', 'connect.flash.rejected'));
    expect(await connections(A)).toEqual([]);
  });

  it('a good answer: the code spent once with expiring=1, the token checked, the store saved as oauth and sealed', async () => {
    const { cookie, state } = await start();
    seen.length = 0;
    const r = await back(cookie, { code: 'c-good', shop: `${NAME}.myshopify.com`, state, timestamp: '1765780000' });
    expect(flashSaid(r, SECRET)).toContain(t('en', 'shopifyOrders.flash.connected'));
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    const ex = seen.filter((x) => x.url === `${SHOP}/admin/oauth/access_token`);
    expect(ex).toHaveLength(1);
    expect(new URLSearchParams(ex[0]!.body).get('expiring')).toBe('1');
    const [row] = await connections(A);
    expect(row).toMatchObject({ way: 'oauth', shop: SHOP, live: true });
    expect([...row!.scopes].sort()).toEqual(['read_orders', 'read_products']);
    expect(row!.c).not.toContain('shpat_');
    expect(openShopifyGrant(row!.c!, KEY)?.token).toBe(`shpat_${RUN}_${issued}`);
    // The page now shows the connected store, with its switch off.
    const page = await get(owner, SHOPIFY_ORDERS_PAGE);
    expect(page.body).toContain(NAME);
    expect(page.body).not.toContain(`shpat_${RUN}`);
  });

  it('a token about to expire is refreshed once, and the new grant replaces the old', async () => {
    const { freshShopifyCiphertext } = await import('../../src/pipeline/shopifyToken.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(A); if (!bid.ok) throw new Error('fixture');
    const id = (await admin.query(`select id::text as id from shopify_connections where business_id = $1 and archived_at is null`, [A])).rows[0].id as string;
    const now = Date.now();
    const stale = sealShopifyGrant({ token: 'shpat_old', refreshToken: 'shprt_old', expiresAt: now + 60_000, refreshExpiresAt: now + 86_400_000, scopes: ['read_orders'] }, KEY);
    await admin.query(`update shopify_connections set credential_ciphertext = $2 where id = $1`, [id, stale]);
    seen.length = 0;
    const deps = { db, credentialKey: KEY, app: APP, transport };
    const [one, two] = await Promise.all([
      freshShopifyCiphertext(deps, bid.value, { id, shop: SHOP, ciphertext: stale }),
      freshShopifyCiphertext(deps, bid.value, { id, shop: SHOP, ciphertext: stale }),
    ]);
    const refreshes = seen.filter((r) => new URLSearchParams(r.body).get('grant_type') === 'refresh_token');
    expect(refreshes).toHaveLength(1);
    expect(new URLSearchParams(refreshes[0]!.body).get('refresh_token')).toBe('shprt_old');
    expect(one).toBe(two);
    const kept = (await admin.query(`select credential_ciphertext as c from shopify_connections where id = $1`, [id])).rows[0].c as string;
    expect(kept).toBe(one);
    expect(openShopifyGrant(kept, KEY)?.token).toBe(`shpat_${RUN}_${issued}`);
    // Fresh now: asked again, Shopify is not.
    seen.length = 0;
    expect(await freshShopifyCiphertext(deps, bid.value, { id, shop: SHOP, ciphertext: kept })).toBe(kept);
    expect(seen).toHaveLength(0);
    // No app on this installation any more: a stale token cannot be had.
    expect(await freshShopifyCiphertext({ ...deps, app: null }, bid.value, { id, shop: SHOP, ciphertext: stale })).toBeNull();
  });

  it('Shopify\'s webhook: unsigned refused; app/uninstalled archives that store\'s connection only', async () => {
    await admin.query(`insert into shopify_connections (business_id, shop, way, credential_ciphertext, connected_by) values ($1, $2, 'token', $3, 'p')`,
      [B, OTHER, sealShopifyGrant({ token: 'x', refreshToken: 'y', expiresAt: 1, refreshExpiresAt: 2, scopes: [] }, KEY)]);
    const body = JSON.stringify({ domain: `${NAME}.myshopify.com` });
    const hook = (sig: string) => app.inject({ method: 'POST', url: '/hooks/shopify', payload: body, headers: {
      'content-type': 'application/json', 'x-shopify-topic': 'app/uninstalled', 'x-shopify-shop-domain': `${NAME}.myshopify.com`, 'x-shopify-hmac-sha256': sig } });
    expect((await hook('bm9wZQ==')).statusCode).toBe(401);
    expect((await connections(A))[0]?.live).toBe(true);
    const ok = await hook(createHmac('sha256', APP.clientSecret).update(body, 'utf8').digest('base64'));
    expect(ok.statusCode).toBe(200);
    const [a] = await connections(A);
    expect(a).toMatchObject({ live: false, c: null });
    expect((await connections(B))[0]).toMatchObject({ live: true });
  });

  it('Shopify\'s shop/redact, 48 hours after the uninstall: the archived store\'s sales totals go; another store\'s stay', async () => {
    for (const biz of [A, B]) {
      await admin.query(`insert into shopify_sales_days (business_id, day, source, currency, orders, total) values ($1, '2026-12-01', 'web', 'USD', 3, 90)
        on conflict do nothing`, [biz]);
    }
    expect((await connections(A))[0]).toMatchObject({ live: false });
    const body = JSON.stringify({ shop_domain: `${NAME}.myshopify.com` });
    const ok = await app.inject({ method: 'POST', url: '/hooks/shopify', payload: body, headers: {
      'content-type': 'application/json', 'x-shopify-topic': 'shop/redact', 'x-shopify-shop-domain': `${NAME}.myshopify.com`,
      'x-shopify-hmac-sha256': createHmac('sha256', APP.clientSecret).update(body, 'utf8').digest('base64') } });
    expect(ok.statusCode).toBe(200);
    const days = async (biz: string) => Number((await admin.query(`select count(*) as n from shopify_sales_days where business_id = $1`, [biz])).rows[0].n);
    expect(await days(A)).toBe(0);
    expect(await days(B)).toBe(1);
    expect((await connections(A)).every((c) => !c.live && c.c === null)).toBe(true);
    expect((await connections(B))[0]).toMatchObject({ live: true });
  });
});
