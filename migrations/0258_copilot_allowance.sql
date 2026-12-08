-- 0258 — Copilot's own daily allowance (jury fix H3, DESK-9).
--
-- Every model call Copilot makes for the people of a workspace (a question on its page or beside a conversation,
-- "Suggest a reply", a hand-off's summary, a draft's translation, a rewrite in the reply box) was counted against the
-- one daily allowance the assistant needs to answer customers. Three curious teammates could silence the assistant
-- for real customers by the afternoon ("today's allowance is used up").
--
-- From here the ledger still counts EVERY paid call in its totals (rule 29: the pricing dataset, the installation's
-- ceiling in spend_breaker_held(), the operator's figures all read the totals and are unchanged), and also records
-- which part of them was Copilot's:
--
--   · usage_ledger.copilot_calls / copilot_tokens — the part of llm_calls and of input + output tokens that was
--     Copilot's. Always <= the totals.
--   · allowance_today() — the assistant's allowance now counts the totals MINUS Copilot's part.
--   · claim_allowance_alerts() — the owner's 80% / 100% e-mails about the assistant's allowance, the same.
--   · copilot_allowance_today() — Copilot's part today, for the CURRENT business, read from the workspace that pays
--     (a practice copy spends its owner's, as allowance_today does). Its cap is the code's (src/db/allowance.ts,
--     COPILOT_CALLS_A_DAY), the same for every workspace.
--
-- Rows written before this migration have 0 in both: their Copilot calls stay counted as the assistant's, as they
-- were when they were spent.

alter table usage_ledger add column if not exists copilot_calls integer not null default 0;
alter table usage_ledger add column if not exists copilot_tokens bigint not null default 0;

-- Re-made from 0101 (its latest definition): the same, with Copilot's part left out of the used figures.
create or replace function allowance_today()
returns table (daily_llm_calls integer, daily_tokens bigint, soft_warn_pct integer, on_exceeded text,
               used_calls integer, used_tokens bigint, photo_reads integer)
language sql stable security definer set search_path = public as $$
  select b.daily_llm_calls, b.daily_tokens, b.soft_warn_pct, b.on_exceeded,
         greatest(coalesce(u.llm_calls, 0) - coalesce(u.copilot_calls, 0), 0),
         greatest(coalesce(u.input_tokens, 0) + coalesce(u.output_tokens, 0) - coalesce(u.copilot_tokens, 0), 0),
         coalesce(u.photo_reads, 0)
    from businesses me
    left join tenant_budgets b on b.business_id = coalesce(me.practice_of, me.id)
    left join usage_ledger u on u.business_id = coalesce(me.practice_of, me.id)
                            and u.day = (now() at time zone 'UTC')::date
   where me.id = current_business_id();
$$;
revoke all on function allowance_today() from public;
grant execute on function allowance_today() to nomi_app;

create or replace function copilot_allowance_today()
returns table (used_calls integer, used_tokens bigint)
language sql stable security definer set search_path = public as $$
  select coalesce(u.copilot_calls, 0), coalesce(u.copilot_tokens, 0)
    from businesses me
    left join usage_ledger u on u.business_id = coalesce(me.practice_of, me.id)
                            and u.day = (now() at time zone 'UTC')::date
   where me.id = current_business_id();
$$;
revoke all on function copilot_allowance_today() from public;
grant execute on function copilot_allowance_today() to nomi_app;

-- Re-made from 0101 (its latest definition): the same, with Copilot's part left out of the percentage.
create or replace function claim_allowance_alerts()
returns table (business_id uuid, used boolean, pct integer)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'UTC')::date;
begin
  return query
  with pct as (
    select b.business_id, b.soft_warn_pct,
           greatest(100.0 * greatest(coalesce(u.llm_calls, 0) - coalesce(u.copilot_calls, 0), 0) / nullif(b.daily_llm_calls, 0),
                    100.0 * greatest(coalesce(u.input_tokens, 0) + coalesce(u.output_tokens, 0) - coalesce(u.copilot_tokens, 0), 0)
                      / nullif(b.daily_tokens, 0)) as p
      from tenant_budgets b
      join businesses z on z.id = b.business_id and z.practice_of is null and z.is_active
      left join usage_ledger u on u.business_id = b.business_id and u.day = v_day
     where b.on_exceeded = 'pause'
  ), due as (
    select pct.business_id, 'warn'::text as level from pct where pct.p >= pct.soft_warn_pct
    union all
    select pct.business_id, 'used'::text from pct where pct.p >= 100
  ), claimed as (
    insert into allowance_alerts (business_id, day, level)
    select due.business_id, v_day, due.level from due
    on conflict do nothing
    returning allowance_alerts.business_id, allowance_alerts.level
  )
  select claimed.business_id, bool_or(claimed.level = 'used'), floor(max(pct.p))::integer
    from claimed join pct on pct.business_id = claimed.business_id
   group by claimed.business_id;
end $$;
revoke all on function claim_allowance_alerts() from public;
grant execute on function claim_allowance_alerts() to nomi_app;

insert into _migrations (version, name) values (258, 'copilot_allowance')
  on conflict (version) do nothing;
