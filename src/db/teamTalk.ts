import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { findMentions, mentionedIds, type MentionPerson } from '../core/conversation/mentions.js';
import { IS_SET_ASIDE } from './conversationShelf.js';
import { WAITING_HUMAN_AGENT } from '../core/conversation/ownership.js';

/**
 * THE TEAM TALKS TO ITSELF (rules 177 and 178, migration 0282; the owner, 2026-12-12: "build team chat too, with
 * @mentions").
 *
 *   · A mention: "@" and a teammate's name in a conversation's note or a team message (`findMentions`). It lands on
 *     the person's desk, and the rail counts the ones not yet seen.
 *   · A team message: in the Everyone room, or two people alone. Two people's room is theirs (0282 holds it in the
 *     database). A message may carry one customer as a card; whoever may not open that customer (rule 174) sees the
 *     words without the card.
 */

export const EVERYONE = 'everyone';
export const MESSAGE_MAX = 2000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Two people's own room: both ids, in order, so either of them opens the same one. */
export const roomOf = (a: string, b: string): string => {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()].sort();
  return `dm:${x}:${y}`;
};
/** The other person in a two-person room, or null for Everyone (or a room this person is not in). */
export const otherIn = (room: string, me: string): string | null => {
  const m = /^dm:([0-9a-f-]{36}):([0-9a-f-]{36})$/.exec(room);
  if (!m) return null;
  const meL = me.toLowerCase();
  return m[1] === meL ? m[2]! : m[2] === meL ? m[1]! : null;
};

/** Who may be named or written to: everyone on the sales side who is still here (never the books' accountant). */
export async function talkPeople(tx: Tx, B: BusinessId): Promise<readonly (MentionPerson & { readonly isOwner: boolean })[]> {
  return (await sql<{ id: string; name: string; is_owner: boolean }>`select id::text as id, name, is_owner from people
     where business_id = ${B}::uuid and archived_at is null and kind <> 'accountant' order by is_owner desc, created_at, id`
    .execute(tx)).rows.map((r) => ({ id: r.id, name: r.name, isOwner: r.is_owner }));
}

const excerptOf = (text: string): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > 280 ? `${one.slice(0, 279)}…` : one;
};

/** The people a note or a message names, recorded for each of them once. Returns who was named. */
export async function recordMentions(tx: Tx, B: BusinessId, m: {
  readonly text: string; readonly by: { readonly id: string; readonly name: string };
  readonly conversationId: string | null; readonly noteId?: string; readonly messageId?: string;
  readonly only?: readonly string[];
}): Promise<readonly string[]> {
  const people = await talkPeople(tx, B);
  const named = mentionedIds(findMentions(m.text, people, m.by.id)).filter((id) => !m.only || m.only.includes(id));
  for (const id of named) {
    await sql`insert into team_mentions (business_id, person_id, by_person, by_name, conversation_id, note_id, message_id, excerpt)
      values (${B}::uuid, ${id}::uuid, ${m.by.id}, ${m.by.name.trim().slice(0, 120) || '—'}, ${m.conversationId}::uuid,
              ${m.noteId ?? null}::uuid, ${m.messageId ?? null}::uuid, ${excerptOf(m.text)})`.execute(tx);
  }
  return named;
}

export type MentionRow = {
  readonly id: string; readonly at: Date; readonly byName: string; readonly excerpt: string; readonly seen: boolean;
  readonly conv: string | null; readonly customer: string | null; readonly room: string | null;
};

/** The mentions for one person, newest first. */
export async function mentionsFor(tx: Tx, B: BusinessId, personId: string, limit = 20): Promise<readonly MentionRow[]> {
  if (!UUID.test(personId)) return [];
  return (await sql<MentionRow>`select m.id::text as id, m.created_at as at, m.by_name as "byName", m.excerpt, m.seen_at is not null as seen,
           c.id::text as conv, cl.display_name as customer, t.room
      from team_mentions m
      left join conversations c on c.id = m.conversation_id
      left join clients cl on cl.id = c.client_id
      left join team_messages t on t.id = m.message_id
     where m.business_id = ${B}::uuid and m.person_id = ${personId}::uuid
     order by m.created_at desc, m.id limit ${limit}`.execute(tx)).rows;
}

