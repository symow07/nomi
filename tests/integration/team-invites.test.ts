import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Jury fix J2 (0257) — a teammate is invited by a link, not handed a code. `invite_login` is proved word by word
 * against Postgres, and the owner's invitation is walked through the application with a mail sender: the e-mail
 * goes to the address typed, carries the link, and the page says where it went.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const ADMIN_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && ADMIN_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `0257a000-0000-4000-8000-${RUN}0001`;
const OTHER = `0257a000-0000-4000-8000-${RUN}0002`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const CODE = `team-invites-owner-${RUN}`;
const tokenHash = () => createHash('sha256').update(randomBytes(32).toString('base64url')).digest('hex');

d('0257 · teammates are invited by e-mail (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 60_000 }, () => {
  let admin: pg.Client;
  let db: import('../../src/db/client.js').Db;
  let app: import('fastify').FastifyInstance;
  let inviteLogin: typeof import('../../src/db/accounts.js')['inviteLogin'];
  let pwHash = '';
  const outbox: { to: string; subject: string; text: string }[] = [];
  const person = async (biz: string, name: string, owner = false, archived = false): Promise<string> =>
    (await admin.query('insert into people (business_id, name, is_owner, archived_at) values ($1, $2, $3, $4) returning id::text as id',
      [biz, name, owner, archived ? new Date() : null])).rows[0].id;
  const invite = (personId: string, email: string, biz = BIZ, over: Partial<{ minutes: number; tokenHash: string }> = {}) =>
    inviteLogin(db, { businessId: biz, personId, email, passwordHash: pwHash, tokenHash: over.tokenHash ?? tokenHash(), minutes: over.minutes ?? 60, madeBy: 'test' });
  const openLinks = async (personId: string): Promise<number> => Number((await admin.query(
    `select count(*) as n from login_setups s join logins l on l.id = s.login_id
      where l.person_id = $1 and s.used_at is null`, [personId])).rows[0].n);

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL }); await admin.connect();
    for (const [id, name] of [[BIZ, `Invite Shop ${RUN}`], [OTHER, `Invite Other ${RUN}`]]) {
      await admin.query('insert into businesses (id, name) values ($1, $2) on conflict (id) do nothing', [id, name]);
    }
    const { hashPassword } = await import('../../src/security/password.js');
    pwHash = await hashPassword(randomBytes(32).toString('base64url'));
    ({ inviteLogin } = await import('../../src/db/accounts.js'));
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, publicBaseUrl: 'https://nomi.test',
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
      codeMail: { from: 'no-reply@nomi.test', send: async (m: { to: string; subject: string; text: string }) => { outbox.push(m); return { ok: true }; } },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('made, then again (older links closed), then signed_in once the login is used', async () => {
    const p = await person(BIZ, 'Amal');
    const email = `amal-${RUN}@example.com`;
    expect(await invite(p, `  ${email.toUpperCase()} `)).toBe('made');
    const row = (await admin.query('select email, last_login_at from logins where person_id = $1 and archived_at is null', [p])).rows[0];
    expect(row).toEqual({ email, last_login_at: null });
    expect(await openLinks(p)).toBe(1);
    expect(await invite(p, email)).toBe('again');
    expect(await openLinks(p)).toBe(1);
    expect(await invite(p, `amal-else-${RUN}@example.com`)).toBe('other_email');
    await admin.query('update logins set last_login_at = now() where person_id = $1', [p]);
    expect(await invite(p, email)).toBe('signed_in');
    expect(await openLinks(p)).toBe(1);
  });

  it('taken, no_person and bad change nothing', async () => {
    const a = await person(BIZ, 'Bilal');
    const b = await person(BIZ, 'Chen');
    const email = `bilal-${RUN}@example.com`;
    expect(await invite(a, email)).toBe('made');
    expect(await invite(b, email)).toBe('taken');
    const owner = await person(BIZ, 'Owner', true);
    expect(await invite(owner, `owner-${RUN}@example.com`)).toBe('no_person');
    const gone = await person(BIZ, 'Gone', false, true);
    expect(await invite(gone, `gone-${RUN}@example.com`)).toBe('no_person');
    // Another workspace's person is not this workspace's to invite.
    const elsewhere = await person(OTHER, 'Elsewhere');
    expect(await invite(elsewhere, `elsewhere-${RUN}@example.com`)).toBe('no_person');
    const c = await person(BIZ, 'Dina');
    expect(await invite(c, 'not-an-address')).toBe('bad');
    expect(await invite(c, `dina-${RUN}@example.com`, BIZ, { minutes: 60 * 24 * 15 })).toBe('bad');
    expect(await invite(c, `dina-${RUN}@example.com`, BIZ, { tokenHash: 'short' })).toBe('bad');
    expect(Number((await admin.query('select count(*) as n from logins where person_id = any($1::uuid[])', [[b, owner, gone, elsewhere, c]])).rows[0].n)).toBe(0);
  });

  it('an address held by someone removed from a team is freed for the invitation', async () => {
    const left = await person(OTHER, 'Left');
    const email = `left-${RUN}@example.com`;
    expect(await invite(left, email, OTHER)).toBe('made');
    await admin.query('update people set archived_at = now() where id = $1', [left]);
    const next = await person(BIZ, 'Next');
    expect(await invite(next, email)).toBe('made');
    expect((await admin.query('select archived_at is not null as archived from logins where person_id = $1', [left])).rows[0].archived).toBe(true);
  });

  it('THE PRODUCTION CALLER: the invitation is e-mailed to the address typed, and the page says where it went', async () => {
    const owner = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    const cookie = String(owner.headers['set-cookie'] ?? '').split(';')[0]!;
    const email = `eve-${RUN}@example.com`;
    const res = await app.inject({
      method: 'POST', url: '/app/settings/people', payload: `name=Eve&email=${encodeURIComponent(email)}`,
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(res.statusCode).toBe(302);
    const mail = outbox.find((m) => m.to === email)!;
    expect(mail.subject).toContain('Invite Shop');
    const link = /https:\/\/nomi\.test\/login\/set-password\?t=[A-Za-z0-9_-]{43}&l=en/.exec(mail.text)?.[0] ?? '';
    expect(link).not.toBe('');
    const issued = String(res.headers['set-cookie'] ?? '').split(';')[0]!;
    const page = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: `${cookie}; ${issued}` } });
    expect(page.body).toContain(`<bdi>${email}</bdi>`);
    expect(page.body).toContain(link.replace('&', '&amp;'));
    // The link opens the page that chooses a password, for this address.
    const open = await app.inject({ method: 'GET', url: link.replace('https://nomi.test', '') });
    expect(open.statusCode).toBe(200);
    expect(open.body).toContain(email);
    // An address that is not one adds nobody.
    const before = Number((await admin.query('select count(*) as n from people where business_id = $1', [BIZ])).rows[0].n);
    const bad = await app.inject({
      method: 'POST', url: '/app/settings/people', payload: 'name=Nobody&email=nope',
      headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(bad.headers['location']).toBe('/app/settings/team/invite');
    expect(Number((await admin.query('select count(*) as n from people where business_id = $1', [BIZ])).rows[0].n)).toBe(before);
  });
});
