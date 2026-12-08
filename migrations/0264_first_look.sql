-- ---------------------------------------------------------------------------
-- 0264 — THE FREE FIRST LOOK'S "WOULD YOU SEND THIS?" (jury fix J4, 2026-12-07; STRAT-28, STRAT-M6; the master
-- prompt's J4: "it records, for each draft, sent as is, small edit or rewrite").
--
-- The first look itself keeps nothing (src/pipeline/firstLook.ts: one transaction, rolled back). What the owner says
-- about each draft is kept here, and only that: the verdict, whether the draft would have come to the owner instead,
-- the answer path, and when. No message, no draft text, no customer, no product — so there is nothing of anyone's
-- to erase, and the experiment's numbers are read straight from this table.
-- ---------------------------------------------------------------------------

create table if not exists first_look_verdicts (
  id           bigint generated always as identity primary key,
  business_id  uuid not null references businesses(id) on delete cascade,
  verdict      text not null check (verdict in ('as_is', 'small_edit', 'rewrite')),
  handed       boolean not null,
  path         text not null check (length(path) between 1 and 40),
  given_by     text not null check (length(given_by) between 1 and 120),
  at           timestamptz not null default now()
);
create index if not exists first_look_verdicts_business on first_look_verdicts (business_id, at);

alter table first_look_verdicts enable row level security;
drop policy if exists first_look_verdicts_tenant on first_look_verdicts;
create policy first_look_verdicts_tenant on first_look_verdicts for all to nomi_app
  using (business_id = current_business_id()) with check (business_id = current_business_id());
drop policy if exists not_for_accountants on first_look_verdicts;
create policy not_for_accountants on first_look_verdicts as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert on first_look_verdicts to nomi_app;
revoke update, delete, truncate on first_look_verdicts from nomi_app;

-- Erasure: rename and wrap, as 0253 and 0255 do. A verdict names no customer and holds no words (only which of three
-- answers, whether the draft would have come to the owner, and the way it would have been answered): `unrelated`.
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0264()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0264;
  end if;
end $$;
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0264()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text from unnest(array['first_look_verdicts']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0264() from public;

insert into _migrations (version, name) values (264, 'first_look')
  on conflict (version) do nothing;