/** The mentions shown on the desk become seen; any older one not shown stays new. */
export async function markMentionsSeen(tx: Tx, B: BusinessId, personId: string, ids: readonly string[]): Promise<void> {
  const shown = ids.filter((id) => UUID.test(id));
  if (!UUID.test(personId) || shown.length === 0) return;
  await sql`update team_mentions set seen_at = now()
     where business_id = ${B}::uuid and person_id = ${personId}::uuid and seen_at is null and id = any(${shown}::uuid[])`.execute(tx);
}

/** What waits for this person from the team: mentions not seen, and messages not read in their rooms. */
export async function teamUnread(tx: Tx, B: BusinessId, personId: string): Promise<{ readonly mentions: number; readonly messages: number }> {
  if (!UUID.test(personId)) return { mentions: 0, messages: 0 };
  const r = (await sql<{ mentions: number; messages: number }>`select
      (select count(*)::int from team_mentions m where m.business_id = ${B}::uuid and m.person_id = ${personId}::uuid and m.seen_at is null) as mentions,
      (select count(*)::int from team_messages t
         join people me on me.id = ${personId}::uuid
         left join team_reads r on r.business_id = t.business_id and r.person_id = me.id and r.room = t.room
        where t.business_id = ${B}::uuid and t.author_id <> me.id
          and (t.room = ${EVERYONE} or position(${personId.toLowerCase()} in t.room) > 0)
          and t.created_at > coalesce(r.read_at, me.created_at)) as messages`.execute(tx)).rows[0];
  return { mentions: r?.mentions ?? 0, messages: r?.messages ?? 0 };
}

export type RoomRow = {
  readonly room: string; readonly with: string | null; readonly lastAt: Date | null; readonly last: string | null;
  readonly lastBy: string | null; readonly unread: number;
};

/** Every room this person has: Everyone first, then one with each teammate, those written in most recently first. */
export async function roomsFor(tx: Tx, B: BusinessId, me: string): Promise<readonly RoomRow[]> {
  if (!UUID.test(me)) return [];
  const people = (await talkPeople(tx, B)).filter((p) => p.id !== me.toLowerCase());
  const rooms = [EVERYONE, ...people.map((p) => roomOf(me, p.id))];
  const rows = (await sql<{ room: string; last_at: Date | null; last: string | null; last_by: string | null; unread: number }>`
    select r.room,
           (select t.created_at from team_messages t where t.business_id = ${B}::uuid and t.room = r.room order by t.created_at desc, t.id desc limit 1) as last_at,
           (select t.body from team_messages t where t.business_id = ${B}::uuid and t.room = r.room order by t.created_at desc, t.id desc limit 1) as last,
           (select p.name from team_messages t join people p on p.id = t.author_id where t.business_id = ${B}::uuid and t.room = r.room order by t.created_at desc, t.id desc limit 1) as last_by,
           (select count(*)::int from team_messages t
              join people me on me.id = ${me}::uuid
              left join team_reads rd on rd.business_id = t.business_id and rd.person_id = me.id and rd.room = t.room
             where t.business_id = ${B}::uuid and t.room = r.room and t.author_id <> me.id
               and t.created_at > coalesce(rd.read_at, me.created_at)) as unread
      from unnest(${rooms}::text[]) as r(room)`.execute(tx)).rows;
  const byRoom = new Map(rows.map((r) => [r.room, r]));
  const out = rooms.map((room): RoomRow => {
    const r = byRoom.get(room);
    return { room, with: otherIn(room, me), lastAt: r?.last_at ?? null, last: r?.last ?? null, lastBy: r?.last_by ?? null, unread: r?.unread ?? 0 };
  });
  const [everyone, ...pairs] = out;
  pairs.sort((a, b) => (b.lastAt?.getTime() ?? 0) - (a.lastAt?.getTime() ?? 0));
  return [everyone!, ...pairs];
}

