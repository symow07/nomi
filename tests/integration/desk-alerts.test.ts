import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Jury fix C4 (0249) — THE DESK'S ALERTS, against real Postgres (the owner's Q3: "batched, respecting quiet hours, plus
 * one warning before the channel's window closes"; failed deliveries alert too):
 *
 *   · replies that waited ten minutes for the OK are ONE alert per workspace, saying how many; a fresh one waits;
 *   · a customer nobody answered whose channel's 24-hour window closes within three hours: one warning, once;
 *     e-mail has no such window;
 *   · a message that did not go: one alert;
 *   · each thing is told once; nothing is claimed inside the owner's quiet hours, and it is told when they end;
 *   · a sender set aside (C7) is never told of;
 *   · it leaves the owner's way (e-mail by default) and opens the Inbox's list, or the one conversation.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const id = (n: number) => `dda50000-0000-4000-8000-${RUN}${String(n).padStart(4, '0')}`;
const [DESK, QUIET] = [id(1), id(2)];
const BASE = 'https://app.example.test';

type Claim = { business_id: string; kind: string; n: number; conversation_id: string | null };

d('C4 · the desk’s batched alerts (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let admin: pg.Client;
  let app: pg.Client;
  let db: import('../../src/db/client.js').Db;
  const owner: Record<string, string> = {};
  const mail: { to: string; subject: string; text: string }[] = [];
  let closing = '';

  const workspace = async (biz: string, name: string) => {
    await admin.query(`insert into businesses (id, name, timezone, owner_locale) values ($1, $2, 'UTC', 'en')`, [biz, `${name} ${RUN}`]);
    owner[biz] = (await admin.query(`insert into people (business_id, name, is_owner) values ($1, 'Mona', true) returning id::text as id`, [biz])).rows[0].id;
    await admin.query(`insert into logins (business_id, person_id, email, password_hash) values ($1, $2, $3, 'scrypt$never-used')`,
      [biz, owner[biz], `owner-${name.toLowerCase()}-${RUN}@shop.example`]);
  };
  const conversation = async (biz: string, name: string, channel: string, lastInbound: string): Promise<string> => {
    const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, $2) returning id::text as id`, [biz, name])).rows[0].id;
    const conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, $3) returning id::text as id`,
      [biz, client, channel])).rows[0].id;
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'Hello?', now() - $2::interval)`,
      [conv, lastInbound]);
    return conv;
  };
  const draft = (biz: string, conv: string, age: string) => admin.query(
    `insert into drafts (business_id, conversation_id, capability, draft_text, status, created_at)
     values ($1, $2, 'quote', 'Waiting', 'pending', now() - $3::interval)`, [biz, conv, age]);
  const claim = async (): Promise<Claim[]> =>
    (await app.query<Claim>(`select business_id::text as business_id, kind, n, conversation_id::text as conversation_id from claim_desk_alerts()`))
      .rows.filter((r) => [DESK, QUIET].includes(r.business_id))
      .sort((a, b) => `${a.business_id}${a.kind}`.localeCompare(`${b.business_id}${b.kind}`));

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL }); await admin.connect();
    app = new pg.Client({ connectionString: DATABASE_URL }); await app.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await workspace(DESK, 'Desk');
    await workspace(QUIET, 'Quiet');
    // DESK: two replies waited fifteen minutes, one was written a minute ago.
    const a = await conversation(DESK, 'Amira', 'whatsapp', '20 minutes');
    const b = await conversation(DESK, 'Bao', 'instagram', '20 minutes');
    await draft(DESK, a, '15 minutes'); await draft(DESK, b, '15 minutes'); await draft(DESK, b, '1 minute');
    // Chen wrote 22 hours ago on Instagram and nobody answered: the window closes in two hours.
    closing = await conversation(DESK, 'Chen', 'instagram', '22 hours');
    // Dana wrote 22 hours ago by e-mail: e-mail has no window.
    await conversation(DESK, 'Dana', 'email', '22 hours');
    // Eli's reply did not go.
    const e = await conversation(DESK, 'Eli', 'messenger', '1 hour');
    await admin.query(`insert into outbound_messages (business_id, conversation_id, seq, body, status, channel, last_error)
      values ($1, $2, 1, 'Sorry, it did not go', 'failed', 'messenger', 'refused')`, [DESK, e]);
    // A newsletter set aside as spam, with a reply waiting and its window closing: never told of.
    const spam = await conversation(DESK, 'Newsletter', 'instagram', '22 hours');
    await draft(DESK, spam, '30 minutes');
    await admin.query(`update clients set not_customer_kind = 'spam', not_customer_at = now(), not_customer_by = 'Mona'
      where id = (select client_id from conversations where id = $1)`, [spam]);
    // QUIET: a reply waits, and the owner's quiet hours are now.
    const q = await conversation(QUIET, 'Farah', 'whatsapp', '1 hour');
    await draft(QUIET, q, '20 minutes');
    const h = new Date().getUTCHours();
    await admin.query(`update people set quiet_from = $1, quiet_until = $2 where id = $3`, [(h + 23) % 24, (h + 2) % 24, owner[QUIET]]);
  }, 60_000);
  afterAll(async () => { await db?.destroy(); await app?.end(); await admin?.end(); });

  it('BATCHED: one alert per kind, saying how many; once each; nothing in quiet hours; never a sender set aside', async () => {
    expect(await claim()).toEqual([
      { business_id: DESK, kind: 'delivery_failed', n: 1, conversation_id: expect.any(String) },
      { business_id: DESK, kind: 'replies_waiting', n: 2, conversation_id: null },
      { business_id: DESK, kind: 'window_closing', n: 1, conversation_id: closing },
    ]);
    expect(await claim()).toEqual([]);
  });

  it('QUIET HOURS: nothing is claimed while they last; it is told when they end', async () => {
    await admin.query(`update people set quiet_from = null, quiet_until = null where id = $1`, [owner[QUIET]]);
    expect(await claim()).toEqual([{ business_id: QUIET, kind: 'replies_waiting', n: 1, conversation_id: expect.any(String) }]);
  });

  it('A NEW reply that waited is told of, alone: the ones told before are not told again', async () => {
    const g = await conversation(DESK, 'Gita', 'whatsapp', '30 minutes');
    await draft(DESK, g, '12 minutes');
    expect(await claim()).toEqual([{ business_id: DESK, kind: 'replies_waiting', n: 1, conversation_id: g }]);
  });

  it('SENT the owner’s way: how many, and the Inbox’s list — or the one conversation', async () => {
    const { deliverOwnerAlert } = await import('../../src/pipeline/notify.js');
    const deps = {
      db, adapter: { sendText: async () => ({ ok: true as const, providerMessageId: 'x' }) }, publicBaseUrl: BASE,
      mail: { send: async (m: { to: string; subject: string; text: string }) => { mail.push(m); return { ok: true as const }; } },
    };
    expect(await deliverOwnerAlert(deps, { businessId: DESK, kind: 'replies_waiting', conversationId: null, count: 2 })).toBe('sent');
    expect(mail[0]!.to).toBe(`owner-desk-${RUN}@shop.example`);
    expect(mail[0]!.subject).toBe('Replies wait for your OK');
    expect(mail[0]!.text).toContain('2 replies wait for your OK before they go out.');
    expect(mail[0]!.text).toContain(`Open the Inbox: ${BASE}/app/inbox?filter=pending`);
    expect(await deliverOwnerAlert(deps, { businessId: DESK, kind: 'window_closing', conversationId: closing, count: 1 })).toBe('sent');
    expect(mail[1]!.subject).toBe('Answer before the channel closes');
    expect(mail[1]!.text).toContain('A customer is still waiting for an answer.');
    expect(mail[1]!.text).toContain(`Open the conversation: ${BASE}/app/inbox/${closing}`);
    // No customer's name leaves Nomi in it.
    expect(mail.map((m) => m.text).join('\n')).not.toMatch(/Amira|Bao|Chen|Eli/);
  });

  it('THE APP cannot read or write the claims but through the function', async () => {
    await expect(app.query(`select * from desk_alert_claims`)).rejects.toThrow(/permission denied/);
    await expect(app.query(`insert into desk_alert_claims (business_id, kind, ref) values ($1, 'replies_waiting', md5('x'))`, [DESK]))
      .rejects.toThrow(/permission denied/);
  });
});
