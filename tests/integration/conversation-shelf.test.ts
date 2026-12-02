import { ensureQueueSchema } from './tenant.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * A CONVERSATION SET ASIDE (0245, the owner, 2026-12-01): Snooze keeps it out of the Inbox until a time, Done until the
 * customer writes again; either way the customer's next message brings it back, and nothing on the message path writes
 * the shelf. A note is the team's own, shown in the thread, never sent.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd7e0000-0000-4000-8000-${RUN}0245`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('a conversation set aside, and a staff note (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  let omar = '';
  let sara = '';

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const say = (x: Tx, id: string, ext: string, ago: string) => sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
    values (${id}::uuid, ${ext}, 'inbound', 'text', 'hello', now() - ${ago}::interval)`.execute(x);

  beforeAll(async () => {
    await ensureQueueSchema();
    const { createDb } = await import('../../src/db/client.js');
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx((x) => sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Hana Skincare', 'en') on conflict (id) do nothing`.execute(x));
    await tx(async (x) => {
      const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine, is_active)
                values (${BIZ}, 'whatsapp', ${`wa-shelf-${RUN}`}, 'shelf-secret', 'service', true)`.execute(x);
      omar = (await ensureConversation(x, b.value, `44770192${RUN.slice(0, 4).replace(/\D/g, '1')}`, 'Omar Haddad', 'whatsapp')).conversationId;
      sara = (await ensureConversation(x, b.value, `44770193${RUN.slice(0, 4).replace(/\D/g, '2')}`, 'Sara Idrissi', 'whatsapp')).conversationId;
      // Omar waits for a person; Sara wrote more recently and is the assistant's.
      await sql`update conversations set assigned_to = 'unclaimed' where id = ${omar}::uuid`.execute(x);
      await sql`update conversations set assigned_to = null where id = ${sara}::uuid`.execute(x);
      await say(x, omar, `o1-${RUN}`, '2 hours');
      await say(x, sara, `s1-${RUN}`, '1 minute');
    });
    app = Fastify({ logger: false });
    const code = `shelf-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true, kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } });
  const post = (url: string, payload = '') => app.inject({ method: 'POST', url, payload, headers: { ...FORM, cookie } });
  const names = async (filter: string): Promise<string[]> => {
    const h = (await get(`/app/inbox?filter=${filter}`)).body;
    return ['Omar Haddad', 'Sara Idrissi'].filter((n) => h.includes(n));
  };

  it('Snooze takes it out of Everyone and into Snoozed; the customer writing brings it back', async () => {
    expect(await names('all')).toEqual(['Omar Haddad', 'Sara Idrissi']);
    expect((await post(`/app/inbox/${sara}/snooze`, 'for=tomorrow')).statusCode).toBe(302);
    expect(await names('all')).toEqual(['Omar Haddad']);
    expect(await names('snoozed')).toEqual(['Sara Idrissi']);
    expect((await get(`/app/inbox/${sara}`)).body).toContain('Snoozed until');
    await tx((x) => sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
      values (${sara}::uuid, ${`s2-${RUN}`}, 'inbound', 'text', 'are you there?', now() + interval '1 second')`.execute(x));
    await tx((x) => sql`select pg_sleep(1.1)`.execute(x));
    expect(await names('all')).toEqual(['Omar Haddad', 'Sara Idrissi']);
    expect(await names('snoozed')).toEqual([]);
    expect((await get(`/app/inbox/${sara}`)).body).not.toContain('Snoozed until');
  });

  it('an unknown length of snooze does nothing', async () => {
    await post(`/app/inbox/${sara}/snooze`, 'for=forever');
    expect(await names('snoozed')).toEqual([]);
  });

  it('Done takes it out until Reopen; a conversation that waits for a person is still listed under Needs you', async () => {
    await post(`/app/inbox/${sara}/done`);
    expect(await names('all')).toEqual(['Omar Haddad']);
    expect(await names('done')).toEqual(['Sara Idrissi']);
    expect((await get(`/app/inbox/${sara}`)).body).toContain('Marked done');
    await post(`/app/inbox/${sara}/reopen`);
    expect(await names('all')).toEqual(['Omar Haddad', 'Sara Idrissi']);
    await post(`/app/inbox/${omar}/done`);
    // Jury fix C1: Sara's last word is unanswered, so she needs you too; Omar, done, is still listed because he waits for a person.
    expect((await names('pending')).sort()).toEqual(['Omar Haddad', 'Sara Idrissi']);
    await post(`/app/inbox/${omar}/reopen`);
  });

  it('setting a conversation aside is not activity in it', async () => {
    const before = await tx(async (x) => (await sql<{ u: Date }>`select updated_at as u from conversations where id = ${sara}::uuid`.execute(x)).rows[0]!.u);
    await post(`/app/inbox/${sara}/done`);
    await post(`/app/inbox/${sara}/reopen`);
    const after = await tx(async (x) => (await sql<{ u: Date }>`select updated_at as u from conversations where id = ${sara}::uuid`.execute(x)).rows[0]!.u);
    expect(after.getTime()).toBe(before.getTime());
  });

  it('a note is kept with who wrote it, shown in the thread, and nothing is queued to send', async () => {
    const sent = async () => tx(async (x) => (await sql<{ n: number }>`select count(*)::int as n from outbound_messages where conversation_id = ${sara}::uuid`.execute(x)).rows[0]!.n);
    const before = await sent();
    await post(`/app/inbox/${sara}/note`, 'note=' + encodeURIComponent('Prefers a call <after> five'));
    await post(`/app/inbox/${sara}/note`, 'note=' + encodeURIComponent('   '));
    const rows = await tx(async (x) => (await sql<{ note: string; written_by: string | null; written_name: string | null }>`
      select note, written_by, written_name from conversation_notes where conversation_id = ${sara}::uuid`.execute(x)).rows);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.note).toBe('Prefers a call <after> five');
    expect(rows[0]!.written_by).toBeTruthy();
    const page = (await get(`/app/inbox/${sara}`)).body;
    expect(page).toContain('class="thread-note"');
    expect(page).toContain('Prefers a call &lt;after&gt; five');
    expect(await sent()).toBe(before);
  });

  it('another workspace\'s conversation is not touched', async () => {
    const other = randomUUID();
    expect((await post(`/app/inbox/${other}/done`)).statusCode).toBe(302);
    expect((await post(`/app/inbox/${other}/note`, 'note=x')).statusCode).toBe(302);
    expect(await tx(async (x) => (await sql<{ n: number }>`select count(*)::int as n from conversation_notes where conversation_id = ${other}::uuid`.execute(x)).rows[0]!.n)).toBe(0);
  });
});
