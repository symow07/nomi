import { readWaitingSummary, type WaitingSummary } from '../../db/buyersList.js';
import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { connectedChannels, BUYER_CHANNELS, type BuyerChannel } from '../../db/connectedChannels.js';
import { zoneOf } from '../../db/zone.js';
import { faceVersions } from '../../db/faces.js';
import { dayStart, lastWinDay, readHandled, readTally, type HandledWord, type HandledFace, type Handled, type Tally } from '../../db/handled.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { loadInboxList, channelName, type ConversationSummary } from './inbox.js';
import { t, tn, outreachShown } from './say.js';
import { esc, signalMark } from './layout.js';
import { loadCalendar, type CalendarEntry } from '../../db/calendar.js';
import { isDone } from './calendar.js';
import { dayKey, addDays } from '../../core/owner/i18n/format.js';
import { type FaceOf } from './faces.js';

/**
 * THE WARMTH RUN, PHASE 2 (2026-10-03) — TODAY IN THREE ZONES. The owner's
 * verdict that started the run: "the Today page does not make it obvious what
 * Nomi actually does." So, top to bottom:
 *
 *   1. WHO WAITS FOR YOU — a thin band. The customers who need the owner now,
 *      the Inbox's own "Needs you" in the Inbox's own order (`loadInboxList`,
 *      `needsOwnerFor`): a face (the profile card's door), the name, one line
 *      of why (the Inbox's words, `needsWhy`), the name and the line a door to
 *      the conversation at its newest message. It carries the waiting signal's
 *      magenta and its ○. Nobody waiting: a calm, warm line, never a grey box.
 *   2. WHAT THE ASSISTANT HANDLED — the hero. A headline with the assistant's
 *      chosen name, then a row of customers' faces, each with one word.
 *   3. THE DAY'S THREE FIGURES — orders confirmed, quotes sent, answered after
 *      hours. Small, calm, ink only.
 *
 * Everything here is read from rows the product already keeps; nothing is
 * scored, ranked by a formula or summarised. "Today" is the workspace's own
 * day, in its own time zone (`zoneOf`), from local midnight.
 *
 * THE HOME RUN (2026-10-05) — the page is HOME now, the résumé of the whole app (operations.ts draws it):
 * a greeting, what needs you, then the day's schedule and the wins two up. This module adds what those
 * need: the workspace's own hour (the greeting), the next dates from the calendar's own loader (the
 * schedule), and — when nothing was handled today — the last seven days' wins, so a quiet day is never
 * an empty one.
 */

/** How many dates the schedule shows before it points at the calendar. */
export const HOME_DATES = 4;
/** How far ahead the schedule looks for the next dates: the calendar's own "next 14 days" — */
const HOME_AHEAD = 15;
/** — and, with nothing in those, up to three months on: the next dates are "Coming up" however far off. */
const HOME_FAR = 90;

/** How many people the band names before it points at the Inbox. */
export const TODAY_PEOPLE = 5;
// The advisor batch — what was handled, and the figures, are one definition for every page (src/db/handled.ts).
export type { HandledWord, HandledFace };

export type TodayData = {
  readonly now: Date;
  /** The Inbox's "Needs you": how many in all, and the first few rows. */
  readonly needs: {
    readonly personalCount?: number; readonly draftCount?: number; readonly expiredCount?: number;
    readonly total: number;
    readonly rows: readonly ConversationSummary[];
    /** Each named row's face, by conversation. A row absent here draws its initial, with no card to open. */
    readonly faces?: Readonly<Record<string, FaceOf>>;
    /** The first reply waiting for review on the whole "Needs you" page, though it falls past the first few rows (a
     *  customer nobody answered waits beside it since jury fix C1, the longest first): the decision card's. */
    readonly review?: ConversationSummary;
  };
  /** Jury fix C8 — who waits, at a glance: how many, the oldest, by channel and by who holds them. Absent: not read. */
  readonly waiting?: WaitingSummary;
  /** Conversations a reply the assistant wrote went out in today: how many, and the faces drawn (at most 60). Absent: none. */
  readonly handled?: Handled;
  /** Today's three figures. Absent: all three zero. */
  readonly tally?: Tally;
  /** The channels customers can reach this workspace on. */
  readonly sending: readonly BuyerChannel[];
  /** The workspace's own hour now, 0 to 23 — the greeting's. Absent: the morning's. */
  readonly hour?: number;
  /** The next dates on the calendar, today's first (at most HOME_DATES), and the workspace's today. Absent: none. */
  readonly schedule?: { readonly today: string; readonly entries: readonly CalendarEntry[] };
  /**
   * Whose wins `handled` and `tally` are — the first rung with any (the quiet-day run): today's; the last
   * seven days'; or, older than that, everything since the start of the last day the assistant handled one
   * (`winsSince`). Absent: today's. None on any rung: the workspace has never had one.
   */
  readonly winsScope?: 'today' | 'week' | 'since';
  /** With `winsScope` 'since': midnight, in the workspace's zone, of the last day a reply of the assistant's went out. */
  readonly winsSince?: Date;
};

export const NOTHING_TODAY = (now: Date): TodayData => ({
  now, needs: { total: 0, rows: [] }, handled: { total: 0, people: [] }, tally: { orders: 0, quotes: 0, afterHours: 0 }, sending: [],
});

