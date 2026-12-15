-- =============================================================================
-- 0285 · A WORKSPACE ANSWERS ON ITS OWN OPENAI OR ANTHROPIC ACCOUNT (rule 192; the owner, 2026-12-15: "our customers
-- can either choose to put their own API key, which is gonna cost them less, or use our own")
--
--   model_keys        one row per workspace that gave its own secret key: the company (openai | anthropic), the key
--                     sealed with CREDENTIAL_KEY (AES-256-GCM, src/security/credentials.ts; never stored or shown in
--                     the clear), its last four characters (all a page ever shows), when it was checked, and whether
--                     it is failing: since when, why, and when the owner was told. Removing the key empties `sealed`
--                     and `last4` (the app's role never deletes).
--   plans.own_key     a plan sold to workspaces that answer on their own account (the cheaper price). The operator
--                     marks it (tools/billing.mjs plan-own-key). False for every plan that exists.
--
-- When the key fails (refused, out of credit), the workspace is answered on Nomi's own account for 24 hours from the
-- first failure, the owner is told once, then its replies wait for a person until the key answers again (the owner's
-- pick, 2026-12-15 07:02 UTC). A workspace on an own-key plan with no key is held the same way.
--
-- Nothing in it is a customer's ('unrelated' in the erasure contract). Additive: an older build never reads it, and
-- the two plan functions only gain a column at their end.
-- =============================================================================

create table if not exists model_keys (
  business_id    uuid primary key references businesses(id) on delete cascade,
  provider       text not null check (provider in ('openai', 'anthropic')),
  sealed         text check (sealed is null or (sealed ~ '^v1\.' and length(sealed) <= 2000)),
  last4          text check (last4 is null or last4 ~ '^[A-Za-z0-9_-]{4}$'),
  set_by         text check (set_by is null or length(set_by) <= 120),
  set_at         timestamptz not null default now(),
  checked_at     timestamptz,
  failing_since  timestamptz,
  failure        text check (failure is null or failure in ('refused', 'no_credit', 'limited', 'other')),
  alerted_at     timestamptz,
  check ((sealed is null) = (last4 is null)),
  check ((failing_since is null) = (failure is null))
);
comment on table model_keys is
  'Rule 192: the workspace''s own OpenAI or Anthropic secret key, sealed; failing_since starts the 24-hour grace on Nomi''s account.';

alter table model_keys enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'model_keys' and policyname = 'model_keys_tenant') then
    create policy model_keys_tenant on model_keys
      for all to nomi_app
      using (business_id = current_business_id())
      with check (business_id = current_business_id());
  end if;
end $$;
grant select, insert, update on model_keys to nomi_app;
revoke delete, truncate on model_keys from nomi_app;
drop policy if exists not_for_accountants on model_keys;
create policy not_for_accountants on model_keys as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));

-- ── The cheaper plan ─────────────────────────────────────────────────────────────────────────────────────────────
alter table plans add column if not exists own_key boolean not null default false;

-- ── Every process's book of keys, read with no workspace bound ────────────────────────────────────────────────────
-- A model call is made inside a workspace's open transaction; asking the database there would take a second pooled
-- connection (the connection cliff, 2026-12-11). So each process keeps the keys in memory and reads them all, every
-- minute, here: only sealed text leaves (opening it needs CREDENTIAL_KEY), and a workspace on an own-key plan with no
-- key is listed too, so it is held rather than answered free on Nomi's account.
create or replace function model_keys_book()
returns table (business_id uuid, provider text, sealed text, failing_since timestamptz, own_key_plan boolean)
language sql stable security definer set search_path = public as $$
  with own_plan as (select w.business_id, pl.own_key from workspace_billing w join plans pl on pl.id = w.plan_id
                     where w.exempt_by is null)
  select b.business_id, k.provider, k.sealed, k.failing_since, coalesce(o.own_key, false)
    from (select m.business_id from model_keys m where m.sealed is not null
          union select p.business_id from own_plan p where p.own_key) b
    left join model_keys k on k.business_id = b.business_id and k.sealed is not null
    left join own_plan o on o.business_id = b.business_id
$$;
revoke all on function model_keys_book() from public;
grant execute on function model_keys_book() to nomi_app;

-- The key failed (the first failure starts the grace; later ones keep its start), or answered again (the grace ends).
-- Called from a model call, outside the workspace's transaction: each touches one row and only when it changes.
create or replace function model_key_failed(p_business uuid, p_failure text)
returns void
language sql security definer set search_path = public as $$
  update model_keys set failing_since = coalesce(failing_since, now()),
                        failure = case when p_failure in ('refused', 'no_credit', 'limited', 'other') then p_failure else 'other' end
   where business_id = p_business and sealed is not null
