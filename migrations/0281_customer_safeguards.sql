-- =============================================================================
-- 0281 · A CUSTOMER WHO IS NOT HERE TO BUY DOES NOT BURN THE BUSINESS'S DAY (rule 176; the owner, 2026-12-14: "there
-- are some people who can be just using it to just burn our tokens for nothing. Nomi needs to read the situation …
-- reply politely and try to stop the conversation. Otherwise, it doesn't answer anymore.")
--
-- The owner's three picks (2026-12-14 14:02 UTC): quiet for 24 hours, then one fresh chance; 30 replies a day to one
-- customer; a customer closed for not being about the business is not one of the plan's customers.
--
--   conversation_state.off_topic_strikes   messages in a row the analyser read as not about the business (off topic,
--                                          a prank, abuse). The first is steered back to what the shop sells; the
--                                          second (or the first abusive one) is closed politely. A message about the
--                                          business puts it back to 0.
--   conversation_state.quiet_until         after the polite close, the assistant does not answer until then: each
--                                          message is recorded and held, no model is asked, nobody is alerted.
--   conversation_state.quiet_why           which reading closed it: 'off_topic', 'prank' or 'abusive'.
--
--   customer_reply_hold(conversation)      asked before any model, while the assistant holds the conversation:
--                                          'quiet' while quiet_until is ahead; else, at 30 replies since the later of
--                                          a day ago and the last hand-back, 'reply_limit' when most of what the
--                                          analyser read in that time was about the business, 'reply_limit_idle'
--                                          when it was not. Both hand the conversation to a person, who either
--                                          answers or hands it back (which starts the count again).
--
--   count_customer_answered()              re-made from 0263: a reply that leaves while the conversation stands on
--                                          an off-topic strike does not make the customer the month's.
--
-- Additive: an older build never reads the columns, and its saves leave them as they are.
-- =============================================================================

alter table conversation_state add column if not exists off_topic_strikes smallint not null default 0;
alter table conversation_state add column if not exists quiet_until timestamptz;
alter table conversation_state add column if not exists quiet_why text;
alter table conversation_state drop constraint if exists conversation_state_off_topic_strikes_range;
alter table conversation_state add constraint conversation_state_off_topic_strikes_range
  check (off_topic_strikes between 0 and 1000);
alter table conversation_state drop constraint if exists conversation_state_quiet_why_check;
alter table conversation_state add constraint conversation_state_quiet_why_check
  check (quiet_why is null or quiet_why in ('off_topic', 'prank', 'abusive'));

-- ── The hand-off's two reasons ───────────────────────────────────────────────────────────────────────────────────
-- 0256's two lists, with the two kinds.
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
    'billing_trial_over','order_status_unknown','reply_limit','reply_limit_idle'));

alter table escalation_events drop constraint if exists escalation_events_trigger_reason_check;
alter table escalation_events add constraint escalation_events_trigger_reason_check
  check (trigger_reason in (
    'high_value','unclear_product','customization','complex_negotiation',
    'repeated_ambiguity','client_request','logistics_payment','manual',
    'low_confidence_image','audio_unheard','media_unreadable','unlisted_number','email_reply','email_unconfirmed',
    'assistant_stopped','ops_silenced','deletion_requested','not_answered','price_to_owner',
    'allowance_used','stock_asked','billing_lapsed','plan_limit','provider_billing','opted_out',
    'language_not_reviewed','maybe_confirmation','address_unwritten','language_held','procedure_handoff',
    'billing_trial_over','order_status_unknown','reply_limit','reply_limit_idle'));

-- ── The hold, asked before any model ─────────────────────────────────────────────────────────────────────────────
-- Replies: the turns that answered with words (every answer path but silent and hand-off). The window starts a day
-- ago, or at the last hand-back to the assistant if that is later: handing it back is the person's "keep answering".
create or replace function customer_reply_hold(p_conversation uuid, p_limit integer default 30) returns text
language sql stable security invoker set search_path = public as $$
  with conv as (
    select c.id, c.assigned_to, cs.quiet_until,
           greatest(now() - interval '24 hours',
                    coalesce((select max(e.created_at) from conversation_events e
                               where e.conversation_id = c.id and e.type = 'resume_ai'), '-infinity'::timestamptz)) as since
      from conversations c join conversation_state cs on cs.conversation_id = c.id
     where c.id = p_conversation
  ), replied as (
    select t.analysis from turns t, conv
     where t.conversation_id = conv.id and t.created_at > conv.since
       and t.answer_path is not null and t.answer_path not in ('silent', 'handoff')
  )
  select case
    when conv.assigned_to is not null then null
    when conv.quiet_until is not null and conv.quiet_until > now() then 'quiet'
    when (select count(*) from replied) < p_limit then null
    when (select count(*) from replied where analysis is not null
            and coalesce(analysis->>'topic', 'business') = 'business')
         * 2 >= (select count(*) from replied where analysis is not null) then 'reply_limit'
    else 'reply_limit_idle' end
  from conv
$$;
revoke all on function customer_reply_hold(uuid, integer) from public;
grant execute on function customer_reply_hold(uuid, integer) to nomi_app;

-- ── Counted only when the reply is about the business ────────────────────────────────────────────────────────────
-- Re-made from 0263's (its latest definition): a reply that leaves while the conversation stands on an off-topic
-- strike (the steer back, the polite close) does not count the customer. Their first reply about the business does.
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
    left join conversation_state cs on cs.conversation_id = c.id
   where c.id = new.conversation_id and b.practice_of is null and cl.not_customer_at is null
     and coalesce(cs.off_topic_strikes, 0) = 0;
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

insert into _migrations (version, name) values (281, 'customer_safeguards')
  on conflict (version) do nothing;
