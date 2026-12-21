import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';

/**
 * Jury fix D13 (SELLER-35, IA-7, DESIGN-13, AGENT-27) — the one Prices page, over Postgres and the owner's routes:
 *
 *   - it lives in the Assistant area; the old address is a permanent move that keeps the product it opened;
 *   - a shop or a brand answers one switch, "Never discount" (chosen until it saves) or "Allow up to N%";
 *   - the switch is the business-wide row with no floor (0254), and the quote engine still clamps to N and reads no
 *     floor as nothing below zero;
 *   - only the products that differ from the rule are listed; one percentage changes one, and "Follow the rule
 *     above" brings it (or all of them) under the rule;
 *   - a wholesale kind keeps the three-number table and sees "ask how many first";
 *   - "prices go to me" is on the page and brings the owner back to it.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const SHOP = `dd13f000-0000-4000-8000-${RUN}0001`;
const MILL = `dd13f000-0000-4000-8000-${RUN}0002`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D13 · the Prices page (requires DATABASE_URL)', () => {
  let db: Db;
  const apps: import('fastify').FastifyInstance[] = [];
  const cookies: Record<string, string> = {};
  const ids: Record<string, string> = {};

  const tx = async <R>(biz: string, fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(biz); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const appOf = (biz: string) => apps[biz === SHOP ? 0 : 1]!;
  const get = (biz: string, url: string) => appOf(biz).inject({ method: 'GET', url, headers: { cookie: cookies[biz]! } });
  const post = (biz: string, url: string, fields: Record<string, string> = {}) =>
    appOf(biz).inject({ method: 'POST', url, headers: { cookie: cookies[biz]!, ...FORM }, payload: new URLSearchParams(fields).toString() });
  const policy = (biz: string, productId: string | null) => tx(biz, (x) => sql<{ floor: string | null; max: string; ask: string }>`
    select floor_price_usd::text as floor, max_discount_pct::text as max, human_required_above_pct::text as ask
      from pricing_policy where business_id = ${biz} and product_id is not distinct from ${productId}::uuid`.execute(x).then((r) => r.rows[0] ?? null));

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    for (const [biz, kind] of [[SHOP, 'brand'], [MILL, 'manufacturer']] as const) {
      await tx(biz, async (x) => {
        await sql`insert into businesses (id, name, owner_locale, kind) values (${biz}, ${`Prices ${kind}`}, 'en', ${kind})
                  on conflict (id) do nothing`.execute(x);
        for (const [key, name, price] of [['serum', 'Glow serum', '24.00'], ['balm', 'Lip balm', '8.00'], ['mask', 'Clay mask', '15.00']] as const) {
          const r = await sql<{ id: string }>`
            insert into products (business_id, sku, name, unit, price_usd_per_unit, currency, is_active)
            values (${biz}, ${`${key}-${RUN}`}, ${name}, 'item', ${price}, 'USD', false) returning id::text as id`.execute(x);
          ids[`${biz}:${key}`] = r.rows[0]!.id;
          await sql`insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values (${r.rows[0]!.id}::uuid, 1, ${price}, 'USD')`.execute(x);
        }
      });
      const app = Fastify({ logger: false });
      const code = `d13-${kind}-${RUN}`;
      registerWebApp(app, {
        db, businessId: biz, accessCode: code, sessionSecret: SECRET,
        employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0, provider: 'disabled',
      } as unknown as Parameters<typeof registerWebApp>[1]);
      await app.ready();
      apps.push(app);
      cookies[biz] = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
        .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    }
    // The store import's way (K2): one product of the shop has its own 10%.
    const { savePriceRules } = await import('../../src/api/web/priceRules.js');
    const own = await savePriceRules(db, SHOP, 'test', { productId: ids[`${SHOP}:serum`]!, floor: '21.60', maxDiscountPct: '10', askAbovePct: '10' });
    expect(own.ok).toBe(true);
  });

  afterAll(async () => {
    for (const a of apps) await a.close();
    await db?.destroy();
  });

  it('lives in the Assistant area; the old address moves there and keeps the product it opened', async () => {
    const moved = await get(SHOP, `/app/products/price-limits?product=${ids[`${SHOP}:serum`]}`);
    expect(moved.statusCode).toBe(302);
    expect(moved.headers['location']).toBe(`/app/assistant/prices?product=${ids[`${SHOP}:serum`]}`);
    const html = (await get(SHOP, '/app/assistant/prices')).body;
    expect(html).toContain('<h1 class="page">Prices</h1>');
    expect(html).toMatch(/href="\/app\/assistant\/prices" aria-current="page"/);
  });

  it('a shop sees one switch, nothing ticked until it chooses (rule 150), and no three-number table', async () => {
    const html = (await get(SHOP, '/app/assistant/prices')).body;
    expect(html).toContain('Not chosen yet.');
    // "Not chosen yet." beside a ticked choice was the page contradicting itself: neither is ticked, and one is required.
    expect(html).toMatch(/<input type="radio" name="mode" value="never" required \/> <span>Never discount<\/span>/);
    expect(html).toContain('Allow a discount, up to:');
    expect(html).not.toContain('name="floor"');
    expect(html).not.toContain('<table class="pr-table">');
    // Only the product that differs from the rule is listed, as a sentence.
    expect(html).toContain('Products with their own answer');
    expect(html).toContain('Up to 10% off, never below $21.60');
    expect(html).not.toContain('Lip balm');
    expect(html).toContain('action="/app/products/prices-to-me"');
  });

  it('"Never discount" is a floorless rule that makes the undecided products sellable', async () => {
    const res = await post(SHOP, '/app/assistant/prices/shop', { mode: 'never', pct: '' });
    expect(res.statusCode).toBe(302);
    expect(flashSaid(res, SECRET)).toBe('Saved. 2 products are now ready for your assistant to quote.');
    expect(await policy(SHOP, null)).toEqual({ floor: null, max: '0.00', ask: '0.00' });
    const on = await tx(SHOP, (x) => sql<{ n: number }>`select count(*)::int as n from products where business_id = ${SHOP} and is_active`.execute(x));
    expect(on.rows[0]!.n).toBe(3);   // the serum went on with its own answer, the other two with this one
    expect((await get(SHOP, '/app/assistant/prices')).body).toContain('Your assistant never takes anything off your listed prices.');
  });

  it('the quote engine reads it: no floor, and nothing comes off beyond the rule', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(SHOP); if (!b.ok) throw new Error('fixture');
    const p = await tx(SHOP, (x) => tenantRepos(x, b.value).catalog.pricingPolicy(ids[`${SHOP}:balm`]! as never));
    expect(p?.floorPrice.amount).toBe('0');
    expect(p?.maxDiscountPct).toBe(0);
  });

  it('"Allow up to" needs a number from 1 to 99, keeps what was typed, then says the rule', async () => {
    const bad = await post(SHOP, '/app/assistant/prices/shop', { mode: 'upTo', pct: 'lots' });
    expect(bad.statusCode).toBe(400);
    expect(bad.body).toContain('id="pr-pct-err"');
    expect(bad.body).toMatch(/name="pct" inputmode="decimal" value="lots" aria-invalid="true"/);
    const ok = await post(SHOP, '/app/assistant/prices/shop', { mode: 'upTo', pct: '10' });
    expect(flashSaid(ok, SECRET)).toBe('Saved.');
    expect(await policy(SHOP, null)).toEqual({ floor: null, max: '10.00', ask: '10.00' });
    const html = (await get(SHOP, '/app/assistant/prices')).body;
    expect(html).toContain('Your assistant may take up to 10% off a listed price, but no discount is set yet');
    // The serum's own 10% is the rule now: nothing differs, so nothing is listed.
    expect(html).not.toContain('Products with their own answer');
    expect(html).toContain('id="volume"');
  });

  it('one product differs by one percentage, and "Follow the rule above" brings it back', async () => {
    const res = await post(SHOP, '/app/assistant/prices/product', { productId: ids[`${SHOP}:mask`]!, pct: '0' });
    expect(flashSaid(res, SECRET)).toBe('Saved.');
    expect(await policy(SHOP, ids[`${SHOP}:mask`]!)).toEqual({ floor: '15.0000', max: '0.00', ask: '0.00' });
    let html = (await get(SHOP, `/app/assistant/prices?product=${ids[`${SHOP}:mask`]}`)).body;
    expect(html).toContain('Never discounted');
    expect(html).toContain('Current rule · Never discounted');
    expect(html).toContain('Maximum discount after saving · <output data-preview-rate>0%</output>');
    expect(html).toContain('name="allowIncrease" value="yes"');
    expect(html).not.toMatch(/name="allowIncrease"[^>]*checked/);
    const back = await post(SHOP, '/app/assistant/prices/shop', { mode: 'upTo', pct: '10', align: ids[`${SHOP}:mask`]! });
    expect(flashSaid(back, SECRET)).toBe('Saved. Those products follow the rule above now.');
    expect(await policy(SHOP, ids[`${SHOP}:mask`]!)).toEqual({ floor: '13.5000', max: '10.00', ask: '10.00' });
    html = (await get(SHOP, '/app/assistant/prices')).body;
    expect(html).not.toContain('Products with their own answer');
  });

  it('"prices go to me" is on the page and brings the owner back to it', async () => {
    const res = await post(SHOP, '/app/products/prices-to-me', { on: '1', from: 'prices' });
    expect(res.headers['location']).toBe('/app/assistant/prices#prices-to-me');
    await post(SHOP, '/app/products/prices-to-me', { on: '0', from: 'prices' });
  });

  it('a wholesale kind keeps the three-number table and sees "ask how many first"', async () => {
    const html = (await get(MILL, '/app/assistant/prices')).body;
    expect(html).toContain('name="floor"');
    expect(html).toContain('<table class="pr-table">');
    expect(html).not.toContain('name="mode"');
    expect(html).toContain('Your assistant gives a price without asking how many first.');
    expect(html).toContain('href="/app/assistant/selling/price"');
  });

  it('found on the way: the answer for everything is ONE row, and a second save changes it (0254)', async () => {
    await post(MILL, '/app/business/prices', { productId: '', floor: '5', maxDiscountPct: '8', askAbovePct: '5' });
    await post(MILL, '/app/business/prices', { productId: '', floor: '6', maxDiscountPct: '4', askAbovePct: '2' });
    const rows = await tx(MILL, (x) => sql<{ n: number }>`
      select count(*)::int as n from pricing_policy where business_id = ${MILL} and product_id is null`.execute(x));
    expect(rows.rows[0]!.n).toBe(1);
    expect(await policy(MILL, null)).toEqual({ floor: '6.0000', max: '4.00', ask: '2.00' });
  });

  it('opens a product outside the exceptions and preserves exact amounts and stricter permissions', async () => {
    const { savePriceRules } = await import('../../src/api/web/priceRules.js');
    const productId = ids[`${SHOP}:serum`]!;
    const path = '/app/assistant/prices/product';
    const before = await policy(SHOP, null);
    const editor = await get(SHOP, `/app/assistant/prices?product=${productId}`);
    expect(editor.body).toContain(`id="p-${productId}"`);
    expect(editor.body).toContain('name="minimum"');
    expect(editor.body).not.toContain('action="/app/assistant/prices/shop"');
    expect((await savePriceRules(db, SHOP, 'test', {productId, floor:'21', maxDiscountPct:'10', askAbovePct:'4'})).ok).toBe(true);
    const original = await policy(SHOP, productId);
    // Lowering the minimum must not silently grant a higher discount, even on a round trip.
    expect((await post(SHOP,path,{productId,minimum:'18'})).statusCode).toBe(302);
    expect(await policy(SHOP,productId)).toEqual({floor:'18.0000',max:'10.00',ask:'4.00'});
    expect((await post(SHOP,path,{productId,minimum:'21'})).statusCode).toBe(302);
    expect(await policy(SHOP,productId)).toEqual(original);
    expect((await post(SHOP,path,{productId,minimum:'18',allowIncrease:'yes'})).statusCode).toBe(302);
    expect(await policy(SHOP,productId)).toEqual({floor:'18.0000',max:'25.00',ask:'4.00'});
    expect((await savePriceRules(db, SHOP, 'test', {productId, floor:'21', maxDiscountPct:'10', askAbovePct:'4'})).ok).toBe(true);
    for (const minimum of ['0', '25', '1,000', '-1', 'bad', '0.00001']) {
      expect((await post(SHOP,path,{productId,minimum})).statusCode).toBe(400);
    }
    expect((await post(SHOP,path,{productId, minimum:'21.00'})).statusCode).toBe(302);
    expect(await policy(SHOP,productId)).toEqual(original);
    expect((await post(SHOP,path,{productId,minimum:'22,20'})).statusCode).toBe(302);
    expect(await policy(SHOP,productId)).toEqual({floor:'22.2000',max:'7.50',ask:'4.00'});
    expect(await policy(SHOP,null)).toEqual(before);
    expect((await post(MILL,path,{productId,minimum:'2'})).statusCode).toBe(400);
    expect(await policy(SHOP,productId)).toEqual({floor:'22.2000',max:'7.50',ask:'4.00'});
  });
});
