import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import pg from 'pg';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { createDb, withTenantTx, type Db, type Tx } from '../../src/db/client.js';
import { parseBusinessId } from '../../src/core/types/ids.js';
import { seedRunTenant } from './tenant.js';

/**
 * Block P (0244) — THE SAME PERSON, ON THE OWNER'S PAGES (P4, P5, P7).
 *
 *   · Customers → Possible same person lists the open pair, and Today says one line about it;
 *   · a team member links the pair: one person, written as theirs, shown on the customer's page with the history;
 *   · Make main and Unlink, from the customer's page; Not the same person closes a pair for good;
 *   · the link code is made on the page and shown there;
 *   · "Link another customer" finds other customers of this workspace only, never this person's own records;
 *   · the accountant reaches none of it, and a write comes back only to this site's own pages.
 */

const d = process.env['DATABASE_URL'] && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;
const B = randomUUID(), OTHER = randomUUID();
const wa = randomUUID(), ig = randomUUID(), mail = randomUUID(), foreign = randomUUID();
const SECRET = 'same-person-pages-session-secret-at-least-thirty-two';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const NAME = `Salma Idrissi ${B.slice(0, 6)}`;

d('Block P · the same person, on the owner\'s pages', () => {
  let db: Db, admin: pg.Client, app: ReturnType<typeof Fastify>, owner = '', staff = '', accountant = '', staffId = '';
  const tx = <T>(fn: (t: Tx) => Promise<T>, biz = B) => { const b = parseBusinessId(biz); if (!b.ok) throw Error('fixture'); return withTenantTx(db, b.value, fn); };
  const get = (url: string, cookie = owner) => app.inject({ method: 'GET', url, headers: { cookie } });
  const post = (url: string, payload: string, cookie = owner) => app.inject({ method: 'POST', url, payload, headers: { cookie, ...FORM } });
  const personOf = async (id: string) => (await admin.query(`select person_id::text as p from clients where id = $1`, [id])).rows[0].p as string;
  const follow = async (r: Awaited<ReturnType<typeof post>>, cookie = owner) => {
    const set = String(r.headers['set-cookie'] ?? '').split(';')[0]!;
    return get(String(r.headers.location).split('#')[0]!, [cookie, set].filter(Boolean).join('; '));
  };

  beforeAll(async () => {
    await seedRunTenant();
    db = createDb(process.env['DATABASE_URL']!);
    admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] }); await admin.connect();
    await tx(async (t) => {
      await sql`insert into businesses(id,name,owner_locale) values(${B}::uuid,'Same person pages','en')`.execute(t);
      for (const [id, name, channel] of [[wa, NAME, 'whatsapp'], [ig, NAME.toLowerCase(), 'instagram'], [mail, `Karim ${B.slice(0, 6)}`, 'email']] as const) {
        await sql`insert into clients(id,business_id,display_name) values(${id}::uuid,${B}::uuid,${name})`.execute(t);
        await sql`insert into client_channels(business_id,client_id,channel,channel_user_id) values(${B}::uuid,${id}::uuid,${channel},${`${channel}-${id}`})`.execute(t);
        const conv = (await sql<{ id: string }>`insert into conversations(business_id,client_id,channel) values(${B}::uuid,${id}::uuid,${channel}) returning id::text as id`.execute(t)).rows[0]!.id;
        await sql`insert into messages(conversation_id,direction,text_content) values(${conv}::uuid,'inbound','hello')`.execute(t);
      }
    });
    await tx(async (t) => {
      await sql`insert into businesses(id,name) values(${OTHER}::uuid,'Other same person')`.execute(t);
      await sql`insert into clients(id,business_id,display_name) values(${foreign}::uuid,${OTHER}::uuid,${`Karim ${B.slice(0, 6)} elsewhere`})`.execute(t);
    }, OTHER);
    // The sweep finds the same name on two channels: a suggestion, never a link.
    await admin.query(`select person_auto_link($1, $2)`, [B, wa]);
    const { registerWebApp } = await import('../../src/api/web/app.js');
    app = Fastify({ logger: false });
    registerWebApp(app, { db, businessId: B, accessCode: 'same-person-owner', sessionSecret: SECRET, employeeName: 'Lily', avatar: 'L', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, factsTtlMs: 0, kickOutbound: async () => {}, kickDrive: async () => {} } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const login = async (code: string) => String((await post('/login', 'code=' + encodeURIComponent(code), '')).headers['set-cookie'] ?? '').split(';')[0]!;
    owner = await login('same-person-owner');
    const { addPerson } = await import('../../src/api/web/people.js');
    const s = await addPerson(db, B, SECRET, 'Pages staff', 'team'), a = await addPerson(db, B, SECRET, 'Pages accountant', 'accountant');
    if (s.code !== 'added' || a.code !== 'added') throw Error('people fixture');
    staff = await login(s.accessCode); accountant = await login(a.accessCode);
    staffId = (await admin.query(`select id::text as id from people where business_id = $1 and name = 'Pages staff'`, [B])).rows[0].id;
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('the possible pair is listed, and Today says one line about it', async () => {
    const page = await get('/app/customers/same-person');
    expect(page.statusCode).toBe(200);
    expect(page.body.match(/<h1\b/g)).toHaveLength(1);
    expect(page.body).toContain('The same name, on different channels.');
    expect(page.body).toContain(`value="${wa}"`);
    expect(page.body).toContain(`value="${ig}"`);
    // Jury fix E13 (rule 139): the page folds into Customers — Customers is lit, and its list has the door, counted.
    expect(page.body).toMatch(/href="\/app\/customers"[^>]*aria-current="page"/);
    expect((await get('/app/customers')).body).toMatch(/<p class="folds">[\s\S]*?href="\/app\/customers\/same-person"><span>[^<]+<\/span><span class="pill muted">1<\/span>/);
    const today = await get('/app');
    expect(today.body).toContain('1 pair of customers may be one person');
  });

  it('a team member links the pair; the page shows both records and who linked them', async () => {
    const r = await post('/app/customers/same-person/link', `a=${ig}&b=${wa}&back=${encodeURIComponent(`/app/customers/${wa}`)}`, staff);
    expect(r.statusCode).toBe(302);
    expect(r.headers.location).toBe(`/app/customers/${wa}#person`);
    expect(await personOf(ig)).toBe(await personOf(wa));
    expect((await admin.query(`select by_who, proof from person_events where kind = 'linked' and client_a = $1`, [ig])).rows).toEqual([{ by_who: staffId, proof: 'person' }]);
    const shown = await follow(r, staff);
    expect(shown.body).toContain('Linked. They now show as one customer.');
    expect(shown.body).toContain('Same person, on several accounts');
    const linked = await admin.query('select id, channel from conversations where client_id = any($1::uuid[])', [[wa, ig]]);
    expect(linked.rows).toHaveLength(2);
    for (const thread of linked.rows) {
      expect(shown.body).toContain(`class="rc-ev-ch" href="/app/inbox/${thread.id}#latest"`);
      expect(shown.body).toContain(`<bdi>${thread.channel === 'instagram' ? 'Instagram' : 'WhatsApp'}</bdi></a>`);
    }
    expect(shown.body).toContain(`href="/app/customers/${ig}"`);
    expect(shown.body).toContain(`Linked by Pages staff: ${NAME.toLowerCase()} and ${NAME}`);
    expect(shown.body).toMatch(/\S+ uses details from another record only when/);
    expect((await get('/app/customers/same-person')).body).not.toContain(`value="${ig}"`);
    expect((await get('/app')).body).not.toContain('may be one person');
  });

  it('make main, then unlink; the pair is then never linked automatically', async () => {
    const main = await post(`/app/customers/${ig}/person/main`, `back=${encodeURIComponent(`/app/customers/${ig}`)}`);
    expect(main.headers.location).toBe(`/app/customers/${ig}#person`);
    expect(await personOf(wa)).toBe(ig);
    expect((await follow(main)).body).toContain('Main record changed.');
    const out = await post(`/app/customers/${wa}/person/unlink`, `back=${encodeURIComponent(`/app/customers/${wa}`)}`);
    expect((await follow(out)).body).toContain('Unlinked. It stays separate unless someone links it again.');
    expect(await personOf(wa)).toBe(wa);
    expect(await personOf(ig)).toBe(ig);
    expect((await admin.query(`select state, dismissed_at is not null as once from person_suggestions where client_a = least($1::uuid,$2::uuid) and client_b = greatest($1::uuid,$2::uuid)`, [wa, ig])).rows)
      .toEqual([{ state: 'dismissed', once: true }]);
    await admin.query(`select person_auto_link($1, $2)`, [B, wa]);
    expect(await personOf(wa)).toBe(wa);
  });

  it('the link code is made on the page and shown there', async () => {
    const r = await post(`/app/customers/${mail}/person/code`, `back=${encodeURIComponent(`/app/customers/${mail}`)}`);
    const page = await follow(r);
    expect(page.body).toContain('Link code made.');
    const code = (await admin.query(`select code from person_link_codes where client_id = $1`, [mail])).rows[0].code as string;
    expect(page.body).toContain(code);
    expect(page.body).toContain('Make a new code');
  });

  it('"Link another customer" finds this workspace\'s other customers, never this person\'s own records', async () => {
    const page = await get(`/app/customers/${wa}?link=${encodeURIComponent('Karim')}`);
    expect(page.body).toContain(`name="b" value="${mail}"`);
    expect(page.body).not.toContain('elsewhere');
    const self = await get(`/app/customers/${wa}?link=${encodeURIComponent('Salma')}`);
    expect(self.body).not.toContain(`name="b" value="${wa}"`);
    expect(self.body).toContain(`name="b" value="${ig}"`);
    // Another workspace's customer cannot be linked: nothing changes.
    const r = await post('/app/customers/same-person/link', `a=${wa}&b=${foreign}&back=/app/customers/same-person`);
    expect((await follow(r)).body).toContain('Nothing changed.');
    expect(await personOf(foreign)).toBe(foreign);
  });

  it('the accountant reaches none of it, and a write comes back only to this site', async () => {
    expect((await get('/app/customers/same-person', accountant)).statusCode).not.toBe(200);
    const r = await post('/app/customers/same-person/link', `a=${wa}&b=${mail}`, accountant);
    expect(r.statusCode).not.toBe(200);
    expect(await personOf(mail)).toBe(mail);
    const off = await post('/app/customers/same-person/dismiss', `a=${wa}&b=${mail}&back=${encodeURIComponent('https://elsewhere.example/x')}`);
    expect(off.headers.location).toBe('/app/customers/same-person');
    const dismissed = (await admin.query(`select state from person_suggestions where client_a = least($1::uuid,$2::uuid) and client_b = greatest($1::uuid,$2::uuid)`, [wa, mail])).rows;
    expect(dismissed).toEqual([{ state: 'dismissed' }]);
  });
});
