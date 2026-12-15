# Nomi's Shopify app

One app does both jobs (the owner, 2026-12-15): a seller connects their store with one button (rule 194), and the
website chat goes on their store as a theme app embed (rule 182, `extensions/website-chat/`).

- `shopify.app.toml`: the app's addresses, the two scopes it reads with, and Shopify's webhooks (uninstall and the
  three privacy topics), all sent to `https://app.nomidoes.com/hooks/shopify`.
- `extensions/website-chat/`: the theme app embed.

## Deploying it (on the Mac, once, and after any change here)

1. In `shopify.app.toml`, replace `PUT_THE_CLIENT_ID_HERE` with the app's Client ID (Dev Dashboard › nomi › Settings).
   It is not a secret. Never put the Client secret in this file.
2. In this folder: `npx @shopify/cli@latest app deploy`. It asks you to sign in to Shopify and confirm; it then
   releases a new version with the webhooks and the chat embed.
3. In the Dev Dashboard, check the new version still has the Privacy policy and Terms of service URLs
   (`https://app.nomidoes.com/privacy`, `https://app.nomidoes.com/terms`).

Railway needs `SHOPIFY_APP_CLIENT_ID` and `SHOPIFY_APP_CLIENT_SECRET`; with them, the website chat's embed uses the
same app, so `SHOPIFY_EMBED_APP` is not needed.
