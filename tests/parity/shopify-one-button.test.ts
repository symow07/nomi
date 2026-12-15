import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  SHOPIFY_INSTALL_SCOPES, exchangeShopifyCode, grantFresh, mintShopifyState, readGrant, readShopifyState, readStoreName,
  refreshShopifyGrant, shopifyAppFrom, shopifyAuthorizeUrl, shopifyQuerySigned, shopifyWebhookSigned,
} from '../../src/channels/shopify/install.js';
import type { ShopifyAnswer, ShopifyRequest } from '../../src/net/shopifyAdmin.js';
import { renderShopifyOrdersPage } from '../../src/api/web/shopifyOrders.js';
import { openShopifyCredential, openShopifyGrant, sealShopifyGrant } from '../../src/db/shopifyConnections.js';
import { deriveKey, encryptSecret } from '../../src/security/credentials.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Rule 194 — a Shopify store connects with one button. The flow's own pieces, with no database and no Shopify: the app
 * read from the environment, the store's name, the address the owner is sent to, Shopify's two signatures, the state
 * that ties the answer to the person, the grant read from Shopify's answers, the sealed value, and the page.
 * The routes over Postgres are tests/integration/shopify-one-button.test.ts.
 */

const APP = { clientId: '0123456789abcdef0123456789abcdef', clientSecret: 'shpss_test_secret_value' };
const SHOP = 'https://verbena-beauty.myshopify.com';
const KEY = deriveKey('11'.repeat(32));

const sign = (q: Record<string, string>): string => createHmac('sha256', APP.clientSecret)
  .update(Object.keys(q).sort().map((k) => `${k}=${q[k]}`).join('&')).digest('hex');

describe('rule 194 · the app, the name and the address', () => {
  it('the app is both values or none; a client ID is 32 hex characters', () => {
    expect(shopifyAppFrom({ SHOPIFY_APP_CLIENT_ID: APP.clientId, SHOPIFY_APP_CLIENT_SECRET: APP.clientSecret })).toEqual(APP);
    expect(shopifyAppFrom({ SHOPIFY_APP_CLIENT_ID: APP.clientId })).toBeNull();
    expect(shopifyAppFrom({ SHOPIFY_APP_CLIENT_SECRET: APP.clientSecret })).toBeNull();
    expect(shopifyAppFrom({ SHOPIFY_APP_CLIENT_ID: 'not-an-id', SHOPIFY_APP_CLIENT_SECRET: APP.clientSecret })).toBeNull();
    expect(shopifyAppFrom({ SHOPIFY_APP_CLIENT_ID: APP.clientId, SHOPIFY_APP_CLIENT_SECRET: 'has space' })).toBeNull();
  });

  it('a bare name, the full address or a link all read as the .myshopify.com store; anything else is refused', () => {
    for (const typed of ['verbena-beauty', ' Verbena-Beauty ', 'verbena-beauty.myshopify.com', 'https://verbena-beauty.myshopify.com/admin']) {
      expect(readStoreName(typed)).toBe(SHOP);
    }
    for (const typed of ['', 'verbena beauty', 'shop.example.com', 'evil.com/?x=.myshopify.com', 'http://x.myshopify.com:8443', '-bad']) {
      expect(readStoreName(typed)).toBeNull();
    }
  });

  it('the owner is sent to the store\'s own approve page, asking to read products and orders only', () => {
    const u = new URL(shopifyAuthorizeUrl(APP, { shop: SHOP, redirectUri: 'https://app.example/app/connect/shopify/callback', state: 'n1' }));
    expect(`${u.origin}${u.pathname}`).toBe(`${SHOP}/admin/oauth/authorize`);
    expect(u.searchParams.get('client_id')).toBe(APP.clientId);
    expect(u.searchParams.get('scope')).toBe('read_products,read_orders');
    expect(SHOPIFY_INSTALL_SCOPES.some((s) => s.startsWith('write_'))).toBe(false);
    expect(u.searchParams.get('state')).toBe('n1');
    // No grant_options[]: an offline token, the store's, not one person's.
    expect([...u.searchParams.keys()].some((k) => k.startsWith('grant_options'))).toBe(false);
    expect(u.toString()).not.toContain(APP.clientSecret);
  });
});

