import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Block P (0244) — the independent tester's three defects, kept as regression tests. Each failed on the branch before
 * its fix (2026-11-29): typed identities became claims (suggestions only, never read by the assistant), the
 * assistant's walk reads proven identities held by at most two rows, and the Customers list is one row per person.
 *
 *   1. P6 · a stranger who TYPES another customer's e-mail address gets that customer's order: `saveEmail` writes the
 *      typed address to `clients.email`, the sweep treats it as proof ('same_email'), and `latestForClient` then reads
 *      the other customer's order (reference, state, tracking) for the stranger's "where is my order?".
 *   2. P6 · a phone three rows share is not proof for the sweep (a suggestion), but once a person links two of those
 *      rows by hand, `person_verified_rows` reads the shared phone as proof: a hand link reaches the assistant.
 *   3. The Customers list (`readCustomersPage`) is not grouped by person: a linked person is two rows, and each row
 *      shows the WHOLE person's spend, so the person's money is shown twice.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const SHOP = `7e57e700-0000-4000-8000-${RUN}0001`;
const DIGITS = String(parseInt(RUN, 16) % 1_000_000_000).padStart(9, '0');

d('Block P · claims are not proof, and a person is one row (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let withTenantTx: typeof import('../../src/db/client.js').withTenantTx;
  let admin: pg.Client;
  let product = '';
  let n = 0;

  const row = async (name: string, cols: { phone?: string; email?: string }, channel: string, account: string) => {
    const client = (await admin.query(`insert into clients (business_id, display_name, phone, email) values ($1, $2, $3, $4) returning id::text as id`,
      [SHOP, name, cols.phone ?? null, cols.email ?? null])).rows[0].id as string;
    await admin.query(`insert into client_channels (client_id, channel, channel_user_id) values ($1, $2, $3)`, [client, channel, account]);
    const conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, $3) returning id::text as id`,
      [SHOP, client, channel])).rows[0].id as string;
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'hello', now())`, [conv]);
    return { client, conv };
  };
  const order = async (r: { client: string; conv: string }, total: number, tracking: string | null = null) => {
    n += 1;
    const id = (await admin.query(`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit,
        total_value_usd, currency, status, tracking_reference)
      values ($1, $2, $3, $4, $5, 1, 'pcs', $6, 'USD', 'confirmed', $7) returning id::text as id`,
      [`TS-${RUN}-${n}`, SHOP, r.client, r.conv, product, total, tracking])).rows[0].id as string;
    await admin.query(`insert into order_updates (business_id, order_id, state, by_actor) values ($1, $2, 'shipped', 'owner')`, [SHOP, id]);
    return `TS-${RUN}-${n}`;
  };
  const sweep = async () => (await admin.query(`select persons_auto_link_due(500, $1) as r`, [SHOP])).rows[0].r;
  const asShop = <T>(fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => withTenantTx(db, SHOP as never, fn);

  beforeAll(async () => {
    const client = await import('../../src/db/client.js');
    db = client.createDb(DATABASE_URL!);
    withTenantTx = client.withTenantTx;
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [SHOP, `Tester Shop ${RUN}`]);
    product = (await admin.query(`insert into products (business_id, sku, name) values ($1, $2, 'Lip balm') returning id::text as id`,
      [SHOP, `TS-${RUN}`])).rows[0].id;
  });

  afterAll(async () => {
    await admin?.end();
    await db?.destroy();
  });

  it('1 · an e-mail a stranger TYPED is not proof: their "where is my order?" never reads another customer\'s order', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const victim = await row(`Victim ${RUN}`, {}, 'email', `victim.${RUN}@shop.test`);
    const ref = await order(victim, 40, `TRACK-${RUN}`);
    const stranger = await row(`Stranger ${RUN}`, {}, 'instagram', `ig-stranger-${RUN}`);
    // What the turn does when the stranger writes "my e-mail is victim…@shop.test" (turn.ts → clients.saveEmail).
    await asShop((tx) => tenantRepos(tx, SHOP as never).clients.saveEmail(stranger.client as never, `Victim.${RUN}@shop.test` as never));
    await sweep();
    const seen = await asShop((tx) => tenantRepos(tx, SHOP as never).orders.latestForClient(stranger.client as never));
    // Should be null: the stranger has no order. Before the fix: the victim's order, its reference and tracking.
    expect(seen?.reference ?? null, `stranger was told ${seen?.reference} / ${seen?.update.trackingReference}`).not.toBe(ref);
    expect(seen).toBeNull();
  });

  it('2 · a phone three rows share stays no proof for the assistant after a person links two of them by hand', async () => {
    const a = await row(`Shared A ${RUN}`, { phone: `214${DIGITS}` }, 'whatsapp', `214${DIGITS}`);
    const b = await row(`Shared B ${RUN}`, { phone: `+214 ${DIGITS}` }, 'instagram', `ig-b-${RUN}`);
    await row(`Shared C ${RUN}`, { phone: `00214${DIGITS}` }, 'messenger', `fb-c-${RUN}`);
    await sweep();
    expect((await admin.query(`select count(distinct person_id)::int as n from clients where id = any($1::uuid[])`, [[a.client, b.client]])).rows[0].n).toBe(2);
    await order(a, 25);
    await asShop((tx) => sql`select person_link(${a.client}::uuid, ${b.client}::uuid, 'owner')`.execute(tx));
    const reach = await asShop(async (tx) => (await sql<{ r: string[] }>`select person_verified_rows(${b.client}::uuid)::text[] as r`.execute(tx)).rows[0]!.r);
    // Should be [b] only: the link is a person's, and the phone was judged not proof. Before the fix: [b, a].
    expect(reach).toEqual([b.client]);
  });

  it('3 · the Customers list shows a linked person once, and their spend once', async () => {
    const { readCustomersPage } = await import('../../src/db/customers.js');
    const tag = `Pairlist${RUN}`;
    const wa = await row(`${tag} WA`, {}, 'whatsapp', `215${DIGITS}`);
    const ig = await row(`${tag} IG`, {}, 'instagram', `ig-pl-${RUN}`);
    await order(wa, 100);
    await order(ig, 50);
    await asShop((tx) => sql`select person_link(${wa.client}::uuid, ${ig.client}::uuid, 'owner')`.execute(tx));
    const page = await asShop((tx) => readCustomersPage(tx, { businessId: SHOP as never, q: tag }));
    const shown = page.rows.map((r) => ({ id: r.clientId, spent: r.value.spent ? Number(r.value.spent.amount) : null }));
    // Before the fix: two rows, each showing 150 — the person's 150 shown twice.
    expect(shown.reduce((s, r) => s + (r.spent ?? 0), 0), JSON.stringify(shown)).toBe(150);
    expect(shown).toHaveLength(1);
  });
});
