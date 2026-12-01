-- 0246 — customers past the plan's count are answered and charged (the owner's decision of 2026-12-01: "Keeps
-- answering, you pay more"; rule 108, amending rule 75's "a plan's month used").
--
-- Until now a customer not yet answered this month, once the month held as many as the plan allows, went to a
-- person (`plan_limit`). From here, where the plan carries a price for each further customer AND the workspace's
-- subscription is paid and carries that price, the assistant goes on answering and the customer is recorded as a
-- further one, at the price as it stood then, to be reported to Stripe's meter (the sweep; pipeline/billing.ts).
-- Everywhere else — a plan with no such price, the trial, a payment in doubt — the month holds as it always did:
-- nobody is charged for something they were not told the price of, and a trial stays free.
--
--   · plans — the price of one further customer, READ from Stripe like the plan's own (tools/billing.mjs plan-set
--     … --extra-price price_…): its id, its amount in the plan's currency, and the meter's event name.
--   · workspace_billing — the further-customer price its subscription carries (null: none yet), and the month the
--     owner was told the plan's count was near.
--   · customers_answered — a further customer is the same row, marked: the price as it stood, and when Stripe was
--     told. No new table: the customer's erasure already removes the row.
--
-- The count is never over: a row is marked only when the month, itself included, already holds more than the plan
-- allows. Two first replies landing in the same instant exactly at the plan's count can leave one unmarked — the
-- error is always in the workspace's favour.

alter table plans add column if not exists extra_price_id text unique
  check (extra_price_id is null or extra_price_id ~ '^price_[A-Za-z0-9]{6,}$');
alter table plans add column if not exists extra_amount_minor integer check (extra_amount_minor is null or extra_amount_minor > 0);
alter table plans add column if not exists extra_meter_event text
  check (extra_meter_event is null or length(btrim(extra_meter_event)) between 1 and 100);
alter table plans drop constraint if exists plans_extra_whole;
alter table plans add constraint plans_extra_whole
  check ((extra_price_id is null) = (extra_amount_minor is null) and (extra_price_id is null) = (extra_meter_event is null));
alter table plans drop constraint if exists plans_extra_not_the_plan;
alter table plans add constraint plans_extra_not_the_plan check (extra_price_id is distinct from stripe_price_id);

alter table workspace_billing add column if not exists extra_price_id text
  check (extra_price_id is null or extra_price_id ~ '^price_[A-Za-z0-9]{6,}$');
alter table workspace_billing add column if not exists told_plan_nearing_month date;

alter table customers_answered add column if not exists extra_price_id text;
alter table customers_answered add column if not exists extra_amount_minor integer check (extra_amount_minor is null or extra_amount_minor > 0);
alter table customers_answered add column if not exists extra_currency text check (extra_currency is null or extra_currency ~ '^[a-z]{3}$');
alter table customers_answered add column if not exists extra_meter_event text;
alter table customers_answered add column if not exists extra_reported_at timestamptz;
alter table customers_answered drop constraint if exists customers_answered_extra_whole;
alter table customers_answered add constraint customers_answered_extra_whole
  check ((extra_price_id is null) = (extra_amount_minor is null) and (extra_price_id is null) = (extra_currency is null)
     and (extra_price_id is null) = (extra_meter_event is null) and (extra_reported_at is null or extra_price_id is not null));
create index if not exists customers_answered_unreported on customers_answered (first_at)
  where extra_price_id is not null and extra_reported_at is null;

-- ── Who is charged for a further customer ───────────────────────────────────
-- A billed workspace (never a practice copy, never a pilot) whose subscription is PAID — not on trial, no payment in
-- doubt — and carries the very price its plan names for a further customer. One row, or none: the one question the
-- turn's gate, the count's trigger, the page and the owner's e-mails all ask.
create or replace function plan_extra_price(p_business uuid)
returns table (price_id text, amount_minor integer, currency text, meter_event text, customers_a_month integer)
language sql stable security definer set search_path = public as $$
  select pl.extra_price_id, pl.extra_amount_minor, pl.currency, pl.extra_meter_event, pl.customers_a_month
    from workspace_billing w join plans pl on pl.id = w.plan_id
   where w.business_id = p_business and billed_workspace(p_business) = p_business
     and w.status = 'active' and w.exempt_by is null
     and w.extra_price_id is not null and pl.extra_price_id = w.extra_price_id
$$;
revoke all on function plan_extra_price(uuid) from public;

-- Re-made from 0117's (its only definition), marking the further customer. A customer already counted this month
-- changes nothing.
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
   where c.id = new.conversation_id and b.practice_of is null;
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

