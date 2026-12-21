/**
 * JURY FIXES E5 AND E7 (2026-12-07) — the workspace's one search and the alerts list, against a real database.
 *
 * Search finds a customer by name, a conversation by the customer's own words, a product by name or SKU and an order
 * by its reference; it never finds a customer marked "not a customer", another workspace's rows, or a `%` typed as a
 * word. The alerts list counts what C4's batched alerts tell of (0249), read now: a reply waiting for the owner's OK,
 * a customer whose 24-hour window closes within three hours, a message that did not reach its customer today.
 */
import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createDb, withTenantTx, type Db, type Tx } from '../../src/db/client.js';
import { parseBusinessId } from '../../src/core/types/ids.js';
import { searchWorkspace, renderSearch } from '../../src/api/web/globalSearch.js';
import { readAlertsNow, renderAlerts } from '../../src/api/web/alertsList.js';

const d = process.env['DATABASE_URL'] && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;

d('E5 · one search for the workspace; E7 · the alerts list (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db, admin: pg.Client;
  const tx = <T>(biz: string, fn: (t: Tx) => Promise<T>) => { const b = parseBusinessId(biz); if (!b.ok) throw Error('fixture'); return withTenantTx(db, b.value, fn); };
  beforeAll(async () => { db = createDb(process.env['DATABASE_URL']!); admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] }); await admin.connect(); });
  afterAll(async () => { await db?.destroy(); await admin?.end(); });

  const one = async (q: string, args: unknown[]): Promise<string> => (await admin.query(q, args)).rows[0].id as string;
  /** A workspace with one customer who wrote about a lip oil, one product, one order, and one who is not a customer. */
  const seed = async (name: string) => {
    const biz = await one(`insert into businesses (id, name) values ($1, $2) returning id::text as id`, [randomUUID(), name]);
    const client = await one(`insert into clients (business_id, display_name, email) values ($1, 'Rosa Marquez', 'rosa@example.com') returning id::text as id`, [biz]);
    const spam = await one(`insert into clients (business_id, display_name, not_customer_kind, not_customer_at, not_customer_by) values ($1, 'Rosa Spam', 'spam', now(), 'owner') returning id::text as id`, [biz]);
    const conv = await one(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram') returning id::text as id`, [biz, client]);
    const spamConv = await one(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram') returning id::text as id`, [biz, spam]);
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'Is the glow lip oil sticky? 100% vegan?', now() - interval '22 hours')`, [conv]);
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'cheap lip oil here', now())`, [spamConv]);
    const product = await one(`insert into products (business_id, sku, name) values ($1, 'VB-103', 'Glow Lip Oil') returning id::text as id`, [biz]);
    const order = await one(`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit) values ($1, $2, $3, $4, $5, 2, 'pcs') returning id::text as id`,
      [`ORD-${name}-77`, biz, client, conv, product]);
    await admin.query(`insert into drafts (business_id, conversation_id, capability, draft_text) values ($1, $2, 'answer_question', 'Not sticky at all.')`, [biz, conv]);
    return { biz, client, conv, product, order };
  };

  it('finds each kind, leaves out what is not a customer, and keeps to its own workspace', async () => {
    const a = await seed('Search A');
    const b = await seed('Search B');
    const hits = await tx(a.biz, (t) => searchWorkspace(t, 'lip oil', { invoices: false }));
    expect(hits.conversations.map((h) => h.title)).toEqual(['Rosa Marquez']);
    expect(hits.conversations[0]!.detail).toContain('lip oil');
    expect(hits.products.map((h) => h.href)).toEqual([`/app/products/${a.product}`]);
    expect((await tx(a.biz, (t) => searchWorkspace(t, 'rosa', { invoices: false }))).customers.map((h) => h.href)).toEqual([`/app/customers/${a.client}`]);
    expect((await tx(a.biz, (t) => searchWorkspace(t, 'VB-103', { invoices: false }))).products).toHaveLength(1);
    expect((await tx(a.biz, (t) => searchWorkspace(t, 'Search A-77', { invoices: false }))).orders.map((h) => h.href)).toEqual([`/app/orders/${a.order}`]);
    // Another workspace's order is not found from here.
    expect((await tx(a.biz, (t) => searchWorkspace(t, 'Search B-77', { invoices: false }))).orders).toEqual([]);
    expect((await tx(b.biz, (t) => searchWorkspace(t, 'Search B-77', { invoices: false }))).orders).toHaveLength(1);
    // A typed % is a character, not "anything".
    expect((await tx(a.biz, (t) => searchWorkspace(t, '%', { invoices: false }))).conversations.map((h) => h.title)).toEqual(['Rosa Marquez']);
    expect((await tx(a.biz, (t) => searchWorkspace(t, '_', { invoices: false }))).customers).toEqual([]);
    const page = renderSearch('en', 'lip oil', hits);
    expect(page).toContain('Rosa Marquez');
    expect(page).toContain(`href="/app/products/${a.product}"`);
    expect(page).not.toContain('Rosa Spam');
  });

  it('moves a draft between queues on expiry and a fresh inbound without losing the customer', async () => {
    const { loadInboxList } = await import('../../src/api/web/inbox.js');
    const a = await seed('Inbox queues');
    await seed('Other queues');
    const check = async (expired: boolean) => {
      const pending = await loadInboxList(db, a.biz, 'pending', 'owner');
      expect(pending).toMatchObject({ waitingCount: 1, personalCount: 0, draftCount: expired ? 0 : 1, expiredCount: expired ? 1 : 0 });
      for (const filter of ['drafts', 'expired'] as const) {
        const rows = (await loadInboxList(db, a.biz, filter, 'owner')).conversations;
        expect(rows.map(r => [r.conversationId, r.windowExpired])).toEqual((filter === 'expired') === expired ? [[a.conv, expired]] : []);
      }
    };
    await check(false);
    await admin.query(`update messages set sent_at = now() - interval '24 hours' where conversation_id = $1`, [a.conv]);
    await check(true);
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'Hello again', now())`, [a.conv]);
    await check(false);
    await admin.query(`update drafts set status = 'rejected' where conversation_id = $1`, [a.conv]);
    const personal = await loadInboxList(db,a.biz,'personal','owner');
    expect(personal.personalCount).toBe(1);
    expect(personal.conversations.map(r => r.conversationId)).toEqual([a.conv]);
  });

  it('the alerts list counts the reply waiting and the closing window, and nothing of another workspace', async () => {
    const a = await seed('Alerts A');
    const now = await tx(a.biz, (t) => readAlertsNow(t));
    expect(now).toEqual({ replies: 1, window: 1, failed: 0 });
    const html = renderAlerts('en', now, { settings: true });
    expect(html).toContain('1 reply waits for your OK');
    expect(html).toContain('href="/app/inbox?filter=pending"');
    expect(html).not.toContain('did not reach');
  });
});
