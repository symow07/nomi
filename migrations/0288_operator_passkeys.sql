-- =============================================================================
-- 0288 · A PASSKEY OPENS THE OPERATOR'S CONSOLE (rule 195; the owner, 2026-12-15, on the decision card:
--        "Passkey, code as backup")
--
-- Until now the console opened only with a six-digit code mailed to the operator's sign-in address. An operator can
-- now keep passkeys (WebAuthn credentials: Touch ID, Face ID, a phone, a security key) and open the console with one
-- instead. The mailed code stays as it is, for a lost device.
--
--   operator_passkeys            an operator's passkeys: the credential id and its PUBLIC key (never a secret: the
--                                private key never leaves the device), the signature counter, a name.
--   operator_passkey_challenges  the one-time challenge each ceremony signs (hash only, five minutes, used once).
--
-- The app verifies the signature (src/security/passkey.ts) and only then asks the database to spend the challenge
-- and open the session, as it compares a code's hash today: the app is the authenticator in both paths. Adding or
-- removing a passkey needs a live console session and passes operator_gate like every other console action.
-- Additive: nothing existing changes.
-- =============================================================================

create table if not exists operator_passkeys (
  id             uuid primary key default gen_random_uuid(),
  person_id      uuid not null references people(id) on delete cascade,
  credential_id  text not null unique check (credential_id ~ '^[A-Za-z0-9_-]+$' and length(credential_id) between 16 and 1400),
  public_key     text not null check (public_key ~ '^[A-Za-z0-9_-]+$' and length(public_key) between 40 and 2000),
  algorithm      integer not null check (algorithm in (-7, -257)),
  sign_count     bigint not null default 0 check (sign_count >= 0),
  name           text not null check (length(btrim(name)) between 1 and 60),
  created_at     timestamptz not null default now(),
  last_used_at   timestamptz,
  removed_at     timestamptz
);
create index if not exists operator_passkeys_person on operator_passkeys (person_id) where removed_at is null;

create table if not exists operator_passkey_challenges (
  id              uuid primary key default gen_random_uuid(),
  person_id       uuid not null references people(id) on delete cascade,
  purpose         text not null check (purpose in ('add', 'open')),
  challenge_hash  text not null check (challenge_hash ~ '^[0-9a-f]{64}$'),
  issued_at       timestamptz not null default now(),
  expires_at      timestamptz not null,
  used_at         timestamptz
);
create index if not exists operator_passkey_challenges_person on operator_passkey_challenges (person_id, issued_at desc);

