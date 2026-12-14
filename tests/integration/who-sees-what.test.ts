import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Rule 174 (0279) — who sees what, over Postgres. With the workspace on 'assigned', a member of the team sees the
 * customers they hold and the ones no person holds yet, and nothing of a colleague's or the owner's: not the
 * conversation, its messages, its customer or its events. The owner and a team lead see everyone; 'everyone' (the
 * default) changes nothing; no viewer (the worker) changes nothing. A member can still hand away what they hold.
 * And every table that names a customer carries the policies or a reason not to.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `57490000-0000-4000-8000-${RUN}0001`;
type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

/** Tables that name a customer and are left out on purpose (0279 says why). */
const LEFT_OUT = ['answer_bank', 'customers_answered', 'invoice_reminders', 'invoice_sends', 'parties', 'team_messages'];

d('rule 174 · who sees what (requires DATABASE_URL)', { timeout: 120_000 }, () => {
  let db: Db;
  let admin: pg.Client;
  let owner = '', amina = '', bruno = '', lead = '', n = 0;
  const conv: Record<'amina' | 'bruno' | 'owner' | 'waiting' | 'nomi', string> = { amina: '', bruno: '', owner: '', waiting: '', nomi: '' };
  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ as never, fn);
  };
  const as = async <R>(person: string | null, fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { asViewer } = await import('../../src/db/viewer.js');
    return person ? asViewer(person, () => tx(fn)) : tx(fn);
  };
  const conversation = async (heldBy: string | null) => {
    const { ensureConversation } = await import('../../src/db/channels.js');
    return tx(async (x) => {
      const c = await ensureConversation(x, BIZ as never, `ig-sees-${++n}-${RUN}`, `Customer ${n}`, 'instagram');
      await sql`update conversations set assigned_to = ${heldBy} where id = ${c.conversationId}::uuid`.execute(x);
      await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                values (${c.conversationId}::uuid, ${`in-${RUN}-${n}`}, 'inbound', 'text', 'Is the serum back in stock?', now())`.execute(x);
      await sql`insert into conversation_events (business_id, conversation_id, type, payload)
                values (${BIZ}::uuid, ${c.conversationId}::uuid, 'note', '{}'::jsonb)`.execute(x);
      return c.conversationId;
    });
  };
  /** What a viewer finds: the conversations, their messages, customers and events, among this test's own. */
  const seen = (person: string | null) => as(person, async (x) => {
    const ids = Object.values(conv);
    const c = (await sql<{ id: string }>`select id::text from conversations where id = any(${ids}::uuid[])`.execute(x)).rows.map((r) => r.id);
    const m = (await sql<{ id: string }>`select conversation_id::text as id from messages where conversation_id = any(${ids}::uuid[])`.execute(x)).rows.map((r) => r.id);
    const e = (await sql<{ id: string }>`select conversation_id::text as id from conversation_events where conversation_id = any(${ids}::uuid[])`.execute(x)).rows.map((r) => r.id);
    const cl = Number((await sql<{ n: string }>`select count(*) as n from clients cl where cl.business_id = ${BIZ}::uuid
      and exists (select 1 from conversations c where c.client_id = cl.id and c.id = any(${ids}::uuid[]))`.execute(x)).rows[0]!.n);
    const name = (id: string) => Object.entries(conv).find(([, v]) => v === id)![0];
    return { conversations: c.map(name).sort(), messages: [...new Set(m.map(name))].sort(), events: [...new Set(e.map(name))].sort(), customers: cl };
  });
  const mode = (v: 'everyone' | 'assigned') => admin.query('update businesses set team_sees = $2 where id = $1', [BIZ, v]);

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Verbena Beauty', 'en') on conflict (id) do nothing`.execute(x);
      const person = async (name: string, extra: 'owner' | 'team' | 'lead') => (await sql<{ id: string }>`insert into people (business_id, name, is_owner, code_hash, kind)
        values (${BIZ}::uuid, ${name}, ${extra === 'owner'}, ${extra === 'owner' ? null : `sees-${name}-${RUN}`}, ${extra === 'lead' ? 'lead' : 'team'}) returning id::text`.execute(x)).rows[0]!.id;
      owner = await person('Sam', 'owner');
      amina = await person('Amina', 'team');
      bruno = await person('Bruno', 'team');
      lead = await person('Lina', 'lead');
    });
    const { OWNER_AGENT, WAITING_HUMAN_AGENT } = await import('../../src/core/conversation/ownership.js');
    conv.amina = await conversation(amina);
    conv.bruno = await conversation(bruno);
    conv.owner = await conversation(OWNER_AGENT);
    conv.waiting = await conversation(WAITING_HUMAN_AGENT);
    conv.nomi = await conversation(null);
  });
  afterAll(async () => { await db?.destroy(); await admin?.end(); });

  const ALL = ['amina', 'bruno', 'nomi', 'owner', 'waiting'];

  it("'everyone' (the default) changes nothing for a member of the team", async () => {
    const { teamSeesOf } = await import('../../src/db/whoSees.js');
    expect(await tx((x) => teamSeesOf(x, BIZ as never))).toBe('everyone');
    const a = await seen(amina);
    expect(a.conversations).toEqual(ALL);
    expect(a.messages).toEqual(ALL);
    expect(a.customers).toBe(5);
  });

  it("'assigned': a member sees their own and the unassigned, and nothing of anyone else's", async () => {
    const { setTeamSees, viewerHeldToOwn } = await import('../../src/db/whoSees.js');
    await tx((x) => setTeamSees(x, BIZ as never, 'assigned'));
    const a = await seen(amina);
    expect(a.conversations).toEqual(['amina', 'nomi', 'waiting']);
    expect(a.messages).toEqual(['amina', 'nomi', 'waiting']);
    expect(a.events).toEqual(['amina', 'nomi', 'waiting']);
    expect(a.customers).toBe(3);
    expect((await seen(bruno)).conversations).toEqual(['bruno', 'nomi', 'waiting']);
    expect(await as(amina, viewerHeldToOwn)).toBe(true);
    expect(await as(lead, viewerHeldToOwn)).toBe(false);
  });

  it('the owner, a team lead and no viewer at all (the worker) still see everyone', async () => {
    await mode('assigned');
    for (const who of [owner, lead, null]) {
      const s = await seen(who);
      expect(s.conversations).toEqual(ALL);
      expect(s.customers).toBe(5);
    }
  });

  it("a member cannot change a colleague's rows, nor take the conversation", async () => {
    await mode('assigned');
    const changed = await as(amina, async (x) => Number((await sql`update messages set text_content = 'changed'
      where conversation_id = ${conv.bruno}::uuid`.execute(x)).numAffectedRows ?? 0));
    expect(changed).toBe(0);
    // Nor take it: the conversation a colleague holds is not there to change.
    const taken = await as(amina, async (x) => Number((await sql`update conversations set assigned_to = ${amina}
      where id = ${conv.bruno}::uuid`.execute(x)).numAffectedRows ?? 0));
    expect(taken).toBe(0);
  });

  it('a member can hand what they hold to a colleague, and then no longer sees it', async () => {
    await mode('assigned');
    const { handTo } = await import('../../src/conversations/takeover.js');
    const mine = await conversation(amina);
    const { asViewer } = await import('../../src/db/viewer.js');
    const r = await asViewer(amina, () => handTo({ db } as never, { businessId: BIZ as never, conversationId: mine, actor: amina, toPersonId: bruno }));
    expect(r.outcome).toBe('handed');
    const still = await as(amina, async (x) => (await sql`select 1 from conversations where id = ${mine}::uuid`.execute(x)).rows.length);
    expect(still).toBe(0);
    const forBruno = await as(bruno, async (x) => (await sql<{ type: string }>`select type from conversation_events
      where conversation_id = ${mine}::uuid and type = 'handed_to'`.execute(x)).rows.length);
    expect(forBruno).toBe(1);
  });

  it('a customer with no conversation yet belongs to nobody and is seen', async () => {
    await mode('assigned');
    // Typed in by the member themselves: inserting is never held, and the new customer is theirs to see at once.
    const id = await as(amina, async (x) => (await sql<{ id: string }>`insert into clients (business_id, display_name)
      values (${BIZ}::uuid, 'Typed in') returning id::text`.execute(x)).rows[0]!.id);
    const got = await as(amina, async (x) => (await sql`select 1 from clients where id = ${id}::uuid`.execute(x)).rows.length);
    expect(got).toBe(1);
  });

  it('every table that names a customer carries the three policies, or is left out for a reason', async () => {
    const rows = (await admin.query<{ t: string; read: boolean; change: boolean; remove: boolean }>(`
      select c.relname as t,
             exists (select 1 from pg_policies p where p.tablename = c.relname and p.policyname = 'assigned_only_read' and p.permissive = 'RESTRICTIVE' and p.cmd = 'SELECT') as read,
             exists (select 1 from pg_policies p where p.tablename = c.relname and p.policyname = 'assigned_only_change' and p.permissive = 'RESTRICTIVE' and p.cmd = 'UPDATE') as change,
             exists (select 1 from pg_policies p where p.tablename = c.relname and p.policyname = 'assigned_only_remove' and p.permissive = 'RESTRICTIVE' and p.cmd = 'DELETE') as remove
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
         and (c.relname in ('conversations', 'clients') or exists (select 1 from pg_attribute a where a.attrelid = c.oid
              and not a.attisdropped and a.attname in ('conversation_id', 'client_id', 'client_a')))
       order by 1`)).rows;
    const bare = rows.filter((r) => !(r.read && r.change && r.remove)).map((r) => r.t);
    expect(bare).toEqual(LEFT_OUT);
    expect(rows.length - LEFT_OUT.length).toBeGreaterThan(40);
  });
});
