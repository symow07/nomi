-- ---------------------------------------------------------------------------
-- 0257 — a teammate is invited by a link, not handed a code (jury fix J2,
-- 2026-12-07; SELLER-21, SELLER-M6, SELLER-36, BOOKS-35, DESK-24).
--
-- Until now the owner added a person and was shown an access code, once, to
-- hand over by hand; a login of their own (an e-mail and a password) came only
-- from the operator's tools/add-login.mjs. Now the owner types the person's
-- e-mail and Nomi makes the login and a one-time link to choose its password —
-- the same `login_setups` link and `/login/set-password` page as 0078 and 0084 —
-- which is e-mailed to them and may also be shared on WhatsApp.
--
-- `invite_login` is the only way the application makes a login for a person
-- who already exists. It is a definer function, like 0078's and 0084's: to the
-- application role `login_setups` does not exist and `logins` cannot be
-- written. The application makes the token and an unusable password hash (a
-- random secret nobody knows, so the login opens only by the link); only the
-- token's SHA-256 is stored here.
--
-- Answers one word:
--   made         a new login and its link
--   again        the person's login has never been used: a fresh link, the
--                older ones closed (an invitation sent again)
--   signed_in    the person's login has been used: no link — a password the
--                teammate chose is theirs, and the owner may not reset it
--                (the teammate asks for a link on the door, 0084)
--   taken        another live login already signs in with this e-mail
--                (a login whose person was removed is archived first: it
--                could never sign in again, and it held the address)
--   other_email  the person's login has another e-mail
--   no_person    not a live, non-owner person of this business
--   bad          an argument out of shape
-- ---------------------------------------------------------------------------

create or replace function invite_login(
  p_business uuid, p_person uuid, p_email text, p_password_hash text,
  p_token_hash text, p_minutes integer, p_made_by text
)
returns text
language plpgsql volatile security definer set search_path = public as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_login uuid;
  v_login_email text;
  v_used timestamptz;
begin
  if p_business is null or p_person is null
     or length(v_email) > 254 or position('@' in v_email) < 2
     or p_password_hash is null or p_password_hash not like 'scrypt$%'
     or p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$'
     or p_minutes is null or p_minutes < 5 or p_minutes > 20160
     or p_made_by is null or btrim(p_made_by) = '' then
    return 'bad';
  end if;
  perform 1 from people p
    join businesses b on b.id = p.business_id and b.is_active
   where p.id = p_person and p.business_id = p_business and p.archived_at is null and not p.is_owner;
  if not found then return 'no_person'; end if;

  select l.id, l.email, l.last_login_at into v_login, v_login_email, v_used
    from logins l where l.person_id = p_person and l.archived_at is null limit 1;

  if v_login is not null then
    if v_login_email <> v_email then return 'other_email'; end if;
    if v_used is not null then return 'signed_in'; end if;
    update login_setups set used_at = now() where login_id = v_login and used_at is null;
    insert into login_setups (business_id, login_id, token_hash, expires_at, made_by)
    values (p_business, v_login, p_token_hash, now() + make_interval(mins => p_minutes), p_made_by);
    return 'again';
  end if;

  -- A login whose person was removed from the team (here or in another workspace) can never sign in again
  -- (login_lookup, 0055, joins a live person): it is archived, so the address is free for this invitation.
  update logins l set archived_at = now()
   where l.email = v_email and l.archived_at is null
     and exists (select 1 from people p where p.id = l.person_id and p.archived_at is not null);
  if exists (select 1 from logins where email = v_email and archived_at is null) then
    return 'taken';
  end if;
  insert into logins (business_id, person_id, email, password_hash)
  values (p_business, p_person, v_email, p_password_hash)
  returning id into v_login;
  insert into login_setups (business_id, login_id, token_hash, expires_at, made_by)
  values (p_business, v_login, p_token_hash, now() + make_interval(mins => p_minutes), p_made_by);
  return 'made';
exception when unique_violation then
  return 'taken';
end $$;
revoke all on function invite_login(uuid, uuid, text, text, text, integer, text) from public;
grant execute on function invite_login(uuid, uuid, text, text, text, integer, text) to nomi_app;

insert into _migrations (version, name) values (257, 'team_invites')
  on conflict (version) do nothing;
