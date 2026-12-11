-- =============================================================================
-- 0274 — THE VAULT: WHAT NOMI KNOWS ABOUT SELLING AND SERVING (rule 159)
--
-- The owner, 2026-12-11: "a vault where all the things that it knows get stored and get accessed easily … negotiation,
-- customer service, politeness of speaking, how to win a customer … teach it based on books first … and the internet."
--
-- `know_how` holds Nomi's own written entries (src/core/conversation/knowHowVault.ts): how a good seller handles one
-- moment of a sale, distilled from the works in `know_how_sources` (cited, never copied), tagged by topic, stage of the
-- sale and language. It is installation-wide reference text, the same for every workspace, with no customer's words in
-- it. The reviewed copy lives in the code; `know_how_sync` brings this table up to it at every start of the app
-- (src/db/knowHow.ts), raising nothing that has not changed (`version`), and an entry taken out of the code is marked
-- `retired_at`, never deleted. The app reads these two tables and writes them only through `know_how_sync`.
--
-- `know_how_uses` counts, per workspace, how often each entry guided a reply the writer wrote (`guided`) and how often
-- its own words were said with every provider down (`said`). Counts only: no question, no answer, no customer.
--
-- A reply said from the vault is a turn's answer path of its own, `know_how`.
-- =============================================================================

create table if not exists know_how_sources (
  id         text primary key check (id ~ '^[a-z0-9-]{3,60}$'),
  title      text not null check (length(title) between 1 and 400),
  author     text not null check (length(author) between 1 and 400),
  year       integer not null check (year between 1500 and 2100),
  kind       text not null check (kind in ('public_domain', 'open_licence', 'book', 'research')),
  url        text,
  synced_at  timestamptz not null default now()
);

create table if not exists know_how (
  id          text primary key check (id ~ '^[a-z0-9-]{3,60}$'),
  version     integer not null check (version >= 1),
  topic       text not null,
  stage       text not null,
  title       text not null check (length(title) between 1 and 200),
  principle   text not null check (length(principle) between 1 and 4000),
  do_list     text[] not null default '{}',
  dont_list   text[] not null default '{}',
  -- What a customer writes in that moment, per language: { "en": ["…"], "fr": ["…"] }.
  cues        jsonb not null default '{}'::jsonb,
  -- Only on a moment that needs no fact: what may be said with no model, per language.
  say         jsonb,
  sources     text[] not null default '{}',
  position    integer not null default 0,
  retired_at  timestamptz,
  synced_at   timestamptz not null default now()
);
create index if not exists know_how_topic on know_how (topic, position) where retired_at is null;

comment on table know_how is
  '0274 (rule 159): the vault of selling know-how, installation-wide; the code is the reviewed copy, know_how_sync keeps this one up to it.';
comment on table know_how_sources is
  '0274 (rule 159): the works the vault''s entries cite (public domain, open licence, books and research summed up in our own words).';

grant select on know_how, know_how_sources to nomi_app;
revoke insert, update, delete, truncate on know_how, know_how_sources from nomi_app;

/*
 * The one way the vault changes: the code's entries and sources, whole. An entry or source whose words changed is
 * rewritten (an entry only when its version moved); one no longer in the code is retired, never deleted.
 */
create or replace function know_how_sync(p_sources jsonb, p_entries jsonb)
returns integer
language plpgsql volatile security definer set search_path = public as $$
declare
  v_changed integer := 0;
  v_rows integer;
begin
  insert into know_how_sources (id, title, author, year, kind, url, synced_at)
  select s->>'id', s->>'title', s->>'author', (s->>'year')::integer, s->>'kind', s->>'url', now()
    from jsonb_array_elements(p_sources) s
  on conflict (id) do update set title = excluded.title, author = excluded.author, year = excluded.year,
                                 kind = excluded.kind, url = excluded.url, synced_at = now()
   where (know_how_sources.title, know_how_sources.author, know_how_sources.year, know_how_sources.kind,
          coalesce(know_how_sources.url, ''))
         is distinct from (excluded.title, excluded.author, excluded.year, excluded.kind, coalesce(excluded.url, ''));
  get diagnostics v_rows = row_count;
  v_changed := v_changed + v_rows;

  insert into know_how (id, version, topic, stage, title, principle, do_list, dont_list, cues, say, sources, position,
                        retired_at, synced_at)
  select e->>'id', (e->>'version')::integer, e->>'topic', e->>'stage', e->>'title', e->>'principle',
         array(select jsonb_array_elements_text(e->'do')), array(select jsonb_array_elements_text(e->'dont')),
         coalesce(e->'cues', '{}'::jsonb), e->'say', array(select jsonb_array_elements_text(e->'sources')),
         (e->>'position')::integer, null, now()
    from jsonb_array_elements(p_entries) e
  on conflict (id) do update set version = excluded.version, topic = excluded.topic, stage = excluded.stage,
                                 title = excluded.title, principle = excluded.principle, do_list = excluded.do_list,
                                 dont_list = excluded.dont_list, cues = excluded.cues, say = excluded.say,
                                 sources = excluded.sources, position = excluded.position, retired_at = null,
                                 synced_at = now()
   where know_how.version <> excluded.version or know_how.position <> excluded.position or know_how.retired_at is not null;
  get diagnostics v_rows = row_count;
  v_changed := v_changed + v_rows;

  update know_how set retired_at = now()
   where retired_at is null
     and id not in (select e->>'id' from jsonb_array_elements(p_entries) e);
  get diagnostics v_rows = row_count;
  return v_changed + v_rows;
end $$;
revoke all on function know_how_sync(jsonb, jsonb) from public;
grant execute on function know_how_sync(jsonb, jsonb) to nomi_app;

create table if not exists know_how_uses (
  business_id   uuid not null references businesses(id) on delete cascade,
  entry_id      text not null references know_how(id),
  guided        integer not null default 0 check (guided >= 0),
  said          integer not null default 0 check (said >= 0),
  last_used_at  timestamptz not null default now(),
  primary key (business_id, entry_id)
);

alter table know_how_uses enable row level security;
drop policy if exists know_how_uses_tenant on know_how_uses;
create policy know_how_uses_tenant on know_how_uses for all to nomi_app
  using (business_id = current_business_id()) with check (business_id = current_business_id());
drop policy if exists not_for_accountants on know_how_uses;
create policy not_for_accountants on know_how_uses as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert on know_how_uses to nomi_app;
revoke update, delete, truncate on know_how_uses from nomi_app;
grant update (guided, said, last_used_at) on know_how_uses to nomi_app;

comment on table know_how_uses is
  '0274 (rule 159): per workspace, how often each vault entry guided a written reply and how often its words were said with no model. Counts only.';

-- ── Erasure: rename and wrap, as 0262 does ────────────────────────────────────────────────────────────────────────
-- know_how_uses counts a workspace's uses of the vault by entry: no customer is named in it, like usage_calls.
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0274()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0274;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0274()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['know_how_uses']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0274() from public;

-- A reply said from the vault is a turn's answer path of its own.
alter table turns drop constraint if exists turns_answer_path_check;
alter table turns add constraint turns_answer_path_check
  check (answer_path is null or answer_path in (
    'silent','handoff','fast_path','canned','order_flow',
    'order_status','taught_answer','stand_in','model','banked','know_how'));

insert into _migrations (version, name) values (274, 'know_how')
  on conflict (version) do nothing;
