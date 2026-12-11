-- =============================================================================
-- 0276 · A STORE'S OWN SALES ON TODAY (rule 166; the owner, 2026-12-11: "in sales, there should be Shopify")
--
-- Today's sales showed only what was sold in conversations. A connected Shopify store sells on its own too: its online
-- store, its point of sale (a shop, a market stall) and its other sales channels. Nomi now reads that store's orders
-- since the first of last month, every 30 minutes, and keeps per day of the workspace and place ONLY how many and for
-- how much. Never a customer, a name, an e-mail, an address, a line or an order's id: the read does not ask for them.
--
--   shopify_sales_days   one row per (workspace, day, place, currency): orders, total, when it was read. A read
--                        rewrites the days it covers; a day it no longer finds is set to 0, never deleted.
--   shopify_connections  sales_read_at / sales_read_outcome: when the last read finished and how ('ok', 'refused',
--                        'unreadable', 'too_many', 'failed'). Never Shopify's words.
--   shopify_sales_workspaces()  the 30-minute job's list: a live connection allowed to read orders, of a real
--                        workspace that is switched on and not suspended. Ids only.
--
-- Additive: an older build never reads these. Erasure: no row is a customer's ('unrelated').
-- =============================================================================

create table if not exists shopify_sales_days (
  business_id  uuid not null references businesses(id) on delete cascade,
  day          date not null,
  source       text not null check (source in ('web', 'pos', 'draft', 'other')),
  currency     text not null check (currency ~ '^[A-Z]{3}$'),
  orders       integer not null check (orders >= 0),
  total        numeric(16, 2) not null,
  read_at      timestamptz not null default now(),
  primary key (business_id, day, source, currency)
);

alter table shopify_sales_days enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'shopify_sales_days' and policyname = 'shopify_sales_days_tenant') then
    create policy shopify_sales_days_tenant on shopify_sales_days
      for all to nomi_app
      using (business_id = current_business_id())
      with check (business_id = current_business_id());
  end if;
end $$;
grant select, insert, update on shopify_sales_days to nomi_app;
revoke delete, truncate on shopify_sales_days from nomi_app;
drop policy if exists not_for_accountants on shopify_sales_days;
create policy not_for_accountants on shopify_sales_days as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));

alter table shopify_connections
  add column if not exists sales_read_at      timestamptz,
  add column if not exists sales_read_outcome text
    check (sales_read_outcome is null or sales_read_outcome in ('ok', 'refused', 'unreadable', 'too_many', 'failed'));

create or replace function shopify_sales_workspaces() returns table (business_id uuid)
language sql stable security definer set search_path = public set row_security = off as $$
  select c.business_id
    from shopify_connections c join businesses b on b.id = c.business_id
   where c.archived_at is null
     and (c.scopes && array['read_orders', 'write_orders'])
     and b.practice_of is null and b.is_active
     and not exists (select 1 from workspace_suspensions s where s.business_id = b.id and s.restored_at is null)
$$;
revoke all on function shopify_sales_workspaces() from public;
grant execute on function shopify_sales_workspaces() to nomi_app;

-- ── The erasure contract: one more table, no customer in it ─────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0276()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0276;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0276()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['shopify_sales_days']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0276() from public;

insert into _migrations (version, name) values (276, 'shopify_sales')
  on conflict (version) do nothing;
