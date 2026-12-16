import { createHmac, timingSafeEqual } from 'node:crypto';
import { acceptedWithoutId, thrownSend } from '../sendFailure.js';

/**
 * Rule 200 (0290) — TIKTOK SHOP CHAT, OVER THE WIRE: the buyer–seller chat inside TikTok Shop, through the TikTok Shop
 * Partner Center's Customer Service API (docs/guides/TIKTOK-CHANNEL.md, surface B). Read from TikTok Shop's published
 * API (version 202309) and open client libraries built against it; built against a recorded fake of those answers
 * (tests/channels/tiktok-shop-fake.ts). Nothing here has met TikTok Shop: the access steps are the owner's.
 *
 *   · SIGN-IN: the service's authorization link is copied from the app's page in Partner Center (TikTok builds it),
 *     with a `state` added. The redirect address is the one set on that page. Back come `code` and `state`; the code is
 *     exchanged at auth.tiktok-shops.com/api/v2/token/get for an access token, a refresh token, when each ends, the
 *     seller's `open_id` and the scopes granted. `seller.customer_service` must be among them.
 *   · THE SHOP: GET /authorization/202309/shops names the shops the grant reaches, each with its `cipher`, which every
 *     shop call carries. One shop is connected (the first named).
 *   · SIGNED CALLS: every call to open-api.tiktokglobalshop.com carries `app_key`, `timestamp` and `sign` =
 *     HMAC-SHA256(secret + path + the sorted query as key+value + body + secret, secret), and the access token in
 *     the `x-tts-access-token` header.
 *   · SEND: POST /customer_service/202309/conversations/{conversation_id}/messages, `{ type: 'TEXT', content: '{"content": …}' }`.
 *   · ANSWERS: HTTP 200 with `code` 0 for success, another code for a refusal; TikTok's words are never repeated.
 *     105001 / 105002 are read as a dead or expired token (NOT CONFIRMED against TikTok's own code list).
 *   · DISCONNECT: there is no call that gives a grant back. Nomi forgets it; the seller removes the app in Seller Center,
 *     which TikTok reports to the webhook as SELLER_DEAUTHORIZATION (type 6).
 */
export type TikTokShopFetch = (url: string, init: { method: 'POST' | 'GET'; headers: Record<string, string>; body?: string; signal?: AbortSignal }) =>
  Promise<{ readonly status: number; text(): Promise<string> }>;

export const TIKTOK_SHOP_API = 'https://open-api.tiktokglobalshop.com';
export const TIKTOK_SHOP_AUTH = 'https://auth.tiktok-shops.com';
export const TIKTOK_SHOP_VERSION = '202309';
/** NOT CONFIRMED: no TikTok Shop page read gives a text limit. A shorter reply is always safe. */
export const TIKTOK_SHOP_TEXT_MAX = 2000;
const TIMEOUT_MS = 15_000;
/** The access token is used again while it has more than ten minutes left; renewed otherwise. */
export const TIKTOK_SHOP_ACCESS_MARGIN_MS = 10 * 60 * 1000;
/** The one permission the chat calls need. */
export const TIKTOK_SHOP_CHAT_SCOPE = 'seller.customer_service';
/** Listing the seller's shops (Get Authorized Shops) needs one of these; without one, the connect cannot find the shop. */
export const TIKTOK_SHOP_LIST_SCOPES: readonly string[] = ['seller.authorization.info', 'seller.fs.order&fulfillment.management'];

export type TikTokShopApp = {
  readonly appKey: string;
  readonly appSecret: string;
  /** The service's authorization link from the app's page in Partner Center, as TikTok made it. */
  readonly authUrl: string;
};

const TIKTOK_SHOP_HOST = (h: string): boolean =>
  h === 'services.tiktokshop.com' || h === 'services.us.tiktokshop.com' || h === 'auth.tiktok-shops.com';

/**
 * All three or nothing. The link must be TikTok Shop's own (https, its authorization hosts): a mistyped one must not
 * send an owner to another site with Nomi's state on it.
 */
