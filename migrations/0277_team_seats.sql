-- ---------------------------------------------------------------------------
-- 0277 — TEAM SEATS (rule 172; the owner, 2026-12-12: "every team member gets a seat … each one of them has a
-- profile").
--
-- A person on the team gets a seat: a page of their own on Team with what they did, and a short profile they write
-- themselves. The profile is three things, all optional:
--
--   · `title`      — what they do here, in their words ("Sales", "Orders and returns"), at most 60 characters;
--   · `languages`  — the languages they answer customers in, as they write them, at most 120 characters;
--   · a photo      — one JPEG or PNG, at most 1 MB, kept in the row like the invoice logo (0275).
--
-- Who did what is not new: replies, draft decisions, take-overs, hand-overs and notes already name their person. The
-- one act that did not is closing a conversation (Done, 0245); from this release the app records it as an event
-- (`marked_done`, with its actor), which needs no change here.
--
-- Archiving a person (0146) forgets what identifies them: their photo, title and languages go with the code and the
-- alert channel. Their NAME stays beside what they did, as before.
-- ---------------------------------------------------------------------------

alter table people
  add column if not exists title       text check (title is null or length(btrim(title)) between 1 and 60),
  add column if not exists languages   text check (languages is null or length(btrim(languages)) between 1 and 120),
  add column if not exists photo_type  text check (photo_type is null or photo_type in ('image/jpeg', 'image/png')),
  add column if not exists photo_bytes bytea check (photo_bytes is null or octet_length(photo_bytes) between 1 and 1048576),
  add column if not exists photo_at    timestamptz;

alter table people drop constraint if exists people_photo_whole;
alter table people add constraint people_photo_whole
  check ((photo_type is null) = (photo_bytes is null) and (photo_bytes is null) = (photo_at is null));

-- Re-made from 0146: what identifies a removed person is forgotten when they are archived, the profile too.
create or replace function people_archived_forget() returns trigger
language plpgsql as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    new.code_hash := null;
    new.last_seen_at := null;
    new.alert_channel := null;
    new.title := null;
    new.languages := null;
    new.photo_type := null;
    new.photo_bytes := null;
    new.photo_at := null;
  end if;
  return new;
end $$;

-- People already archived keep nothing of a profile (none can exist yet; said for the record).
update people set title = null, languages = null, photo_type = null, photo_bytes = null, photo_at = null
 where archived_at is not null and (title is not null or languages is not null or photo_bytes is not null);

insert into _migrations (version, name) values (277, 'team_seats')
  on conflict (version) do nothing;
