# The website chat's Shopify theme app embed (rule 182)

A theme app extension: once a Shopify app carrying it is installed on a store, the store's theme editor lists
**Website chat** under App embeds. Switched on, with the chat's address pasted into its one field, it puts the chat's
line on every page of the store. No theme code is edited.

- `shopify.extension.toml`: the extension.
- `blocks/website-chat.liquid`: the embed. It draws `<script src="<address>/widget.js" async>` only for an https
  address that contains `/chat/`; anything else draws nothing.
- `locales/en.default.json`: its words in the theme editor.

## Turning it on for this installation

1. In a Shopify Partner account, create an app and add this folder as its theme extension (`shopify app deploy`).
2. Put the app's client ID in the environment variable `SHOPIFY_EMBED_APP`.
3. On Settings, Channels, Your website, a shop whose Shopify store is connected then gets **Turn on in your theme**:
   the theme editor opens with the embed switched on (`core/channel/shopifyEmbed.ts`).

Until both are done, the Shopify steps say to paste the line into `theme.liquid` by hand, as before.
