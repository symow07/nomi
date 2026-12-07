-- ---------------------------------------------------------------------------
-- 0255 — THE ASSISTANT IN THE BUSINESS'S OWN STAFF GROUPS (Block G, G1–G5; the owner's decisions of 2026-11-29 and
-- 2026-12-04; the spec "Contact merging and the assistant in staff groups").
--
-- A staff group on Telegram is linked to ONE workspace by a one-time code the owner makes in Settings → Team groups
-- and a team member types in the group. Nomi's one Telegram bot (the owner's choice, 2026-12-04) is tagged there; it
-- answers signed with the workspace's assistant name, only when tagged or replied to, and only what everyone in the
-- group may see. Nothing a group says is kept outside a notes session someone starts; a session keeps the recap only
-- (its lines are deleted when the recap is written, the owner's decision 4). A write (a calendar entry, a reminder, a
-- reply for a customer) waits for a matched team member's yes (decision 5).
--
--   team_groups         one per linked group: its access level ('public' until the owner raises it to 'team') and
--                       whether money questions are on for it (off by default).
--   team_group_codes    one-time codes, kept as their SHA-256 only: a group's link code, or one member's own code.
--   team_group_members  the people the bot has met in a group, each matched to a person of the workspace or a guest.
--   team_note_sessions  a notes session: who started it, when it ends (3 hours at most), and its recap.
--   team_note_lines     a session's messages while it runs; deleted, by `team_notes_forget`, once the recap is kept.
--   team_group_writes   a write asked for in a group, waiting for a yes, then done or declined; a reminder's time.
--   team_group_events   every link, unlink, access change, match, session, recap and write, with who asked.
--
-- Before any workspace is known (the webhook), two narrow definer functions answer: which workspace a chat is
-- linked to (`team_group_route`) and whether a link code links it (`team_group_link`). Everything else runs in the
-- workspace's own transaction under its row rules. The app role deletes nothing here.
-- ---------------------------------------------------------------------------

create table if not exists team_groups (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  platform     text not null check (platform in ('telegram')),
  chat_id      text not null check (chat_id ~ '^-?[0-9]{1,20}$'),
  title        text check (char_length(title) <= 200),
  access       text not null default 'public' check (access in ('public', 'team')),
  money        boolean not null default false,
  linked_by    text not null check (char_length(linked_by) between 1 and 120),
  linked_at    timestamptz not null default now(),
  unlinked_at  timestamptz,
  unlinked_by  text check (char_length(unlinked_by) <= 120)
);
-- A chat answers to one workspace at a time.
create unique index if not exists team_groups_one_live on team_groups (platform, chat_id) where unlinked_at is null;
create index if not exists team_groups_business on team_groups (business_id, linked_at desc);

create table if not exists team_group_codes (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  purpose      text not null check (purpose in ('group', 'member')),
  person_id    uuid references people(id),
  code_hash    text not null unique check (code_hash ~ '^[0-9a-f]{64}$'),
  created_by   text not null check (char_length(created_by) between 1 and 120),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null,
  used_at      timestamptz,
  used_in      uuid references team_groups(id),
  constraint team_group_codes_member check ((purpose = 'member') = (person_id is not null))
);
create index if not exists team_group_codes_business on team_group_codes (business_id, created_at desc);

create table if not exists team_group_members (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references businesses(id) on delete cascade,
  group_id          uuid not null references team_groups(id) on delete cascade,
  platform_user_id  text not null check (platform_user_id ~ '^[0-9]{1,20}$'),
  display_name      text not null check (char_length(display_name) between 1 and 120),
  person_id         uuid references people(id),
  trusted           boolean not null default false,
  first_seen_at     timestamptz not null default now(),
  matched_at        timestamptz,
  matched_by        text check (char_length(matched_by) <= 120),
  unique (group_id, platform_user_id),
  -- Only a matched member can be trusted (their own requests apply directly).
  constraint team_group_members_trust check (not trusted or person_id is not null)
);

create table if not exists team_note_sessions (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  group_id     uuid not null references team_groups(id) on delete cascade,
  started_by   uuid not null references team_group_members(id),
  started_at   timestamptz not null default now(),
  ends_at      timestamptz not null,
  ended_at     timestamptz,
  ended_by     text check (char_length(ended_by) <= 120),
  recap        text check (char_length(recap) <= 4000),
  -- true: the recap passed the check against the session's lines; false: the lines themselves are the recap.
  recap_phrased boolean,
  line_count   integer not null default 0,
  constraint team_note_sessions_three_hours check (ends_at <= started_at + interval '3 hours' and ends_at > started_at)
);
create unique index if not exists team_note_sessions_one_open on team_note_sessions (group_id) where ended_at is null;
create index if not exists team_note_sessions_due on team_note_sessions (ends_at) where ended_at is null;

