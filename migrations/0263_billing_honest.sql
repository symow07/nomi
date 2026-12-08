-- ---------------------------------------------------------------------------
-- 0263 — BILLING COUNTS WHAT LEFT, STOPS WHERE THE OWNER SAYS, AND THE TRIAL WAITS FOR META (jury fix J3,
-- 2026-12-07; the master prompt's Q4; STRAT-14, STRAT-M8, SELLER-M9; amends rules 75 and 108).
--
-- Three changes, each the owner's approved decision Q4 or J3's own words:
--
--   1. A customer counts toward the month only when a reply was SENT to them: the assistant's own send (`auto_sent`,
--      as before) or a draft the owner approved or edited and sent. A draft that was only written — thrown away,
--      left to expire, overtaken by the owner's own reply elsewhere — never counts. Until now the draft's INSERT
--      counted (0117, 0251's WHEN): a newsletter the assistant drafted for and the owner discarded was a customer of
--      the month. Spam, blocked and not-a-customer senders were already never counted (0248), and a follow-up or an
--      invoice reminder is still not a reply (0251's rule is kept in the new WHEN).
--
--   2. The owner sets a ceiling on the month's FURTHER customers (rule 108: past the plan's count, on a paid plan
--      with a price for one): `workspace_billing.extra_ceiling`, null = no ceiling (the default, and left so until
--      the owner names one). At the ceiling the month holds exactly as it does where no further customer is charged
--      (`plan_limit`, to a person); the count's trigger never marks a further customer past it.
--
--   3. The trial's clock starts when the first channel can reach the business's customers — not while every channel
--      connected waits on Meta. Instagram and Messenger reach only Meta's test accounts until Meta approves Nomi's
--      app (rule 53/119, `META_APP_REVIEW`); so a Page or an Instagram account starts the clock on the later of its
--      connection and the day Meta approved Nomi. That day is recorded here by the app at boot from the operator's
--      variable (`billing_meta_open`, one row; null while Meta has not approved). Every other channel starts the clock
--      when it connects, as before. `first_channel_at()` itself is unchanged: KS6's "connected before" (0242) still
--      means any connection.
--
-- Forward-only (ADR-0007). Rows already counted stay counted.
-- ---------------------------------------------------------------------------

-- ── 1. Counted when a reply left ─────────────────────────────────────────────
-- The function stays 0248's (it reads only `new.conversation_id`). Only the draft trigger moves, from the insert to
-- the owner's decision: pending → approved or edited (src/pipeline/approve.ts `resolve`, the one place it happens).
drop trigger if exists drafts_count_customer on drafts;
create trigger drafts_count_customer after update of status on drafts
  for each row when (old.status = 'pending' and new.status in ('approved', 'edited')
                     and new.capability is distinct from 'follow_up')
  execute function count_customer_answered();

-- ── 2. The owner's ceiling on further customers ──────────────────────────────
alter table workspace_billing add column if not exists extra_ceiling integer;
alter table workspace_billing add column if not exists extra_ceiling_set_at timestamptz;
alter table workspace_billing add column if not exists extra_ceiling_set_by text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'workspace_billing_extra_ceiling') then
    alter table workspace_billing add constraint workspace_billing_extra_ceiling
      check (extra_ceiling is null or extra_ceiling between 0 and 1000000);
  end if;
end $$;

-- This month's further customers of a workspace.
create function extra_this_month(p_business uuid) returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from customers_answered a
   where a.business_id = p_business and a.month = date_trunc('month', now() at time zone 'UTC')::date
     and a.extra_price_id is not null
$$;
revoke all on function extra_this_month(uuid) from public;

-- The further-customer price, while the owner's ceiling has room: one row, or none. Re-made from 0246's
-- `plan_extra_price` question wherever it decides whether a further customer may be answered and charged.
create function plan_extra_open(p_business uuid)
returns table (price_id text, amount_minor integer, currency text, meter_event text, customers_a_month integer)
language sql stable security definer set search_path = public as $$
  select x.price_id, x.amount_minor, x.currency, x.meter_event, x.customers_a_month
    from plan_extra_price(p_business) x
   where coalesce((select w.extra_ceiling from workspace_billing w where w.business_id = p_business), 2147483647)
         > extra_this_month(p_business)
