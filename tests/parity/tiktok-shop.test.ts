import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  authorizedTikTokShops, exchangeTikTokShopCode, openTikTokShopGrant, packTikTokShopGrant, refreshTikTokShopGrant, sendTikTokShopText,
  tiktokShopAppFrom, tiktokShopAuthorizeUrl, tiktokShopSign, tiktokShopSignatureValid, TIKTOK_SHOP_TEXT_MAX,
} from '../../src/channels/tiktok_shop/api.js';
import { parseTikTokShopWebhook, tiktokShopDelivery, tiktokShopSendAdapter } from '../../src/channels/tiktok_shop/messaging.js';
import { CHANNEL_REGISTRY, mayInitiate } from '../../src/core/channel/registry.js';
import { TIKTOK_SHOP_APP, tiktokShopFake, tiktokShopDelivery as signed, buyerSays } from '../channels/tiktok-shop-fake.js';

/**
 * Rule 201 (0290) — TIKTOK SHOP CHAT (docs/guides/TIKTOK-CHANNEL.md, surface B; the owner, 2026-12-16). Built against
 * TikTok Shop's documented answers (tests/channels/tiktok-shop-fake.ts); nothing has met TikTok Shop.
 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const NOW = Date.parse('2026-12-16T12:00:00Z');
const SHOP = '7495000000000000001';

describe('rule 201 · the webhook is TikTok Shop\'s, or nothing', () => {
  it('a delivery signed with the app key and secret is accepted; tampered, unsigned or signed by another secret is not', () => {
    const d = signed(TIKTOK_SHOP_APP, 14, SHOP, buyerSays({ conversation: '710688832392260838', text: 'Is the blue one in stock?' }));
    expect(tiktokShopSignatureValid(d.body, d.signature, TIKTOK_SHOP_APP)).toBe(true);
    expect(tiktokShopSignatureValid(d.body.replace('blue', 'red'), d.signature, TIKTOK_SHOP_APP)).toBe(false);
    expect(tiktokShopSignatureValid(d.body, undefined, TIKTOK_SHOP_APP)).toBe(false);
    expect(tiktokShopSignatureValid(d.body, d.signature, { ...TIKTOK_SHOP_APP, appSecret: 'another-secret-entirely' })).toBe(false);
    expect(tiktokShopSignatureValid(d.body, d.signature, { ...TIKTOK_SHOP_APP, appKey: 'another-key' })).toBe(false);
    expect(tiktokShopSignatureValid(d.body, 'Bearer zz', TIKTOK_SHOP_APP)).toBe(false);
  });
});

describe('rule 201 · what a delivery becomes', () => {
  const parse = (type: number, data: Record<string, unknown>) => parseTikTokShopWebhook(JSON.parse(signed(TIKTOK_SHOP_APP, type, SHOP, data).body));
  it('a buyer\'s text is a message: the conversation is the handle, the shop the tenant', () => {
    const [e] = parse(14, buyerSays({ conversation: 'conv-1', text: 'Is the blue one in stock?', id: '722323407926368819', at: 1_681_790_246 }));
    expect(e).toMatchObject({ kind: 'message', waId: 'conv-1', phoneNumberId: SHOP, messageType: 'text', received: 'text',
      text: 'Is the blue one in stock?', mediaId: null, eventId: 'tts:722323407926368819', dedupKey: 'tts:722323407926368819' });
    expect(e!.occurredAt.getTime()).toBe(1_681_790_246_000);
  });
  it('a picture, a product card or an order card is NAMED and handed to a person, never opened', () => {
    for (const type of ['IMAGE', 'PRODUCT_CARD', 'ORDER_CARD', 'VIDEO']) {
      const [e] = parse(14, buyerSays({ conversation: 'c', type }));
      expect(e, type).toMatchObject({ kind: 'message', messageType: 'unsupported', received: type.toLowerCase(), text: null, mediaId: null });
    }
  });
  it('the shop\'s own answers are echoes; TikTok\'s notices and automatic replies are dropped; a hidden message too', () => {
    for (const role of ['SHOP', 'CUSTOMER_SERVICE']) {
      const [e] = parse(14, buyerSays({ conversation: 'c', text: 'Yes, in stock', role, id: '9001' }));
      expect(e, role).toMatchObject({ kind: 'echo', waId: 'c', phoneNumberId: SHOP, text: 'Yes, in stock', appId: null, eventId: 'tts:9001', dedupKey: 'echo:tts:9001' });
    }
    for (const role of ['SYSTEM', 'ROBOT', '']) expect(parse(14, buyerSays({ conversation: 'c', text: 'x', role })), role).toEqual([]);
    expect(parse(14, buyerSays({ conversation: 'c', text: 'x', visible: false }))).toEqual([]);
  });
  it('every other event is nothing; the seller removing the app is noted on the shop; malformed is nothing, never a throw', () => {
    for (const type of [1, 13, 33, 6]) expect(parse(type, buyerSays({ conversation: 'c', text: 'x' })), String(type)).toEqual([]);
    expect(tiktokShopDelivery(JSON.parse(signed(TIKTOK_SHOP_APP, 6, SHOP, {}, 1_800_000_000).body))).toEqual({ shopId: SHOP, deauthorized: true, at: 1_800_000_000 });
    expect(tiktokShopDelivery(JSON.parse(signed(TIKTOK_SHOP_APP, 14, SHOP, {}, 1_800_000_000).body))).toEqual({ shopId: SHOP, deauthorized: false, at: 1_800_000_000 });
    // no time given: nothing can be weighed against the connection, so the caller notes nothing
    expect(tiktokShopDelivery({ type: 6, shop_id: SHOP })?.at).toBeNull();
    expect(parseTikTokShopWebhook({ type: 14, shop_id: SHOP, data: { conversation_id: 'c', message_id: '1', type: 'TEXT', content: '{not json', sender: { role: 'BUYER' } } }))
      .toMatchObject([{ messageType: 'unsupported', text: null }]);
    expect(parseTikTokShopWebhook(null)).toEqual([]);
    expect(parseTikTokShopWebhook({ type: 14, shop_id: '../x', data: buyerSays({ conversation: 'c', text: 'x' }) })).toEqual([]);
  });
});

describe('rule 201 · the registry', () => {
  it('never writes first, no window found, no delivery receipts', () => {
    expect(CHANNEL_REGISTRY.tiktok_shop).toMatchObject({ availableHere: true, coldInitiate: 'never', replyWindowHours: null, deliveryReceipts: false });
    expect(mayInitiate('tiktok_shop', new Set())).toMatchObject({ ok: false });
  });
});

describe('rule 201 · signing in, the shop, renewing, sending (against the fake)', () => {
  it('the app is all three or nothing, and its link must be TikTok Shop\'s own', () => {
    const env = { TIKTOK_SHOP_APP_KEY: TIKTOK_SHOP_APP.appKey, TIKTOK_SHOP_APP_SECRET: TIKTOK_SHOP_APP.appSecret, TIKTOK_SHOP_AUTH_URL: TIKTOK_SHOP_APP.authUrl };
    expect(tiktokShopAppFrom(env)).toEqual(TIKTOK_SHOP_APP);
    expect(tiktokShopAppFrom({ ...env, TIKTOK_SHOP_AUTH_URL: 'https://services.us.tiktokshop.com/open/authorize?service_id=1' })).not.toBeNull();
    expect(tiktokShopAppFrom({ ...env, TIKTOK_SHOP_AUTH_URL: 'https://evil.example/open/authorize' })).toBeNull();
    expect(tiktokShopAppFrom({ ...env, TIKTOK_SHOP_AUTH_URL: 'http://services.tiktokshop.com/open/authorize' })).toBeNull();
    expect(tiktokShopAppFrom({ ...env, TIKTOK_SHOP_APP_SECRET: '' })).toBeNull();
  });
  it('the owner goes to TikTok Shop\'s own link, with the state', () => {
    const u = new URL(tiktokShopAuthorizeUrl(TIKTOK_SHOP_APP, 'the-nonce'));
    expect(u.origin).toBe('https://services.tiktokshop.com');
    expect(u.searchParams.get('state')).toBe('the-nonce');
    expect(u.searchParams.get('service_id')).toBe('7300000000000000002');
  });
  it('the signature: path, sorted query as name+value, body, wrapped in the secret; never the token or the sign itself', () => {
    const a = tiktokShopSign('/p', { b: '2', a: '1', sign: 'x', access_token: 'y' }, '{"k":1}', 's3cret');
    expect(a).toBe(tiktokShopSign('/p', { a: '1', b: '2' }, '{"k":1}', 's3cret'));
    expect(a).not.toBe(tiktokShopSign('/p', { a: '1', b: '2' }, '{"k":2}', 's3cret'));
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
  it('a code becomes one grant and a shop; renewed, a new access token; a reply goes to the conversation, signed, with the shop\'s cipher', async () => {
    const f = tiktokShopFake();
    const r = await exchangeTikTokShopCode(TIKTOK_SHOP_APP, f.code('ROW_seller9'), f.fetch, NOW);
    expect(r.ok && r.openId).toBe('ROW_seller9');
    if (!r.ok) throw new Error('fixture');
    expect(r.scopes).toContain('seller.customer_service');
    expect(r.grant.ae).toBeGreaterThan(Date.now());   // the end is a moment, read as one
    expect(openTikTokShopGrant(packTikTokShopGrant(r.grant))).toEqual(r.grant);
    const shops = await authorizedTikTokShops(TIKTOK_SHOP_APP, r.grant.a, f.fetch);
    expect(shops).toEqual({ ok: true, shops: [{ id: SHOP, cipher: 'ROW_cipher_A1', name: 'Westlake Canvas', region: 'GB' }] });
    const sent = await sendTikTokShopText(TIKTOK_SHOP_APP, f.fetch, { accessToken: r.grant.a, shopCipher: 'ROW_cipher_A1', conversationId: 'c-1', body: 'Yes, the blue one is in stock.' });
    expect(sent.ok).toBe(true);
    expect(f.sent).toMatchObject([{ cipher: 'ROW_cipher_A1', conversation: 'c-1', body: 'Yes, the blue one is in stock.' }]);
    expect(f.badSigns()).toBe(0);
    const renewed = await refreshTikTokShopGrant(TIKTOK_SHOP_APP, r.grant, f.fetch, NOW);
    expect(renewed.ok && renewed.grant.a).not.toBe(r.grant.a);
  });
  it('a refused code, and a dead token: refused, never TikTok\'s words; a reply too long or to no conversation never leaves', async () => {
    const f = tiktokShopFake();
    expect(await exchangeTikTokShopCode(TIKTOK_SHOP_APP, 'code-made-up', f.fetch)).toEqual({ ok: false, reason: 'rejected' });
    const r = await sendTikTokShopText(TIKTOK_SHOP_APP, f.fetch, { accessToken: 'TTP_not-issued', shopCipher: 'ROW_cipher_A1', conversationId: 'c-1', body: 'Hi' });
    expect(r).toMatchObject({ ok: false, dead: true, retryable: false });
    expect(JSON.stringify(r)).not.toContain('expired credentials');
    expect(await sendTikTokShopText(TIKTOK_SHOP_APP, f.fetch, { accessToken: 'x', shopCipher: 'c', conversationId: 'c-1', body: 'x'.repeat(TIKTOK_SHOP_TEXT_MAX + 1) }))
      .toMatchObject({ ok: false, retryable: false });
    expect(await sendTikTokShopText(TIKTOK_SHOP_APP, f.fetch, { accessToken: 'x', shopCipher: 'c', conversationId: '../shops', body: 'x' }))
      .toMatchObject({ ok: false, retryable: false });
    expect(f.sent).toEqual([]);
  });
  it('a dead token tells the shop once; a renewal TikTok Shop did not answer is retried, never marked', async () => {
    const f = tiktokShopFake();
    let told = 0;
    const a = tiktokShopSendAdapter({ app: TIKTOK_SHOP_APP, shopCipher: 'ROW_cipher_A1', fetchImpl: f.fetch, accessToken: async () => ({ token: 'TTP_not-issued' }), onDead: async () => { told++; } });
    expect(await a.sendText('c-1', 'Hi')).toMatchObject({ ok: false, retryable: false });
    expect(told).toBe(1);
    const b = tiktokShopSendAdapter({ app: TIKTOK_SHOP_APP, shopCipher: 'ROW_cipher_A1', fetchImpl: f.fetch, accessToken: async () => ({ token: null, retryable: true }), onDead: async () => { told++; } });
    expect(await b.sendText('c-1', 'Hi')).toMatchObject({ ok: false, retryable: true });
    expect(told).toBe(1);
  });
  it('a timeout is uncertain, never retried; code 0 naming no message is uncertain too', async () => {
    const args = { accessToken: 'at', shopCipher: 'c', conversationId: 'c', body: 'Hello' };
    expect(await sendTikTokShopText(TIKTOK_SHOP_APP, async () => { throw new DOMException('timeout', 'TimeoutError'); }, args))
      .toMatchObject({ ok: false, retryable: false, uncertain: true, dead: false });
    expect(await sendTikTokShopText(TIKTOK_SHOP_APP, async () => ({ status: 200, text: async () => JSON.stringify({ code: 0, data: {} }) }), args))
      .toMatchObject({ ok: false, retryable: false, uncertain: true });
  });
});

describe('rule 201 · the database and the boot', () => {
  const m = readFileSync(`${ROOT}migrations/0290_tiktok_shop.sql`, 'utf8');
  it('the channel on all six lists; one live shop per business and per shop; row security; no delete; no practice copy', () => {
    for (const c of ['conversations_channel_check', 'client_channels_channel_check', 'channel_sources_channel_check',
      'outbound_messages_channel_check', 'channel_credentials_channel_check', 'channels_kind_check']) {
      expect(m, c).toMatch(new RegExp(`add  constraint ${c}[\\s\\S]*?'tiktok','tiktok_shop'`));
    }
    expect(m).toContain('tiktok_shop_accounts_one_live on tiktok_shop_accounts (business_id) where archived_at is null');
    expect(m).toContain('tiktok_shop_accounts_shop_live on tiktok_shop_accounts (shop_id) where archived_at is null');
    expect(m).toContain('alter table tiktok_shop_accounts enable row level security');
    expect(m).toContain('revoke delete, truncate on tiktok_shop_accounts from nomi_app');
    expect(m).toContain('execute function practice_refuses()');
  });
  it('TikTok Shop is listed as a recipient and NOT named: the boot refuses its variables until the privacy line is read', async () => {
    const { OPTIONAL_RECIPIENTS, unnamedRecipientProblems } = await import('../../src/core/legal/recipients.js');
    expect(OPTIONAL_RECIPIENTS.find((r) => r.id === 'tiktokShop')).toMatchObject({ named: false });
    expect(unnamedRecipientProblems({ TIKTOK_SHOP_APP_KEY: 'x' }).join(' ')).toContain('TikTok Shop');
  });
});
