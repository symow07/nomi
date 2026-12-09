import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Jury fix C9 (0250; DESK-3, DESK-4, DESK-14, DESK-M2, DESK-M3) — over Postgres and the owner's routes:
 *
 *   · with two people on the Inbox, "Mine" and "Unassigned" are views with counts;
 *   · the head says whose it is ("Not assigned", or the holder) and opens the hand-over;
 *   · a colleague whose page asked for news within the minute is "Also open now", and sending asks first;
 *   · a conversation a colleague holds asks first too, naming them;
 *   · each person's own "opened" mark; erased with the customer.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd7c0000-0000-4000-8000-${RUN}0c09`;
const SECRET = 'a-test-session-secret-of-sufficient-length';

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('C9 · Mine, Unassigned, who has it open (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db;
  let admin: pg.Client;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  let owner = '';
  let lina = '';
  let open = '';   // nobody holds it; Lina has it open
  let held = '';
  let mine: string;   // rule 155: the reply box (and its Send) is drawn only for a conversation a person holds   // Lina holds it

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const get = async (url: string) => (await app.inject({ method: 'GET', url, headers: { cookie } })).body;

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, 'Readers', 'en')`, [BIZ]);
    owner = (await admin.query(`insert into people (business_id, name, is_owner) values ($1, 'Mona', true) returning id::text as id`, [BIZ])).rows[0].id;
    lina = (await admin.query(`insert into people (business_id, name, is_owner) values ($1, 'Lina', false) returning id::text as id`, [BIZ])).rows[0].id;
    await tx(async (x) => {
      const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
      open = (await ensureConversation(x, b.value, `ig-c9o-${RUN}`, 'Omar', 'instagram')).conversationId;
      held = (await ensureConversation(x, b.value, `ig-c9h-${RUN}`, 'Hana', 'instagram')).conversationId;
      mine = (await ensureConversation(x, b.value, `ig-c9m-${RUN}`, 'Mira', 'instagram')).conversationId;
      for (const c of [open, held, mine]) {
        await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                  values (${c}::uuid, ${`c9-${c}`}, 'inbound', 'text', 'Hello?', now() - interval '5 minutes')`.execute(x);
      }
      await sql`update conversations set assigned_to = null where id = ${open}::uuid`.execute(x);
      await sql`update conversations set assigned_to = ${lina} where id = ${held}::uuid`.execute(x);
      await sql`update conversations set assigned_to = ${owner} where id = ${mine}::uuid`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `c9-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' } })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('Mine and Unassigned are views, with counts, where two people work the Inbox', async () => {
    const { readBuyersPage, readBuyerCounts } = await import('../../src/db/buyersList.js');
    expect((await tx((x) => readBuyersPage(x, { filter: 'unassigned', q: '' }))).ids).toEqual([open]);
    expect((await tx((x) => readBuyersPage(x, { filter: 'mine', viewerId: lina, q: '' }))).ids).toEqual([held]);
    expect((await tx((x) => readBuyerCounts(x, lina))).unassigned).toBe(1);
    const list = await get('/app/inbox?filter=all');
    expect(list).toContain('filter=unassigned');
    expect(list).toContain('filter=mine');
    expect(await get('/app/inbox?filter=unassigned')).toContain(`id="inbox-${open}"`);
  });

  it('the head says whose it is and opens the hand-over; a colleague with it open is said, and sending asks', async () => {
    const { markReaderSeen } = await import('../../src/db/conversationReaders.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await markReaderSeen(db, b.value, open, lina);
    const html = await get(`/app/inbox/${open}`);
    expect(html).toMatch(/class="cu-assignee"[^>]*>Not assigned</);
    expect(html).toContain(`action="/app/inbox/${open}/handto"`);
    expect(html).toContain('Also open now: Lina');
    // Rule 155 — Send is on a conversation the reader holds: there, a colleague with it open makes it ask.
    expect(html).not.toContain('class="replyform');
    await markReaderSeen(db, b.value, mine, lina);
    expect(await get(`/app/inbox/${mine}`)).toContain('data-confirm="Lina has this conversation open now. Send your reply anyway?"');
    await admin.query(`update conversation_readers set seen_at = now() - interval '2 minutes' where conversation_id = $1`, [mine]);
    // A minute later, she is not viewing it any more.
    await admin.query(`update conversation_readers set seen_at = now() - interval '2 minutes' where conversation_id = $1`, [open]);
    expect(await get(`/app/inbox/${open}`)).not.toContain('Also open now');
  });

  it('the page keeps it current: its twenty-second question says who has it open now, and the empty line waits hidden', async () => {
    const { markReaderSeen } = await import('../../src/db/conversationReaders.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await admin.query(`update conversation_readers set seen_at = now() - interval '2 minutes' where conversation_id = $1`, [open]);
    const html = await get(`/app/inbox/${open}`);
    // Nobody else has it open: the line is drawn empty and hidden, and Send is marked so the script can make it ask.
    expect(html).toMatch(/<p class="cu-viewing" role="status" hidden>/);
    expect(await get(`/app/inbox/${mine}`)).toMatch(/<button[^>]*data-viewing-ask[^>]*>Send/);
    const ask = async () => (await app.inject({ method: 'GET', url: `/app/live/conversation/${open}?since=0.0.d41d8cd9`,
      headers: { cookie, accept: 'application/json' } })).json() as { viewing?: { line: string; ask: string } };
    expect((await ask()).viewing).toEqual({ line: '', ask: '' });
    // Lina opens it after the page was drawn: the next question says so, in the reader's words.
    await markReaderSeen(db, b.value, open, lina);
    expect((await ask()).viewing).toEqual({ line: 'Also open now: Lina',
      ask: 'Lina has this conversation open now. Send your reply anyway?' });
    await admin.query(`update conversation_readers set seen_at = now() - interval '2 minutes' where conversation_id = $1`, [open]);
  });

  it('a conversation a colleague holds names them, and sending into it asks first', async () => {
    // The access code's session is the owner; Lina holds this one.
    const html = await get(`/app/inbox/${held}`);
    expect(html).toMatch(/class="cu-assignee"[^>]*>Held by Lina</);
    expect(html).toContain('data-confirm="Lina is handling this conversation. Send your reply anyway?"');
  });

  it('each person has their own opened mark; it goes with the customer', async () => {
    const { markReaderOpened } = await import('../../src/db/conversationReaders.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await markReaderOpened(db, b.value, held, owner);
    const rows = (await admin.query(`select person_id::text as p from conversation_readers where conversation_id = $1 order by 1`, [held])).rows;
    expect(rows.map((r) => r.p)).toEqual([owner]);
    // Another workspace's person writes nothing here.
    await markReaderOpened(db, b.value, held, randomUUID());
    expect((await admin.query(`select count(*)::int as n from conversation_readers where conversation_id = $1`, [held])).rows[0].n).toBe(1);
    const client = (await admin.query(`select client_id::text as c from conversations where id = $1`, [held])).rows[0].c;
    const counts = (await admin.query(`select erase_customer_rows($1::uuid, $2::uuid, null, false) as r`, [BIZ, client])).rows[0].r;
    expect(counts.erased.conversation_readers).toBe(1);
    expect((await admin.query(`select count(*)::int as n from conversation_readers where conversation_id = $1`, [held])).rows[0].n).toBe(0);
  });
});
