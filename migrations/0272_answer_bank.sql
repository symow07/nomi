-- =============================================================================
-- 0272 — THE ANSWER BANK: EVERY GOOD REPLY IS KEPT, AND ASKED AGAIN, IT IS SAID AGAIN (rule 153)
--
-- The owner, 2026-12-09: "every response … the LLM generates should be in a loop and get stored in the database as a
-- response that Nomi gets trained on … if none of the fallbacks works anymore, Nomi should still be able to respond if
-- a question has been already asked … it makes it fluent and will make it cost less with time."
--
-- EVERYTHING IS KEPT (the owner, 20:15 UTC: "Nomi learns from everything"). Every reply the writer wrote, whatever
-- became of it, and every reply the owner typed to a customer, with the customer's question before it, per workspace:
--   · `sent_alone`    — the writer's reply went out alone; said again from 24 hours later, and never if a person wrote
--                       in that conversation in those 24 hours (a correction) — read by `answer_bank_find`;
--   · `model_draft`   — the writer's reply waits for the owner (`awaiting`); sent, it becomes `approved`, or
--                       `owner_edited` with the owner's words; skipped, it stays, `retired`;
--   · `owner_typed`   — the owner's own reply, in Nomi or in the channel's own app;
--   · `model_unsent`  — written and never sent nor drafted (the operator's switch; a hand-off that replaced it);
--   · `model_refused` — an attempt a guard refused (`refused`, `why_not` says which guard): kept, never said.
--
-- KEPT IS NOT SAID AGAIN. Only a `reusable` row is ever said to another customer, and only once it is `active`. Not
-- reusable, with the reason in `why_not`: one that names its customer or carries an address, a link or a long number
-- (`personal`: one customer's details never reach another), one about a customer's own order, a procedure step,
-- several products, a refused price, an identity question, a test conversation or a language nobody could tell.
-- `priced` marks an answer given with a price worked out: said again only where a price is worked out again, and
-- every figure in it must be today's (the turn's own guards, src/pipeline/turn.ts).
--
-- Asked again — the same language, the same product, the same stage of the conversation, a question that means the
-- same (its meaning when one was made, else its words) — the kept answer is said again without the writer. Every
-- guard still reads it. With every model provider down, a question asked in nearly the same words is answered from
-- here alone.
--
-- What is kept is the customer's question and the business's answer, in that conversation: erased with the customer
-- (the contract below), deleted with the conversation. A newer answer from the owner to the same question retires the
-- older ones (`retired`); nothing is ever deleted by the app.
-- =============================================================================

create table if not exists answer_bank (
  id               uuid primary key default gen_random_uuid(),
  business_id      uuid not null references businesses(id) on delete cascade,
  conversation_id  uuid not null references conversations(id) on delete cascade,
  turn_message_id  text not null,
  attempt          smallint not null default 0 check (attempt between 0 and 9),
  draft_id         uuid,
  question         text not null check (length(question) between 1 and 4000),
  question_key     text not null check (length(question_key) between 1 and 2000),
  language         text not null check (language ~ '^[a-z]{2,3}$'),
  product_id       uuid references products(id) on delete cascade,
  phase            text not null,
  first_message    boolean not null default false,
  priced           boolean not null default false,
  answer           text not null check (length(answer) between 1 and 8000),
  source           text not null check (source in
                     ('sent_alone', 'model_draft', 'approved', 'owner_edited', 'owner_typed', 'model_unsent', 'model_refused')),
  status           text not null default 'active' check (status in ('awaiting', 'active', 'retired', 'refused')),
  reusable         boolean not null default false,
  why_not          text[] not null default '{}',
  active_from      timestamptz not null default now(),
  meaning          real[],
  uses             integer not null default 0,
  last_used_at     timestamptz,
  created_at       timestamptz not null default now(),
  retired_at       timestamptz,
  retired_by       text,
  unique (business_id, turn_message_id, attempt),
  check (not reusable or cardinality(why_not) = 0)
);
create index if not exists answer_bank_lookup on answer_bank (business_id, language, phase, status) where reusable;
create index if not exists answer_bank_key_trgm on answer_bank using gin (question_key gin_trgm_ops);
create index if not exists answer_bank_conversation on answer_bank (conversation_id);
create index if not exists answer_bank_draft on answer_bank (draft_id) where draft_id is not null;

comment on table answer_bank is
  '0272 (rule 153): every reply the writer wrote and every reply the owner typed, with the question before it; only reusable, active rows are said again.';

alter table answer_bank enable row level security;
drop policy if exists answer_bank_tenant on answer_bank;
create policy answer_bank_tenant on answer_bank for all to nomi_app
  using (business_id = current_business_id()) with check (business_id = current_business_id());
drop policy if exists not_for_accountants on answer_bank;
create policy not_for_accountants on answer_bank as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert on answer_bank to nomi_app;
-- Only what the owner's decision, a use and a retirement change: never the question, the frame or who it came from.
revoke update, delete, truncate on answer_bank from nomi_app;
grant update (answer, source, status, reusable, why_not, active_from, uses, last_used_at, retired_at, retired_by) on answer_bank to nomi_app;

-- A kept answer said again is a turn's answer path of its own.
alter table turns drop constraint if exists turns_answer_path_check;
alter table turns add constraint turns_answer_path_check
  check (answer_path is null or answer_path in (
    'silent','handoff','fast_path','canned','order_flow',
    'order_status','taught_answer','stand_in','model','banked'));

/*
 * The one reading of "the same question asked again". In force: reusable, active, its day passed, and — for one sent alone —
 * no person wrote in that conversation in the day after it (a person stepping in reads as a correction). The same
 * language, product, stage, first-message-or-not and priced-or-not. Close enough: its meaning at p_meaning_min or more where both
 * have one, else its words at p_words_min or more (trigram similarity of the folded question). The owner's own
 * words first, then the closest, then the newest.
 */
create or replace function answer_bank_find(
  p_language text, p_product uuid, p_phase text, p_first boolean, p_priced boolean,
  p_key text, p_meaning real[], p_meaning_min real, p_words_min real)
returns table (id uuid, question text, answer text, source text, closeness real, via text)
language sql stable set search_path = public as $$
  with fit as (
    select b.id, b.question, b.answer, b.source,
           meaning_closeness(b.meaning, p_meaning) as m,
           similarity(b.question_key, p_key) as w,
           b.created_at
      from answer_bank b
     where b.business_id = current_business_id()
       and b.reusable and b.status = 'active' and b.active_from <= now() and b.priced = p_priced
       and b.language = p_language and b.phase = p_phase and b.first_message = p_first
       and b.product_id is not distinct from p_product
       and (b.source <> 'sent_alone' or (
             not exists (select 1 from outbound_messages o
                          where o.conversation_id = b.conversation_id and o.origin = 'owner'
                            and o.created_at > b.created_at and o.created_at <= b.created_at + interval '24 hours')
             and not exists (select 1 from messages m
                              where m.conversation_id = b.conversation_id and m.direction = 'outbound'
                                and m.external_id like 'echo:%'
                                and m.sent_at > b.created_at and m.sent_at <= b.created_at + interval '24 hours')))
  )
  select f.id, f.question, f.answer, f.source,
         (case when f.m is not null and f.m >= p_meaning_min then f.m else f.w end)::real as closeness,
         (case when f.m is not null and f.m >= p_meaning_min then 'meaning' else 'words' end) as via
    from fit f
   where (f.m is not null and f.m >= p_meaning_min) or f.w >= p_words_min
   order by (f.source <> 'sent_alone') desc, closeness desc, f.created_at desc
   limit 1
$$;
revoke all on function answer_bank_find(text, uuid, text, boolean, boolean, text, real[], real, real) from public;
grant execute on function answer_bank_find(text, uuid, text, boolean, boolean, text, real[], real, real) to nomi_app;

-- ── Erasure: rename and wrap, as 0247 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0272()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0272;
  end if;
  if to_regprocedure('customer_erasure_edges_before_0272()') is null then
    alter function customer_erasure_edges() rename to customer_erasure_edges_before_0272;
  end if;
  if to_regprocedure('erase_customer_rows_before_0272(uuid, uuid, uuid, boolean)') is null then
    alter function erase_customer_rows(uuid, uuid, uuid, boolean) rename to erase_customer_rows_before_0272;
  end if;
end $$;

-- A customer's question, and what they were told, are theirs, and go with them.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0272()
  union all select 'answer_bank', 'erase', null::text[], null::text[], null::text[], null::text
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0272() from public;

create function customer_erasure_edges() returns table (child text, col text, parent text, pcol text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_edges_before_0272()
  union all select 'answer_bank', 'conversation_id', 'conversations', 'id'
$$;
revoke all on function customer_erasure_edges() from public;
revoke all on function customer_erasure_edges_before_0272() from public;

create function erase_customer_rows(p_business uuid, p_client uuid, p_request uuid, p_restored boolean default false)
returns jsonb
language plpgsql volatile security definer set search_path = public set row_security = off as $$
declare
  v_counts jsonb;
  v_rows bigint;
begin
  delete from answer_bank b using conversations c
   where b.business_id = p_business and c.id = b.conversation_id
     and c.business_id = p_business and c.client_id = p_client;
  get diagnostics v_rows = row_count;
  v_counts := erase_customer_rows_before_0272(p_business, p_client, p_request, p_restored);
  return jsonb_set(v_counts, '{erased}',
    erasure_add(coalesce(v_counts -> 'erased', '{}'::jsonb), 'answer_bank', v_rows));
end $$;
revoke all on function erase_customer_rows(uuid, uuid, uuid, boolean) from public;
revoke all on function erase_customer_rows_before_0272(uuid, uuid, uuid, boolean) from public;

insert into _migrations (version, name) values (272, 'answer_bank')
  on conflict (version) do nothing;
