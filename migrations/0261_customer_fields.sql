-- ---------------------------------------------------------------------------
-- 0261 — A BUSINESS'S OWN FACTS ABOUT ITS CUSTOMERS, AND THE LISTS IT KEEPS (jury fix G4 part 2 and G5, 2026-12-07;
-- DESK-M17 "custom customer fields, saved segments", DESK-38 "import takes four columns").
--
-- Three tables, all the workspace's own:
--   · customer_fields        — a fact the business keeps about every customer ("Skin type", "Size", "Birthday"),
--                              named by the owner, or made by an import from a column the owner kept;
--   · customer_field_values  — one customer's value for one field. The customer's: ERASED with them;
--   · customer_segments      — a list the owner saved: the Customers list's own filters, kept by name.
--
-- Nothing existing changes shape, so no row is converted. A workspace that never names a field has none (the switch);
-- a field or a list taken off is marked removed, never deleted (G20: the app deletes nothing), and its values stay
-- until the customer is erased (the way back is naming it again: its values return with it).
-- ---------------------------------------------------------------------------

create table if not exists customer_fields (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 60),
  position    integer not null default 0 check (position between 0 and 1000),
  created_by  text,
  created_at  timestamptz not null default now(),
  removed_at  timestamptz,
  removed_by  text
);
create unique index if not exists customer_fields_name on customer_fields (business_id, lower(btrim(name))) where removed_at is null;
create index if not exists customer_fields_business on customer_fields (business_id, position);

create table if not exists customer_field_values (
  business_id uuid not null references businesses(id) on delete cascade,
  client_id   uuid not null references clients(id) on delete cascade,
  field_id    uuid not null references customer_fields(id) on delete cascade,
  value       text check (value is null or length(value) <= 500),
  updated_at  timestamptz not null default now(),
  primary key (client_id, field_id)
);
create index if not exists customer_field_values_field on customer_field_values (business_id, field_id);

-- A value joins a customer and a field of the SAME workspace (the tenant policy checks the row's business, not its
-- references).
create or replace function customer_field_values_same_workspace() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from clients where id = new.client_id and business_id = new.business_id)
     or not exists (select 1 from customer_fields where id = new.field_id and business_id = new.business_id) then
    raise exception 'customer_field_values: the customer and the field must be this workspace''s' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists customer_field_values_same_workspace on customer_field_values;
create trigger customer_field_values_same_workspace before insert or update on customer_field_values
  for each row execute function customer_field_values_same_workspace();

create table if not exists customer_segments (
  id          uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name        text not null check (length(btrim(name)) between 1 and 60),
  -- The list's own address query (`q`, `label`, `channel`, `country`, …), as the list reads it: never run as SQL.
  query       text not null check (length(query) <= 1000),
  created_by  text,
  created_at  timestamptz not null default now(),
  removed_at  timestamptz,
  removed_by  text
);
create index if not exists customer_segments_business on customer_segments (business_id, created_at);

comment on table customer_fields is '0261: a fact a business keeps about every customer, named by the owner or kept from an import column.';
comment on table customer_field_values is '0261: one customer''s value for one field; erased with the customer.';
comment on table customer_segments is '0261: a Customers list the owner saved by name (its filters, as an address query).';

do $$
declare t text;
begin
  foreach t in array array['customer_fields', 'customer_field_values', 'customer_segments'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_tenant', t);
    execute format('create policy %I on %I for all to nomi_app using (business_id = current_business_id()) with check (business_id = current_business_id())', t || '_tenant', t);
    -- The sales side's: the accountant never reads a customer's own facts.
    execute format('drop policy if exists not_for_accountants on %I', t);
    execute format('create policy not_for_accountants on %I as restrictive for all using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()))', t);
    execute format('revoke all on %I from public, nomi_app', t);
    execute format('grant select, insert on %I to nomi_app', t);
    -- A practice copy keeps none of them.
    execute format('drop trigger if exists %I on %I', t || '_practice_refuses', t);
    execute format('create trigger %I before insert or update on %I for each row execute function practice_refuses()', t || '_practice_refuses', t);
  end loop;
end $$;
grant update (name, position, removed_at, removed_by) on customer_fields to nomi_app;
grant update (value, updated_at) on customer_field_values to nomi_app;
grant update (name, removed_at, removed_by) on customer_segments to nomi_app;

-- ── Erasure: rename and wrap, as 0250 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0261()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0261;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0261()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0261;
  end if;
  if to_regprocedure('erase_customer_rows_before_0261(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0261;
  end if;
end $$;

-- A customer's own values go with them; the fields and the saved lists are the workspace's words.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0261()
  union all values
    ('customer_field_values', 'erase', null::text[], null::text[], null::text[], null::text),
    ('customer_fields', 'unrelated', null::text[], null::text[], null::text[], null::text),
    ('customer_segments', 'unrelated', null::text[], null::text[], null::text[], null::text)
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0261() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0261()
  union all select 'customer_field_values', 'client_id', 'clients', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0261() from public;

create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_n bigint;
begin
  v_counts := erase_customer_rows_before_0261(p_business, p_client, p_request, p_restored);
  delete from customer_field_values where client_id = p_client and business_id = p_business;
  get diagnostics v_n = row_count;
  return jsonb_set(v_counts, '{erased}',
    erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'customer_field_values', v_n));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0261(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (261, 'customer_fields')
  on conflict (version) do nothing;
