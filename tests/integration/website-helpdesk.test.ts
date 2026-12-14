import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import type { BusinessId } from '../../src/core/types/ids.js';

/**
 * Rule 182 (0284) — a website-chat hand-off also goes to the shop's helpdesk, over Postgres:
 *   · nothing without a helpdesk or the shop's own mailbox; then once per hand-off, with the signed reference;
 *   · a reply from the helpdesk's own domain, confirmed, with a good reference, is the team's reply in the chat
 *     (a waiting hand-off taken first); a forged one, or one the assistant holds again, writes nothing.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `e7820000-0000-4000-8000-${RUN}0001` as BusinessId;
const VISITOR = `v${RUN}${'c'.repeat(23)}`;
const KEY = `k${RUN}${'d'.repeat(13)}`;
const DESK = `support-${RUN}@verbena-${RUN}.zendesk.test`;

d('rule 182 · the helpdesk (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let conv = '';
  const kicked: string[] = [];
  const sign = async () => (await import('../../src/channels/email/helpdeskRef.js')).helpdeskSigner(Buffer.alloc(32, 3));

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Verbena ${RUN}`]);
    await admin.query(`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values ($1, 'web_chat', $2, 'none', 'service')`, [BIZ, KEY]);
    const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, 'Lena') returning id::text as id`, [BIZ])).rows[0].id;
    await admin.query(`insert into client_channels (client_id, channel, channel_user_id, business_id) values ($1, 'web_chat', $2, $3)`, [client, VISITOR, BIZ]);
    conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'web_chat') returning id::text as id`, [BIZ, client])).rows[0].id;
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'Where is my order #1042?', now() - interval '3 minutes')`, [conv]);
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'outbound', 'A person from our team will reply here.', now() - interval '2 minutes')`, [conv]);
    await admin.query(`insert into conversation_events (business_id, conversation_id, type, payload, created_at) values ($1, $2, 'handoff', '{}', now() - interval '2 minutes')`, [BIZ, conv]);
    await admin.query(`update conversations set assigned_to = 'unclaimed' where id = $1`, [conv]);
  }, 60_000);
  afterAll(async () => { await admin?.end(); await db?.destroy(); });

  it('out: nothing without a helpdesk or a mailbox; then once per hand-off, signed, from the shop's mailbox', async () => {
    const { sendHelpdeskCase } = await import('../../src/pipeline/helpdesk.js');
    const sent: { to: string; subject: string; text: string }[] = [];
    const run = async () => sendHelpdeskCase({ db, businessId: BIZ, conversationId: conv, sign: await sign(), send: async (m) => { sent.push(m); return { ok: true }; } });
    expect(await run()).toBe('nothing');
    await admin.query(`insert into web_chat_look (business_id, helpdesk) values ($1, $2)`, [BIZ, DESK]);
    expect(await run()).toBe('no_mailbox');
    await admin.query(`insert into mail_accounts (business_id, provider, address, refresh_token_ciphertext, fingerprint, scopes, connected_by, connected_at) values ($1, 'google', $2, 'v1.x', '0123456789ab', 'x', 'test', now())`, [BIZ, `shop-${RUN}@shop.example`]);
    expect(await run()).toBe('sent');
    expect(await run()).toBe('nothing');
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(DESK);
    expect(sent[0]!.subject).toMatch(/^Website chat: Lena \[#ws-[0-9a-f]{32}\.[0-9a-f]{16}\]$/);
    expect(sent[0]!.text).toContain('Where is my order #1042?');
    expect(sent[0]!.text).toContain(`Verbena ${RUN}:\nA person from our team will reply here.`);
    expect(sent[0]!.text).not.toContain(`shop-${RUN}`);
    const ev = (await admin.query(`select count(*)::int as n from conversation_events where conversation_id = $1 and type = 'helpdesk_sent'`, [conv])).rows[0].n;
    expect(ev).toBe(1);
  });

  it('back: forged or from elsewhere is ordinary mail; the helpdesk\'s reply takes the hand-off and goes to the chat', async () => {
    const { takeHelpdeskReply } = await import('../../src/pipeline/helpdesk.js');
    const { helpdeskRef } = await import('../../src/core/channel/helpdesk.js');
    const s = await sign();
    const ref = helpdeskRef(conv, s);
    const deps = { db, businessId: BIZ, sign: s, now: () => new Date(), kickDrive: async (_b: string, c: string) => { kicked.push(c); } };
    const reply = (from: string, subject: string, confirmed = true) =>
      takeHelpdeskReply(deps, { from, subject, confirmed, text: 'Your parcel left today.\n\nOn Mon, Verbena <x@y.z> wrote:\n> Where is my order?' });
    expect(await reply(`agent@elsewhere-${RUN}.test`, `Re: ${ref}`)).toBe('not_helpdesk');
    expect(await reply(DESK, `Re: ${ref}`, false)).toBe('not_helpdesk');
    expect(await reply(DESK, `Re: ${helpdeskRef(conv, (await import('../../src/channels/email/helpdeskRef.js')).helpdeskSigner(Buffer.alloc(32, 9)))}`)).toBe('not_helpdesk');
    expect((await admin.query(`select count(*)::int as n from outbound_messages where conversation_id = $1`, [conv])).rows[0].n).toBe(0);

    expect(await reply(`agent@verbena-${RUN}.zendesk.test`, `Re: Website chat: Lena ${ref}`)).toBe('shown');
    const row = (await admin.query(`select body, origin, channel from outbound_messages where conversation_id = $1`, [conv])).rows;
    expect(row).toEqual([{ body: 'Your parcel left today.', origin: 'owner', channel: 'web_chat' }]);
    expect((await admin.query(`select assigned_to from conversations where id = $1`, [conv])).rows[0].assigned_to).toBe('owner');
    expect(kicked).toEqual([conv]);
  });

  it('a conversation the assistant holds again gets nothing', async () => {
    const { takeHelpdeskReply } = await import('../../src/pipeline/helpdesk.js');
    const { helpdeskRef } = await import('../../src/core/channel/helpdesk.js');
    await admin.query(`update conversations set assigned_to = null where id = $1`, [conv]);
    const s = await sign();
    const r = await takeHelpdeskReply({ db, businessId: BIZ, sign: s, now: () => new Date(), kickDrive: async () => {} },
      { from: DESK, subject: `Re: ${helpdeskRef(conv, s)}`, confirmed: true, text: 'One more thing.' });
    expect(r).toBe('assistant_holds');
    expect((await admin.query(`select count(*)::int as n from outbound_messages where conversation_id = $1`, [conv])).rows[0].n).toBe(1);
  });
});
