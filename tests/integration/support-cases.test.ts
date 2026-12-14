import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import type { BusinessId } from '../../src/core/types/ids.js';

/**
 * Rule 181 — cases and the Support part of Reports, over Postgres: each case counted once by how it ended (solved by
 * the assistant alone, handed to the team, left without an answer, still open), on every channel or one; the topics;
 * and the Inbox's "Waiting for the customer" view.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `e7810000-0000-4000-8000-${RUN}0001` as BusinessId;

d('rule 181 · support cases (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ, fn);
  };
  const conversation = async (name: string, channel: string): Promise<string> => {
    const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, $2) returning id::text as id`, [BIZ, name])).rows[0].id;
    return (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, $3) returning id::text as id`, [BIZ, client, channel])).rows[0].id;
  };
  const say = (conv: string, direction: 'inbound' | 'outbound', ago: string) =>
    admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, $2, 'x', now() - $3::interval)`, [conv, direction, ago]);
  const span = () => {
    const now = Date.now(), day = 86_400_000;
    return { zone: 'UTC', from: new Date(now - 7 * day), to: new Date(now + 60_000), before: { from: new Date(now - 14 * day), to: new Date(now - 7 * day) } };
  };

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Cases ${RUN}`]);
    // A: answered by the assistant, then five quiet days: solved alone.
    const a = await conversation('Ana', 'web_chat');
    await say(a, 'inbound', '5 days'); await say(a, 'outbound', '5 days - 1 minute');
    await admin.query(`insert into turns (message_id, business_id, conversation_id, state_before, input, analysis, decision, engine, engine_version)
      values ($1, $2, $3, '{}', '{"text":"cracked"}', '{"intent":{"primary":"complaint"}}', '{"action":{"kind":"generate_reply"}}', 'service', 't')`, [`m-${RUN}-a`, BIZ, a]);
    // B: handed over: handed, whatever happened next.
    const b = await conversation('Ben', 'web_chat');
    await say(b, 'inbound', '5 days'); await say(b, 'outbound', '5 days - 1 minute');
    await admin.query(`insert into conversation_events (business_id, conversation_id, type, payload, created_at) values ($1, $2, 'handoff', '{}', now() - interval '5 days')`, [BIZ, b]);
    // C: never answered, two days on: left without an answer.
    const c = await conversation('Cleo', 'web_chat');
    await say(c, 'inbound', '2 days');
    // D: answered half an hour ago: open, and waiting for the customer.
    const dd = await conversation('Dev', 'web_chat');
    await say(dd, 'inbound', '1 hour'); await say(dd, 'outbound', '30 minutes');
    // E: marked Done after the customer's last word: solved alone.
    const e = await conversation('Eve', 'web_chat');
    await say(e, 'inbound', '2 hours');
    await admin.query(`update conversations set done_at = now() where id = $1`, [e]);
    // F: another channel, solved alone; only counted on every channel.
    const f = await conversation('Fay', 'instagram');
    await say(f, 'inbound', '5 days'); await say(f, 'outbound', '5 days - 1 minute');
    // G: wrote only before the span: not this span's case.
    const g = await conversation('Gus', 'web_chat');
    await say(g, 'inbound', '10 days');
  }, 60_000);
  afterAll(async () => { await admin?.end(); await db?.destroy(); });

  it('every channel: each case counted once by how it ended', async () => {
    const { loadSupportReport } = await import('../../src/db/supportReport.js');
    const r = await tx((t) => loadSupportReport(t, BIZ, span(), null));
    expect(r.channel).toBeNull();
    expect(r.channels).toEqual(['instagram', 'web_chat']);
    expect(r.now).toEqual({ cases: 6, solvedAlone: 3, handed: 1, unanswered: 1, open: 1 });
    expect(r.before.cases).toBe(1);
    expect(r.before.unanswered).toBe(1);
    expect(r.topics).toEqual([{ topic: 'problem', n: 1 }]);
  });

  it('one channel: only its cases; an unknown channel counts every channel', async () => {
    const { loadSupportReport } = await import('../../src/db/supportReport.js');
    const web = await tx((t) => loadSupportReport(t, BIZ, span(), 'web_chat'));
    expect(web.channel).toBe('web_chat');
    expect(web.now).toEqual({ cases: 5, solvedAlone: 2, handed: 1, unanswered: 1, open: 1 });
    const odd = await tx((t) => loadSupportReport(t, BIZ, span(), 'telegram'));
    expect(odd.channel).toBeNull();
    expect(odd.now.cases).toBe(6);
  });

  it('the Inbox view "Waiting for the customer" holds the open case whose newest word is ours', async () => {
    const { readBuyerCounts } = await import('../../src/db/buyersList.js');
    expect((await tx((t) => readBuyerCounts(t))).customer).toBe(1);
  });
});
