import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  READ_DAYS, SALES_MAX_PAGES, SHOPIFY_SALES_QUERY, centsOf, readSalesPage, salesDays, salesSource, salesSpan,
} from '../../src/core/commerce/shopifySales.js';
import { SHOPIFY_API_VERSION } from '../../src/core/onboard/shopifyGraphql.js';
import { readShopifySales, waitBeforeNextPage } from '../../src/net/shopifySales.js';
import type { Clock } from '../../src/net/shopifyOrders.js';
import type { ShopifyAnswer, ShopifyRequest, ShopifyTransport } from '../../src/net/shopifyAdmin.js';

/**
 * Rule 166 (0276) — A STORE'S OWN SALES: the pure half and the requests, against a fake Shopify. No network. What is
 * asked is held to an allowlist: no customer, no line, no address, no id ever leaves Shopify for Nomi.
 */

const SHOP = 'https://halden-studio.myshopify.com';
const TOKEN = 'test-admin-token-0276';
const GRAPHQL = `${SHOP}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;
const ZONE = 'Europe/London';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const node = (at: string, amount: string, sourceName: string | null = 'web', extra: Record<string, unknown> = {}) => ({
  createdAt: at, cancelledAt: null, test: false, sourceName,
  currentTotalPriceSet: { shopMoney: { amount, currencyCode: 'USD' } }, ...extra,
});
const page = (nodes: unknown[], next: string | null, extensions: unknown = undefined) => ({
  data: { orders: { pageInfo: { hasNextPage: next !== null, endCursor: next }, nodes } }, ...(extensions ? { extensions } : {}),
});

function fakeShopify(pages: (() => ShopifyAnswer)[]) {
  const seen: ShopifyRequest[] = [];
  let i = 0;
  const transport: ShopifyTransport = async (req) => {
    seen.push(req);
    if (req.url !== GRAPHQL || req.headers['x-shopify-access-token'] !== TOKEN) return { status: 404, location: null, body: '' };
    const answer = pages[Math.min(i, pages.length - 1)]!;
    i++;
    return answer();
  };
  return { transport, seen };
}
const ok = (body: unknown): ShopifyAnswer => ({ status: 200, location: null, body: JSON.stringify(body) });
const clock = (): Clock & { slept: number[] } => {
  let t = 0; const slept: number[] = [];
  return { now: () => t, sleep: async (ms) => { slept.push(ms); t += ms; }, slept };
};
const input = { shop: SHOP, credential: { way: 'token' as const, token: TOKEN }, scopes: ['read_orders'], search: 'created_at:>=2026-10-31', fromDay: '2026-11-01', zone: ZONE };

describe('rule 166 · what is asked of the store', () => {
  it('the query asks for the moment, the place and the total, and nothing about a customer, a line or an order', () => {
    const names = new Set(SHOPIFY_SALES_QUERY.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []);
    for (const banned of ['email', 'customer', 'name', 'id', 'lineItems', 'shippingAddress', 'billingAddress', 'phone', 'note', 'mutation']) {
      expect(names.has(banned), banned).toBe(false);
    }
    for (const leaf of ['createdAt', 'cancelledAt', 'test', 'sourceName', 'currentTotalPriceSet', 'shopMoney', 'amount', 'currencyCode']) {
      expect(names.has(leaf), leaf).toBe(true);
    }
  });

  it('a read covers this month and last, from the day before the first of last month', () => {
    expect(salesSpan('2026-12-11')).toEqual({ fromDay: '2026-11-01', search: 'created_at:>=2026-10-31' });
    // The 31st after a month of 31 days would reach back 61 days: read_orders shows only 60, so the read stops at
    // READ_DAYS and the first days of last month keep what an earlier read stored.
    expect(READ_DAYS).toBeLessThan(60);
    expect(salesSpan('2026-01-31')).toEqual({ fromDay: '2025-12-04', search: 'created_at:>=2025-12-03' });
    expect(salesSpan('2026-03-01')).toEqual({ fromDay: '2026-02-01', search: 'created_at:>=2026-01-31' });
    expect(salesSpan('not a day')).toBeNull();
  });
});

describe('rule 166 · reading a page', () => {
  it('places: the online store, the point of sale, a draft, every other channel', () => {
    expect(salesSource('web')).toBe('web');
    expect(salesSource('pos')).toBe('pos');
    expect(salesSource('shopify_draft_order')).toBe('draft');
    for (const x of ['iphone', '580111', null, undefined, 42]) expect(salesSource(x)).toBe('other');
  });

  it('amounts become cents exactly, rounding half away from zero; anything else is unreadable', () => {
    expect(centsOf('64.00')).toBe(6400n);
    expect(centsOf('0.105')).toBe(11n);
    expect(centsOf('-3.5')).toBe(-350n);
    expect(centsOf('12')).toBe(1200n);
    for (const x of ['1e3', '', '12,50', 12.5, null]) expect(centsOf(x)).toBeNull();
  });

  it('cancelled and test orders count for nothing', () => {
    const r = readSalesPage(page([
      node('2026-12-10T10:00:00Z', '64.00'),
      node('2026-12-10T11:00:00Z', '99.00', 'web', { cancelledAt: '2026-12-10T12:00:00Z' }),
      node('2026-12-10T11:30:00Z', '99.00', 'pos', { test: true }),
    ], null));
    expect(r.ok && r.orders.length).toBe(1);
  });

  it('errors on a 200, a missing total, a bad currency or a next page with no cursor make the page unreadable', () => {
    expect(readSalesPage({ errors: [{ message: 'x' }], data: null }).ok).toBe(false);
    expect(readSalesPage(page([{ ...node('2026-12-10T10:00:00Z', '1.00'), currentTotalPriceSet: null }], null)).ok).toBe(false);
    expect(readSalesPage(page([node('2026-12-10T10:00:00Z', '1.00', 'web', { currentTotalPriceSet: { shopMoney: { amount: '1.00', currencyCode: 'usd' } } })], null)).ok).toBe(false);
    expect(readSalesPage({ data: { orders: { pageInfo: { hasNextPage: true, endCursor: null }, nodes: [] } } }).ok).toBe(false);
    expect(readSalesPage(null).ok).toBe(false);
  });

  it('days are the workspace\'s own, counted per place and currency, and nothing before the span is kept', () => {
    const r = readSalesPage(page([
      node('2026-12-10T23:30:00Z', '64.00'),               // London: the 10th
      node('2026-12-10T00:30:00Z', '36.50'),               // London: the 10th
      node('2026-12-09T12:00:00Z', '540.00', 'pos'),
      node('2026-10-31T12:00:00Z', '80.00'),               // the day before the span
    ], null));
    if (!r.ok) throw new Error('unreadable');
    expect(salesDays(r.orders, ZONE, '2026-11-01')).toEqual([
      { day: '2026-12-09', source: 'pos', currency: 'USD', orders: 1, total: '540.00' },
      { day: '2026-12-10', source: 'web', currency: 'USD', orders: 2, total: '100.50' },
    ]);
  });
});

describe('rule 166 · the read through the transport', () => {
  it('follows the pages, waits for the cost bucket between them, and returns the days', async () => {
    const throttle = { cost: { requestedQueryCost: 102, throttleStatus: { maximumAvailable: 2000, currentlyAvailable: 2, restoreRate: 100 } } };
    const f = fakeShopify([
      () => ok(page([node('2026-12-01T10:00:00Z', '64.00')], 'cursor-1', throttle)),
      () => ok(page([node('2026-12-02T10:00:00Z', '36.00', 'pos')], null)),
    ]);
    const c = clock();
    const r = await readShopifySales(input, { transport: f.transport, clock: c });
    expect(r.outcome).toBe('ok');
    expect(r.outcome === 'ok' && r.days.map((d) => d.source)).toEqual(['web', 'pos']);
    expect(c.slept).toEqual([1000]);
    expect(f.seen).toHaveLength(2);
    const second = JSON.parse(f.seen[1]!.body!) as { variables: Record<string, unknown> };
    expect(second.variables).toEqual({ q: 'created_at:>=2026-10-31', after: 'cursor-1' });
    for (const req of f.seen) expect(req.url).not.toContain(TOKEN);
  });

  it('a refused token, an unreadable page, a failure and too many pages keep nothing', async () => {
    expect((await readShopifySales(input, { transport: fakeShopify([() => ({ status: 401, location: null, body: '' })]).transport, clock: clock() })).outcome).toBe('refused');
    expect((await readShopifySales(input, { transport: fakeShopify([() => ok({ errors: [{ message: 'no' }] })]).transport, clock: clock() })).outcome).toBe('unreadable');
    expect((await readShopifySales(input, { transport: fakeShopify([() => ({ failed: 'timeout' } as unknown as ShopifyAnswer)]).transport, clock: clock() })).outcome).toBe('failed');
    const endless = fakeShopify([() => ok(page([], 'again'))]);
    expect((await readShopifySales(input, { transport: endless.transport, clock: clock() })).outcome).toBe('too_many');
    expect(endless.seen).toHaveLength(SALES_MAX_PAGES);
  });

  it('a grant without orders asks nothing', async () => {
    const f = fakeShopify([() => ok(page([], null))]);
    expect((await readShopifySales({ ...input, scopes: ['read_products'] }, { transport: f.transport, clock: clock() })).outcome).toBe('refused');
    expect(f.seen).toHaveLength(0);
  });

  it('a bucket that cannot refill in time stops the read', () => {
    expect(waitBeforeNextPage({ cost: { requestedQueryCost: 100, throttleStatus: { maximumAvailable: 1000, currentlyAvailable: 0, restoreRate: 0 } } })).toBeNull();
    expect(waitBeforeNextPage({ cost: { requestedQueryCost: 1000, throttleStatus: { maximumAvailable: 1000, currentlyAvailable: 0, restoreRate: 50 } } })).toBeNull();
    expect(waitBeforeNextPage(undefined)).toBe(0);
  });
});

describe('rule 166 · the migration', () => {
  const sql = readFileSync(`${ROOT}migrations/0276_shopify_sales.sql`, 'utf8');
  it('keeps counts and totals only, tenant-bound, with no delete, closed to accountants and outside the erasure', () => {
    const table = /create table if not exists shopify_sales_days \(([\s\S]*?)\n\);/.exec(sql)![1]!;
    const columns = table.split('\n').map((l) => l.trim().split(/\s+/)[0]).filter((w) => w && /^[a-z_]+$/.test(w) && w !== 'primary');
    expect(columns).toEqual(['business_id', 'day', 'source', 'currency', 'orders', 'total', 'read_at']);
    expect(sql).toContain('revoke delete, truncate on shopify_sales_days from nomi_app');
    expect(sql).toContain('create policy not_for_accountants on shopify_sales_days as restrictive');
    expect(sql).toMatch(/'unrelated'[\s\S]*'shopify_sales_days'/);
    expect(sql).toContain("values (276, 'shopify_sales')");
  });
});
