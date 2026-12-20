import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Block P (0244) — THE SAME PERSON, LINKED.
 *
 * One shop, over Postgres, the app role under row security where the app acts:
 *
 *   · every customer row is its own person until a link; a new row is too;
 *   · the sweep links an exact phone (written another way) and an exact e-mail (another case), with the proof;
 *     it suggests — never links — a phone three rows share and the same full name on another channel;
 *   · a link moves NOTHING: every conversation, message and order stays on the row it was written on;
 *   · unlink restores exactly what was there, and the pair is never linked automatically again;
 *   · the main row can be changed, and a main row leaving hands the person to the oldest of the rest;
 *   · the database holds the shape: no direct write of person_id, no person of another workspace, at most 20 rows;
 *   · the app role cannot write the history or the suggestions, and another workspace sees none of them;
 *   · P2 — a deletion of one row reaches a row linked by a person with nothing else in common, and erases the
 *     history and suggestions with them.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const SHOP = `5a3e0000-0000-4000-8000-${RUN}0001`;
const OTHER = `5a3e0000-0000-4000-8000-${RUN}0002`;
const DIGITS = String(parseInt(RUN, 16) % 1_000_000_000).padStart(9, '0');
const PHONE = `212${DIGITS}`;
const PHONE_WRITTEN = `+212 ${DIGITS.slice(0, 3)}-${DIGITS.slice(3, 6)} ${DIGITS.slice(6)}`;
const EMAIL = `amal.${RUN}@buyer.test`;
const BY = 'person-test';

type Row = { client: string; conv: string };