-- Re-made from 0117's (its only definition): the month holds only where a further customer is not charged.
create or replace function plan_limit_reached(p_conversation uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select (select count(*) from customers_answered a where a.business_id = w.business_id
             and a.month = date_trunc('month', now() at time zone 'UTC')::date) >= pl.customers_a_month
       and not exists (select 1 from customers_answered a join conversations c on c.client_id = a.client_id
                        where a.business_id = w.business_id and c.id = p_conversation
                          and a.month = date_trunc('month', now() at time zone 'UTC')::date)
       and not exists (select 1 from plan_extra_price(w.business_id))
      from workspace_billing w join plans pl on pl.id = w.plan_id
      join businesses me on me.id = current_business_id() and me.practice_of is null
     where w.business_id = billed_workspace(current_business_id())
       and w.status in ('trial', 'active', 'past_due')), false)
$$;
revoke all on function plan_limit_reached(uuid) from public;
grant execute on function plan_limit_reached(uuid) to nomi_app;

-- ── The page's one read, with the further customers ─────────────────────────
-- Re-made from 0148's `billing_state()`, 0117's `plans_on_offer()` and (below) 0148's `billing_to_subscribe()`, each
-- with its new columns: a changed return type is a drop and a create.
drop function if exists billing_state();
create function billing_state()
returns table (billed boolean, exempt boolean, plan_id text, status text, card_saved_at timestamptz,
               trial_days integer, trial_started_at timestamptz, trial_ends_at timestamptz,
               current_period_end timestamptz, has_customer boolean, customers_this_month integer,
               first_channel_at timestamptz, self_serve_trial_days integer,
               extra_charged boolean, extra_this_month integer, extra_owed_minor integer)
language sql stable security definer set search_path = public as $$
  select billed_workspace(current_business_id()) is not null,
         exists (select 1 from workspace_billing x where x.business_id = current_business_id() and x.exempt_by is not null),
         w.plan_id, coalesce(w.status, 'none'), w.card_saved_at,
         trial_days_for(current_business_id()),
         w.trial_started_at, w.trial_ends_at, w.current_period_end, w.stripe_customer_id is not null,
         (select count(*)::int from customers_answered a where a.business_id = current_business_id()
             and a.month = date_trunc('month', now() at time zone 'UTC')::date),
         first_channel_at(current_business_id()),
         (select s.self_serve_trial_days from billing_settings s where s.id),
         exists (select 1 from plan_extra_price(current_business_id())),
         (select count(*)::int from customers_answered a where a.business_id = current_business_id()
             and a.month = date_trunc('month', now() at time zone 'UTC')::date and a.extra_price_id is not null),
         (select coalesce(sum(a.extra_amount_minor), 0)::int from customers_answered a where a.business_id = current_business_id()
             and a.month = date_trunc('month', now() at time zone 'UTC')::date and a.extra_price_id is not null)
    from (select current_business_id() as id) me
    left join workspace_billing w on w.business_id = me.id
$$;
revoke all on function billing_state() from public;
grant execute on function billing_state() to nomi_app;

drop function if exists plans_on_offer();
create function plans_on_offer()
returns table (id text, name text, amount_minor integer, currency text, period text,
               customers_a_month integer, seats integer, assistants integer, stripe_price_id text,
               extra_amount_minor integer)
language sql stable security definer set search_path = public as $$
  select id, name, amount_minor, currency, period, customers_a_month, seats, assistants, stripe_price_id, extra_amount_minor
    from plans where active order by position, amount_minor, id
$$;
revoke all on function plans_on_offer() from public;
grant execute on function plans_on_offer() to nomi_app;

-- ── The subscription carries the further-customer price ─────────────────────
drop function if exists billing_to_subscribe();
create function billing_to_subscribe()
returns table (business_id uuid, customer text, price text, trial_days integer, first_channel_at timestamptz, extra_price text)
language sql stable security definer set search_path = public as $$
  select w.business_id, w.stripe_customer_id, pl.stripe_price_id, trial_days_for(w.business_id), first_channel_at(w.business_id),
         pl.extra_price_id
    from workspace_billing w join plans pl on pl.id = w.plan_id
   where w.card_saved_at is not null and w.stripe_customer_id is not null and w.stripe_subscription_id is null
     and w.exempt_by is null and first_channel_at(w.business_id) is not null
$$;
revoke all on function billing_to_subscribe() from public;
grant execute on function billing_to_subscribe() to nomi_app;

-- Re-made from 0117's (its only definition), with the price the subscription was made with.
drop function if exists billing_subscribed(uuid, text, text, timestamptz, timestamptz, timestamptz);
create or replace function billing_subscribed(p_business uuid, p_subscription text, p_status text,
                                              p_trial_started timestamptz, p_trial_end timestamptz, p_period_end timestamptz,
                                              p_extra_price text)
