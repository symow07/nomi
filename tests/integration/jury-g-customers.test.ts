// Jury fix G4 — the customer list's filters, order and file; one customer typed in; their details changed on a page.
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
const digits = (s: string) => s.replace(/\D/g, '').padEnd(7, '0').slice(0, 7);

d('jury fix G4 — customers: filters, sort, export, add, details', () => {
  let db: Db, app: ReturnType<typeof Fastify>, owner = '';
  let camille = '', diego = '', foreign = '';
  const tx = <T>(biz: string, fn: (t: Tx) => Promise<T>) => { const b = parseBusinessId(biz); if (!b.ok) throw Error('fixture'); return withTenantTx(db, b.value, fn); };
  const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie: owner } });
  const post = (url: string, body: Record<string, string>) => app.inject({ method: 'POST', url, payload: new URLSearchParams(body).toString(), headers: { cookie: owner, ...FORM } });

  beforeAll(async () => {
    await seedRunTenant(); db = createDb(process.env['DATABASE_URL']!);
    for (const biz of [B, OTHER]) {
      await tx(biz, (t) => sql`insert into businesses (id, name, owner_locale, kind) values (${biz}::uuid, 'Glow Shop', 'en', 'brand')`.execute(t));
    }
    await tx(B, async (t) => {
      camille = (await sql<{ id: string }>`insert into clients (business_id, phone, display_name, country, stated_language)
        values (${B}::uuid, ${'+3361' + digits(B)}, 'Camille', 'FR', 'fr') returning id::text`.execute(t)).rows[0]!.id;
      diego = (await sql<{ id: string }>`insert into clients (business_id, phone, display_name, country, stated_language)
        values (${B}::uuid, ${'+3461' + digits(B)}, '=Diego', 'ES', 'es') returning id::text`.execute(t)).rows[0]!.id;
      await sql`insert into conversations (business_id, client_id, channel, phase) values
        (${B}::uuid, ${camille}::uuid, 'whatsapp', 'confirmation'), (${B}::uuid, ${diego}::uuid, 'instagram', 'confirmation')`.execute(t);
    });
    await tx(OTHER, async (t) => {
      foreign = (await sql<{ id: string }>`insert into clients (business_id, phone, display_name) values (${OTHER}::uuid, ${'+4471' + digits(OTHER)}, 'Not yours') returning id::text`.execute(t)).rows[0]!.id;
    });
    const { registerWebApp } = await import('../../src/api/web/app.js'); app = Fastify({ logger: false });
    registerWebApp(app, { db, businessId: B, accessCode: 'g4-owner', sessionSecret: 'jury-g-customers-session-secret-0000', employeeName: 'Lily', avatar: 'L', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, factsTtlMs: 0, kickOutbound: async () => {}, kickDrive: async () => {} } as unknown as Parameters<typeof registerWebApp>[1]);
    owner = String((await app.inject({ method: 'POST', url: '/login', payload: 'code=g4-owner', headers: FORM })).headers['set-cookie'] ?? '').split(';')[0]!;
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('the list filters by channel, country and language, and offers only what the customers have', async () => {
    const all = (await get('/app/customers')).body;
    expect(all).toContain('Camille'); expect(all).toContain('=Diego');
    expect(all).toMatch(/<select name="country"[^]*?<option value="ES"/);
    expect(all).not.toMatch(/<option value="DE"/);
    const fr = (await get('/app/customers?country=FR')).body;
    expect(fr).toContain('Camille'); expect(fr).not.toContain('=Diego');
    const ig = (await get('/app/customers?channel=instagram')).body;
    expect(ig).toContain('=Diego'); expect(ig).not.toContain('Camille');
    const es = (await get('/app/customers?language=es')).body;
    expect(es).toContain('=Diego'); expect(es).not.toContain('Camille');
    // An unknown value is dropped, never an error.
    expect((await get('/app/customers?country=nowhere&sort=sideways')).statusCode).toBe(200);
  });

  it('the file holds the filtered list, and a cell that starts like a formula is read as text', async () => {
    const r = await get('/app/customers/export.csv?country=ES');
    expect(r.statusCode).toBe(200);
    expect(r.headers['content-type']).toMatch(/text\/csv/);
    expect(r.body).toContain("'=Diego");
    expect(r.body).not.toContain('Camille');
    expect(r.body).not.toContain('Not yours');
  });

  it('a customer typed in with an e-mail alone is added, and a number on record opens the one there', async () => {
    const r = await post('/app/customers/add', { name: 'Amara', email: 'amara@example.com', phone: '', country: 'NG', language: 'en', notes: 'Prefers mornings' });
    expect(r.statusCode).toBe(302);
    const id = String(r.headers.location).split('/').pop()!;
    const row = await tx(B, async (t) => (await sql<{ display_name: string; email: string; phone: string | null; country: string; stated_language: string; notes: string }>`
      select display_name, email, phone, country, stated_language, notes from clients where id = ${id}::uuid`.execute(t)).rows[0]);
    expect(row).toEqual({ display_name: 'Amara', email: 'amara@example.com', phone: null, country: 'NG', stated_language: 'en', notes: 'Prefers mornings' });
    const again = await post('/app/customers/add', { name: 'Camille again', phone: '+3361' + digits(B), email: '' });
    expect(again.headers.location).toBe(`/app/customers/${camille}`);
    const none = await post('/app/customers/add', { name: 'Nobody', phone: '', email: '' });
    expect(none.statusCode).toBe(400);
    expect(none.body).toContain('value="Nobody"');
  });

  it('their details change on a page of their own; another workspace\'s customer is not found', async () => {
    const page = (await get(`/app/customers/${camille}`)).body;
    expect(page).toContain(`href="/app/customers/${camille}/details"`);
    expect(page).toMatch(/<aside class="ca-side"/);
    const ok = await post(`/app/customers/${camille}/details`, { name: 'Camille D.', phone: '+3361' + digits(B), email: 'c@example.com', country: 'BE', language: 'fr', notes: '' });
    expect(ok.headers.location).toBe(`/app/customers/${camille}`);
    const row = await tx(B, async (t) => (await sql<{ display_name: string; email: string; country: string }>`select display_name, email, country from clients where id = ${camille}::uuid`.execute(t)).rows[0]);
    expect(row).toEqual({ display_name: 'Camille D.', email: 'c@example.com', country: 'BE' });
    const bad = await post(`/app/customers/${camille}/details`, { name: 'Camille D.', phone: '', email: 'not-an-address', country: '', language: '', notes: '' });
    expect(bad.statusCode).toBe(400);
    expect(bad.body).toContain('value="not-an-address"');
    expect((await get(`/app/customers/${foreign}/details`)).statusCode).toBe(404);
    const theirs = await post(`/app/customers/${foreign}/details`, { name: 'Taken', phone: '', email: 'x@example.com', country: '', language: '', notes: '' });
    expect(theirs.headers.location).toBe('/app/customers');
    const still = await tx(OTHER, async (t) => (await sql<{ display_name: string }>`select display_name from clients where id = ${foreign}::uuid`.execute(t)).rows[0]!.display_name);
    expect(still).toBe('Not yours');
  });

  it('the business names its own fields; a customer\'s values show beside their timeline; a field taken off comes back with its values', async () => {
    const add = await post('/app/customers/fields', { name: 'Skin type' });
    expect(add.statusCode).toBe(302);
    expect((await post('/app/customers/fields', { name: ' skin  TYPE ' })).statusCode).toBe(400);
    const field = await tx(B, async (t) => (await sql<{ id: string }>`select id::text from customer_fields where business_id = ${B}::uuid and removed_at is null`.execute(t)).rows[0]!.id);
    const r = await post(`/app/customers/${camille}/details`, { name: 'Camille D.', phone: '+3361' + digits(B), email: 'c@example.com', country: 'BE', language: 'fr', notes: '', [`field.${field}`]: 'Dry' });
    expect(r.headers.location).toBe(`/app/customers/${camille}`);
    expect((await get(`/app/customers/${camille}`)).body).toMatch(/<dt><bdi>Skin type<\/bdi><\/dt><dd><bdi>Dry<\/bdi>/);
    const long = await post(`/app/customers/${camille}/details`, { name: 'Changed', phone: '+3361' + digits(B), email: 'c@example.com', country: 'BE', language: 'fr', notes: '', [`field.${field}`]: 'x'.repeat(501) });
    expect(long.statusCode).toBe(400);
    const name = await tx(B, async (t) => (await sql<{ n: string }>`select display_name as n from clients where id = ${camille}::uuid`.execute(t)).rows[0]!.n);
    expect(name).toBe('Camille D.');   // the whole save rolled back
    await post(`/app/customers/fields/${field}/remove`, {});
    expect((await get(`/app/customers/${camille}`)).body).not.toContain('Skin type');
    await post('/app/customers/fields', { name: 'Skin type' });
    expect((await get(`/app/customers/${camille}`)).body).toContain('<bdi>Dry</bdi>');
  });

  it('a list saved by name is offered on the list, and taken off with a question', async () => {
    const r = await post('/app/customers/segments', { name: 'From France', query: 'country=FR&after=zzz&evil=1' });
    expect(r.headers.location).toBe('/app/customers?country=FR');
    const page = (await get('/app/customers')).body;
    expect(page).toContain('href="/app/customers?country=FR">From France</a>');
    expect((await post('/app/customers/segments', { name: 'Nothing on', query: '' })).statusCode).toBe(302);
    // A label that is not one of this business's own is dropped: a saved list never holds another workspace's id.
    expect((await post('/app/customers/segments', { name: 'Not ours', query: `label=${randomUUID()}` })).statusCode).toBe(302);
    const n = await tx(B, async (t) => (await sql<{ n: number }>`select count(*)::int as n from customer_segments where business_id = ${B}::uuid and removed_at is null`.execute(t)).rows[0]!.n);
    expect(n).toBe(1);
    const id = await tx(B, async (t) => (await sql<{ id: string }>`select id::text from customer_segments where business_id = ${B}::uuid`.execute(t)).rows[0]!.id);
    await post(`/app/customers/segments/${id}/remove`, {});
    expect((await get('/app/customers')).body).not.toContain('From France');
  });

  it('an import with no phone column adds customers by e-mail, with their country, labels and kept columns', async () => {
    const text = 'Name\tEmail\tCountry\tTags\tShade\nZoe\tzoe@example.com\tGhana\tVIP\tDeep\nAmara dup\tamara@example.com\t\t\t';
    const r = await post('/app/customers/import', { text });
    expect(r.statusCode).toBe(303);
    const id = String(r.headers.location).split('/')[4]!;
    const cols = await post(`/app/customers/import/${id}/columns`, { name: '0', email: '1', country: '2', labels: '3', keep: '4', header: 'on' });
    expect(cols.headers.location).toBe(`/app/customers/import/${id}`);
    const check = (await get(`/app/customers/import/${id}`)).body;
    expect(check).toContain('zoe@example.com');
    const done = await post(`/app/customers/import/${id}/confirm`, { rows: '2' });
    expect(done.statusCode).toBeLessThan(400);
    const zoe = await tx(B, async (t) => (await sql<{ id: string; email: string; country: string; phone: string | null }>`
      select id::text, email, country, phone from clients where business_id = ${B}::uuid and display_name = 'Zoe'`.execute(t)).rows);
    expect(zoe).toHaveLength(1);
    expect(zoe[0]).toMatchObject({ email: 'zoe@example.com', country: 'GH', phone: null });
    const facts = await tx(B, async (t) => ({
      labels: (await sql<{ name: string }>`select l.name from buyer_labels b join labels l on l.id = b.label_id where b.client_id = ${zoe[0]!.id}::uuid and b.removed_at is null`.execute(t)).rows.map((x) => x.name),
      fields: (await sql<{ name: string; value: string }>`select f.name, v.value from customer_field_values v join customer_fields f on f.id = v.field_id where v.client_id = ${zoe[0]!.id}::uuid`.execute(t)).rows,
    }));
    expect(facts).toEqual({ labels: ['VIP'], fields: [{ name: 'Shade', value: 'Deep' }] });
    // Amara (added earlier by e-mail) is matched, not made twice.
    const amaras = await tx(B, async (t) => (await sql<{ n: number }>`select count(*)::int as n from clients where business_id = ${B}::uuid and lower(email) = 'amara@example.com'`.execute(t)).rows[0]!.n);
    expect(amaras).toBe(1);
  });
});
