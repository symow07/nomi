-- =============================================================================
-- 0287 · THE OPERATOR'S CONSOLE (rule 195; the owner, 2026-12-15: "the admin dashboard that i check everything from")
--
-- Until now every look across workspaces and every operator decision ran through tools/*.mjs on the ADMIN connection.
-- The console at /operator does the same work from a browser, and this migration is its whole reach into the data:
--
--   operators          who is an operator: a person, written ONLY by tools/operators.mjs on the admin connection.
--                      Not a workspace role: an owner of a workspace is not an operator because she is an owner.
--   operator_codes     the code e-mailed before a console session opens (hash only, ten minutes, five tries).
--   operator_sessions  a console session: a token's SHA-256 (the token itself is only in the operator's cookie),
--                      eight hours at most, thirty minutes idle.
--   operator_audit     every console read and every console action, by whom, from which session, on which workspace.
--
-- To the application role all four tables do not exist (no grant, no policy). The app reaches them, and every other
-- workspace's rows, only through the definer functions below, and every one of those that reads or changes anything
-- first passes `operator_gate`: a live session of a person who is still an operator, else it refuses (42501). So a
-- bug that calls one of them without a session reads nothing, and every call that passes leaves an audit row.
--
-- Counts, names, states and ids only: nothing a customer wrote is returned by any function here.
-- Additive: nothing existing changes.
-- =============================================================================

create table if not exists operators (
  person_id   uuid primary key references people(id) on delete cascade,
  added_by    text not null check (length(btrim(added_by)) between 1 and 120),
  added_at    timestamptz not null default now(),
  removed_at  timestamptz,
  removed_by  text check (removed_by is null or length(btrim(removed_by)) between 1 and 120),
  check ((removed_at is null) = (removed_by is null))
);

create table if not exists operator_codes (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references people(id) on delete cascade,
  code_hash   text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  issued_at   timestamptz not null default now(),
  expires_at  timestamptz not null,
  tries       integer not null default 0 check (tries between 0 and 5),
  used_at     timestamptz
);
create index if not exists operator_codes_person on operator_codes (person_id, issued_at desc);

create table if not exists operator_sessions (
  id            uuid primary key default gen_random_uuid(),
  token_hash    text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  person_id     uuid not null references people(id) on delete cascade,
  started_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  expires_at    timestamptz not null,
  ended_at      timestamptz
);

create table if not exists operator_audit (
  id                bigint generated always as identity primary key,
  at                timestamptz not null default now(),
  person_id         uuid references people(id) on delete set null,
  session_id        uuid references operator_sessions(id) on delete set null,
  action            text not null check (action ~ '^[a-z][a-z_.]{1,59}$'),
  target_workspace  uuid,
  detail            jsonb check (detail is null or pg_column_size(detail) <= 4000),
  outcome           text check (outcome is null or outcome ~ '^[a-z][a-z_]{0,39}$')
);
create index if not exists operator_audit_at on operator_audit (at desc);

do $$
declare t text;
begin
  foreach t in array array['operators', 'operator_codes', 'operator_sessions', 'operator_audit'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from nomi_app', t);
    -- Like every table that is not the books: never an accountant's (0177), even though the app role has no grant.
    execute format('drop policy if exists not_for_accountants on %I', t);
    execute format('create policy not_for_accountants on %I as restrictive for all using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()))', t);
  end loop;
end $$;

-- ── the session ──────────────────────────────────────────────────────────────────────────────────────────────────
-- The idle and absolute limits, in one place.
create or replace function operator_session_live(s operator_sessions) returns boolean
language sql stable as $$
  select s.ended_at is null and s.expires_at > now() and s.last_seen_at > now() - interval '30 minutes'
$$;

/** Is this person an operator now? (The console's door asks before it offers a code.) */
create or replace function operator_is(p_person uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from operators o join people p on p.id = o.person_id
                  where o.person_id = p_person and o.removed_at is null and p.archived_at is null)
$$;

