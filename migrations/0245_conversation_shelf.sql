-- ---------------------------------------------------------------------------
-- 0245 — A CONVERSATION SET ASIDE, AND STAFF NOTES WITH A NAME (the owner, 2026-12-01).
--
-- "Snooze" puts a conversation out of the Inbox until a time the person picks; "Done" puts it out until the customer
-- writes again. Neither is the conversation's own end (`closed_at`, an order confirmed): a customer's next message
-- brings either back, and it is READ, never cleared, by comparing these times with the customer's newest message.
-- So nothing on the path that receives or sends a message writes here.
--
-- Three nullable columns on the conversation: erased with it, and no decision of their own in the customer erasure
-- (they say nothing about the customer).
--
-- Notes: `conversation_notes` has existed since 0008 with nothing writing to it. It gains who wrote the note, as the
-- person's id and their name at the time. Its erasure and the customer's copy already cover it (0126).
-- ---------------------------------------------------------------------------

alter table conversations
  add column if not exists snoozed_at    timestamptz,
  add column if not exists snoozed_until timestamptz,
  add column if not exists done_at       timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversations_snooze_whole') then
    alter table conversations add constraint conversations_snooze_whole
      check ((snoozed_at is null) = (snoozed_until is null));
  end if;
end $$;

-- Setting a conversation aside is not activity in it (0223's reason: `updated_at` is how a Meta echo finds the
-- customer's latest conversation).
drop trigger if exists trg_conversations_updated_at on conversations;
create trigger trg_conversations_updated_at
  before update on conversations
  for each row
  when (new.owner_opened_at is not distinct from old.owner_opened_at
        and new.snoozed_until is not distinct from old.snoozed_until
        and new.done_at is not distinct from old.done_at)
  execute function set_updated_at();

alter table conversation_notes
  add column if not exists written_by   text,
  add column if not exists written_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'conversation_notes_length') then
    alter table conversation_notes add constraint conversation_notes_length
      check (length(btrim(note)) between 1 and 2000) not valid;
  end if;
end $$;

insert into _migrations (version, name) values (245, 'conversation_shelf')
  on conflict (version) do nothing;
