import type { ChannelAdapter, SendResult } from '../contract.js';
import type { ChannelEvent } from '../whatsapp/parse.js';
import { sendTikTokShopText, tiktokShopSignatureValid, type TikTokShopApp, type TikTokShopFetch } from './api.js';

/**
 * Rule 200 (0290) — TIKTOK SHOP CHAT, as this product's contract sees it (docs/guides/TIKTOK-CHANNEL.md, surface B).
 *
 *   · IN: one POST per event, signed (`Authorization`, api.ts). `shop_id` is the connected shop: the tenant is found
 *     from it, never from the content. The envelope's `type` names the event:
 *       14 NEW_MESSAGE         a message in a buyer's conversation. `data.sender.role` says whose:
 *                                BUYER              a customer wrote: a message. TEXT is read (`content` is a JSON
 *                                                   string holding `content`); a picture, a product or order card,
 *                                                   a video or anything else is named and handed to a person.
 *                                SHOP, CUSTOMER_SERVICE  the shop answered: an echo. Nomi's own sends are told apart
 *                                                   by the id Nomi recorded (src/pipeline/echo.ts); any other is the
 *                                                   owner or her team typing in Seller Center, who then hold it.
 *                                SYSTEM, ROBOT      TikTok's own notices and its automatic replies: dropped.
 *                              A message TikTok hides (`is_visible` false) is dropped.
 *        6 SELLER_DEAUTHORIZATION  the seller removed the app: noted on the shop's account (`tiktokShopDelivery`).
 *     Every other type is acknowledged and dropped.
 *     The customer is the CONVERSATION: `conversation_id` is what a reply is sent to, so it is the handle kept.
 *   · OUT: text only (api.ts `sendTikTokShopText`), per business, with its own grant and shop cipher (main.ts).
 */
type J = Record<string, unknown>;
const obj = (v: unknown): J => (typeof v === 'object' && v !== null ? v as J : {});
const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const idOf = (v: unknown): string | null => {
  const s = typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : str(v);
  return s && /^[0-9A-Za-z_-]{1,64}$/.test(s) ? s : null;
};

export const TIKTOK_SHOP_NEW_MESSAGE = 14;
export const TIKTOK_SHOP_DEAUTHORIZED = 6;

/** The words of a TEXT message: its content is a JSON string holding `content`. */
function textOf(content: unknown): string | null {
  if (typeof content !== 'string') return str(obj(content)['content']);
  try { return str(obj(JSON.parse(content))['content']); } catch { return null; }
}

/** One delivery → the canonical events (none, or one). Never throws. */
export function parseTikTokShopWebhook(payload: unknown): ChannelEvent[] {
  try {
    const body = obj(payload);
    if (body['type'] !== TIKTOK_SHOP_NEW_MESSAGE) return [];
    const shop = idOf(body['shop_id']);
    const d = obj(body['data']);
    const id = idOf(d['message_id']); const conversation = idOf(d['conversation_id']);
    if (!shop || !id || !conversation) return [];
    if (d['is_visible'] === false) return [];
    const role = (str(obj(d['sender'])['role']) ?? '').toUpperCase();
    const type = (str(d['type']) ?? 'unknown').toLowerCase();
    const text = type === 'text' ? textOf(d['content']) : null;
    const at = typeof d['create_time'] === 'number' && d['create_time'] > 0 ? new Date(d['create_time'] * 1000) : new Date();
    if (role === 'SHOP' || role === 'CUSTOMER_SERVICE') {
      return [{
        kind: 'echo', eventId: `tts:${id}`, dedupKey: `echo:tts:${id}`, waId: conversation, phoneNumberId: shop,
        occurredAt: at, text, received: type, appId: null,
      }];
    }
    if (role !== 'BUYER') return [];
    return [{
      kind: 'message',
      eventId: `tts:${id}`, dedupKey: `tts:${id}`,
      waId: conversation,
      profileName: null,
      phoneNumberId: shop,
      occurredAt: at,
      messageType: type === 'text' && text !== null ? 'text' : 'unsupported',
      received: type,
      text,
      mediaId: null,
    }];
  } catch {
    return [];
  }
}

/** What a delivery says about the SHOP itself, read before any tenant is known: whether the seller removed the app. */
export function tiktokShopDelivery(payload: unknown): { readonly shopId: string; readonly deauthorized: boolean; readonly at: number | null } | null {
  try {
    const body = obj(payload);
    const shopId = idOf(body['shop_id']);
    if (!shopId) return null;
    // When TikTok Shop says it happened (epoch seconds): a removal older than the shop's current connection (a retry
    // or a replay after the seller connected again) changes nothing. No time, nothing is noted.
    const ts = typeof body['timestamp'] === 'number' && Number.isFinite(body['timestamp']) && body['timestamp'] > 0 ? Math.floor(body['timestamp']) : null;
    return { shopId, deauthorized: body['type'] === TIKTOK_SHOP_DEAUTHORIZED, at: ts };
  } catch {
    return null;
  }
}

/** The ingress side: the app's own key and secret check every delivery; it sends nothing (each business sends with its own). */
export function tiktokShopIngressAdapter(app: Pick<TikTokShopApp, 'appKey' | 'appSecret'>): ChannelAdapter {
  return {
    kind: 'tiktok_shop', provider: 'tiktok_shop',
    verifyWebhook: (raw, header) => tiktokShopSignatureValid(raw, header, app),
    parseWebhook: parseTikTokShopWebhook,
    sendText: async () => ({ ok: false, retryable: false, error: 'tiktok_shop: the webhook adapter sends nothing' }),
  };
}

/**
 * One business's sending side: its shop's cipher and a way to its access token (renewed before it ends, kept whole —
 * main.ts). A token TikTok Shop calls dead is reported once (`onDead`), so the page asks the owner to connect again.
 */
export function tiktokShopSendAdapter(cfg: {
  readonly app: TikTokShopApp;
  readonly shopCipher: string;
  readonly accessToken: () => Promise<{ readonly token: string } | { readonly token: null; readonly retryable: boolean }>;
  readonly onDead: () => Promise<void>;
  readonly fetchImpl: TikTokShopFetch;
}): ChannelAdapter {
  return {
    kind: 'tiktok_shop', provider: 'tiktok_shop',
    verifyWebhook: () => false,
    parseWebhook: () => [],
    sendText: async (to: string, body: string): Promise<SendResult> => {
      const access = await cfg.accessToken();
      if (access.token === null) return { ok: false, retryable: access.retryable, error: access.retryable ? 'tiktok_shop: the grant could not be renewed now' : 'tiktok_shop: the grant no longer opens or renews' };
      const r = await sendTikTokShopText(cfg.app, cfg.fetchImpl, { accessToken: access.token, shopCipher: cfg.shopCipher, conversationId: to, body });
      if (r.ok) return { ok: true, providerMessageId: `tts:${r.messageId}` };
      if (r.dead) await cfg.onDead().catch(() => undefined);
      return { ok: false, retryable: r.retryable, error: r.error, ...(r.uncertain ? { uncertain: true } : {}) };
    },
  };
}
