-- ---------------------------------------------------------------------------
-- 0250 — WHO HAS THIS CONVERSATION OPEN, AND WHEN EACH PERSON LAST OPENED IT (jury fix C9, 2026-12-01; the master
-- prompt: "Mine/Unassigned views, counts, 'X is viewing', a warning before sending into a held conversation, the
-- 'opened' mark per person, the assignee in the header").
--
-- 0223 kept one "opened" per conversation: whoever opened it, the row stopped being bold for everyone. Three people on
-- one Inbox need their own. And nothing said that a colleague had the same conversation open now, so two people could
-- answer one customer twice (DESK-3).
--
-- One row per conversation and person on the team:
--   · opened_at — when this person last opened the conversation's page (their own bold row: rule 86, per person now);
--   · seen_at   — when their open page last asked "anything new?" (every twenty seconds while it is in view): within a
--                 minute, they are viewing it now.
-- The customer's: erased with them (the customer's erasure deletes it first, while their conversations still find it).
-- Written by the app in its own workspace; a person's row only by themselves (the route names the session's person).
-- ---------------------------------------------------------------------------

create table if not exists conversation_readers (
  business_id     uuid not null references businesses(id) on delete cascade,
  conversation_id uuid not null references conversations(id) on delete cascade,
  person_id       uuid not null references people(id) on delete cascade,
  opened_at       timestamptz not null default now(),
  seen_at         timestamptz not null default now(),
  primary key (conversation_id, person_id)
);
create index if not exists conversation_readers_person on conversation_readers (person_id, conversation_id);

comment on table conversation_readers is
  '0250: when each person on the team last opened a conversation (their own unread mark) and last had it open (viewing now).';

alter table conversation_readers enable row level security;
drop policy if exists conversation_readers_tenant on conversation_readers;
create policy conversation_readers_tenant on conversation_readers for all to nomi_app
  using (business_id = current_business_id()) with check (business_id = current_business_id());
-- Who has a conversation open is the sales side's; the accountant never sees it.
drop policy if exists not_for_accountants on conversation_readers;
create policy not_for_accountants on conversation_readers as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert on conversation_readers to nomi_app;
grant update (opened_at, seen_at) on conversation_readers to nomi_app;
revoke delete, truncate on conversation_readers from nomi_app;

-- ── Erasure: rename and wrap, as 0247 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0250()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0250;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0250()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0250;
  end if;
  if to_regprocedure('erase_customer_rows_before_0250(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0250;
  end if;
end $$;

-- Who opened a customer's conversation is about that customer, and goes with them.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0250()
  union all select 'conversation_readers', 'erase', null::text[], null::text[], null::text[], null::text
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0250() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0250()
  union all select 'conversation_readers', 'conversation_id', 'conversations', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0250() from public;

-- erase_customer_rows, wrapped: the customer's readers go first (their conversations are still there to find them by),
-- counted under 'erased'.
create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_readers bigint;
begin
  delete from conversation_readers r using conversations c
   where r.business_id = p_business and c.id = r.conversation_id
     and c.business_id = p_business and c.client_id = p_client;
  get diagnostics v_readers = row_count;
  v_counts := erase_customer_rows_before_0250(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{erased}',
    erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'conversation_readers', v_readers));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0250(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (250, 'conversation_readers')
  on conflict (version) do nothing;
