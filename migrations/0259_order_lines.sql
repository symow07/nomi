-- 0259 — An order is lines, a short number, and whether it is paid (jury fix G3; DESK-39, DESIGN-42).
--
-- Until now an order was one product and one quantity, numbered "2026-0001", with no word on whether it was paid.
-- A shop sells a basket: two serums and a cleanser, a size and a colour each. This migration gives an order:
--
--   1. LINES (`order_lines`): a product (or a typed description), the option chosen ("Size: M"), a quantity, a unit
--      and its price. Every existing order gets its one line, copied from its own columns, so no order has none. Every
--      new order gets its first line the same way, by a trigger, whatever wrote it (a chat, a seed, a Shopify order):
--      "orders drafted from chat carry their lines" holds without each writer remembering.
--   2. A SHORT NUMBER: a running count per workspace that starts at 1001, shown "#1001". `order_numbers` keeps the
--      per-year counts it had; the running count is its row with year 0. The workspace's switch is
--      `businesses.order_numbering`: 'running' (now every workspace's) or 'year' (the old "2026-0001"), the way back.
--      A reference already issued is never rewritten: old orders keep theirs.
--   3. PAYMENT STATUS: unpaid, part paid, paid, refunded — the owner's mark, with the time it was set. Existing
--      orders start unpaid: nothing on record says otherwise.
--
-- The orders' own columns (product_id, quantity, unit, agreed_unit_price_usd) stay as the FIRST line's copy, so every
-- reader that already reads them (the proforma, the invoice draft, "where is my order?") keeps working unchanged.

-- ── 1 · lines ────────────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists order_lines (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  order_id     uuid not null references orders(id) on delete cascade,
  position     integer not null check (position between 1 and 200),
  product_id   uuid references products(id),
  description  text check (description is null or char_length(description) between 1 and 200),
  option_text  text check (option_text is null or char_length(option_text) between 1 and 200),
  quantity     integer not null check (quantity > 0),
  unit         text not null check (char_length(unit) between 1 and 40),
  unit_price   numeric(14,4) check (unit_price is null or unit_price >= 0),
  added_by     text not null default 'order' check (char_length(added_by) between 1 and 120),
  created_at   timestamptz not null default now(),
  -- A line the owner took off stays, marked (the app role deletes nothing: G20). Line 1 is never taken off.
  removed_at   timestamptz,
  removed_by   text check (removed_by is null or char_length(removed_by) between 1 and 120),
  constraint order_lines_first_stays check (position > 1 or removed_at is null),
  constraint order_lines_names_something check (product_id is not null or description is not null),
  constraint order_lines_position unique (order_id, position)
);
create index if not exists order_lines_business on order_lines (business_id, order_id);

alter table order_lines enable row level security;
drop policy if exists order_lines_tenant on order_lines;
create policy order_lines_tenant on order_lines for all to nomi_app
  using (business_id = current_business_id()) with check (business_id = current_business_id());
drop policy if exists not_for_accountants on order_lines;
create policy not_for_accountants on order_lines as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert on order_lines to nomi_app;
grant update (option_text, quantity, unit_price, removed_at, removed_by) on order_lines to nomi_app;
revoke delete, truncate on order_lines from nomi_app;

-- Every existing order: its one line, from its own columns.
insert into order_lines (business_id, order_id, position, product_id, quantity, unit, unit_price, added_by, created_at)
select o.business_id, o.id, 1, o.product_id, o.quantity, o.unit, o.agreed_unit_price_usd, 'order', o.created_at
  from orders o
 where not exists (select 1 from order_lines l where l.order_id = o.id);

-- Every new order: its first line, whoever wrote the order.
create or replace function order_first_line() returns trigger
language plpgsql set search_path = public as $$
begin
  insert into order_lines (business_id, order_id, position, product_id, quantity, unit, unit_price, added_by, created_at)
  values (new.business_id, new.id, 1, new.product_id, new.quantity, new.unit, new.agreed_unit_price_usd, 'order', new.created_at)
  on conflict (order_id, position) do nothing;
  return new;
end $$;
drop trigger if exists orders_first_line on orders;
create trigger orders_first_line after insert on orders for each row execute function order_first_line();

-- The first line follows the order's own columns when they are edited (the owner's order editor, an update from chat).
create or replace function order_first_line_follows() returns trigger
language plpgsql set search_path = public as $$
begin
  if (new.product_id, new.quantity, new.unit, new.agreed_unit_price_usd)
     is distinct from (old.product_id, old.quantity, old.unit, old.agreed_unit_price_usd) then
    update order_lines set product_id = new.product_id, quantity = new.quantity, unit = new.unit,
                           unit_price = new.agreed_unit_price_usd
     where order_id = new.id and position = 1;
  end if;
  return new;
end $$;
drop trigger if exists orders_first_line_follows on orders;
create trigger orders_first_line_follows after update on orders for each row execute function order_first_line_follows();
-- The trigger writes columns the app role may not update itself; it runs as the table's owner for that one statement.
alter function order_first_line_follows() security definer;
revoke all on function order_first_line_follows() from public;
alter function order_first_line() security definer;
revoke all on function order_first_line() from public;

-- ── 2 · a short number ───────────────────────────────────────────────────────────────────────────────────────────
alter table businesses add column if not exists order_numbering text not null default 'running';
alter table businesses drop constraint if exists businesses_order_numbering_known;
alter table businesses add constraint businesses_order_numbering_known check (order_numbering in ('running', 'year'));

alter table order_numbers drop constraint if exists order_numbers_year_check;
alter table order_numbers add constraint order_numbers_year_check check (year = 0 or year between 2000 and 2999);

-- ── 3 · payment status ───────────────────────────────────────────────────────────────────────────────────────────
alter table orders add column if not exists payment_status text not null default 'unpaid';
alter table orders add column if not exists payment_status_at timestamptz;
alter table orders drop constraint if exists orders_payment_status_known;
alter table orders add constraint orders_payment_status_known
  check (payment_status in ('unpaid', 'part_paid', 'paid', 'refunded'));
grant update (payment_status, payment_status_at) on orders to nomi_app;

-- ── Erasure: extended, never replaced ────────────────────────────────────────────────────────────────────────────
-- A line is what they bought, like the order it belongs to: kept. It holds no personal field (a product, an option,
-- a quantity, a price), so nothing is cleared. Its one link is to its order.
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0259()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0259;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0259()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0259;
  end if;
  if to_regprocedure('erase_customer_rows_before_0259(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0259;
  end if;
end $$;
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0259()
  union all select 'order_lines', 'keep', null::text[], null::text[], null::text[], null::text
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0259() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0259()
  union all select 'order_lines', 'order_id', 'orders', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0259() from public;

-- erase_customer_rows, wrapped: the lines of each order of theirs stay with the order, and are counted as kept (the
-- tool plans every kept row and refuses a run whose counts disagree). Nothing in a line is cleared: it names nobody.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_n bigint;
begin
  select count(*) into v_n from order_lines l join orders o on o.id = l.order_id
   where o.client_id = p_client and o.business_id = p_business and l.business_id = p_business;
  v_counts := erase_customer_rows_before_0259(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{kept}', erasure_add(coalesce(v_counts -> 'kept', '{}'::jsonb), 'order_lines', v_n));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0259(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (259, 'order_lines')
  on conflict (version) do nothing;