returns void
language sql volatile security definer set search_path = public as $$
  update workspace_billing set stripe_subscription_id = p_subscription, status = p_status,
         trial_started_at = case when p_trial_end is null then null else p_trial_started end,
         trial_ends_at = p_trial_end, current_period_end = p_period_end, extra_price_id = p_extra_price, updated_at = now()
   where business_id = p_business and stripe_subscription_id is null
$$;
revoke all on function billing_subscribed(uuid, text, text, timestamptz, timestamptz, timestamptz, text) from public;
grant execute on function billing_subscribed(uuid, text, text, timestamptz, timestamptz, timestamptz, text) to nomi_app;

-- A subscription made before its plan had the price: the sweep adds the item, then says so here.
create or replace function billing_to_add_extra()
returns table (business_id uuid, subscription text, extra_price text)
language sql stable security definer set search_path = public as $$
  select w.business_id, w.stripe_subscription_id, pl.extra_price_id
    from workspace_billing w join plans pl on pl.id = w.plan_id
   where w.stripe_subscription_id is not null and w.extra_price_id is null and pl.extra_price_id is not null
     and w.exempt_by is null and w.status in ('trial', 'active', 'past_due')
$$;
revoke all on function billing_to_add_extra() from public;
grant execute on function billing_to_add_extra() to nomi_app;

create or replace function billing_extra_added(p_business uuid, p_subscription text, p_extra_price text) returns void
language sql volatile security definer set search_path = public as $$
  update workspace_billing set extra_price_id = p_extra_price, updated_at = now()
   where business_id = p_business and stripe_subscription_id = p_subscription and extra_price_id is null
$$;
revoke all on function billing_extra_added(uuid, text, text) from public;
grant execute on function billing_extra_added(uuid, text, text) to nomi_app;

