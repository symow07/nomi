import { withTenantTx, type Db } from '../../db/client.js';
import {
  archiveTikTokShopAccount, connectTikTokShopAccount, linkTikTokShopCredential, liveTikTokShopAccount, unlinkTikTokShopCredential,
} from '../../db/tiktokShopAccounts.js';
import { credentialFingerprint, encryptSecret } from '../../security/credentials.js';
import type { BusinessId } from '../../core/types/ids.js';
import {
  authorizedTikTokShops, exchangeTikTokShopCode, packTikTokShopGrant, TIKTOK_SHOP_CHAT_SCOPE, TIKTOK_SHOP_LIST_SCOPES,
  type TikTokShopApp, type TikTokShopFetch,
} from './api.js';

/**
 * Rule 201 (0290) — A BUSINESS CONNECTS ITS OWN TIKTOK SHOP (docs/guides/TIKTOK-CHANNEL.md, surface B). Owner only, under
 * the same decision as activating messaging, and behind the operator's stop and first-connection approval like every
 * connect (`connectionRefusal`).
 *
 * The code TikTok Shop sent back becomes ONE sealed grant and the credential row that routes the shop's webhooks to this
 * business. The chat permission (`seller.customer_service`) must be granted, and the grant must reach a shop. TikTok
 * Shop has no call that gives a grant back, so a refused connection keeps nothing here, and the page says how to
 * remove the app in Seller Center.
 */
export type TikTokShopConnectDeps = {
  readonly db: Db;
  readonly credentialKey: Buffer | null;
  readonly app: TikTokShopApp | null;
  readonly fetchImpl: TikTokShopFetch;
};

export type TikTokShopConnectOutcome =
  | { readonly outcome: 'connected'; readonly shopName: string }
  /** The chat permission was not granted (the app lacks it, or the seller left it out). */
  | { readonly outcome: 'scopes_missing' }
  /** The grant reaches no shop. */
  | { readonly outcome: 'no_shop' }
  /** The shop is connected to another workspace. */
  | { readonly outcome: 'shop_taken' }
  | { readonly outcome: 'not_configured' }
  /** TikTok Shop refused the code (expired, reused). */
  | { readonly outcome: 'rejected' }
  /** TikTok Shop did not answer. */
  | { readonly outcome: 'unavailable' };

export async function completeTikTokShopConnection(
  deps: TikTokShopConnectDeps,
  input: { readonly businessId: BusinessId; readonly by: string; readonly code: string },
): Promise<TikTokShopConnectOutcome> {
  if (!deps.app || !deps.credentialKey) return { outcome: 'not_configured' };
  const t = await exchangeTikTokShopCode(deps.app, input.code, deps.fetchImpl);
  if (!t.ok) return { outcome: t.reason };
  // The chat itself, and one permission that lists the seller's shops: either missing, nothing is asked further.
  if (!t.scopes.includes(TIKTOK_SHOP_CHAT_SCOPE) || !TIKTOK_SHOP_LIST_SCOPES.some((x) => t.scopes.includes(x))) return { outcome: 'scopes_missing' };
  const shops = await authorizedTikTokShops(deps.app, t.grant.a, deps.fetchImpl);
  if (!shops.ok) return { outcome: shops.reason };
  const shop = shops.shops[0];
  if (!shop) return { outcome: 'no_shop' };

  const packed = packTikTokShopGrant(t.grant);
  const TAKEN = new Error('shop_taken');
  const stored = await withTenantTx(deps.db, input.businessId, async (tx) => {
    const saved = await connectTikTokShopAccount(tx, input.businessId, {
      shopId: shop.id, shopCipher: shop.cipher, shopName: shop.name || t.sellerName, region: shop.region, openId: t.openId,
      ciphertext: encryptSecret(packed, deps.credentialKey!), fingerprint: credentialFingerprint(packed), scopes: t.scopes.join(','), by: input.by,
    });
    if (!saved.ok) return 'shop_taken' as const;
    // Taken at the routing row: thrown, so the shop row written above is rolled back with it.
    if (await linkTikTokShopCredential(tx, input.businessId, { accountId: saved.id, shopId: shop.id, actor: input.by }) === 'shop_taken') throw TAKEN;
    return 'linked' as const;
  }).catch((e: unknown) => { if (e === TAKEN) return 'shop_taken' as const; throw e; });
  if (stored === 'shop_taken') return { outcome: 'shop_taken' };
  return { outcome: 'connected', shopName: shop.name || t.sellerName };
}

/** Disconnect: the credential switched off and the shop archived here. Null: there was nothing connected. */
export async function disconnectTikTokShopAccount(
  deps: Pick<TikTokShopConnectDeps, 'db'>, input: { readonly businessId: BusinessId; readonly by: string },
): Promise<boolean> {
  return withTenantTx(deps.db, input.businessId, async (tx) => {
    if (!(await liveTikTokShopAccount(tx, input.businessId))) return false;
    await unlinkTikTokShopCredential(tx, input.businessId, input.by);
    await archiveTikTokShopAccount(tx, input.businessId, input.by);
    return true;
  });
}
