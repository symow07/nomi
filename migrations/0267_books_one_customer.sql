-- ---------------------------------------------------------------------------
-- 0267 — ONE CUSTOMER RECORD, INVOICES THAT GO OUT, AND THE INVOICE FORM (jury fixes I2, I3, I4; rule 142;
-- IA-26, BOOKS-5, -6, -7, -16, -17, -19, -20, -M4, -M5, -M6, -M17, DESIGN-3, DESIGN-M5).
--
--   1. A BOOKS CUSTOMER IS A SALES CUSTOMER. `parties.client_id` names the Customers record a books customer is
--      (null for a supplier, and for every party that exists today: nothing is guessed). One party per customer.
--      Why this is safe now when PHASE-5 decision 17 forbade it: the decision's reason was that an erasure must never
--      blank or break an issued invoice. An issued invoice keeps its own copy of who it was to (0187), and an erasure
--      only DETACHES the link (`on delete set null`, and tools/erase-buyer.mjs clears it): the party and every invoice
--      stay as the business's statutory record. The owner's master prompt (I2, "one customer record with Sales")
--      replaces decision 17; the reason it protected still holds.
--      A party also gets an e-mail address (where its invoices go), the language its documents are written in, and
--      `merged_into`: two records of one customer are merged by the owner, the second kept, archived, pointing at
--      the first, so nothing posted changes.
--   2. WHO A CONFIRMED ORDER'S INVOICE IS FOR. `books_settings.order_invoice_to`: 'customer' (the order's own
--      customer, its lines, the default sales tax and the workspace's terms) or 'stand_in' (rule 107's one "Order
--      customer", one line). Every workspace that has books settings today keeps 'stand_in' until the owner switches;
--      a workspace whose books start after this migration gets 'customer'. That switch is the way back.
--   3. TERMS AND PAPER. `books_settings.payment_terms_days` (the due date a new invoice is given: 30 days), the
--      owner's own payment details printed on invoices (`payment_details`, null: none, the old line stays), and the
--      paper (`paper_size`: null is the country's — Letter in the United States, A4 elsewhere).
--   4. THE INVOICE ITSELF. A line's discount (`invoice_lines.discount_percent`, 0 by default: net = quantity × price,
--      less the discount, to the cent — the line rule re-made below), whether the prices were typed with tax in
--      (`invoices.prices_include_tax`: the form turns them into prices before tax; what is stored is always before
--      tax), the customer's order number (`po_number`) and the terms printed on it (`terms`).
--   5. REMINDERS KEYED TO THE DUE DATE. The first the day after the due date, the second a week after; an invoice
--      with no due date keeps +3 and +10 days from when it went (0226).
--
-- Way back: every column is unused by an older build and nullable or defaulted; the line rule re-made below gives the
-- old figure for a discount of 0, which every line written by an older build has.
-- ---------------------------------------------------------------------------

