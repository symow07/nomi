import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';
import { guardClaims } from '../../src/core/safety/claims.js';

/**
 * Jury fix D7c (SELLER-M7, 0252) — what is true of each product, over Postgres and the owner's route:
 *
 *   - the product page asks a beauty brand about its list (vegan, cruelty-free, halal…), never a factory's
 *     certifications, and says what is already on for every product;
 *   - a tick is kept on that product alone: the guard allows "vegan" of the lipstick and refuses it of the brush,
 *     and refuses it when no product is identified;
 *   - a claim this product is not asked about is not written, whatever is posted; an untick turns it off (kept);
 *   - a practice copy carries the claim with its product.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd7c0000-0000-4000-8000-${RUN}0001`;
const LIP = `dd7c0000-0000-4000-8000-${RUN}00b1`;
const BRUSH = `dd7c0000-0000-4000-8000-${RUN}00b2`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D7c · claims per product (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const policy = (productId: string | null) => tx(async (x) => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return tenantRepos(x, b.value).catalog.claimsPolicy(productId);
  });
  const post = (url: string, body: string) =>
    app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload: body });
  const ownClaims = (id: string) => tx((x) => sql<{ k: string }>`select kind || ':' || claim_key as k from product_claims
    where product_id = ${id}::uuid and allowed order by 1`.execute(x).then((r) => r.rows.map((row) => row.k)));

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale, kind, product_category, signed_up_at)
        values (${BIZ}, 'Claims Shop', 'en', 'brand', 'cosmetics', now()) on conflict (id) do nothing`.execute(x);
      await sql`insert into products (id, business_id, sku, name, unit, is_active)
        values (${LIP}, ${BIZ}, ${`LIP-${RUN}`}, 'Rose lipstick', 'pcs', true), (${BRUSH}, ${BIZ}, ${`BR-${RUN}`}, 'Blush brush', 'pcs', true)`.execute(x);
      // Halal is on for every product (How you sell → What you sell).
      await sql`insert into claims_policy (business_id, kind, claim_key, allowed) values (${BIZ}, 'product_attribute', 'halal', true)`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `d7c-${RUN}`;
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

  it('the product page asks a beauty brand about its own list, and says what is on for every product', async () => {
    const html = (await app.inject({ method: 'GET', url: `/app/products/${LIP}`, headers: { cookie } })).body;
    expect(html).toContain('id="claims"');
    expect(html).toContain(`action="/app/products/${LIP}/claims"`);
    expect(html).toContain('name="claim:product_attribute:vegan"');
    expect(html).toContain('name="claim:product_attribute:cruelty_free"');
    // Halal is on for every product: said, not a box.
    expect(html).not.toContain('name="claim:product_attribute:halal"');
    expect(html).toContain('On for every product:');
    // A beauty brand is never asked about a factory's certifications (D7a).
    expect(html).not.toContain('name="claim:certification:CE"');
  });

  it('a tick is kept on that product alone, and the guard reads it for that product only', async () => {
    const r = await post(`/app/products/${LIP}/claims`, 'claim%3Aproduct_attribute%3Avegan=on&claim%3Acertification%3ACE=on&claim%3Aproduct_attribute%3Ahalal=on');
    expect(r.statusCode).toBe(302);
    expect(String(r.headers['location'])).toContain('#claims');
    expect(flashSaid(r, SECRET)).toContain('said of this product only');
    // CE is not asked of a beauty brand, and halal is on for everything: neither is written here.
    expect(await ownClaims(LIP)).toEqual(['product_attribute:vegan']);
    expect(await ownClaims(BRUSH)).toEqual([]);

    const said = 'Yes, this one is vegan.';
    expect(guardClaims({ reply: said, policy: await policy(LIP) }).ok).toBe(true);
    expect(guardClaims({ reply: said, policy: await policy(BRUSH) }).ok).toBe(false);
    expect(guardClaims({ reply: said, policy: await policy(null) }).ok).toBe(false);
    // What is on for every product stays on for each.
    expect(guardClaims({ reply: 'It is halal.', policy: await policy(BRUSH) }).ok).toBe(true);

    const html = (await app.inject({ method: 'GET', url: `/app/products/${LIP}`, headers: { cookie } })).body;
    expect(html).toContain('name="claim:product_attribute:vegan" checked');
  });

  it('a practice copy carries the claim with its product', async () => {
    const copy = await tx((x) => sql<{ id: string }>`select practice_refresh(${BIZ}::uuid)::text as id`.execute(x).then((r) => r.rows[0]!.id));
    // Read as the copy reads it: in its own workspace.
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const c = parseBusinessId(copy); if (!c.ok) throw new Error('copy');
    const carried = await withTenantTx(db, c.value, (x) => sql<{ k: string }>`select k.kind || ':' || k.claim_key as k from product_claims k
      join products p on p.id = k.product_id where k.allowed and p.business_id = ${copy}::uuid and p.source_id = ${LIP}::uuid`.execute(x)
      .then((r) => r.rows.map((row) => row.k)));
    expect(carried).toEqual(['product_attribute:vegan']);
  });

  it('an untick takes it off; a product that is not here saves nothing', async () => {
    const r = await post(`/app/products/${LIP}/claims`, '');
    expect(r.statusCode).toBe(302);
    expect(await ownClaims(LIP)).toEqual([]);
    // Turned off, never deleted: the app role deletes nothing (G20).
    expect(await tx((x) => sql<{ n: number }>`select count(*)::int as n from product_claims where product_id = ${LIP}::uuid`
      .execute(x).then((q) => q.rows[0]!.n))).toBe(1);
    expect(guardClaims({ reply: 'Yes, this one is vegan.', policy: await policy(LIP) }).ok).toBe(false);

    const gone = await post(`/app/products/${randomUUID()}/claims`, 'claim%3Aproduct_attribute%3Avegan=on');
    expect(gone.statusCode).toBe(302);
    expect(flashSaid(gone, SECRET)).toContain('could not be found');
  });
});
