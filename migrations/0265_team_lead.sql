-- ---------------------------------------------------------------------------
-- 0265 — A TEAM LEAD, AND A ROLE THAT CAN CHANGE (jury fix J7, rule 138).
--
-- 0175 made two kinds of person — the team and the accountant — and a kind that never changes. The jury (DESK-24,
-- DESK-M20): roles cannot change after someone is added, and there is no one between the owner and the team. Here:
--
--   · a third kind, 'lead': a member of the team who may also assign a conversation to another assistant, teach the
--     assistant (answers given, topics, procedures) and read who answered what. Everything else stays the owner's.
--   · team and lead change into each other, both ways, by the owner on Team. The accountant still keeps the kind
--     they were made with (the books' role is a different person, never a promotion), and the owner is always team.
--   · a lead gets nothing of the books, as the team gets nothing (0201): viewer_is_staff() counts the lead.
-- ---------------------------------------------------------------------------

alter table people drop constraint if exists people_kind_check;
alter table people add constraint people_kind_check check (kind in ('team', 'lead', 'accountant'));
alter table people add constraint people_owner_not_lead check (not (is_owner and kind = 'lead'));

-- Re-made from 0175's people_kind_fixed: team and lead change into each other; nothing else changes kind.
create or replace function people_kind_fixed() returns trigger
  language plpgsql as $$
begin
  if new.kind is distinct from old.kind
     and not (old.kind in ('team', 'lead') and new.kind in ('team', 'lead') and not new.is_owner) then
    raise exception 'people: a person keeps the kind they were made with — make another' using errcode = 'NB017';
  end if;
  return new;
end $$;

-- Re-made from 0201's viewer_is_staff: a lead is staff to the books, as a member of the team is.
create or replace function viewer_is_staff() returns boolean
  language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from people
     where id = nullif(current_setting('app.viewer_id', true), '')::uuid
       and not is_owner and kind in ('team', 'lead'))
$$;
revoke all on function viewer_is_staff() from public;
grant execute on function viewer_is_staff() to nomi_app;

insert into _migrations (version, name) values (265, 'team_lead');