describe('rule 194 · Shopify\'s signatures', () => {
  const q = { code: 'abc', shop: 'verbena-beauty.myshopify.com', state: 'n1', timestamp: '1765780000', host: 'YWRtaW4' };

  it('the callback\'s hmac over the sorted query is accepted; any change, a repeat or a missing hmac is refused', () => {
    expect(shopifyQuerySigned({ ...q, hmac: sign(q) }, APP.clientSecret)).toBe(true);
    expect(shopifyQuerySigned({ ...q, shop: 'other.myshopify.com', hmac: sign(q) }, APP.clientSecret)).toBe(false);
    expect(shopifyQuerySigned({ ...q, hmac: sign(q) }, 'another-secret')).toBe(false);
    expect(shopifyQuerySigned(q, APP.clientSecret)).toBe(false);
    const repeated: Record<string, unknown> = { ...q, code: ['abc', 'def'], hmac: sign(q) };
    expect(shopifyQuerySigned(repeated, APP.clientSecret)).toBe(false);
  });

  it('a webhook\'s base64 hmac over the raw body is accepted; another body or secret is refused', () => {
    const body = '{"shop_domain":"verbena-beauty.myshopify.com"}';
    const header = createHmac('sha256', APP.clientSecret).update(body, 'utf8').digest('base64');
    expect(shopifyWebhookSigned(body, header, APP.clientSecret)).toBe(true);
    expect(shopifyWebhookSigned(`${body} `, header, APP.clientSecret)).toBe(false);
    expect(shopifyWebhookSigned(body, header, 'another')).toBe(false);
    expect(shopifyWebhookSigned(body, undefined, APP.clientSecret)).toBe(false);
  });
});

describe('rule 194 · the state', () => {
  it('ties the answer to the person and the store, for ten minutes, and cannot be forged', () => {
    const now = 1_765_780_000_000;
    const s = mintShopifyState('session-secret', { nonce: 'n1', personId: 'p1', shop: SHOP }, now);
    expect(readShopifyState('session-secret', s, now + 60_000)).toMatchObject({ nonce: 'n1', personId: 'p1', shop: SHOP });
    expect(readShopifyState('session-secret', s, now + 11 * 60_000)).toBeNull();
    expect(readShopifyState('another-secret', s, now)).toBeNull();
    const [payload, mac] = s.split('.');
    const forged = Buffer.from(JSON.stringify(['n1', 'p2', SHOP, now + 600_000])).toString('base64url');
    expect(readShopifyState('session-secret', `${forged}.${mac}`, now)).toBeNull();
    expect(payload).not.toBe(forged);
  });
});