export function tiktokShopAppFrom(env: Readonly<Record<string, string | undefined>>): TikTokShopApp | null {
  const appKey = (env['TIKTOK_SHOP_APP_KEY'] ?? '').trim();
  const appSecret = (env['TIKTOK_SHOP_APP_SECRET'] ?? '').trim();
  const authUrl = (env['TIKTOK_SHOP_AUTH_URL'] ?? '').trim();
  if (!/^[0-9A-Za-z]{6,64}$/.test(appKey) || appSecret.length < 16) return null;
  let u: URL;
  try { u = new URL(authUrl); } catch { return null; }
  if (u.protocol !== 'https:' || !TIKTOK_SHOP_HOST(u.hostname)) return null;
  return { appKey, appSecret, authUrl };
}

/** Where the owner is sent: TikTok Shop's own authorization link, with our state. */
export function tiktokShopAuthorizeUrl(app: TikTokShopApp, state: string): string {
  const u = new URL(app.authUrl);
  u.searchParams.set('state', state);
  return u.toString();
}

/**
 * The signature every Open API call carries: the query (without `sign` and the access token) sorted by name and
 * joined as name+value, after the path; the body after that unless it is a file upload; the whole wrapped in the
 * secret and signed with it.
 */
export function tiktokShopSign(path: string, query: Readonly<Record<string, string>>, body: string, appSecret: string): string {
  const joined = Object.keys(query).filter((k) => k !== 'sign' && k !== 'access_token' && k !== 'x-tts-access-token')
    .sort().map((k) => `${k}${query[k]}`).join('');
  return createHmac('sha256', appSecret).update(`${appSecret}${path}${joined}${body}${appSecret}`).digest('hex');
}

// ── The grant: sealed whole by the caller (CREDENTIAL_KEY) ─────────────────────────────────────────────────────────

/** What is kept for a connection: both tokens and when each ends (ms since the epoch). */
export type TikTokShopGrant = { readonly a: string; readonly ae: number; readonly r: string; readonly re: number };
export const packTikTokShopGrant = (g: TikTokShopGrant): string => JSON.stringify(g);
export function openTikTokShopGrant(secret: string): TikTokShopGrant | null {
  try {
    const g = JSON.parse(secret) as Partial<TikTokShopGrant>;
    return typeof g.a === 'string' && typeof g.r === 'string' && typeof g.ae === 'number' && typeof g.re === 'number' ? g as TikTokShopGrant : null;
  } catch { return null; }
}

type Answer = { readonly status: number; readonly body: Record<string, unknown> } | null;
async function request(fetchImpl: TikTokShopFetch, url: string, method: 'GET' | 'POST', body?: string, accessToken?: string): Promise<NonNullable<Answer>> {
  const res = await fetchImpl(url, {
    method, signal: AbortSignal.timeout(TIMEOUT_MS), ...(body !== undefined ? { body } : {}),
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { 'x-tts-access-token': accessToken } : {}) },
  });
  let parsed: Record<string, unknown> = {};
  try { parsed = JSON.parse(await res.text()) as Record<string, unknown>; } catch { /* not JSON: an empty body */ }
  return { status: res.status, body: parsed };
}
async function tryRequest(fetchImpl: TikTokShopFetch, url: string, method: 'GET' | 'POST', body?: string, accessToken?: string): Promise<Answer> {
  try { return await request(fetchImpl, url, method, body, accessToken); } catch { return null; }
}
const codeOf = (a: Answer): number | null => (a && typeof a.body['code'] === 'number' ? a.body['code'] : null);
const dataOf = (a: Answer): Record<string, unknown> => (a && typeof a.body['data'] === 'object' && a.body['data'] !== null ? a.body['data'] as Record<string, unknown> : {});

/** A dead or expired access token. NOT CONFIRMED against TikTok Shop's code list; see the module's note. */
export const TIKTOK_SHOP_TOKEN_DEAD: ReadonlySet<number> = new Set([105001, 105002]);
/** Answers worth trying again later: no answer, a server error, a rate limit. */
const retryable = (a: Answer): boolean => a === null || a.status >= 500 || a.status === 429;

