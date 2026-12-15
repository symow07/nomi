# The website chat's Shopify theme app embed (rule 182)

A theme app extension: once a Shopify app carrying it is installed on a store, the store's theme editor lists
**Website chat** under App embeds. Switched on, with the chat's address pasted into its one field, it puts the chat's
line on every page of the store. No theme code is edited.

- `shopify.extension.toml`: the extension.
- `blocks/website-chat.liquid`: the embed. It draws `<script src="<address>/widget.js" async>` only for an https
  address that contains `/chat/`; anything else draws nothing.
- `locales/en.default.json`: its words in the theme editor.

## Turning it on for this installation

1. This folder is the theme extension of Nomi's one Shopify app (`../../README.md`); `shopify app deploy` from there.
2. Use the same app that connects stores with one button (rule 194; the owner, 2026-12-15: one app for both): its
   `SHOPIFY_APP_CLIENT_ID` is then read as the embed's app too. `SHOPIFY_EMBED_APP` is needed only for a separate app.
3. On Settings, Channels, Your website, a shop whose Shopify store is connected then gets **Turn on in your theme**:
   the theme editor opens with the embed switched on (`core/channel/shopifyEmbed.ts`).

Until both are done, the Shopify steps say to paste the line into `theme.liquid` by hand, as before.
