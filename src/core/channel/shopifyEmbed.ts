/** the website chat as a Shopify theme app embed (integrations/shopify-theme/blocks/website-chat.liquid). */
export const SHOPIFY_EMBED_HANDLE = 'website-chat';

const SHOP = /^https:\/\/[a-z0-9][a-z0-9-]{0,61}\.myshopify\.com$/;
const APP = /^[0-9a-f]{32}$/;

/** The theme editor's address with the embed switched on (Shopify's `activateAppId=<client id>/<handle>`); else null. */
export function shopifyEmbedLink(shop: string | null, app: string | null | undefined): string | null {
  if (!shop || !app || !SHOP.test(shop) || !APP.test(app)) return null;
  return `${shop}/admin/themes/current/editor?context=apps&activateAppId=${app}/${SHOPIFY_EMBED_HANDLE}`;
}
