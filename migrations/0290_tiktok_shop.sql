-- ---------------------------------------------------------------------------
-- 0290 — TIKTOK SHOP CHAT (rule 201; the owner, 2026-12-16: "let's build all three of them";
--        docs/guides/TIKTOK-CHANNEL.md, surface B).
--
-- A business connects its OWN TikTok Shop through the TikTok Shop Partner Center's Customer Service API, and the
-- assistant answers the buyers who write to the shop, under the same send gate, erasure, roles and row security as
-- every other channel. Built against a recorded fake of TikTok Shop's documented answers; nothing has met TikTok Shop
-- (the access steps are the owner's, and the scope is partner-gated).
--
--   · 'tiktok_shop' joins the six channel lists, copied from their latest definitions (0215).
--   · tiktok_shop_accounts — the shop a business connected: its `shop_id` (every webhook names it), its `cipher`
--     (every shop call carries it), its name and region, the seller's `open_id`, and ONE sealed grant: the access
--     token, the refresh token and when each ends, together, with CREDENTIAL_KEY (tools/rekey.mjs knows the column).
--     One live shop per business, one live business per shop. A token TikTok Shop refused, or the seller removing the
--     app in Seller Center (webhook type 6), is marked (`last_error`), and the page asks to connect again.
--   · A practice copy holds no TikTok Shop (0086's refusal, on the new table).
--   · No customer's data is in tiktok_shop_accounts: a buyer's conversation handle is a client_channels row.
-- ---------------------------------------------------------------------------

alter table conversations   drop constraint if exists conversations_channel_check;
alter table conversations   add  constraint conversations_channel_check
  check (channel in ('whatsapp','wechat','instagram','messenger','rednote','webhook_test','email','web_chat','telegram','tiktok','tiktok_shop'));

alter table client_channels drop constraint if exists client_channels_channel_check;
alter table client_channels add  constraint client_channels_channel_check
  check (channel in ('whatsapp','wechat','instagram','messenger','rednote','webhook_test','email','web_chat','telegram','tiktok','tiktok_shop'));

alter table channel_sources drop constraint if exists channel_sources_channel_check;
alter table channel_sources add  constraint channel_sources_channel_check
  check (channel in ('whatsapp','wechat','instagram','messenger','rednote','webhook_test','email','web_chat','telegram','tiktok','tiktok_shop'));

alter table outbound_messages drop constraint if exists outbound_messages_channel_check;
alter table outbound_messages add  constraint outbound_messages_channel_check
  check (channel in ('whatsapp','email','instagram','messenger','web_chat','telegram','tiktok','tiktok_shop'));

alter table channel_credentials drop constraint if exists channel_credentials_channel_check;
alter table channel_credentials add  constraint channel_credentials_channel_check
  check (channel in ('whatsapp','wechat','instagram','messenger','rednote','telegram',
                     'webhook_test','email','web_widget','web_chat','tiktok','tiktok_shop'));

alter table channels drop constraint if exists channels_kind_check;
alter table channels add  constraint channels_kind_check
  check (kind in ('whatsapp','instagram','messenger','wechat','rednote','telegram','line','email','web_chat','tiktok','tiktok_shop'));

create table if not exists tiktok_shop_accounts (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid not null references businesses(id) on delete cascade,
  shop_id            text not null check (shop_id ~ '^[0-9A-Za-z_-]{4,64}$'),
  shop_cipher        text not null check (length(shop_cipher) between 1 and 256),
  shop_name          text not null default '' check (length(shop_name) <= 120),
  region             text not null default '' check (length(region) <= 8),
  open_id            text not null check (open_id ~ '^[A-Za-z0-9._=-]{4,128}$'),
  token_ciphertext   text not null check (token_ciphertext like 'v1.%'),
  key_version        integer not null default 1,
  fingerprint        text not null check (fingerprint ~ '^[0-9a-f]{12}$'),
  scopes             text not null,
  connected_by       text not null,
  connected_at       timestamptz not null default now(),
  needs_attention_at timestamptz,
  last_error         text check (last_error is null or last_error in ('revoked', 'refused', 'removed')),
  archived_at        timestamptz,
  archived_by        text,
  constraint tiktok_shop_accounts_archive_whole check ((archived_at is null) = (archived_by is null)),
  constraint tiktok_shop_accounts_attention_whole check ((needs_attention_at is null) = (last_error is null))
);
create unique index if not exists tiktok_shop_accounts_one_live on tiktok_shop_accounts (business_id) where archived_at is null;
create unique index if not exists tiktok_shop_accounts_shop_live on tiktok_shop_accounts (shop_id) where archived_at is null;

alter table tiktok_shop_accounts enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'tiktok_shop_accounts' and policyname = 'tiktok_shop_accounts_tenant') then
    create policy tiktok_shop_accounts_tenant on tiktok_shop_accounts
      for all to nomi_app
      using (business_id = current_business_id())
      with check (business_id = current_business_id());
  end if;
end $$;
grant select, insert, update on tiktok_shop_accounts to nomi_app;
revoke delete, truncate on tiktok_shop_accounts from nomi_app;

-- A practice copy can reach nobody (0086): its refusal, on the new table.
do $$
begin
  if not exists (select 1 from pg_trigger where tgname = 'tiktok_shop_accounts_practice_refuses') then
    create trigger tiktok_shop_accounts_practice_refuses before insert or update on tiktok_shop_accounts
      for each row execute function practice_refuses();
  end if;
end $$;

-- The seller removed Nomi's app in Seller Center (webhook type 6): noted on the live shop BEFORE any tenant is known —
-- so security definer, and it does only this. The webhook is signed with the app's secret before it is read.
-- p_at: when TikTok Shop says the seller removed the app (epoch seconds). A removal from before the live connection
-- (a delivery retried or replayed after the seller connected again; the signature carries no time) changes nothing.
create or replace function tiktok_shop_note_removed(p_shop_id text, p_at bigint) returns void
language sql security definer set search_path = public, pg_temp as $$
  update tiktok_shop_accounts
     set needs_attention_at = coalesce(needs_attention_at, now()), last_error = 'removed'
   where shop_id = p_shop_id and archived_at is null and connected_at <= to_timestamp(p_at)
$$;
revoke all on function tiktok_shop_note_removed(text, bigint) from public;
grant execute on function tiktok_shop_note_removed(text, bigint) to nomi_app;

-- Owner and staff may see it (connecting is the owner's: messaging_activation); the accountant sees none (0177).
drop policy if exists not_for_accountants on tiktok_shop_accounts;
create policy not_for_accountants on tiktok_shop_accounts as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));

-- ── The erasure contract: one more table, no customer in it ─────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0290()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0290;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0290()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text
    from unnest(array['tiktok_shop_accounts']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0290() from public;

insert into _migrations (version, name) values (290, 'tiktok_shop')
  on conflict (version) do nothing;
