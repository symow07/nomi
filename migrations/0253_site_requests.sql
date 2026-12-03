-- 0253 — a trial request from the site, kept (homepage V9, the owner's prompt of 2026-12-03).
--
-- While sign-up is by invitation, the site's button opens a short form (/request). Until now nothing received it:
-- the V8 form was a drawing. A request is now stored here, through one function, and the operator is told by e-mail.
--
--   · site_requests — the address to answer, the business's name, what it sells and where its customers write, as
--     typed; when it came; when the operator's e-mail about it left (`told_at`, null while it has not). Nothing
--     about the caller: no address, no agent. A request older than 180 days is dropped, answered or not: as the
--     next one is kept, and once a day (`site_requests_forget`, the sign-up expiry job), so the last one goes too.
--   · site_request_told(id) — the operator's e-mail left. `tools/site-requests.mjs` lists them all, the ones never
--     told first, so a request is never stranded when mail is down or not configured.
--   · keep_site_request(...) — the one way in (the app role has no right on the table). Refuses an empty or
--     overlong value; the caller's throttle and the bot check are the app's (signup_throttles, BOT_CHECK).

create table if not exists site_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null check (length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  business text not null check (length(btrim(business)) between 1 and 120),
  sells text check (sells is null or length(sells) <= 300),
  channels text check (channels is null or length(channels) <= 200),
  created_at timestamptz not null default now(),
  told_at timestamptz
);
create index if not exists site_requests_created on site_requests (created_at);
alter table site_requests enable row level security;
revoke all on site_requests from public, nomi_app;

create or replace function keep_site_request(p_email text, p_business text, p_sells text, p_channels text)
returns uuid
language plpgsql volatile security definer set search_path = public as $$
declare
  v_id uuid;
begin
  delete from site_requests where created_at < now() - interval '180 days';
  insert into site_requests (email, business, sells, channels)
  values (lower(btrim(p_email)), btrim(p_business), nullif(btrim(coalesce(p_sells, '')), ''), nullif(btrim(coalesce(p_channels, '')), ''))
  returning id into v_id;
  return v_id;
end $$;
revoke all on function keep_site_request(text, text, text, text) from public;
grant execute on function keep_site_request(text, text, text, text) to nomi_app;

create or replace function site_request_told(p_id uuid)
returns void
language sql volatile security definer set search_path = public as $$
  update site_requests set told_at = coalesce(told_at, now()) where id = p_id
$$;
revoke all on function site_request_told(uuid) from public;
grant execute on function site_request_told(uuid) to nomi_app;

create or replace function site_requests_forget()
returns integer
language plpgsql volatile security definer set search_path = public as $$
declare
  v_n integer;
begin
  delete from site_requests where created_at < now() - interval '180 days';
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke all on function site_requests_forget() from public;
grant execute on function site_requests_forget() to nomi_app;

insert into _migrations (version, name) values (253, 'site_requests')
  on conflict (version) do nothing;