/** An Open API address, signed. The access token travels in its header, never in the address. */
export function tiktokShopUrl(app: TikTokShopApp, path: string, extra: Readonly<Record<string, string>>, body: string, nowS: number): string {
  const query: Record<string, string> = { ...extra, app_key: app.appKey, timestamp: String(nowS) };
  const sign = tiktokShopSign(path, query, body, app.appSecret);
  const u = new URL(`${TIKTOK_SHOP_API}${path}`);
  for (const [k, v] of Object.entries({ ...query, sign })) u.searchParams.set(k, v);
  return u.toString();
}

export type TokenOutcome =
  | { readonly ok: true; readonly grant: TikTokShopGrant; readonly openId: string; readonly sellerName: string; readonly scopes: readonly string[] }
  | { readonly ok: false; readonly reason: 'rejected' | 'unavailable' };

/** TikTok Shop gives the end as a moment (seconds since the epoch); a small number is read as a duration. */
const endOf = (v: unknown, now: number, fallbackS: number): number => {
  if (typeof v !== 'number' || v <= 0) return now + fallbackS * 1000;
  return v > 1_000_000_000 ? v * 1000 : now + v * 1000;
};

function tokensOf(a: Answer, now: number): TokenOutcome {
  if (!a || retryable(a)) return { ok: false, reason: 'unavailable' };
  const d = dataOf(a);
  const [access, refresh, openId] = [d['access_token'], d['refresh_token'], d['open_id']];
  if (codeOf(a) !== 0 || typeof access !== 'string' || !access || typeof refresh !== 'string' || !refresh || typeof openId !== 'string' || !openId) {
    return { ok: false, reason: 'rejected' };
  }
  const g = d['granted_scopes'];
  const scopes = Array.isArray(g) ? g.filter((x): x is string => typeof x === 'string')
    : typeof g === 'string' ? g.split(',').map((x) => x.trim()).filter(Boolean) : [];
  return {
    ok: true, openId, scopes,
    sellerName: typeof d['seller_name'] === 'string' ? d['seller_name'].slice(0, 120) : '',
    grant: { a: access, ae: endOf(d['access_token_expire_in'], now, 7 * 86_400), r: refresh, re: endOf(d['refresh_token_expire_in'], now, 365 * 86_400) },
  };
}

/** The code TikTok Shop sent back → the grant, the seller's open_id and the scopes granted. */
export async function exchangeTikTokShopCode(app: TikTokShopApp, code: string, fetchImpl: TikTokShopFetch, now = Date.now()): Promise<TokenOutcome> {
  const u = new URL(`${TIKTOK_SHOP_AUTH}/api/v2/token/get`);
  for (const [k, v] of Object.entries({ app_key: app.appKey, app_secret: app.appSecret, auth_code: code, grant_type: 'authorized_code' })) u.searchParams.set(k, v);
  return tokensOf(await tryRequest(fetchImpl, u.toString(), 'GET'), now);
}

/** A renewed grant (TikTok Shop may return a new refresh token too), or why not. */
export async function refreshTikTokShopGrant(app: TikTokShopApp, grant: TikTokShopGrant, fetchImpl: TikTokShopFetch, now = Date.now()): Promise<TokenOutcome> {
  const u = new URL(`${TIKTOK_SHOP_AUTH}/api/v2/token/refresh`);
  for (const [k, v] of Object.entries({ app_key: app.appKey, app_secret: app.appSecret, refresh_token: grant.r, grant_type: 'refresh_token' })) u.searchParams.set(k, v);
  return tokensOf(await tryRequest(fetchImpl, u.toString(), 'GET'), now);
}

export type TikTokShopShop = { readonly id: string; readonly cipher: string; readonly name: string; readonly region: string };
export type ShopsOutcome = { readonly ok: true; readonly shops: readonly TikTokShopShop[] } | { readonly ok: false; readonly reason: 'rejected' | 'unavailable' };

