-- ---------------------------------------------------------------------------
-- 0282 — THE TEAM TALKS TO ITSELF (rules 177 and 178; the owner, 2026-12-12: "build team chat too, with
-- @mentions"; 2026-12-14: "proceed with all the remaining blocks").
--
--   · team_mentions — a person named with @ in a conversation's note or in a team message: who, by whom, about which
--     customer, and when they saw it. My desk lists them; the rail counts the unseen.
--   · team_messages — what the team writes to each other: the Everyone room, or two people alone ('dm:<a>:<b>', the
--     two ids in order). A message may carry one customer as a card (its conversation), opened only by those who may
--     open that customer (the card is drawn through conversations, which rule 174 already holds).
--   · team_reads — up to when each person has read each room.
--
-- Two people's own room is theirs alone, in the database: a third person, the owner too, reads none of it. Outside a
-- signed-in request (the worker, the tools) no viewer is set and nothing is held. An accountant is kept to the books
-- here as everywhere (0177).
--
-- A customer erased takes their mentions with them, and the cards that named them become plain messages (the
-- conversation is detached; the team's own words stay theirs).
-- ---------------------------------------------------------------------------

create table if not exists team_messages (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references businesses(id) on delete cascade,
  room            text not null check (room = 'everyone' or room ~ '^dm:[0-9a-f-]{36}:[0-9a-f-]{36}$'),
  author_id       uuid not null references people(id),
  body            text not null check (length(btrim(body)) between 1 and 2000),
  conversation_id uuid references conversations(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists team_messages_room on team_messages (business_id, room, created_at desc);
create index if not exists team_messages_conversation on team_messages (conversation_id) where conversation_id is not null;

create table if not exists team_mentions (
  id              uuid primary key default gen_random_uuid(),
  business_id     uuid not null references businesses(id) on delete cascade,
  person_id       uuid not null references people(id),
  by_person       text not null check (length(by_person) between 1 and 64),
  by_name         text not null check (length(btrim(by_name)) between 1 and 120),
  conversation_id uuid references conversations(id) on delete cascade,
  note_id         uuid references conversation_notes(id) on delete cascade,
  message_id      uuid references team_messages(id) on delete cascade,
  excerpt         text not null check (length(excerpt) between 1 and 300),
  created_at      timestamptz not null default now(),
  seen_at         timestamptz,
  check ((note_id is null) <> (message_id is null))
);
create index if not exists team_mentions_for on team_mentions (business_id, person_id, created_at desc);
create index if not exists team_mentions_unseen on team_mentions (person_id) where seen_at is null;
create index if not exists team_mentions_conversation on team_mentions (conversation_id) where conversation_id is not null;

create table if not exists team_reads (
  business_id uuid not null references businesses(id) on delete cascade,
  person_id   uuid not null references people(id),
  room        text not null check (room = 'everyone' or room ~ '^dm:[0-9a-f-]{36}:[0-9a-f-]{36}$'),
  read_at     timestamptz not null default now(),
  primary key (business_id, person_id, room)
);

do $$
declare t text;
begin
  foreach t in array array['team_messages', 'team_mentions', 'team_reads'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_tenant', t);
    execute format('create policy %I on %I for all to nomi_app using (business_id = current_business_id()) '
                   'with check (business_id = current_business_id())', t || '_tenant', t);
    execute format('drop policy if exists not_for_accountants on %I', t);
    execute format('create policy not_for_accountants on %I as restrictive for all '
                   'using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()))', t);
    -- Nothing written to the team is edited or taken back: no update but the two marks below, no delete.
    execute format('revoke update, delete, truncate on %I from nomi_app', t);
  end loop;
end $$;
grant select, insert on team_messages to nomi_app;
grant select, insert on team_mentions to nomi_app;
grant update (seen_at) on team_mentions to nomi_app;
grant select, insert on team_reads to nomi_app;
grant update (read_at) on team_reads to nomi_app;

-- Two people's room is theirs: read and written only by the two of them (and by no viewer at all, outside a request).
create policy team_messages_private on team_messages as restrictive for all
  using (room = 'everyone' or nullif(current_setting('app.viewer_id', true), '') is null
         or position(current_setting('app.viewer_id', true) in room) > 0)
  with check (room = 'everyone' or nullif(current_setting('app.viewer_id', true), '') is null
              or position(current_setting('app.viewer_id', true) in room) > 0);
-- A mention is for the person named and the one who named them.
create policy team_mentions_own on team_mentions as restrictive for all
  using (nullif(current_setting('app.viewer_id', true), '') is null
         or person_id::text = current_setting('app.viewer_id', true) or by_person = current_setting('app.viewer_id', true))
  with check (true);
-- What each person has read is their own.
create policy team_reads_own on team_reads as restrictive for all
  using (nullif(current_setting('app.viewer_id', true), '') is null or person_id::text = current_setting('app.viewer_id', true))
  with check (nullif(current_setting('app.viewer_id', true), '') is null or person_id::text = current_setting('app.viewer_id', true));

-- Rule 174: a mention about a customer the viewer may not open is not theirs to read either. The message itself stays
-- (the team's words); only its card is held, through conversations.
create policy assigned_only_read on team_mentions as restrictive for select
  using ((select not viewer_restricted()) or (viewer_sees_conversation(conversation_id)));
create policy assigned_only_change on team_mentions as restrictive for update
  using ((select not viewer_restricted()) or (viewer_sees_conversation(conversation_id))) with check (true);
create policy assigned_only_remove on team_mentions as restrictive for delete
  using ((select not viewer_restricted()) or (viewer_sees_conversation(conversation_id)));

-- ── The erasure contract: mentions go with the customer; a card is detached from them ───────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0282()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0282;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0282()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0282;
  end if;
  if to_regprocedure('erase_customer_rows_before_0282(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0282;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0282()
  union all select 'team_mentions', 'erase', null::text[], null::text[], null::text[], null::text
  union all select 'team_messages', 'detach', null::text[], null::text[], array['conversation_id'], null::text
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['team_reads']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0282() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0282()
  union all select 'team_mentions', 'conversation_id', 'conversations', 'id'
  union all select 'team_messages', 'conversation_id', 'conversations', 'id'
  union all select 'team_mentions', 'note_id', 'conversation_notes', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0282() from public;

create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_mentions bigint;
  v_cards bigint;
begin
  delete from team_mentions m using conversations c
   where m.business_id = p_business and c.id = m.conversation_id
     and c.business_id = p_business and c.client_id = p_client;
  get diagnostics v_mentions = row_count;
  update team_messages t set conversation_id = null from conversations c
   where t.business_id = p_business and c.id = t.conversation_id
     and c.business_id = p_business and c.client_id = p_client;
  get diagnostics v_cards = row_count;
  v_counts := erase_customer_rows_before_0282(p_business, p_client, p_request, p_restored);
  v_counts := jsonb_set(v_counts, '{erased}', erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'team_mentions', v_mentions));
  return jsonb_set(v_counts, '{changed}', erasure_add(coalesce(v_counts -> 'changed', '{}'::jsonb), 'team_messages', v_cards));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0282(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (282, 'team_talk')
  on conflict (version) do nothing;
