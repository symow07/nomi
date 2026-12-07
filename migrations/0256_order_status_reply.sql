-- 0256 — "Where is my order?" is its own kind of reply (jury fix B12; the master prompt's Q5).
--
-- The assistant already answered it from the order's own row (M46): the stage, the day the stage was set, and a
-- tracking reference if one was pasted. Until now that reply rode on whatever kind the turn happened to be (`qualify`
-- most of the time), so an owner who let the assistant greet and ask alone let it answer this alone too, without
-- deciding it. It is now a kind of its own on the autonomy ladder, `order_status`, and like every other kind it waits
-- for the owner until the owner lets it go alone. Choosing a level (waits / talks / sells) does not move it: it is
-- switched on its own, on the kinds of reply.
--
-- A missing `autonomy_policy` row is a draft (resolveMode), so no workspace needs a row written here.
--
-- When no order matches the customer, or the order's stage was last set more than N days ago, a person answers: the
-- customer hears the hand-off sentence and the owner is told why (`order_status_unknown`). N is the business's, 7 by
-- default, changed on Promises.

-- ── the kind, in the three lists that name kinds of reply ──────────────────────────────────────────────────────────
-- The checks were made inline in 0009, 0012 and 0014, so their names are Postgres's own; each is found by what it
-- says rather than by a name it may not have.
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass::text as tbl, c.conname
      from pg_constraint c
     where c.contype = 'c'
       and c.conrelid in ('autonomy_policy'::regclass, 'capability_events'::regclass, 'ops_flags'::regclass)
       and pg_get_constraintdef(c.oid) like '%capability%confirm_order%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

alter table autonomy_policy add constraint autonomy_policy_capability_check
  check (capability in ('greet','qualify','recommend','quote','negotiate','confirm_order','follow_up','order_status'));
alter table capability_events add constraint capability_events_capability_check
  check (capability in ('greet','qualify','recommend','quote','negotiate','confirm_order','follow_up','order_status'));
alter table ops_flags add constraint ops_flags_capability_check
  check (capability is null
         or capability in ('greet','qualify','recommend','quote','negotiate','confirm_order','follow_up','order_status'));

-- ── the business's "stale order" days ──────────────────────────────────────────────────────────────────────────────
alter table businesses add column if not exists order_stale_days integer not null default 7;
alter table businesses drop constraint if exists businesses_order_stale_days_range;
alter table businesses add constraint businesses_order_stale_days_range check (order_stale_days between 1 and 90);

-- ── the hand-off's own reason ──────────────────────────────────────────────────────────────────────────────────────
-- 0240's two lists, with the one kind.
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
    'billing_trial_over','order_status_unknown'));

alter table escalation_events drop constraint if exists escalation_events_trigger_reason_check;
alter table escalation_events add constraint escalation_events_trigger_reason_check
  check (trigger_reason in (
    'high_value','unclear_product','customization','complex_negotiation',
    'repeated_ambiguity','client_request','logistics_payment','manual',
    'low_confidence_image','audio_unheard','media_unreadable','unlisted_number','email_reply','email_unconfirmed',
    'assistant_stopped','ops_silenced','deletion_requested','not_answered','price_to_owner',
    'allowance_used','stock_asked','billing_lapsed','plan_limit','provider_billing','opted_out',
    'language_not_reviewed','maybe_confirmation','address_unwritten','language_held','procedure_handoff',
    'billing_trial_over','order_status_unknown'));

insert into _migrations (version, name) values (256, 'order_status_reply')
  on conflict (version) do nothing;
