import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { discloseFirst } from './disclose-first.js';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { FakeAnalyzer, FakeReplyWriter } from '../pipeline/fakes.js';
import { TIKTOK_SHOP_APP, tiktokShopFake, tiktokShopDelivery, buyerSays } from '../channels/tiktok-shop-fake.js';

/**
 * Rule 201 (0290) — TIKTOK SHOP CUSTOMER CHAT, end to end in the production composition (docs/guides/TIKTOK-CHANNEL.md,
 * surface B), with TikTok Shop a recorded fake of its documented answers. A business's own shop: a customer's message is
 * answered through the one queue, turn and send gate, from the shop's own grant and cipher, into the same conversation;
 * the seller typing in Seller Center takes the conversation; a grant near its end is renewed first; a dead one is marked
 * and nothing more goes; the seller removing the app is noted on the shop; an unsigned delivery is refused.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const A = `71720000-0000-4000-8000-${RUN}0001`;
const SHOP = `7495${RUN.replace(/[^0-9]/g, '2').padEnd(8, '2')}0001`;
const CIPHER = `ROW_${RUN}`;
const KEY_HEX = 'f'.repeat(64);
type Tx = import('../../src/db/client.js').Tx;

d('0290 · TikTok Shop customer chat, in the production composition (requires DATABASE_URL)', { timeout: 240_000 }, () => {
  let prod: Awaited<ReturnType<typeof import('../../src/main.js')['buildProduction']>>;
  const tts = tiktokShopFake();
  tts.shops([{ id: SHOP, cipher: CIPHER, name: 'Westlake Canvas', region: 'GB' }]);
  const analyzer = new FakeAnalyzer();
  analyzer.next = {
    language: { detected: 'en', replyIn: 'en' },
    intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
    recommendedPhase: 'clarification',
  };
  const replyWriter = new FakeReplyWriter();
  replyWriter.replies = ['Yes, it ships tomorrow from our London studio.'];
  let conv = 0;
  const C = () => `${RUN}${String(++conv).padStart(4, '0')}`;

  const q = async <T>(fn: (tx: Tx) => Promise<T>) => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(prod.db, A as never, fn);
  };
  const until = async <T>(probe: () => Promise<T | undefined>, what: string, ms = 60_000): Promise<T> => {
    const end = Date.now() + ms;
    for (;;) {
      const v = await probe();
      if (v !== undefined) return v;
      if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
      await new Promise((r) => setTimeout(r, 200));
    }
  };
  const deliver = (type: number, data: Record<string, unknown>, o: { secret?: string; shopId?: string; at?: number } = {}) => {
    const app = o.secret ? { ...TIKTOK_SHOP_APP, appSecret: o.secret } : TIKTOK_SHOP_APP;
    const dl = tiktokShopDelivery(app, type, o.shopId ?? SHOP, data, o.at);
    return prod.app.inject({ method: 'POST', url: '/webhook/tiktok-shop', headers: { 'content-type': 'application/json', authorization: dl.signature }, payload: dl.body });
  };
  const said = (text: string) => q((tx) => sql<{ n: number }>`select count(*)::int as n from messages m join conversations c on c.id = m.conversation_id
    where c.channel = 'tiktok_shop' and m.direction = 'inbound' and m.text_content = ${text}`.execute(tx).then((r) => r.rows[0]!.n));
  const account = () => q(async (tx) => (await import('../../src/db/tiktokShopAccounts.js')).liveTikTokShopAccount(tx, A as never));
  const sentTo = (c: string) => tts.sent.filter((s) => s.conversation === c);
  const refusals = (c: string) => q((tx) => sql<{ reason: string }>`select om.cancel_reason as reason from outbound_messages om
    join conversations cv on cv.id = om.conversation_id join client_channels cc on cc.client_id = cv.client_id and cc.channel = 'tiktok_shop'
    where cc.channel_user_id = ${c} and om.status = 'canceled'`.execute(tx).then((r) => r.rows.map((x) => x.reason.replace(/^canceled: /, ''))));

  beforeAll(async () => {
    const { buildProduction } = await import('../../src/main.js');
    const { whatsappSimulator } = await import('../../src/channels/whatsapp/simulator.js');
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { connectTikTokShopAccount, linkTikTokShopCredential } = await import('../../src/db/tiktokShopAccounts.js');
    const { exchangeTikTokShopCode, packTikTokShopGrant } = await import('../../src/channels/tiktok_shop/api.js');
    const { encryptSecret, credentialFingerprint, deriveKey } = await import('../../src/security/credentials.js');
    const sim = whatsappSimulator([], { tag: `tts${RUN}` });
    const setup = createDb(DATABASE_URL!);
    // The shop's grant, as the connect would have kept it (the connect itself: tiktok-shop-connect.test.ts).
    const t = await exchangeTikTokShopCode(TIKTOK_SHOP_APP, tts.code(), tts.fetch);
    if (!t.ok) throw new Error('fixture: the fake refused the code');
    const packed = packTikTokShopGrant(t.grant);
    await withTenantTx(setup, A as never, async (tx) => {
      await sql`insert into businesses (id, name, engine, batch_debounce_ms, batch_max_window_ms) values (${A}, 'Westlake TikTok Shop', 'service', 300, 1000)`.execute(tx);
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine)
                values (${A}, 'whatsapp', ${sim.phoneNumberId}, 'sim-test', 'service')`.execute(tx);
      for (const cap of ['greet', 'qualify', 'recommend', 'quote', 'negotiate', 'follow_up']) {
        await sql`insert into autonomy_policy (business_id, capability, mode) values (${A}, ${cap}, 'auto')
                  on conflict (business_id, capability) do update set mode = 'auto'`.execute(tx);
      }
      await sql`insert into assistants (business_id, name, is_default) values (${A}, 'Nomi', true)`.execute(tx);
      await sql`insert into onboarding_state (business_id, assistant_named_at) values (${A}, now())
                on conflict (business_id) do update set assistant_named_at = now()`.execute(tx);
      const saved = await connectTikTokShopAccount(tx, A as never, { shopId: SHOP, shopCipher: CIPHER, shopName: 'Westlake Canvas', region: 'GB', openId: t.openId,
        ciphertext: encryptSecret(packed, deriveKey(KEY_HEX)), fingerprint: credentialFingerprint(packed), scopes: t.scopes.join(','), by: 'owner' });
      if (!saved.ok) throw new Error('fixture');
      expect(await linkTikTokShopCredential(tx, A as never, { accountId: saved.id, shopId: SHOP, actor: 'owner' })).toBe('linked');
    });
    await setup.destroy();
    await discloseFirst(A);   // rule 149: these tests read the operator's disclose_first mode
    process.env['PILOT_BUSINESS_ID'] = A;
    prod = await buildProduction({
      provider: 'meta', DATABASE_URL: DATABASE_URL!, ANTHROPIC_API_KEY: 'test-key-not-real-just-shape-valid',
      META_WHATSAPP_ACCESS_TOKEN: 'meta-token-not-real-shape-ok', META_WHATSAPP_PHONE_NUMBER_ID: '123456789012345',
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: '987654321098765', META_APP_SECRET: 'meta-app-secret-not-real', META_GRAPH_API_VERSION: 'v23.0',
      WEBHOOK_VERIFY_TOKEN: 'tts-verify-token-xxx', CREDENTIAL_KEY: KEY_HEX, PORT: 0,
    }, {
      adapter: sim.adapter, logger: false, models: { analyzer, replyWriter }, autonomyReleased: () => true,
      tiktokShop: { app: TIKTOK_SHOP_APP, fetch: tts.fetch }, echoSettleSeconds: 1,
    });
  }, 60_000);
  afterAll(async () => {
    if (prod) {
      const { QUEUES } = await import('../../src/queue/boss.js');
      await until(async () => ((await sql<{ n: number }>`select count(*)::int as n from pgboss.job where name in (${QUEUES.inbound}, ${QUEUES.outbound}, ${QUEUES.notify}, ${QUEUES.echo})
        and data->>'businessId' = ${A} and state in ('created', 'retry', 'active')`.execute(prod.db)).rows[0]!.n === 0 ? true : undefined), 'this test\'s jobs');
    }
    await prod?.close();
  }, 90_000);

  it('a delivery not signed with the app\'s secret is refused before it is read', async () => {
    expect((await deliver(14, buyerSays({ conversation: C(), text: 'hello' }), { secret: 'not-the-app-secret' })).statusCode).toBe(401);
  });

  it('A CUSTOMER WRITES: answered through the one turn and send gate, with the shop\'s cipher, into the same conversation', async () => {
    const c = C();
    expect((await deliver(14, buyerSays({ conversation: c, text: 'Does the tote ship tomorrow?' }))).statusCode).toBe(200);
    await until(async () => ((await said('Does the tote ship tomorrow?')) === 1 ? true : undefined), 'the message, recorded');
    const reply = await until(async () => sentTo(c)[0], 'the answer, to the conversation');
    expect(reply.cipher).toBe(CIPHER);
    expect(reply.body).toContain('ships tomorrow');
    expect(tts.badSigns()).toBe(0);
    const ids = await until(async () => {
      const got = await q((tx) => sql<{ id: string }>`select provider_message_id as id from outbound_messages where provider_message_id like 'tts:%'`.execute(tx).then((r) => r.rows.map((x) => x.id)));
      return got.includes(`tts:${reply.messageId}`) ? got : undefined;
    }, 'the id TikTok Shop gave, recorded');
    expect(ids).toContain(`tts:${reply.messageId}`);
  });

  it('THE SAME DELIVERY TWICE (TikTok Shop retries) is one message', async () => {
    const c = C();
    const data = buyerSays({ conversation: c, text: 'Is it waterproof?' });
    await deliver(14, data);
    await deliver(14, data);
    await until(async () => sentTo(c)[0], 'the answer');
    await new Promise((r) => setTimeout(r, 800));
    expect(await said('Is it waterproof?')).toBe(1);
  });

  it('THE SELLER TYPES IN SELLER CENTER: the conversation passes to them, the assistant says nothing more', async () => {
    const c = C();
    await deliver(14, buyerSays({ conversation: c, text: 'Do you have it in green?' }));
    await until(async () => sentTo(c)[0], 'the first answer');
    const before = sentTo(c).length;
    // our own message, as TikTok Shop echoes it (the id we recorded), changes nothing
    await deliver(14, buyerSays({ conversation: c, text: sentTo(c)[0]!.body, role: 'SHOP', id: sentTo(c)[0]!.messageId }));
    // the seller, in Seller Center
    await deliver(14, buyerSays({ conversation: c, text: 'Green is back next week.', role: 'CUSTOMER_SERVICE' }));
    await until(async () => q((tx) => sql<{ n: number }>`select count(*)::int as n from conversation_events e join conversations cv on cv.id = e.conversation_id
      join client_channels cc on cc.client_id = cv.client_id where cc.channel = 'tiktok_shop' and cc.channel_user_id = ${c} and e.type = 'owner_replied_elsewhere'`
      .execute(tx).then((r) => (r.rows[0]!.n === 1 ? true : undefined))), 'the seller\'s reply, recorded once');
    await deliver(14, buyerSays({ conversation: c, text: 'Great, thanks' }));
    await until(async () => ((await said('Great, thanks')) === 1 ? true : undefined), 'the next message, recorded');
    await new Promise((r) => setTimeout(r, 1500));
    expect(sentTo(c).length, 'nothing more from the assistant').toBe(before);
  });

  it('A PHOTO IS NAMED AND HANDED TO A PERSON, never opened; nothing is sent', async () => {
    const c = C();
    await deliver(14, buyerSays({ conversation: c, type: 'IMAGE' }));
    await until(async () => q((tx) => sql<{ held: string | null }>`select cv.assigned_to as held from conversations cv join client_channels cc on cc.client_id = cv.client_id
      where cc.channel = 'tiktok_shop' and cc.channel_user_id = ${c}`.execute(tx).then((r) => (r.rows[0]?.held ? true : undefined))), 'handed to a person');
    await new Promise((r) => setTimeout(r, 1000));
    expect(sentTo(c)).toEqual([]);
  });

  it('A GRANT NEAR ITS END is renewed before the send and kept; a dead one is marked and nothing more goes from it', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { openTikTokShopGrant, packTikTokShopGrant } = await import('../../src/channels/tiktok_shop/api.js');
    const { decryptSecret, encryptSecret, credentialFingerprint, deriveKey } = await import('../../src/security/credentials.js');
    const { rotateTikTokShopGrant } = await import('../../src/db/tiktokShopAccounts.js');
    const acct = (await account())!;
    const g = openTikTokShopGrant(decryptSecret(acct.ciphertext, deriveKey(KEY_HEX)).plain)!;
    const ending = packTikTokShopGrant({ ...g, ae: Date.now() + 60_000 });   // a minute left: under the ten-minute margin
    await withTenantTx(prod.db, A as never, (tx) => rotateTikTokShopGrant(tx, acct.id, encryptSecret(ending, deriveKey(KEY_HEX)), credentialFingerprint(ending)));
    const refreshesBefore = tts.refreshes();
    const c = C();
    await deliver(14, buyerSays({ conversation: c, text: 'Any discount?' }));
    await until(async () => sentTo(c)[0], 'the answer, after a renewal');
    expect(tts.refreshes()).toBe(refreshesBefore + 1);
    const kept = openTikTokShopGrant(decryptSecret((await account())!.ciphertext, deriveKey(KEY_HEX)).plain)!;
    expect(kept.a).not.toBe(g.a);

    tts.killAll();
    const c2 = C();
    await deliver(14, buyerSays({ conversation: c2, text: 'Hello again' }));
    await until(async () => ((await account())?.needsAttention === 'revoked' ? true : undefined), 'the grant, marked');
    const c3 = C();
    await deliver(14, buyerSays({ conversation: c3, text: 'Anyone there?' }));
    await until(async () => ((await refusals(c3)).length > 0 ? true : undefined), 'the next reply, refused');
    expect(await refusals(c3)).toEqual(['channel_unavailable']);
    expect(sentTo(c2).concat(sentTo(c3))).toEqual([]);
  });

  it('THE SELLER REMOVES THE APP (SELLER_DEAUTHORIZATION): noted on the shop; unsigned, it changes nothing', async () => {
    expect((await deliver(6, {}, { secret: 'forged' })).statusCode).toBe(401);
    // a removal from before this connection (retried or replayed after the seller connected again) changes nothing
    const nowS = Math.floor(Date.now() / 1000);
    await q((tx) => sql`update tiktok_shop_accounts set needs_attention_at = null, last_error = null where shop_id = ${SHOP} and archived_at is null`.execute(tx));
    expect((await deliver(6, {}, { at: nowS - 86_400 })).statusCode).toBe(200);
    await new Promise((r) => setTimeout(r, 300));
    expect((await account())?.needsAttention).toBeNull();
    expect((await deliver(6, {})).statusCode).toBe(200);
    await until(async () => ((await account())?.needsAttention === 'removed' ? true : undefined), 'the shop, noted as removed');
  });

  it('A DELIVERY FOR A SHOP NOBODY CONNECTED is acknowledged and dropped', async () => {
    const r = await deliver(14, buyerSays({ conversation: C(), text: 'stray message' }), { shopId: '7495999999999999999' });
    expect(r.statusCode).toBe(200);
    await new Promise((res) => setTimeout(res, 800));
    expect(await said('stray message')).toBe(0);
  });
});
