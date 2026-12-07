import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { flashSaid } from './tenant.js';

/**
 * Jury fix C7 (0248, DESK-32) — spam, blocked, not a customer. Over Postgres and the owner's routes:
 *
 *   - a newsletter nobody answered needs you (C1), with a draft waiting; marked as spam, the row leaves every view but
 *     "Not customers", the draft is rejected, and this month's count forgets it;
 *   - a turn for it is held, whatever else holds ('not_customer'), and a draft for it never counts again;
 *   - the conversation page says what it was marked as, with Undo; Undo brings everything back;
 *   - a deletion asked by a sender set aside still reaches the owner (rule 18).
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd7c0000-0000-4000-8000-${RUN}0c07`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('C7 · spam, blocked, not a customer (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db;
  let admin: pg.Client;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  let news = '';      // a newsletter: nobody answered it, a draft waits
  let real = '';      // a real customer, unanswered too
  let newsClient = '';

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const post = (url: string, fields: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload: new URLSearchParams(fields).toString() });
  const get = async (url: string) => (await app.inject({ method: 'GET', url, headers: { cookie } })).body;
  const rows = async (filter: string) => {
    const { readBuyersPage } = await import('../../src/db/buyersList.js');
    return tx(async (x) => (await readBuyersPage(x, { filter: filter as never, q: '' })).ids);
  };
  // The month's count is the database's own: the app role does not read it.
  const counted = async () => (await admin.query(`select count(*)::int as n from customers_answered where client_id = $1`, [newsClient])).rows[0].n as number;
  const draft = async (conv: string) => tx(async (x) => {
    const m = `c7-${randomUUID()}`;
    await sql`insert into turns (message_id, business_id, conversation_id, state_before, input, decision, engine, engine_version)
              values (${m}, ${BIZ}, ${conv}, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'service', 'test')`.execute(x);
    return (await sql<{ id: string }>`insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status)
      values (${BIZ}, ${conv}, 'quote', 'Thanks for the newsletter!', ${m}, 'pending') returning id::text as id`.execute(x)).rows[0]!.id;
  });

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await tx((x) => sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Not Customers', 'en')
                        on conflict (id) do nothing`.execute(x));
    await tx(async (x) => {
      const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
      const n = await ensureConversation(x, b.value, `news-${RUN}@example.com`, 'Weekly Newsletter', 'email');
      const r = await ensureConversation(x, b.value, `ig-real-${RUN}`, 'Real Customer', 'instagram');
      news = n.conversationId; real = r.conversationId; newsClient = n.clientId;
      for (const [c, t] of [[news, 'This week: ten tips'], [real, 'Do you ship to Lyon?']] as const) {
        await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                  values (${c}::uuid, ${`c7-${c}`}, 'inbound', 'text', ${t}, now() - interval '5 minutes')`.execute(x);
      }
      await sql`update conversations set assigned_to = null where id in (${news}::uuid, ${real}::uuid)`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `c7-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  let waiting = '';

  it('before: the newsletter needs you, a draft waits, and a reply that left counts toward the plan', async () => {
    waiting = await draft(news);
    expect(await rows('pending')).toEqual(expect.arrayContaining([news, real]));
    // J3 (0263) — a draft only written is not counted; a reply that left (here the assistant's own) is.
    expect(await counted(), 'a draft waiting counts nothing').toBe(0);
    await admin.query(`insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'auto_sent', '{}')`, [BIZ, news]);
    expect(await counted()).toBe(1);
    const html = await get(`/app/inbox/${news}`);
    expect(html).toContain(`action="/app/inbox/${news}/not-customer"`);
    expect(html).toMatch(/name="kind" value="spam"[^>]*data-confirm="[^"]*never count toward your plan/);
  });

  it('marked as spam: out of every view but its own, the draft rejected, the month’s count forgets it', async () => {
    const r = await post(`/app/inbox/${news}/not-customer`, { kind: 'spam' });
    expect(flashSaid(r, SECRET)).toContain('under Not customers now');
    for (const f of ['pending', 'all', 'assistant', 'team', 'quiet']) expect(await rows(f), f).not.toContain(news);
    expect(await rows('pending')).toContain(real);
    expect(await rows('notcustomers')).toEqual([news]);
    const status = await tx((x) => sql<{ s: string }>`select status as s from drafts where id = ${waiting}::uuid`.execute(x).then((q) => q.rows[0]!.s));
    expect(status).toBe('rejected');
    expect(await counted()).toBe(0);
    const { readBuyerCounts } = await import('../../src/db/buyersList.js');
    const counts = await tx((x) => readBuyerCounts(x));
    expect(counts.notCustomers).toBe(1);
    expect(counts.waiting).toBe(1);
  });

  it('what it writes is held, whatever else holds, and a draft for it never counts', async () => {
    const { turnHold } = await import('../../src/db/assistantStop.js');
    expect(await tx((x) => turnHold(x, BIZ, news))).toBe('not_customer');
    expect(await tx((x) => turnHold(x, BIZ, real))).toBeNull();
    await draft(news);
    expect(await counted()).toBe(0);
  });

  it('the page says what it was marked as, with Undo; the Inbox lists "Not customers"', async () => {
    const html = await get(`/app/inbox/${news}`);
    expect(html).toContain('Marked as spam');
    expect(html).toMatch(/action="\/app\/inbox\/[^"]+\/not-customer"><span class="conv-aside">Marked as spam<\/span><input type="hidden" name="kind" value="" \/><button[^>]*>Undo<\/button>/);
    const list = await get('/app/inbox?filter=all');
    expect(list).toContain('filter=notcustomers');
    expect(list).toContain('Not customers');
    expect(list).not.toContain(`id="inbox-${news}"`);
  });

  it('a deletion they asked for still reaches the owner (rule 18)', async () => {
    await admin.query(`insert into deletion_asks (business_id, conversation_id, client_id, asked_at, state)
                       values ($1, $2::uuid, $3::uuid, now(), 'waiting')`, [BIZ, news, newsClient]);
    expect(await rows('pending')).toContain(news);
    await admin.query(`delete from deletion_asks where conversation_id = $1::uuid`, [news]);
    expect(await rows('pending')).not.toContain(news);
  });

  it('Undo brings them back: in the Inbox again, and their next message is a turn like any other', async () => {
    const r = await post(`/app/inbox/${news}/not-customer`, { kind: '' });
    expect(flashSaid(r, SECRET)).toContain('a customer again');
    expect(await rows('notcustomers')).toEqual([]);
    expect(await rows('all')).toContain(news);
    const { turnHold } = await import('../../src/db/assistantStop.js');
    expect(await tx((x) => turnHold(x, BIZ, news))).toBeNull();
  });

  it('an unknown kind, or a conversation of another workspace, changes nothing', async () => {
    await post(`/app/inbox/${news}/not-customer`, { kind: 'enemy' });
    expect(await rows('notcustomers')).toEqual([]);
    await post(`/app/inbox/${randomUUID()}/not-customer`, { kind: 'spam' });
    expect(await rows('notcustomers')).toEqual([]);
  });

  it('a mark made while a turn is finishing waits for it, then rejects what it drafted (the review of #511)', async () => {
    const { turnHold } = await import('../../src/db/assistantStop.js');
    const { markNotCustomer } = await import('../../src/db/notCustomers.js');
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    let checked!: () => void;
    const asked = new Promise<void>((r) => { checked = r; });
    // The turn: asked once more just before it commits (nothing holds), then it writes its draft and commits.
    const turn = tx(async (x) => {
      expect(await turnHold(x, BIZ, real, { beforeCommit: true })).toBeNull();
      checked();
      await gate;
      const m = `c7-${randomUUID()}`;
      await sql`insert into turns (message_id, business_id, conversation_id, state_before, input, decision, engine, engine_version)
                values (${m}, ${BIZ}, ${real}, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'service', 'test')`.execute(x);
      return (await sql<{ id: string }>`insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status)
        values (${BIZ}, ${real}, 'quote', 'Written as they were marked', ${m}, 'pending') returning id::text as id`.execute(x)).rows[0]!.id;
    });
    await asked;
    // The mark, meanwhile: it waits for the turn rather than missing its draft.
    let done = false;
    const marking = tx((x) => markNotCustomer(x, BIZ, real, 'blocked', 'test')).then((r) => { done = true; return r; });
    await new Promise((r) => setTimeout(r, 400));
    expect(done).toBe(false);
    release();
    const written = await turn;
    expect(await marking).toBe(true);
    const status = await tx((x) => sql<{ s: string }>`select status as s from drafts where id = ${written}::uuid`.execute(x).then((q) => q.rows[0]!.s));
    expect(status).toBe('rejected');
    expect(await tx((x) => turnHold(x, BIZ, real))).toBe('not_customer');
    await tx((x) => markNotCustomer(x, BIZ, real, null, 'test'));
  });
});
