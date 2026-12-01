-- ---------------------------------------------------------------------------
-- 0248 — SPAM, BLOCKED, NOT A CUSTOMER (jury fix C7, 2026-12-01; the owner's master prompt: "the row goes, drafts
-- stop, and it never counts toward the plan").
--
-- A newsletter, a bot or a stranger who writes to the shop became a customer, a draft, a count toward the plan and a
-- row for ever. A person on the team can now set the sender aside as one of three things, said in the owner's words:
--
--   · spam          — junk: a newsletter, an automatic mail, a bot;
--   · blocked       — someone the business will not deal with;
--   · not_customer  — a real person who is not a customer (a supplier, a friend, a colleague).
--
-- The three behave the same; the word is kept so the list of them reads true and so a later rule can tell them apart.
-- What follows, everywhere: the sender's rows leave every Inbox view but their own; what they write is RECORDED (a
-- held turn: no model asked, nothing drafted, nobody alerted, nobody handed anything); and they never count toward the
-- plan — the trigger skips them, and this month's count forgets one that was not yet reported to Stripe. Undo puts
-- everything back as it was, from the next message on (nothing written while set aside is answered after the fact).
--
-- Three nullable columns on the customer row: erased with it (the customer's erasure removes the row), and no decision
-- of their own in the erasure. The app role's UPDATE on `clients` is a column grant (0244): these columns are written
-- only through `client_mark_not_customer`, which names who did it and works in the transaction's own workspace.
-- ---------------------------------------------------------------------------

alter table clients
  add column if not exists not_customer_kind text,
  add column if not exists not_customer_at   timestamptz,
  add column if not exists not_customer_by   text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clients_not_customer_kind') then
    alter table clients add constraint clients_not_customer_kind
      check (not_customer_kind is null or not_customer_kind in ('spam', 'blocked', 'not_customer'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'clients_not_customer_whole') then
    alter table clients add constraint clients_not_customer_whole
      check ((not_customer_kind is null) = (not_customer_at is null) and (not_customer_kind is null) = (not_customer_by is null));
  end if;
end $$;

create index if not exists clients_not_customer on clients (business_id) where not_customer_at is not null;

-- Set aside (p_kind one of the three) or brought back (p_kind null). Only a customer row of the transaction's own
-- workspace; returns whether a row changed. Marking also takes back this month's count for the customer, when it was
-- not yet reported to Stripe's meter (a reported one is billed history and stays).
create or replace function client_mark_not_customer(p_client uuid, p_kind text, p_by text) returns boolean
language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_business uuid := current_business_id();
  v_n integer;
begin
  if v_business is null then raise exception 'no workspace in this transaction' using errcode = 'NP001'; end if;
  if p_kind is not null and p_kind not in ('spam', 'blocked', 'not_customer') then
    raise exception 'unknown kind' using errcode = 'NP001';
  end if;
  if p_kind is not null and (p_by is null or length(btrim(p_by)) = 0) then
    raise exception 'who set it aside' using errcode = 'NP001';
  end if;
  update clients
     set not_customer_kind = p_kind,
         not_customer_at   = case when p_kind is null then null else now() end,
         not_customer_by   = case when p_kind is null then null else btrim(p_by) end
   where id = p_client and business_id = v_business
     and not_customer_kind is distinct from p_kind;
  get diagnostics v_n = row_count;
  if v_n > 0 and p_kind is not null then
    delete from customers_answered
     where business_id = v_business and client_id = p_client
       and month = date_trunc('month', now() at time zone 'UTC')::date
       and extra_reported_at is null;
  end if;
  return v_n > 0;
end $$;
revoke all on function client_mark_not_customer(uuid, text, text) from public;
grant execute on function client_mark_not_customer(uuid, text, text) to nomi_app;

-- Re-made from 0246's (its definition there): a customer set aside is never counted, whoever answers them.
create or replace function count_customer_answered() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_business uuid;
  v_client   uuid;
  v_month    date := date_trunc('month', now() at time zone 'UTC')::date;
  v_new      integer;
begin
  select c.business_id, c.client_id into v_business, v_client
    from conversations c join businesses b on b.id = c.business_id
    join clients cl on cl.id = c.client_id
   where c.id = new.conversation_id and b.practice_of is null and cl.not_customer_at is null;
  if v_business is null then return new; end if;
  insert into customers_answered (business_id, month, client_id) values (v_business, v_month, v_client)
  on conflict do nothing;
  get diagnostics v_new = row_count;
  if v_new = 0 then return new; end if;
  update customers_answered a
     set extra_price_id = x.price_id, extra_amount_minor = x.amount_minor, extra_currency = x.currency, extra_meter_event = x.meter_event
    from plan_extra_price(v_business) x
   where a.business_id = v_business and a.month = v_month and a.client_id = v_client
     and (select count(*) from customers_answered n where n.business_id = v_business and n.month = v_month) > x.customers_a_month;
  return new;
end $$;

insert into _migrations (version, name) values (248, 'not_customers')
  on conflict (version) do nothing;
