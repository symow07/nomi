-- 0262 — what a customer costs, by model and by kind of call (jury fix B11; the operator's cost report).
--
-- `usage_ledger` (0101, T7) counts every paid call a workspace made on a UTC day, all in one sum: it cannot say
-- whether the money went to the writer, the analyser, Copilot, translations or replays, nor which model was paid.
-- `usage_calls` is the same spend, split: one row per workspace, UTC day, kind of call and the model that really
-- answered (the failover client's mark, 0166). It is written beside the ledger, in the same transaction, from the
-- calls the work noted while it ran (src/llm/meter.ts). A call made where nothing noted it is still on the ledger;
-- the report shows the difference as "not split" rather than guess.
--
-- Nothing in it is about a customer: counts and token sums only.
--
-- And, for jury fix B9, a procedure may hold twelve lines instead of eight: a question, its choices ("If they want a
-- refund: hand to me") and what follows. The choices themselves are in the steps' own json, which 0229 already keeps.

create table if not exists usage_calls (
  business_id uuid not null references businesses(id) on delete cascade,
  day date not null,
  kind text not null check (kind in (
    'analyser','writer','copilot','translation','replay','vision','reading','staff_group','transcription','other')),
  model text not null check (length(model) between 1 and 80),
  calls integer not null default 0 check (calls >= 0),
  input_tokens bigint not null default 0 check (input_tokens >= 0),
  cached_input_tokens bigint not null default 0 check (cached_input_tokens >= 0),
  output_tokens bigint not null default 0 check (output_tokens >= 0),
  primary key (business_id, day, kind, model)
);

alter table usage_calls enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'usage_calls' and policyname = 'usage_calls_tenant') then
    create policy usage_calls_tenant on usage_calls for all to nomi_app
      using (business_id = current_business_id()) with check (business_id = current_business_id());
  end if;
end $$;
drop policy if exists not_for_accountants on usage_calls;
create policy not_for_accountants on usage_calls as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));
grant select, insert, update on usage_calls to nomi_app;
revoke delete, truncate on usage_calls from nomi_app;

-- ── the operator's report: every workspace, one UTC month ──────────────────────────────────────────────────────────
-- Read only by the owner of the installation's own workspace (the page checks it, as the technical details do).
-- Counts, never a customer's words or address.

-- The split calls of the month, per workspace, kind and model.
create or replace function cost_calls_month(p_month date)
returns table (business_id uuid, kind text, model text, calls bigint, input_tokens bigint,
               cached_input_tokens bigint, output_tokens bigint)
language sql stable security definer set search_path = public as $$
  select u.business_id, u.kind, u.model, sum(u.calls)::bigint, sum(u.input_tokens)::bigint,
         sum(u.cached_input_tokens)::bigint, sum(u.output_tokens)::bigint
    from usage_calls u
   where u.day >= date_trunc('month', p_month)::date
     and u.day < (date_trunc('month', p_month) + interval '1 month')::date
   group by u.business_id, u.kind, u.model;
$$;
revoke all on function cost_calls_month(date) from public;
grant execute on function cost_calls_month(date) to nomi_app;

-- Each workspace that spent anything in the month: its name, whether it is a Practice copy, the ledger's own totals
-- (the whole spend, split or not) and the customers the assistant answered in the UTC month — a reply the assistant
-- wrote went out to them (origin 'employee', a sent status), as the monthly report counts them; a conversation with
-- no customer row counts as its own customer. In a Practice copy every conversation is practice, and they count:
-- that is what Practice traffic costs.
create or replace function cost_workspaces_month(p_month date)
returns table (business_id uuid, name text, practice boolean, calls bigint, input_tokens bigint,
               cached_input_tokens bigint, output_tokens bigint, turns bigint, customers_answered bigint)
language sql stable security definer set search_path = public as $$
  with m as (
    select date_trunc('month', p_month)::date as d0, (date_trunc('month', p_month) + interval '1 month')::date as d1
  ), l as (
    select u.business_id, sum(u.llm_calls)::bigint as calls, sum(u.input_tokens)::bigint as input_tokens,
           sum(u.cached_input_tokens)::bigint as cached_input_tokens, sum(u.output_tokens)::bigint as output_tokens,
           sum(u.turns)::bigint as turns
      from usage_ledger u, m where u.day >= m.d0 and u.day < m.d1
     group by u.business_id
  ), a as (
    select o.business_id, count(distinct coalesce(c.client_id::text, c.id::text))::bigint as n
      from outbound_messages o join conversations c on c.id = o.conversation_id, m
     where o.origin = 'employee' and o.status in ('sent', 'delivered', 'read')
       and o.sent_at >= (m.d0::timestamp at time zone 'UTC') and o.sent_at < (m.d1::timestamp at time zone 'UTC')
     group by o.business_id
  )
  select b.id, b.name, b.practice_of is not null, coalesce(l.calls, 0), coalesce(l.input_tokens, 0),
         coalesce(l.cached_input_tokens, 0), coalesce(l.output_tokens, 0), coalesce(l.turns, 0), coalesce(a.n, 0)
    from businesses b left join l on l.business_id = b.id left join a on a.business_id = b.id
   where l.business_id is not null or a.business_id is not null
   order by b.name;
$$;
revoke all on function cost_workspaces_month(date) from public;
grant execute on function cost_workspaces_month(date) to nomi_app;

-- ── jury fix B9: a procedure may have twelve lines (a question, its choices and what follows) ──────────────────────
-- 0229 made the check inline, so its name is Postgres's own; it is found by what it says.
do $$
declare r record;
begin
  for r in
    select c.conname from pg_constraint c
     where c.contype = 'c' and c.conrelid = 'procedures'::regclass
       and pg_get_constraintdef(c.oid) like '%jsonb_array_length(steps)%'
  loop
    execute format('alter table procedures drop constraint %I', r.conname);
  end loop;
end $$;
alter table procedures add constraint procedures_steps_check
  check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 12);

insert into _migrations (version, name) values (262, 'usage_calls')
  on conflict (version) do nothing;
