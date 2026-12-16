import { sql } from 'kysely';
import { withTenantTx, type Db } from '../db/client.js';
import { withoutShowcases } from '../db/showcase.js';
import type { BusinessId } from '../core/types/ids.js';
import { dayIn } from '../core/commerce/shopifyOrders.js';
import { salesSpan } from '../core/commerce/shopifySales.js';
import { openShopifyCredential } from '../db/shopifyConnections.js';
import { noteSalesRead, salesReadiness, storeSalesDays } from '../db/shopifySales.js';
import { zoneOf } from '../db/zone.js';
import type { ShopifyTransport } from '../net/shopifyAdmin.js';
import { readShopifySales, type SalesOutcome } from '../net/shopifySales.js';
import { realClock, type Clock } from '../net/shopifyOrders.js';
import { freshShopifyCiphertext } from './shopifyToken.js';
import type { ShopifyApp } from '../channels/shopify/install.js';

/**
 * Rule 166 (0276) — A STORE'S OWN SALES, read every 30 minutes for each workspace `shopify_sales_workspaces()` names.
 *
 * No transaction is held while Shopify is asked: the connection is read, the request made, then the result kept in a
 * second transaction. All or nothing: any outcome but `ok` keeps none of what was read, and only the outcome's code is
 * noted on the connection. A read that runs twice at once writes the same rows twice; nothing is counted twice.
 */

export type ShopifySalesDeps = {
  readonly db: Db;
  readonly transport: ShopifyTransport;
  readonly credentialKey: Buffer | null;
  readonly clock?: Clock;
  readonly now?: () => Date;
  /** Rule 194 — this installation's Shopify app, which renews a one-button store's token. */
  readonly shopifyApp?: ShopifyApp | null;
};

export type ShopifySalesReadOutcome = 'off' | 'skipped' | SalesOutcome;

export async function readShopifySalesFor(deps: ShopifySalesDeps, businessId: BusinessId): Promise<ShopifySalesReadOutcome> {
  if (!deps.credentialKey) return 'off';
  const now = (deps.now ?? (() => new Date()))();
  const ready = await withTenantTx(deps.db, businessId, async (tx) => {
    const r = await salesReadiness(tx, businessId);
    return r ? { ...r, zone: await zoneOf(tx, businessId) } : null;
  });
  if (!ready) return 'skipped';
  const span = salesSpan(dayIn(now, ready.zone));
  const sealed = await freshShopifyCiphertext({ db: deps.db, credentialKey: deps.credentialKey, app: deps.shopifyApp ?? null,
    transport: deps.transport }, businessId, { id: ready.connectionId, shop: ready.shop, ciphertext: ready.ciphertext });
  const credential = sealed === null ? null : openShopifyCredential(sealed, deps.credentialKey);
  const read = span && credential
    ? await readShopifySales({ shop: ready.shop, credential, scopes: ready.scopes, search: span.search, fromDay: span.fromDay, zone: ready.zone },
      { transport: deps.transport, clock: deps.clock ?? realClock })
    : { outcome: 'failed' as const };
  const done = (deps.now ?? (() => new Date()))();
  await withTenantTx(deps.db, businessId, async (tx) => {
    if (read.outcome === 'ok' && span) await storeSalesDays(tx, businessId, span.fromDay, read.days, done);
    await noteSalesRead(tx, ready.connectionId, read.outcome, done);
  });
  return read.outcome;
}

/** The 30-minute job: every workspace the definer names. One store's failure never stops the next. */
export async function readAllShopifySales(deps: ShopifySalesDeps, parse: (raw: string) => BusinessId | null): Promise<Record<string, number>> {
  const tally: Record<string, number> = {};
  if (!deps.credentialKey) return tally;
  // Rule 204 — a showcase's store is never asked.
  const due = await withoutShowcases(deps.db, (await sql<{ business_id: string }>`select business_id::text as business_id from shopify_sales_workspaces()`.execute(deps.db)).rows);
  for (const d of due) {
    const b = parse(d.business_id);
    if (!b) continue;
    let out: ShopifySalesReadOutcome;
    try { out = await readShopifySalesFor(deps, b); } catch { out = 'failed'; }
    tally[out] = (tally[out] ?? 0) + 1;
  }
  return tally;
}
