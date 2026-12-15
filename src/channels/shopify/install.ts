import { createHmac, timingSafeEqual } from 'node:crypto';
import { readShopifyAddress, type ShopifyGrant } from '../../core/onboard/shopifyGraphql.js';
import type { ShopifyTransport } from '../../net/shopifyAdmin.js';

/**
 * Rule 194 — CONNECTING A SHOPIFY STORE WITH ONE BUTTON: Shopify's authorization code grant, with Nomi's own app.
 *
 * Before this the owner made an app in their own Shopify admin and pasted its token, or its client ID and secret
 * (src/net/shopifyAdmin.ts, Ways A and B). Now, where this installation has a Shopify app of its own
 * (`SHOPIFY_APP_CLIENT_ID` + `SHOPIFY_APP_CLIENT_SECRET`), the owner names the store, presses Connect, approves on
 * Shopify's own page, and comes back connected. The old ways stay, folded, for an installation with no app.
 *
 * What is asked for: `read_products` (the catalogue import) and `read_orders` (order questions, the store's own sales).
 * Nothing that writes. The token is an EXPIRING offline token (`expiring=1`), which Shopify requires of every new app
 * from April 2026: an hour of use, then refreshed with a refresh token that is itself replaced on every refresh
 * (src/pipeline/shopifyToken.ts holds the one row lock that makes two refreshes impossible).
 *
 * Every request goes through the Shopify transport (only `https://<name>.myshopify.com`, no redirect followed, public
 * addresses only). Nothing here logs, returns or draws a token or the client secret; a refusal is a code.
 *
 * Shopify's documented flow (shopify.dev, "Implement authorization code grant manually", read 2026-12-15):
 *   · `https://{shop}/admin/oauth/authorize?client_id&scope&redirect_uri&state` (no `grant_options[]`: offline);
 *   · the callback's `hmac` is HMAC-SHA256, hex, of every other query parameter sorted by name and joined `k=v&k=v`,
 *     keyed with the client secret, compared in constant time; `shop` must be a bare `<name>.myshopify.com`;
 *   · `POST https://{shop}/admin/oauth/access_token` with `client_id`, `client_secret`, `code`, `expiring=1`;
 *   · refresh: the same address with `grant_type=refresh_token` and the `refresh_token`.
 */

export const SHOPIFY_INSTALL_SCOPES = ['read_products', 'read_orders'] as const;
/** A token with less than this left is refreshed before it is used. */
export const SHOPIFY_REFRESH_MARGIN_MS = 5 * 60 * 1000;
export const SHOPIFY_STATE_TTL_MS = 10 * 60 * 1000;

export type ShopifyApp = { readonly clientId: string; readonly clientSecret: string };

/** Both or nothing. A client ID is 32 hex characters; the secret is whatever Shopify gave, with no spaces. */
export function shopifyAppFrom(env: Readonly<Record<string, string | undefined>>): ShopifyApp | null {
  const clientId = env['SHOPIFY_APP_CLIENT_ID']?.trim() ?? '';
  const clientSecret = env['SHOPIFY_APP_CLIENT_SECRET']?.trim() ?? '';
  if (!/^[0-9a-f]{32}$/.test(clientId) || clientSecret === '' || /\s/.test(clientSecret)) return null;
  return { clientId, clientSecret };
}

/**
 * The store the owner typed, as `https://<name>.myshopify.com`, or null. A bare name ("verbena-beauty") is read as
 * that name's .myshopify.com address: the owner need not know the suffix. Anything else goes through the same reader
 * the pasted ways use.
 */
export function readStoreName(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (/^[a-z0-9][a-z0-9-]{0,61}$/.test(s)) return `https://${s}.myshopify.com`;
  return readShopifyAddress(s);
}

