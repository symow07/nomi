import type { ShopifyTransport } from './shopifyAdmin.js';
import type { ShopifyCredential } from '../core/onboard/shopifyGraphql.js';
import { orderScopes } from '../core/commerce/shopifyOrders.js';
import {
  SALES_MAX_PAGES, SHOPIFY_SALES_QUERY, readSalesPage, salesDays, type SalesDay, type SalesSource,
} from '../core/commerce/shopifySales.js';
import { graphql, tokenFor, type Clock } from './shopifyOrders.js';

/**
 * Rule 166 (0276) — A STORE'S OWN SALES: the requests. One token, then the orders the span covers (`salesSpan`), a page at a time, in
 * the order they were created, through the same transport as the order lookup (HTTPS, `.myshopify.com`, no redirect).
 *
 *   · A query, never a mutation; the query asks for no customer, line, address or id (src/core/commerce/shopifySales.ts).
 *   · Between pages it waits for Shopify's cost bucket as the last answer described it, at most `PAGE_WAIT_MS` a page.
 *   · The credential travels only in the request. Shopify's own words never come back: the outcome is a code.
 *   · The whole read has `SALES_DEADLINE_MS`; past it, it failed and nothing is kept.
 */

export const SALES_DEADLINE_MS = 120_000;
export const PAGE_WAIT_MS = 5_000;
const ASSUMED_PAGE_COST = 120;

export type SalesOutcome = 'ok' | 'refused' | 'unreadable' | 'too_many' | 'failed';
export type SalesRead = { readonly outcome: 'ok'; readonly days: readonly SalesDay[] } | { readonly outcome: Exclude<SalesOutcome, 'ok'> };

const json = (body: string): unknown => { try { return JSON.parse(body); } catch { return null; } };

/** How long to wait before the next page, from what the last answer said of the bucket; null when it cannot refill in time. */
export function waitBeforeNextPage(extensions: unknown): number | null {
  const o = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' ? v as Record<string, unknown> : null);
  const cost = o(o(extensions)?.['cost']);
  const t = o(cost?.['throttleStatus']);
  const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
  const available = n(t?.['currentlyAvailable']);
  const restore = n(t?.['restoreRate']);
  const need = n(cost?.['requestedQueryCost']) ?? ASSUMED_PAGE_COST;
  if (available === null || restore === null) return 0;
  if (available >= need) return 0;
  if (restore <= 0) return null;
  const wait = Math.ceil(((need - available) / restore) * 1000);
  return wait > PAGE_WAIT_MS ? null : wait;
}

export async function readShopifySales(input: {
  readonly shop: string; readonly credential: ShopifyCredential; readonly scopes: readonly string[];
  readonly search: string; readonly fromDay: string; readonly zone: string;
}, deps: { readonly transport: ShopifyTransport; readonly clock: Clock }): Promise<SalesRead> {
  const started = deps.clock.now();
  const run = async (): Promise<SalesRead> => {
    const t = await tokenFor(input.shop, input.credential, deps.transport);
    if (!t.ok) return { outcome: t.refusal === 'credential_refused' ? 'refused' : 'failed' };
    if (!orderScopes(t.scopes ?? input.scopes).readsOrders) return { outcome: 'refused' };
    const q = input.search;
    const orders: { at: Date; source: SalesSource; currency: string; cents: bigint }[] = [];
    let after: string | null = null;
    for (let page = 0; page < SALES_MAX_PAGES; page++) {
      if (deps.clock.now() - started > SALES_DEADLINE_MS) return { outcome: 'failed' };
      const a = await deps.transport(graphql(input.shop, t.token, SHOPIFY_SALES_QUERY, { q, after }));
      if ('failed' in a) return { outcome: 'failed' };
      if (a.status === 401 || a.status === 403) return { outcome: 'refused' };
      if (a.status !== 200) return { outcome: 'failed' };
      const body = json(a.body);
      const read = readSalesPage(body);
      if (!read.ok) return { outcome: 'unreadable' };
      orders.push(...read.orders);
      if (read.next === null) return { outcome: 'ok', days: salesDays(orders, input.zone, input.fromDay) };
      after = read.next;
      const wait = waitBeforeNextPage((body as Record<string, unknown>)['extensions']);
      if (wait === null) return { outcome: 'failed' };
      if (wait > 0) await deps.clock.sleep(wait);
    }
    return { outcome: 'too_many' };
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(),
      new Promise<SalesRead>((resolve) => { timer = setTimeout(() => resolve({ outcome: 'failed' }), SALES_DEADLINE_MS + 5_000); }),
    ]);
  } catch {
    return { outcome: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}
