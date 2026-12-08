import {settingsHref} from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { createHmac } from 'node:crypto';
import { flashSaid } from './tenant.js';
import { offlineModels } from '../pipeline/fakes.js';

/** The same derivation main.ts makes, so a notice this app minted can be read. */
const WEB_SECRET = createHmac('sha256', 'a'.repeat(64)).update('yf-web-session').digest('hex');

/**
 * A1 — two factories sign themselves up on one installation and never see each
 * other. Driven through the real production composition and real Postgres:
 * what is being proved is the definer functions, row-level security and the
 * session together, none of which a unit test can reach.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const PILOT = `a1550000-0000-4000-8000-${RUN}0001`;
// CUR — Morocco's dirham is not on the list, so its owner picks one: dollars.
const ABOUT = { kind: 'manufacturer', sells: 'Custom canvas bags', country: 'MA', currency: 'USD', website: 'atlas.example', teamSize: '2-5', terms: 'on', adult: 'on' };
const A = { factory: `Atlas Canvas ${RUN}`, name: 'Mei', email: `mei-${RUN}@atlas.example`, password: `atlas-password-${RUN}`, ...ABOUT };
const B = { factory: `Bolt Tools ${RUN}`, name: 'Omar', email: `omar-${RUN}@bolt.example`, password: `bolt-password-${RUN}`, ...ABOUT, kind: 'agency', country: 'AE', website: '' };
const PROFILE = { kind: 'other', sells: 'Things', country: 'CN', website: null, teamSize: '1', channels: [] as string[] };

d('A1 · a factory signs itself up and signs in as itself (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let prod: import('../../src/main.js').Production;
  let t: typeof import('../../src/core/owner/i18n/messages.js')['t'];
  let admin: pg.Client;

  // BOT (0114) — each request comes from its own caller: the per-caller limit
  // lives in the database and outlives a run, and this file is not about it.
  let caller = 0;
  const form = (url: string, fields: Record<string, string>, cookie = '', channels: readonly string[] = []) => prod.app.inject({
    method: 'POST', url, headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': `2001:db8:a2::${RUN.slice(0, 4)}:${(++caller).toString(16)}`, ...(cookie ? { cookie } : {}) },
    // Each ticked box posts its own name, as the page renders them.
    payload: new URLSearchParams({ ...fields, ...Object.fromEntries(channels.map((c) => [`channel_${c}`, 'on'])) }).toString(),
  });
  const get = (url: string, cookie: string) => prod.app.inject({ method: 'GET', url: settingsHref(url), headers: { cookie } });
  // A1 + A3 — NAMED, not "the first one that is not empty". Sign-up sets the
  // session AND (A1) the welcome notice, so "first non-empty" started picking
  // the notice and every page after it rendered as signed-out.
  const cookieOf = (r: { headers: Record<string, unknown> }) =>
    ([] as string[]).concat(r.headers['set-cookie'] as string | string[] ?? [])
      .map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_session=') && c !== 'yf_session=') ?? '';
  const invite = async (note: string, interval = '14 days') =>
    (await admin.query(`insert into signup_invites (note, expires_at) values ($1, now() + $2::interval) returning id::text as id`, [note, interval])).rows[0].id as string;

  beforeAll(async () => {
    process.env['PILOT_BUSINESS_ID'] = PILOT;
    process.env['OWNER_ACCESS_CODE'] = `accounts-${RUN}`;
    process.env['SIGNUP_MODE'] = 'invite';
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`insert into businesses (id, name) values ($1, $2) on conflict (id) do nothing`, [PILOT, `Pilot ${RUN}`]);
    const { buildProduction } = await import('../../src/main.js');
    ({ t } = await import('../../src/core/owner/i18n/messages.js'));
    prod = await buildProduction({
      provider: 'disabled', DATABASE_URL: DATABASE_URL!,
      ANTHROPIC_API_KEY: 'test-key-not-real-just-shape-valid',
      META_GRAPH_API_VERSION: 'v23.0', WEBHOOK_VERIFY_TOKEN: 'a1-verify-token-0001',
      CREDENTIAL_KEY: 'a'.repeat(64), PORT: 0, PUBLIC_BASE_URL: 'https://nomi.test',
    }, { models: offlineModels(), logger: false });
  }, 90_000);

  afterAll(async () => {
    delete process.env['SIGNUP_MODE'];
    await admin?.end();
    await prod?.close();
  });

  let cookieA = '';
  let cookieB = '';
  let ticketA = '';

  it('WITHOUT AN INVITATION NOTHING IS MADE — not even with everything else right', async () => {
    const r = await form('/signup', { ...A, invite: '' });
    expect(r.statusCode).toBe(400);
    expect(r.body).toContain(t('en', 'signup.problem.invite_missing'));
    expect(r.body, 'her password is never echoed').not.toContain(A.password);
    const unknown = await form('/signup', { ...A, invite: randomUUID() });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.body).toContain(t('en', 'signup.error.invite_not_open'));
    expect((await admin.query(`select 1 from logins where email = $1`, [A.email])).rowCount).toBe(0);
  });

  it('WITH ONE, SHE HAS A WORKSPACE AND IS INSIDE IT — a business, its owner and her login, together', async () => {
    ticketA = await invite(`Atlas ${RUN}`);
    const page = await prod.app.inject({ method: 'GET', url: `/signup?invite=${ticketA}` });
    expect(page.body).toContain(`value="${ticketA}"`);

    const r = await form('/signup', { ...A, email: `  ${A.email.toUpperCase()} `, invite: ticketA }, '', ['whatsapp', 'instagram', 'smoke-signals']);
    expect(r.statusCode, r.body.slice(0, 300)).toBe(302);
    // Phase 3b (the owner, 2026-10-13): a new workspace lands on Getting started, the one path — no longer My business.
    expect(String(r.headers['location'])).toBe('/app/guide');
    expect(flashSaid(r, WEB_SECRET)).toBe(t('en', 'signup.welcome'));
    cookieA = cookieOf(r);
    expect(cookieA).not.toBe('');

    const row = (await admin.query(
      `select b.name as factory, p.name as person, p.is_owner, l.email, l.password_hash, i.used_by = b.id as spent
         from logins l join businesses b on b.id = l.business_id join people p on p.id = l.person_id
         join signup_invites i on i.id = $2 where l.email = $1`, [A.email, ticketA])).rows[0];
    expect(row).toMatchObject({ factory: A.factory, person: 'Mei', is_owner: true, email: A.email, spent: true });
    expect(row.password_hash).toMatch(/^scrypt\$/);
    expect(row.password_hash).not.toContain(A.password);

    // A2 — what she said about the business is on the business, tidied: the
    // address made https, the country upper-cased, a channel that is not one dropped,
    // and what she sells already in her profile so the first setup step is half done.
    const about = (await admin.query(
      `select kind, country, website, team_size, channels_used, description from businesses where name = $1`, [A.factory])).rows[0];
    expect(about).toEqual({
      kind: 'manufacturer', country: 'MA', website: 'https://atlas.example', team_size: '2-5',
      channels_used: ['whatsapp', 'instagram'], description: 'Custom canvas bags',
    });

    const settings = await get('/app/settings', cookieA);
    expect(settings.statusCode).toBe(200);
    expect(settings.body).toContain(A.factory);
    expect((await get('/app', cookieA)).statusCode, 'Today renders for HER business').toBe(200);
  });

  it('AN INVITATION IS SPENT ONCE, and one that has run out opens nothing', async () => {
    const again = await form('/signup', { ...B, invite: ticketA });
    expect(again.statusCode).toBe(400);
    expect(again.body).toContain(t('en', 'signup.error.invite_not_open'));
    const { inviteIsOpen } = await import('../../src/db/accounts.js');
    expect(await inviteIsOpen(prod.db, await invite('lapsed', '-1 minute'))).toBe(false);
    expect((await admin.query(`select 1 from logins where email = $1`, [B.email])).rowCount).toBe(0);
  });

  it('A SECOND FACTORY SEES ITS OWN WORKSPACE AND NOTHING OF THE FIRST', async () => {
    const r = await form('/signup', { ...B, invite: await invite(`Bolt ${RUN}`) });
    expect(r.statusCode, r.body.slice(0, 300)).toBe(302);
    cookieB = cookieOf(r);

    const mine = await get('/app/settings', cookieB);
    expect(mine.body).toContain(B.factory);
    expect(mine.body).not.toContain(A.factory);

    // Something of A's, written through A's own session, is invisible to B.
    const { lookupLogin } = await import('../../src/db/accounts.js');
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const a = await lookupLogin(prod.db, A.email);
    const b = await lookupLogin(prod.db, B.email);
    expect(a!.businessId).not.toBe(b!.businessId);
    const aid = parseBusinessId(a!.businessId); const bidB = parseBusinessId(b!.businessId);
    if (!aid.ok || !bidB.ok) throw new Error('fixture');
    await withTenantTx(prod.db, aid.value, (x) => sql`
      insert into products (business_id, sku, name, is_active) values (${aid.value}::uuid, ${`SKU-${RUN}`}, ${`Secret tote ${RUN}`}, true)`.execute(x));
    expect((await get('/app/products', cookieA)).body).toContain(`Secret tote ${RUN}`);
    expect((await get('/app/products', cookieB)).body).not.toContain(`Secret tote ${RUN}`);
    // …and B's tenant cannot read A's login row, whatever it asks for.
    const seen = await withTenantTx(prod.db, bidB.value, (x) => sql<{ n: string }>`select count(*)::text as n from logins`.execute(x));
    expect(seen.rows[0]!.n).toBe('1');
  });

  it('A2 · SHE CAN CHANGE WHAT KIND OF BUSINESS IT IS — and a workspace that was never asked can answer for the first time', async () => {
    // Jury fix S5: the kind on the profile's "details" page; the country is one of its first page's three questions.
    const page = await get('/app/settings/business/profile/details', cookieB);
    expect(page.body).toContain('<option value="agency" selected>');
    expect((await get('/app/settings/business/profile', cookieB)).body).toContain('<option value="AE" selected>');

    const saved = await form('/app/settings/business', { kind: 'services', country: 'sa', website: 'WWW.Bolt.Example/' }, cookieB);
    expect(flashSaid(saved, WEB_SECRET)).toBe(t('en', 'business.kind.saved'));
    expect((await admin.query(`select kind, country, website from businesses where name = $1`, [B.factory])).rows[0])
      .toEqual({ kind: 'services', country: 'SA', website: 'https://www.bolt.example' });

    // The warmth run, phase 9 (w4-settings-a-11) — refused, the form comes back with the wrong answer marked.
    const bad = await form('/app/settings/business', { kind: 'pyramid', country: 'SA', website: '' }, cookieB);
    expect(bad.statusCode).toBe(400);
    expect(bad.body).toContain(t('en', 'business.kind.bad.kind'));
    expect(bad.body).toContain('id="bk-kind"');   // sent back on the kind's own page (jury fix S5)
    expect((await admin.query(`select kind from businesses where name = $1`, [B.factory])).rows[0].kind, 'a refused answer changes nothing').toBe('services');

    // The environment's business was made long before sign-up asked anything.
    const pilot = cookieOf(await form('/login', { code: prod.ownerAccessCode }));
    const never = await get('/app/settings/business/profile/details', pilot);
    expect(never.statusCode).toBe(200);
    expect(never.body.match(/<select[^>]+name="kind"[^>]*>([\s\S]*?)<\/select>/)?.[1]).not.toContain(' selected>');
  });

  it('TZ · EACH WORKSPACE KEEPS ITS OWN TIME — given where the country has one zone, asked where it has several, changed on the profile', async () => {
    const zoneOfName = async (name: string) =>
      (await admin.query(`select timezone from businesses where name = $1`, [name])).rows[0]?.timezone as string | undefined;
    // Morocco and the Emirates keep one zone each: nobody was asked.
    expect(await zoneOfName(A.factory)).toBe('Africa/Casablanca');
    expect(await zoneOfName(B.factory)).toBe('Asia/Dubai');

    // The United States keeps several: the form comes back with the question,
    // and nothing is made until it is answered.
    const C = { ...ABOUT, factory: `Corner Shop ${RUN}`, name: 'Sam', email: `sam-${RUN}@corner.example`, password: `corner-password-${RUN}`, country: 'US', invite: await invite(`Corner ${RUN}`) };
    // Its own visitor: sign-up allows five tries an hour from one address, and
    // the tests above have used this file's share.
    const signup = (fields: Record<string, string>) => prod.app.inject({
      // BOT (0114) — the caller is this run's own: the per-caller limit is in the
      // database now, so it outlives a run, and one of sixteen fixed addresses
      // was shared with the run before it within the hour (found 2026-10-01).
      method: 'POST', url: '/signup', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': `2001:db8:a1::${RUN.slice(0, 4)}:${RUN.slice(4)}` },
      payload: new URLSearchParams(fields).toString(),
    });
    const asked = await signup(C);
    expect(asked.statusCode).toBe(400);
    expect(asked.body).toContain(t('en', 'signup.problem.zone_missing'));
    // Sent back: the box is marked as the one to answer (phase 9, aria-invalid).
    // The country's own box (zone_<country>, shown as the country is chosen since the live test of 2026-12-07).
    expect(asked.body).toMatch(/<select id="su-zone" name="zone_US"[^>]*aria-invalid="true"[^>]*>/);
    expect(asked.body).toContain('value="America/Chicago"');
    expect(await zoneOfName(C.factory)).toBeUndefined();
    // A zone of another country is not an answer.
    expect((await signup({ ...C, zone: 'Europe/London' })).statusCode).toBe(400);
    // The page's own field is zone_<country>; a bare `zone` (an older page) is still read.
    const made = await signup({ ...C, zone_US: 'America/Chicago' });
    expect(made.statusCode, made.body.slice(0, 300)).toBe(302);
    expect(await zoneOfName(C.factory)).toBe('America/Chicago');

    // The owner changes it on Hours and closures (rule 104: the zone's one home); a value that is not a zone changes nothing.
    const cookieC = cookieOf(made);
    const profile = await get('/app/settings/business/hours', cookieC);
    expect(profile.body).toContain('<option value="America/Chicago" selected>');
    const saved = await form('/app/settings', { name: C.factory, zone: 'America/Denver' }, cookieC);
    expect(flashSaid(saved, WEB_SECRET)).toBe(t('en', 'settings.flash.profileSaved'));
    expect(await zoneOfName(C.factory)).toBe('America/Denver');
    const bad = await form('/app/settings', { name: C.factory, zone: 'Mars/Olympus' }, cookieC);
    expect(flashSaid(bad, WEB_SECRET)).toBe(t('en', 'settings.flash.zoneInvalid'));
    expect(await zoneOfName(C.factory)).toBe('America/Denver');
    // The cached facts were let go: the next page is drawn in the new zone.
    expect((await get('/app/settings/business/hours', cookieC)).body).toContain('<option value="America/Denver" selected>');
    // …and through the page's own Save (rule 104), which keeps the same rule.
    const own = await form('/app/settings/business/hours', { working_hours: '', zone: 'America/Phoenix' }, cookieC);
    expect(flashSaid(own, WEB_SECRET)).toBe(t('en', 'ws.flash.saved'));
    expect(await zoneOfName(C.factory)).toBe('America/Phoenix');
    const ownBad = await form('/app/settings/business/hours', { working_hours: '', zone: 'Mars/Olympus' }, cookieC);
    expect(flashSaid(ownBad, WEB_SECRET)).toBe(t('en', 'settings.flash.zoneInvalid'));
    expect(await zoneOfName(C.factory)).toBe('America/Phoenix');
    expect((await form('/app/settings/business/hours', { working_hours: '', zone: 'America/Denver' }, cookieC)).statusCode).toBe(302);
    // The old address saves nothing: an old form, or an old link, lands on the page where the zone lives.
    const oldForm = await form('/app/settings/zone', { zone: 'America/Chicago' }, cookieC);
    expect([oldForm.statusCode, oldForm.headers['location']]).toEqual([303, '/app/settings/business/hours']);
    expect(await zoneOfName(C.factory)).toBe('America/Denver');
    const oldLink = await get('/app/settings/zone', cookieC);
    expect([oldLink.statusCode, oldLink.headers['location']]).toEqual([301, '/app/settings/business/hours']);
    // …and a stranger gets the same address, which sends them to the door; nothing is saved.
    const stranger = await form('/app/settings/currency', { currency: 'SAR' });
    expect([stranger.statusCode, stranger.headers['location']]).toEqual([303, '/app/settings/business/currency']);
    const door = await get('/app/settings/business/currency', '');
    expect([door.statusCode, door.headers['location']]).toEqual([302, '/login']);

    // …and every "today" the database decides is the workspace's own.
    const { zoneOf } = await import('../../src/db/zone.js');
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { lookupLogin } = await import('../../src/db/accounts.js');
    const c = parseBusinessId((await lookupLogin(prod.db, C.email))!.businessId);
    if (!c.ok) throw new Error('fixture');
    expect(await withTenantTx(prod.db, c.value, (x) => zoneOf(x, c.value))).toBe('America/Denver');
  });

  it('the application role still cannot see or mint an invitation', async () => {
    await expect(sql`select count(*) from signup_invites`.execute(prod.db)).rejects.toThrow(/permission denied/);
    await expect(sql`insert into signup_invites (note) values ('mine')`.execute(prod.db)).rejects.toThrow(/permission denied/);
  });

  it('ONE E-MAIL, ONE WORKSPACE — and an open installation needs no ticket', async () => {
    const { provisionAccount } = await import('../../src/db/accounts.js');
    const { hashPassword } = await import('../../src/security/password.js');
    const passwordHash = await hashPassword('whatever-password');
    expect(await provisionAccount(prod.db, {
      factory: `Copycat ${RUN}`, language: 'en', ownerName: 'X', email: A.email, passwordHash, invite: null, inviteRequired: false, profile: PROFILE,
    })).toEqual({ code: 'email_taken' });
    // Its own name per run: a fixed one counted whatever an earlier run left.
    expect((await admin.query(`select 1 from businesses where name = $1`, [`Copycat ${RUN}`])).rowCount, 'nothing half-made is left behind').toBe(0);

    const open = await provisionAccount(prod.db, {
      factory: `Open ${RUN}`, language: 'xx', ownerName: 'Y', email: `open-${RUN}@open.example`, passwordHash, invite: null, inviteRequired: false, profile: PROFILE,
    });
    // The columns check it AGAIN: a kind that is not one makes no business at all.
    expect(await provisionAccount(prod.db, {
      factory: `Bogus ${RUN}`, language: 'en', ownerName: 'Z', email: `bogus-${RUN}@open.example`, passwordHash, invite: null, inviteRequired: false,
      profile: { ...PROFILE, kind: 'pyramid-scheme' },
    })).toEqual({ code: 'failed' });
    expect((await admin.query(`select 1 from businesses where name = $1`, [`Bogus ${RUN}`])).rowCount).toBe(0);
    expect(open.code).toBe('created');
    expect((await admin.query(`select default_language from businesses where name = $1`, [`Open ${RUN}`])).rows[0].default_language,
      'a language the product does not speak becomes English').toBe('en');
  });

  it('SHE SIGNS IN WITH HER OWN E-MAIL AND PASSWORD — and the door does not say which addresses exist', async () => {
    const ok = await form('/login', { email: B.email.toUpperCase(), password: B.password });
    expect(ok.statusCode).toBe(302);
    expect((await get('/app/settings', cookieOf(ok))).body).toContain(B.factory);

    const wrong = await form('/login', { email: B.email, password: 'not-her-password' });
    const nobody = await form('/login', { email: `nobody-${RUN}@nowhere.example`, password: 'not-her-password' });
    expect([wrong.statusCode, nobody.statusCode]).toEqual([401, 401]);
    expect(wrong.body).toContain(t('en', 'login.errorPassword'));
    expect(nobody.body).toContain(t('en', 'login.errorPassword'));
    expect(wrong.body, 'a password is never echoed').not.toContain('not-her-password');
  });

  /** One fixed caller (B11): the lock is counted per caller and address. */
  const formFrom = (who: string, fields: Record<string, string>, cookie = '') => prod.app.inject({
    method: 'POST', url: '/login', payload: new URLSearchParams(fields).toString(),
    headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': who, ...(cookie ? { cookie } : {}) },
  });

  it('FIVE WRONG PASSWORDS FROM ONE CALLER LOCK THAT ADDRESS FOR THAT CALLER — a real one and an unknown one alike (B11)', async () => {
    const who = `2001:db8:b11::${RUN.slice(0, 4)}:1`;
    const nobody = `nobody-b11-${RUN}@nowhere.example`;
    for (const email of [A.email, nobody]) {
      for (let i = 0; i < 5; i++) expect((await formFrom(who, { email, password: `guess-${i}-padding` })).statusCode, email).toBe(401);
    }
    // Audit batch 3 (B11, 2026-10-30): the real address answered 429 here and the unknown one 401 — five tries said
    // which addresses exist. Now both say the same thing, and the right password waits too: the lock is not an oracle.
    const real = await formFrom(who, { email: A.email, password: A.password });
    const unknown = await formFrom(who, { email: nobody, password: 'anything-at-all' });
    expect([real.statusCode, unknown.statusCode]).toEqual([429, 429]);
    expect(real.body).toContain(t('en', 'login.locked'));
    expect(unknown.body).toContain(t('en', 'login.locked'));
    expect((await form('/login', { email: B.email, password: B.password })).statusCode, 'another login is not punished').toBe(302);
  });

  it('A STRANGER CANNOT LOCK THE OWNER OUT (B11): five wrong tries from five callers lock new browsers only, and say nothing', async () => {
    const { lookupLogin } = await import('../../src/db/accounts.js');
    const { mintKnownDevice } = await import('../../src/security/otp.js');
    for (let i = 0; i < 5; i++) expect((await form('/login', { email: A.email, password: `stranger-${i}-padding` })).statusCode).toBe(401);
    const locked = (await admin.query(`select locked_until > now() as locked from logins where email = $1`, [A.email])).rows[0];
    expect(locked.locked, 'the database still counts every wrong try, from anywhere').toBe(true);
    // A new browser, even with the right password, is answered exactly as a wrong password: nothing said about the address.
    const fresh = await form('/login', { email: A.email, password: A.password });
    expect(fresh.statusCode).toBe(401);
    expect(fresh.body).toContain(t('en', 'login.errorPassword'));
    // Before B11 the owner's own browser got 429 for fifteen minutes. A browser this login signed in from gets in.
    const loginId = (await lookupLogin(prod.db, A.email))!.loginId;
    const device = `yf_dev=${mintKnownDevice(WEB_SECRET, loginId, Date.now())}`;
    const own = await form('/login', { email: A.email, password: A.password }, device);
    expect(own.statusCode).toBe(302);
    expect(String(own.headers['location'])).not.toContain('/verify');
    expect(cookieOf(own)).not.toBe('');
  });

  it('the environment\'s access code still opens the environment\'s business, exactly as before', async () => {
    const r = await form('/login', { code: prod.ownerAccessCode });
    expect(r.statusCode).toBe(302);
    expect((await get('/app/settings', cookieOf(r))).body).toContain(`Pilot ${RUN}`);
    const bad = await form('/login', { code: 'WRONG-CODE1' });
    expect(bad.statusCode).toBe(401);
    expect(bad.body).toMatch(/name="code"[\s\S]*role="alert"/);   // the code's own card, saying so under the field (Phase 9, V1-042)
  });

  it('A STAFF CODE NAMES ITS OWN BUSINESS, so a second factory\'s people can sign in', async () => {
    const { lookupLogin, personForCodeHash } = await import('../../src/db/accounts.js');
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = await lookupLogin(prod.db, B.email);
    const bidB = parseBusinessId(b!.businessId); if (!bidB.ok) throw new Error('fixture');
    const hash = `hash-${RUN}-${randomUUID()}`;
    await withTenantTx(prod.db, bidB.value, (x) => sql`
      insert into people (business_id, name, code_hash) values (${bidB.value}::uuid, 'Yusuf', ${hash})`.execute(x));
    expect(await personForCodeHash(prod.db, hash)).toMatchObject({ businessId: b!.businessId, person: { name: 'Yusuf', isOwner: false } });
    expect(await personForCodeHash(prod.db, `${hash}-no`)).toBeNull();
    await withTenantTx(prod.db, bidB.value, (x) => sql`update people set archived_at = now() where code_hash = ${hash}`.execute(x));
    expect(await personForCodeHash(prod.db, hash), 'someone she removed has no way in').toBeNull();
  });

  it('SHE CHANGES HER PASSWORD ONLY AGAINST THE ONE SHE HAS NOW, and the old one stops working', async () => {
    const page = await get('/app/settings/personal/account', cookieB);
    expect(page.body).toContain(B.email);
    expect(page.body).not.toContain(A.email);

    const flash = (r: { headers: Record<string, unknown> }) => flashSaid(r, WEB_SECRET);
    expect(flash(await form('/app/settings/account/password', { current: 'not-it', next: 'a-brand-new-password' }, cookieB))).toBe(t('en', 'account.flash.wrong'));
    expect(flash(await form('/app/settings/account/password', { current: B.password, next: 'short' }, cookieB))).toBe(t('en', 'account.flash.short', { n: 10 }));
    // Rule 104 — the page's ONE Save carries the password: a wrong one comes back under its field, nothing changed.
    const refused = await form('/app/settings/personal/account', { current: 'not-it', next: 'a-brand-new-password', language: 'en' }, cookieB);
    expect(refused.statusCode).toBe(422);
    expect(refused.body).toContain(t('en', 'account.flash.wrong'));
    expect(refused.body).not.toContain('a-brand-new-password');
    // Jury fix S4 — the person's own name on the same Save: a refused password changes nothing, the name included.
    const before = (await get('/app/settings/personal/account', cookieB)).body.match(/id="acc-name" name="name"[^>]*value="([^"]*)"/)?.[1] ?? '';
    expect(before).not.toBe('');
    const refusedName = await form('/app/settings/personal/account', { name: 'Renamed Person', current: 'not-it', next: 'a-brand-new-password', language: 'en' }, cookieB);
    expect(refusedName.statusCode).toBe(422);
    expect((await get('/app/settings/personal/account', cookieB)).body).toContain(`value="${before}"`);
    // A name saved alone re-issues the session with it (the page's frame reads the name from the session).
    const renamed = await form('/app/settings/personal/account', { name: 'Renamed Person', language: 'en' }, cookieB);
    expect(renamed.statusCode).toBe(302);
    const withName = cookieOf(renamed);
    expect(withName, 'the session is re-issued with the new name').not.toBe('');
    expect((await get('/app/settings/personal/account', withName)).body).toContain('value="Renamed Person"');
    expect((await form('/app/settings/personal/account', { name: before, language: 'en' }, withName)).statusCode).toBe(302);
    const changed = await form('/app/settings/personal/account', { current: B.password, next: 'a-brand-new-password', language: 'en' }, cookieB);
    expect(flash(changed)).toBe(t('en', 'account.flash.changed'));
    const reissued = cookieOf(changed);
    expect(reissued, 'the page she is on is re-issued a session dated after the change').not.toBe('');
    expect((await get('/app/settings/personal/account', reissued)).statusCode).toBe(200);

    expect((await form('/login', { email: B.email, password: B.password })).statusCode).toBe(401);
    expect((await form('/login', { email: B.email, password: 'a-brand-new-password' })).statusCode).toBe(302);

    // S1 — the session she had open BEFORE the change is ended by it; the one
    // the change itself re-issued still stands.
    const old = await get('/app/settings', cookieB);
    expect([old.statusCode, old.headers['location']], 'every other session ends').toEqual([302, '/login']);

    const pilot = cookieOf(await form('/login', { code: prod.ownerAccessCode }));
    expect((await get('/app/settings/personal/account', pilot)).body, 'a code has no password to change').toContain(t('en', 'account.codeOnly'));
  });

  it('THE CLOCK LOOKS AT EVERY FACTORY WITH SOMETHING TO DO, not only the one the environment names — and not at idle ones', async () => {
    const { liveBusinessIds, lookupLogin } = await import('../../src/db/accounts.js');
    const a = (await lookupLogin(prod.db, A.email))!.businessId;
    const b = (await lookupLogin(prod.db, B.email))!.businessId;
    expect(await liveBusinessIds(prod.db), 'a workspace with no follow-up and no domain costs the minute nothing').not.toContain(b);
    await admin.query(`insert into sending_domains (business_id, domain, dkim_selector) values ($1, $2, 'google')`, [b, `bolt-${RUN}.example`]);
    const ids = await liveBusinessIds(prod.db);
    expect(ids).toContain(b);
    expect(ids).not.toContain(a);
  });
});
