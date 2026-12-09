import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { createDb, withTenantTx, type Db, type Tx } from '../../src/db/client.js';
import { parseBusinessId } from '../../src/core/types/ids.js';
import { loadCustomerPreview } from '../../src/db/customerPreview.js';
import { seedRunTenant } from './tenant.js';

/**
 * Rule 148 (2026-12-09) — the customer preview a face opens: its facts are rows the product keeps, its route serves only
 * this workspace's real customers, and opened over its own conversation it draws no door back to it.
 */
const d = process.env['DATABASE_URL'] && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;
const B = randomUUID(), other = randomUUID(), customer = randomUUID(), testCustomer = randomUUID(), foreign = randomUUID();
const conversation = randomUUID(), testChat = randomUUID(), product = randomUUID(), order = randomUUID(), label = randomUUID();
const SECRET = 'customer-preview-local-session-secret-thirty-two';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('rule 148 · the customer preview', () => {
  let db: Db, app: ReturnType<typeof Fastify>, owner = '';
  const tx = <T>(fn: (t: Tx) => Promise<T>, biz = B) => { const b = parseBusinessId(biz); if (!b.ok) throw Error('fixture'); return withTenantTx(db, b.value, fn); };
  const get = (url: string, headers: Record<string, string> = {}) => app.inject({ method: 'GET', url, headers: { cookie: owner, ...headers } });
  beforeAll(async () => {
    await seedRunTenant();
    db = createDb(process.env['DATABASE_URL']!);
    await tx(async (t) => {
      await sql`insert into businesses(id,name,owner_locale) values(${B}::uuid,'Preview shop','en')`.execute(t);
      for (const [id, name] of [[customer, 'Maya Preview'], [testCustomer, 'Only a test']])
        await sql`insert into clients(id,business_id,display_name,country,stated_language) values(${id}::uuid,${B}::uuid,${name},'US','en')`.execute(t);
      for (const [id, client, testing] of [[conversation, customer, false], [testChat, testCustomer, true]] as const)
        await sql`insert into conversations(id,business_id,client_id,channel,owner_testing,is_active) values(${id}::uuid,${B}::uuid,${client}::uuid,'instagram',${testing},true)`.execute(t);
      await sql`insert into messages(conversation_id,direction,text_content,sent_at) values(${conversation}::uuid,'inbound','Does it come in Vanilla?',now() - interval '3 days')`.execute(t);
      await sql`insert into products(id,business_id,sku,name,unit,moq) values(${product}::uuid,${B}::uuid,'LIP','Lip mask','pcs',1)`.execute(t);
      await sql`insert into orders(id,business_id,client_id,conversation_id,product_id,order_reference,quantity,unit,currency,total_value_usd,status)
        values(${order}::uuid,${B}::uuid,${customer}::uuid,${conversation}::uuid,${product}::uuid,'PV-1',2,'pcs','USD',38,'confirmed')`.execute(t);
      await sql`insert into labels(id,business_id,name,created_by) values(${label}::uuid,${B}::uuid,'Gift sets','owner')`.execute(t);
      await sql`insert into buyer_labels(business_id,client_id,label_id,added_by) values(${B}::uuid,${customer}::uuid,${label}::uuid,'owner')`.execute(t);
    });
    await tx(async (t) => {
      await sql`insert into businesses(id,name) values(${other}::uuid,'Other preview shop')`.execute(t);
      await sql`insert into clients(id,business_id,display_name) values(${foreign}::uuid,${other}::uuid,'Foreign secret name')`.execute(t);
    }, other);
    const { registerWebApp } = await import('../../src/api/web/app.js');
    app = Fastify({ logger: false });
    registerWebApp(app, { db, businessId: B, accessCode: 'preview-owner', sessionSecret: SECRET, employeeName: 'Lily', avatar: 'L', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, factsTtlMs: 0, kickOutbound: async () => undefined, kickDrive: async () => undefined } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    owner = String((await app.inject({ method: 'POST', url: '/login', payload: 'code=preview-owner', headers: FORM })).headers['set-cookie'] ?? '').split(';')[0]!;
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('reads their last words, how long they waited, the language, the labels, and what they owe (nothing, with Books; nothing shown without)', async () => {
    const b = parseBusinessId(B); if (!b.ok) throw Error('fixture');
    const withBooks = await tx((t) => loadCustomerPreview(t, { businessId: b.value, clientId: customer, books: true }));
    expect(withBooks?.lastSaid?.text).toBe('Does it come in Vanilla?');
    expect(withBooks?.waitingSince).toBeInstanceOf(Date);
    expect(withBooks?.language).toBe('en');
    expect(withBooks?.labels.map((l) => l.name)).toEqual(['Gift sets']);
    expect(withBooks?.owed).toEqual([]);
    expect(withBooks?.selection.card.value.orders).toBe(1);
    const without = await tx((t) => loadCustomerPreview(t, { businessId: b.value, clientId: customer, books: false }));
    expect(without?.owed).toBeNull();
  });

  it('the route serves the card for a real customer of this workspace only', async () => {
    const r = await get(`/app/customers/${customer}/card`);
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain('data-card-body');
    expect(r.body).toContain('<bdi>Maya Preview</bdi>');
    expect(r.body).toContain('Does it come in Vanilla?');
    expect(r.body).toContain('<bdi>Gift sets</bdi>');
    expect(r.body).toContain(`href="/app/inbox/${conversation}#latest"`);
    expect((await get(`/app/customers/${testCustomer}/card`)).statusCode).toBe(404);
    const foreignCard = await get(`/app/customers/${foreign}/card`);
    expect(foreignCard.statusCode).toBe(404);
    expect(foreignCard.body).not.toContain('Foreign secret name');
    expect((await get('/app/customers/not-a-customer/card')).statusCode).toBe(404);
  });

  it('opened over its own conversation, no door back to it: the full record leads', async () => {
    const r = await get(`/app/customers/${customer}/card`, { referer: `http://localhost:80/app/inbox/${conversation}`, host: 'localhost:80' });
    expect(r.body).toContain('class="pv-acts no-door"');
    expect(r.body).not.toContain('pc-open');
  });
});
