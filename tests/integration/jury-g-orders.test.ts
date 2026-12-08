// Jury fix G3 (0259) — an order is lines, a short number, a payment mark and an address, all changed on its page.
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { createDb, withTenantTx, type Db, type Tx } from '../../src/db/client.js';
import { parseBusinessId } from '../../src/core/types/ids.js';
import { seedRunTenant } from './tenant.js';

const d = process.env['DATABASE_URL'] && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;
const B = randomUUID();
const OTHER = randomUUID();
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('jury fix G3 — an order\'s lines, number, payment and address', () => {
  let db: Db, app: ReturnType<typeof Fastify>, owner = '';
  let order = '', serum = '', cleanser = '', foreign = '';
  const tx = <T>(biz: string, fn: (t: Tx) => Promise<T>) => { const b = parseBusinessId(biz); if (!b.ok) throw Error('fixture'); return withTenantTx(db, b.value, fn); };
  const post = (url: string, body: Record<string, string>) => app.inject({ method: 'POST', url, payload: new URLSearchParams(body).toString(), headers: { cookie: owner, ...FORM } });
  const lines = () => tx(B, async (t) => (await sql<{ position: number; product_id: string | null; description: string | null; option_text: string | null; quantity: number; unit_price: string | null }>`
    select position, product_id::text, description, option_text, quantity, unit_price::text from order_lines where order_id = ${order}::uuid and removed_at is null order by position`.execute(t)).rows);
  const row = () => tx(B, async (t) => (await sql<{ total: string | null; payment_status: string; payment_status_at: Date | null; shipping_address: string | null; ref: string }>`
    select total_value_usd::text as total, payment_status, payment_status_at, shipping_address, order_reference as ref from orders where id = ${order}::uuid`.execute(t)).rows[0]!);

  beforeAll(async () => {
    await seedRunTenant(); db = createDb(process.env['DATABASE_URL']!);
    for (const biz of [B, OTHER]) {
      await tx(biz, (t) => sql`insert into businesses (id, name, owner_locale, kind) values (${biz}::uuid, 'Glow Shop', 'en', 'brand')`.execute(t));
    }
    await tx(B, async (t) => {
      serum = (await sql<{ id: string }>`insert into products (business_id, sku, name, unit, is_active) values (${B}::uuid, ${'S-' + B.slice(0, 6)}, 'Vitamin C Serum', 'item', true) returning id::text`.execute(t)).rows[0]!.id;
      cleanser = (await sql<{ id: string }>`insert into products (business_id, sku, name, unit, is_active) values (${B}::uuid, ${'C-' + B.slice(0, 6)}, 'Gentle Cleanser', 'item', true) returning id::text`.execute(t)).rows[0]!.id;
      const client = (await sql<{ id: string }>`insert into clients (business_id, phone, display_name) values (${B}::uuid, ${'+3361' + B.slice(0, 7).replace(/\D/g, '0')}, 'Camille') returning id::text`.execute(t)).rows[0]!.id;
      const conv = (await sql<{ id: string }>`insert into conversations (business_id, client_id, channel, phase) values (${B}::uuid, ${client}::uuid, 'whatsapp', 'confirmation') returning id::text`.execute(t)).rows[0]!.id;
      const { tenantRepos } = await import('../../src/db/repos.js');
      const { usd } = await import('../../src/core/types/money.js');
      const bid = parseBusinessId(B); if (!bid.ok) throw Error('fixture');
      const made = await tenantRepos(t, bid.value).orders.create(conv as never, {
        productId: serum, quantity: { value: 2, unit: 'item' }, unitPrice: usd('30'), total: usd('60'),
        email: null, paymentTerms: null, incoterm: null,
      } as unknown as import('../../src/core/types/commerce.js').ConfirmableOrder);
      order = (await sql<{ id: string }>`select id::text from orders where order_reference = ${made.orderReference} and business_id = ${B}::uuid`.execute(t)).rows[0]!.id;
    });
    await tx(OTHER, async (t) => {
      foreign = (await sql<{ id: string }>`insert into products (business_id, sku, name, unit, is_active) values (${OTHER}::uuid, ${'F-' + OTHER.slice(0, 6)}, 'Not yours', 'item', true) returning id::text`.execute(t)).rows[0]!.id;
    });
    const { registerWebApp } = await import('../../src/api/web/app.js'); app = Fastify({ logger: false });
    registerWebApp(app, { db, businessId: B, accessCode: 'g3-owner', sessionSecret: 'jury-g-orders-session-secret-00000000', employeeName: 'Lily', avatar: 'L', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, factsTtlMs: 0, kickOutbound: async () => {}, kickDrive: async () => {} } as unknown as Parameters<typeof registerWebApp>[1]);
    owner = String((await app.inject({ method: 'POST', url: '/login', payload: 'code=g3-owner', headers: FORM })).headers['set-cookie'] ?? '').split(';')[0]!;
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('a new order is #1001, unpaid, and carries its first line from what was agreed', async () => {
    const r = await row();
    expect(r.ref).toBe('1001');
    expect(r.payment_status).toBe('unpaid');
    expect(await lines()).toEqual([{ position: 1, product_id: serum, description: null, option_text: null, quantity: 2, unit_price: '30.0000' }]);
    const page = (await app.inject({ method: 'GET', url: `/app/orders/${order}`, headers: { cookie: owner } })).body;
    expect(page).toMatch(/<span class="ord-number">[^<]*#1001/);
    expect(page).toContain('<span class="pill warn">Not paid</span>');
    expect(page).toContain('Vitamin C Serum');
    expect(page).not.toMatch(/<details[^>]*id="order-update"/);
    const list = (await app.inject({ method: 'GET', url: '/app/customers/orders', headers: { cookie: owner } })).body;
    expect(list).toContain('#1001');
    expect(list).toContain('Not paid');
  });

  it('a line is added with its option and price, the total moves with it, and it can be taken off again', async () => {
    expect((await post(`/app/orders/${order}/lines`, { product: cleanser, option: 'Size: 200 ml', quantity: '3', price: '12.50' })).statusCode).toBe(302);
    expect((await lines()).map((l) => [l.position, l.product_id, l.option_text, l.quantity, l.unit_price]))
      .toEqual([[1, serum, null, 2, '30.0000'], [2, cleanser, 'Size: 200 ml', 3, '12.5000']]);
    expect((await row()).total).toBe('97.50');
    // A line described in words, with no price: the total says nothing more than it knew.
    await post(`/app/orders/${order}/lines`, { description: 'Gift wrap', quantity: '1' });
    expect((await lines())[2]).toMatchObject({ position: 3, product_id: null, description: 'Gift wrap', unit_price: null });
    expect((await row()).total).toBe('97.50');
    const page = (await app.inject({ method: 'GET', url: `/app/orders/${order}`, headers: { cookie: owner } })).body;
    expect(page).toContain('Size: 200 ml');
    expect(page).toContain('Gift wrap');
    expect(page).toContain(`action="/app/orders/${order}/lines/2/remove"`);
    expect(page).not.toContain(`action="/app/orders/${order}/lines/1/remove"`);
    // Taken off: the total comes back down; line 1 is the order's own and stays.
    await post(`/app/orders/${order}/lines/2/remove`, {});
    expect((await row()).total).toBe('60.00');
    await post(`/app/orders/${order}/lines/1/remove`, {});
    expect((await lines()).map((l) => l.position)).toEqual([1, 3]);
  });

  it('refuses a line with no product and no words, a bad quantity, or another workspace\'s product', async () => {
    const before = (await lines()).length;
    const flash = async (body: Record<string, string>) => {
      const r = await post(`/app/orders/${order}/lines`, body);
      const c = ([] as string[]).concat(r.headers['set-cookie'] ?? []).map((x) => x.split(';')[0]).join('; ');
      return (await app.inject({ method: 'GET', url: `/app/orders/${order}`, headers: { cookie: `${owner}; ${c}` } })).body;
    };
    expect(await flash({ quantity: '1' })).toContain('That line was not added');
    expect(await flash({ product: serum, quantity: '0' })).toContain('That line was not added');
    expect(await flash({ product: serum, quantity: '1', price: 'abc' })).toContain('That line was not added');
    expect(await flash({ product: foreign, quantity: '1' })).toContain('That line was not added');
    expect((await lines()).length).toBe(before);
  });

  it('the payment mark and the address are set on the page, with the time the mark was set', async () => {
    await post(`/app/orders/${order}/payment`, { state: 'paid' });
    const r = await row();
    expect(r.payment_status).toBe('paid');
    expect(r.payment_status_at).not.toBeNull();
    await post(`/app/orders/${order}/payment`, { state: 'free' });
    expect((await row()).payment_status).toBe('paid');
    await post(`/app/orders/${order}/address`, { address: '4 rue des Lilas, 75011 Paris' });
    expect((await row()).shipping_address).toBe('4 rue des Lilas, 75011 Paris');
    const page = (await app.inject({ method: 'GET', url: `/app/orders/${order}`, headers: { cookie: owner } })).body;
    expect(page).toContain('<span class="pill ok" aria-current="true">Paid</span>');
    expect(page).toContain('4 rue des Lilas, 75011 Paris');
  });

  it('another workspace\'s order is not reached by these forms', async () => {
    const stranger = await tx(OTHER, async (t) => (await sql<{ n: number }>`select count(*)::int as n from order_lines`.execute(t)).rows[0]!.n);
    expect(stranger).toBe(0);
    const r = await post(`/app/orders/${randomUUID()}/payment`, { state: 'paid' });
    expect(r.statusCode).toBe(302);
  });
});