-- 1 · the party is the customer
alter table parties add column if not exists client_id uuid references clients(id) on delete set null;
create unique index if not exists parties_one_per_client on parties (business_id, client_id) where client_id is not null;
alter table parties add column if not exists email text;
alter table parties drop constraint if exists parties_email_shape;
alter table parties add constraint parties_email_shape check (email is null or (length(email) <= 254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'));
alter table parties add column if not exists language text;
alter table parties drop constraint if exists parties_language_shape;
alter table parties add constraint parties_language_shape check (language is null or language ~ '^[a-z]{2}$');
alter table parties add column if not exists merged_into uuid;
alter table parties drop constraint if exists parties_merged_into_fk;
alter table parties add constraint parties_merged_into_fk foreign key (business_id, merged_into) references parties (business_id, id);
alter table parties drop constraint if exists parties_merged_archived;
alter table parties add constraint parties_merged_archived check (merged_into is null or (not is_active and merged_into <> id));

-- A party names a customer of its own workspace, never another's (the key alone would let one through).
create or replace function parties_client_rules() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  if new.client_id is not null and not exists (select 1 from clients c where c.id = new.client_id and c.business_id = new.business_id) then
    raise exception 'books: a customer of another workspace' using errcode = 'NB030';
  end if;
  if new.client_id is not null and new.kind <> 'customer' then
    raise exception 'books: only a customer is a Customers record' using errcode = 'NB030';
  end if;
  return new;
end $$;
drop trigger if exists parties_client_rules on parties;
create trigger parties_client_rules before insert or update of client_id, kind on parties for each row execute function parties_client_rules();

-- 2 · 3 · the workspace's choices
alter table books_settings add column if not exists order_invoice_to text not null default 'customer';
alter table books_settings drop constraint if exists books_settings_order_invoice_to;
alter table books_settings add constraint books_settings_order_invoice_to check (order_invoice_to in ('customer', 'stand_in'));
update books_settings set order_invoice_to = 'stand_in';
alter table books_settings add column if not exists payment_terms_days integer not null default 30;
alter table books_settings drop constraint if exists books_settings_payment_terms;
alter table books_settings add constraint books_settings_payment_terms check (payment_terms_days between 0 and 365);
alter table books_settings add column if not exists payment_details text;
alter table books_settings drop constraint if exists books_settings_payment_details;
alter table books_settings add constraint books_settings_payment_details check (payment_details is null or length(btrim(payment_details)) between 1 and 600);
alter table books_settings add column if not exists paper_size text;
alter table books_settings drop constraint if exists books_settings_paper_size;
alter table books_settings add constraint books_settings_paper_size check (paper_size is null or paper_size in ('a4', 'letter'));

-- 4 · the invoice
alter table invoices add column if not exists prices_include_tax boolean not null default false;
alter table invoices add column if not exists po_number text;
alter table invoices drop constraint if exists invoices_po_number;
alter table invoices add constraint invoices_po_number check (po_number is null or length(btrim(po_number)) between 1 and 60);
alter table invoices add column if not exists terms text;
alter table invoices drop constraint if exists invoices_terms;
alter table invoices add constraint invoices_terms check (terms is null or length(btrim(terms)) between 1 and 1000);
alter table invoice_lines add column if not exists discount_percent numeric(5,2) not null default 0;
alter table invoice_lines drop constraint if exists invoice_lines_discount;
alter table invoice_lines add constraint invoice_lines_discount check (discount_percent >= 0 and discount_percent < 100);

-- The line rule, re-made from 0184 with the discount: net = quantity × price, less the discount, to the cent.
create or replace function invoice_lines_rules() returns trigger
language plpgsql as $$
declare
  s text; r numeric;
begin
  select state into s from invoices where id = coalesce(new.invoice_id, old.invoice_id);
  if s <> 'draft' and not books_purge_allowed() then
    raise exception 'books: an issued invoice never changes — a correction is a credit note' using errcode = 'NB018';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if new.net <> round(round(new.quantity * new.unit_price, 2) * (100 - new.discount_percent) / 100, 2) then
    raise exception 'books: a line''s net is its quantity times its price, less its discount, to the cent' using errcode = 'NB018';
  end if;
  r := coalesce((select rate from tax_codes where id = new.tax_code_id), 0);
  if new.tax <> round(new.net * r / 100, 2) then
    raise exception 'books: a line''s tax is its net at its tax code''s rate, to the cent' using errcode = 'NB018';
  end if;
  return new;
end $$;

-- 5 · reminders keyed to the due date (the sweep's own query says the same, outbound/invoiceReminders.ts)
-- Re-made from 0226 (its latest definition): the same workspaces, keyed to the due date.
create or replace function invoice_reminder_workspaces() returns setof uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select distinct s.business_id
    from invoice_sends s
    join invoices i on i.id = s.invoice_id
    join books_settings bs on bs.business_id = s.business_id
   where bs.invoice_sending
     and i.state = 'issued'
     and invoice_total(i.id) - invoice_credited(i.id) - invoice_paid(i.id) > 0
     and s.sent_at = (select max(x.sent_at) from invoice_sends x where x.invoice_id = s.invoice_id)
     and ((coalesce(i.due_date + 1, (s.sent_at + interval '3 days')::date) <= current_date
             and coalesce(i.due_date + 8, (s.sent_at + interval '10 days')::date) > current_date
             and not exists (select 1 from invoice_reminders r where r.invoice_id = i.id and r.nth = 1))
       or (coalesce(i.due_date + 8, (s.sent_at + interval '10 days')::date) <= current_date
             and not exists (select 1 from invoice_reminders r where r.invoice_id = i.id and r.nth = 2)))
$$;
revoke all on function invoice_reminder_workspaces() from public;
grant execute on function invoice_reminder_workspaces() to nomi_app;

-- ── Erasure: extended, never replaced ────────────────────────────────────────────────────────────────────────────
-- A books customer stays (an issued invoice is the business's statutory record, and it keeps its own copy of whom it
-- was to, 0187); its LINK to the Sales customer goes (`detach client_id`), so the erased person is nobody in Customers
-- and the books are untouched.
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0267()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0267;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0267()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0267;
  end if;
  if to_regprocedure('erase_customer_rows_before_0267(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0267;
  end if;
end $$;
-- Extended, not replaced: the one in force before is kept, renamed _before_0267, and called.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0267() c where c.tbl <> 'parties'
  union all select 'parties', 'detach', null::text[], null::text[], array['client_id'], null::text
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0267() from public;

-- Extended, not replaced: the one in force before is kept, renamed _before_0267, and called.
create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0267()
  union all select 'parties', 'client_id', 'clients', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0267() from public;

-- Extended, not replaced: the one in force before is kept, renamed _before_0267, and called.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  n bigint; result jsonb;
begin
  update parties set client_id = null where business_id = p_business and client_id = p_client;
  get diagnostics n = row_count;
  result := erase_customer_rows_before_0267(p_business, p_client, p_request, p_restored);
  return jsonb_set(result, '{changed}', erasure_add(coalesce(result -> 'changed', '{}'::jsonb), 'parties', n));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0267(uuid, uuid, uuid, boolean) from public;

-- What the live schema says that the two lists do not: 0126's walk, which 0144 renamed `customer_erasure_problems_core`
-- and wraps (its wrapper adds the tables of business rows the contract does not name, and stays as it is). Since 0267 a books
-- customer (`parties`) links to a Sales customer, so every books table hangs below `clients` by key. A table whose link
-- is DETACHED is reached and stops the walk: once its link goes, what hangs from it is the business's own record, not
-- the customer's. No table detached before 0267 has a link below it, so for them nothing changes. erase-buyer's
-- coverage walk (tools/erase-buyer.mjs) stops at the same place.
create or replace function customer_erasure_problems_core() returns text[]
language sql stable security definer set search_path = public as $$
  with recursive fk as (
    select (case when n.nspname = 'public' then c.relname::text else n.nspname || '.' || c.relname end) as child,
           (select a.attname::text from pg_attribute a where a.attrelid = con.conrelid and a.attnum = con.conkey[1]) as col,
           (case when pn.nspname = 'public' then p.relname::text else pn.nspname || '.' || p.relname end) as parent,
           (select a.attname::text from pg_attribute a where a.attrelid = con.confrelid and a.attnum = con.confkey[1]) as pcol,
           cardinality(con.conkey) as width
      from pg_constraint con
      join pg_class c on c.oid = con.conrelid join pg_namespace n on n.oid = c.relnamespace
      join pg_class p on p.oid = con.confrelid join pg_namespace pn on pn.oid = p.relnamespace
     where con.contype = 'f'
       and n.nspname not in ('pg_catalog', 'information_schema', 'pgboss') and n.nspname not like 'pg\_%'
       and pn.nspname not in ('pg_catalog', 'information_schema', 'pgboss') and pn.nspname not like 'pg\_%'
  ), tables as (
    select (case when n.nspname = 'public' then c.relname::text else n.nspname || '.' || c.relname end) as t, c.oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where c.relkind in ('r', 'p') and not c.relispartition
       and n.nspname not in ('pg_catalog', 'information_schema', 'pgboss') and n.nspname not like 'pg\_%'
  ), virt as (
    -- 0005 created both with a bare conversation_id and no constraint.
    select v.child, v.col, v.parent, v.pcol, 1 as width
      from (values ('conversation_events', 'conversation_id', 'conversations', 'id'),
                   ('shadow.turn_decisions', 'conversation_id', 'conversations', 'id')) v(child, col, parent, pcol)
      join tables t on t.t = v.child
     where exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = v.col and not a.attisdropped)
  ), edges as (
    select child, col, parent, pcol, width from fk union all select child, col, parent, pcol, width from virt
  ), reach(t) as (
    select 'clients'::text collate "C"
    union
    select e.child from edges e join reach r on e.parent = r.t
     where r.t not in (select tbl from customer_erasure_contract() where action = 'detach')
  ), live as (
    select distinct e.child, e.col, e.parent, e.pcol, e.width from edges e where e.parent in (select t from reach)
       and e.parent not in (select tbl from customer_erasure_contract() where action = 'detach')
  ), suspects as (
    select t.t from tables t
     where exists (select 1 from pg_attribute a where a.attrelid = t.oid and not a.attisdropped and a.attnum > 0
                     and a.attname in ('client_id', 'conversation_id', 'identity', 'channel_user_id', 'wa_id', 'to_wa_id',
                                       'phone', 'email', 'client_email', 'to_email'))
  ), contract as (select * from customer_erasure_contract()),
  in_scope as (
    select t from reach union select t from suspects
    union select tbl from contract where match is not null or action in ('receipts', 'redact')
  ), problems as (
    select 1 as k, format('%s is a table this erasure does not know: decide what it means for a customer (erase-buyer''s RULES and customer_erasure_contract()) before anything is erased', s.t) as p
      from in_scope s where s.t in (select t from tables) and s.t not in (select tbl from contract)
    union all
    select 2, format('the contract names %s, and this database has no such table', c.tbl)
      from contract c where c.tbl not in (select t from tables)
    union all
    select 3, format('%s.%s → %s.%s is a link this erasure was not written for', l.child, l.col, l.parent, l.pcol)
      from live l where not exists (select 1 from customer_erasure_edges() x
                                     where x.child = l.child and x.col = l.col and x.parent = l.parent and x.pcol = l.pcol)
    union all
    select 4, format('%s → %s is a key over %s columns; the erasure follows single-column keys only', l.child, l.parent, l.width)
      from live l where l.width <> 1
    union all
    select 5, format('the link %s.%s → %s.%s is written into this erasure, and this database does not have it', x.child, x.col, x.parent, x.pcol)
      from customer_erasure_edges() x
     where not exists (select 1 from live l where l.child = x.child and l.col = x.col and l.parent = x.parent and l.pcol = x.pcol)
  )
  select coalesce(array_agg(p order by k, p), '{}') from problems
$$;
revoke all on function customer_erasure_problems_core() from public;

-- ── Small pieces, the tool's own, in SQL ───────────────────────────────────

insert into _migrations (version, name) values (267, 'books_one_customer')
  on conflict (version) do nothing;
