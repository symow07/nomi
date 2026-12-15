-- =============================================================================
-- 0286 · A SHOPIFY STORE CONNECTS WITH ONE BUTTON (rule 194; the owner, 2026-12-15: "we need to make the connection to
-- the current platforms that we use just by one button and not a whole procedure")
--
--   · shopify_connections.way may now be 'oauth': the owner named the store, approved Nomi's own Shopify app on
--     Shopify's page, and the expiring offline token and its refresh token are sealed in credential_ciphertext like
--     the pasted ways' values (src/channels/shopify/install.ts). The two pasted ways ('token', 'client') stay.
--   · shopify_forget_shop(shop): Shopify says the app was uninstalled from a store, or asks for the store's data to
--     go (its `app/uninstalled` and `shop/redact` webhooks, signed with the app's secret and checked before this is
--     called). Every live connection to that store is archived and its credential dropped, as Disconnect does; how
--     many, nothing else. The webhook names no workspace, so this is the one place that looks across them.
--
-- Additive: an older build reads an 'oauth' row's sealed value as no credential, and asks Shopify nothing.
-- =============================================================================

alter table shopify_connections drop constraint if exists shopify_connections_way_check;
alter table shopify_connections add constraint shopify_connections_way_check check (way in ('token', 'client', 'oauth'));

create or replace function shopify_forget_shop(p_shop text) returns integer
language sql volatile security definer set search_path = public set row_security = off as $$
  with gone as (
    update shopify_connections
       set archived_at = now(), archived_by = 'shopify', credential_ciphertext = null, answer_orders = false
     where shop = 'https://' || lower(p_shop) and archived_at is null
       and p_shop ~ '^[a-z0-9][a-z0-9-]{0,61}\.myshopify\.com$'
    returning 1)
  select count(*)::integer from gone
$$;
revoke all on function shopify_forget_shop(text) from public;
grant execute on function shopify_forget_shop(text) to nomi_app;

insert into _migrations (version, name) values (286, 'shopify_one_button')
  on conflict (version) do nothing;
