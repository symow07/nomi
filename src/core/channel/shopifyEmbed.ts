/**
 * Rule 182 — the website chat as a Shopify theme app embed (integrations/shopify-app/extensions/website-chat/blocks/website-chat.liquid).
 *
 * Where this installation has a Shopify app carrying the embed (`SHOPIFY_EMBED_APP`, its client ID) and the shop's
 * store is connected, the Shopify steps open the store's theme editor with the embed already switched on; the owner
 * pastes the chat's address into its one field and saves. No code is pasted into the theme. Without either, the steps
 * stay the line pasted by hand.
 */
export const SHOPIFY_EMBED_HANDLE = 'website-chat';

const SHOP = /^https:\/\/[a-z0-9][a-z0-9-]{0,61}\.myshopify\.com$/;
const APP = /^[0-9a-f]{32}$/;

/** The theme editor's address with the embed switched on (Shopify's `activateAppId=<client id>/<handle>`); else null. */
export function shopifyEmbedLink(shop: string | null, app: string | null | undefined): string | null {
  if (!shop || !app || !SHOP.test(shop) || !APP.test(app)) return null;
  return `${shop}/admin/themes/current/editor?context=apps&activateAppId=${app}/${SHOPIFY_EMBED_HANDLE}`;
}
