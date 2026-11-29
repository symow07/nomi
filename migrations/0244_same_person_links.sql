-- ---------------------------------------------------------------------------
-- 0244 — THE SAME PERSON, LINKED (Block P, P1–P2; the owner's spec of 2026-11-29).
--
-- One person who writes from WhatsApp, e-mail and Instagram is three customer rows: every channel account makes its
-- own (`ensureConversation`). The owner: merge them into one contact "without hiding important conversations or mixing
-- everything together".
--
-- A PERSON IS A GROUP OF CUSTOMER ROWS, AND NOTHING MOVES. Each row keeps its conversations, orders, labels, notes and
-- drafts exactly where they were written; each channel keeps its own thread. A link only says which rows are one
-- person, so an unlink restores precisely what was there and nothing can be lost.
--
--   · `clients.person_id` — the person's MAIN row: a row whose person_id is its own id. Every existing row is its own
--     person here, so nothing changes until a link is made. A new row is its own person (the trigger fills it).
--     The database holds the shape: a row's person names a main row of the same workspace, and a main row with
--     members cannot stop being main. It changes only inside the functions below (`nomi.person_write`).
--   · `clients.person_checked_at` — when the automatic links last looked at this row. Cleared when its phone or
--     e-mail changes, so it is looked at again.
--   · `person_events` — every link, unlink, main-row change and "not the same person", with who and on what proof.
--     Append-only for the app (it can only read).
--   · `person_suggestions` — pairs of rows that may be one person, waiting for a person to decide; and pairs decided
--     "not the same person" (dismissed), which are never linked automatically again.
--
-- HOW ROWS ARE LINKED (the owner's decision 1, 2026-11-29: "auto-link with Undo").
--   · VERIFIED, automatically: the same normalised phone or e-mail on two rows (`erasure_identity`, the deletion's
--     own normalisation) — the sweep `persons_auto_link_due` does it, recording the proof. Not when the identity is
--     held by three rows or more (a family's phone, an office address: a suggestion instead), not a pair someone said
--     is not the same person, and never past 20 rows in one person (deletion's own limit).
--   · SUGGESTED: two rows of different persons with the same full name (two words or more) on different channels.
--   · BY A PERSON: `person_link` (proof 'person').
--
-- THE SAME PERSON FOR DELETION (P2). `same_person_clients` (0139) is the one definition the deletion, the owner's page
-- and tools/erase-buyer.mjs read. From here it also reaches every row linked into the same person, so a deletion
-- request reaches an Instagram row that shares no phone with the WhatsApp row it was linked to. Its identity reach
-- is unchanged.
--
-- ERASURE. Both new tables name customers (by `client_a` / `client_b`, never `client_id`: each row names two
-- customers, and erase-buyer refuses a row reached from one buyer that names another in `client_id`). A customer's
-- events and suggestions go with them ('erase'). The erased row also leaves its person first, so a main row that is
-- erased never strands members pointing at it.
-- ---------------------------------------------------------------------------

alter table clients add column if not exists person_id uuid;
alter table clients add column if not exists person_checked_at timestamptz;
update clients set person_id = id where person_id is null;
alter table clients alter column person_id set not null;
create index if not exists clients_person on clients (person_id);
create index if not exists clients_person_unchecked on clients (created_at) where person_checked_at is null;

-- The shape of a person, held by the database.
create or replace function clients_person_shape() returns trigger
language plpgsql security definer set search_path = public, pg_temp set row_security = off as $$
begin
  if tg_op = 'INSERT' then
    -- A new row is its own person.
    if new.person_id is null or new.person_id = new.id then
      new.person_id := new.id;
      return new;
    end if;
  elsif new.person_id is not distinct from old.person_id then
    -- The phone or e-mail changed: the automatic links look at the row again.
    if new.phone is distinct from old.phone or new.email is distinct from old.email then
      new.person_checked_at := null;
    end if;
    return new;
  end if;
  if coalesce(current_setting('nomi.person_write', true), '') <> 'on' then
    raise exception 'a customer''s person changes only through person_link / person_unlink / person_set_main'
      using errcode = '42501', constraint = 'clients_person_write';
  end if;
  if new.person_id is null then
    raise exception 'a customer always belongs to a person' using errcode = '23502', constraint = 'clients_person_shape';
  end if;
  if new.person_id <> new.id and not exists (
       select 1 from clients m where m.id = new.person_id and m.business_id = new.business_id and m.person_id = m.id) then
    raise exception 'a customer''s person is a main row of its own workspace' using errcode = '23503', constraint = 'clients_person_shape';
  end if;
  if tg_op = 'UPDATE' and old.person_id = old.id and new.person_id <> new.id and exists (
       select 1 from clients o where o.person_id = old.id and o.id <> old.id) then
    raise exception 'a main row with members stays main until they have moved' using errcode = '23514', constraint = 'clients_person_shape';
  end if;
  return new;
end $$;
revoke all on function clients_person_shape() from public;
drop trigger if exists clients_person_shape on clients;
create trigger clients_person_shape before insert or update of person_id, phone, email on clients
  for each row execute function clients_person_shape();

-- The app role may not write the two columns at all (the independent test, 2026-11-29: the setting above is a
-- convention any role can set). Its UPDATE becomes a column grant on every OTHER column of clients; a later migration
-- that adds a column the app updates grants it too (tests/integration/same-person-links.test.ts holds every column but
-- these two updatable).
do $$
declare v_cols text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into v_cols
    from pg_attribute where attrelid = 'clients'::regclass and attnum > 0 and not attisdropped
     and attname not in ('person_id', 'person_checked_at');
  revoke update on clients from nomi_app;
  execute format('grant update (%s) on clients to nomi_app', v_cols);
end $$;

-- ── The two tables ──────────────────────────────────────────────────────────────────────────────────────────────
create table if not exists person_events (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  -- The row the event is about, and the other row (a link's partner, the person's previous main row).
  client_a     uuid not null references clients(id) on delete cascade,
  client_b     uuid references clients(id) on delete cascade,
  kind         text not null check (kind in ('linked', 'unlinked', 'main', 'dismissed')),
  -- Why: an exact phone or e-mail, the code the customer sent from the other account, or a person's own decision.
  proof        text check (proof is null or proof in ('same_phone', 'same_email', 'code', 'person')),
  -- Who: a person's id or the owner's sentinel; null when the automatic links did it (the proof says why).
  by_who       text check (by_who is null or length(btrim(by_who)) between 1 and 120),
  at           timestamptz not null default now(),
  constraint person_events_linked_proved check (kind <> 'linked' or proof is not null),
  constraint person_events_someone_or_proof check (by_who is not null or proof in ('same_phone', 'same_email', 'code'))
);
create index if not exists person_events_a on person_events (client_a, at);
create index if not exists person_events_b on person_events (client_b) where client_b is not null;
create index if not exists person_events_business on person_events (business_id, at);

create table if not exists person_suggestions (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  -- The pair, the smaller id first: one row per pair, whatever order it was found in.
  client_a     uuid not null references clients(id) on delete cascade,
  client_b     uuid not null references clients(id) on delete cascade,
  -- What made it a question: the same name, or a phone or e-mail too many rows share to be one person's for certain.
  -- 'code': a pair someone said is not the same person, asked again by the customer's own code (never linked by it).
  -- 'typed_*': the same address, but typed in a chat on one side: a claim, never a link by itself.
  reason       text not null check (reason in ('same_name', 'shared_phone', 'shared_email', 'typed_phone', 'typed_email', 'code', 'person')),
  state        text not null default 'open' check (state in ('open', 'linked', 'dismissed')),
  created_at   timestamptz not null default now(),
  decided_at   timestamptz,
  decided_by   text check (decided_by is null or length(btrim(decided_by)) between 1 and 120),
  -- When the pair was first said not to be the same person (or unlinked). Never cleared: such a pair is never linked
  -- automatically again, whatever proof arrives later; it can only be suggested.
  dismissed_at timestamptz,
  constraint person_suggestions_ordered check (client_a < client_b),
  constraint person_suggestions_decided check ((state = 'open') = (decided_at is null)),
  unique (client_a, client_b)
);
create index if not exists person_suggestions_b on person_suggestions (client_b);
create index if not exists person_suggestions_open on person_suggestions (business_id, created_at) where state = 'open';

do $$
declare t text;
begin
  foreach t in array array['person_events', 'person_suggestions'] loop
    execute format('alter table %I enable row level security', t);
    if not exists (select 1 from pg_policies where tablename = t and policyname = t || '_tenant') then
      execute format('create policy %I on %I for all to nomi_app using (business_id = current_business_id()) '
                     'with check (business_id = current_business_id())', t || '_tenant', t);
    end if;
    -- Read by the app; written only through the functions below.
    execute format('grant select on %I to nomi_app', t);
    execute format('revoke insert, update, delete, truncate on %I from nomi_app', t);
    execute format('drop policy if exists not_for_accountants on %I', t);
    execute format('create policy not_for_accountants on %I as restrictive for all '
                   'using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()))', t);
    -- A practice copy can reach nobody (0086).
    if not exists (select 1 from pg_trigger where tgname = t || '_practice_refuses') then
      execute format('create trigger %I before insert or update on %I for each row execute function practice_refuses()',
                     t || '_practice_refuses', t);
    end if;
  end loop;
end $$;

-- A row may point only at its own workspace's customers (0239's check, on each reference).
do $$
declare r record;
begin
  for r in select * from (values
    ('person_events', 'client_a', 'person_events_a_same_workspace'),
    ('person_events', 'client_b', 'person_events_b_same_workspace'),
    ('person_suggestions', 'client_a', 'person_suggestions_a_same_workspace'),
    ('person_suggestions', 'client_b', 'person_suggestions_b_same_workspace')
  ) v(child, col, name)
  loop
    if not exists (select 1 from pg_trigger where tgname = r.name and tgrelid = r.child::regclass) then
      execute format('create trigger %I after insert or update of business_id, %I on %I for each row '
                     'execute function tenant_ref_check(%L, %L, %L)', r.name, r.col, r.child, r.col, 'clients', r.name);
    end if;
  end loop;
end $$;

-- ── The writers ─────────────────────────────────────────────────────────────────────────────────────────────────
-- The main row of a customer's person, locked: every write below serialises on the person's main row.
create or replace function person_main_of(p_business uuid, p_client uuid) returns uuid
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare v_main uuid;
begin
  select person_id into v_main from clients where id = p_client and business_id = p_business;
  if v_main is null then
    raise exception 'no customer % in this workspace', p_client using errcode = 'NP001';
  end if;
  perform 1 from clients where id = v_main for update;
  return v_main;
end $$;
revoke all on function person_main_of(uuid, uuid) from public;

create or replace function person_size(p_main uuid) returns integer
language sql stable security definer set search_path = public set row_security = off as $$
  select count(*)::integer from clients where person_id = p_main
$$;
revoke all on function person_size(uuid) from public;

-- One pair's suggestion, decided (or recorded as decided when there was none).
create or replace function person_decide_pair(p_business uuid, p_a uuid, p_b uuid, p_state text, p_reason text, p_by text)
returns void
language sql volatile security definer set search_path = public set row_security = off as $$
  insert into person_suggestions as s (business_id, client_a, client_b, reason, state, decided_at, decided_by, dismissed_at)
  values (p_business, least(p_a, p_b), greatest(p_a, p_b), p_reason, p_state, now(), p_by,
          case when p_state = 'dismissed' then now() end)
  on conflict (client_a, client_b) do update
     set state = excluded.state, decided_at = excluded.decided_at, decided_by = excluded.decided_by,
         dismissed_at = coalesce(s.dismissed_at, excluded.dismissed_at)
$$;
revoke all on function person_decide_pair(uuid, uuid, uuid, text, text, text) from public;

-- Two customers become one person: the person with the older main row keeps it, and the other person's rows join it.
-- Returns the person's main row. Refuses past the deletion's limit (`same_person_limit`, 20).
create or replace function person_join(p_business uuid, p_a uuid, p_b uuid, p_proof text, p_by text) returns uuid
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare
  v_ma uuid; v_mb uuid; v_keep uuid; v_go uuid;
begin
  if p_a = p_b then
    raise exception 'a customer is already their own person' using errcode = 'NP002';
  end if;
  -- Both mains locked, in id order, so two links of the same pair never wait on each other in a circle.
  perform 1 from clients where id in (p_a, p_b) and business_id = p_business order by id for update;
  select person_id into v_ma from clients where id = p_a and business_id = p_business;
  select person_id into v_mb from clients where id = p_b and business_id = p_business;
  if v_ma is null or v_mb is null then
    raise exception 'both customers must be this workspace''s' using errcode = 'NP001';
  end if;
  perform 1 from clients where id in (v_ma, v_mb) order by id for update;
  if v_ma = v_mb then
    return v_ma;
  end if;
  if person_size(v_ma) + person_size(v_mb) > same_person_limit() then
    raise exception 'one person holds at most % customer records', same_person_limit() using errcode = 'NP003';
  end if;
  select id into v_keep from clients where id in (v_ma, v_mb) order by created_at, id limit 1;
  v_go := case when v_keep = v_ma then v_mb else v_ma end;
  perform set_config('nomi.person_write', 'on', true);
  update clients set person_id = v_keep where person_id = v_go and id <> v_go;
  update clients set person_id = v_keep where id = v_go;
  perform set_config('nomi.person_write', '', true);
  insert into person_events (business_id, client_a, client_b, kind, proof, by_who)
  values (p_business, p_a, p_b, 'linked', p_proof, p_by);
  update person_suggestions set state = 'linked', decided_at = now(), decided_by = coalesce(p_by, 'nomi')
   where client_a = least(p_a, p_b) and client_b = greatest(p_a, p_b) and state = 'open';
  return v_keep;
end $$;
revoke all on function person_join(uuid, uuid, uuid, text, text) from public;

-- One customer leaves their person and is their own person again. When they were its main row, the oldest of the
-- rest becomes main. Nothing written on any row moves. Without p_log (the erasure), no event and no dismissal.
create or replace function person_leave(p_business uuid, p_client uuid, p_by text, p_log boolean) returns void
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare
  v_main uuid; v_new uuid; v_rest uuid[];
begin
  v_main := person_main_of(p_business, p_client);
  v_rest := array(select id from clients where person_id = v_main and id <> p_client order by created_at, id);
  if cardinality(v_rest) = 0 then
    return;
  end if;
  perform set_config('nomi.person_write', 'on', true);
  if p_client = v_main then
    v_new := v_rest[1];
    update clients set person_id = v_new where id = v_new;
    update clients set person_id = v_new where person_id = v_main and id <> v_main and id <> v_new;
  else
    update clients set person_id = p_client where id = p_client;
  end if;
  perform set_config('nomi.person_write', '', true);
  if p_log then
    insert into person_events (business_id, client_a, client_b, kind, proof, by_who)
    values (p_business, p_client, coalesce(v_new, v_main), 'unlinked', null, p_by);
    -- "Not the same person", for every row they leave: none of these pairs is linked automatically again.
    perform person_decide_pair(p_business, p_client, r, 'dismissed', 'person', p_by) from unnest(v_rest) r;
  end if;
end $$;
revoke all on function person_leave(uuid, uuid, text, boolean) from public;

-- THE APP'S DOORS: the workspace is the transaction's (never an argument), the writer is named.
create or replace function person_check_writer(p_by text) returns uuid
language plpgsql stable security definer set search_path = public as $$
declare v_business uuid := current_business_id();
begin
  if v_business is null then
    raise exception 'no workspace in this transaction' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_by, ''))) not between 1 and 120 then
    raise exception 'say who is doing it' using errcode = 'NP004';
  end if;
  if (select viewer_is_accountant()) then
    raise exception 'an accountant reads the books and does not change customers' using errcode = '42501';
  end if;
  return v_business;