export type TeamMessage = {
  readonly id: string; readonly at: Date; readonly authorId: string; readonly author: string; readonly body: string;
  /** The customer card: null when the message carries none, or the reader may not open that customer. */
  readonly card: { readonly conv: string; readonly customer: string | null; readonly channel: string } | null;
  /** It carried a customer this reader may not open (rule 174): said, never shown. */
  readonly cardHidden: boolean;
};

/** A room's latest messages, oldest first, as this reader may see them. */
export async function roomMessages(tx: Tx, B: BusinessId, room: string, limit = 100): Promise<readonly TeamMessage[]> {
  const rows = (await sql<{ id: string; at: Date; author_id: string; author: string; body: string; had_card: boolean;
    conv: string | null; customer: string | null; channel: string | null }>`
    select * from (
      select t.id::text as id, t.created_at as at, t.author_id::text as author_id, p.name as author, t.body,
             t.conversation_id is not null as had_card, c.id::text as conv, cl.display_name as customer, c.channel
        from team_messages t join people p on p.id = t.author_id
        left join conversations c on c.id = t.conversation_id
        left join clients cl on cl.id = c.client_id
       where t.business_id = ${B}::uuid and t.room = ${room}
       order by t.created_at desc, t.id desc limit ${limit}) x
     order by at, id`.execute(tx)).rows;
  return rows.map((r) => ({ id: r.id, at: r.at, authorId: r.author_id, author: r.author, body: r.body,
    card: r.conv ? { conv: r.conv, customer: r.customer, channel: r.channel ?? '' } : null,
    cardHidden: r.had_card && !r.conv }));
}

export type PostOutcome = 'sent' | 'empty' | 'too_long' | 'no_room' | 'no_customer';

/**
 * A message into a room the writer is in. A customer card must be one the writer may open (the database answers:
 * a conversation they may not see is not found). Mentions in Everyone reach whoever is named; in two people's room,
 * only the other one.
 */
export async function postTeamMessage(tx: Tx, B: BusinessId, m: {
  readonly room: string; readonly author: { readonly id: string; readonly name: string }; readonly body: string; readonly conversationId: string | null;
}): Promise<{ readonly outcome: PostOutcome; readonly id?: string }> {
  const body = m.body.normalize('NFKC').trim();
  if (!body) return { outcome: 'empty' };
  if (body.length > MESSAGE_MAX) return { outcome: 'too_long' };
  const people = await talkPeople(tx, B);
  const me = people.find((p) => p.id === m.author.id.toLowerCase());
  if (!me) return { outcome: 'no_room' };
  const other = m.room === EVERYONE ? null : otherIn(m.room, me.id);
  if (m.room !== EVERYONE && (!other || !people.some((p) => p.id === other))) return { outcome: 'no_room' };
  let conv: string | null = null;
  if (m.conversationId) {
    if (!UUID.test(m.conversationId)) return { outcome: 'no_customer' };
    conv = (await sql<{ id: string }>`select id::text as id from conversations where id = ${m.conversationId}::uuid and business_id = ${B}::uuid`
      .execute(tx)).rows[0]?.id ?? null;
    if (!conv) return { outcome: 'no_customer' };
  }
  const id = (await sql<{ id: string }>`insert into team_messages (business_id, room, author_id, body, conversation_id)
     values (${B}::uuid, ${m.room}, ${me.id}::uuid, ${body}, ${conv}::uuid) returning id::text as id`.execute(tx)).rows[0]!.id;
  await recordMentions(tx, B, { text: body, by: { id: me.id, name: m.author.name }, conversationId: conv, messageId: id,
    ...(other ? { only: [other] } : {}) });
  await markRoomRead(tx, B, me.id, m.room);
  return { outcome: 'sent', id };
}

/**
 * The room read up to `upTo` (the newest message shown; now, when writing), never moved back: a message that arrives
 * while the page is drawn stays new.
 */
