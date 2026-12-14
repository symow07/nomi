-- =============================================================================
-- 0283 · WEBSITE SUPPORT, BLOCK 3: WHERE THE CUSTOMER WAS, WHETHER THEY ARE STILL THERE (rule 179)
--
-- One row per website-chat visitor of a business (the handle kept in the visitor's own browser, S7), holding only:
--
--   page_path / page_at   the path of the shop's page the chat was opened on when they last wrote (no query, no
--                         fragment, at most 200 characters): shown to the team in the hand-off brief.
--   seen_at               the last time the open chat asked for news (it asks every 20 s while it is open): a reply
--                         written after that went unseen, so it may go by e-mail.
--   mailed_at             the newest reply already sent to them by e-mail: never the same reply twice.
--
-- `channel` is always 'web_chat' and `identity` the visitor's handle, so erasure finds the rows by the customer's
-- handles ('any-identity', as ig_comments are), and erase_customer_rows deletes them with the customer.
-- =============================================================================

create table if not exists web_chat_visits (
  business_id  uuid not null references businesses(id) on delete cascade,
  channel      text not null default 'web_chat' check (channel = 'web_chat'),
  identity     text not null check (identity ~ '^[A-Za-z0-9_-]{32}$'),
  page_path    text check (page_path is null or (page_path ~ '^/' and length(page_path) <= 200)),
  page_at      timestamptz,
  seen_at      timestamptz,
  mailed_at    timestamptz,
  primary key (business_id, identity)
);

alter table web_chat_visits enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'web_chat_visits' and policyname = 'web_chat_visits_tenant') then
    create policy web_chat_visits_tenant on web_chat_visits
      for all to nomi_app
      using (business_id = current_business_id())
      with check (business_id = current_business_id());
  end if;
end $$;
grant select, insert, update on web_chat_visits to nomi_app;
revoke delete, truncate on web_chat_visits from nomi_app;
drop policy if exists not_for_accountants on web_chat_visits;
create policy not_for_accountants on web_chat_visits as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));

-- ── Erasure: rename and wrap, as 0247 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0283()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0283;
  end if;
  if to_regprocedure('erase_customer_rows_before_0283(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0283;
  end if;
end $$;

create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0283()
  union all select 'web_chat_visits', 'erase', null::text[], null::text[], null::text[], 'any-identity'
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0283() from public;

-- The visitor's rows go first, while their handles are still on record to find them by; counted under 'erased'.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_visits bigint;
begin
  delete from web_chat_visits v using client_channels cc
   where v.business_id = p_business and cc.business_id = p_business and cc.client_id = p_client
     and cc.channel = 'web_chat' and v.identity = cc.channel_user_id;
  get diagnostics v_visits = row_count;
  v_counts := erase_customer_rows_before_0283(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{erased}',
    erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'web_chat_visits', v_visits));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0283(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (283, 'web_chat_visits')
  on conflict (version) do nothing;
