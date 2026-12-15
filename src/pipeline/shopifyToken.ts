import { withTenantTx, type Db } from '../db/client.js';
import type { BusinessId } from '../core/types/ids.js';
import { lockShopifyCiphertext, openShopifyGrant, replaceShopifyCiphertext, sealShopifyGrant } from '../db/shopifyConnections.js';
import { grantFresh, refreshShopifyGrant, type ShopifyApp } from '../channels/shopify/install.js';
import type { ShopifyTransport } from '../net/shopifyAdmin.js';

/**
 * Rule 193 — A ONE-BUTTON STORE'S TOKEN, FRESH BEFORE IT IS USED.
 *
 * A pasted way's sealed value is returned as it is. A one-button grant still good for five minutes is returned as it
 * is. Otherwise the row is locked, read again (another worker may have refreshed it meanwhile), refreshed with
 * Shopify, and the new grant sealed over the old one in the same transaction: Shopify's refresh token works once, so
 * two refreshes must never run side by side. Null when it cannot be had (no app here any more, the refresh token
 * expired or refused, Shopify not answering); the caller then reads it as Shopify not answering, and the owner
 * reconnects with the same button.
 */
export type ShopifyTokenDeps = {
  readonly db: Db;
  readonly credentialKey: Buffer;
  readonly app: ShopifyApp | null;
  readonly transport: ShopifyTransport;
  readonly now?: () => number;
};

export async function freshShopifyCiphertext(deps: ShopifyTokenDeps, businessId: BusinessId, connection: {
  readonly id: string; readonly shop: string; readonly ciphertext: string;
}): Promise<string | null> {
  const now = deps.now ?? Date.now;
  const grant = openShopifyGrant(connection.ciphertext, deps.credentialKey);
  if (!grant) return connection.ciphertext;
  if (grantFresh(grant, now())) return connection.ciphertext;
  const app = deps.app;
  if (!app) return null;
  return withTenantTx(deps.db, businessId, async (tx) => {
    const held = await lockShopifyCiphertext(tx, connection.id);
    if (held === null) return null;
    const current = openShopifyGrant(held, deps.credentialKey);
    if (!current) return held;
    if (grantFresh(current, now())) return held;
    const r = await refreshShopifyGrant(app, connection.shop, current, deps.transport, now());
    if (!r.ok) return null;
    const sealed = sealShopifyGrant(r.grant, deps.credentialKey);
    await replaceShopifyCiphertext(tx, connection.id, sealed);
    return sealed;
  });
}
