-- =============================================================================
-- 0278 · THE CHAT ON THE BUSINESS'S OWN WEBSITE (rule 173; the owner, 2026-12-12: "Nomi just appears automatically in
-- their website", and on the look: black, the shop's own name and logo, Nomi's mark in black on the button only)
--
-- The chat page (S7) could already be put on a site as a bare button. From this release the owner sets, on
-- Settings › Channels › Your website, how it looks there and where it may appear:
--
--   tone          the colour of the window's head, the customer's bubbles and the send button. null = black (the
--                 owner's default, 2026-12-12); otherwise one #rrggbb colour the owner picked.
--   greeting      the first line the customer reads before writing; null = the catalogue's line.
--   questions     up to three questions a customer can send with one tap; empty = none shown.
--   corner        'right' or 'left': where the button sits.
--   hello_after   seconds on a page before a small note says hello beside the button, once per visit; null = never.
--   site_url      the site's address as the owner typed it (https only).
--   site_hosts    the host names the button may appear on (the site's, with and without "www."); empty = anywhere the
--                 line is pasted. The chat page also refuses to be framed by any other site.
--   platform      what the last check found the site to be built with, to show the right install steps first.
--   checked_at / check_found   when the owner last pressed "Check my site", and whether the line was found.
--
-- Nothing in it is a customer's ('unrelated' in the erasure contract). Additive: an older build never reads it.
-- =============================================================================

create table if not exists web_chat_look (
  business_id  uuid primary key references businesses(id) on delete cascade,
  tone         text check (tone is null or tone ~ '^#[0-9a-f]{6}$'),
  greeting     text check (greeting is null or length(btrim(greeting)) between 1 and 200),
  questions    text[] not null default '{}'
               check (cardinality(questions) <= 3 and array_position(questions, null) is null),
  corner       text not null default 'right' check (corner in ('right', 'left')),
  hello_after  integer default 20 check (hello_after is null or hello_after between 5 and 120),
  site_url     text check (site_url is null or (site_url ~ '^https://' and length(site_url) <= 300)),
  site_hosts   text[] not null default '{}' check (cardinality(site_hosts) <= 6),
  platform     text check (platform is null or platform in ('shopify', 'wordpress', 'wix', 'squarespace', 'webflow', 'other')),
  checked_at   timestamptz,
  check_found  boolean,
  updated_at   timestamptz not null default now(),
  check ((checked_at is null) = (check_found is null))
);

alter table web_chat_look enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'web_chat_look' and policyname = 'web_chat_look_tenant') then
    create policy web_chat_look_tenant on web_chat_look
      for all to nomi_app
      using (business_id = current_business_id())
      with check (business_id = current_business_id());
  end if;
end $$;
grant select, insert, update on web_chat_look to nomi_app;
revoke delete, truncate on web_chat_look from nomi_app;
drop policy if exists not_for_accountants on web_chat_look;
create policy not_for_accountants on web_chat_look as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));

-- ── The erasure contract: one more table, no customer in it ─────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0278()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0278;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0278()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['web_chat_look']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0278() from public;

insert into _migrations (version, name) values (278, 'web_chat_look')
  on conflict (version) do nothing;