create table if not exists team_note_lines (
  id           bigserial primary key,
  business_id  uuid not null references businesses(id) on delete cascade,
  session_id   uuid not null references team_note_sessions(id) on delete cascade,
  speaker      text not null check (char_length(speaker) between 1 and 120),
  body         text not null check (char_length(body) between 1 and 4096),
  said_at      timestamptz not null default now()
);
create index if not exists team_note_lines_session on team_note_lines (session_id, id);

create table if not exists team_group_writes (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  group_id     uuid not null references team_groups(id) on delete cascade,
  kind         text not null check (kind in ('calendar', 'reminder', 'draft')),
  -- What will be written, exactly as it will be written (the title and time, or the reply's words and for whom).
  payload      jsonb not null,
  -- A reply for a customer: their conversation, so the write goes with them when they are erased (null otherwise).
  conversation_id uuid references conversations(id) on delete cascade,
  summary      text not null check (char_length(summary) between 1 and 600),
  asked_by     uuid not null references team_group_members(id),
  state        text not null default 'waiting' check (state in ('waiting', 'done', 'declined', 'expired')),
  decided_by   uuid references team_group_members(id),
  decided_at   timestamptz,
  -- What the yes made: the calendar entry's id, or the conversation whose reply box holds the words.
  made_ref     text,
  remind_at    timestamptz,
  reminded_at  timestamptz,
  created_at   timestamptz not null default now(),
  constraint team_group_writes_decided check ((state = 'waiting') = (decided_at is null)),
  constraint team_group_writes_remind check ((kind = 'reminder') = (remind_at is not null)),
  constraint team_group_writes_draft check ((kind = 'draft') = (conversation_id is not null))
);
create index if not exists team_group_writes_waiting on team_group_writes (group_id, created_at desc) where state = 'waiting';
create index if not exists team_group_writes_reminders on team_group_writes (remind_at) where kind = 'reminder' and state = 'done' and reminded_at is null;

create table if not exists team_group_events (
  id           bigserial primary key,
  business_id  uuid not null references businesses(id) on delete cascade,
  group_id     uuid references team_groups(id) on delete cascade,
  kind         text not null check (kind in ('linked', 'unlinked', 'access', 'money', 'matched', 'unmatched', 'trusted',
                                             'session_started', 'session_ended', 'recap', 'write_asked', 'write_done',
                                             'write_declined', 'answered', 'refused', 'code_made')),
  actor        text not null check (char_length(actor) between 1 and 120),
  detail       jsonb not null default '{}'::jsonb,
  at           timestamptz not null default now()
);
create index if not exists team_group_events_group on team_group_events (business_id, group_id, at desc);

comment on table team_groups is '0255: a staff group linked to a workspace; the assistant answers there only when tagged, at the group''s access level.';
comment on table team_note_lines is '0255: a notes session''s messages while it runs; deleted by team_notes_forget once the recap is kept (the owner''s decision 4).';

do $$
declare t text;
begin
  foreach t in array array['team_groups', 'team_group_codes', 'team_group_members', 'team_note_sessions', 'team_note_lines',
                           'team_group_writes', 'team_group_events'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_tenant', t);
    execute format('create policy %I on %I for all to nomi_app using (business_id = current_business_id()) '
                   'with check (business_id = current_business_id())', t || '_tenant', t);
    execute format('drop policy if exists not_for_accountants on %I', t);
    execute format('create policy not_for_accountants on %I as restrictive for all '
                   'using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()))', t);
    execute format('grant select, insert, update on %I to nomi_app', t);
    execute format('revoke delete, truncate on %I from nomi_app', t);
  end loop;
end $$;
grant usage on sequence team_note_lines_id_seq to nomi_app;
grant usage on sequence team_group_events_id_seq to nomi_app;

-- ── Before any workspace is known ──────────────────────────────────────────────────────────────────────────────────
-- Which workspace a chat is linked to, and its open notes session if any. Nothing else about the workspace.
create or replace function team_group_route(p_platform text, p_chat text)
  returns table (business_id uuid, group_id uuid, session_id uuid)
  language sql stable security definer set search_path = public, pg_temp as $$
  select g.business_id, g.id, s.id
    from team_groups g
    left join team_note_sessions s on s.group_id = g.id and s.ended_at is null and s.ends_at > now()
   where g.platform = p_platform and g.chat_id = p_chat and g.unlinked_at is null
   limit 1
$$;
revoke all on function team_group_route(text, text) from public;
grant execute on function team_group_route(text, text) to nomi_app;

-- A group's link code, typed in a chat that is not linked: used once, within its hour, for its own workspace.
-- Answers the workspace it linked, or null (no such code, used, expired, or the chat is linked already).
-- `p_now` may only make a code expire sooner (the later of it and the database's clock): a caller's clock in tests.
create or replace function team_group_link(p_platform text, p_chat text, p_title text, p_code_hash text, p_by text, p_now timestamptz default now())
  returns uuid
  language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_code team_group_codes%rowtype;
  v_group uuid;
begin
  if p_platform is distinct from 'telegram' or p_chat !~ '^-?[0-9]{1,20}$' or p_code_hash !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  if exists (select 1 from team_groups where platform = p_platform and chat_id = p_chat and unlinked_at is null) then
    return null;
  end if;
  select * into v_code from team_group_codes
   where code_hash = p_code_hash and purpose = 'group' and used_at is null and expires_at > greatest(now(), p_now)
   for update;
  if not found then return null; end if;
  insert into team_groups (business_id, platform, chat_id, title, linked_by)
  values (v_code.business_id, p_platform, p_chat, left(nullif(btrim(coalesce(p_title, '')), ''), 200),
          left(coalesce(nullif(btrim(p_by), ''), 'group'), 120))
  returning id into v_group;
  update team_group_codes set used_at = now(), used_in = v_group where id = v_code.id;
  insert into team_group_events (business_id, group_id, kind, actor, detail)
  values (v_code.business_id, v_group, 'linked', left(coalesce(nullif(btrim(p_by), ''), 'group'), 120),
          jsonb_build_object('code_made_by', v_code.created_by));
  return v_code.business_id;
end $$;
revoke all on function team_group_link(text, text, text, text, text, timestamptz) from public;
grant execute on function team_group_link(text, text, text, text, text, timestamptz) to nomi_app;

-- The workspaces with something due: a notes session past its end, or a reminder whose time has come.
create or replace function team_group_due(p_now timestamptz default now()) returns setof uuid
  language sql stable security definer set search_path = public, pg_temp as $$
  select business_id from team_note_sessions where ended_at is null and ends_at <= greatest(now(), p_now)
  union
  select business_id from team_group_writes where kind = 'reminder' and state = 'done' and reminded_at is null and remind_at <= greatest(now(), p_now)
$$;
revoke all on function team_group_due(timestamptz) from public;
grant execute on function team_group_due(timestamptz) to nomi_app;

-- A session's lines, deleted once its recap is kept (decision 4: the recap only). Only an ended session's, and only
-- in the transaction's own workspace.
create or replace function team_notes_forget(p_session uuid) returns integer
  language plpgsql volatile security definer set search_path = public, pg_temp as $$
declare
  v_business uuid := current_business_id();
  v_gone integer;
begin
  if v_business is null then
    raise exception 'no workspace in this transaction' using errcode = '42501';
  end if;
  if not exists (select 1 from team_note_sessions where id = p_session and business_id = v_business and ended_at is not null) then
    return 0;
  end if;
  delete from team_note_lines where session_id = p_session and business_id = v_business;
  get diagnostics v_gone = row_count;
  return v_gone;
end $$;
revoke all on function team_notes_forget(uuid) from public;
grant execute on function team_notes_forget(uuid) to nomi_app;

-- ── Erasure: rename and wrap, as 0250 does ────────────────────────────────────────────────────────────────────────
-- The team's groups, codes, members, notes, recaps and history are the team's own: unrelated to any one customer.
-- A reply for a customer asked in a group names them and holds words for them: it goes with them.
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0255()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0255;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0255()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0255;
  end if;
  if to_regprocedure('erase_customer_rows_before_0255(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0255;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0255()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['team_groups', 'team_group_codes', 'team_group_members', 'team_note_sessions', 'team_note_lines',
                      'team_group_events']) t
  union all select 'team_group_writes', 'erase', null::text[], null::text[], null::text[], null::text
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0255() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0255()
  union all select 'team_group_writes', 'conversation_id', 'conversations', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0255() from public;

-- erase_customer_rows, wrapped: a reply for them asked in a group goes first (their conversations are still there to
-- find it by), counted under 'erased'.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_writes bigint;
begin
  delete from team_group_writes w using conversations c
   where w.business_id = p_business and c.id = w.conversation_id
     and c.business_id = p_business and c.client_id = p_client;
  get diagnostics v_writes = row_count;
  v_counts := erase_customer_rows_before_0255(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{erased}',
    erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'team_group_writes', v_writes));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0255(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (255, 'team_groups')
  on conflict (version) do nothing;
