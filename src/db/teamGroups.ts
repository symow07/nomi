import { createHash, randomBytes } from 'node:crypto';
import { sql } from 'kysely';
import type { Db, Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { normaliseCode } from '../teamGroups/intent.js';

/**
 * Block G (0255) — THE STAFF GROUPS' RECORDS (migrations/0255_team_groups.sql). Every function but the two that run
 * before a workspace is known (`routeGroup`, `linkGroup`) takes the workspace's own transaction; the row rules hold
 * the rest. Nothing here deletes: a session's lines go through `team_notes_forget`, once its recap is kept.
 */

export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
/** A code is good for an hour, and once. */
export const CODE_MINUTES = 60;
/** A notes session runs until someone says stop, or three hours (the spec). */
export const SESSION_HOURS = 3;
/** A write nobody answered stops waiting after a day. */
export const WRITE_WAITS_HOURS = 24;

export function newTeamCode(bytes: Buffer = randomBytes(8)): string {
  const s = [...bytes].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}`;
}

export const codeHash = (code: string): string => createHash('sha256').update(`team-group:${normaliseCode(code)}`).digest('hex');

export type Route = { readonly businessId: BusinessId; readonly groupId: string; readonly sessionId: string | null };

/** Which workspace a chat is linked to, before any is known (definer). */
export async function routeGroup(db: Db, platform: 'telegram', chat: string): Promise<Route | null> {
  const r = (await sql<{ business_id: string; group_id: string; session_id: string | null }>`
    select business_id::text, group_id::text, session_id::text from team_group_route(${platform}, ${chat})`.execute(db)).rows[0];
  return r ? { businessId: r.business_id as BusinessId, groupId: r.group_id, sessionId: r.session_id } : null;
}

/** A group's link code typed in an unlinked chat: the workspace it linked, or null (definer). */
export async function linkGroup(db: Db, chat: string, title: string | null, code: string, by: string, now: Date = new Date()): Promise<BusinessId | null> {
  const r = (await sql<{ b: string | null }>`select team_group_link('telegram', ${chat}, ${title}, ${codeHash(code)}, ${by}, ${now})::text as b`.execute(db)).rows[0];
  return (r?.b ?? null) as BusinessId | null;
}

export async function groupEvent(tx: Tx, bid: BusinessId, groupId: string | null, kind: string, actor: string, detail: Record<string, unknown> = {}): Promise<void> {
  await sql`insert into team_group_events (business_id, group_id, kind, actor, detail)
    values (${bid}::uuid, ${groupId}::uuid, ${kind}, ${actor.slice(0, 120)}, ${JSON.stringify(detail)}::jsonb)`.execute(tx);
}

/** A new one-time code: a group's link code, or one person's own code to match themselves in a group. */
export async function makeCode(tx: Tx, bid: BusinessId, purpose: 'group' | 'member', personId: string | null, by: string, now: Date = new Date()): Promise<string> {
  if (purpose === 'member') {
    const ok = (await sql<{ id: string }>`select id::text from people where id = ${personId}::uuid and business_id = ${bid}::uuid
      and archived_at is null and kind in ('team', 'lead')`.execute(tx)).rows[0];
    if (!ok) throw new Error('team groups: no such team member');
  }
  const code = newTeamCode();
  await sql`insert into team_group_codes (business_id, purpose, person_id, code_hash, created_by, created_at, expires_at)
    values (${bid}::uuid, ${purpose}, ${purpose === 'member' ? personId : null}::uuid, ${codeHash(code)}, ${by}, ${now},
            ${new Date(now.getTime() + CODE_MINUTES * 60_000)})`.execute(tx);
  await groupEvent(tx, bid, null, 'code_made', by, { purpose, ...(personId ? { person: personId } : {}) });
  return code;
}

export type Member = {
  readonly id: string; readonly groupId: string; readonly platformUserId: string; readonly displayName: string;
  readonly personId: string | null; readonly personName: string | null;
  /** The matched person is the owner or a team member still here (never an accountant). */
  readonly isTeam: boolean; readonly isOwner: boolean; readonly trusted: boolean;
};

const MEMBER_COLS = sql`m.id::text as id, m.group_id::text as group_id, m.platform_user_id, m.display_name, m.person_id::text as person_id,
  p.name as person_name, coalesce(p.archived_at is null and p.kind in ('team', 'lead'), false) as is_team, coalesce(p.is_owner and p.archived_at is null, false) as is_owner,
  m.trusted and coalesce(p.archived_at is null, false) as trusted`;
type MemberRow = { id: string; group_id: string; platform_user_id: string; display_name: string; person_id: string | null; person_name: string | null; is_team: boolean; is_owner: boolean; trusted: boolean };
const memberOf = (r: MemberRow): Member => ({
  id: r.id, groupId: r.group_id, platformUserId: r.platform_user_id, displayName: r.display_name, personId: r.person_id,
  personName: r.person_name, isTeam: r.is_team, isOwner: r.is_owner, trusted: r.trusted,
});

/** The member who wrote, met now if never before; their name as the group shows it is kept current. */
export async function meetMember(tx: Tx, bid: BusinessId, groupId: string, platformUserId: string, displayName: string): Promise<Member> {
  await sql`insert into team_group_members (business_id, group_id, platform_user_id, display_name)
    values (${bid}::uuid, ${groupId}::uuid, ${platformUserId}, ${displayName.slice(0, 120)})
    on conflict (group_id, platform_user_id) do update set display_name = excluded.display_name`.execute(tx);
  return memberOf((await sql<MemberRow>`select ${MEMBER_COLS} from team_group_members m left join people p on p.id = m.person_id
    where m.group_id = ${groupId}::uuid and m.platform_user_id = ${platformUserId}`.execute(tx)).rows[0]!);
}

/** Who Nomi has met in the group, for the head count (`levelNow`). */
export async function presence(tx: Tx, groupId: string): Promise<{ matchedTeam: number; allMetAreTeam: boolean }> {
  const r = (await sql<{ team: number; others: number }>`
    select count(*) filter (where p.id is not null and p.archived_at is null and p.kind in ('team', 'lead'))::int as team,
           count(*) filter (where p.id is null or p.archived_at is not null or p.kind not in ('team', 'lead'))::int as others
      from team_group_members m left join people p on p.id = m.person_id where m.group_id = ${groupId}::uuid`.execute(tx)).rows[0]!;
  return { matchedTeam: r.team, allMetAreTeam: r.others === 0 };
}

/** A member's own code, typed in the group: matched to that person. The person's name, or null. */
export async function useMemberCode(tx: Tx, bid: BusinessId, member: Member, code: string, now: Date = new Date()): Promise<string | null> {
  const c = (await sql<{ id: string; person_id: string; name: string }>`
    select c.id::text, c.person_id::text, p.name from team_group_codes c join people p on p.id = c.person_id and p.archived_at is null and p.kind in ('team', 'lead')
     where c.business_id = ${bid}::uuid and c.purpose = 'member' and c.code_hash = ${codeHash(code)} and c.used_at is null and c.expires_at > ${now}
     for update of c`.execute(tx)).rows[0];
  if (!c) return null;
  await sql`update team_group_codes set used_at = ${now}, used_in = ${member.groupId}::uuid where id = ${c.id}::uuid`.execute(tx);
  await sql`update team_group_members set person_id = ${c.person_id}::uuid, matched_at = ${now}, matched_by = ${`code:${member.displayName}`.slice(0, 120)}
    where id = ${member.id}::uuid`.execute(tx);
  await groupEvent(tx, bid, member.groupId, 'matched', member.displayName, { member: member.id, person: c.person_id, by: 'code' });
  return c.name;
}

/** The owner matches a member to a person (or to nobody: a guest). False when either is not this workspace's. */
export async function matchMember(tx: Tx, bid: BusinessId, memberId: string, personId: string | null, by: string, now: Date = new Date()): Promise<boolean> {
  if (personId !== null) {
    const ok = (await sql`select 1 from people where id = ${personId}::uuid and business_id = ${bid}::uuid and archived_at is null`.execute(tx)).rows.length;
    if (!ok) return false;
  }
  const r = await sql<{ group_id: string }>`update team_group_members set person_id = ${personId}::uuid, matched_at = ${personId ? now : null},
      matched_by = ${personId ? by : null}, trusted = case when ${personId}::uuid is null then false else trusted end
    where id = ${memberId}::uuid and business_id = ${bid}::uuid returning group_id::text`.execute(tx);
  const g = r.rows[0];
  if (!g) return false;
  await groupEvent(tx, bid, g.group_id, personId ? 'matched' : 'unmatched', by, { member: memberId, ...(personId ? { person: personId } : {}) });
  return true;
}

export async function setTrusted(tx: Tx, bid: BusinessId, memberId: string, on: boolean, by: string): Promise<boolean> {
  const r = await sql<{ group_id: string }>`update team_group_members set trusted = ${on}
    where id = ${memberId}::uuid and business_id = ${bid}::uuid and (not ${on} or person_id is not null) returning group_id::text`.execute(tx);
  const g = r.rows[0];
  if (!g) return false;
  await groupEvent(tx, bid, g.group_id, 'trusted', by, { member: memberId, on });
  return true;
}

export type GroupRow = {
  readonly id: string; readonly chatId: string; readonly title: string | null; readonly access: 'public' | 'team'; readonly money: boolean;
  readonly linkedBy: string; readonly linkedAt: Date;
};
type GroupDbRow = { id: string; chat_id: string; title: string | null; access: 'public' | 'team'; money: boolean; linked_by: string; linked_at: Date };
const groupOf = (r: GroupDbRow): GroupRow => ({ id: r.id, chatId: r.chat_id, title: r.title, access: r.access, money: r.money, linkedBy: r.linked_by, linkedAt: r.linked_at });

export async function liveGroup(tx: Tx, bid: BusinessId, groupId: string): Promise<GroupRow | null> {
  const r = (await sql<GroupDbRow>`select id::text, chat_id, title, access, money, linked_by, linked_at from team_groups
    where id = ${groupId}::uuid and business_id = ${bid}::uuid and unlinked_at is null`.execute(tx)).rows[0];
  return r ? groupOf(r) : null;
}

export async function setGroup(tx: Tx, bid: BusinessId, groupId: string, change: { access?: 'public' | 'team'; money?: boolean; title?: string }, by: string): Promise<boolean> {
  const g = await liveGroup(tx, bid, groupId);
  if (!g) return false;
  if (change.access && change.access !== g.access) {
    await sql`update team_groups set access = ${change.access} where id = ${groupId}::uuid`.execute(tx);
    await groupEvent(tx, bid, groupId, 'access', by, { from: g.access, to: change.access });
  }
  if (change.money !== undefined && change.money !== g.money) {
    await sql`update team_groups set money = ${change.money} where id = ${groupId}::uuid`.execute(tx);
    await groupEvent(tx, bid, groupId, 'money', by, { on: change.money });
  }
  if (change.title !== undefined && change.title !== g.title) {
    await sql`update team_groups set title = ${change.title.slice(0, 200)} where id = ${groupId}::uuid`.execute(tx);
  }
  return true;
}

/** Unlinked: the bot answers that chat nothing but "ask the owner to link it". An open session ends with no recap. */
export async function unlinkGroup(tx: Tx, bid: BusinessId, groupId: string, by: string, now: Date = new Date()): Promise<boolean> {
  const r = await sql`update team_groups set unlinked_at = ${now}, unlinked_by = ${by.slice(0, 120)}
    where id = ${groupId}::uuid and business_id = ${bid}::uuid and unlinked_at is null`.execute(tx);
  if (Number(r.numAffectedRows ?? 0) === 0) return false;
  const open = (await sql<{ id: string }>`update team_note_sessions set ended_at = ${now}, ended_by = 'unlinked'
    where group_id = ${groupId}::uuid and ended_at is null returning id::text`.execute(tx)).rows;
  for (const s of open) await sql`select team_notes_forget(${s.id}::uuid)`.execute(tx);
  await sql`update team_group_writes set state = 'expired', decided_at = ${now} where group_id = ${groupId}::uuid and state = 'waiting'`.execute(tx);
  await groupEvent(tx, bid, groupId, 'unlinked', by);
  return true;
}

// ── Notes sessions ───────────────────────────────────────────────────────────────────────────────────────────────────

export type Session = { readonly id: string; readonly startedAt: Date; readonly endsAt: Date };

/** A session starts, or the one already open is answered. */
export async function startSession(tx: Tx, bid: BusinessId, groupId: string, member: Member, now: Date = new Date()): Promise<{ started: boolean; session: Session }> {
  const open = (await sql<{ id: string; started_at: Date; ends_at: Date }>`select id::text, started_at, ends_at from team_note_sessions
    where group_id = ${groupId}::uuid and ended_at is null`.execute(tx)).rows[0];
  if (open) return { started: false, session: { id: open.id, startedAt: open.started_at, endsAt: open.ends_at } };
  const endsAt = new Date(now.getTime() + SESSION_HOURS * 3_600_000);
  const id = (await sql<{ id: string }>`insert into team_note_sessions (business_id, group_id, started_by, started_at, ends_at)
    values (${bid}::uuid, ${groupId}::uuid, ${member.id}::uuid, ${now}, ${endsAt}) returning id::text`.execute(tx)).rows[0]!.id;
  await groupEvent(tx, bid, groupId, 'session_started', member.displayName, { session: id });
  return { started: true, session: { id, startedAt: now, endsAt } };
}

export async function openSession(tx: Tx, groupId: string): Promise<Session | null> {
  const r = (await sql<{ id: string; started_at: Date; ends_at: Date }>`select id::text, started_at, ends_at from team_note_sessions
    where group_id = ${groupId}::uuid and ended_at is null`.execute(tx)).rows[0];
  return r ? { id: r.id, startedAt: r.started_at, endsAt: r.ends_at } : null;
}

/** A message said in the group while a session runs. */
export async function keepLine(tx: Tx, bid: BusinessId, sessionId: string, speaker: string, body: string, at: Date): Promise<void> {
  await sql`insert into team_note_lines (business_id, session_id, speaker, body, said_at)
    values (${bid}::uuid, ${sessionId}::uuid, ${speaker.slice(0, 120)}, ${body.slice(0, 4096)}, ${at})`.execute(tx);
  await sql`update team_note_sessions set line_count = line_count + 1 where id = ${sessionId}::uuid`.execute(tx);
}

/** The session's lines, "name: words", in the order said. */
export async function sessionLines(tx: Tx, sessionId: string): Promise<string[]> {
  return (await sql<{ l: string }>`select speaker || ': ' || body as l from team_note_lines where session_id = ${sessionId}::uuid order by id`.execute(tx)).rows.map((r) => r.l);
}

/** Ended: its recap kept, and its lines deleted (the owner's decision 4: the recap only). */
export async function closeSession(tx: Tx, bid: BusinessId, sessionId: string, recap: string, phrased: boolean, by: string, now: Date = new Date()): Promise<void> {
  const r = (await sql<{ group_id: string }>`update team_note_sessions set ended_at = coalesce(ended_at, ${now}), ended_by = coalesce(ended_by, ${by.slice(0, 120)}),
      recap = ${recap.slice(0, 4000)}, recap_phrased = ${phrased}
    where id = ${sessionId}::uuid and business_id = ${bid}::uuid returning group_id::text`.execute(tx)).rows[0];
  if (!r) return;
  const gone = (await sql<{ n: number }>`select team_notes_forget(${sessionId}::uuid) as n`.execute(tx)).rows[0]?.n ?? 0;
  await groupEvent(tx, bid, r.group_id, 'session_ended', by, { session: sessionId, lines: gone });
  await groupEvent(tx, bid, r.group_id, 'recap', by, { session: sessionId, phrased });
}

/** The sessions past their three hours, in the transaction's workspace. */
export async function sessionsDue(tx: Tx, now: Date): Promise<{ id: string; groupId: string; chatId: string }[]> {
  return (await sql<{ id: string; group_id: string; chat_id: string }>`select s.id::text, s.group_id::text, g.chat_id from team_note_sessions s
    join team_groups g on g.id = s.group_id where s.ended_at is null and s.ends_at <= ${now}`.execute(tx)).rows
    .map((r) => ({ id: r.id, groupId: r.group_id, chatId: r.chat_id }));
}

// ── Writes that wait for a yes ───────────────────────────────────────────────────────────────────────────────────────

export type WritePayload =
  | { readonly kind: 'calendar' | 'reminder'; readonly title: string; readonly startsAt: string; readonly endsAt: string | null; readonly allDay: boolean }
  | { readonly kind: 'draft'; readonly conversationId: string; readonly customer: string; readonly message: string };

export type Write = { readonly id: string; readonly groupId: string; readonly kind: WritePayload['kind']; readonly payload: WritePayload; readonly summary: string; readonly askedBy: string; readonly createdAt: Date };

export async function proposeWrite(tx: Tx, bid: BusinessId, groupId: string, payload: WritePayload, summary: string, member: Member, now: Date = new Date()): Promise<string> {
  const id = (await sql<{ id: string }>`insert into team_group_writes (business_id, group_id, kind, payload, conversation_id, summary, asked_by, remind_at, created_at)
    values (${bid}::uuid, ${groupId}::uuid, ${payload.kind}, ${JSON.stringify(payload)}::jsonb, ${payload.kind === 'draft' ? payload.conversationId : null}::uuid, ${summary.slice(0, 600)}, ${member.id}::uuid,
            ${payload.kind === 'reminder' ? new Date(payload.startsAt) : null}, ${now}) returning id::text`.execute(tx)).rows[0]!.id;
  await groupEvent(tx, bid, groupId, 'write_asked', member.displayName, { write: id, kind: payload.kind });
  return id;
}

/** A waiting write of this group: the one named, or its newest. Expired after a day. */
export async function waitingWrite(tx: Tx, groupId: string, id: string | null, now: Date = new Date()): Promise<Write | null> {
  const since = new Date(now.getTime() - WRITE_WAITS_HOURS * 3_600_000);
  const r = (await sql<{ id: string; group_id: string; kind: Write['kind']; payload: WritePayload; summary: string; asked_by: string; created_at: Date }>`
    select id::text, group_id::text, kind, payload, summary, asked_by::text, created_at from team_group_writes
     where group_id = ${groupId}::uuid and state = 'waiting' and created_at > ${since} ${id ? sql`and id = ${id}::uuid` : sql``}
     order by created_at desc limit 1`.execute(tx)).rows[0];
  return r ? { id: r.id, groupId: r.group_id, kind: r.kind, payload: r.payload, summary: r.summary, askedBy: r.asked_by, createdAt: r.created_at } : null;
}

export async function decideWrite(tx: Tx, bid: BusinessId, write: Write, member: Member, state: 'done' | 'declined', madeRef: string | null, now: Date = new Date()): Promise<boolean> {
  const r = await sql`update team_group_writes set state = ${state}, decided_by = ${member.id}::uuid, decided_at = ${now}, made_ref = ${madeRef}
    where id = ${write.id}::uuid and business_id = ${bid}::uuid and state = 'waiting'`.execute(tx);
  if (Number(r.numAffectedRows ?? 0) === 0) return false;
  await groupEvent(tx, bid, write.groupId, state === 'done' ? 'write_done' : 'write_declined', member.displayName, { write: write.id, kind: write.kind, ...(madeRef ? { made: madeRef } : {}) });
  return true;
}

export async function remindersDue(tx: Tx, now: Date): Promise<{ id: string; chatId: string; title: string }[]> {
  return (await sql<{ id: string; chat_id: string; title: string }>`select w.id::text, g.chat_id, w.payload->>'title' as title
    from team_group_writes w join team_groups g on g.id = w.group_id and g.unlinked_at is null
   where w.kind = 'reminder' and w.state = 'done' and w.reminded_at is null and w.remind_at <= ${now} order by w.remind_at limit 50`.execute(tx)).rows
    .map((r) => ({ id: r.id, chatId: r.chat_id, title: r.title }));
}

export async function markReminded(tx: Tx, id: string, now: Date): Promise<void> {
  await sql`update team_group_writes set reminded_at = ${now} where id = ${id}::uuid`.execute(tx);
}

/** The workspaces with a session past its end or a reminder due (definer). */
export async function workspacesDue(db: Db, now: Date = new Date()): Promise<BusinessId[]> {
  return (await sql<{ id: string }>`select team_group_due(${now})::text as id`.execute(db)).rows.map((r) => r.id as BusinessId);
}

// ── Settings → Team groups ───────────────────────────────────────────────────────────────────────────────────────────

export type GroupView = GroupRow & {
  readonly members: readonly Member[];
  readonly recaps: readonly { readonly id: string; readonly startedAt: Date; readonly endedAt: Date; readonly recap: string; readonly phrased: boolean }[];
  readonly open: Session | null;
  readonly events: readonly { readonly kind: string; readonly actor: string; readonly at: Date; readonly detail: Record<string, unknown> }[];
};

export async function groupsView(tx: Tx, bid: BusinessId): Promise<GroupView[]> {
  const groups = (await sql<GroupDbRow>`select id::text, chat_id, title, access, money, linked_by, linked_at from team_groups
    where business_id = ${bid}::uuid and unlinked_at is null order by linked_at`.execute(tx)).rows.map(groupOf);
  const out: GroupView[] = [];
  for (const g of groups) {
    const members = (await sql<MemberRow>`select ${MEMBER_COLS} from team_group_members m left join people p on p.id = m.person_id
      where m.group_id = ${g.id}::uuid order by m.first_seen_at`.execute(tx)).rows.map(memberOf);
    const recaps = (await sql<{ id: string; started_at: Date; ended_at: Date; recap: string; recap_phrased: boolean }>`
      select id::text, started_at, ended_at, recap, coalesce(recap_phrased, false) as recap_phrased from team_note_sessions
       where group_id = ${g.id}::uuid and ended_at is not null and recap is not null order by ended_at desc limit 10`.execute(tx)).rows
      .map((r) => ({ id: r.id, startedAt: r.started_at, endedAt: r.ended_at, recap: r.recap, phrased: r.recap_phrased }));
    const events = (await sql<{ kind: string; actor: string; at: Date; detail: Record<string, unknown> }>`
      select kind, actor, at, detail from team_group_events where group_id = ${g.id}::uuid order by at desc, id desc limit 20`.execute(tx)).rows;
    out.push({ ...g, members, recaps, open: await openSession(tx, g.id), events });
  }
  return out;
}

/** The team members a group member can be matched to, and whose own code the owner can make. */
export async function teamPeople(tx: Tx, bid: BusinessId): Promise<{ id: string; name: string; isOwner: boolean; accountant: boolean }[]> {
  return (await sql<{ id: string; name: string; is_owner: boolean; accountant: boolean }>`select id::text, name, is_owner, kind = 'accountant' as accountant
    from people where business_id = ${bid}::uuid and archived_at is null order by is_owner desc, name`.execute(tx)).rows
    .map((r) => ({ id: r.id, name: r.name, isOwner: r.is_owner, accountant: r.accountant }));
}
