import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { seedRunTenant } from './tenant.js';
import type { AdvisorModel } from '../../src/llm/ports.js';
import { moneyFromRow } from '../../src/core/types/money.js';

/**
 * THE ADVISOR BATCH (2026-10-06), on a real database: the advisor's facts are the database's, read through
 * a pool that cannot write; the model only words them, and a sentence that says anything else is thrown
 * away for the facts themselves; missing data is its fixed sentence; the owner's own test conversation is
 * in no answer.
 *
 * The workspace's zone is chosen so that its local time is midday while this runs: "today", "this week"
 * and "this month" all hold the fixture's last twenty minutes, whatever the hour of the run.
 *
 *   Amira   a real customer: wrote twice, answered 10 minutes after the first; wrote again, answered a
 *           minute later; a confirmed order of US$120.00; a reply waiting for review.
 *   Bao     a real customer: wrote, and nobody answered; a confirmed order of CN¥500.00.
 *   Me      the owner testing their own shop: wrote, answered in 5 seconds, wrote again unanswered; an
 *           order of US$999.00 and a reply waiting — none of it is business.
 * Reply times, then: replies 600 s and 60 s → the median 330 s ("5 minutes"), 2 replies measured, 1
 * message unanswered (Bao's). Counting the test would say 60 s, 3 and 2.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
// The admin role too: what the app wrote is read in every table, across row security (the write test below).
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const id = (n: number) => `dda30000-0000-4000-8000-${RUN}${String(n).padStart(4, '0')}`;
const BIZ = id(1); const EMPTY = id(2); const PID = id(3);
const [A, B, T] = [id(10), id(11), id(12)];
const [CA, CB, CT] = [id(20), id(21), id(22)];
const REF = `ADV-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const CODE = 'advisor-build-owner-code';

/** A zone whose local time is about midday now: Etc/GMT-N is UTC+N. */
const MIDDAY = (() => {
  const offset = 12 - new Date().getUTCHours();
  return offset === 0 ? 'UTC' : offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
})();

type Route = { id: string; period?: string | null; customer?: string | null; product?: string | null; reference?: string | null };

/** A model that routes by the question's words and words the facts as given, unless told to say something else. */
function fakeModel(routes: Record<string, Route>, says: Record<string, string> = {}, calls: string[] = []): AdvisorModel {
  return {
    recognise: async ({ question }) => {
      const r = routes[question];
      calls.push(`recognise:${r?.id ?? '-'}`);
      return { pick: r ? { period: null, customer: null, product: null, reference: null, ...r } : null, usage: { inputTokens: 100, outputTokens: 10 } };
    },
    phrase: async ({ question, facts }) => {
      calls.push(`phrase:${routes[question]?.id ?? '-'}`);
      return { text: says[question] ?? facts.join(' '), usage: { inputTokens: 200, outputTokens: 20 } };
    },
  };
}

