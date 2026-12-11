import { dayIn } from './shopifyOrders.js';

/**
 * Rule 166 (0276) — A STORE'S OWN SALES ON TODAY: the pure half. The requests are src/net/shopifySales.ts; the job that
 * keeps them is src/pipeline/shopifySalesRead.ts; the rows are src/db/shopifySales.ts.
 *
 * The owner, 2026-12-11: "in sales, there should be Shopify and stuff like that. Probably website or some retail".
 * Nomi reads the connected store's orders since the first of last month and keeps, per day of the workspace and per
 * place they were sold, ONLY how many and for how much. Never a customer, a name, an e-mail, an address, a line or an
 * order's id: the query does not ask for them.
 *
 *   · What is asked (`SHOPIFY_SALES_QUERY`): each order's moment, whether it is cancelled or a test, where it was sold
 *     (`sourceName`) and its current total in the shop's currency. 100 a page, at most `SALES_MAX_PAGES` pages.
 *   · Where it was sold (`salesSource`): `web` the online store, `pos` Shopify's point of sale (a shop or a market
 *     stall), `shopify_draft_order` an order the shop wrote itself; every other sales channel (an app, a marketplace,
 *     a social shop) is `other`.
 *   · A cancelled order and a test order count for nothing.
 */

export type SalesSource = 'web' | 'pos' | 'draft' | 'other';

/** Orders read a page; pages read a store at most (5,000 orders since the first of last month). */
export const SALES_PAGE_SIZE = 100;
export const SALES_MAX_PAGES = 50;

/** The ONLY query the sales read sends. `$q` is `created_at:>=<a date>` (`salesSpan`), built here, never typed by anyone. */
export const SHOPIFY_SALES_QUERY = `query NomiSales($q: String!, $after: String) {
  orders(first: ${SALES_PAGE_SIZE}, after: $after, query: $q, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes { createdAt cancelledAt test sourceName currentTotalPriceSet { shopMoney { amount currencyCode } } }
  }
}`;

/**
 * What one read covers, from today in the workspace's zone (`YYYY-MM-DD`): every day from the first of last month
 * (`fromDay`), so this month and the month it is compared with, but never further back than `READ_DAYS`: Shopify's
 * `read_orders` shows only the last 60 days, and a day it hides would be read as a day with no sales. A day older than
 * that was read while it was still in reach and is kept as it was. Shopify reads a bare date in the shop's own zone,
 * so the search starts a day earlier and the days before `fromDay` are dropped.
 */
export const READ_DAYS = 58;

export function salesSpan(today: string): { readonly fromDay: string; readonly search: string } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!m) return null;
  const y = Number(m[1]); const mo = Number(m[2]);
  const first = new Date(Date.UTC(mo === 1 ? y - 1 : y, mo === 1 ? 11 : mo - 2, 1));
  const reach = new Date(Date.UTC(y, mo - 1, Number(m[3])) - READ_DAYS * 86_400_000);
  const from = first.getTime() > reach.getTime() ? first : reach;
  const before = new Date(from.getTime() - 86_400_000);
  const iso = (d: Date): string => d.toISOString().slice(0, 10);
  return { fromDay: iso(from), search: `created_at:>=${iso(before)}` };
}

/** Where an order was sold, from Shopify's `sourceName`. */
export function salesSource(sourceName: unknown): SalesSource {
  if (sourceName === 'web') return 'web';
  if (sourceName === 'pos') return 'pos';
  if (sourceName === 'shopify_draft_order') return 'draft';
  return 'other';
}

/** One kept row: a day of the workspace, a place, a currency, how many and for how much (a decimal string, 2 places). */
export type SalesDay = { readonly day: string; readonly source: SalesSource; readonly currency: string; readonly orders: number; readonly total: string };

export type SalesPage =
  | { readonly ok: true; readonly orders: readonly { readonly at: Date; readonly source: SalesSource; readonly currency: string; readonly cents: bigint }[];
      readonly next: string | null }
  | { readonly ok: false };

