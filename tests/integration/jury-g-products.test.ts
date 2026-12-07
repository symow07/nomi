// Jury fixes, thread G (G1, G2) — one product typed in by the owner, and the product page as one form with one Save.
import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { createDb, withTenantTx, type Db, type Tx } from '../../src/db/client.js';
import { parseBusinessId } from '../../src/core/types/ids.js';
import { seedRunTenant } from './tenant.js';

const d = process.env['DATABASE_URL'] && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;
const B = randomUUID();
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const BOUNDARY = '----juryG' + 'x'.repeat(12);
const multipart = (fields: Record<string, string>, file?: { name: string; bytes: Buffer; type: string }): Buffer => {
  const parts: Buffer[] = [];
  for (const [k, v] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${BOUNDARY}\r\ncontent-disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  if (file) {
    parts.push(Buffer.from(`--${BOUNDARY}\r\ncontent-disposition: form-data; name="${file.name}"; filename="p.png"\r\ncontent-type: ${file.type}\r\n\r\n`));
    parts.push(file.bytes, Buffer.from('\r\n'));
  }
  parts.push(Buffer.from(`--${BOUNDARY}--\r\n`));
  return Buffer.concat(parts);
};
// The smallest PNG there is: one pixel.
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082', 'hex');

d('jury fix G1/G2 — one product added by hand; the product page saves in one form', () => {
  let db: Db, app: ReturnType<typeof Fastify>, owner = '', staff = '';
  const tx = <T>(fn: (t: Tx) => Promise<T>) => { const b = parseBusinessId(B); if (!b.ok) throw Error('fixture'); return withTenantTx(db, b.value, fn); };
  const addOne = (fields: Record<string, string>, cookie = owner, file?: Parameters<typeof multipart>[1]) => app.inject({
    method: 'POST', url: '/app/products/add/one', payload: multipart(fields, file),
    headers: { cookie, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` },
  });
  const product = (name: string) => tx(async (t) => (await sql<{ id: string; is_active: boolean; price: string | null; source_line: string | null; options: unknown; aliases: string; photos: number }>`
    select p.id, p.is_active, p.price_usd_per_unit::text as price, p.source_line, p.options,
           (select string_agg(alias, ',' order by alias) from product_aliases where product_id = p.id) as aliases,
           (select count(*)::int from product_images where product_id = p.id and token is not null) as photos
      from products p where p.business_id = ${B}::uuid and p.name = ${name}`.execute(t)).rows);

  beforeAll(async () => {
    await seedRunTenant(); db = createDb(process.env['DATABASE_URL']!);
    await tx((t) => sql`insert into businesses (id, name, owner_locale, kind) values (${B}::uuid, 'Rose Studio', 'en', 'brand')`.execute(t));
    const { registerWebApp } = await import('../../src/api/web/app.js'); app = Fastify({ logger: false });
    const secret = 'jury-g-products-session-secret-0000000';
    registerWebApp(app, { db, businessId: B, accessCode: 'g-owner', sessionSecret: secret, employeeName: 'Lily', avatar: 'L', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, factsTtlMs: 0, kickOutbound: async () => {}, kickDrive: async () => {} } as unknown as Parameters<typeof registerWebApp>[1]);
    const login = async (code: string) => String((await app.inject({ method: 'POST', url: '/login', payload: 'code=' + encodeURIComponent(code), headers: FORM })).headers['set-cookie'] ?? '').split(';')[0]!;
    owner = await login('g-owner');
    const { addPerson } = await import('../../src/api/web/people.js');
    const s = await addPerson(db, B, secret, 'G staff', 'team'); if (s.code !== 'added') throw Error('people fixture');
    staff = await login(s.accessCode);
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('the list leads with "Add product"; the add page leads with the one-product form, the four ways as cards after it', async () => {
    const list = await app.inject({ method: 'GET', url: '/app/products', headers: { cookie: owner } });
    expect(list.body).toContain('data-list-add href="/app/products/add"');
    const add = (await app.inject({ method: 'GET', url: '/app/products/add', headers: { cookie: owner } })).body;
    expect(add.indexOf('action="/app/products/add/one"')).toBeGreaterThan(0);
    expect(add.indexOf('action="/app/products/add/one"')).toBeLessThan(add.indexOf('action="/app/products/add/review"'));
    expect(add.match(/class="pa-card-line"/g)).toHaveLength(4);
  });

  it('a file under another name is read off and dropped, never left to stall the request', async () => {
    const r = await addOne({ name: 'Stray File Balm', price: '' }, owner, { name: 'file', bytes: PNG, type: 'image/png' });
    expect(r.statusCode).toBe(302);
    const [p] = await product('Stray File Balm');
    expect(p!.photos).toBe(0);
  });

  it('adds one product: its name, price, options, customer names and photo; off until a lowest price covers it', async () => {
    const r = await addOne({ name: 'Rose Toner', price: '24.50', options: 'Size: 100 ml, 200 ml', customerNames: 'rose water' }, owner, { name: 'photo', bytes: PNG, type: 'image/png' });
    expect(r.statusCode).toBe(302);
    const [p] = await product('Rose Toner');
    expect(r.headers['location']).toBe(`/app/products/${p!.id}`);
    expect(p!.price).toBe('24.5000');
    expect(p!.is_active).toBe(false);   // the trust rule: no lowest price stated, no answer for everything
    expect(p!.source_line).toBeNull();
    expect(p!.options).toEqual([{ name: 'Size', values: ['100 ml', '200 ml'] }]);
    expect(p!.aliases.split(',').sort()).toEqual(['Rose Toner', 'rose water']);
    expect(p!.photos).toBe(1);
    const flash = ([] as string[]).concat(r.headers['set-cookie'] ?? []).map((c) => c.split(';')[0]).join('; ');
    const page = (await app.inject({ method: 'GET', url: `/app/products/${p!.id}`, headers: { cookie: `${owner}; ${flash}` } })).body;
    expect(page).toContain('Rose Toner is added.');
    // The mark says what waits, and opens where it is done.
    expect(page).toMatch(/<a class="pill warn p-fix" href="\/app\/assistant\/prices\?product=/);
  });

  it('the same name again adds nothing and opens the one already here', async () => {
    const [p] = await product('Rose Toner');
    const r = await addOne({ name: 'rose toner', price: '' });
    expect(r.headers['location']).toBe(`/app/products/${p!.id}`);
    expect(await product('rose toner')).toHaveLength(0);
  });

  it('a name missing or a price that is not one: the form comes back with what was typed, nothing added', async () => {
    const noName = await addOne({ name: '  ', price: '12' });
    expect(noName.statusCode).toBe(400);
    expect(noName.body).toContain('id="one-name-err"');
    const badPrice = await addOne({ name: 'Lip Balm', price: 'twelve', options: 'Shade: rose' });
    expect(badPrice.statusCode).toBe(400);
    expect(badPrice.body).toContain('id="one-price-err"');
    expect(badPrice.body).toContain('value="Lip Balm"');
    expect(badPrice.body).toContain('>Shade: rose</textarea>');
    expect(await product('Lip Balm')).toHaveLength(0);
  });

  it('staff add nothing', async () => {
    await addOne({ name: 'Staff Product', price: '5' }, staff);
    expect(await product('Staff Product')).toHaveLength(0);
  });

  it('the product page is one form: one Save changes the name and the price together', async () => {
    const [p] = await product('Rose Toner');
    const page = (await app.inject({ method: 'GET', url: `/app/products/${p!.id}`, headers: { cookie: owner } })).body;
    expect(page.match(/action="\/app\/products\/[^"]+\/edit"/g)).toHaveLength(1);
    expect(page).not.toContain('pd-change');
    const r = await app.inject({ method: 'POST', url: `/app/products/${p!.id}/edit`, payload: 'name=Rose+Toner+Mist&price=26&unit=item&isActive=on&options=Size%3A+100+ml', headers: { cookie: owner, ...FORM } });
    expect(r.statusCode).toBe(302);
    expect((await product('Rose Toner Mist'))[0]!.price).toBe('26.0000');
  });
});