do $$
declare t text;
begin
  foreach t in array array['operator_passkeys', 'operator_passkey_challenges'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from nomi_app', t);
    execute format('drop policy if exists not_for_accountants on %I', t);
    execute format('create policy not_for_accountants on %I as restrictive for all using (not (select viewer_is_accountant())) with check (not (select viewer_is_accountant()))', t);
  end loop;
end $$;

-- A challenge for one person and one purpose: older unused ones lapse; at most ten in fifteen minutes. Internal.
create or replace function operator_passkey_challenge_issue(p_person uuid, p_purpose text, p_challenge_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  perform pg_advisory_xact_lock(hashtext('operator_passkey:' || p_person::text));
  if (select count(*) from operator_passkey_challenges where person_id = p_person and issued_at > now() - interval '15 minutes') >= 10 then
    insert into operator_audit (person_id, action, outcome) values (p_person, 'passkey.challenge', 'slowed');
    return false;
  end if;
  update operator_passkey_challenges set expires_at = least(expires_at, now())
   where person_id = p_person and purpose = p_purpose and used_at is null;
  insert into operator_passkey_challenges (person_id, purpose, challenge_hash, expires_at)
  values (p_person, p_purpose, p_challenge_hash, now() + interval '5 minutes');
  return true;
end $$;

-- Spend a challenge: true once, for the person and purpose it was issued to, within its five minutes. Internal.
create or replace function operator_passkey_challenge_spend(p_person uuid, p_purpose text, p_challenge_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare cid uuid;
begin
  update operator_passkey_challenges set used_at = now()
   where id = (select id from operator_passkey_challenges
                where person_id = p_person and purpose = p_purpose and challenge_hash = p_challenge_hash
                  and used_at is null and expires_at > now()
                order by issued_at desc limit 1 for update)
  returning id into cid;
  return cid is not null;
end $$;

-- ── the door ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** The credential ids an operator may sign in with (public: they tell the browser which passkey to offer). */
create or replace function operator_passkey_ids(p_person uuid) returns table (credential_id text)
language sql stable security definer set search_path = public as $$
  select k.credential_id from operator_passkeys k
   where k.person_id = p_person and k.removed_at is null and operator_is(p_person)
   order by k.created_at
$$;

/** A challenge to open the console with a passkey, for an operator only. */
create or replace function operator_passkey_open_challenge(p_person uuid, p_challenge_hash text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not operator_is(p_person) then return false; end if;
  return operator_passkey_challenge_issue(p_person, 'open', p_challenge_hash);
end $$;

/** One passkey's public key and counter, so the app can check a signature. */
create or replace function operator_passkey_key(p_person uuid, p_credential_id text)
returns table (public_key text, algorithm integer, sign_count bigint)
language sql stable security definer set search_path = public as $$
  select k.public_key, k.algorithm, k.sign_count from operator_passkeys k
   where k.person_id = p_person and k.credential_id = p_credential_id and k.removed_at is null and operator_is(p_person)
$$;

/** The app checked the signature: it failed. Logged, nothing else. */
create or replace function operator_passkey_refused(p_person uuid) returns void
language sql security definer set search_path = public as $$
  insert into operator_audit (person_id, action, outcome) values (p_person, 'session.open', 'passkey_refused')
$$;

/**
 * The signature is good: spend the challenge and open a session. 'opened' | 'expired' | 'not_operator' |
 * 'unknown_key' | 'replayed' (the authenticator's counter went backwards: a cloned key).
 */
create or replace function operator_session_open_passkey(p_person uuid, p_credential_id text, p_challenge_hash text,
                                                         p_sign_count bigint, p_token_hash text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare k operator_passkeys; sid uuid;
begin
  if not operator_is(p_person) then return 'not_operator'; end if;
  select * into k from operator_passkeys
   where person_id = p_person and credential_id = p_credential_id and removed_at is null for update;
  if k.id is null then
    insert into operator_audit (person_id, action, outcome) values (p_person, 'session.open', 'passkey_unknown');
    return 'unknown_key';
  end if;
  if not operator_passkey_challenge_spend(p_person, 'open', p_challenge_hash) then
    insert into operator_audit (person_id, action, outcome) values (p_person, 'session.open', 'expired');
    return 'expired';
  end if;
  -- A counter of 0 on both sides is an authenticator that keeps none (most synced passkeys); otherwise it must rise.
  if (coalesce(p_sign_count, 0) > 0 or k.sign_count > 0) and coalesce(p_sign_count, 0) <= k.sign_count then
    insert into operator_audit (person_id, action, outcome) values (p_person, 'session.open', 'passkey_replayed');
    return 'replayed';
  end if;
  update operator_passkeys set sign_count = greatest(k.sign_count, coalesce(p_sign_count, 0)), last_used_at = now() where id = k.id;
  insert into operator_sessions (token_hash, person_id, expires_at) values (p_token_hash, p_person, now() + interval '8 hours')
  returning id into sid;
  insert into operator_audit (person_id, session_id, action, detail, outcome)
  values (p_person, sid, 'session.open', jsonb_build_object('passkey', k.name), 'opened_passkey');
  return 'opened';
end $$;

-- ── in the console (a live session; each call passes operator_gate) ──────────────────────────────────────────────

/** The operator's own passkeys. */
create or replace function op_passkeys(p_token text)
returns table (id uuid, name text, created_at timestamptz, last_used_at timestamptz)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; me uuid;
begin
  select * into g from operator_gate(p_token, 'read.passkeys', null, null);
  select person_id into me from operator_audit where id = g.audit_id;
  return query select k.id, k.name, k.created_at, k.last_used_at from operator_passkeys k
    where k.person_id = me and k.removed_at is null order by k.created_at;
end $$;

/** A challenge to add a passkey; returns the operator's person id (the passkey's user handle) and their name. */
create or replace function op_passkey_add_challenge(p_token text, p_challenge_hash text)
returns table (person_id uuid, name text, ok boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; me uuid; okay boolean;
begin
  select * into g from operator_gate(p_token, 'passkey.challenge', null, null);
  select a.person_id into me from operator_audit a where a.id = g.audit_id;
  okay := operator_passkey_challenge_issue(me, 'add', p_challenge_hash);
  perform operator_outcome(g.audit_id, case when okay then 'issued' else 'slowed' end);
  return query select me, p.name, okay from people p where p.id = me;
end $$;

/** Keep a new passkey: 'added' | 'expired' | 'taken'. */
create or replace function op_passkey_add(p_token text, p_challenge_hash text, p_credential_id text, p_public_key text,
                                          p_algorithm integer, p_sign_count bigint, p_name text) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; me uuid; r text; nm text := left(btrim(coalesce(p_name, '')), 60);
begin
  select * into g from operator_gate(p_token, 'passkey.add', null, jsonb_build_object('name', nm));
  select a.person_id into me from operator_audit a where a.id = g.audit_id;
  if nm = '' then nm := 'Passkey'; end if;
  if not operator_passkey_challenge_spend(me, 'add', p_challenge_hash) then
    r := 'expired';
  elsif exists (select 1 from operator_passkeys where credential_id = p_credential_id) then
    r := 'taken';
  else
    insert into operator_passkeys (person_id, credential_id, public_key, algorithm, sign_count, name)
    values (me, p_credential_id, p_public_key, p_algorithm, greatest(coalesce(p_sign_count, 0), 0), nm);
    r := 'added';
  end if;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

/** Stop one of the operator's own passkeys from opening the console: 'removed' | 'not_found'. */
create or replace function op_passkey_remove(p_token text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare g record; me uuid; hit uuid; r text;
begin
  select * into g from operator_gate(p_token, 'passkey.remove', null, jsonb_build_object('passkey', p_id));
  select a.person_id into me from operator_audit a where a.id = g.audit_id;
  update operator_passkeys set removed_at = now() where id = p_id and person_id = me and removed_at is null returning id into hit;
  r := case when hit is null then 'not_found' else 'removed' end;
  perform operator_outcome(g.audit_id, r);
  return r;
end $$;

-- ── who may call what ────────────────────────────────────────────────────────────────────────────────────────────
do $$
declare f text;
begin
  foreach f in array array['operator_passkey_challenge_issue(uuid, text, text)', 'operator_passkey_challenge_spend(uuid, text, text)'] loop
    execute format('revoke all on function %s from public', f);
  end loop;
  foreach f in array array[
    'operator_passkey_ids(uuid)', 'operator_passkey_open_challenge(uuid, text)', 'operator_passkey_key(uuid, text)',
    'operator_passkey_refused(uuid)', 'operator_session_open_passkey(uuid, text, text, bigint, text)',
    'op_passkeys(text)', 'op_passkey_add_challenge(text, text)',
    'op_passkey_add(text, text, text, text, integer, bigint, text)', 'op_passkey_remove(text, uuid)'] loop
    execute format('revoke all on function %s from public', f);
    execute format('grant execute on function %s to nomi_app', f);
  end loop;
end $$;

insert into _migrations (version, name) values (288, 'operator_passkeys')
  on conflict (version) do nothing;
