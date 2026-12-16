-- ---------------------------------------------------------------------------
-- 0292 — A SHOWCASE WORKSPACE (rule 204).
--
-- A workspace filled with invented customers to show what Nomi does (tools/showcase.mjs). It looks connected
-- everywhere, and nothing it holds ever reaches anyone outside: every message it sends is recorded as sent and goes
-- nowhere, and no background read asks an outside service about it (its shop, its mailbox, its ad account, its
-- books' systems, its website, its customers' photos). Set only by the operator's tool, on the admin connection.
-- ---------------------------------------------------------------------------

alter table businesses add column if not exists showcase boolean not null default false;
comment on column businesses.showcase is
  'Rule 204: invented data for showing Nomi. Sends are recorded and go nowhere; no outside service is asked about it.';

-- The background reads walk every workspace on the app role, where the businesses table shows none: they learn
-- which ones are showcases from this, and leave them out.
create or replace function showcase_workspaces() returns table (business_id uuid)
language sql stable security definer set search_path = public set row_security = off as $$
  select id from businesses where showcase
$$;
revoke all on function showcase_workspaces() from public;
grant execute on function showcase_workspaces() to nomi_app;

insert into _migrations (version, name) values (292, 'showcase')
  on conflict (version) do nothing;