const hostOf = (shop: string): string => shop.replace(/^https:\/\//, '').replace(/\/$/, '');

export function shopifyAuthorizeUrl(app: ShopifyApp, o: { readonly shop: string; readonly redirectUri: string; readonly state: string }): string {
  const q = new URLSearchParams({
    client_id: app.clientId, scope: SHOPIFY_INSTALL_SCOPES.join(','), redirect_uri: o.redirectUri, state: o.state,
  });
  return `https://${hostOf(o.shop)}/admin/oauth/authorize?${q.toString()}`;
}

/**
 * Shopify signed this query with the app's secret (the callback, and the app's own address when a store opens it).
 * Only string values count; a repeated parameter is refused outright, since Shopify never sends one.
 */
export function shopifyQuerySigned(query: Readonly<Record<string, unknown>>, secret: string): boolean {
  const given = query['hmac'];
  if (typeof given !== 'string' || !/^[0-9a-f]{64}$/i.test(given)) return false;
  const pairs: string[] = [];
  for (const [k, v] of Object.entries(query)) {
    if (k === 'hmac' || k === 'signature') continue;
    if (typeof v !== 'string') return false;
    pairs.push(`${k}=${v}`);
  }
  pairs.sort();
  const expected = createHmac('sha256', secret).update(pairs.join('&')).digest();
  const got = Buffer.from(given, 'hex');
  return got.length === expected.length && timingSafeEqual(got, expected);
}

/** A webhook Shopify sent: HMAC-SHA256 of the raw body, base64, in `X-Shopify-Hmac-Sha256`. */
export function shopifyWebhookSigned(rawBody: string, header: unknown, secret: string): boolean {
  if (typeof header !== 'string' || header === '') return false;
  const expected = createHmac('sha256', secret).update(rawBody, 'utf8').digest();
  let got: Buffer;
  try { got = Buffer.from(header, 'base64'); } catch { return false; }
  return got.length === expected.length && timingSafeEqual(got, expected);
}

// ── The state that ties the callback to the person and the store ──────────────────────────────────────────────────

export type ShopifyInstallState = { readonly nonce: string; readonly personId: string; readonly shop: string; readonly exp: number };

const stateKey = (secret: string): Buffer => createHmac('sha256', secret).update('yf-shopify-state-v1').digest();

export function mintShopifyState(secret: string, s: Omit<ShopifyInstallState, 'exp'>, now: number): string {
  const payload = Buffer.from(JSON.stringify([s.nonce, s.personId, s.shop, now + SHOPIFY_STATE_TTL_MS]), 'utf8').toString('base64url');
  return `${payload}.${createHmac('sha256', stateKey(secret)).update(payload).digest('base64url')}`;
}

export function readShopifyState(secret: string, token: string | undefined, now: number): ShopifyInstallState | null {
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const given = Buffer.from(token.slice(dot + 1));
  const expected = Buffer.from(createHmac('sha256', stateKey(secret)).update(payload).digest('base64url'));
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!Array.isArray(parsed) || parsed.length !== 4) return null;
    const [nonce, personId, shop, exp] = parsed as unknown[];
    if (typeof nonce !== 'string' || typeof personId !== 'string' || typeof shop !== 'string') return null;
    if (typeof exp !== 'number' || exp < now) return null;
    return { nonce, personId, shop, exp };
  } catch {
    return null;
  }
}

export function sameShopifyNonce(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ── The grant: what Shopify gives for the code, and for a refresh ──────────────────────────────────────────────────

export type { ShopifyGrant };

export type GrantRead = { readonly ok: true; readonly grant: ShopifyGrant } | { readonly ok: false; readonly refusal: 'refused' | 'unavailable' };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const seconds = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);

/** One answer from `/admin/oauth/access_token`, as a grant. `previousScopes` stands in when a refresh names none. */
export function readGrant(status: number, body: string, now: number, previousScopes: readonly string[] = []): GrantRead {
  if (status === 400 || status === 401 || status === 403) return { ok: false, refusal: 'refused' };
  if (status !== 200) return { ok: false, refusal: 'unavailable' };
  let j: Record<string, unknown>;
  try { j = obj(JSON.parse(body)); } catch { return { ok: false, refusal: 'unavailable' }; }
  const token = typeof j['access_token'] === 'string' ? j['access_token'] : '';
  const refreshToken = typeof j['refresh_token'] === 'string' ? j['refresh_token'] : '';
  const expiresIn = seconds(j['expires_in']);
  // Shopify gives 90 days; when it names none, the token's own hour is all that is assumed.
  const refreshIn = seconds(j['refresh_token_expires_in']) ?? expiresIn;
  if (token === '' || refreshToken === '' || expiresIn === null || refreshIn === null) return { ok: false, refusal: 'unavailable' };
  const scopes = typeof j['scope'] === 'string'
    ? j['scope'].split(',').map((s) => s.trim()).filter((s) => /^[a-z_]+$/.test(s))
    : [...previousScopes];
  return { ok: true, grant: { token, refreshToken, expiresAt: now + expiresIn * 1000, refreshExpiresAt: now + refreshIn * 1000, scopes } };
}

const form = (fields: Record<string, string>): string => new URLSearchParams(fields).toString();
const tokenUrl = (shop: string): string => `https://${hostOf(shop)}/admin/oauth/access_token`;
const FORM = { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' } as const;

/** The callback's code, spent once for an expiring offline token. */
export async function exchangeShopifyCode(app: ShopifyApp, shop: string, code: string, transport: ShopifyTransport, now: number): Promise<GrantRead> {
  const a = await transport({ method: 'POST', url: tokenUrl(shop), headers: FORM,
    body: form({ client_id: app.clientId, client_secret: app.clientSecret, code, expiring: '1' }) });
  if ('failed' in a) return { ok: false, refusal: 'unavailable' };
  return readGrant(a.status, a.body, now);
}

/** A new token for one that has expired or is about to. The answer's refresh token replaces the old one. */
export async function refreshShopifyGrant(app: ShopifyApp, shop: string, grant: ShopifyGrant, transport: ShopifyTransport, now: number): Promise<GrantRead> {
  if (grant.refreshExpiresAt <= now) return { ok: false, refusal: 'refused' };
  const a = await transport({ method: 'POST', url: tokenUrl(shop), headers: FORM,
    body: form({ client_id: app.clientId, client_secret: app.clientSecret, grant_type: 'refresh_token', refresh_token: grant.refreshToken }) });
  if ('failed' in a) return { ok: false, refusal: 'unavailable' };
  return readGrant(a.status, a.body, now, grant.scopes);
}

/** Still good for at least the margin. */
export const grantFresh = (grant: ShopifyGrant, now: number): boolean => grant.expiresAt - SHOPIFY_REFRESH_MARGIN_MS > now;
