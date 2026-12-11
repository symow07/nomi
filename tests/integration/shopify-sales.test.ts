import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomBytes, randomUUID } from 'node:crypto';
import type { ShopifyAnswer, ShopifyRequest } from '../../src/net/shopifyAdmin.js';
import { SHOPIFY_API_VERSION } from '../../src/core/onboard/shopifyGraphql.js';
import { deriveKey } from '../../src/security/credentials.js';
import type { Tx } from '../../src/db/client.js';

/**
 * Rule 166 (0276) — A STORE'S OWN SALES OVER POSTGRES, with a fake Shopify. The read keeps per day and place only how
 * many and how much; a later read sets a day it no longer finds to 0; a failed read keeps nothing and notes its code;
 * Today's figures read what was kept, this month and the same days of last month. The requests' own rules are
 * tests/parity/shopify-sales.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd76a000-0000-4000-8000-${RUN}0001`;
const SHOP = `https://halden-${RUN}.myshopify.com`;
const GRAPHQL = `${SHOP}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;
const TOKEN = `shpat-test-${RUN}-0276`;
const KEY = deriveKey(randomBytes(32).toString('hex'));
const NOW = new Date('2026-12-11T12:00:00.000Z');

const node = (at: string, amount: string, sourceName = 'web') => ({
  createdAt: at, cancelledAt: null, test: false, sourceName, currentTotalPriceSet: { shopMoney: { amount, currencyCode: 'USD' } },
});

d('rule 166 · a store\'s own sales over Postgres (requires DATABASE_URL)', { timeout: 60_000 }, () => {
  let db: import('../../src/db/client.js').Db;
  let nodes: unknown[] = [];
  let status = 200;
  const seen: ShopifyRequest[] = [];
  const transport = async (req: ShopifyRequest): Promise<ShopifyAnswer> => {
    seen.push(req);
    if (req.url !== GRAPHQL || req.headers['x-shopify-access-token'] !== TOKEN) return { status: 404, location: null, body: '' };
    return { status, location: null, body: JSON.stringify({ data: { orders: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } } }) };
  };
  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const read = async () => {
    const { readShopifySalesFor } = await import('../../src/pipeline/shopifySalesRead.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return readShopifySalesFor({ db, transport, credentialKey: KEY, now: () => NOW, clock: { now: () => 0, sleep: async () => {} } }, b.value);
  };
  const rows = () => tx(async (x) => (await sql<{ day: string; source: string; orders: number; total: string }>`
    select day::text as day, source, orders, total::text as total from shopify_sales_days where business_id = ${BIZ}::uuid order by day, source`.execute(x)).rows);
  const outcome = () => tx(async (x) => (await sql<{ o: string | null }>`select sales_read_outcome as o from shopify_connections where business_id = ${BIZ}::uuid and archived_at is null`.execute(x)).rows[0]?.o);

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { sealShopifyCredential } = await import('../../src/db/shopifyConnections.js');
    db = createDb(DATABASE_URL!);
    await tx((x) => sql`insert into businesses (id, name, owner_locale, timezone, currency) values (${BIZ}, 'Store Sales Shop', 'en', 'UTC', 'USD')`.execute(x));
    await tx((x) => sql`insert into shopify_connections (business_id, shop, way, credential_ciphertext, scopes, connected_by)
      values (${BIZ}, ${SHOP}, 'token', ${sealShopifyCredential({ way: 'token', token: TOKEN }, KEY)}, ${['read_orders']}::text[], 'owner')`.execute(x));
  });
  afterAll(async () => { await db?.destroy(); });

  it('a read keeps how many and how much per day and place, from the first of last month', async () => {
    nodes = [
      node('2026-12-11T09:00:00Z', '64.00'), node('2026-12-11T10:00:00Z', '36.50'),
      node('2026-12-06T15:00:00Z', '540.00', 'pos'), node('2026-12-02T15:00:00Z', '210.00', 'shopify_draft_order'),
      node('2026-11-03T15:00:00Z', '120.00'), node('2026-10-31T15:00:00Z', '999.00'),
    ];
    expect(await read()).toBe('ok');
    expect(await rows()).toEqual([
      { day: '2026-11-03', source: 'web', orders: 1, total: '120.00' },
      { day: '2026-12-02', source: 'draft', orders: 1, total: '210.00' },
      { day: '2026-12-06', source: 'pos', orders: 1, total: '540.00' },
      { day: '2026-12-11', source: 'web', orders: 2, total: '100.50' },
    ]);
    expect(await outcome()).toBe('ok');
    const q = JSON.parse(seen.at(-1)!.body!) as { variables: { q: string } };
    expect(q.variables.q).toBe('created_at:>=2026-10-31');
  });

  it('Today reads it: this month in all and by place, and the same days of last month', async () => {
    const { loadStoreSales } = await import('../../src/db/splitToday.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    const s = await tx((x) => loadStoreSales(x, b.value, 'UTC', NOW));
    expect(s?.count).toBe(4);
    expect(Number(s?.value?.amount)).toBe(850.5);
    expect(Number(s?.before?.amount)).toBe(120);
    expect(s?.bySource.map((p) => [p.source, p.count, Number(p.value?.amount)])).toEqual([['pos', 1, 540], ['draft', 1, 210], ['web', 2, 100.5]]);
    expect(s?.dailyCount[10]).toBe(2);
  });

  it('a month with no store sales yet still counts the store, at nothing, against the same days of last month', async () => {
    const { loadStoreSales } = await import('../../src/db/splitToday.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    const s = await tx((x) => loadStoreSales(x, b.value, 'UTC', new Date('2027-01-11T12:00:00.000Z')));
    expect(s?.count).toBe(0);
    expect(s?.value).toBeNull();
    expect(Number(s?.before?.amount)).toBe(850.5);
  });

  it('an order gone since (cancelled) leaves its day at 0, never deleted', async () => {
    nodes = [node('2026-12-11T09:00:00Z', '64.00'), node('2026-12-06T15:00:00Z', '540.00', 'pos')];
    expect(await read()).toBe('ok');
    const r = await rows();
    expect(r.find((x) => x.source === 'draft')).toEqual({ day: '2026-12-02', source: 'draft', orders: 0, total: '0.00' });
    expect(r.find((x) => x.day === '2026-12-11')).toEqual({ day: '2026-12-11', source: 'web', orders: 1, total: '64.00' });
  });

  it('a refused read keeps what was there and notes only a code', async () => {
    const before = await rows();
    status = 401;
    expect(await read()).toBe('refused');
    status = 200;
    expect(await rows()).toEqual(before);
    expect(await outcome()).toBe('refused');
  });

  it('a workspace with no store is not read and asks nothing', async () => {
    await tx((x) => sql`update shopify_connections set archived_at = now(), archived_by = 'owner', credential_ciphertext = null where business_id = ${BIZ}::uuid`.execute(x));
    const asked = seen.length;
    expect(await read()).toBe('skipped');
    expect(seen.length).toBe(asked);
  });
});
