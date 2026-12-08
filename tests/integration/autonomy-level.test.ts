import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant, flashSaid} from './tenant.js';

/**
 * T1 — the owner chooses how much she does on her own, from day one.
 *
 * Postgres and a real request prove what the rules cannot: that one press moves
 * every capability the level means and no other, that `confirm_order` is never
 * among them, that the record says HE decided it (not that she earned it), that
 * choosing again writes only what changes, and that a sales assistant cannot.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd710000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('T1 · how much she does on her own (requires DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let ownerCookie = '';
  const CODE = 'autonomy-test-owner-code';

  const login = async (code: string) => {
    const res = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`, headers: FORM });
    return String(res.headers['set-cookie'] ?? '').split(';')[0] ?? '';
  };
  const post = (cookie: string, url: string, payload = '') => app.inject({ method: 'POST', url, payload, headers: { cookie, ...FORM } });
  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(BIZ); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(db, bid.value, fn);
  };
  const modes = () => tx(async (t) => Object.fromEntries((await sql<{ capability: string; mode: string }>`
    select capability, mode from autonomy_policy where business_id = ${BIZ}::uuid`.execute(t)).rows.map((r) => [r.capability, r.mode])));
  const events = () => tx(async (t) => (await sql<{ capability: string; to_mode: string; reasons: string[]; actor: string }>`
    select capability, to_mode, reasons, actor from capability_events where business_id = ${BIZ}::uuid order by at, capability`.execute(t)).rows);

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx(async (t) => { await sql`insert into businesses (id, name) values (${BIZ}, 'Autonomy Test Co') on conflict (id) do nothing`.execute(t); });
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼',
      provider: 'disabled', secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      // This file is about what the route does once autonomy is RELEASED. The
      // gate itself — refused until the zh/ar disclosure has had native
      // review — is proved in its own describe below, against the real flag.
      autonomyReleased: () => true,
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    ownerCookie = await login(CODE);
    expect(ownerCookie).not.toBe('');
  }, 60_000);

  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('her page offers the choice, and a new workspace starts with everything waiting', async () => {
    const page = await app.inject({ method: 'GET', url: '/app/assistant/permissions', headers: { cookie: ownerCookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('id="on-her-own"');
    expect(page.body).toMatch(/<input type="radio" name="level" value="waits"[^>]*\bchecked\b/); // the chosen level is the checked radio (it names its form since rule 104)
    expect(page.body.match(/name="level" value="[a-z]+"[^>]*\bchecked\b/g)?.length).toBe(1);
  });

  it('THE PRODUCTION CALLER: she chooses "talks" — four kinds of reply go out alone, prices and orders still wait', async () => {
    const res = await post(ownerCookie, '/app/assistant/permissions/autonomy', 'level=talks');
    expect(res.statusCode).toBe(302);
    // V1-417 (the fix wave) — the choice is saved, and the notice says what happens NOW: this workspace never
    // confirmed its assistant's name (rule 2), so every reply still waits, and it says so rather than "works this way".
    expect(flashSaid(res, SECRET)).toContain('every reply still waits');
    const m = await modes();
    for (const c of ['greet', 'qualify', 'recommend', 'follow_up']) expect(m[c], c).toBe('auto');
    for (const c of ['quote', 'negotiate', 'confirm_order']) expect(m[c] ?? 'draft', c).toBe('draft');
    const e = await events();
    expect(e.map((x) => x.capability).sort()).toEqual(['follow_up', 'greet', 'qualify', 'recommend']);
    expect(e.every((x) => x.reasons.includes('owner_chose_talks') && x.to_mode === 'auto' && x.actor !== '')).toBe(true);
    const page = await app.inject({ method: 'GET', url: '/app/assistant/permissions', headers: { cookie: ownerCookie } });
    expect(page.body).toMatch(/<input type="radio" name="level" value="talks"[^>]*\bchecked\b/); // the chosen level is the checked radio (it names its form since rule 104)
    expect(page.body.match(/name="level" value="[a-z]+"[^>]*\bchecked\b/g)?.length).toBe(1);
  });

  it('"sells" adds quoting and negotiating, writes ONLY those two, and never an order', async () => {
    await post(ownerCookie, '/app/assistant/permissions/autonomy', 'level=sells');
    const m = await modes();
    expect(m['quote']).toBe('auto'); expect(m['negotiate']).toBe('auto');
    expect(m['confirm_order'] ?? 'draft').toBe('draft');
    const added = (await events()).filter((x) => x.reasons.includes('owner_chose_sells'));
    expect(added.map((x) => x.capability).sort()).toEqual(['negotiate', 'quote']);
  });

  it('she can take it all back in one press, and the record keeps every step', async () => {
    await post(ownerCookie, '/app/assistant/permissions/autonomy', 'level=waits');
    expect(Object.values(await modes()).every((v) => v === 'draft')).toBe(true);
    const back = (await events()).filter((x) => x.reasons.includes('owner_chose_waits'));
    expect(back).toHaveLength(6);
    expect(back.every((x) => x.to_mode === 'draft')).toBe(true);
  });

  it('a level nobody defined changes nothing', async () => {
    const before = await events();
    const res = await post(ownerCookie, '/app/assistant/permissions/autonomy', 'level=everything');
    expect(flashSaid(res, SECRET)).toContain('did not save');
    expect(await events()).toEqual(before);
  });

  it('a sales assistant cannot decide it, and is not shown it', async () => {
    const add = await post(ownerCookie, '/app/settings/people', 'name=Xiao%20Chen');
    const issued = String(add.headers['set-cookie'] ?? '').split(';')[0]!;
    const people = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: `${ownerCookie}; ${issued}` } });
    const staff = await login(/class="code"><bdi>([^<]+)</.exec(people.body)?.[1] ?? '');
    expect(staff).not.toBe('');
    const before = await modes();
    await post(staff, '/app/assistant/permissions/autonomy', 'level=sells');
    expect(await modes()).toEqual(before);
    const page = await app.inject({ method: 'GET', url: '/app/assistant/permissions', headers: { cookie: staff } });
    // THE WARMTH RUN, phase 7 — staff read where it stands, and who decides; never the form (rule 104: nor the
    // page's Save, whose fields the levels are).
    expect(page.body).not.toContain('name="level"');
    expect(page.body).not.toContain('action="/app/assistant/permissions/autonomy"');
    expect(page.body).not.toContain('action="/app/assistant/permissions/save"');
    expect(page.body).toContain('The owner decides this.');
  });
});

d('T1 · no autonomy until the disclosure has been read (requires DATABASE_URL)', () => {
  /**
   * The hard rule: no workspace turns on any autonomy capability until every
   * disclosure locale has been read. The owner read zh and ar on 2026-09-28
   * and the flag went up in the same commit as this change — made on purpose,
   * as this test asked. The first test pins the REAL flag, so it fails the day
   * it moves without meaning to. The rest drive the real route with the gate
   * held CLOSED (a locale added later starts closed), so the refusal stays
   * proven while nothing needs it.
   */
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  const GATE_BIZ = `dd720000-0000-4000-8000-${RUN}0001`;
  const GATE_CODE = 'autonomy-gate-owner-code';

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    const bid = parseBusinessId(GATE_BIZ); if (!bid.ok) throw new Error('fixture');
    await withTenantTx(db, bid.value, (t) =>
      sql`insert into businesses (id, name) values (${GATE_BIZ}, 'Gate Test Co') on conflict (id) do nothing`.execute(t));
    process.env['PILOT_BUSINESS_ID'] = GATE_BIZ;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: GATE_BIZ, accessCode: GATE_CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼',
      provider: 'disabled', secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      autonomyReleased: () => false,   // the gate held closed: what a locale not yet read would do
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
  }, 60_000);

  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('the real flags: es and fr await a native reader (2026-09-29); zh and ar were read 2026-09-28 — and the gate is per language', async () => {
    // Updated deliberately (CLAUDE.md rule 1): the owner's instruction added
    // Spanish and French as awaiting review. A reviewer flips them, named, in
    // the same commit that updates this assertion. Since 2026-09-30 the gate
    // is per language (the owner): es/fr customers' replies wait; en/zh/ar go.
    const { disclosureAwaitingReview, autonomyReleased, autonomyReleasedFor, DISCLOSURE_NATIVE_REVIEW } = await import('../../src/core/conversation/disclosure.js');
    // Updated deliberately again (rule 1): the pt pack (2026-10-01) added Portuguese, awaiting review like es and fr.
    // ar went false 2026-10-10 (the sentence sent was not the one signed off) and was signed again 2026-10-11, against
    // the sentence sent, confirmed by a native speaker. Since then each flag IS that comparison (isSignedOff).
    expect(DISCLOSURE_NATIVE_REVIEW).toEqual({ en: true, zh: true, ar: true, es: false, fr: false, pt: false });
    expect(disclosureAwaitingReview()).toEqual(['es', 'fr', 'pt']);
    expect(autonomyReleased()).toBe(true);
    expect(['en', 'zh', 'ar', 'es', 'fr', 'pt'].map((l) => autonomyReleasedFor(l))).toEqual([true, true, true, false, false, false]);
  });

  it('"talks" and "sells" are REFUSED by the route, and nothing is written', async () => {
    const res0 = await app.inject({ method: 'POST', url: '/login', payload: `code=${GATE_CODE}`, headers: FORM });
    const cookie = String(res0.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    for (const level of ['talks', 'sells']) {
      const res = await app.inject({ method: 'POST', url: '/app/assistant/permissions/autonomy', payload: `level=${level}`, headers: { cookie, ...FORM } });
      expect(flashSaid(res, SECRET), level).toContain('still being checked');
    }
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(GATE_BIZ); if (!bid.ok) throw new Error('fixture');
    const auto = await withTenantTx(db, bid.value, (t) => sql<{ n: number }>`
      select count(*)::int as n from autonomy_policy where business_id = ${GATE_BIZ}::uuid and mode = 'auto'`
      .execute(t).then((r) => r.rows[0]!.n));
    expect(auto).toBe(0);
  });

  it('"waits" is always allowed — it sends nothing without her', async () => {
    const res0 = await app.inject({ method: 'POST', url: '/login', payload: `code=${GATE_CODE}`, headers: FORM });
    const cookie = String(res0.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    const res = await app.inject({ method: 'POST', url: '/app/assistant/permissions/autonomy', payload: 'level=waits', headers: { cookie, ...FORM } });
    expect(flashSaid(res, SECRET)).not.toContain('still being checked');
  });

  it('and the page names the languages whose replies wait — it reads the real flags (es, fr and pt, and any other language)', async () => {
    const res0 = await app.inject({ method: 'POST', url: '/login', payload: `code=${GATE_CODE}`, headers: FORM });
    const cookie = String(res0.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    // (The fix wave, V1-417) while something holds EVERY reply — here the name nobody confirmed — the page says
    // that one hold instead; the line per language is for a workspace where only the language decides. Confirmed:
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const gate = parseBusinessId(GATE_BIZ); if (!gate.ok) throw new Error('fixture');
    await withTenantTx(db, gate.value, (t) => sql`insert into onboarding_state (business_id, assistant_named_at) values (${GATE_BIZ}, now())
      on conflict (business_id) do update set assistant_named_at = now()`.execute(t));
    const page = await app.inject({ method: 'GET', url: '/app/assistant/permissions', headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('English, Chinese, and Arabic');
    expect(page.body).toContain('Spanish, French, and Portuguese, or in any other language, wait for you');
  });
});