$$;
revoke all on function plan_extra_open(uuid) from public;

-- Set by the owner on Billing (owner-only route): null clears it. For the CURRENT business, the one that pays.
create function billing_set_extra_ceiling(p_ceiling integer, p_by text) returns boolean
language plpgsql volatile security definer set search_path = public as $$
declare v_n integer;
begin
  if p_ceiling is not null and (p_ceiling < 0 or p_ceiling > 1000000) then return false; end if;
  update workspace_billing w set extra_ceiling = p_ceiling, extra_ceiling_set_at = now(), extra_ceiling_set_by = left(p_by, 120)
   where w.business_id = current_business_id() and billed_workspace(current_business_id()) = current_business_id();
  get diagnostics v_n = row_count;
  return v_n > 0;
end $$;
revoke all on function billing_set_extra_ceiling(integer, text) from public;
grant execute on function billing_set_extra_ceiling(integer, text) to nomi_app;

-- Re-made from 0248's (its latest definition): a further customer is marked only while the ceiling has room.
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
    from plan_extra_open(v_business) x
   where a.business_id = v_business and a.month = v_month and a.client_id = v_client
     and (select count(*) from customers_answered n where n.business_id = v_business and n.month = v_month) > x.customers_a_month;
  return new;
end $$;

-- Re-made from 0246's (its latest definition): the month holds where a further customer is not charged — now also
-- once the owner's ceiling is reached.
create or replace function plan_limit_reached(p_conversation uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (select count(*) from customers_answered a where a.business_id = w.business_id
             and a.month = date_trunc('month', now() at time zone 'UTC')::date) >= pl.customers_a_month
       and not exists (select 1 from customers_answered a join conversations c on c.client_id = a.client_id
                        where a.business_id = w.business_id and c.id = p_conversation
                          and a.month = date_trunc('month', now() at time zone 'UTC')::date)
       and not exists (select 1 from plan_extra_open(w.business_id))
      from workspace_billing w join plans pl on pl.id = w.plan_id
      join businesses me on me.id = current_business_id() and me.practice_of is null
     where w.business_id = billed_workspace(current_business_id())
       and w.status in ('trial', 'active', 'past_due')), false)
$$;
revoke all on function plan_limit_reached(uuid) from public;
grant execute on function plan_limit_reached(uuid) to nomi_app;

-- ── 3. The trial's clock waits for Meta ──────────────────────────────────────
alter table billing_settings add column if not exists meta_open_on date;

-- The app records, at boot, the day Meta approved Nomi's app (`META_APP_REVIEW=approved:YYYY-MM-DD`), or null.
create function billing_meta_open(p_on date) returns void
language sql volatile security definer set search_path = public as $$
  update billing_settings s set meta_open_on = p_on where s.id and s.meta_open_on is distinct from p_on
$$;
revoke all on function billing_meta_open(date) from public;
grant execute on function billing_meta_open(date) to nomi_app;

