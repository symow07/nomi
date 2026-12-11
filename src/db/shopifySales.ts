import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import type { SalesDay } from '../core/commerce/shopifySales.js';

/**
 * Rule 166 (0276) — a connected store's own sales, by day and place, as the 30-minute read found them. Only how many
 * and for how much: no row names a customer or an order.
 */

/** What the read needs: the live connection's shop, sealed credential and scopes. Null: nothing to read. */
export async function salesReadiness(tx: Tx, businessId: BusinessId): Promise<{
  readonly connectionId: string; readonly shop: string; readonly ciphertext: string; readonly scopes: readonly string[];
} | null> {
  const r = (await sql<{ id: string; shop: string; credential_ciphertext: string; scopes: string[] }>`
    select s.id::text as id, s.shop, s.credential_ciphertext, s.scopes
      from shopify_connections s
     where s.business_id = ${businessId}::uuid and s.archived_at is null
       and exists (select 1 from shopify_sales_workspaces() w where w.business_id = s.business_id)`.execute(tx)).rows[0];
  return r ? { connectionId: r.id, shop: r.shop, ciphertext: r.credential_ciphertext, scopes: r.scopes } : null;
}

/**
 * Keeps one read: every day from `fromDay` on is what the read found — its rows written, and any row it no longer
 * found (an order cancelled since) set to 0. Days before `fromDay` are left as they were.
 */
export async function storeSalesDays(tx: Tx, businessId: BusinessId, fromDay: string, days: readonly SalesDay[], now: Date): Promise<void> {
  await sql`update shopify_sales_days set orders = 0, total = 0, read_at = ${now}
             where business_id = ${businessId}::uuid and day >= ${fromDay}::date and (orders <> 0 or total <> 0)`.execute(tx);
  for (const d of days) {
    await sql`insert into shopify_sales_days (business_id, day, source, currency, orders, total, read_at)
      values (${businessId}::uuid, ${d.day}::date, ${d.source}, ${d.currency}, ${d.orders}, ${d.total}::numeric, ${now})
      on conflict (business_id, day, source, currency) do update set orders = excluded.orders, total = excluded.total, read_at = excluded.read_at`.execute(tx);
  }
}

/** How the last read ended: a code, never Shopify's words. */
export async function noteSalesRead(tx: Tx, connectionId: string, outcome: 'ok' | 'refused' | 'unreadable' | 'too_many' | 'failed', now: Date): Promise<void> {
  await sql`update shopify_connections set sales_read_at = ${now}, sales_read_outcome = ${outcome}
             where id = ${connectionId}::uuid and archived_at is null`.execute(tx);
}