describe('rule 194 · the grant', () => {
  const now = 1_765_780_000_000;
  const answer = (status: number, body: unknown): ShopifyAnswer => ({ status, location: null, body: JSON.stringify(body) });
  const good = { access_token: 'shpat_x', refresh_token: 'shprt_y', expires_in: 3600, refresh_token_expires_in: 7_776_000, scope: 'read_products,read_orders' };

  it('reads Shopify\'s answer as a token for an hour and a refresh for 90 days', () => {
    const r = readGrant(200, JSON.stringify(good), now);
    expect(r).toEqual({ ok: true, grant: { token: 'shpat_x', refreshToken: 'shprt_y', expiresAt: now + 3_600_000,
      refreshExpiresAt: now + 7_776_000_000, scopes: ['read_products', 'read_orders'] } });
    expect(readGrant(401, '{}', now)).toEqual({ ok: false, refusal: 'refused' });
    expect(readGrant(500, '{}', now)).toEqual({ ok: false, refusal: 'unavailable' });
    expect(readGrant(200, JSON.stringify({ access_token: 'shpat_x' }), now)).toEqual({ ok: false, refusal: 'unavailable' });
    expect(readGrant(200, 'not json', now)).toEqual({ ok: false, refusal: 'unavailable' });
  });

  it('the code is spent once for an expiring token; a refresh sends the refresh token and keeps the scopes', async () => {
    const seen: ShopifyRequest[] = [];
    const transport = async (req: ShopifyRequest) => { seen.push(req); return answer(200, good); };
    const got = await exchangeShopifyCode(APP, SHOP, 'the-code', transport, now);
    expect(got.ok).toBe(true);
    expect(seen[0]!.url).toBe(`${SHOP}/admin/oauth/access_token`);
    expect(Object.fromEntries(new URLSearchParams(seen[0]!.body))).toEqual({ client_id: APP.clientId, client_secret: APP.clientSecret, code: 'the-code', expiring: '1' });
    if (!got.ok) return;
    const noScope = async (req: ShopifyRequest) => { seen.push(req); const { scope: _s, ...rest } = good; return answer(200, { ...rest, access_token: 'shpat_z' }); };
    const again = await refreshShopifyGrant(APP, SHOP, got.grant, noScope, now + 3_500_000);
    expect(Object.fromEntries(new URLSearchParams(seen[1]!.body))).toEqual({ client_id: APP.clientId, client_secret: APP.clientSecret, grant_type: 'refresh_token', refresh_token: 'shprt_y' });
    expect(again.ok && again.grant.token).toBe('shpat_z');
    expect(again.ok && again.grant.scopes).toEqual(['read_products', 'read_orders']);
    // A refresh token past its 90 days is not sent at all.
    seen.length = 0;
    expect(await refreshShopifyGrant(APP, SHOP, { ...got.grant, refreshExpiresAt: now }, transport, now + 1)).toEqual({ ok: false, refusal: 'refused' });
    expect(seen).toHaveLength(0);
  });

  it('a token is fresh until five minutes before it expires', () => {
    const g = { token: 'a', refreshToken: 'b', expiresAt: now + 3_600_000, refreshExpiresAt: now + 7_776_000_000, scopes: [] };
    expect(grantFresh(g, now)).toBe(true);
    expect(grantFresh(g, now + 3_300_001)).toBe(false);
  });

  it('sealed, it opens as a grant, and as a token for the readers that take one; a pasted way is no grant', () => {
    const g = { token: 'shpat_x', refreshToken: 'shprt_y', expiresAt: now, refreshExpiresAt: now + 1, scopes: ['read_orders'] };
    const sealed = sealShopifyGrant(g, KEY);
    expect(sealed).not.toContain('shpat_x');
    expect(openShopifyGrant(sealed, KEY)).toEqual(g);
    expect(openShopifyCredential(sealed, KEY)).toEqual({ way: 'token', token: 'shpat_x' });
    const pasted = encryptSecret(JSON.stringify({ way: 'token', token: 'shpat_pasted' }), KEY);
    expect(openShopifyGrant(pasted, KEY)).toBeNull();
  });
});

describe('rule 194 · the page', () => {
  const view = { owner: true, connection: null, lookups: [], flash: null } as const;

  it('with the app, one field and "Connect with Shopify" lead; the pasted ways fold under "your own app"', () => {
    const html = renderShopifyOrdersPage('en', { ...view, oneButton: true });
    expect(html).toContain('action="/app/connect/shopify/start"');
    expect(html).toContain('name="shop"');
    expect(html).toContain(esc(t('en', 'shopifyOrders.install.button')));
    expect(html).toContain(esc(t('en', 'shopifyOrders.install.ownApp')));
    expect(html.indexOf('/app/connect/shopify/start')).toBeLessThan(html.indexOf('/connect" class'));
  });

  it('without it, the page is as it was: the pasted ways alone', () => {
    const html = renderShopifyOrdersPage('en', view);
    expect(html).not.toContain('/app/connect/shopify/start');
    expect(html).toContain(esc(t('en', 'chs.shop.fold')));
  });

  it('one app for both (the owner, 2026-12-15): without SHOPIFY_EMBED_APP, the theme embed is the connecting app\'s', () => {
    const main = readFileSync(new URL('../../src/main.ts', import.meta.url), 'utf8');
    expect(main).toContain('shopifyEmbedApp: cfg.SHOPIFY_EMBED_APP ?? shopifyAppFrom(process.env)?.clientId ?? null');
  });
});