const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : null);
const AMOUNT = /^-?\d{1,13}(\.\d{1,4})?$/;
const CURRENCY = /^[A-Z]{3}$/;
const CURSOR = /^[A-Za-z0-9+/=_-]{1,512}$/;

/** An amount as cents, rounded half away from zero; null when it is not a plain decimal. */
export function centsOf(amount: unknown): bigint | null {
  if (typeof amount !== 'string' || !AMOUNT.test(amount)) return null;
  const neg = amount.startsWith('-');
  const [whole, frac = ''] = (neg ? amount.slice(1) : amount).split('.');
  const four = (frac + '0000').slice(0, 4);
  let cents = BigInt(whole!) * 100n + BigInt(four.slice(0, 2));
  if (Number(four[2]) >= 5) cents += 1n;
  return neg ? -cents : cents;
}

/**
 * One page of Shopify's answer, judged. `errors` on an HTTP 200 are never a success; a node that cannot be read whole
 * makes the page unreadable (a total missing would make the day's figure wrong). Cancelled and test orders are left out.
 */
export function readSalesPage(json: unknown): SalesPage {
  const root = obj(json);
  if (!root || (Array.isArray(root['errors']) && root['errors'].length > 0)) return { ok: false };
  const orders = obj(obj(root['data'])?.['orders']);
  const info = obj(orders?.['pageInfo']);
  const nodes = orders?.['nodes'];
  if (!orders || !info || !Array.isArray(nodes) || typeof info['hasNextPage'] !== 'boolean') return { ok: false };
  const out: { at: Date; source: SalesSource; currency: string; cents: bigint }[] = [];
  for (const n of nodes) {
    const o = obj(n);
    if (!o) return { ok: false };
    const at = typeof o['createdAt'] === 'string' ? new Date(o['createdAt']) : null;
    const money = obj(obj(o['currentTotalPriceSet'])?.['shopMoney']);
    const cents = centsOf(money?.['amount']);
    const currency = money?.['currencyCode'];
    if (!at || Number.isNaN(at.getTime()) || cents === null || typeof currency !== 'string' || !CURRENCY.test(currency)) return { ok: false };
    if (o['test'] === true || (o['cancelledAt'] !== null && o['cancelledAt'] !== undefined)) continue;
    out.push({ at, source: salesSource(o['sourceName']), currency, cents });
  }
  const cursor = info['endCursor'];
  const next = info['hasNextPage'] ? (typeof cursor === 'string' && CURSOR.test(cursor) ? cursor : null) : null;
  if (info['hasNextPage'] && next === null) return { ok: false };
  return { ok: true, orders: out, next };
}

/** The orders, counted per day of the workspace, place and currency; days before `fromDay` left out. */
export function salesDays(orders: readonly { readonly at: Date; readonly source: SalesSource; readonly currency: string; readonly cents: bigint }[], zone: string, fromDay: string): SalesDay[] {
  const acc = new Map<string, { day: string; source: SalesSource; currency: string; orders: number; cents: bigint }>();
  for (const o of orders) {
    const day = dayIn(o.at, zone);
    if (day < fromDay) continue;
    const key = `${day}|${o.source}|${o.currency}`;
    const a = acc.get(key) ?? { day, source: o.source, currency: o.currency, orders: 0, cents: 0n };
    a.orders += 1;
    a.cents += o.cents;
    acc.set(key, a);
  }
  return [...acc.values()].sort((x, y) => (x.day + x.source).localeCompare(y.day + y.source)).map((a) => {
    const neg = a.cents < 0n;
    const abs = neg ? -a.cents : a.cents;
    return { day: a.day, source: a.source, currency: a.currency, orders: a.orders, total: `${neg ? '-' : ''}${abs / 100n}.${String(abs % 100n).padStart(2, '0')}` };
  });
}
