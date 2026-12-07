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
});
