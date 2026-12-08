import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * Jury fix D12 — "Try this" through the real routes: a button sends the customer's words naming the seller's own
 * product to Practice's queue, as any practice line is, and counts against today's fifty; an item the workspace is
 * not offered sends nothing; the page says how many tries are left, and shows no golden situations.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `dd12f000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;

d('Jury fix D12 · "Try this" (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  const queued: { text: string }[] = [];
  const post = (url: string, fields: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload: new URLSearchParams(fields).toString() });

  beforeAll(async () => {
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await withTenantTx(db, b.value, async (x) => {
      await sql`insert into businesses (id, name, owner_locale, kind) values (${BIZ}, 'Try Shop', 'en', 'brand') on conflict (id) do nothing`.execute(x);
      await sql`insert into products (business_id, sku, name, unit, price_usd_per_unit, currency, is_active)
                values (${BIZ}, ${`rose-${RUN}`}, 'Rose lip oil', 'item', 14, 'USD', true)`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `d12-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false,
      factsTtlMs: 0, provider: 'disabled', messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      enqueueInbound: async (job: { text: string }) => { queued.push(job); },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('the page offers five buttons, says the tries left, and lists no golden situation', async () => {
    const html = (await app.inject({ method: 'GET', url: '/app/assistant/practice', headers: { cookie } })).body;
    expect(html.match(/action="\/app\/sandbox\/try"/g)).toHaveLength(5);
    expect(html).toContain('Tries left today: 50 of 50.');
    expect(html).not.toContain('action="/app/sandbox/scenario"');
    expect(html).not.toContain('class="pcases"');
  });

  it("a button sends the customer's words with the seller's own product, and counts as a try", async () => {
    const res = await post('/app/sandbox/try', { item: 'retail_price' });
    expect(res.statusCode).toBe(302);
    expect(queued.map((j) => j.text)).toEqual(['Hi! How much is the Rose lip oil?']);
    const html = (await app.inject({ method: 'GET', url: '/app/assistant/practice', headers: { cookie } })).body;
    expect(html).toContain('Tries left today: 49 of 50.');
  });

  it('an item this workspace is not offered sends nothing', async () => {
    await post('/app/sandbox/try', { item: 'price_handed' });
    await post('/app/sandbox/try', { item: 'nonsense' });
    expect(queued).toHaveLength(1);
  });

  it('B5 — a cosmetics brand is offered its own two cases, naming its own product; each ticks once asked', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await withTenantTx(db, b.value, (x) => sql`update businesses set product_category = 'cosmetics' where id = ${BIZ}`.execute(x));
    const page = async () => (await app.inject({ method: 'GET', url: '/app/assistant/practice', headers: { cookie } })).body;
    let html = await page();
    expect(html).toContain('For your kind of business');
    expect(html).toContain('value="pack.shade"');
    expect(html).toContain('value="pack.sensitive_skin"');
    expect(html).not.toContain('value="pack.size"');
    expect(html.match(/action="\/app\/sandbox\/try"/g)).toHaveLength(7);
    expect(html).not.toContain('Asked');
    await post('/app/sandbox/try', { item: 'pack.shade' });
    expect(queued.at(-1)?.text).toBe('Do you have the Rose lip oil in a lighter shade?');
    html = await page();
    expect(html).toContain('Asked');
    // A case this business is not offered (a booking is a service's) sends nothing.
    const before = queued.length;
    await post('/app/sandbox/try', { item: 'pack.booking' });
    await post('/app/sandbox/try', { item: 'pack.nonsense' });
    expect(queued).toHaveLength(before);
  });
});
