-- ---------------------------------------------------------------------------
-- 0249 — THE DESK'S ALERTS (jury fix C4, 2026-12-01; the owner's decision Q3 in the master prompt: "A reply waiting
-- for approval is a quiet alert today. Push it? Yes: batched, respecting quiet hours, plus one warning before the
-- channel's window closes"; and "failed deliveries alert too").
--
-- Until now only two things reached the owner outside Nomi (the warmth run, phase 8): an order waiting for the tap and
-- a hand-over. Three more now leave, each BATCHED per workspace and only outside the owner's quiet hours:
--
--   · replies_waiting  — replies drafted for the owner's OK that waited ten minutes and were not yet told of;
--   · window_closing   — a customer who waits for the business (a reply for the OK, a hand-over, or nobody answered
--                        them) on a channel whose 24-hour window closes within three hours: once per window;
--   · delivery_failed  — a message that did not reach the customer (refused by the channel, or stopped by Nomi's own
--                        send gate) in the last day.
--
-- `desk_alert_claims` remembers what was told, one row per thing (a draft, a conversation's window, a message), so a
-- sweep every five minutes tells each once. A claim is made only when the owner is outside their quiet hours (the
-- morning summary's own rule, 0150): in quiet hours nothing is claimed, so it is told when they end. Claims older than
-- thirty days are pruned. A practice copy, a suspended workspace and a sender set aside (0248) are never told of.
-- The table says nothing about a customer: a claim's ref is an md5 of what it told of (a draft, a conversation's window,
-- a message), which links to nobody once that row is gone. It goes with the workspace; for erasure it is `unrelated`.
-- ---------------------------------------------------------------------------

create table if not exists desk_alert_claims (
  business_id uuid not null references businesses(id) on delete cascade,
  kind        text not null check (kind in ('replies_waiting', 'window_closing', 'delivery_failed')),
  ref         text not null check (ref ~ '^[0-9a-f]{32}$'),
  claimed_at  timestamptz not null default now(),
  primary key (business_id, kind, ref)
);
alter table desk_alert_claims enable row level security;
-- Only the sweep's function writes or reads it; the app role sees nothing.
revoke all on desk_alert_claims from public;
revoke all on desk_alert_claims from nomi_app;
-- A sales record, like every table under row security that is not the books': never the accountant's.
drop policy if exists not_for_accountants on desk_alert_claims;
create policy not_for_accountants on desk_alert_claims as restrictive for all
  using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()));

-- The claims due now, one row per workspace and kind: how many, and the conversation when there is just one.
create or replace function claim_desk_alerts()
returns table (business_id uuid, kind text, n integer, conversation_id uuid)
language plpgsql volatile security definer set search_path = public as $$
#variable_conflict use_column
begin
  delete from desk_alert_claims where claimed_at < now() - interval '30 days';
  return query
  with zones as materialized (select name from pg_timezone_names),
  awake as (
    select b.id as business_id
      from businesses b
      join people p on p.business_id = b.id and p.is_owner and p.archived_at is null
      left join zones z on z.name = b.timezone
      cross join lateral (select extract(hour from now() at time zone coalesce(z.name, 'UTC')) as h) l
     where b.practice_of is null
       and not exists (select 1 from workspace_suspensions s where s.business_id = b.id and s.restored_at is null)
       and not (p.quiet_from is not null and p.quiet_until is not null and case
             when p.quiet_from < p.quiet_until then l.h >= p.quiet_from and l.h < p.quiet_until
             else l.h >= p.quiet_from or l.h < p.quiet_until end)
  ),
  waiting_drafts as (
    select d.business_id, 'replies_waiting'::text as kind, md5('draft:' || d.id::text) as ref, d.conversation_id
      from drafts d
      join awake a on a.business_id = d.business_id
      join conversations c on c.id = d.conversation_id
      join clients cl on cl.id = c.client_id
     where d.status = 'pending'
       and d.created_at <= now() - interval '10 minutes' and d.created_at > now() - interval '2 days'
       and cl.not_customer_at is null and not c.owner_testing
  ),
  last_in as (
    select c.business_id, c.id as conversation_id,
           (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound') as at,
           (select m.direction from messages m where m.conversation_id = c.id order by m.sent_at desc, m.id desc limit 1) as last_dir
      from conversations c
      join awake a on a.business_id = c.business_id
      join clients cl on cl.id = c.client_id
     where c.channel in ('whatsapp', 'instagram', 'messenger') and c.is_active
       and cl.not_customer_at is null and not c.owner_testing
  ),
  closing as (
    select l.business_id, 'window_closing'::text as kind,
           md5('window:' || l.conversation_id::text || ':' || floor(extract(epoch from l.at))::bigint::text) as ref, l.conversation_id
      from last_in l
      join conversations c on c.id = l.conversation_id
     where l.at > now() - interval '24 hours' and l.at <= now() - interval '21 hours'
       and (l.last_dir = 'inbound' or c.assigned_to = 'unclaimed'
            or exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending'))
  ),
  failed as (
    select o.business_id, 'delivery_failed'::text as kind, md5('sent:' || o.id::text) as ref, o.conversation_id
      from outbound_messages o
      join awake a on a.business_id = o.business_id
      join conversations c on c.id = o.conversation_id
      join clients cl on cl.id = c.client_id
     where (o.status = 'failed' or (o.status = 'canceled' and o.cancel_reason is not null))
       and o.created_at > now() - interval '1 day'
       and cl.not_customer_at is null and not c.owner_testing
  ),
  due as (
    select * from waiting_drafts union all select * from closing union all select * from failed
  ),
  ins as (
    insert into desk_alert_claims (business_id, kind, ref)
    select d.business_id, d.kind, d.ref from due d
    on conflict do nothing
    returning desk_alert_claims.business_id, desk_alert_claims.kind, desk_alert_claims.ref
  )
  select i.business_id, i.kind, count(*)::int as n,
         case when count(distinct d.conversation_id) = 1 then min(d.conversation_id::text)::uuid end as conversation_id
    from ins i join due d on d.business_id = i.business_id and d.kind = i.kind and d.ref = i.ref
   group by i.business_id, i.kind;
end $$;
revoke all on function claim_desk_alerts() from public;
grant execute on function claim_desk_alerts() to nomi_app;

-- ── Erasure: rename and wrap, as 0247 does ────────────────────────────────────────────────────────────────────────
do $$
begin
  if to_regprocedure('customer_erasure_contract_before_0249()') is null then
    alter function customer_erasure_contract() rename to customer_erasure_contract_before_0249;
  end if;
end $$;

-- Extended, never replaced: the claims hold no customer (an md5 of an id), so they are `unrelated`.
create function customer_erasure_contract()
returns table (tbl text, action text, clear text[], blank text[], detach text[], match text)
language sql immutable set search_path = public as $$
  select * from customer_erasure_contract_before_0249()
  union all select t, 'unrelated', null::text[], null::text[], null::text[], null::text from unnest(array['desk_alert_claims']) t
$$;
revoke all on function customer_erasure_contract() from public;
revoke all on function customer_erasure_contract_before_0249() from public;

insert into _migrations (version, name) values (249, 'desk_alerts')
  on conflict (version) do nothing;
