import { sql, type RawBuilder } from 'kysely';
import { recordMentions } from './teamTalk.js';
import { withTenantTx, type Db } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { noteSurveyAfterClose } from './surveyAsks.js';
import { dateFormat } from '../core/owner/intl.js';

/**
 * A CONVERSATION SET ASIDE (0245; the owner, 2026-12-01). "Snooze" keeps it out of the Inbox until a time; "Done"
 * until the customer writes again. Both are READ against the customer's newest message, so the path that receives a
 * message never writes here: a message newer than the setting-aside simply outdates it.
 */
const LAST_INBOUND = sql<Date>`coalesce((select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound'), '-infinity'::timestamptz)`;
export const IS_SNOOZED: RawBuilder<boolean> = sql<boolean>`(c.snoozed_until is not null and c.snoozed_until > now() and c.snoozed_at >= ${LAST_INBOUND})`;
export const IS_DONE: RawBuilder<boolean> = sql<boolean>`(c.done_at is not null and c.done_at >= ${LAST_INBOUND})`;
export const IS_SET_ASIDE: RawBuilder<boolean> = sql<boolean>`(${IS_SNOOZED} or ${IS_DONE})`;

export type SnoozeFor = 'hours' | 'tomorrow' | 'week';
export const snoozeForOf = (raw: unknown): SnoozeFor | null => (raw === 'hours' || raw === 'tomorrow' || raw === 'week' ? raw : null);

/**
 * When a snooze ends, on the workspace's own clock: in three hours; tomorrow at nine; next Monday at nine.
 * The wall time is found by asking what the zone's clock reads, then stepping to nine there.
 */
export function snoozeUntil(choice: SnoozeFor, now: Date, zone: string): Date {
  if (choice === 'hours') return new Date(now.getTime() + 3 * 3_600_000);
  const fmt = dateFormat('en-GB', { timeZone: zone, hourCycle: 'h23', weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const read = (at: Date): { minutes: number; weekday: number } => {
    const parts = fmt.formatToParts(at);
    const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
    return { minutes: Number(get('hour')) * 60 + Number(get('minute')), weekday: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')) };
  };
  const here = read(now);
  const days = choice === 'tomorrow' ? 1 : ((8 - here.weekday) % 7 || 7);
  const whole = Math.floor(now.getTime() / 60_000) * 60_000;
  const guess = new Date(whole + (days * 1440 + 9 * 60 - here.minutes) * 60_000);
  // A clock change in between leaves the guess an hour off nine: read the zone's clock there and step back onto it.
  return new Date(guess.getTime() + (9 * 60 - read(guess).minutes) * 60_000);
}

const own = (bid: BusinessId, id: string): RawBuilder<boolean> => sql<boolean>`id = ${id}::uuid and business_id = ${bid}::uuid`;

export const snoozeConversation = (db: Db, bid: BusinessId, id: string, until: Date): Promise<unknown> =>
  withTenantTx(db, bid, (tx) => sql`update conversations set snoozed_at = now(), snoozed_until = ${until}, done_at = null where ${own(bid, id)}`.execute(tx));

export const markConversationDone = (db: Db, bid: BusinessId, id: string, now: Date = new Date(), actor: string | null = null): Promise<unknown> =>
  withTenantTx(db, bid, async (tx) => {
    const r = await sql`update conversations set done_at = now(), snoozed_at = null, snoozed_until = null where ${own(bid, id)}`.execute(tx);
    // Jury fix K4 — closed: "how did we do?" is due, where the owner switched it on (0260).
    if ((r.numAffectedRows ?? 0n) > 0n) await noteSurveyAfterClose(tx, bid, id, now);
    // Rule 172 (team seats) — who closed it, for their seat: the one act that named nobody before.
    if ((r.numAffectedRows ?? 0n) > 0n && actor) {
      await sql`insert into conversation_events (business_id, conversation_id, type, payload)
        values (${bid}::uuid, ${id}::uuid, 'marked_done', ${JSON.stringify({ actor })}::jsonb)`.execute(tx);
    }
    return r;
  });

export const bringConversationBack = (db: Db, bid: BusinessId, id: string): Promise<unknown> =>
  withTenantTx(db, bid, (tx) => sql`update conversations set done_at = null, snoozed_at = null, snoozed_until = null where ${own(bid, id)}`.execute(tx));

/**
 * Rule 176 — "Let Nomi answer": the quiet after a polite close lifted by a person before its day is out. The strikes
 * are forgotten too, so the customer's next message is read afresh; nothing is sent. Only while the quiet still stands:
 * a page left open past it changes nothing, and the strikes stay. The accountant never lifts it (the route says no).
 */
export const liftQuiet = (db: Db, bid: BusinessId, id: string): Promise<unknown> =>
  withTenantTx(db, bid, (tx) => sql`update conversation_state set off_topic_strikes = 0, quiet_until = null, quiet_why = null
    where quiet_until > now()
      and conversation_id = (select c.id from conversations c where c.business_id = ${bid}::uuid and c.id = ${id}::uuid)`.execute(tx));

/** A note the team wrote in a conversation: never sent, never shown to the customer. */
export interface StaffNote { readonly id: string; readonly at: Date; readonly text: string; readonly by: string | null; readonly name: string | null }

export const NOTE_MAX = 2000;

export async function addStaffNote(db: Db, bid: BusinessId, id: string, text: string, who: { readonly id: string; readonly name: string }): Promise<boolean> {
  const note = text.normalize('NFKC').trim().slice(0, NOTE_MAX);
  if (!note) return false;
  return withTenantTx(db, bid, async (tx) => {
    const made = (await sql<{ id: string }>`
      insert into conversation_notes (business_id, conversation_id, note, written_by, written_name)
      select ${bid}::uuid, c.id, ${note}, ${who.id}, ${who.name} from conversations c where c.id = ${id}::uuid and c.business_id = ${bid}::uuid
      returning id::text as id`.execute(tx)).rows[0];
    if (!made) return false;
    // Rule 177 — a teammate named with @ finds it on their desk.
    await recordMentions(tx, bid, { text: note, by: who, conversationId: id, noteId: made.id });
    return true;
  });
}