/** The band's faces: each row's customer and their photo's version, by conversation. */
async function facesOf(tx: Tx, conversationIds: readonly string[]): Promise<Record<string, FaceOf>> {
  if (conversationIds.length === 0) return {};
  const rows = (await sql<{ id: string; client_id: string; name: string | null }>`
    select c.id::text as id, c.client_id::text as client_id, cl.display_name as name
      from conversations c left join clients cl on cl.id = c.client_id
     where c.id = any(${[...conversationIds]}::uuid[]) and c.client_id is not null`.execute(tx)).rows;
  const photos = await faceVersions(tx, rows.map((r) => r.client_id));
  return Object.fromEntries(rows.map((r) => [r.id, { clientId: r.client_id, name: r.name, photo: photos.get(r.client_id) ?? null }]));
}

export async function loadToday(db: Db, businessId: string, viewerId: string | undefined, now: Date): Promise<TodayData> {
  const bid = parseBusinessId(businessId);
  if (!bid.ok) return NOTHING_TODAY(now);
  const B = bid.value;
  const [needs, day] = await Promise.all([
    loadInboxList(db, businessId, 'pending', viewerId),
    withTenantTx(db, B, async (tx) => {
      const zone = await zoneOf(tx, B);
      const { start, week, hour } = await dayStart(tx, zone, now);
      // The wins' ladder (the quiet-day run): the first rung with any wins — today's; the last seven
      // days', said as the week's; or, older, everything since the last day one was handled, said with
      // its date. Production, 2026-10-05: the live workspace's last reply was fifteen days old, past the
      // week, and Home said "has not handled a conversation yet".
      let scope: 'today' | 'week' | 'since' = 'today';
      let since = start;
      let handled = await readHandled(tx, B, start);
      if (handled.total === 0) {
        const weekly = await readHandled(tx, B, week);
        if (weekly.total > 0) { scope = 'week'; since = week; handled = weekly; } else {
          const last = await lastWinDay(tx, B, zone);
          const older = last ? await readHandled(tx, B, last) : null;
          if (last && older && older.total > 0) { scope = 'since'; since = last; handled = older; }
        }
      }
      return {
        zone, hour, scope, since,
        channels: await connectedChannels(tx, B),
        handled,
        tally: await readTally(tx, B, zone, since),
        waiting: await readWaitingSummary(tx, viewerId),
      };
    }),
  ]);
  const rows = needs.conversations.slice(0, TODAY_PEOPLE);
  const review = needs.conversations.find((c) => c.awaitingReview && !c.orderWaiting && !c.deletionWaiting && !c.windowExpired && c.ownership === 'AI');
  const faces = rows.length === 0 ? {} : await withTenantTx(db, B, (tx) => facesOf(tx, rows.map((r) => r.conversationId)));
  // The home run — the next dates, from the calendar's own loader: what is still to come or still owed, in time order.
  const todayKey = dayKey(now, day.zone);
  const ahead = async (days: number): Promise<CalendarEntry[]> => (await loadCalendar(db, businessId, {
    from: todayKey, to: addDays(todayKey, days), category: null, buyer: null, outreach: outreachShown(),
  }, now)).entries
    .filter((e) => !isDone(e, now))
    .slice().sort((a, b) => a.day.localeCompare(b.day) || (a.allDay === b.allDay ? a.at.getTime() - b.at.getTime() : a.allDay ? -1 : 1))
    .slice(0, HOME_DATES);
  // The quiet-day run — nothing in the calendar's two weeks: the next dates further on, still "Coming up".
  const soon = await ahead(HOME_AHEAD);
  const next = soon.length > 0 ? soon : await ahead(HOME_FAR);
  return {
    now,
    needs: { total: needs.waitingCount, personalCount: needs.personalCount ?? 0, draftCount: needs.draftCount ?? 0, expiredCount: needs.expiredCount ?? 0, rows, faces, ...(review ? { review } : {}) },
    waiting: day.waiting,
    handled: day.handled,
    tally: day.tally,
    sending: BUYER_CHANNELS.filter((c) => day.channels[c]),
    hour: day.hour,
    schedule: { today: todayKey, entries: next },
    winsScope: day.scope,
    ...(day.scope === 'since' ? { winsSince: day.since } : {}),
  };
}

/** The band's heading: the waiting count in the waiting signal's colour, with its ○. */
export function waitingHead(locale: Locale, total: number): string {
  return `<h2 id="today-now" class="tw-head"><span class="tw-need">${signalMark('waiting')} ${esc(tn(locale, 'today.waiting', total))}</span></h2>`;
}

/**
 * The name under a face: the first word of the customer's name, so two
 * customers drawn as the same initial (WhatsApp gives no photo) are told
 * apart without opening a card (phase 9, w4-today-setup-03). A name in a
 * script written without spaces is whole.
 */
export const shortName = (name: string): string => name.trim().split(/\s+/u)[0] ?? name;

/** Which channels send, or that sending is paused — one line, the channels named. */
export function renderSending(d: TodayData, locale: Locale, paused: boolean): string {
  if (d.sending.length === 0) return '';
  const state = t(locale, paused ? 'today.sending.paused' : 'today.sending.on');
  const each = d.sending.map((c) => `${esc(channelName(locale, c))} ${signalMark(paused ? 'waiting' : 'ok')} ${esc(state)}`);
  return `<p class="today-foot"><span class="muted">${esc(t(locale, 'today.sending'))}</span> ${each.join(' · ')}</p>`;
}
