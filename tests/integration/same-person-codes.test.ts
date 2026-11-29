import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Block P (0244) — P3, THE LINK CODE, AND P6, WHAT THE ASSISTANT MAY READ ACROSS A PERSON.
 *
 *   · a code made on one customer's page, arriving as a message on another customer's row, links the two (proof
 *     'code', nobody's name) and is spent: it works once;
 *   · a code of another workspace, an expired code, or a code arriving on its own row does nothing;
 *   · a pair once said not to be the same person is never linked by a code: it is asked about again instead;
 *   · the assistant's reads (the latest order, the prices given) reach rows that proof links, never a row a person
 *     linked by hand (the owner's decision 2, 2026-11-29);
 *   · a stop on one channel of a person stops follow-ups on every channel of it.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const SHOP = `5a3f0000-0000-4000-8000-${RUN}0001`;
const OTHER = `5a3f0000-0000-4000-8000-${RUN}0002`;
const BY = 'code-test';

type Row = { client: string; conv: string };

d('Block P · the link code and verified reads (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let client: typeof import('../../src/db/client.js');
  let persons: typeof import('../../src/db/persons.js');
  let received: typeof import('../../src/pipeline/received.js');
  let admin: pg.Client;
  let product = '';
  let n = 0;

  const row = async (biz: string, name: string, channel: string): Promise<Row> => {
    n += 1;
    const c = (await admin.query(`insert into clients (business_id, display_name) values ($1, $2) returning id::text as id`, [biz, `${name} ${RUN}`])).rows[0].id as string;
    await admin.query(`insert into client_channels (client_id, channel, channel_user_id) values ($1, $2, $3)`, [c, channel, `${channel}-${RUN}-${n}`]);
    const conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, $3) returning id::text as id`, [biz, c, channel])).rows[0].id as string;
    return { client: c, conv };
  };
  const asShop = <T>(biz: string, fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => client.withTenantTx(db, biz as never, fn);
  const personOf = async (id: string) => (await admin.query(`select person_id::text as p from clients where id = $1`, [id])).rows[0].p as string;
  const say = (biz: string, r: Row, text: string) => asShop(biz, (tx) => received.recordTypedMessage(tx, r.conv, `m-${randomUUID()}`, text));
  const codeFor = (biz: string, r: Row) => asShop(biz, (tx) => persons.makeLinkCode(tx, r.client, BY));

  beforeAll(async () => {
    client = await import('../../src/db/client.js');
    persons = await import('../../src/db/persons.js');
    received = await import('../../src/pipeline/received.js');
    db = client.createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    for (const [id, name] of [[SHOP, `Code Shop ${RUN}`], [OTHER, `Code Other ${RUN}`]] as const) {
      await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [id, name]);
    }
    product = (await admin.query(`insert into products (business_id, sku, name) values ($1, $2, 'Tote') returning id::text as id`, [SHOP, `SC-${RUN}`])).rows[0].id;
  });

  afterAll(async () => {
    await admin?.end();
    await db?.destroy();
  });

  it('a code sent from the other account links the two, once, with the proof and nobody\'s name', async () => {
    const wa = await row(SHOP, 'Sara WA', 'whatsapp');
    const ig = await row(SHOP, 'Sara IG', 'instagram');
    const code = await codeFor(SHOP, wa);
    expect(code).toMatch(/^P-[A-HJ-NP-Z2-9]{8}$/);
    expect((await asShop(SHOP, (tx) => persons.linkCodeOf(tx, wa.client)))?.code).toBe(code);
    // On its own row, the code is nothing.
    await say(SHOP, wa, code);
    expect(await personOf(wa.client)).toBe(wa.client);
    // From the other account, written in a sentence and in lower case: one person.
    await say(SHOP, ig, `hi, here is my code ${code.toLowerCase()} thanks`);
    expect(await personOf(ig.client)).toBe(await personOf(wa.client));
    const ev = (await admin.query(`select kind, proof, by_who from person_events where client_a = $1 and client_b = $2`, [wa.client, ig.client])).rows;
    expect(ev).toEqual([{ kind: 'linked', proof: 'code', by_who: null }]);
    expect((await admin.query(`select count(*)::int as n from person_link_codes where client_id = $1`, [wa.client])).rows[0].n).toBe(0);
    // Spent: sent again from a third account, it links nothing.
    const mail = await row(SHOP, 'Sara Mail', 'email');
    await say(SHOP, mail, code);
    expect(await personOf(mail.client)).toBe(mail.client);
  });

  it('a code of another workspace, an expired code, or a near miss does nothing', async () => {
    const theirs = await row(OTHER, 'Omar', 'whatsapp');
    const mine = await row(SHOP, 'Omar', 'instagram');
    const code = await codeFor(OTHER, theirs);
    await say(SHOP, mine, code);
    expect(await personOf(mine.client)).toBe(mine.client);
    expect((await admin.query(`select count(*)::int as n from person_link_codes where code = $1`, [code])).rows[0].n).toBe(1);

    const a = await row(SHOP, 'Lina A', 'whatsapp');
    const b = await row(SHOP, 'Lina B', 'messenger');
    const old = await codeFor(SHOP, a);
    await admin.query(`update person_link_codes set expires_at = now() - interval '1 minute' where code = $1`, [old]);
    await say(SHOP, b, old);
    expect(await personOf(b.client)).toBe(b.client);
    // A fresh code replaces the old one; the code inside a longer word is not the code.
    const fresh = await codeFor(SHOP, a);
    expect(fresh).not.toBe(old);
    await say(SHOP, b, `X${fresh}`);
    expect(await personOf(b.client)).toBe(b.client);
    await say(SHOP, b, fresh);
    expect(await personOf(b.client)).toBe(a.client);
  });

  it('a pair once said not to be the same person is asked about again, never linked by a code', async () => {
    const a = await row(SHOP, 'Nadia A', 'whatsapp');
    const b = await row(SHOP, 'Nadia B', 'instagram');
    await asShop(SHOP, (tx) => persons.dismissPair(tx, a.client, b.client, BY));
    const code = await codeFor(SHOP, a);
    await say(SHOP, b, code);
    expect(await personOf(b.client)).toBe(b.client);
    const s = (await admin.query(`select state, reason, dismissed_at is not null as once from person_suggestions where client_a = least($1::uuid, $2::uuid) and client_b = greatest($1::uuid, $2::uuid)`, [a.client, b.client])).rows;
    expect(s).toEqual([{ state: 'open', reason: 'code', once: true }]);
    expect((await asShop(SHOP, (tx) => persons.openSuggestions(tx))).some((x) => x.reason === 'code')).toBe(true);
  });

  it('the assistant reads orders and prices across proof, never across a link a person made by hand', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const wa = await row(SHOP, 'Hind WA', 'whatsapp');
    const ig = await row(SHOP, 'Hind IG', 'instagram');
    const byHand = await row(SHOP, 'Hind Hand', 'messenger');
    await admin.query(`update clients set phone = $2 where id = $1`, [wa.client, `2126${RUN.replace(/[^0-9]/g, '1').slice(0, 8)}`]);
    const code = await codeFor(SHOP, wa);
    await say(SHOP, ig, code);
    await asShop(SHOP, (tx) => persons.linkPersons(tx, wa.client, byHand.client, BY));
    expect(await personOf(byHand.client)).toBe(wa.client);
    // The order was placed on WhatsApp.
    const order = (await admin.query(`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, status)
      values ($1, $2, $3, $4, $5, 1, 'pcs', 'confirmed') returning id::text as id`, [`SC-${RUN}-1`, SHOP, wa.client, wa.conv, product])).rows[0].id;
    await admin.query(`insert into order_updates (business_id, order_id, state, by_actor) values ($2, $1, 'confirmed', 'owner')`, [order, SHOP]);
    const verified = async (r: Row) => (await asShop(SHOP, async (tx) => (await tx.selectNoFrom((eb) => eb.fn<string[]>('person_verified_rows', [eb.val(r.client)]).as('v')).execute())[0]!.v));
    expect([...await verified(ig)].sort()).toEqual([ig.client, wa.client].sort());
    expect(await verified(byHand)).toEqual([byHand.client]);
    const latest = (r: Row) => asShop(SHOP, (tx) => tenantRepos(tx, SHOP as never).orders.latestForClient(r.client as never));
    expect((await latest(ig))?.reference).toBe(`SC-${RUN}-1`);
    expect(await latest(byHand)).toBeNull();
    // Unlinked, the code's proof no longer counts.
    await asShop(SHOP, (tx) => persons.unlinkPerson(tx, ig.client, BY));
    expect(await verified(ig)).toEqual([ig.client]);
    expect(await latest(ig)).toBeNull();
  });

  it('a stop on one channel of a person stops follow-ups on every channel of it', async () => {
    const { followUpRefusal } = await import('../../src/db/followUps.js');
    const wa = await row(SHOP, 'Rim WA', 'whatsapp');
    const mail = await row(SHOP, 'Rim Mail', 'email');
    const run = (r: Row) => ({ conversation_id: r.conv, client_id: r.client, business_id: SHOP, quoted_at: new Date(Date.now() + 86_400_000), episode_message_id: null }) as never;
    const account = (await admin.query(`select channel_user_id as a from client_channels where client_id = $1`, [wa.client])).rows[0].a;
    await admin.query(`insert into opt_outs (business_id, channel, identity) values ($1, 'whatsapp', $2)`, [SHOP, account]);
    expect(await asShop(SHOP, (tx) => followUpRefusal(tx, SHOP as never, run(mail)))).not.toBe('opted_out');
    await asShop(SHOP, (tx) => persons.linkPersons(tx, wa.client, mail.client, BY));
    expect(await asShop(SHOP, (tx) => followUpRefusal(tx, SHOP as never, run(mail)))).toBe('opted_out');
  });
});
