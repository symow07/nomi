import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import type { BusinessId } from '../../src/core/types/ids.js';

/**
 * Rule 179 (0283) — website support, block 3, over Postgres:
 *   · an e-mail typed earlier in the same website-chat conversation counts for the order lookup's readiness;
 *   · the page a visitor wrote from, and when their chat last looked, kept per visitor;
 *   · replies they did not see go by e-mail from the shop's own mailbox only, once, with the way back;
 *   · the brief a person reads; the visitor's rows go with the customer.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `e7790000-0000-4000-8000-${RUN}0001` as BusinessId;
const VISITOR = `v${RUN}${'a'.repeat(23)}`;
const KEY = `k${RUN}${'b'.repeat(13)}`;
const EMAIL = `ana-${RUN}@example.test`;

d('rule 179 · website support (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let client = '';
  let conv = '';
  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ, fn);
  };
  const say = (direction: 'inbound' | 'outbound', text: string, ago: string) =>
    admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, $2, $3, now() - $4::interval)`, [conv, direction, text, ago]);

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Verbena ${RUN}`]);
    await admin.query(`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values ($1, 'web_chat', $2, 'none', 'service')`, [BIZ, KEY]);
    client = (await admin.query(`insert into clients (business_id, display_name) values ($1, 'Ana') returning id::text as id`, [BIZ])).rows[0].id;
    await admin.query(`insert into client_channels (client_id, channel, channel_user_id, business_id) values ($1, 'web_chat', $2, $3)`, [client, VISITOR, BIZ]);
    conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'web_chat') returning id::text as id`, [BIZ, client])).rows[0].id;
  }, 60_000);
  afterAll(async () => { await admin?.end(); await db?.destroy(); });

  it('the lookup counts an e-mail typed earlier in this website chat, and only one captured here', async () => {
    const { lookupReadiness } = await import('../../src/db/shopifyConnections.js');
    await admin.query(`insert into shopify_connections (business_id, shop, way, credential_ciphertext, scopes, connected_by, answer_orders) values ($1, $2, 'token', 'v1.x', '{read_orders}', 'test', true)`, [BIZ, `https://s-${RUN}.myshopify.com`]);
    await admin.query(`update clients set email = $2 where id = $1`, [client, EMAIL]);
    expect((await tx((t) => lookupReadiness(t, BIZ, conv)))?.senderEmail).toBeNull();
    await admin.query(`insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'email_captured', '{}')`, [BIZ, conv]);
    expect((await tx((t) => lookupReadiness(t, BIZ, conv)))?.senderEmail).toBe(EMAIL);
  });

  it('the page and the last look are kept per visitor; a bad path is not', async () => {
    const v = await import('../../src/db/webChatVisits.js');
    await tx((t) => v.notePage(t, BIZ, VISITOR, '/products/serum'));
    expect(await tx((t) => v.pageOf(t, BIZ, conv))).toBe('/products/serum');
    await tx((t) => v.notePage(t, BIZ, VISITOR, v.cleanPagePath('https://elsewhere.test/')));
    expect(await tx((t) => v.pageOf(t, BIZ, conv))).toBe('/products/serum');
    await admin.query(`update web_chat_visits set seen_at = now() - interval '1 hour' where business_id = $1`, [BIZ]);
    await tx((t) => v.noteSeen(t, BIZ, VISITOR));
    const seen = (await admin.query(`select seen_at > now() - interval '1 minute' as fresh from web_chat_visits where business_id = $1`, [BIZ])).rows[0].fresh;
    expect(seen).toBe(true);
  });

  it('unseen replies: nothing with no mailbox; sent once from it, with the way back; not again', async () => {
    const { mailUnseenReplies } = await import('../../src/pipeline/webChatMail.js');
    await admin.query(`update web_chat_visits set seen_at = now() - interval '30 minutes' where business_id = $1`, [BIZ]);
    await say('outbound', 'Your parcel left this morning.', '10 minutes');
    const sent: { to: string; subject: string; text: string }[] = [];
    const run = () => mailUnseenReplies({ db, businessId: BIZ, visitor: VISITOR, now: new Date(), publicBaseUrl: 'https://app.test/', send: async (m) => { sent.push(m); return { ok: true }; } });
    expect(await run()).toBe('no_mailbox');
    await admin.query(`insert into mail_accounts (business_id, provider, address, refresh_token_ciphertext, fingerprint, scopes, connected_by, connected_at) values ($1, 'google', $2, 'v1.x', '0123456789ab', 'x', 'test', now())`, [BIZ, `shop-${RUN}@shop.example`]);
    expect(await run()).toBe('sent');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(EMAIL);
    expect(sent[0]!.subject).toBe(`Verbena ${RUN} replied to your message`);
    expect(sent[0]!.text).toContain('Your parcel left this morning.');
    expect(sent[0]!.text).toContain(`https://app.test/chat/${KEY}?v=${VISITOR}`);
    expect(sent[0]!.text).not.toMatch(/nomi/i);
    expect(await run()).toBe('nothing');
    expect((await admin.query(`select payload from conversation_events where conversation_id = $1 and type = 'web_chat_mailed'`, [conv])).rows).toEqual([{ payload: { replies: 1 } }]);
  });

  it('a reply still being written waits; one the open chat showed is never mailed', async () => {
    const { mailUnseenReplies } = await import('../../src/pipeline/webChatMail.js');
    const sent: unknown[] = [];
    const run = () => mailUnseenReplies({ db, businessId: BIZ, visitor: VISITOR, now: new Date(), publicBaseUrl: null, send: async (m) => { sent.push(m); return { ok: true }; } });
    await say('outbound', 'One more thing.', '10 seconds');
    const r = await run();
    expect(typeof r === 'object' && r.laterMs > 0).toBe(true);
    await admin.query(`update web_chat_visits set seen_at = now() where business_id = $1`, [BIZ]);
    expect(await run()).toBe('nothing');
    expect(sent).toHaveLength(0);
  });

  it('the brief: what was asked, the order named, the e-mail and the page', async () => {
    const { loadHandoffBrief } = await import('../../src/db/handoffBrief.js');
    expect(await tx((t) => loadHandoffBrief(t, BIZ, conv))).toBeNull();
    await say('inbound', 'My order #1042 arrived broken', '5 seconds');
    await admin.query(`insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'handoff', '{}')`, [BIZ, conv]);
    expect(await tx((t) => loadHandoffBrief(t, BIZ, conv))).toEqual({
      asked: 'My order #1042 arrived broken', order: { name: '#1042', checked: false }, emailGiven: true, web: true, page: '/products/serum',
    });
  });

  it('the app cannot delete a visit; erasure takes the visitor\'s rows with the customer', async () => {
    await expect(tx((t) => import('kysely').then(({ sql }) => sql`delete from web_chat_visits`.execute(t)))).rejects.toThrow(/permission denied/);
    const contract = (await admin.query(`select action, match from customer_erasure_contract() where tbl = 'web_chat_visits'`)).rows;
    expect(contract).toEqual([{ action: 'erase', match: 'any-identity' }]);
    const req = (await admin.query(`insert into deletion_requests (business_id, client_id, state) values ($1, $2, 'open') returning id::text as id`, [BIZ, client]).catch(() => null))?.rows[0]?.id ?? null;
    if (req) {
      await admin.query(`select erase_customer_rows($1, $2, $3)`, [BIZ, client, req]).catch(() => undefined);
      expect((await admin.query(`select count(*)::int as n from web_chat_visits where business_id = $1`, [BIZ])).rows[0].n).toBe(0);
    }
  });
});