$$;
revoke all on function model_key_failed(uuid, text) from public;
grant execute on function model_key_failed(uuid, text) to nomi_app;

create or replace function model_key_answered(p_business uuid)
returns void
language sql security definer set search_path = public as $$
  update model_keys set failing_since = null, failure = null, alerted_at = null, checked_at = now()
   where business_id = p_business and failing_since is not null
$$;
revoke all on function model_key_answered(uuid) from public;
grant execute on function model_key_answered(uuid) to nomi_app;

-- The five-minute sweep: each failing key nobody told its owner of, claimed once.
create or replace function claim_model_key_failures()
returns table (business_id uuid, provider text, failure text, since timestamptz)
language sql security definer set search_path = public, pg_temp as $$
  update model_keys k set alerted_at = now()
   where k.sealed is not null and k.failing_since is not null and k.alerted_at is null
  returning k.business_id, k.provider, k.failure, k.failing_since
$$;
revoke all on function claim_model_key_failures() from public;
grant execute on function claim_model_key_failures() to nomi_app;

-- ── The cheaper plan's two functions ─────────────────────────────────────────────────────────────────────────────
-- 0246's two, with `own_key` at the end.
drop function if exists plans_on_offer();
create function plans_on_offer()
returns table (id text, name text, amount_minor integer, currency text, period text,
               customers_a_month integer, seats integer, assistants integer, stripe_price_id text,
               extra_amount_minor integer, own_key boolean)
language sql stable security definer set search_path = public as $$
  select id, name, amount_minor, currency, period, customers_a_month, seats, assistants, stripe_price_id, extra_amount_minor,
         own_key
    from plans where active order by position, amount_minor, id
$$;
revoke all on function plans_on_offer() from public;
grant execute on function plans_on_offer() to nomi_app;

drop function if exists billing_own_plan();
create function billing_own_plan()
returns table (id text, name text, amount_minor integer, currency text, period text,
               customers_a_month integer, seats integer, assistants integer, stripe_price_id text,
               extra_amount_minor integer, own_key boolean)
language sql stable security definer set search_path = public as $$
  select pl.id, pl.name, pl.amount_minor, pl.currency, pl.period, pl.customers_a_month, pl.seats, pl.assistants,
         pl.stripe_price_id, pl.extra_amount_minor, pl.own_key
    from workspace_billing w join plans pl on pl.id = w.plan_id
   where w.business_id = current_business_id()
$$;
revoke all on function billing_own_plan() from public;
grant execute on function billing_own_plan() to nomi_app;

-- ── The hand-off's reason: the workspace's own key, failing past its 24 hours ─────────────────────────────────────
-- 0281's two lists, with the one kind.
alter table conversation_signals drop constraint if exists conversation_signals_kind_check;
alter table conversation_signals add constraint conversation_signals_kind_check
  check (kind in (
    'human_requested','complaint','repeated_ambiguity',
    'low_confidence_image','high_value','customization_requested',
    'logistics_discussed','moq_accepted','price_acknowledged',
    'audio_unheard','media_unreadable','unlisted_number','email_reply','email_unconfirmed',
    'assistant_stopped','ops_silenced','deletion_requested','not_answered','price_to_owner',
    'allowance_used','stock_asked','billing_lapsed','plan_limit','provider_billing','opted_out',
    'language_not_reviewed','maybe_confirmation','address_unwritten','language_held','procedure_handoff',
    'billing_trial_over','order_status_unknown','reply_limit','reply_limit_idle','own_key_failed'));

alter table escalation_events drop constraint if exists escalation_events_trigger_reason_check;
alter table escalation_events add constraint escalation_events_trigger_reason_check
  check (trigger_reason in (
    'high_value','unclear_product','customization','complex_negotiation',
    'repeated_ambiguity','client_request','logistics_payment','manual',
    'low_confidence_image','audio_unheard','media_unreadable','unlisted_number','email_reply','email_unconfirmed',
    'assistant_stopped','ops_silenced','deletion_requested','not_answered','price_to_owner',
    'allowance_used','stock_asked','billing_lapsed','plan_limit','provider_billing','opted_out',
    'language_not_reviewed','maybe_confirmation','address_unwritten','language_held','procedure_handoff',
    'billing_trial_over','order_status_unknown','reply_limit','reply_limit_idle','own_key_failed'));

-- ── The erasure contract: one more table, no customer in it ─────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0285()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0285;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0285()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['model_keys']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0285() from public;

insert into _migrations (version, name) values (285, 'own_model_key')
  on conflict (version) do nothing;