/** A code for this person, if they are an operator: the older unused ones lapse; at most five in fifteen minutes. */
create or replace function operator_code_issue(p_person uuid, p_code_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not operator_is(p_person) then return false; end if;
  perform pg_advisory_xact_lock(hashtext('operator_code:' || p_person::text));
  if (select count(*) from operator_codes where person_id = p_person and issued_at > now() - interval '15 minutes') >= 5 then
    insert into operator_audit (person_id, action, outcome) values (p_person, 'code.send', 'slowed');
    return false;
  end if;
  update operator_codes set expires_at = least(expires_at, now()) where person_id = p_person and used_at is null;
  insert into operator_codes (person_id, code_hash, expires_at) values (p_person, p_code_hash, now() + interval '10 minutes');
  -- 'issued', not 'sent': the mail goes after this commits, and a mail that fails is logged by operator_code_unsent.
  insert into operator_audit (person_id, action, outcome) values (p_person, 'code.send', 'issued');
  return true;
end $$;

/** The mail with the code did not go: the code lapses (nobody holds it) and the log says so. */
create or replace function operator_code_unsent(p_person uuid) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  update operator_codes set expires_at = least(expires_at, now()) where person_id = p_person and used_at is null;
  insert into operator_audit (person_id, action, outcome) values (p_person, 'code.send', 'not_sent');
end $$;

/** The code, spent: a session opens. 'opened' | 'wrong' | 'expired' | 'not_operator'. */
create or replace function operator_session_open(p_person uuid, p_code_hash text, p_token_hash text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare c operator_codes; sid uuid;
begin
  if not operator_is(p_person) then return 'not_operator'; end if;
  select * into c from operator_codes where person_id = p_person and used_at is null and expires_at > now() and tries < 5
   order by issued_at desc limit 1 for update;
  if c.id is null then
    insert into operator_audit (person_id, action, outcome) values (p_person, 'session.open', 'expired');
    return 'expired';
  end if;
  if c.code_hash <> p_code_hash then
    update operator_codes set tries = tries + 1 where id = c.id;
    insert into operator_audit (person_id, action, outcome) values (p_person, 'session.open', 'wrong');
    return 'wrong';
  end if;
  update operator_codes set used_at = now() where id = c.id;
  insert into operator_sessions (token_hash, person_id, expires_at) values (p_token_hash, p_person, now() + interval '8 hours')
  returning id into sid;
  insert into operator_audit (person_id, session_id, action, outcome) values (p_person, sid, 'session.open', 'opened');
  return 'opened';
end $$;

/** Who this session is, or nothing: read by the door on every console request; it also counts as activity. */
create or replace function operator_session_check(p_token_hash text)
returns table (person_id uuid, name text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare s operator_sessions;
begin
  select * into s from operator_sessions where token_hash = p_token_hash;
  if s.id is null or not operator_session_live(s) or not operator_is(s.person_id) then return; end if;
  update operator_sessions set last_seen_at = now() where id = s.id;
  return query select s.person_id, p.name, s.expires_at from people p where p.id = s.person_id;
end $$;

create or replace function operator_session_end(p_token_hash text) returns void
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare s operator_sessions;
begin
  update operator_sessions set ended_at = now() where token_hash = p_token_hash and ended_at is null returning * into s;
  if s.id is not null then
    insert into operator_audit (person_id, session_id, action, outcome) values (s.person_id, s.id, 'session.end', 'ended');
  end if;
end $$;

-- The gate every reader and every action passes. Not granted: only the definer functions call it. Returns the audit
-- row's id and who is acting (their name, for the set_by columns the tools also write).
create or replace function operator_gate(p_token_hash text, p_action text, p_target uuid, p_detail jsonb,
                                         out audit_id bigint, out actor text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare s operator_sessions;
begin
  select * into s from operator_sessions where token_hash = p_token_hash for update;
  if s.id is null or not operator_session_live(s) or not operator_is(s.person_id) then
    raise exception 'operator session refused' using errcode = '42501';
  end if;
  update operator_sessions set last_seen_at = now() where id = s.id;
  insert into operator_audit (person_id, session_id, action, target_workspace, detail)
  values (s.person_id, s.id, p_action, p_target, p_detail) returning id into audit_id;
  select left('operator: ' || p.name, 120) into actor from people p where p.id = s.person_id;
end $$;

create or replace function operator_outcome(p_audit bigint, p_outcome text) returns void
language sql security definer set search_path = public as $$
  update operator_audit set outcome = p_outcome where id = p_audit
$$;

-- ── what the console reads ───────────────────────────────────────────────────────────────────────────────────────

/** Every workspace (practice copies left out): who, where, plan, this month's customers, today's use, channels. */
create or replace function op_workspaces(p_token text)
returns table (id uuid, name text, kind text, country text, created_at timestamptz, signed_up_at timestamptz,
               is_active boolean, suspended boolean, earned_at timestamptz, send_ceiling integer,
               plan_id text, plan_customers integer, billing_status text, trial_ends_at timestamptz, exempt boolean,
               card_saved boolean, customers_month bigint, extra_month bigint, last_customer_at timestamptz,
               last_sign_in_at timestamptz, channels_live bigint, channels_trouble bigint,
               calls_today bigint, tokens_today bigint, quiet_now bigint, flags text[])
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.workspaces', null, null);
  return query
  with m as (select date_trunc('month', now() at time zone 'UTC')::date as d)
  select b.id, b.name, b.kind, b.country, b.created_at, b.signed_up_at, b.is_active,
         exists (select 1 from workspace_suspensions s where s.business_id = b.id and s.restored_at is null),
         b.auto_earned_at, b.daily_send_ceiling,
         w.plan_id, pl.customers_a_month, coalesce(w.status, 'none'), w.trial_ends_at, w.exempt_by is not null,
         w.card_saved_at is not null,
         (select count(*) from customers_answered a, m where a.business_id = b.id and a.month = m.d),
         (select count(*) from customers_answered a, m where a.business_id = b.id and a.month = m.d and a.extra_price_id is not null),
         (select max(cc.last_inbound_at) from client_channels cc join clients cl on cl.id = cc.client_id where cl.business_id = b.id),
         (select max(l.last_login_at) from logins l where l.business_id = b.id and l.archived_at is null),
         (select count(*) from channels ch where ch.business_id = b.id and ch.status = 'connected')
           + (select count(*) from meta_accounts ma where ma.business_id = b.id and ma.archived_at is null and ma.last_error is null),
         (select count(*) from channels ch where ch.business_id = b.id and ch.status in ('needs_attention', 'degraded'))
           + (select count(*) from meta_accounts ma where ma.business_id = b.id and ma.archived_at is null and ma.last_error is not null),
         coalesce((select u.llm_calls::bigint from usage_ledger u where u.business_id = b.id and u.day = (now() at time zone 'UTC')::date), 0),
         coalesce((select (u.input_tokens + u.output_tokens)::bigint from usage_ledger u where u.business_id = b.id and u.day = (now() at time zone 'UTC')::date), 0),
         (select count(*) from conversation_state cs join conversations c on c.id = cs.conversation_id
           where c.business_id = b.id and cs.quiet_until > now()),
         coalesce((select array_agg(distinct f.flag order by f.flag) from ops_flags f where f.business_id = b.id and f.cleared_at is null), '{}')
    from businesses b
    left join workspace_billing w on w.business_id = b.id
    left join plans pl on pl.id = w.plan_id
   where b.practice_of is null
   order by b.signed_up_at desc nulls last, b.created_at desc;
end $$;

/** What the models were asked, per workspace, day, kind and model, between two UTC days (the console prices it). */
create or replace function op_usage(p_token text, p_from date, p_to date)
returns table (business_id uuid, day date, kind text, model text, calls bigint, input_tokens bigint,
               cached_input_tokens bigint, output_tokens bigint)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.usage', null, jsonb_build_object('from', p_from, 'to', p_to));
  return query
  select u.business_id, u.day, u.kind, u.model, u.calls::bigint, u.input_tokens, u.cached_input_tokens, u.output_tokens
    from usage_calls u where u.day >= p_from and u.day <= p_to;
end $$;

/** The installation's day against its ceiling (KS5), as tools/spend-ceiling.mjs reads it. */
create or replace function op_spend(p_token text)
returns table (tokens bigint, calls bigint, max_tokens bigint, max_calls integer, set_at timestamptz, set_by text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.spend', null, null);
  return query select u.tokens::bigint, u.calls::bigint, u.max_tokens::bigint, u.max_calls::integer, l.set_at, l.set_by
    from installation_usage_today() u, installation_limits l where l.id;
end $$;

/** Errors seen in the last fourteen days (app_errors is already redacted: no customer words). */
create or replace function op_errors(p_token text)
returns table (fingerprint text, "where" text, name text, message text, route text, business_id uuid,
               first_seen timestamptz, last_seen timestamptz, count bigint)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.errors', null, null);
  return query select e.fingerprint, e."where", e.name, e.message, e.route, e.business_id, e.first_seen, e.last_seen, e.count
    from app_errors e where e.last_seen > now() - interval '14 days' order by e.last_seen desc limit 200;
end $$;

/** Sends that failed since a moment, grouped by workspace, channel and the provider's reason (never the message). */
create or replace function op_failed_sends(p_token text, p_since timestamptz)
returns table (business_id uuid, channel text, reason text, failed bigint, last_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.failed_sends', null, null);
  return query select o.business_id, o.channel, left(coalesce(o.last_error, 'unknown'), 120), count(*), max(o.created_at)
    from outbound_messages o where o.status = 'failed' and o.created_at >= p_since
   group by 1, 2, 3 order by 5 desc limit 300;
end $$;

/** Every connected channel and its health: WhatsApp, e-mail, Telegram, web chat (channels) and each Page (Meta). */
create or replace function op_channels(p_token text)
returns table (business_id uuid, kind text, status text, failures integer, last_inbound_at timestamptz,
               last_delivered_at timestamptz, trouble text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.channels', null, null);
  return query
  select ch.business_id, ch.kind, ch.status, ch.consecutive_send_failures, ch.last_inbound_at, ch.last_delivered_at,
         left(ch.last_error, 120)
    from channels ch where ch.status <> 'disconnected'
  union all
  select ma.business_id, 'meta_page', case when ma.last_error is null then 'connected' else 'needs_attention' end, 0,
         null::timestamptz, null::timestamptz, ma.last_error
    from meta_accounts ma where ma.archived_at is null
  order by 1, 2;
end $$;

/** Customers held quiet now (rule 176), by workspace and why: counts only. */
create or replace function op_quiet(p_token text)
returns table (business_id uuid, why text, quiet bigint)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.quiet', null, null);
  return query select c.business_id, coalesce(cs.quiet_why, 'other'), count(*)
    from conversation_state cs join conversations c on c.id = cs.conversation_id
   where cs.quiet_until > now() group by 1, 2 order by 1, 2;
end $$;

/** The latest backups (the backup job writes them; nothing here can). */
create or replace function op_backups(p_token text)
returns table (name text, taken_at timestamptz, dump_bytes bigint, schema_version integer, drill_passed boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.backups', null, null);
  return query select r.name, r.taken_at, r.dump_bytes, r.schema_version, r.drill_passed
    from backup_runs r order by r.taken_at desc limit 10;
end $$;

/** Every operator switch that is on (KS2–KS6, BILL), global or a workspace's. */
create or replace function op_flags(p_token text)
returns table (flag text, business_id uuid, capability text, reason text, set_by text, set_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.flags', null, null);
  return query select f.flag, f.business_id, f.capability, f.reason, f.set_by, f.set_at
    from ops_flags f where f.cleared_at is null order by f.set_at desc;
end $$;

/** The sign-up switch and the self-serve trial (BOT, BILL). */
create or replace function op_doors(p_token text)
returns table (signup_mode text, signup_set_at timestamptz, signup_set_by text, trial_days integer)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.doors', null, null);
  return query select s.mode, s.set_at, s.set_by, (select bs.self_serve_trial_days from billing_settings bs where bs.id)
    from signup_settings s where s.id;
end $$;

/** The invitations: the first eight characters only (the id is the ticket), as tools/invitations.mjs shows them. */
create or replace function op_invitations(p_token text)
returns table (ref text, note text, created_at timestamptz, expires_at timestamptz, state text, used_by uuid)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.invitations', null, null);
  return query select left(i.id::text, 8), i.note, i.created_at, i.expires_at,
         case when i.used_at is null and i.expires_at > now() then 'open' when i.revoked_at is not null then 'revoked'
              when i.used_at is not null then 'used' else 'lapsed' end,
         i.used_by
    from signup_invites i order by i.created_at desc limit 100;
end $$;

/** KS6 — the asks to connect a first channel, and the decisions taken. */
create or replace function op_connection_asks(p_token text)
returns table (business_id uuid, name text, kind text, country text, sells text, website text, page text,
               asked_at timestamptz, decision text, decided_at timestamptz, decided_by text, note text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.connection_asks', null, null);
  return query select a.business_id, b.name, b.kind, b.country, b.description, b.website, a.page, a.asked_at,
         a.decision, a.decided_at, a.decided_by, a.note
    from connection_approvals a join businesses b on b.id = a.business_id
   order by (a.decision is null) desc, a.asked_at desc limit 100;
end $$;

/** The site's trial requests (0253): who asked, for the operator to answer. */
create or replace function op_site_requests(p_token text)
returns table (email text, business text, sells text, channels text, created_at timestamptz, told boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.site_requests', null, null);
  return query select r.email, r.business, r.sells, r.channels, r.created_at, r.told_at is not null
    from site_requests r order by r.created_at desc limit 100;
end $$;

/** The console's own log: who looked at what and did what. */
create or replace function op_audit(p_token text, p_limit integer, p_reads boolean)
returns table (at timestamptz, who text, action text, target_workspace uuid, detail jsonb, outcome text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform operator_gate(p_token, 'read.audit', null, null);
  return query select a.at, p.name, a.action, a.target_workspace, a.detail, a.outcome
    from operator_audit a left join people p on p.id = a.person_id
   where coalesce(p_reads, false) or a.action not like 'read.%'
   order by a.at desc limit greatest(1, least(coalesce(p_limit, 200), 500));
end $$;

-- ── what the console does (the same steps as tools/lib/operator.mjs; each leaves its outcome on its audit row) ───

/** KS2 — suspend one workspace: silence, its Page marked refused, nobody signs in. The Page's unsubscribe at Meta is
 *  the app's, after this commits; this returns the Page to unsubscribe (id and sealed token), if one was marked. */
create or replace function op_suspend(p_token text, p_business uuid, p_reason text, p_installation uuid)
returns table (outcome text, page_id text, token_ciphertext text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; b businesses; fid bigint; v_page text; v_seal text; was boolean; why text := btrim(coalesce(p_reason, ''));
begin
  select * into g from operator_gate(p_token, 'workspace.suspend', p_business, jsonb_build_object('reason', left(why, 500)));
  select * into b from businesses where id = p_business for update;
  if b.id is null then outcome := 'not_a_workspace';
  elsif b.practice_of is not null then outcome := 'practice_copy';
  elsif p_installation is not null and b.id = p_installation then outcome := 'installation';
  elsif length(why) = 0 then outcome := 'no_reason';
  elsif exists (select 1 from workspace_suspensions s where s.business_id = b.id and s.restored_at is null) then outcome := 'already_suspended';
  else
    insert into ops_flags (business_id, flag, reason, set_by) values (b.id, 'global_silence', left('suspended: ' || why, 500), g.actor)
    returning id into fid;
    update meta_accounts set needs_attention_at = now(), last_error = 'refused'
     where business_id = b.id and archived_at is null and last_error is null
    returning meta_accounts.page_id, meta_accounts.token_ciphertext into v_page, v_seal;
    was := b.is_active;
    update businesses set is_active = false where id = b.id;
    insert into workspace_suspensions (business_id, reason, suspended_by, silence_flag_id, page_marked, was_active)
    values (b.id, left(why, 500), g.actor, fid, v_page is not null, was);
    outcome := 'suspended'; page_id := v_page; token_ciphertext := v_seal;
  end if;
  perform operator_outcome(g.audit_id, outcome);
  return next;
end $$;

/** KS2 — restore exactly what the open suspension changed. Returns the Page to subscribe again, if one was marked. */
create or replace function op_restore(p_token text, p_business uuid)
returns table (outcome text, page_id text, token_ciphertext text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; s workspace_suspensions; v_page text; v_seal text;
begin
  select * into g from operator_gate(p_token, 'workspace.restore', p_business, null);
  select * into s from workspace_suspensions where business_id = p_business and restored_at is null for update;
  if s.id is null then outcome := 'not_suspended';
  else
    if s.silence_flag_id is not null then update ops_flags set cleared_at = now() where id = s.silence_flag_id and cleared_at is null; end if;
    if s.page_marked then
      update meta_accounts set needs_attention_at = null, last_error = null
       where business_id = p_business and archived_at is null and last_error = 'refused'
      returning meta_accounts.page_id, meta_accounts.token_ciphertext into v_page, v_seal;
    end if;
    if s.was_active then update businesses set is_active = true where id = p_business; end if;
    update workspace_suspensions set restored_at = now(), restored_by = g.actor where id = s.id;
    outcome := 'restored'; page_id := v_page; token_ciphertext := v_seal;
  end if;
  perform operator_outcome(g.audit_id, outcome);
  return next;
end $$;

/** KS4 / KS6 — an operator switch on, for one workspace or (null) everyone; force_draft is one row per capability. */
create or replace function op_flag_set(p_token text, p_flag text, p_business uuid, p_reason text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; cap text; n integer := 0; r text; why text := btrim(coalesce(p_reason, ''));
begin
  select * into g from operator_gate(p_token, 'flag.set', p_business, jsonb_build_object('flag', p_flag, 'reason', left(why, 500)));
  if p_flag not in ('global_silence', 'force_draft', 'connections_off', 'practice_off', 'approve_connections', 'billing_required', 'disclose_first') then r := 'invalid';
  elsif length(why) = 0 then r := 'no_reason';
  elsif p_business is not null and p_flag in ('approve_connections', 'billing_required') then r := 'installation_only';
  elsif p_business is not null and not exists (select 1 from businesses where id = p_business) then r := 'not_a_workspace';
  else
    foreach cap in array (case when p_flag = 'force_draft' then array['greet', 'qualify', 'recommend', 'quote', 'negotiate', 'follow_up'] else array[null::text] end) loop
      if not exists (select 1 from ops_flags where flag = p_flag and cleared_at is null
                       and business_id is not distinct from p_business and capability is not distinct from cap) then
        insert into ops_flags (business_id, flag, capability, reason, set_by) values (p_business, p_flag, cap, left(why, 500), g.actor);
        n := n + 1;
      end if;
    end loop;
    r := case when n = 0 then 'already_on' else 'on' end;
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** The switch off (every capability row of it), for that workspace or the global one. A suspension's own silence
 *  is not cleared here: restoring the workspace clears it. */
create or replace function op_flag_clear(p_token text, p_flag text, p_business uuid) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; n integer; r text;
begin
  select * into g from operator_gate(p_token, 'flag.clear', p_business, jsonb_build_object('flag', p_flag));
  update ops_flags f set cleared_at = now()
   where f.flag = p_flag and f.cleared_at is null and f.business_id is not distinct from p_business
     and not exists (select 1 from workspace_suspensions s where s.silence_flag_id = f.id and s.restored_at is null);
  get diagnostics n = row_count;
  r := case when n = 0 then 'already_off' else 'off' end;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** KS6 — approve or refuse a first connection. An approval needs no ask; a refusal answers one. */
create or replace function op_decide_connection(p_token text, p_business uuid, p_decision text, p_note text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; b businesses; a connection_approvals; r text; v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
begin
  select * into g from operator_gate(p_token, 'connection.decide', p_business, jsonb_build_object('decision', p_decision));
  select * into b from businesses where id = p_business;
  if p_decision not in ('approved', 'refused') then r := 'invalid';
  elsif b.id is null then r := 'none';
  elsif b.practice_of is not null then r := 'practice';
  else
    select * into a from connection_approvals where business_id = b.id for update;
    if a.business_id is null and p_decision = 'refused' then r := 'no_ask';
    elsif a.business_id is not null and a.decision is not distinct from p_decision then r := 'unchanged';
    elsif a.business_id is null then
      insert into connection_approvals (business_id, page, asked_by, decision, decided_at, decided_by, note)
      values (b.id, '(approved before asking)', g.actor, 'approved', now(), g.actor, v_note);
      r := 'approved';
    else
      update connection_approvals set decision = p_decision, decided_at = now(), decided_by = g.actor,
             note = coalesce(v_note, connection_approvals.note), told_at = null
       where business_id = b.id;
      r := p_decision;
    end if;
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** A1 — one invitation, for one workspace, good for 1–90 days. The id is the ticket: returned once, to be shown once. */
create or replace function op_invite_make(p_token text, p_note text, p_days integer)
returns table (outcome text, ticket uuid, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; v_note text := btrim(coalesce(p_note, ''));
begin
  select * into g from operator_gate(p_token, 'invite.make', null, jsonb_build_object('note', left(v_note, 200), 'days', p_days));
  if length(v_note) = 0 or p_days is null or p_days < 1 or p_days > 90 then outcome := 'invalid';
  else
    insert into signup_invites (note, expires_at) values (left(v_note, 200), now() + make_interval(days => p_days))
    returning id, signup_invites.expires_at into ticket, expires_at;
    outcome := 'made';
  end if;
  perform operator_outcome(g.audit_id, outcome);
  return next;
end $$;

/** BOT — take an open invitation back, named by its first eight characters (or more). */
create or replace function op_invite_revoke(p_token text, p_ref text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; ref text := lower(btrim(coalesce(p_ref, ''))); ids uuid[]; n integer; r text;
begin
  select * into g from operator_gate(p_token, 'invite.revoke', null, jsonb_build_object('ref', left(ref, 8)));
  if ref !~ '^[0-9a-f-]{8,36}$' then r := 'invalid';
  else
    select array_agg(id) into ids from signup_invites where id::text like ref || '%';
    if ids is null then r := 'none';
    elsif array_length(ids, 1) > 1 then r := 'ambiguous';
    else
      update signup_invites set expires_at = least(signup_invites.expires_at, now()), revoked_at = now(), revoked_by = g.actor
       where id = ids[1] and used_at is null and signup_invites.expires_at > now();
      get diagnostics n = row_count;
      r := case when n = 1 then 'revoked' else 'not_open' end;
    end if;
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** BOT — the sign-up switch: open, invite, closed, or (null) follow the deployment's SIGNUP_MODE. */
create or replace function op_signup_mode(p_token text, p_mode text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; r text;
begin
  select * into g from operator_gate(p_token, 'signup.mode', null, jsonb_build_object('mode', p_mode));
  if p_mode is not null and p_mode not in ('open', 'invite', 'closed') then r := 'invalid';
  else update signup_settings set mode = p_mode, set_at = now(), set_by = g.actor where id; r := 'set';
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** KS5 — the installation's daily ceiling (positive whole numbers; either may stay as it is). */
create or replace function op_spend_ceiling(p_token text, p_tokens bigint, p_calls integer) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; r text;
begin
  select * into g from operator_gate(p_token, 'spend.ceiling', null, jsonb_build_object('tokens', p_tokens, 'calls', p_calls));
  if (p_tokens is null and p_calls is null) or p_tokens <= 0 or p_calls <= 0 then r := 'invalid';
  else
    update installation_limits set daily_tokens = coalesce(p_tokens, daily_tokens), daily_calls = coalesce(p_calls, daily_calls),
           set_at = now(), set_by = g.actor where id;
    r := 'set';
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** CEIL — how many of the assistant's messages one workspace may send in a day (1–10,000). */
create or replace function op_send_ceiling(p_token text, p_business uuid, p_ceiling integer) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; n integer; r text;
begin
  select * into g from operator_gate(p_token, 'workspace.send_ceiling', p_business, jsonb_build_object('ceiling', p_ceiling));
  if p_ceiling is null or p_ceiling < 1 or p_ceiling > 10000 then r := 'invalid';
  else
    update businesses set daily_send_ceiling = p_ceiling where id = p_business and practice_of is null;
    get diagnostics n = row_count;
    r := case when n = 1 then 'set' else 'none' end;
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** BILL — a trial granted by name (1–90 days), before any subscription exists; self-serve workspaces only. */
create or replace function op_trial_grant(p_token text, p_business uuid, p_days integer) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; b businesses; n integer; r text;
begin
  select * into g from operator_gate(p_token, 'workspace.trial', p_business, jsonb_build_object('days', p_days));
  select * into b from businesses where id = p_business;
  if p_days is null or p_days < 1 or p_days > 90 then r := 'invalid';
  elsif b.id is null then r := 'none';
  elsif b.practice_of is not null or b.signed_up_at is null then r := 'not_self_serve';
  else
    insert into workspace_billing as w (business_id, trial_days, trial_granted_by, trial_granted_at)
    values (b.id, p_days, g.actor, now())
    on conflict (business_id) do update set trial_days = excluded.trial_days, trial_granted_by = excluded.trial_granted_by,
      trial_granted_at = now(), updated_at = now()
     where w.stripe_subscription_id is null;
    get diagnostics n = row_count;
    r := case when n = 1 then 'granted' else 'subscribed' end;
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** BILL — a workspace kept off billing (a pilot that signed itself up), or put back on it. */
create or replace function op_exempt(p_token text, p_business uuid, p_exempt boolean) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; r text;
begin
  select * into g from operator_gate(p_token, 'workspace.exempt', p_business, jsonb_build_object('exempt', p_exempt));
  if not exists (select 1 from businesses where id = p_business and practice_of is null) then r := 'none';
  else
    insert into workspace_billing as w (business_id, exempt_by) values (p_business, case when p_exempt then g.actor end)
    on conflict (business_id) do update set exempt_by = excluded.exempt_by, updated_at = now();
    r := case when p_exempt then 'exempt' else 'billed' end;
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** G4 — the ramp's gate lifted for a self-serve workspace (it may send alone), or put back. */
create or replace function op_earned(p_token text, p_business uuid, p_earned boolean) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; n integer; r text;
begin
  select * into g from operator_gate(p_token, 'workspace.earned', p_business, jsonb_build_object('earned', p_earned));
  if p_earned then
    update businesses set auto_earned_at = now(), auto_earned_by = g.actor where id = p_business and signed_up_at is not null and practice_of is null;
  else
    update businesses set auto_earned_at = null, auto_earned_by = null where id = p_business and signed_up_at is not null and practice_of is null;
  end if;
  get diagnostics n = row_count;
  r := case when n = 0 then 'not_self_serve' when p_earned then 'earned' else 'unearned' end;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

-- ── who may call what ────────────────────────────────────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  -- Internal: never the app's.
  foreach f in array array['operator_gate(text, text, uuid, jsonb)', 'operator_outcome(bigint, text)',
                           'operator_session_live(operator_sessions)'] loop
    execute format('revoke all on function %s from public', f);
  end loop;
  foreach f in array array[
    'operator_is(uuid)', 'operator_code_issue(uuid, text)', 'operator_code_unsent(uuid)', 'operator_session_open(uuid, text, text)',
    'operator_session_check(text)', 'operator_session_end(text)',
    'op_workspaces(text)', 'op_usage(text, date, date)', 'op_spend(text)', 'op_errors(text)',
    'op_failed_sends(text, timestamptz)', 'op_channels(text)', 'op_quiet(text)', 'op_backups(text)', 'op_flags(text)',
    'op_doors(text)', 'op_invitations(text)', 'op_connection_asks(text)', 'op_site_requests(text)', 'op_audit(text, integer, boolean)',
    'op_suspend(text, uuid, text, uuid)', 'op_restore(text, uuid)', 'op_flag_set(text, text, uuid, text)',
    'op_flag_clear(text, text, uuid)', 'op_decide_connection(text, uuid, text, text)', 'op_invite_make(text, text, integer)',
    'op_invite_revoke(text, text)', 'op_signup_mode(text, text)', 'op_spend_ceiling(text, bigint, integer)',
    'op_send_ceiling(text, uuid, integer)', 'op_trial_grant(text, uuid, integer)', 'op_exempt(text, uuid, boolean)',
    'op_earned(text, uuid, boolean)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to nomi_app', f);
  end loop;
end $$;

insert into _migrations (version, name) values (287, 'operator_console')
  on conflict (version) do nothing;