end $$;
revoke all on function person_check_writer(text) from public;

create or replace function person_link(p_a uuid, p_b uuid, p_by text) returns uuid
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  return person_join(person_check_writer(p_by), p_a, p_b, 'person', btrim(p_by));
end $$;
revoke all on function person_link(uuid, uuid, text) from public;
grant execute on function person_link(uuid, uuid, text) to nomi_app;

create or replace function person_unlink(p_client uuid, p_by text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp as $$
begin
  perform person_leave(person_check_writer(p_by), p_client, btrim(p_by), true);
end $$;
revoke all on function person_unlink(uuid, text) from public;
grant execute on function person_unlink(uuid, text) to nomi_app;

-- Which row leads the person: its name and language lead the customer's card.
create or replace function person_set_main(p_client uuid, p_by text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare v_business uuid := person_check_writer(p_by); v_main uuid;
begin
  v_main := person_main_of(v_business, p_client);
  if v_main = p_client then
    return;
  end if;
  perform set_config('nomi.person_write', 'on', true);
  update clients set person_id = p_client where id = p_client;
  update clients set person_id = p_client where person_id = v_main and id <> v_main;
  update clients set person_id = p_client where id = v_main;
  perform set_config('nomi.person_write', '', true);
  insert into person_events (business_id, client_a, client_b, kind, proof, by_who)
  values (v_business, p_client, v_main, 'main', null, btrim(p_by));
end $$;
revoke all on function person_set_main(uuid, text) from public;
grant execute on function person_set_main(uuid, text) to nomi_app;

-- "Not the same person": the suggestion closes, and the pair is never linked automatically.
create or replace function person_dismiss(p_a uuid, p_b uuid, p_by text) returns void
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare v_business uuid := person_check_writer(p_by);
begin
  if p_a = p_b or (select count(*) from clients where id in (p_a, p_b) and business_id = v_business) <> 2 then
    raise exception 'two customers of this workspace' using errcode = 'NP001';
  end if;
  perform person_decide_pair(v_business, p_a, p_b, 'dismissed', 'person', btrim(p_by));
  insert into person_events (business_id, client_a, client_b, kind, proof, by_who)
  values (v_business, p_a, p_b, 'dismissed', null, btrim(p_by));
end $$;
revoke all on function person_dismiss(uuid, uuid, text) from public;
grant execute on function person_dismiss(uuid, uuid, text) to nomi_app;

-- ── The automatic links ─────────────────────────────────────────────────────────────────────────────────────────
-- The rows that share a normalised phone or e-mail with this one, directly — 0139's identities, the deletion's own —
-- with how many rows of the business hold that identity.
-- PROVEN or only CLAIMED (the independent test, 2026-11-29): a channel's own address (the WhatsApp number a customer
-- writes from, the e-mail address mail arrives from; `client_channels`, and `clients.phone`, which is the WhatsApp
-- identity or the owner's own import) is proven. An address someone TYPED in a chat (`clients.email` set from a
-- message, `orders.client_email`) is only a claim: a stranger can type another customer's address. A pair is linked by
-- itself only when BOTH sides are proven; a claim makes a suggestion at most, so a typed address never joins a stranger
-- to a customer, nor shows the stranger their orders.
create or replace function person_identity_matches(p_business uuid, p_client uuid)
returns table (other uuid, proof text, holders integer, proven boolean)
language sql stable security definer set search_path = public set row_security = off as $$
  with ids as (
    select cc.client_id as id, cc.channel as ch, cc.channel_user_id as identity, true as proven
      from client_channels cc where cc.business_id = p_business and cc.channel in ('whatsapp', 'email')
    union all select id, 'whatsapp', phone, true from clients where business_id = p_business and phone is not null
    union all select id, 'email', email, false from clients where business_id = p_business and email is not null
    union all select client_id, 'email', client_email, false from orders
               where business_id = p_business and client_id is not null and client_email is not null
  ), norm as materialized (
    select id, ch, erasure_identity(ch, identity) as val, bool_or(proven) as proven
      from ids where erasure_identity(ch, identity) is not null group by 1, 2, 3
  ), mine as (
    select ch, val, proven from norm where id = p_client
  )
  select n.id, case when m.ch = 'whatsapp' then 'same_phone' else 'same_email' end,
         (select count(distinct n3.id)::integer from norm n3 where n3.ch = m.ch and n3.val = m.val),
         m.proven and n.proven
    from mine m join norm n on n.ch = m.ch and n.val = m.val and n.id <> p_client
    join clients c on c.id = n.id and c.business_id = p_business
$$;
revoke all on function person_identity_matches(uuid, uuid) from public;

-- A full name that two rows can share as a hint: lower case, spaces folded, two words or more, five letters or more.
create or replace function person_name_key(p_name text) returns text
language sql immutable as $$
  select case when k ~ '\S+\s+\S+' and length(k) >= 5 then k end
    from (select lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g')) as k) x
$$;

-- One row, looked at: linked to what proves it is the same person, a suggestion for what only hints at it.
create or replace function person_auto_link(p_business uuid, p_client uuid) returns integer
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare
  r record;
  v_linked integer := 0;
  v_main uuid; v_other_main uuid;
  v_key text;
begin
  for r in select distinct on (m.other) m.other, m.proof, m.holders, m.proven from person_identity_matches(p_business, p_client) m
           order by m.other, m.proven desc, m.holders, m.proof loop
    if exists (select 1 from person_suggestions s where s.client_a = least(p_client, r.other)
                  and s.client_b = greatest(p_client, r.other) and s.dismissed_at is not null) then
      continue;
    end if;
    select person_id into v_main from clients where id = p_client;
    select person_id into v_other_main from clients where id = r.other;
    if v_main = v_other_main then
      continue;
    end if;
    -- Only typed on one side: a claim. A person decides.
    if not r.proven then
      insert into person_suggestions (business_id, client_a, client_b, reason)
      values (p_business, least(p_client, r.other), greatest(p_client, r.other),
              case when r.proof = 'same_phone' then 'typed_phone' else 'typed_email' end)
      on conflict (client_a, client_b) do nothing;
      continue;
    end if;
    -- Three rows or more on one phone or address: a family's or an office's, maybe. A person decides.
    if r.holders > 2 or person_size(v_main) + person_size(v_other_main) > same_person_limit() then
      insert into person_suggestions (business_id, client_a, client_b, reason)
      values (p_business, least(p_client, r.other), greatest(p_client, r.other),
              case when r.proof = 'same_phone' then 'shared_phone' else 'shared_email' end)
      on conflict (client_a, client_b) do nothing;
      continue;
    end if;
    perform person_join(p_business, p_client, r.other, r.proof, null);
    v_linked := v_linked + 1;
  end loop;

  -- The same full name on another channel, another person: a hint, never a link.
  select person_name_key(display_name), person_id into v_key, v_main from clients where id = p_client;
  if v_key is not null then
    insert into person_suggestions (business_id, client_a, client_b, reason)
    select p_business, least(p_client, o.id), greatest(p_client, o.id), 'same_name'
      from clients o
     where o.business_id = p_business and o.id <> p_client and o.person_id <> v_main
       and person_name_key(o.display_name) = v_key
       and not exists (select 1 from client_channels a join client_channels b on b.channel = a.channel
                        where a.client_id = p_client and b.client_id = o.id)
     order by o.created_at desc
     limit 5
    on conflict (client_a, client_b) do nothing;
  end if;

  update clients set person_checked_at = now() where id = p_client;
  return v_linked;
end $$;
revoke all on function person_auto_link(uuid, uuid) from public;

-- THE SWEEP (src/worker/samePerson.ts): rows never looked at, or with an order since they were. Every workspace, so
-- security definer, like faces_due. Each row in a savepoint of its own: one row's refusal never stops the rest.
-- p_business: one workspace only (the tests'); the worker passes none.
create or replace function persons_auto_link_due(max_rows integer, p_business uuid default null) returns jsonb
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare
  r record;
  v_rows integer := 0; v_links integer := 0; v_failed integer := 0;
begin
  -- A practice copy's customers are Practice's own (0086): never linked, so never looked at.
  for r in select c.business_id, c.id from clients c join businesses b on b.id = c.business_id
            where b.practice_of is null and (p_business is null or c.business_id = p_business)
              and (c.person_checked_at is null
                   or exists (select 1 from orders o where o.client_id = c.id and o.created_at > c.person_checked_at))
            order by c.person_checked_at nulls first, c.created_at
            limit greatest(0, least(max_rows, 500)) loop
    begin
      v_links := v_links + person_auto_link(r.business_id, r.id);
    exception when others then
      v_failed := v_failed + 1;
      update clients set person_checked_at = now() where id = r.id;
    end;
    v_rows := v_rows + 1;
  end loop;
  return jsonb_build_object('rows', v_rows, 'linked', v_links, 'failed', v_failed);
end $$;
revoke all on function persons_auto_link_due(integer, uuid) from public;
grant execute on function persons_auto_link_due(integer, uuid) to nomi_app;


-- ── P3: the link code ───────────────────────────────────────────────────────────────────────────────────────────
-- A customer who writes "I also wrote you on WhatsApp" can prove it: a person on the team makes a code on the
-- customer's page and gives it to them; when that code arrives as a message from another account, the two rows are one
-- person (proof 'code', Verified). Nothing is sent by this: the code travels in the customer's own message. One code per
-- customer at a time, for seven days, used once, and only in the workspace that made it.
create table if not exists person_link_codes (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references businesses(id) on delete cascade,
  client_id    uuid not null references clients(id) on delete cascade,
  code         text not null check (code ~ '^P-[A-HJ-NP-Z2-9]{8}$'),
  made_by      text not null check (length(btrim(made_by)) between 1 and 120),
  created_at   timestamptz not null default now(),
  expires_at   timestamptz not null default now() + interval '7 days',
  unique (business_id, code),
  unique (client_id)
);
alter table person_link_codes enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'person_link_codes' and policyname = 'person_link_codes_tenant') then
    create policy person_link_codes_tenant on person_link_codes for all to nomi_app
      using (business_id = current_business_id()) with check (business_id = current_business_id());
  end if;
end $$;
grant select on person_link_codes to nomi_app;
revoke insert, update, delete, truncate on person_link_codes from nomi_app;
drop policy if exists not_for_accountants on person_link_codes;
create policy not_for_accountants on person_link_codes as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'person_link_codes_practice_refuses') then
    create trigger person_link_codes_practice_refuses before insert or update on person_link_codes
      for each row execute function practice_refuses();
  end if;
  if not exists (select 1 from pg_trigger where tgname = 'person_link_codes_same_workspace') then
    create trigger person_link_codes_same_workspace after insert or update of business_id, client_id on person_link_codes
      for each row execute function tenant_ref_check('client_id', 'clients', 'person_link_codes_same_workspace');
  end if;
end $$;

-- A new code for a customer (the earlier one, if any, stops working). Eight letters and digits that cannot be misread.
create or replace function person_code_make(p_client uuid, p_by text) returns text
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare
  v_business uuid := person_check_writer(p_by);
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_try integer := 0;
begin
  if not exists (select 1 from clients where id = p_client and business_id = v_business) then
    raise exception 'that customer is not this workspace''s' using errcode = 'NP001';
  end if;
  delete from person_link_codes where client_id = p_client;
  loop
    -- The random bytes of a version-4 uuid (not its version and variant bytes, 6 and 8): 256 is a multiple of 32.
    v_code := 'P-' || (select string_agg(substr(v_alphabet, 1 + (get_byte(b, i) % 32), 1), '' order by o)
                         from (select uuid_send(gen_random_uuid()) as b) x,
                              unnest(array[0, 1, 2, 3, 4, 5, 10, 11]) with ordinality as u(i, o));
    begin
      insert into person_link_codes (business_id, client_id, code, made_by) values (v_business, p_client, v_code, btrim(p_by));
      return v_code;
    exception when unique_violation then
      v_try := v_try + 1;
      if v_try > 5 then raise; end if;
    end;
  end loop;
end $$;
revoke all on function person_code_make(uuid, text) from public;
grant execute on function person_code_make(uuid, text) to nomi_app;

-- A message arrived on this customer's row (src/pipeline/received.ts, recordTypedMessage): if it carries a code this
-- workspace made for ANOTHER customer, still valid, the two are linked as Verified and the code is spent. A pair once
-- said not to be the same person is never linked by it: the pair is asked about again instead (reason 'code'). Any
-- refusal (the 20-row limit) leaves the message exactly as it was: this never fails the message it reads.
-- Returns the customer it was linked to, or null.
create or replace function person_code_use(p_client uuid, p_text text) returns uuid
language plpgsql volatile security definer set search_path = public, pg_temp set row_security = off as $$
declare
  v_business uuid := current_business_id();
  v_code record;
begin
  if v_business is null or p_text is null or p_text !~* 'P-[A-Z0-9]{8}' then
    return null;
  end if;
  if exists (select 1 from businesses where id = v_business and practice_of is not null) then
    return null;
  end if;
  select k.* into v_code from person_link_codes k
   where k.business_id = v_business and k.client_id <> p_client and k.expires_at > now()
     and upper(p_text) ~ ('(^|[^A-Z0-9])' || k.code || '($|[^A-Z0-9])')
   order by k.created_at desc limit 1;
  if v_code.id is null or not exists (select 1 from clients where id = p_client and business_id = v_business) then
    return null;
  end if;
  begin
    delete from person_link_codes where id = v_code.id;
    if exists (select 1 from person_suggestions s where s.client_a = least(p_client, v_code.client_id)
                  and s.client_b = greatest(p_client, v_code.client_id) and s.dismissed_at is not null) then
      update person_suggestions set state = 'open', reason = 'code', decided_at = null, decided_by = null
       where client_a = least(p_client, v_code.client_id) and client_b = greatest(p_client, v_code.client_id);
      return null;
    end if;
    perform person_join(v_business, v_code.client_id, p_client, 'code', null);
    return v_code.client_id;
  exception when others then
    return null;
  end;
end $$;
revoke all on function person_code_use(uuid, text) from public;
grant execute on function person_code_use(uuid, text) to nomi_app;

-- ── P6: what the assistant may read across a person ─────────────────────────────────────────────────────────────
-- The owner's decision 2 (2026-11-29): the assistant uses facts from VERIFIED links only. A link a person made by hand
-- (perhaps on a name) joins the owner's view and nothing more, so a wrong match never puts one customer's order in
-- another's reply. The rows of this customer's person that a chain of proof reaches: the same normalised phone or
-- e-mail, or a code the customer sent from one row to the other (since neither row last left a person). Always the
-- row itself first.
create or replace function person_verified_rows(p_client uuid) returns uuid[]
language sql stable security definer set search_path = public set row_security = off as $$
  with recursive me as (
    select id, person_id, business_id from clients where id = p_client and business_id = current_business_id()
       and not (select viewer_is_accountant())
  ), mates as (
    select c.id from clients c join me on c.person_id = me.person_id and c.business_id = me.business_id
  ), ids as (
    -- PROVEN identities only (person_identity_matches): never an address typed in a chat.
    select cc.client_id as id, cc.channel as ch, cc.channel_user_id as identity
      from client_channels cc where cc.client_id in (select id from mates) and cc.channel in ('whatsapp', 'email')
    union all select id, 'whatsapp', phone from clients where id in (select id from mates) and phone is not null
  ), norm as (
    select distinct id, ch, erasure_identity(ch, identity) as val from ids where erasure_identity(ch, identity) is not null
  ), holders as (
    -- How many of the WORKSPACE's rows hold each identity: one three rows share is no one's proof (the sweep's rule).
    select n.ch, n.val, count(distinct x.id) as n from (select distinct ch, val from norm) n
      join lateral (
        select cc.client_id as id from client_channels cc
         where cc.business_id = (select business_id from me) and cc.channel = n.ch and erasure_identity(cc.channel, cc.channel_user_id) = n.val
        union
        select c.id from clients c
         where c.business_id = (select business_id from me) and n.ch = 'whatsapp' and c.phone is not null and erasure_identity('whatsapp', c.phone) = n.val
      ) x on true
     group by n.ch, n.val
  ), edges as (
    select a.id as x, b.id as y from norm a join norm b on a.ch = b.ch and a.val = b.val and a.id <> b.id
      join holders h on h.ch = a.ch and h.val = a.val
     where h.n <= 2
       and not exists (select 1 from person_suggestions s where s.client_a = least(a.id, b.id) and s.client_b = greatest(a.id, b.id)
                         and s.dismissed_at is not null)
    union
    select e.client_a, e.client_b from person_events e
     where e.kind = 'linked' and e.proof = 'code' and e.client_a in (select id from mates) and e.client_b in (select id from mates)
       and not exists (select 1 from person_events u where u.kind = 'unlinked' and u.at > e.at
                         and u.client_a in (e.client_a, e.client_b))
  ), both_ways as (select x, y from edges union select y, x from edges),
  reach(id) as (
    select id from me
    union
    select w.y from reach r join both_ways w on w.x = r.id
  )
  select coalesce(array_agg(id order by id <> p_client, id), '{}') from reach
$$;
revoke all on function person_verified_rows(uuid) from public;
grant execute on function person_verified_rows(uuid) to nomi_app;

-- ── P2: the same person, for deletion ─────────────────────────────────────────────────────────────────────────────
-- Re-made from its latest definition (0139), with one more way to be reached: a row linked into the same person. The requested row first,
-- then by id, as before.
create or replace function same_person_clients(p_business uuid, p_client uuid) returns uuid[]
language sql stable security definer set search_path = public set row_security = off as $$
  with recursive ids as (
    select cc.client_id as id, cc.channel as ch, cc.channel_user_id as identity
      from client_channels cc join clients c on c.id = cc.client_id where c.business_id = p_business
    union all select id, 'whatsapp', phone from clients where business_id = p_business and phone is not null
    union all select id, 'email', email from clients where business_id = p_business and email is not null
    union all select client_id, 'email', client_email from orders
               where business_id = p_business and client_id is not null and client_email is not null
  ), norm as materialized (
    select distinct id, ch, erasure_identity(ch, identity) as val from ids
     where erasure_identity(ch, identity) is not null
    -- The person a row belongs to, as one more identity every row of that person shares.
    union select id, 'person', person_id::text from clients where business_id = p_business
  ), reach(id) as (
    select c.id from clients c where c.id = p_client and c.business_id = p_business
    union
    select n2.id from reach r join norm n1 on n1.id = r.id join norm n2 on n2.ch = n1.ch and n2.val = n1.val
  )
  select coalesce(array_agg(id order by id <> p_client, id), '{}') from reach
$$;
revoke all on function same_person_clients(uuid, uuid) from public;

-- ── Erasure: rename and wrap, as 0237 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0244()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0244;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0244()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0244;
  end if;
  if to_regprocedure('erase_customer_rows_before_0244(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0244;
  end if;
end $$;

-- A customer's link history and the suggestions about them are theirs, and go with them.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0244()
  union all select t, 'erase', null::text[], null::text[], null::text[], null::text
    from unnest(array['person_events', 'person_suggestions', 'person_link_codes']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0244() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0244()
  union all select * from (values
    ('person_events', 'client_a', 'clients', 'id'), ('person_events', 'client_b', 'clients', 'id'),
    ('person_suggestions', 'client_a', 'clients', 'id'), ('person_suggestions', 'client_b', 'clients', 'id'),
    ('person_link_codes', 'client_id', 'clients', 'id')) x
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0244() from public;

-- erase_customer_rows, wrapped: the row leaves its person first (so no member is left pointing at an erased main row),
-- then its events and suggestions go, counted under 'erased'.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_events bigint;
  v_suggestions bigint;
  v_codes bigint;
begin
  if exists (select 1 from clients where id = p_client and business_id = p_business) then
    perform person_leave(p_business, p_client, null, false);
  end if;
  delete from person_events where business_id = p_business and (client_a = p_client or client_b = p_client);
  get diagnostics v_events = row_count;
  delete from person_suggestions where business_id = p_business and (client_a = p_client or client_b = p_client);
  get diagnostics v_suggestions = row_count;
  delete from person_link_codes where business_id = p_business and client_id = p_client;
  get diagnostics v_codes = row_count;
  v_counts := erase_customer_rows_before_0244(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{erased}',
    erasure_add(erasure_add(erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'person_events', v_events),
                'person_suggestions', v_suggestions), 'person_link_codes', v_codes));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0244(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (244, 'same_person_links')
  on conflict (version) do nothing;
