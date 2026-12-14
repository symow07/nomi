-- ---------------------------------------------------------------------------
-- 0279 — WHO SEES WHAT (rule 174; the owner, 2026-12-12: "a member sees only the customers assigned to them, if
-- set", and the unassigned ones too).
--
-- A workspace says what a member of the team sees: everyone's customers (the default, as before), or only the
-- customers they hold plus the ones no person holds yet (waiting for anyone, or answered by the assistant). The owner
-- and team leads always see everyone; an accountant still sees nothing of the sales side (0177).
--
-- The database says so, not each page: every table under row security that names a customer or a conversation gets
-- RESTRICTIVE policies for reading, changing and removing a row (the app's role removes none today; the third is
-- there for the day it does). Inserting is never held, so a member who hands a
-- conversation to someone else can still write the event that says so. Outside a signed-in request no viewer is set
-- (the worker, the webhooks, the tools), and nothing changes there.
--
-- Left out, each for a reason (tests/integration/who-sees-what.test.ts holds the list, and fails on a new table that
-- names a customer and is on neither side):
--   · answer_bank — what the assistant learned is the workspace's knowledge, not a customer's record;
--   · customers_answered — the plan's count, which counts every customer whoever holds them;
--   · parties, invoice_reminders, invoice_sends — the books, closed to the team already (0201).
-- ---------------------------------------------------------------------------

alter table businesses add column if not exists team_sees text not null default 'everyone';
alter table businesses add constraint businesses_team_sees_check check (team_sees in ('everyone', 'assigned'));

-- A customer's conversations, all of them (the active-only index does not answer "has any it can see").
create index if not exists conversations_client on conversations (client_id);

-- The viewer is held to their own: a member of the team (never the owner, a lead or an accountant) of a workspace
-- that says "assigned". Read from the person's own row and the workspace's, never from the request.
create or replace function viewer_restricted() returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from people p join businesses b on b.id = p.business_id
     where p.id = nullif(current_setting('app.viewer_id', true), '')::uuid
       and not p.is_owner and p.kind = 'team' and b.team_sees = 'assigned')
$$;
revoke all on function viewer_restricted() from public;
grant execute on function viewer_restricted() to nomi_app;

-- A conversation the viewer may see: one they hold, or one no person holds (the assistant's, or waiting for anyone).
-- A row with no conversation is not held by this test. `app.handing_away` is the one conversation a member is handing
-- to someone else in this transaction (src/conversations/takeover.ts): Postgres reads the changed row back through
-- the reading policy, and without it the hand-off would be refused at the moment it leaves them.
create or replace function viewer_sees_conversation(cid uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select cid is null or exists (
    select 1 from conversations c
     where c.id = cid
       and (c.assigned_to is null or c.assigned_to = 'unclaimed'
            or c.assigned_to = nullif(current_setting('app.viewer_id', true), '')
            or c.id::text = current_setting('app.handing_away', true)))
$$;
revoke all on function viewer_sees_conversation(uuid) from public;
grant execute on function viewer_sees_conversation(uuid) to nomi_app;

-- A customer the viewer may see: one with a conversation they may see, or one with no conversation yet (a contact
-- typed in or imported belongs to nobody).
create or replace function viewer_sees_client(clid uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select clid is null
      or not exists (select 1 from conversations c where c.client_id = clid)
      or exists (
        select 1 from conversations c
         where c.client_id = clid
           and (c.assigned_to is null or c.assigned_to = 'unclaimed'
                or c.assigned_to = nullif(current_setting('app.viewer_id', true), '')))
$$;
revoke all on function viewer_sees_client(uuid) from public;
grant execute on function viewer_sees_client(uuid) to nomi_app;

do $$
declare
  t text;
  test text;
  has_conv boolean;
  has_client boolean;
  left_out constant text[] := array['answer_bank', 'customers_answered', 'parties', 'invoice_reminders',
                                    'invoice_sends'];
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity and c.relname <> all (left_out)
       and (c.relname in ('conversations', 'clients') or exists (
         select 1 from pg_attribute a where a.attrelid = c.oid and not a.attisdropped
            and a.attname in ('conversation_id', 'client_id', 'client_a')))
     order by c.relname
  loop
    if t = 'conversations' then
      test := 'c_assigned';
    elsif t = 'clients' then
      test := 'viewer_sees_client(id)';
    else
      select exists (select 1 from pg_attribute where attrelid = t::regclass and attname = 'conversation_id' and not attisdropped)
        into has_conv;
      select exists (select 1 from pg_attribute where attrelid = t::regclass and attname = 'client_id' and not attisdropped)
        into has_client;
      if t in ('person_events', 'person_suggestions') then
        test := 'viewer_sees_client(client_a) and viewer_sees_client(client_b)';
      elsif has_conv and has_client then
        test := 'viewer_sees_conversation(conversation_id) and viewer_sees_client(client_id)';
      elsif has_conv then
        test := 'viewer_sees_conversation(conversation_id)';
      else
        test := 'viewer_sees_client(client_id)';
      end if;
    end if;
    if test = 'c_assigned' then
      test := 'assigned_to is null or assigned_to = ''unclaimed'' '
              'or assigned_to = nullif(current_setting(''app.viewer_id'', true), '''') '
              'or id::text = current_setting(''app.handing_away'', true)';
    end if;
    test := format('(select not viewer_restricted()) or (%s)', test);
    execute format('create policy assigned_only_read on %I as restrictive for select using (%s)', t, test);
    -- WITH CHECK true: a member may hand what they hold to someone else, and then no longer see it.
    execute format('create policy assigned_only_change on %I as restrictive for update using (%s) with check (true)', t, test);
    execute format('create policy assigned_only_remove on %I as restrictive for delete using (%s)', t, test);
  end loop;
end $$;

insert into _migrations (version, name) values (279, 'who_sees_what')
  on conflict (version) do nothing;
