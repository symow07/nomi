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
--   · shopify_erase_shop(shop): `shop/redact` only (Shopify sends it 48 hours after the uninstall, when the connection
--     is already archived). As above, and every workspace that ever connected that store, live or archived, loses its
--     store sales totals (shopify_sales_days, rule 166: no shop column, so all of them; a workspace now connected to
--     another store gets its window back at the next 30-minute read). The app role may not delete; this definer may.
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

create or replace function shopify_erase_shop(p_shop text) returns integer
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_shop text := 'https://' || lower(p_shop);
  v_gone integer;
begin
  if p_shop !~ '^[a-z0-9][a-z0-9-]{0,61}\.myshopify\.com$' then
    return 0;
  end if;
  delete from shopify_sales_days d
   where d.business_id in (select c.business_id from shopify_connections c where c.shop = v_shop);
  update shopify_connections
     set archived_at = coalesce(archived_at, now()), archived_by = coalesce(archived_by, 'shopify'),
         credential_ciphertext = null, answer_orders = false
   where shop = v_shop;
  get diagnostics v_gone = row_count;
  return v_gone;
end
$$;
revoke all on function shopify_erase_shop(text) from public;
grant execute on function shopify_erase_shop(text) to nomi_app;

insert into _migrations (version, name) values (286, 'shopify_one_button')
  on conflict (version) do nothing;
