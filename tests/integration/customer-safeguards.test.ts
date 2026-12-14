import { describe, it, expect, beforeAll } from 'vitest';
import pg from 'pg';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant } from './tenant.js';

/**
 * Rule 176 (0281) — a customer who is not here to buy, on real rows: the quiet after a polite close and the 30 replies
 * a day are held before any model (`customer_reply_hold()` through `turnHold`), only while the assistant holds the
 * conversation; a hand-back lets it keep answering; a reply on an off-topic strike does not make the customer the
 * month's; the hand-off alert reaches the teammate the conversation was last given to.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
/** customers_answered is not the app's to read: the count is read as the migrating role, as extra-customers does. */
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'] ?? DATABASE_URL;
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd017600-0000-4000-8000-${RUN}0001`;

d('rule 176 · quiet, 30 replies a day, not counted (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let withTenantTx: typeof import('../../src/db/client.js').withTenantTx;
  let bid: import('../../src/core/types/ids.js').BusinessId;
  type Tx = import('../../src/db/client.js').Tx;
  const as = <R>(fn: (tx: Tx) => Promise<R>): Promise<R> => withTenantTx(db, bid, fn);

  /** A customer and their conversation, held by the assistant unless `assigned`. */
  const conversation = async (o: { readonly assigned?: string | null; readonly strikes?: number; readonly quietFor?: string | null } = {}) =>
    as(async (tx) => {
      const client = (await sql<{ id: string }>`insert into clients (business_id, display_name)
        values (${BIZ}, ${`Customer ${randomUUID().slice(0, 6)}`}) returning id::text as id`.execute(tx)).rows[0]!.id;
      const conv = (await sql<{ id: string }>`insert into conversations (business_id, client_id, channel, phase, is_active, assigned_to)
        values (${BIZ}, ${client}::uuid, 'whatsapp', 'warm_intake', true, ${o.assigned ?? null}) returning id::text as id`.execute(tx)).rows[0]!.id;
      await sql`insert into conversation_state (conversation_id, off_topic_strikes, quiet_until, quiet_why)
        values (${conv}::uuid, ${o.strikes ?? 0},
                ${o.quietFor ? sql`now() + ${o.quietFor}::interval` : sql`null`},
                ${o.quietFor ? 'prank' : null})
        on conflict (conversation_id) do update set off_topic_strikes = excluded.off_topic_strikes,
          quiet_until = excluded.quiet_until, quiet_why = excluded.quiet_why`.execute(tx);
      return conv;
    });

  /** `n` replies with words, `ago` minutes back, read by the analyser as `topic`. */
  const replies = (conv: string, n: number, topic: string, ago = 10) => as(async (tx) => {
    for (let i = 0; i < n; i++) {
      await sql`insert into turns (message_id, business_id, conversation_id, state_before, input, analysis, decision,
                                   engine_version, answer_path, created_at)
        values (${`m-${randomUUID()}`}, ${BIZ}, ${conv}::uuid, '{}'::jsonb, '{}'::jsonb,
                ${JSON.stringify({ topic })}::jsonb, '{}'::jsonb, 'test', 'model', now() - make_interval(mins => ${ago}))`.execute(tx);
    }
  });

  const hold = (conv: string) => as(async (tx) => {
    const { turnHold } = await import('../../src/db/assistantStop.js');
    return turnHold(tx, bid, conv);
  });

  beforeAll(async () => {
    await seedRunTenant();
    const client = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    db = client.createDb(DATABASE_URL!);
    withTenantTx = client.withTenantTx;
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    bid = b.value;
    await withTenantTx(db, bid, (tx) => sql`insert into businesses (id, name) values (${BIZ}, 'Safeguards Shop')
      on conflict (id) do nothing`.execute(tx));
  });

  it('quiet after a polite close: held until it is over, and never once a person holds it', async () => {
    expect(await hold(await conversation({ quietFor: '23 hours' }))).toBe('quiet');
    expect(await hold(await conversation({ quietFor: '-1 minute' }))).toBeNull();
    expect(await hold(await conversation({ quietFor: '23 hours', assigned: 'owner' }))).toBeNull();
  });

  it('30 replies in a day: a person decides — "seems serious" when most were about the business', async () => {
    const serious = await conversation();
    await replies(serious, 29, 'business');
    expect(await hold(serious)).toBeNull();
    await replies(serious, 1, 'off_topic');
    expect(await hold(serious)).toBe('reply_limit');

    const idle = await conversation();
    await replies(idle, 10, 'business');
    await replies(idle, 20, 'prank');
    expect(await hold(idle)).toBe('reply_limit_idle');
  });

  it('replies older than a day, hand-offs and silent turns do not count', async () => {
    const conv = await conversation();
    await replies(conv, 40, 'business', 25 * 60);
    await as((tx) => sql`insert into turns (message_id, business_id, conversation_id, state_before, input, decision,
        engine_version, answer_path) select 'h-' || g || ${conv}, ${BIZ}, ${conv}::uuid, '{}', '{}', '{}', 'test',
        case when g % 2 = 0 then 'silent' else 'handoff' end from generate_series(1, 40) g`.execute(tx));
    expect(await hold(conv)).toBeNull();
  });

  it('handing it back lets Nomi keep answering: the count starts again, the quiet and the strikes end', async () => {
    const { takeOver, resumeAi } = await import('../../src/conversations/takeover.js');
    const conv = await conversation({ strikes: 3, quietFor: '20 hours' });
    await replies(conv, 30, 'business');
    expect(await takeOver({ db, now: () => new Date() }, { businessId: bid, conversationId: conv, actor: 'owner' })).toMatchObject({ outcome: 'taken_over' });
    expect(await resumeAi({ db, now: () => new Date() }, { businessId: bid, conversationId: conv, actor: 'owner' })).toMatchObject({ outcome: 'resumed' });
    expect(await hold(conv)).toBeNull();
    const st = await as((tx) => sql<{ s: number; q: Date | null; w: string | null }>`
      select off_topic_strikes as s, quiet_until as q, quiet_why as w from conversation_state
       where conversation_id = ${conv}::uuid`.execute(tx));
    expect(st.rows[0]).toEqual({ s: 0, q: null, w: null });
  });

  it('the state is read and saved by the turn\'s own port', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const conv = await conversation({ strikes: 2, quietFor: '5 hours' });
    const st = await as((tx) => tenantRepos(tx, bid).conversations.loadState(conv as never));
    expect(st?.offTopicStrikes).toBe(2);
    expect(st?.quiet?.why).toBe('prank');
    await as((tx) => tenantRepos(tx, bid).conversations.saveState({ ...st!, offTopicStrikes: 0, quiet: null }));
    const again = await as((tx) => tenantRepos(tx, bid).conversations.loadState(conv as never));
    expect(again?.offTopicStrikes).toBe(0);
    expect(again?.quiet).toBeNull();
    // A state that does not say (built before 0281) leaves them as they are.
    await as((tx) => sql`update conversation_state set off_topic_strikes = 4 where conversation_id = ${conv}::uuid`.execute(tx));
    const { offTopicStrikes: _s, quiet: _q, ...older } = again!;
    await as((tx) => tenantRepos(tx, bid).conversations.saveState(older));
    expect((await as((tx) => tenantRepos(tx, bid).conversations.loadState(conv as never)))?.offTopicStrikes).toBe(4);
  });

  it('a reply on an off-topic strike does not count the customer; their first reply about the business does', async () => {
    const conv = await conversation({ strikes: 1 });
    const admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const counted = async () => (await admin.query<{ n: number }>(`
      select count(*)::int as n from customers_answered a join conversations c on c.client_id = a.client_id
       where c.id = $1::uuid`, [conv])).rows[0]!.n;
    await as((tx) => sql`insert into conversation_events (business_id, conversation_id, type) values (${BIZ}, ${conv}::uuid, 'auto_sent')`.execute(tx));
    expect(await counted()).toBe(0);
    await as((tx) => sql`update conversation_state set off_topic_strikes = 0 where conversation_id = ${conv}::uuid`.execute(tx));
    await as((tx) => sql`insert into conversation_events (business_id, conversation_id, type) values (${BIZ}, ${conv}::uuid, 'auto_sent')`.execute(tx));
    expect(await counted()).toBe(1);
    await admin.end();
  });

  it('"Let Nomi answer" lifts the quiet and forgets the strikes', async () => {
    const { liftQuiet } = await import('../../src/db/conversationShelf.js');
    const conv = await conversation({ strikes: 2, quietFor: '20 hours' });
    expect(await hold(conv)).toBe('quiet');
    await liftQuiet(db, bid, conv);
    expect(await hold(conv)).toBeNull();
    const row = await as(async (tx) => (await sql<{ s: number; q: Date | null }>`
      select off_topic_strikes as s, quiet_until as q from conversation_state where conversation_id = ${conv}::uuid`.execute(tx)).rows[0]!);
    expect(row).toEqual({ s: 0, q: null });
    // A quiet already over: a page left open changes nothing, and the strikes stay.
    const past = await conversation({ strikes: 2 });
    await as((tx) => sql`update conversation_state set quiet_until = now() - interval '1 minute', quiet_why = 'prank' where conversation_id = ${past}::uuid`.execute(tx));
    await liftQuiet(db, bid, past);
    expect((await as(async (tx) => (await sql<{ s: number }>`
      select off_topic_strikes as s from conversation_state where conversation_id = ${past}::uuid`.execute(tx)).rows[0]!)).s).toBe(2);
  });

  it('the hand-off alert reaches the teammate the conversation was last given to, as well as the owner', async () => {
    const { interruptionPeople } = await import('../../src/db/alertChannel.js');
    const ids = await as(async (tx) => {
      const owner = (await sql<{ id: string }>`insert into people (business_id, name, is_owner) values (${BIZ}, 'Owner', true)
        returning id::text as id`.execute(tx)).rows[0]!.id;
      const mate = (await sql<{ id: string }>`insert into people (business_id, name, is_owner) values (${BIZ}, 'Sam', false)
        returning id::text as id`.execute(tx)).rows[0]!.id;
      return { owner, mate };
    });
    const conv = await conversation();
    expect((await as((tx) => interruptionPeople(tx, bid, conv))).map((p) => p.id)).toEqual([ids.owner]);
    await as((tx) => sql`insert into conversation_events (business_id, conversation_id, type, payload)
      values (${BIZ}, ${conv}::uuid, 'handed_to', ${JSON.stringify({ actor: 'owner', to: ids.mate })}::jsonb)`.execute(tx));
    expect((await as((tx) => interruptionPeople(tx, bid, conv))).map((p) => p.id)).toEqual([ids.owner, ids.mate]);
    // Not for another conversation, and not for an alert about none.
    expect((await as((tx) => interruptionPeople(tx, bid))).map((p) => p.id)).toEqual([ids.owner]);
  });
});
