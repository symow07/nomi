-- 0253 — a trial request from the site, kept (homepage V9, the owner's prompt of 2026-12-03).
--
-- While sign-up is by invitation, the site's button opens a short form (/request). Until now nothing received it:
-- the V8 form was a drawing. A request is now stored here, through one function, and the operator is told by e-mail.
--
--   · site_requests — the address to answer, the business's name, what it sells and where its customers write, as
--     typed; when it came. Nothing about the caller: no address, no agent. A request older than 180 days is
--     dropped as the next one is kept (the same function), answered or not.
--   · keep_site_request(...) — the one way in (the app role has no right on the table). Refuses an empty or
--     overlong value; the caller's throttle and the bot check are the app's (signup_throttles, BOT_CHECK).

create table if not exists site_requests (
  id uuid primary key default gen_random_uuid(),
  email text not null check (length(email) between 3 and 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  business text not null check (length(btrim(business)) between 1 and 120),
  sells text check (sells is null or length(sells) <= 300),
  channels text check (channels is null or length(channels) <= 200),
  created_at timestamptz not null default now()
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

insert into _migrations (version, name) values (253, 'site_requests')
  on conflict (version) do nothing;