-- When the first channel could reach the business's customers: the trial's clock. A Page or an Instagram account
-- (`meta_accounts`, `channels` of kind instagram or messenger, and their audit trail) counts from the later of its
-- connection and the day Meta approved Nomi; every other place a connection is written (0240's list) from its
-- connection. Null: none yet — no channel, or only channels that wait on Meta.
create function trial_clock_at(p_business uuid) returns timestamptz
language sql stable security definer set search_path = public as $$
  select least(
    (select min(connected_at) from channels where business_id = p_business and kind not in ('instagram', 'messenger')),
    (select min(a.at) from channel_audit a left join channels c on c.id = a.channel_id
      where a.business_id = p_business and a.action in ('connect', 'reconnect')
        and coalesce(c.kind, '') not in ('instagram', 'messenger')),
    (select min(connected_at) from mail_accounts where business_id = p_business),
    (select min(connected_at) from whatsapp_accounts where business_id = p_business),
    (select min(connected_at) from tiktok_accounts where business_id = p_business),
    (select greatest(least(
        (select min(connected_at) from meta_accounts where business_id = p_business),
        (select min(connected_at) from channels where business_id = p_business and kind in ('instagram', 'messenger')),
        (select min(a.at) from channel_audit a join channels c on c.id = a.channel_id
          where a.business_id = p_business and a.action in ('connect', 'reconnect') and c.kind in ('instagram', 'messenger'))),
        s.meta_open_on::timestamptz)
       from billing_settings s where s.id and s.meta_open_on is not null))
$$;
revoke all on function trial_clock_at(uuid) from public;

-- A channel is connected but every one waits on Meta: the page says the trial has not started, and why.
create function trial_waits_on_meta(p_business uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select first_channel_at(p_business) is not null and trial_clock_at(p_business) is null
$$;
revoke all on function trial_waits_on_meta(uuid) from public;

-- Re-made from 0240's (its only definition): the trial's end counts from the trial's clock.
create or replace function billing_trial_over(p_business uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select billed_workspace(p_business) = p_business
     and exists (select 1 from ops_flags where flag = 'billing_required' and cleared_at is null)
     and not exists (select 1 from workspace_billing w where w.business_id = p_business and w.card_saved_at is not null)
     and coalesce(trial_clock_at(p_business) + make_interval(days => coalesce(trial_days_for(p_business), 0)) <= now(), false)
$$;
revoke all on function billing_trial_over(uuid) from public;

-- Re-made from 0246's `billing_to_subscribe()` (its latest definition): the subscription is made, and its trial
-- counted, from the trial's clock. The column keeps its name, so the sweep reads it unchanged.
drop function if exists billing_to_subscribe();
create function billing_to_subscribe()
returns table (business_id uuid, customer text, price text, trial_days integer, first_channel_at timestamptz, extra_price text)
language sql stable security definer set search_path = public as $$
  select w.business_id, w.stripe_customer_id, pl.stripe_price_id, trial_days_for(w.business_id), trial_clock_at(w.business_id),
         pl.extra_price_id
    from workspace_billing w join plans pl on pl.id = w.plan_id
   where w.card_saved_at is not null and w.stripe_customer_id is not null and w.stripe_subscription_id is null
     and w.exempt_by is null and trial_clock_at(w.business_id) is not null
$$;
revoke all on function billing_to_subscribe() from public;
grant execute on function billing_to_subscribe() to nomi_app;

-- ── The page's one read ──────────────────────────────────────────────────────
-- Re-made from 0246's `billing_state()` (its latest definition), with the trial's clock in place of the first
-- channel, the wait on Meta, the ceiling, and whether the workspace's plan charges a further customer at all.
drop function if exists billing_state();
create function billing_state()
returns table (billed boolean, exempt boolean, plan_id text, status text, card_saved_at timestamptz,
               trial_days integer, trial_started_at timestamptz, trial_ends_at timestamptz,
               current_period_end timestamptz, has_customer boolean, customers_this_month integer,
               first_channel_at timestamptz, self_serve_trial_days integer,
               extra_charged boolean, extra_this_month integer, extra_owed_minor integer,
               waits_on_meta boolean, extra_ceiling integer)
language sql stable security definer set search_path = public as $$
  select billed_workspace(current_business_id()) is not null,
         exists (select 1 from workspace_billing x where x.business_id = current_business_id() and x.exempt_by is not null),
         w.plan_id, coalesce(w.status, 'none'), w.card_saved_at,
         trial_days_for(current_business_id()),
         w.trial_started_at, w.trial_ends_at, w.current_period_end, w.stripe_customer_id is not null,
         (select count(*)::int from customers_answered a where a.business_id = current_business_id()
             and a.month = date_trunc('month', now() at time zone 'UTC')::date),
         trial_clock_at(current_business_id()),
         (select s.self_serve_trial_days from billing_settings s where s.id),
         exists (select 1 from plan_extra_price(current_business_id())),
         extra_this_month(current_business_id()),
         (select coalesce(sum(a.extra_amount_minor), 0)::int from customers_answered a where a.business_id = current_business_id()
             and a.month = date_trunc('month', now() at time zone 'UTC')::date and a.extra_price_id is not null),
         trial_waits_on_meta(current_business_id()),
         w.extra_ceiling
    from (select current_business_id() as id) me
    left join workspace_billing w on w.business_id = me.id
$$;
revoke all on function billing_state() from public;
grant execute on function billing_state() to nomi_app;

insert into _migrations (version, name) values (263, 'billing_honest')
  on conflict (version) do nothing;
