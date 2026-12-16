import { createHmac, randomUUID } from 'node:crypto';
import { tiktokShopSign, type TikTokShopApp, type TikTokShopFetch } from '../../src/channels/tiktok_shop/api.js';

/**
 * Rule 201 (0290) — A RECORDED FAKE OF TIKTOK SHOP'S CUSTOMER SERVICE API, from TikTok Shop's published API (version
 * 202309) as open client libraries call it: the token calls on auth.tiktok-shops.com, the signed Open API calls on
 * open-api.tiktokglobalshop.com, and the NEW_MESSAGE webhook (type 14). Every answer is HTTP 200 with a `code` (0 for
 * success), as TikTok Shop's are. Nothing here is TikTok Shop: the real API waits on the owner's access steps.
 *
 *   · GET /api/v2/token/get — a code made by `code()` (once) → tokens (ends as moments), the seller's open_id, the
 *     granted scopes (the chat scope unless `grant()` says otherwise).
 *   · GET /api/v2/token/refresh — a live refresh token → a NEW access token.
 *   · GET /authorization/202309/shops — signed, a live token → the seller's shops (`shops()` sets them).
 *   · POST /customer_service/202309/conversations/{id}/messages — signed, a live token, the shop's cipher → a message
 *     id; recorded. A dead token answers 105002.
 */
export const TIKTOK_SHOP_APP: TikTokShopApp = {
  appKey: '6abcdefghij12', appSecret: 'tiktok-shop-app-secret-for-tests-only',
  authUrl: 'https://services.tiktokshop.com/open/authorize?service_id=7300000000000000002',
};

export type TikTokShopFake = {
  readonly fetch: TikTokShopFetch;
  code(openId?: string): string;
  grant(scopes: readonly string[]): void;
  shops(list: readonly { id: string; cipher: string; name: string; region: string }[]): void;
  accessLasts(seconds: number): void;
  killAll(): void;
  readonly sent: { readonly cipher: string; readonly conversation: string; readonly body: string; readonly messageId: string }[];
  readonly refreshes: () => number;
  /** Calls whose signature did not match. */
  readonly badSigns: () => number;
};

const answer = (body: unknown, status = 200) => ({ status, text: async () => JSON.stringify(body) });
const ok = (data: unknown) => answer({ code: 0, message: 'Success', request_id: randomUUID(), data });
const no = (code: number, message: string) => answer({ code, message, request_id: randomUUID(), data: {} });

