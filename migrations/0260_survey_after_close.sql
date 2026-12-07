-- ---------------------------------------------------------------------------
-- 0260 — HOW DID WE DO? ALSO AFTER A CONVERSATION IS CLOSED (jury fix K4; DESK-26, DESK-M9).
--
-- 0202 asks one question after an order the owner confirmed. A support conversation has no order: the customer who
-- asked about a delivery, a refund or a shade is never asked how it went. Now the question may also be asked when
-- someone marks a conversation done — its own switch (`businesses.surveys_after_close`, off), its own sentence
-- (src/core/conversation/survey.ts, sent in a language only once a reader signed it), at most once a month per
-- customer, and in the same free window as 0202's (chat, inside the customer's own 24 hours).
--
--   · survey_asks.trigger — what the question follows: 'order' (0202's) or 'closed'. It never changes.
--   · An order is asked about once per conversation, as before; a conversation may be closed, reopened and closed
--     again, so 'closed' asks are not unique per conversation (the month's limit is the sweep's, by customer).
-- ---------------------------------------------------------------------------

alter table businesses add column if not exists surveys_after_close boolean not null default false;

alter table survey_asks add column if not exists trigger text not null default 'order';
alter table survey_asks drop constraint if exists survey_asks_trigger_known;
alter table survey_asks add constraint survey_asks_trigger_known check (trigger in ('order', 'closed'));

alter table survey_asks drop constraint if exists survey_asks_once;
create unique index if not exists survey_asks_once_per_order on survey_asks (conversation_id) where trigger = 'order';
create index if not exists survey_asks_closed_client on survey_asks (client_id, created_at) where trigger = 'closed';

-- survey_asks_rules, re-made from its latest definition (0202), with the trigger among what never changes.
create or replace function survey_asks_rules() returns trigger
  language plpgsql set search_path = public, pg_temp as $$
begin
  if new.business_id <> old.business_id or new.client_id <> old.client_id or new.conversation_id <> old.conversation_id
     or new.due_at <> old.due_at or new.created_at <> old.created_at or new.trigger <> old.trigger then
    raise exception 'surveys: what was asked of whom never changes' using errcode = 'NS001';
  end if;
  if not (old.state = new.state or (old.state = 'due' and new.state in ('sent', 'skipped')) or (old.state = 'sent' and new.state = 'answered')) then
    raise exception 'surveys: % cannot become %', old.state, new.state using errcode = 'NS002';
  end if;
  if old.state in ('sent', 'answered') and (new.outbound_id is distinct from old.outbound_id or new.asked_at is distinct from old.asked_at
     or new.language is distinct from old.language) then
    raise exception 'surveys: what was sent never changes' using errcode = 'NS001';
  end if;
  if old.state = 'answered' and (new.score is distinct from old.score or new.answer_text is distinct from old.answer_text
     or new.answered_at is distinct from old.answered_at or new.answer_message_id is distinct from old.answer_message_id) then
    raise exception 'surveys: an answer is given once' using errcode = 'NS003';
  end if;
  return new;
end $$;

insert into _migrations (version, name) values (260, 'survey_after_close')
  on conflict (version) do nothing;