d('Block P · the same person, linked (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let withTenantTx: typeof import('../../src/db/client.js').withTenantTx;
  let admin: pg.Client;

  const row = async (biz: string, name: string | null, cols: { phone?: string; email?: string }, channel: string, account: string): Promise<Row> => {
    const client = (await admin.query(`insert into clients (business_id, display_name, phone, email) values ($1, $2, $3, $4) returning id::text as id`,
      [biz, name, cols.phone ?? null, cols.email ?? null])).rows[0].id as string;
    await admin.query(`insert into client_channels (client_id, channel, channel_user_id) values ($1, $2, $3)`, [client, channel, account]);
    const conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, $3) returning id::text as id`,
      [biz, client, channel])).rows[0].id as string;
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', $2, now())`, [conv, `hello from ${channel}`]);
    return { client, conv };
  };
  let product = '';
  let orders = 0;
  const order = async (r: Row, email: string) => {
    orders += 1;
    await admin.query(`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, client_email, status)
      values ($1, $2, $3, $4, $5, 1, 'pcs', $6, 'confirmed')`, [`SP-${RUN}-${orders}`, SHOP, r.client, r.conv, product, email]);
  };
  const personOf = async (id: string) => (await admin.query(`select person_id::text as p from clients where id = $1`, [id])).rows[0].p as string;
  // The sweep, for this test's two shops only: other test files' customers running beside it are left alone.
  const sweep = async () => {
    const [a, b] = await Promise.all([SHOP, OTHER].map(async (biz) => (await admin.query(`select persons_auto_link_due(500, $1) as r`, [biz])).rows[0].r as { rows: number; linked: number; failed: number }));
    return { rows: a!.rows + b!.rows, linked: a!.linked + b!.linked, failed: a!.failed + b!.failed };
  };
  const asShop = <T>(biz: string, fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => withTenantTx(db, biz as never, fn);
  const call = (biz: string, q: ReturnType<typeof sql>) => asShop(biz, async (tx) => (await q.execute(tx)).rows);
  /** Every row a link might have moved, as it stands — compared before and after. */
  const footprint = async (rows: Row[]) => (await admin.query(`
    select c.id::text, (select count(*) from conversations v where v.client_id = c.id)::int as conversations,
           (select count(*) from messages m join conversations v on v.id = m.conversation_id where v.client_id = c.id)::int as messages,
           (select count(*) from client_channels cc where cc.client_id = c.id)::int as accounts,
           (select count(*) from orders o where o.client_id = c.id)::int as orders,
           c.display_name, c.phone, c.email
      from clients c where c.id = any($1::uuid[]) order by c.id`, [rows.map((r) => r.client)])).rows;

  const R = {} as Record<'wa' | 'ig' | 'mail' | 'tg' | 'crowd1' | 'crowd2' | 'crowd3' | 'name1' | 'name2' | 'elsewhere', Row>;

  beforeAll(async () => {
    const client = await import('../../src/db/client.js');
    db = client.createDb(DATABASE_URL!);
    withTenantTx = client.withTenantTx;
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    for (const [id, name] of [[SHOP, `Person Shop ${RUN}`], [OTHER, `Person Other ${RUN}`]] as const) {
      await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [id, name]);
    }
    product = (await admin.query(`insert into products (business_id, sku, name) values ($1, $2, 'Tote') returning id::text as id`, [SHOP, `SP-${RUN}`])).rows[0].id;
    R.wa = await row(SHOP, `Amal ${RUN}`, { phone: PHONE }, 'whatsapp', PHONE);
    R.ig = await row(SHOP, `amal.ig.${RUN}`, { phone: PHONE_WRITTEN }, 'instagram', `ig-${RUN}`);
    R.mail = await row(SHOP, `Amal Mail ${RUN}`, { email: EMAIL.toUpperCase() }, 'email', EMAIL.toUpperCase());
    // An order from the Instagram row carries the e-mail, TYPED in a chat: a claim, so only a suggestion.
    await order(R.ig, EMAIL);
    R.tg = await row(SHOP, null, {}, 'telegram', `tg-${RUN}`);
    // One office line, three rows: not one person's for certain.
    R.crowd1 = await row(SHOP, `Office A ${RUN}`, { phone: `213${DIGITS}` }, 'whatsapp', `213${DIGITS}`);
    R.crowd2 = await row(SHOP, `Office B ${RUN}`, { phone: `+213${DIGITS}` }, 'instagram', `ig-crowd2-${RUN}`);
    R.crowd3 = await row(SHOP, `Office C ${RUN}`, { phone: `00213${DIGITS}` }, 'messenger', `fb-crowd3-${RUN}`);
    // The same full name on two channels, nothing else in common.
    R.name1 = await row(SHOP, `Youssef  Benali${RUN}`, {}, 'instagram', `ig-yb-${RUN}`);
    R.name2 = await row(SHOP, `youssef benali${RUN}`, {}, 'messenger', `fb-yb-${RUN}`);
    // The same person in another shop is that shop's customer.
    R.elsewhere = await row(OTHER, `Amal ${RUN}`, { phone: PHONE, email: EMAIL }, 'whatsapp', PHONE);
  });

  afterAll(async () => {
    await admin?.end();
    await db?.destroy();
  });

  it('a new row is its own person, and nobody writes person_id directly', async () => {
    for (const r of Object.values(R)) expect(await personOf(r.client)).toBe(r.client);
    await expect(admin.query(`update clients set person_id = $1 where id = $2`, [R.wa.client, R.ig.client]))
      .rejects.toMatchObject({ constraint: 'clients_person_write' });
    // Not even the app role in its own workspace, and not by setting the trigger's own switch (the independent test).
    await expect(call(SHOP, sql`update clients set person_id = ${R.wa.client}::uuid where id = ${R.ig.client}::uuid`))
      .rejects.toThrow(/permission denied/);
    await expect(asShop(SHOP, async (tx) => {
      await sql`select set_config('nomi.person_write', 'on', true)`.execute(tx);
      await sql`update clients set person_id = ${R.wa.client}::uuid where id = ${R.ig.client}::uuid`.execute(tx);
    })).rejects.toThrow(/permission denied/);
    await expect(call(SHOP, sql`update clients set person_checked_at = null where id = ${R.ig.client}::uuid`)).rejects.toThrow(/permission denied/);
  });

  it('keeps returning messages and replies on each linked account and shows their history together', async () => {
    const { ensureConversation, enqueueOutboundRow } = await import('../../src/db/channels.js');
    const { loadCustomerProfile } = await import('../../src/db/customerProfile.js');
    const shop = randomUUID() as import('../../src/core/types/ids.js').BusinessId;
    const accounts = [
      ['whatsapp', '14155550133'], ['instagram', 'scoped-account'], ['messenger', 'scoped-account'],
    ] as const;
    await admin.query("insert into businesses (id, name) values ($1, 'Linked channels')", [shop]);
    await asShop(shop, async (tx) => {
      const threads = [];
      for (const [channel, address] of accounts) {
        threads.push(await ensureConversation(tx, shop, address, 'Taylor', channel));
      }
      expect(new Set(threads.map((t) => t.clientId)).size).toBe(3);
      const main = threads[0]!;
      for (const thread of threads.slice(1)) {
        await sql`select person_link(${main.clientId}::uuid, ${thread.clientId}::uuid, ${BY})`.execute(tx);
      }
      expect((await loadCustomerProfile(tx, shop, main.clientId, main.conversationId)).firstWrote).toBeNull();
      for (const [index, [channel, address]] of accounts.entries()) {
        const thread = await ensureConversation(tx, shop, address, null, channel);
        expect(thread).toEqual(threads[index]);
        await sql`insert into messages(conversation_id, direction, text_content, sent_at, is_duplicate)
          values (${thread.conversationId}, 'inbound', ${channel}, now() - make_interval(days => ${3-index}::int), false),
                 (${thread.conversationId}, 'inbound', 'duplicate delivery', now() + make_interval(days => ${3-index}::int), true)`.execute(tx);
        await sql`insert into client_channels(business_id, client_id, channel, channel_user_id)
          values (${shop}, ${thread.clientId}, ${channel}, ${'older-' + address})`.execute(tx);
        await sql`update client_channels set last_inbound_at = now()
          where client_id = ${thread.clientId} and channel = ${channel} and channel_user_id = ${address}`.execute(tx);
        const reply = await enqueueOutboundRow(tx, shop, thread.conversationId, 'Thanks', 'owner');
        expect((await sql`select channel, to_wa_id from outbound_messages where id = ${reply}::uuid`.execute(tx)).rows)
          .toEqual([{ channel, to_wa_id: address }]);
      }
      await sql`insert into messages(conversation_id, direction, text_content, sent_at, is_duplicate)
        values (${main.conversationId}, 'inbound', 'old duplicate', now() - interval '10 days', true)`.execute(tx);
      const profile = await loadCustomerProfile(tx, shop, main.clientId, main.conversationId);
      const { loadCustomerPanel } = await import('../../src/db/customerPanel.js');
      const panel = await loadCustomerPanel(tx, main.conversationId);
      expect(panel?.firstWrote).toEqual(profile.firstWrote);
      expect(panel?.address).toBe(accounts[0][1]);
      const { readCustomersPage } = await import('../../src/db/customers.js');
      const { loadCustomerCard } = await import('../../src/db/customerCard.js');
      const directory = await readCustomersPage(tx, { businessId: shop });
      expect(directory.rows).toHaveLength(1);
      expect(directory.rows[0]?.conversationId).toBe(threads[2]!.conversationId);
      expect(directory.rows[0]?.lastContactAt).toEqual(profile.conversations[0]?.at);
      expect((await loadCustomerCard(tx, main.clientId))?.conversationId).toBe(threads[2]!.conversationId);
      expect(profile.firstWrote).toEqual(profile.conversations[2]?.at);
      expect(profile.conversations.map((c) => [c.channel, c.said]).sort())
        .toEqual(accounts.map(([channel]) => [channel, channel]).sort());
    });
  });

  it('every other column of clients stays writable by the app', async () => {
    const cols = (await admin.query(`select attname from pg_attribute where attrelid = 'clients'::regclass and attnum > 0
      and not attisdropped and attname not in ('person_id', 'person_checked_at',
      'not_customer_kind', 'not_customer_at', 'not_customer_by')`)).rows.map((r) => r.attname as string);
    const missing = (await admin.query(`select c from unnest($1::text[]) c where not has_column_privilege('nomi_app', 'clients', c, 'UPDATE')`, [cols])).rows;
    expect(missing).toEqual([]);
    expect(cols.length).toBeGreaterThan(10);
  });

  it('the sweep links an exact phone with its proof, a typed e-mail only suggests, and nothing moves', async () => {
    const before = await footprint([R.wa, R.ig, R.mail]);
    const done = await sweep();
    expect(done.failed).toBe(0);
    const main = await personOf(R.wa.client);
    expect(main).toBe(R.wa.client); // the oldest main row keeps the person
    expect(await personOf(R.ig.client)).toBe(main);
    // The e-mail on the Instagram order was typed there: the e-mail row is suggested, never linked by itself.
    expect(await personOf(R.mail.client)).toBe(R.mail.client);
    const typed = (await admin.query(`select reason from person_suggestions where state = 'open'
      and client_a = least($1::uuid, $2::uuid) and client_b = greatest($1::uuid, $2::uuid)`, [R.ig.client, R.mail.client])).rows;
    expect(typed).toEqual([{ reason: 'typed_email' }]);
    expect(await footprint([R.wa, R.ig, R.mail])).toEqual(before);
    const proofs = (await admin.query(`select proof, by_who from person_events where business_id = $1 and kind = 'linked' order by at`, [SHOP])).rows;
    expect(proofs.map((p) => p.proof)).toEqual(['same_phone']);
    expect(proofs.every((p) => p.by_who === null)).toBe(true);
    // A person who checked links it (the rest of this file needs the three as one person).
    await call(SHOP, sql`select person_link(${R.ig.client}::uuid, ${R.mail.client}::uuid, ${BY})`);
    expect(await personOf(R.mail.client)).toBe(main);
    // The other shop's Amal is not reached.
    expect(await personOf(R.elsewhere.client)).toBe(R.elsewhere.client);
    // Nothing for the Telegram row, and the sweep does not look at a looked-at row again.
    expect(await personOf(R.tg.client)).toBe(R.tg.client);
    const again = await admin.query(`select count(*)::int as n from clients where business_id = $1 and person_checked_at is null`, [SHOP]);
    expect(again.rows[0].n).toBe(0);
  });

  it('a phone three rows share and the same full name are suggestions, never links', async () => {
    for (const c of [R.crowd1, R.crowd2, R.crowd3, R.name1, R.name2]) expect(await personOf(c.client)).toBe(c.client);
    const open = (await admin.query(`select reason, client_a::text, client_b::text from person_suggestions where business_id = $1 and state = 'open'`, [SHOP])).rows;
    const pair = (a: Row, b: Row) => [a.client, b.client].sort().join(' ');
    const has = (reason: string, a: Row, b: Row) => open.some((s) => s.reason === reason && `${s.client_a} ${s.client_b}` === pair(a, b));
    expect(has('shared_phone', R.crowd1, R.crowd2)).toBe(true);
    expect(has('shared_phone', R.crowd2, R.crowd3)).toBe(true);
    expect(has('same_name', R.name1, R.name2)).toBe(true);
    // The app reads them in its own workspace, and another workspace reads none.
    expect((await call(SHOP, sql`select id from person_suggestions where state = 'open'`)).length).toBe(open.length);
    expect((await call(OTHER, sql`select id from person_suggestions`)).length).toBe(0);
    // …and cannot write them.
    await expect(call(SHOP, sql`update person_suggestions set state = 'linked'`)).rejects.toThrow(/permission denied/);
    await expect(call(SHOP, sql`insert into person_events (business_id, client_a, kind, by_who) values (${SHOP}::uuid, ${R.tg.client}::uuid, 'dismissed', 'x')`))
      .rejects.toThrow(/permission denied/);
  });

  it('a person links a suggestion; the suggestion closes and the history names them', async () => {
    const main = (await call(SHOP, sql`select person_link(${R.name1.client}::uuid, ${R.name2.client}::uuid, ${BY}) as m`))[0] as { m: string };
    expect(main.m).toBe(R.name1.client);
    expect(await personOf(R.name2.client)).toBe(R.name1.client);
    const s = (await admin.query(`select state, decided_by from person_suggestions where client_a = least($1::uuid, $2::uuid) and client_b = greatest($1::uuid, $2::uuid)`,
      [R.name1.client, R.name2.client])).rows[0];
    expect(s).toEqual({ state: 'linked', decided_by: BY });
    const e = (await admin.query(`select kind, proof, by_who from person_events where client_a = $1 and client_b = $2`, [R.name1.client, R.name2.client])).rows;
    expect(e).toEqual([{ kind: 'linked', proof: 'person', by_who: BY }]);
  });

  it('another workspace cannot link, unlink or reach these rows', async () => {
    await expect(call(OTHER, sql`select person_link(${R.elsewhere.client}::uuid, ${R.tg.client}::uuid, ${BY})`)).rejects.toThrow(/this workspace/);
    await expect(call(OTHER, sql`select person_unlink(${R.ig.client}::uuid, ${BY})`)).rejects.toThrow(/no customer/);
    expect(await personOf(R.ig.client)).toBe(R.wa.client);
  });

  it('unlink restores exactly what was there, and the pair is never linked automatically again', async () => {
    const before = await footprint([R.wa, R.ig, R.mail]);
    await call(SHOP, sql`select person_unlink(${R.mail.client}::uuid, ${BY})`);
    expect(await personOf(R.mail.client)).toBe(R.mail.client);
    expect(await personOf(R.ig.client)).toBe(R.wa.client);
    expect(await footprint([R.wa, R.ig, R.mail])).toEqual(before);
    const dismissed = (await admin.query(`select count(*)::int as n from person_suggestions where state = 'dismissed'
      and (client_a = $1 or client_b = $1)`, [R.mail.client])).rows[0].n;
    expect(dismissed).toBe(2);
    // The sweep looks again (a new order) and does not link it back.
    await order(R.mail, EMAIL);
    await sweep();
    expect(await personOf(R.mail.client)).toBe(R.mail.client);
  });

  it('the main row can change, and a main row leaving hands the person to the oldest of the rest', async () => {
    await call(SHOP, sql`select person_set_main(${R.ig.client}::uuid, ${BY})`);
    expect(await personOf(R.wa.client)).toBe(R.ig.client);
    expect(await personOf(R.ig.client)).toBe(R.ig.client);
    await call(SHOP, sql`select person_link(${R.ig.client}::uuid, ${R.tg.client}::uuid, ${BY})`);
    expect(await personOf(R.tg.client)).toBe(R.ig.client);
    await call(SHOP, sql`select person_unlink(${R.ig.client}::uuid, ${BY})`);
    expect(await personOf(R.ig.client)).toBe(R.ig.client);
    expect(await personOf(R.wa.client)).toBe(R.wa.client); // the oldest of the rest
    expect(await personOf(R.tg.client)).toBe(R.wa.client);
    // Back together for the deletion below.
    await call(SHOP, sql`select person_link(${R.wa.client}::uuid, ${R.ig.client}::uuid, ${BY})`);
    expect(await personOf(R.ig.client)).toBe(R.wa.client);
  });

  it('an accountant cannot change who is one person', async () => {
    const acc = (await admin.query(`insert into people (business_id, name, kind) values ($1, 'Acc', 'accountant') returning id::text as id`, [SHOP])).rows[0].id as string;
    const { asViewer } = await import('../../src/db/viewer.js');
    await expect(asViewer(acc, () => call(SHOP, sql`select person_unlink(${R.tg.client}::uuid, ${BY})`))).rejects.toThrow();
    expect(await personOf(R.tg.client)).toBe(R.wa.client);
  });

  it('one person holds at most 20 rows', async () => {
    const many: Row[] = [];
    for (let i = 0; i < 20; i += 1) many.push(await row(SHOP, null, {}, 'web_chat', `wc-${RUN}-${i}`));
    for (let i = 1; i < 20; i += 1) await call(SHOP, sql`select person_link(${many[0]!.client}::uuid, ${many[i]!.client}::uuid, ${BY})`);
    const extra = await row(SHOP, null, {}, 'web_chat', `wc-${RUN}-x`);
    await expect(call(SHOP, sql`select person_link(${many[0]!.client}::uuid, ${extra.client}::uuid, ${BY})`)).rejects.toThrow(/at most 20/);
  });

  it('P2 · a deletion reaches the row linked by a person, and the history and suggestions go with them', async () => {
    // The Telegram row shares no phone, e-mail or account with anyone: only the link reaches it.
    const reach = (await admin.query(`select x::text as id from unnest(same_person_clients($1::uuid, $2::uuid)) x`, [SHOP, R.wa.client])).rows.map((r) => r.id);
    expect(reach[0]).toBe(R.wa.client);
    expect(new Set(reach)).toEqual(new Set([R.wa.client, R.ig.client, R.tg.client, R.mail.client]));
    const req = (await admin.query(`insert into deletion_requests (business_id, scope, client_id, asked_by, subject_note) values ($1, 'buyer', $2, 'owner', 'asked') returning id::text as id`,
      [SHOP, R.wa.client])).rows[0].id as string;
    const out = (await admin.query(`select carry_out_customer_request($1::uuid, $2::uuid, 'Operator Test', 'operator') as r`, [SHOP, req])).rows[0].r;
    expect(new Set(out.same_person)).toEqual(new Set([R.ig.client, R.tg.client, R.mail.client]));
    const left = (await admin.query(`select count(*)::int as n from person_events where client_a = any($1::uuid[]) or client_b = any($1::uuid[])`,
      [reach])).rows[0].n;
    expect(left).toBe(0);
    const sugg = (await admin.query(`select count(*)::int as n from person_suggestions where client_a = any($1::uuid[]) or client_b = any($1::uuid[])`,
      [reach])).rows[0].n;
    expect(sugg).toBe(0);
    // Each erased row is its own person again: nothing points at an erased main row.
    for (const id of reach) expect(await personOf(id)).toBe(id);
    expect((await admin.query(`select count(*)::int as n from messages where conversation_id = $1`, [R.tg.conv])).rows[0].n).toBe(0);
    // The other shop's Amal is untouched.
    expect((await admin.query(`select count(*)::int as n from messages where conversation_id = $1`, [R.elsewhere.conv])).rows[0].n).toBe(1);
  });
});