-- ── Telling Stripe's meter, each further customer once ──────────────────────
-- The reference is opaque: nothing of the customer leaves. Stripe takes an event no older than 35 days; one older
-- and never told stays on record here for the operator (tools/billing.mjs) and is not sent. At most fifty a
-- workspace a sweep, every workspace's first before anyone's second: one workspace Stripe refuses never keeps the
-- others waiting (the independent tester's finding; the sweep also leaves a refused workspace after its first no).
-- A workspace exempted since is not told.
create or replace function billing_extras_to_report()
returns table (business_id uuid, month date, ref text, customer text, meter_event text, at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.business_id, r.month, r.ref, r.customer, r.meter_event, r.at
    from (select a.business_id, a.month, md5(a.business_id::text || ':' || a.month::text || ':' || a.client_id::text) as ref,
                 w.stripe_customer_id as customer, a.extra_meter_event as meter_event, a.first_at as at,
                 row_number() over (partition by a.business_id order by a.first_at) as nth
            from customers_answered a join workspace_billing w on w.business_id = a.business_id
           where a.extra_price_id is not null and a.extra_reported_at is null and w.stripe_customer_id is not null
             and w.exempt_by is null and a.first_at > now() - interval '34 days') r
   where r.nth <= 50
   order by r.nth, r.at
   limit 1000
$$;
revoke all on function billing_extras_to_report() from public;
grant execute on function billing_extras_to_report() to nomi_app;

create or replace function billing_extra_reported(p_business uuid, p_month date, p_ref text) returns void
language sql volatile security definer set search_path = public as $$
  update customers_answered a set extra_reported_at = now()
   where a.business_id = p_business and a.month = p_month and a.extra_price_id is not null and a.extra_reported_at is null
     and md5(a.business_id::text || ':' || a.month::text || ':' || a.client_id::text) = p_ref
$$;
revoke all on function billing_extra_reported(uuid, date, text) from public;
grant execute on function billing_extra_reported(uuid, date, text) to nomi_app;

-- Stripe's word on the subscription's items (the webhook, after `billing_subscription` applied the same event): the
-- price carried is the plan's own further-customer price when the subscription holds it, else none — so a
-- subscription restarted or changed in Stripe without the item is never treated as charged (the month holds, and the
-- sweep adds the item), and one that has it is known to have it even when Nomi's own note of the add was lost.
create or replace function billing_subscription_items(p_customer text, p_prices text[], p_event_at timestamptz) returns void
language sql volatile security definer set search_path = public as $$
  update workspace_billing w
     set extra_price_id = (select pl.extra_price_id from plans pl where pl.id = w.plan_id and pl.extra_price_id = any(p_prices)),
         updated_at = now()
   where w.stripe_customer_id = p_customer and w.stripe_event_at = p_event_at
$$;
revoke all on function billing_subscription_items(text, text[], timestamptz) from public;
grant execute on function billing_subscription_items(text, text[], timestamptz) to nomi_app;

-- The workspace's OWN plan, on offer or not: a plan taken off offer still binds, and still charges, the workspaces
-- on it, so the page must still say its count and its price.
create or replace function billing_own_plan()
returns table (id text, name text, amount_minor integer, currency text, period text,
               customers_a_month integer, seats integer, assistants integer, stripe_price_id text,
               extra_amount_minor integer)
language sql stable security definer set search_path = public as $$
  select pl.id, pl.name, pl.amount_minor, pl.currency, pl.period, pl.customers_a_month, pl.seats, pl.assistants,
         pl.stripe_price_id, pl.extra_amount_minor
    from workspace_billing w join plans pl on pl.id = w.plan_id
   where w.business_id = current_business_id()
$$;
revoke all on function billing_own_plan() from public;
grant execute on function billing_own_plan() to nomi_app;

-- ── The owner's e-mails: before the plan's count, and at it ─────────────────
-- Re-made from 0240's, with two more: `plan_nearing` once a month at four fifths of the plan's count, and at the count
-- `plan_extra` where further customers are charged (`plan_limit`, as before, where the month holds). Each carries the
-- plan's count and, where a further customer is charged, the price — so the letter says the figure Stripe charges.
drop function if exists claim_billing_alerts();
create function claim_billing_alerts()
returns table (business_id uuid, kind text, at timestamptz, customers integer, extra_minor integer, currency text)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_month date := date_trunc('month', now() at time zone 'UTC')::date;
begin
  return query
  with ending as (
    update workspace_billing w set told_trial_ending_at = now()
     where w.status = 'trial' and w.trial_ends_at is not null and w.told_trial_ending_at is null
       and w.trial_ends_at <= now() + interval '3 days' and w.exempt_by is null
    returning w.business_id, 'billing_trial_ending'::text, w.trial_ends_at, null::integer, null::integer, null::text),
  failed as (
    update workspace_billing w set told_payment_failed_at = now()
     where w.status = 'past_due' and w.told_payment_failed_at is null and w.exempt_by is null
    returning w.business_id, 'billing_payment_failed'::text, w.current_period_end, null::integer, null::integer, null::text),
  lapsed as (
    update workspace_billing w set told_lapsed_at = now()
     where w.status = 'lapsed' and w.told_lapsed_at is null and w.exempt_by is null
    returning w.business_id, 'billing_lapsed'::text, w.lapsed_at, null::integer, null::integer, null::text),
  nearing as (
    update workspace_billing w set told_plan_nearing_month = v_month
      from plans pl
     where pl.id = w.plan_id and w.exempt_by is null and w.status in ('trial', 'active', 'past_due')
       and w.told_plan_nearing_month is distinct from v_month and w.told_plan_limit_month is distinct from v_month
       and (select count(*) from customers_answered a where a.business_id = w.business_id and a.month = v_month)
           >= ceil(pl.customers_a_month * 0.8)
       and (select count(*) from customers_answered a where a.business_id = w.business_id and a.month = v_month)
           < pl.customers_a_month
    returning w.business_id, 'plan_nearing'::text, now(), pl.customers_a_month,
              (select x.amount_minor from plan_extra_price(w.business_id) x), pl.currency),
  month_used as (
    update workspace_billing w set told_plan_limit_month = v_month
      from plans pl
     where pl.id = w.plan_id and w.exempt_by is null and w.status in ('trial', 'active', 'past_due')
       and w.told_plan_limit_month is distinct from v_month
       and (select count(*) from customers_answered a where a.business_id = w.business_id and a.month = v_month)
           >= pl.customers_a_month
    returning w.business_id,
              case when exists (select 1 from plan_extra_price(w.business_id)) then 'plan_extra' else 'plan_limit' end::text,
              now(), pl.customers_a_month, (select x.amount_minor from plan_extra_price(w.business_id) x), pl.currency),
  trial_over as (
    insert into workspace_billing as w (business_id, told_trial_over_at)
    select b.id, now() from businesses b
     where b.signed_up_at is not null and b.practice_of is null and b.is_active and billing_trial_over(b.id)
    on conflict (business_id) do update set told_trial_over_at = now(), updated_at = now()
      where w.told_trial_over_at is null
    returning w.business_id, 'billing_trial_over'::text, now(), null::integer, null::integer, null::text)
  select * from ending union all select * from failed union all select * from lapsed union all select * from nearing
  union all select * from month_used union all select * from trial_over;
end $$;
revoke all on function claim_billing_alerts() from public;
grant execute on function claim_billing_alerts() to nomi_app;

insert into _migrations (version, name) values (246, 'extra_customers')
  on conflict (version) do nothing;