export async function markRoomRead(tx: Tx, B: BusinessId, personId: string, room: string, upTo: Date | null = null): Promise<void> {
  if (!UUID.test(personId)) return;
  await sql`insert into team_reads (business_id, person_id, room, read_at) values (${B}::uuid, ${personId}::uuid, ${room}, coalesce(${upTo}::timestamptz, now()))
    on conflict (business_id, person_id, room) do update set read_at = greatest(team_reads.read_at, excluded.read_at)`.execute(tx);
}

/** One customer for the card, when the writer may open it (a conversation they may not see is not found). */
export async function cardChoice(tx: Tx, B: BusinessId, conv: string): Promise<CardChoice | null> {
  if (!UUID.test(conv)) return null;
  return (await sql<CardChoice>`select c.id::text as conv, cl.display_name as customer, c.channel
      from conversations c join clients cl on cl.id = c.client_id
     where c.id = ${conv}::uuid and c.business_id = ${B}::uuid`.execute(tx)).rows[0] ?? null;
}

export type CardChoice = { readonly conv: string; readonly customer: string | null; readonly channel: string };

/** Customers to drop into a message: the latest open conversations the writer may open. */
export async function cardChoices(tx: Tx, B: BusinessId, limit = 30): Promise<readonly CardChoice[]> {
  return (await sql<CardChoice>`select c.id::text as conv, cl.display_name as customer, c.channel
      from conversations c join clients cl on cl.id = c.client_id
     where c.business_id = ${B}::uuid and c.closed_at is null and not c.owner_testing
     order by (select max(m.sent_at) from messages m where m.conversation_id = c.id) desc nulls last, c.id limit ${limit}`.execute(tx)).rows;
}

export type DeskCustomer = { readonly conv: string; readonly customer: string | null; readonly channel: string; readonly since: Date | null };

/** Customers handed to "a person" and held by nobody yet, oldest wait first: My desk's "Nobody holds these". */
export async function nobodyHolds(tx: Tx, B: BusinessId, limit = 8): Promise<readonly DeskCustomer[]> {
  return (await sql<DeskCustomer>`select c.id::text as conv, cl.display_name as customer, c.channel,
           (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound') as since
      from conversations c join clients cl on cl.id = c.client_id
     where c.business_id = ${B}::uuid and c.assigned_to = ${WAITING_HUMAN_AGENT} and c.closed_at is null
       and not c.owner_testing and not ${IS_SET_ASIDE}
     order by since asc nulls last, c.id limit ${limit}`.execute(tx)).rows;
}

/** The signed-in person's own row: their id, or for an owner's sign-in that predates people rows, the owner's. */
export async function talkMeId(tx: Tx, B: BusinessId, who: { readonly id: string; readonly isOwner: boolean }): Promise<string | null> {
  if (UUID.test(who.id)) return who.id.toLowerCase();
  if (!who.isOwner) return null;
  return (await sql<{ id: string }>`select id::text as id from people where business_id = ${B}::uuid and is_owner and archived_at is null limit 1`
    .execute(tx)).rows[0]?.id ?? null;
}

/** Rule 178 — the rail's number on Team: mentions not seen and messages not read, together. */
export async function teamNewFor(tx: Tx, B: BusinessId, who: { readonly id: string; readonly isOwner: boolean }): Promise<number> {
  const me = await talkMeId(tx, B, who);
  if (!me) return 0;
  const u = await teamUnread(tx, B, me);
  return u.mentions + u.messages;
}

/** A conversation handed to "a person" that nobody holds yet (My desk's "Take it" checks it is still so). */
export async function isUnclaimed(tx: Tx, B: BusinessId, conv: string): Promise<boolean> {
  if (!UUID.test(conv)) return false;
  return (await sql<{ ok: boolean }>`select true as ok from conversations where id = ${conv}::uuid and business_id = ${B}::uuid
     and assigned_to = ${WAITING_HUMAN_AGENT} and closed_at is null`.execute(tx)).rows.length > 0;
}