export function tiktokShopFake(app: TikTokShopApp = TIKTOK_SHOP_APP): TikTokShopFake {
  const codes = new Map<string, string>();
  const access = new Map<string, string>();
  const refresh = new Map<string, string>();
  let scopes: readonly string[] = ['seller.authorization.info', 'seller.customer_service'];
  let shopList: readonly { id: string; cipher: string; name: string; region: string }[] = [{ id: '7495000000000000001', cipher: 'ROW_cipher_A1', name: 'Westlake Canvas', region: 'GB' }];
  let lasts = 7 * 86_400; let dead = false; let refreshCount = 0; let bad = 0;
  const sent: TikTokShopFake['sent'] = [];
  const base = 7_500_000_000_000_000_000n + BigInt(Math.floor(Math.random() * 1e9)) * 1_000_000n;
  const issue = (openId: string, r?: string) => {
    const a = `TTP_${randomUUID()}`; const rt = r ?? `TTR_${randomUUID()}`;
    access.set(a, openId); refresh.set(rt, openId);
    const nowS = Math.floor(Date.now() / 1000);
    return {
      access_token: a, access_token_expire_in: nowS + lasts, refresh_token: rt, refresh_token_expire_in: nowS + 365 * 86_400,
      open_id: openId, seller_name: 'Westlake Canvas Ltd', seller_base_region: 'GB', user_type: 0, granted_scopes: scopes,
    };
  };
  const signedOk = (u: URL, body: string): boolean => {
    const q: Record<string, string> = {};
    for (const [k, v] of u.searchParams) if (k !== 'sign') q[k] = v;
    const good = q['app_key'] === app.appKey && u.searchParams.get('sign') === tiktokShopSign(u.pathname, q, body, app.appSecret);
    if (!good) bad++;
    return good;
  };
  const fetch: TikTokShopFetch = async (url, init) => {
    const u = new URL(url);
    const q = u.searchParams;
    if (u.host === 'auth.tiktok-shops.com') {
      if (q.get('app_key') !== app.appKey || q.get('app_secret') !== app.appSecret) return no(36004004, 'app');
      if (u.pathname === '/api/v2/token/get') {
        const openId = codes.get(q.get('auth_code') ?? '');
        if (!openId || q.get('grant_type') !== 'authorized_code') return no(36004004, 'auth_code invalid');
        codes.delete(q.get('auth_code')!);
        return ok(issue(openId));
      }
      if (u.pathname === '/api/v2/token/refresh') {
        refreshCount++;
        const openId = refresh.get(q.get('refresh_token') ?? '');
        if (dead || !openId || q.get('grant_type') !== 'refresh_token') return no(36004004, 'refresh token invalid');
        return ok(issue(openId, q.get('refresh_token')!));
      }
      return no(40400, 'not found');
    }
    const body = init.body ?? '';
    if (!signedOk(u, body)) return no(106001, 'sign');
    const openId = access.get(init.headers['x-tts-access-token'] ?? '');
    if (dead || !openId) return no(105002, 'expired credentials');
    if (u.pathname === '/authorization/202309/shops' && init.method === 'GET') return !scopes.includes('seller.authorization.info') ? no(105005, 'scope') : ok({ shops: shopList.map((s) => ({ ...s, seller_type: 'LOCAL', code: 'GBLC1' })) });
    const m = /^\/customer_service\/202309\/conversations\/([^/]+)\/messages$/.exec(u.pathname);
    if (m && init.method === 'POST') {
      const cipher = q.get('shop_cipher') ?? '';
      if (!shopList.some((s) => s.cipher === cipher)) return no(106011, 'shop_cipher');
      const b = JSON.parse(body) as { type?: string; content?: string };
      const text = b.type === 'TEXT' && typeof b.content === 'string' ? (JSON.parse(b.content) as { content?: string }).content : undefined;
      if (typeof text !== 'string') return no(36009001, 'param');
      const messageId = String(base + BigInt(sent.length + 1));   // ids differ run to run: the database keeps them
      sent.push({ cipher, conversation: m[1]!, body: text, messageId });
      return ok({ message_id: messageId });
    }
    return no(40400, 'not found');
  };
  return {
    fetch, sent,
    code(openId = `ROW_${randomUUID().slice(0, 12)}`) { const c = `code-${randomUUID()}`; codes.set(c, openId); return c; },
    grant(s) { scopes = s; },
    shops(list) { shopList = list; },
    accessLasts(s) { lasts = s; },
    killAll() { dead = true; },
    refreshes: () => refreshCount,
    badSigns: () => bad,
  };
}

/** A signed webhook delivery, as TikTok Shop posts it: the body, and its `Authorization` header. */
export function tiktokShopDelivery(app: TikTokShopApp, type: number, shopId: string, data: Record<string, unknown>, at = Math.floor(Date.now() / 1000)):
  { readonly body: string; readonly signature: string } {
  const body = JSON.stringify({ type, tts_notification_id: `n-${randomUUID()}`, shop_id: shopId, timestamp: at, data });
  return { body, signature: createHmac('sha256', app.appSecret).update(`${app.appKey}${body}`).digest('hex') };
}

/** What a NEW_MESSAGE's `data` looks like. */
export function buyerSays(o: { readonly conversation: string; readonly text?: string; readonly type?: string; readonly role?: string; readonly id?: string; readonly at?: number; readonly visible?: boolean }): Record<string, unknown> {
  const type = o.type ?? 'TEXT';
  return {
    conversation_id: o.conversation, message_id: o.id ?? String(7_400_000_000_000_000_000n + BigInt(Math.floor(Math.random() * 1e9))),
    index: '7494560109732334274', create_time: o.at ?? Math.floor(Date.now() / 1000), is_visible: o.visible ?? true, type,
    content: type === 'TEXT' ? JSON.stringify({ content: o.text ?? '' }) : JSON.stringify({ url: 'https://p16.example/img.jpg' }),
    sender: { im_user_id: '707885565181165594', role: o.role ?? 'BUYER' },
  };
}