/** The shops the grant reaches, each with the cipher its calls carry. */
export async function authorizedTikTokShops(app: TikTokShopApp, accessToken: string, fetchImpl: TikTokShopFetch, nowS = Math.floor(Date.now() / 1000)): Promise<ShopsOutcome> {
  const path = `/authorization/${TIKTOK_SHOP_VERSION}/shops`;
  const a = await tryRequest(fetchImpl, tiktokShopUrl(app, path, {}, '', nowS), 'GET', undefined, accessToken);
  if (!a || retryable(a)) return { ok: false, reason: 'unavailable' };
  if (codeOf(a) !== 0) return { ok: false, reason: 'rejected' };
  const list = dataOf(a)['shops'];
  const shops = (Array.isArray(list) ? list : []).flatMap((s): TikTokShopShop[] => {
    const o = (typeof s === 'object' && s !== null ? s : {}) as Record<string, unknown>;
    const id = o['id']; const cipher = o['cipher'];
    if (typeof id !== 'string' || !/^[0-9A-Za-z_-]{4,64}$/.test(id) || typeof cipher !== 'string' || !cipher) return [];
    return [{ id, cipher: cipher.slice(0, 256), name: typeof o['name'] === 'string' ? o['name'].slice(0, 120) : '', region: typeof o['region'] === 'string' ? o['region'].slice(0, 8) : '' }];
  });
  return { ok: true, shops };
}

export type SendOutcome =
  | { readonly ok: true; readonly messageId: string }
  | { readonly ok: false; readonly retryable: boolean; readonly dead: boolean; readonly error: string; readonly uncertain?: true };

/** One text to one buyer's conversation. TikTok Shop's words are never kept: only its code. */
export async function sendTikTokShopText(app: TikTokShopApp, fetchImpl: TikTokShopFetch, o: {
  readonly accessToken: string; readonly shopCipher: string; readonly conversationId: string; readonly body: string; readonly nowS?: number;
}): Promise<SendOutcome> {
  if (o.body.length > TIKTOK_SHOP_TEXT_MAX) return { ok: false, retryable: false, dead: false, error: `tiktok_shop: longer than ${TIKTOK_SHOP_TEXT_MAX} characters` };
  if (!/^[0-9A-Za-z_-]{1,64}$/.test(o.conversationId)) return { ok: false, retryable: false, dead: false, error: 'tiktok_shop: not a conversation' };
  const path = `/customer_service/${TIKTOK_SHOP_VERSION}/conversations/${o.conversationId}/messages`;
  const body = JSON.stringify({ type: 'TEXT', content: JSON.stringify({ content: o.body }) });
  let a: Answer;
  try {
    a = await request(fetchImpl, tiktokShopUrl(app, path, { shop_cipher: o.shopCipher }, body, o.nowS ?? Math.floor(Date.now() / 1000)), 'POST', body, o.accessToken);
  } catch (e) {
    // B5 — retried only when it provably never reached TikTok Shop; a timeout may have been accepted.
    return { ...thrownSend('tiktok_shop', e), dead: false };
  }
  const id = dataOf(a)['message_id'];
  if (codeOf(a) === 0 && typeof id === 'string' && id !== '') return { ok: true, messageId: id };
  // B5 — a yes that named no message may still be on its way: never sent again by a machine.
  if (codeOf(a) === 0 && a.status >= 200 && a.status < 300) return { ...acceptedWithoutId('tiktok_shop'), dead: false };
  return {
    ok: false, retryable: retryable(a), dead: TIKTOK_SHOP_TOKEN_DEAD.has(codeOf(a) ?? -1),
    error: `tiktok_shop ${a.status} code ${codeOf(a) ?? 'none'}`,
  };
}

// ── The webhook's signature ────────────────────────────────────────────────────────────────────────────────────────

/**
 * `Authorization: <hex>` = HMAC-SHA256 of the app key followed by the raw body, with the app's secret, compared in
 * constant time. The signature covers no time, so a replay is caught by the event's own age (ingress) and its id.
 */
export function tiktokShopSignatureValid(rawBody: string, header: string | undefined, app: Pick<TikTokShopApp, 'appKey' | 'appSecret'>): boolean {
  if (!header || !app.appSecret || !/^[0-9a-f]{64}$/i.test(header.trim())) return false;
  const expected = Buffer.from(createHmac('sha256', app.appSecret).update(`${app.appKey}${rawBody}`).digest('hex'), 'utf8');
  const given = Buffer.from(header.trim().toLowerCase(), 'utf8');
  return expected.length === given.length && timingSafeEqual(expected, given);
}
