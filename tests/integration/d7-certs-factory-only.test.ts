import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * Jury fix D7a (SELLER-9) — factory certifications are a factory's, over Postgres:
 *
 *   - a brand's Go live list has no certifications step, and its readiness is not held by them;
 *   - its Promises and words page shows no factory certifications;
 *   - a factory's list keeps the step, and "None of these" on Promises and words answers it, back to that page.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd07f000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D7a · factory certifications only for factories (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const steps = async () => {
    const { loadGoLiveList } = await import('../../src/db/goLive.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return (await loadGoLiveList(db, b.value)).steps.map((s) => s.key);
  };
  const page = async () => (await app.inject({ method: 'GET', url: '/app/settings/assistant/promises', headers: { cookie } })).body;

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx((x) => sql`insert into businesses (id, name, owner_locale, kind) values (${BIZ}, 'Certs', 'en', 'brand') on conflict (id) do nothing`.execute(x));
    app = Fastify({ logger: false });
    const code = `d7-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('a brand: no certifications step, not held by them, and none shown on Promises and words', async () => {
    const { loadPilotReadiness } = await import('../../src/api/web/pilot.js');
    expect(await steps()).not.toContain('claims');
    const r = await loadPilotReadiness(db, BIZ);
    expect(r.certsAsked).toBe(false);
    expect(r.detected.claims).toBe(true);
    const html = await page();
    expect(html).not.toContain('id="certs"');
    expect(html).not.toContain('CE marking');
  });

  it('a factory: the step stands, and "None of these" answers it, back on Promises and words', async () => {
    await tx((x) => sql`update businesses set kind = 'manufacturer' where id = ${BIZ}`.execute(x));
    expect(await steps()).toContain('claims');
    const html = await page();
    expect(html).toContain('id="certs"');
    expect(html).toContain('<input type="hidden" name="which" value="claims_reviewed" /><input type="hidden" name="from" value="promises" />');
    const r = await app.inject({ method: 'POST', url: '/app/onboarding/attest', headers: { cookie, ...FORM }, payload: 'which=claims_reviewed&from=promises' });
    expect(r.statusCode).toBe(302);
    expect(r.headers['location']).toBe('/app/settings/assistant/promises#certs');
    const { loadPilotReadiness } = await import('../../src/api/web/pilot.js');
    expect((await loadPilotReadiness(db, BIZ)).detected.claims).toBe(true);
    expect(await page()).not.toContain('value="claims_reviewed"');
  });

  it('D7b · a beauty brand is given its customers\' usual questions; one taught leaves the list', async () => {
    await tx((x) => sql`update businesses set kind = 'brand', product_category = 'cosmetics' where id = ${BIZ}`.execute(x));
    const knowledge = async () => (await app.inject({ method: 'GET', url: '/app/assistant/knowledge', headers: { cookie } })).body;
    const before = await knowledge();
    expect(before).toContain('What customers of a beauty brand usually ask');
    expect(before).toContain('>Which shades do you have?</a>');
    expect(before).toContain('href="/app/settings/business/selling/product-claims"');
    const r = await app.inject({ method: 'POST', url: '/app/knowledge/teach', headers: { cookie, ...FORM },
      payload: new URLSearchParams({ productId: '', kind: 'faq', label: 'Which shades do you have?', content: 'Ivory, Sand and Honey.' }).toString() });
    expect(r.statusCode).toBe(302);
    const after = await knowledge();
    expect(after).not.toContain('>Which shades do you have?</a>');
    expect(after).toContain('>What are the ingredients?</a>');
  });
});