d('the advisor batch · facts from read-only reads, worded under the check (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let ro: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  const tx = async <R>(biz: string, fn: (t: import('../../src/db/client.js').Tx) => Promise<R>, on = () => db): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(biz); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(on(), bid.value, fn);
  };
  const ctx = async (o: { biz?: string; locale?: import('../../src/core/owner/i18n/locale.js').Locale; params?: Partial<import('../../src/advisor/reads.js').Params> } = {}) => {
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(o.biz ?? BIZ); if (!bid.ok) throw new Error('fixture');
    return { db: ro, businessId: bid.value, viewerId: 'owner', locale: o.locale ?? 'en', now: new Date(),
      params: { period: null, customer: null, product: null, reference: null, ...o.params } } as import('../../src/advisor/reads.js').ReadCtx;
  };
  const ask = async (question: string, model: AdvisorModel, o: { biz?: string; locale?: import('../../src/core/owner/i18n/locale.js').Locale } = {}) => {
    const { answerFollowUp } = await import('../../src/advisor/answer.js');
    return (await answerFollowUp({ db: ro, model, businessId: o.biz ?? BIZ, viewerId: 'owner', locale: o.locale ?? 'en', now: new Date() }, question, [])).answer;
  };
  /** The next transaction id the database would hand out: where a window of writing starts. */
  const horizon = async () => BigInt((await sql<{ x: string }>`select pg_snapshot_xmax(pg_current_snapshot())::text as x`.execute(db)).rows[0]!.x);
  /**
   * WHAT THE APP WROTE since `since` (a transaction id), table by table, in every schema but Postgres's own: a
   * row inserted or updated carries its writer's transaction id (`xmin`); a delete shows in the count. The
   * database's own background work (ANALYZE, autovacuum) writes only its catalogue, so it is never counted —
   * the global transaction counter this replaced was moved by it (CI, 2026-10-12, twice; reproduced with an
   * `analyze` loop beside the test). The owner's word (2026-10-13): count only the app's own writes.
   */
  const footprint = async (since: bigint): Promise<Map<string, { rows: number; fresh: number }>> => {
    // `xmin` is the 32-bit transaction id: comparable with `since` while the ids are in their first epoch.
    expect(since < 2n ** 32n, 'transaction ids still in their first epoch').toBe(true);
    const tables = (await admin.query<{ t: string }>(`
      select format('%I.%I', n.nspname, c.relname) as t from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where c.relkind = 'r' and n.nspname not in ('pg_catalog', 'information_schema') and n.nspname not like 'pg\\_%'
       order by 1`)).rows.map((r) => r.t);
    const out = new Map<string, { rows: number; fresh: number }>();
    for (const t of tables) {
      const r = (await admin.query<{ rows: number; fresh: number }>(
        `select count(*)::int as rows, (count(*) filter (where xmin::text::bigint >= $1))::int as fresh from ${t}`, [Number(since)])).rows[0]!;
      out.set(t, r);
    }
    return out;
  };
  /** The tables written between two footprints: a row of their own transaction ids, or a count that moved. */
  const wrote = (a: Map<string, { rows: number; fresh: number }>, b: Map<string, { rows: number; fresh: number }>): string[] =>
    [...b].filter(([t, x]) => x.fresh > (a.get(t)?.fresh ?? 0) || x.rows !== a.get(t)?.rows).map(([t]) => t);

  beforeAll(async () => {
    const { createDb, createReadOnlyDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    ro = createReadOnlyDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await tx(BIZ, async (t) => {
      await sql`insert into businesses (id, name, timezone, country, currency) values (${BIZ}, 'Advisor Build Co', ${MIDDAY}, 'CN', 'USD')`.execute(t);
      await sql`insert into products (id, business_id, sku, name, unit, is_active) values (${PID}, ${BIZ}, ${REF}, 'Canvas tote', 'pcs', true)`.execute(t);
      for (const [c, cl, name, testing] of [[A, CA, 'Amira Haddad', false], [B, CB, 'Bao Lin', false], [T, CT, 'Me testing', true]] as const) {
        await sql`insert into clients (id, business_id, display_name) values (${cl}, ${BIZ}, ${name})`.execute(t);
        await sql`insert into conversations (id, business_id, client_id, channel, owner_testing) values (${c}, ${BIZ}, ${cl}, 'whatsapp', ${testing})`.execute(t);
      }
      const say = (c: string, dir: 'inbound' | 'outbound', s: number, n: number) =>
        sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
            values (${c}, ${`${RUN}-${c}-${n}`}, ${dir}, 'text', 'Words', now() - interval '20 minutes' + make_interval(secs => ${s}))`.execute(t);
      // Amira: a run of two, answered 600 s after its first; then one answered 60 s later
      await say(A, 'inbound', 0, 1); await say(A, 'inbound', 60, 2); await say(A, 'outbound', 600, 3);
      await say(A, 'inbound', 700, 4); await say(A, 'outbound', 760, 5);
      // Bao: one, unanswered
      await say(B, 'inbound', 100, 1);
      // the owner testing: answered in 5 s, then one unanswered
      await say(T, 'inbound', 0, 1); await say(T, 'outbound', 5, 2); await say(T, 'inbound', 10, 3);
      const order = (ref: string, cl: string, c: string, total: number, currency: string) =>
        sql`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit,
                                agreed_unit_price_usd, total_value_usd, currency, status, confirmed_at)
            values (${ref}, ${BIZ}, ${cl}, ${c}, ${PID}, 10, 'pcs', ${total / 10}, ${total}, ${currency}, 'confirmed', now() - interval '5 minutes')`.execute(t);
      await order(REF, CA, A, 120, 'USD');
      await order(`${REF}-B`, CB, B, 500, 'CNY');
      await order(`${REF}-T`, CT, T, 999, 'USD');
      for (const c of [A, T]) {
        await sql`insert into drafts (business_id, conversation_id, capability, draft_text, status) values (${BIZ}, ${c}, 'quote', 'Waiting', 'pending')`.execute(t);
      }
      await sql`insert into owner_rates (business_id, from_currency, to_currency, rate, stated_at) values (${BIZ}, 'USD', 'CNY', 7.1, '2026-09-20T09:00:00Z')`.execute(t);
    });
    await tx(EMPTY, (t) => sql`insert into businesses (id, name, timezone) values (${EMPTY}, 'Nothing Yet Co', ${MIDDAY})`.execute(t));
  });
  afterAll(async () => { await ro?.destroy(); await db?.destroy(); await admin?.end(); });

  it('the advisor\'s pool cannot write: an insert in a tenant transaction is refused by the database (the app\'s pool is the control)', async () => {
    const write = (on: () => import('../../src/db/client.js').Db) =>
      tx(BIZ, (t) => sql`insert into clients (business_id, display_name) values (${BIZ}, 'Written by the advisor')`.execute(t), on);
    await expect(write(() => ro)).rejects.toThrow(/read-only transaction/);
    await expect(write(() => db)).resolves.toBeDefined();
    // (the control's row has no conversation: it is no customer, and counts in no answer below)
  });

  it('every one of the fifty-five reads runs on it — none writes, none fails — for a workspace with data and one with none', async () => {
    const { READS } = await import('../../src/advisor/reads.js');
    expect(Object.keys(READS)).toHaveLength(55); // Phase 2b — C5, the deals that went nowhere; 2026-11-26 — B10, where things stand; jury fix H1 — H4, H5; rule 189 — P1, the page Copilot is opened over
    for (const biz of [BIZ, EMPTY]) {
      for (const [key, run] of Object.entries(READS)) {
        const sheet = await run(await ctx({ biz, params: { customer: 'Amira', product: 'tote', reference: REF } }));
        expect(sheet.empty || sheet.lines.length > 0, `${biz === BIZ ? 'data' : 'empty'} ${key}`).toBe(true);
        if (sheet.empty) expect(sheet.lines, key).toEqual([]);
      }
    }
  });

  it('asking writes nothing anywhere: no table holds a row the asking wrote, and no count moved (a real write is the control)', async () => {
    // The control: one write by the app is seen, in its table and nowhere else.
    const c0 = await horizon();
    const f0 = await footprint(c0);
    await tx(BIZ, (t) => sql`update businesses set name = name where id = ${BIZ}`.execute(t));
    expect(wrote(f0, await footprint(c0))).toEqual(['public.businesses']);
    // The asking: nothing, anywhere.
    const before = await horizon();
    const f1 = await footprint(before);
    const routes = { a: { id: 'A1' }, b: { id: 'B8' }, c: { id: 'D8' }, d: { id: 'I3' }, e: { id: 'A3', customer: 'Amira' }, f: { id: 'D11', reference: REF } };
    for (const q of Object.keys(routes)) expect((await ask(q, fakeModel(routes))).kind, q).not.toBe('failed');
    expect(wrote(f1, await footprint(before))).toEqual([]);
  }, 120_000);

  it('the figures are the database\'s, and the owner\'s test is in none of them', async () => {
    const { READS } = await import('../../src/advisor/reads.js');
    const show = await import('../../src/api/web/values.js');
    expect((await READS['A1']!(await ctx())).lines).toEqual(['Customers: 2']);
    expect((await READS['A1']!(await ctx({ locale: 'zh' }))).lines).toEqual(['客户：2']);
    const a2 = (await READS['A2']!(await ctx())).lines.join('\n');
    expect(a2).toContain('Amira Haddad');
    expect(a2).not.toContain('Me testing');
    const d1 = (await READS['D1']!(await ctx())).lines;
    expect(d1).toContain('Confirmed orders: 2');
    expect(d1).toContain(`Confirmed sales: ${show.money('en', moneyFromRow('120', 'USD')!)}`);
    expect(d1.join('\n')).not.toMatch(/999/);
    const b1 = (await READS['B1']!(await ctx())).lines;
    // Jury fix C1 (DESK-1): a customer nobody answered needs a person from the first minute, so Bao is counted with
    // the rest, and B7's "wrote last" rows (Block 1 #13) have nobody left who is not already named above.
    expect(b1[0]).toBe('Waiting for you: 2');
    expect(b1.join('\n')).toContain('Amira Haddad — a reply to review');
    expect(b1.join('\n')).toContain('Bao Lin — waiting for a person');
    expect(b1.join('\n')).not.toContain('Customers who wrote last and have no answer yet');
    expect(b1.join('\n')).not.toContain('Me testing');
    const b7 = (await READS['B7']!(await ctx())).lines.join('\n');
    expect(b7).toContain('Bao Lin');
    expect(b7).not.toContain('Me testing');
    // …and a model that picks B7 is answered as B1, recorded as B1: the tie-break of the two overlapping entries.
    const picked = await ask('who is waiting for my reply?', fakeModel({ 'who is waiting for my reply?': { id: 'B7' } }));
    expect(picked.kind).toBe('fact');
    expect(JSON.stringify(picked)).toContain('Waiting for you: 2');      // B1's sheet answered a B7 pick
    expect(JSON.stringify(picked)).toContain('Bao Lin');
  });

  it('B8 · reply times: the median, the replies measured, and — always with them — the messages still unanswered', async () => {
    const { READS } = await import('../../src/advisor/reads.js');
    const show = await import('../../src/api/web/values.js');
    const sheet = await READS['B8']!(await ctx());
    const median = show.timeLeft('en', 330_000);
    expect(median).toBe('5 minutes');
    expect(sheet.lines.slice(1)).toEqual([`Median time to reply: ${median}`, 'Replies measured: 2', 'Customer messages in the period still unanswered: 1']);
    expect(sheet.must).toEqual([median, '2', '1']);
    expect(sheet.lines.join(' ')).not.toMatch(/%/);
    // Jury fix H2: the starting question itself is answered from the records, the model never asked
    const known = await ask('How fast do we reply?', fakeModel({}));
    expect(known).toMatchObject({ kind: 'fact', phrased: false });
    // a sentence that leaves the unanswered out is not shown: the facts are, all three
    const routes = { 'how quick are our replies': { id: 'B8' } };
    const flattering = await ask('how quick are our replies', fakeModel(routes, { 'how quick are our replies': `We reply in a median of ${median}, over 2 replies.` }));
    expect(flattering).toMatchObject({ kind: 'fact', phrased: false });
    expect(flattering.kind === 'fact' && flattering.lines).toContain('Customer messages in the period still unanswered: 1');
    const whole = await ask('how quick are our replies', fakeModel(routes, { 'how quick are our replies': `A median of ${median} over 2 replies; 1 message is still unanswered.` }));
    expect(whole).toMatchObject({ kind: 'fact', phrased: true, text: `A median of ${median} over 2 replies; 1 message is still unanswered.` });
  });

  it('D8 · sales at the owner\'s own rate, the rate and its date said; a total in another currency is said as it is', async () => {
    const { READS } = await import('../../src/advisor/reads.js');
    const show = await import('../../src/api/web/values.js');
    const lines = (await READS['D8']!(await ctx())).lines;
    expect(lines[1]).toBe(`Your rate: 1 USD = 7.1 CNY, set ${show.date('en', new Date('2026-09-20T09:00:00Z'))}`);
    const usd = show.money('en', moneyFromRow('120', 'USD')!);
    const cny = show.money('en', moneyFromRow('852', 'CNY')!);
    expect(lines).toContain(`${usd} = ${cny} at your rate`);
    expect(lines).toContain(`${show.money('en', moneyFromRow('500', 'CNY')!)} (not converted: your rate is for another currency)`);
    // no rate stated: nothing is converted, and no figure is said
    const none = await READS['D8']!(await ctx({ biz: EMPTY }));
    expect(none).toMatchObject({ empty: true, none: 'advisor.none.rate', lines: [] });
  });

  it('a sentence with a figure, a name or a percentage the facts do not carry is thrown away; the facts are the answer', async () => {
    const routes = { 'how many customers': { id: 'A1' } };
    const lie = await ask('how many customers', fakeModel(routes, { 'how many customers': 'You have 3 customers.' }));
    expect(lie).toMatchObject({ kind: 'fact', phrased: false, lines: ['Customers: 2'] });
    const name = await ask('how many customers', fakeModel(routes, { 'how many customers': 'You have 2 customers, like Me testing.' }));
    expect(name).toMatchObject({ kind: 'fact', phrased: false });
    const pct = await ask('how many customers', fakeModel(routes, { 'how many customers': 'You have 2 customers, 2% more.' }));
    expect(pct).toMatchObject({ kind: 'fact', phrased: false });
    const true_ = await ask('how many customers', fakeModel(routes, { 'how many customers': 'You have 2 customers.' }));
    expect(true_).toMatchObject({ kind: 'fact', phrased: true, text: 'You have 2 customers.' });
  });

  it('nothing there: the fixed sentence, and the model is not asked to word anything', async () => {
    const { t } = await import('../../src/api/web/say.js');
    const routes = { a: { id: 'A1' }, d: { id: 'D1' }, r: { id: 'D8' }, o: { id: 'D11', reference: 'NOPE-1' }, c: { id: 'A3', customer: 'Zed' } };
    for (const [q, key, p] of [['a', 'advisor.none.customers', {}], ['d', 'advisor.none.salesNever', {}], ['r', 'advisor.none.rate', {}]] as const) {
      const calls: string[] = [];
      const r = await ask(q, fakeModel(routes, {}, calls), { biz: EMPTY });
      expect(r, q).toMatchObject({ kind: 'none', text: t('en', key, p) });
      expect(calls, q).toEqual([`recognise:${routes[q].id}`]);
    }
    const calls: string[] = [];
    expect(await ask('o', fakeModel(routes, {}, calls))).toMatchObject({ kind: 'none', text: t('en', 'advisor.none.noSuchOrder', { ref: 'NOPE-1' }) });
    expect(await ask('c', fakeModel(routes, {}, calls))).toMatchObject({ kind: 'none', text: t('en', 'advisor.none.noSuchCustomer', { name: 'Zed' }) });
    expect(calls.filter((c) => c.startsWith('phrase'))).toEqual([]);
  });

  it('advice: under its label, standing only on the facts its entry names', async () => {
    const routes = { 'who should I follow up': { id: 'I3' } };
    const r = await ask('who should I follow up', fakeModel(routes));
    expect(r.kind).toBe('opinion');
    if (r.kind !== 'opinion') return;
    expect(r.based).toContain('best customers');
    expect(r.lines.join('\n')).not.toContain('Me testing');
  });

  it('through the app: signed in, a question answered with its door; the page holds no form but the box', async () => {
    await seedRunTenant();
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼',
      provider: 'disabled', secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      autonomyReleased: () => true, resolveDns: async () => { throw new Error('no DNS in this test'); },
      advisorDb: ro, advisorModel: fakeModel({ 'How many customers do I have?': { id: 'A1' } }, { 'How many customers do I have?': 'You have 2 customers.' }),
    });
    await app.ready();
    try {
      const login = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM });
      const cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
      const r = await app.inject({ method: 'POST', url: '/app/advisor', payload: 'q=How%20many%20customers%20do%20I%20have%3F', headers: { cookie, ...FORM } });
      expect(r.statusCode).toBe(200);
      expect(r.body).toContain('<p><bdi>You have 2 customers.</bdi></p>');
      expect(r.body).toContain('<a class="deeper" href="/app/inbox">');
      const signedOut = await app.inject({ method: 'POST', url: '/app/advisor', payload: 'q=How%20many%20customers%20do%20I%20have%3F', headers: FORM });
      expect(signedOut.statusCode).toBe(302);
      expect(signedOut.headers['location']).toBe('/login');
    } finally {
      await app.close();
    }
  });
});
