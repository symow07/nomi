import { zoneOf } from './zone.js';
import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from './client.js';
import { parseBusinessId, type BusinessId } from '../core/types/ids.js';
import { type Money, moneyFromRow } from '../core/types/money.js';
import { closureDate } from '../core/commerce/closures.js';
import { addDays, dayKey, dayStart } from '../core/owner/i18n/format.js';
import { faceVersions } from './faces.js';
import { PRICE_GIVEN, PRICE_IN_REVIEW } from './quotesGiven.js';

/**
 * V2 — the calendar: a timeline over dates the data ALREADY holds.
 *
 * A view, not a data model. Nothing here writes, schedules or stores; every
 * entry is one column of one existing row, and carries the row it came from
 * (`source`), so the page can say where each line is written down. What does
 * not exist — a promised ship date, a sample deadline — is not shown, and not
 * estimated: a date on this page is a date somebody recorded (ROADMAP §3, no
 * invented numbers).
 *
 * `conversation_state.last_message_at` is left out on purpose: every message
 * moves it, so on a calendar it is noise that buries the dates that matter.
 * The Buyers list already orders by it.
 *
 * Every read is inside one `withTenantTx`, and every query also names the
 * business, so isolation does not rest on a single mechanism.
 */

// 'yours' (0082): the dates the owner put there — a photo shoot, a trade fair.
// 'promised' (0083): what a reply that reached them promised, for the day it named.
export const CALENDAR_CATEGORIES = ['promised', 'samples', 'orders', 'negotiation', 'followups', 'yours', 'closures', 'conversations'] as const;
export type CalendarCategory = typeof CALENDAR_CATEGORIES[number];

/** What an entry says happened, or is due. Each names exactly one column. */
export type CalendarKind =
  | 'sample_asked' | 'sample_handled'
  | 'order_state'
  | 'price_worked_out' | 'reply_due'
  | 'followup_due'
  | 'closure'
  | 'conversation_closed'
  | 'own'
  | 'promise_follow_up' | 'promise_price_end' | 'promise_delivery';

/**
 * WHERE A DATE CAME FROM, shown by its EDGE (the design pass, 2026-09-29):
 * solid when it came from a conversation — it opens there; dashed when the
 * owner put it there — their own dates, their closures, a follow-up they
 * scheduled for someone who has not written. Colour is left for state.
 */
export const edgeOf = (e: Pick<CalendarEntry, 'conversationId' | 'orderId' | 'kind'>): 'solid' | 'dashed' =>
  e.kind === 'own' || e.kind === 'closure' || (e.conversationId === null && e.orderId === null) ? 'dashed' : 'solid';

/** The row and column an entry was read from. Provenance, not a summary. */
export type CalendarSource = { readonly table: string; readonly id: string; readonly column: string };

export type CalendarBuyer = {
  readonly id: string; readonly name: string | null; readonly country: string | null;
  /** THE WARMTH RUN — the kept photo's version (`faceVersions`), or null: the face is drawn from it, nothing is fetched. */
  readonly photo?: string | null;
};

export type CalendarEntry = {
  readonly category: CalendarCategory;
  readonly kind: CalendarKind;
  /** The business-timezone day it sits under. */
  readonly day: string;
  /** The recorded instant; for an all-day entry, the start of `day`. */
  readonly at: Date;
  readonly allDay: boolean;
  readonly conversationId: string | null;
  /** Set for order entries: the order page is the better door. */
  readonly orderId: string | null;
  /** Null for a closure, which belongs to the whole business. */
  readonly buyer: CalendarBuyer | null;
  /** Shown when no buyer row exists — a follow-up to an address not yet in a conversation. */
  readonly identity: string | null;
  readonly detail: {
    readonly orderReference?: string;
    readonly orderState?: string;
    readonly trackingReference?: string | null;
    readonly price?: Money;
    readonly quantity?: number;
    readonly sequenceName?: string;
    readonly followUpRule?: boolean;
    readonly closureLabel?: string;
    readonly closureFrom?: string;
    readonly closureTo?: string;
    /** A sample request nobody has dealt with yet. */
    readonly open?: boolean;
    /** A reply owed whose time has already passed — said in words, not colour. */
    readonly overdue?: boolean;
    /** 0082 — the owner's own entry: what it is, when it ends, and its row. */
    readonly title?: string;
    readonly endsAt?: Date;
    readonly entryId?: string;
    /**
     * Phase 9 (w4-customers-13) — where a price stands: given to them, its
     * reply waiting for the owner's OK, or never sent (`quotesGiven.ts`).
     * Only a price given is done; one in review is still owed.
     */
    readonly priceState?: 'given' | 'review' | 'unsent';
    /** 0083 — a promise: the sentence as sent, who said it, and whether it is kept. */
    readonly said?: string;
    readonly byAssistant?: boolean;
    readonly kept?: boolean;
    /**
     * Jury fix G8 (DESK-44: "nobody owns a reminder") — who does a follow-up: the assistant, when it is set to write it
     * and nobody holds the conversation; the person holding it, by name; otherwise the team (`null`).
     */
    readonly doneBy?: { readonly assistant: true } | { readonly assistant: false; readonly name: string | null };
  };
  readonly source: CalendarSource;
};

export type CalendarQuery = {
  /** First day shown, 'YYYY-MM-DD', business timezone. */
  readonly from: string;
  /** First day NOT shown. */
  readonly to: string;
  readonly category: CalendarCategory | null;
  /** A client id. Unknown here (or another tenant's) reads as no filter. */
  readonly buyer: string | null;
  /** Outreach sequence dates require the outreach area (rule 8); conversation follow-ups do not. */
  readonly outreach: boolean;
};

export type CalendarView = {
  readonly from: string;
  readonly to: string;
  readonly today: string;
  readonly category: CalendarCategory | null;
  readonly buyer: CalendarBuyer | null;
  /** The buyers with anything in this window — the choices for the filter. */
  readonly buyers: readonly CalendarBuyer[];
  /** The categories with anything in this window, for this buyer. */
  readonly categories: readonly CalendarCategory[];
  readonly entries: readonly CalendarEntry[];
};

/** order_updates also carries 'pending_confirmation', which the engine writes and the owner is never offered. */
const ORDER_STATES = ['confirmed', 'in_production', 'shipped', 'cancelled'] as const;

/** A page is three weeks; this is a guard against a pathological tenant, not a page size. */
const PER_SOURCE = 500;

const ymdOf = (v: unknown): string => closureDate(v).toISOString().slice(0, 10);

type BuyerCols = { client_id: string | null; buyer: string | null; country: string | null };
const buyerOf = (r: BuyerCols): CalendarBuyer | null =>
  r.client_id ? { id: r.client_id, name: r.buyer, country: r.country } : null;

async function read(tx: Tx, bid: BusinessId, q: CalendarQuery, now: Date): Promise<CalendarView> {
  // TZ — the days are the workspace's own.
  const zone = await zoneOf(tx, bid);
  const start = dayStart(q.from, zone);
  const end = dayStart(q.to, zone);
  const inWindow = (d: Date | null): d is Date => d !== null && d >= start && d < end;
  const out: CalendarEntry[] = [];
  const timed = (e: Omit<CalendarEntry, 'day' | 'allDay'>): void => {
    out.push({ ...e, day: dayKey(e.at, zone), allDay: false });
  };

  // ── Samples: when they asked, and when she dealt with it.
  const samples = (await sql<BuyerCols & {
    id: string; conv: string; requested_at: Date; handled_at: Date | null;
  }>`
    select s.id::text as id, s.conversation_id::text as conv, s.requested_at, s.handled_at,
           cl.id::text as client_id, cl.display_name as buyer, cl.country
      from sample_requests s
      join conversations c on c.id = s.conversation_id and c.business_id = s.business_id
      left join clients cl on cl.id = c.client_id
     where s.business_id = ${bid}
       and ((s.requested_at >= ${start} and s.requested_at < ${end})
         or (s.handled_at >= ${start} and s.handled_at < ${end}))
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of samples) {
    const base = { category: 'samples' as const, conversationId: r.conv, orderId: null, buyer: buyerOf(r), identity: null, detail: {} };
    if (inWindow(r.requested_at)) timed({ ...base, kind: 'sample_asked', at: r.requested_at, detail: { open: r.handled_at === null },
      source: { table: 'sample_requests', id: r.id, column: 'requested_at' } });
    if (inWindow(r.handled_at)) timed({ ...base, kind: 'sample_handled', at: r.handled_at,
      source: { table: 'sample_requests', id: r.id, column: 'handled_at' } });
  }

  // ── Orders: each state she recorded, from the order's own log.
  const updates = (await sql<BuyerCols & {
    id: string; order_id: string; state: string; tracking_reference: string | null; at: Date;
    order_reference: string; conv: string;
  }>`
    select u.id::text as id, u.order_id::text as order_id, u.state, u.tracking_reference, u.at,
           o.order_reference, o.conversation_id::text as conv,
           cl.id::text as client_id, cl.display_name as buyer, cl.country
      from order_updates u
      join orders o on o.id = u.order_id and o.business_id = u.business_id
      left join clients cl on cl.id = o.client_id
     where u.business_id = ${bid} and u.at >= ${start} and u.at < ${end}
       and u.state in (${sql.join([...ORDER_STATES])})
     order by u.at
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of updates) {
    timed({ category: 'orders', kind: 'order_state', at: r.at, conversationId: r.conv, orderId: r.order_id,
      buyer: buyerOf(r), identity: null,
      detail: { orderReference: r.order_reference, orderState: r.state, trackingReference: r.tracking_reference },
      source: { table: 'order_updates', id: r.id, column: 'at' } });
  }
  // An order confirmed before its log existed, or whose log was never
  // written: `orders.confirmed_at` stands in. Where the log HAS a confirmed
  // entry, that entry is the one shown — the same fact is not listed twice.
  const confirmed = (await sql<BuyerCols & { id: string; order_reference: string; confirmed_at: Date; conv: string }>`
    select o.id::text as id, o.order_reference, o.confirmed_at, o.conversation_id::text as conv,
           cl.id::text as client_id, cl.display_name as buyer, cl.country
      from orders o
      left join clients cl on cl.id = o.client_id
     where o.business_id = ${bid} and o.confirmed_at >= ${start} and o.confirmed_at < ${end}
       and not exists (select 1 from order_updates u where u.order_id = o.id and u.state = 'confirmed')
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of confirmed) {
    timed({ category: 'orders', kind: 'order_state', at: r.confirmed_at, conversationId: r.conv, orderId: r.id,
      buyer: buyerOf(r), identity: null,
      detail: { orderReference: r.order_reference, orderState: 'confirmed', trackingReference: null },
      source: { table: 'orders', id: r.id, column: 'confirmed_at' } });
  }

  // ── Negotiation: a price worked out, and a reply a person owes.
  // A quote is recorded on every turn that priced something, so a buyer who
  // asks the same thing four times in an afternoon makes four identical rows.
  // One line per distinct figure per conversation per day — the latest row,
  // which is the one named as the source.
  const quotes = (await sql<BuyerCols & {
    id: string; conv: string; created_at: Date; quantity: number; unit_price_usd: string; currency: string;
    given: boolean; review: boolean;
  }>`
    select q.id::text as id, q.conversation_id::text as conv, q.created_at, q.quantity,
           q.unit_price_usd::text as unit_price_usd, q.currency,
           ${PRICE_GIVEN} as given, ${PRICE_IN_REVIEW} as review,
           cl.id::text as client_id, cl.display_name as buyer, cl.country
      from quotes q
      join conversations c on c.id = q.conversation_id and c.business_id = q.business_id
      left join clients cl on cl.id = c.client_id
     where q.business_id = ${bid} and q.created_at >= ${start} and q.created_at < ${end}
     order by q.created_at desc
     limit ${PER_SOURCE}`.execute(tx)).rows;
  // Phase 9 (w4-customers-13) — the same figure worked out twice stands as
  // far as it got: given, if either row was; else in review; else unsent.
  const keyOf = (r: (typeof quotes)[number]): string => `${r.conv}|${dayKey(r.created_at, zone)}|${r.quantity}|${r.unit_price_usd}|${r.currency}`;
  const stateOf = (r: (typeof quotes)[number]): 'given' | 'review' | 'unsent' => (r.given ? 'given' : r.review ? 'review' : 'unsent');
  const STRENGTH = { given: 2, review: 1, unsent: 0 } as const;
  const best = new Map<string, 'given' | 'review' | 'unsent'>();
  for (const r of quotes) {
    const k = keyOf(r);
    const was = best.get(k);
    if (was === undefined || STRENGTH[stateOf(r)] > STRENGTH[was]) best.set(k, stateOf(r));
  }
  const seenQuote = new Set<string>();
  for (const r of quotes) {
    const price = moneyFromRow(r.unit_price_usd, r.currency);
    if (price === null) continue;
    const key = keyOf(r);
    if (seenQuote.has(key)) continue;
    seenQuote.add(key);
    timed({ category: 'negotiation', kind: 'price_worked_out', at: r.created_at, conversationId: r.conv, orderId: null,
      buyer: buyerOf(r), identity: null,
      detail: { price, quantity: r.quantity, priceState: best.get(key) ?? stateOf(r) },
      source: { table: 'quotes', id: r.id, column: 'created_at' } });
  }
  const handoffs = (await sql<BuyerCols & { id: string; conv: string; sla_deadline_at: Date }>`
    select h.id::text as id, h.conversation_id::text as conv, h.sla_deadline_at,
           cl.id::text as client_id, cl.display_name as buyer, cl.country
      from handoffs h
      join conversations c on c.id = h.conversation_id and c.business_id = h.business_id
      left join clients cl on cl.id = c.client_id
     where h.business_id = ${bid} and h.released_at is null
       and h.sla_deadline_at >= ${start} and h.sla_deadline_at < ${end}
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of handoffs) {
    timed({ category: 'negotiation', kind: 'reply_due', at: r.sla_deadline_at, conversationId: r.conv, orderId: null,
      buyer: buyerOf(r), identity: null, detail: { overdue: r.sla_deadline_at.getTime() < now.getTime() },
      source: { table: 'handoffs', id: r.id, column: 'sla_deadline_at' } });
  }

  // Owner-written drafts belong to a conversation, even with outreach off.
  const followUps = (await sql<BuyerCols & { id: string; conv: string; due_at: Date; state: string; held: string | null; holder: string | null }>`
    select r.id, r.conversation_id as conv, r.due_at, cl.id::text as client_id, cl.display_name as buyer, cl.country,
           r.state, c.assigned_to as held,
           (select pp.name from people pp where pp.business_id = r.business_id and pp.id::text = c.assigned_to) as holder
      from follow_up_runs r join clients cl on cl.id = r.client_id
      join conversations c on c.id = r.conversation_id join businesses b on b.id = r.business_id
      left join drafts d on d.id = r.draft_id
     where r.business_id = ${bid}::uuid and not c.owner_testing and b.practice_of is null
       and r.state in ('scheduled', 'draft', 'window_closed') and (r.draft_id is null or d.status = 'pending')
       and r.due_at >= ${start} and r.due_at < ${end} limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of followUps) timed({ category: 'followups', kind: 'followup_due', at: r.due_at,
    conversationId: r.conv, orderId: null, buyer: buyerOf(r), identity: null,
    detail: { followUpRule: true, doneBy: r.state === 'scheduled' && r.held === null ? { assistant: true } : { assistant: false, name: r.holder } },
    source: { table: 'follow_up_runs', id: r.id, column: 'due_at' } });

  // ── Follow-ups: the next step of a live sequence. The outreach area only.
  if (q.outreach) {
    const due = (await sql<BuyerCols & {
      id: string; conv: string | null; next_due_at: Date; identity: string; sequence: string; contact: string | null;
    }>`
      select e.id::text as id, e.conversation_id::text as conv, e.next_due_at, e.identity, s.name as sequence,
             cl.id::text as client_id, cl.display_name as buyer, cl.country,
             (select ct.display_name from contacts ct
               where ct.business_id = e.business_id and ct.channel = 'email'
                 and ct.identity = e.identity and ct.archived_at is null
               limit 1) as contact
        from sequence_enrollments e
        join sequences s on s.id = e.sequence_id and s.business_id = e.business_id and s.archived_at is null
        left join conversations c on c.id = e.conversation_id and c.business_id = e.business_id
        left join clients cl on cl.id = c.client_id
       where e.business_id = ${bid} and e.stopped_at is null and e.completed_at is null
         and e.next_due_at >= ${start} and e.next_due_at < ${end}
       limit ${PER_SOURCE}`.execute(tx)).rows;
    for (const r of due) {
      timed({ category: 'followups', kind: 'followup_due', at: r.next_due_at,
        conversationId: r.client_id ? r.conv : null, orderId: null,
        buyer: buyerOf(r), identity: r.contact ?? r.identity, detail: { sequenceName: r.sequence, doneBy: { assistant: true } },
        source: { table: 'sequence_enrollments', id: r.id, column: 'next_due_at' } });
    }
  }

  // ── Closures: the whole business, all day. Listed once, on the first day of
  // it that falls in the window, with its full span in the line.
  const closures = (await sql<{ id: string; label: string; starts_on: unknown; ends_on: unknown }>`
    select f.id::text as id, f.label, f.starts_on, f.ends_on
      from factory_closures f
     where f.business_id = ${bid} and f.archived_at is null
       and f.starts_on <= ${addDays(q.to, -1)}::date and f.ends_on >= ${q.from}::date
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of closures) {
    const from = ymdOf(r.starts_on);
    const to = ymdOf(r.ends_on);
    const day = from < q.from ? q.from : from;
    out.push({ category: 'closures', kind: 'closure', day, at: dayStart(day, zone), allDay: true,
      conversationId: null, orderId: null, buyer: null, identity: null,
      detail: { closureLabel: r.label, closureFrom: from, closureTo: to },
      source: { table: 'factory_closures', id: r.id, column: 'starts_on' } });
  }

  // ── Promised (0083): what a reply that reached them promised, on the day it named.
  const promised = (await sql<BuyerCols & {
    id: string; conv: string; kind: string; due_on: unknown; said: string; said_by: string; kept_at: Date | null;
  }>`
    select p.id::text as id, p.conversation_id::text as conv, p.kind, p.due_on, p.said, p.said_by, p.kept_at,
           cl.id::text as client_id, cl.display_name as buyer, cl.country
      from promised_dates p
      join conversations c on c.id = p.conversation_id and c.business_id = p.business_id
      left join clients cl on cl.id = c.client_id
     where p.business_id = ${bid} and p.due_on >= ${q.from}::date and p.due_on < ${q.to}::date
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of promised) {
    const day = ymdOf(r.due_on);
    out.push({ category: 'promised', kind: `promise_${r.kind}` as CalendarKind, day, at: dayStart(day, zone), allDay: true,
      conversationId: r.conv, orderId: null, buyer: buyerOf(r), identity: null,
      // B13 — the day a price ends is no promise to keep: once it has passed, the price has simply ended — done, never late.
      detail: r.kind === 'price_end'
        ? { said: r.said, byAssistant: r.said_by === 'assistant', kept: day < dayKey(now, zone), overdue: false }
        : { said: r.said, byAssistant: r.said_by === 'assistant', kept: r.kept_at !== null, overdue: r.kept_at === null && day < dayKey(now, zone) },
      source: { table: 'promised_dates', id: r.id, column: 'due_on' } });
  }

  // ── Your own dates (0082): what the owner put on the calendar. Archived ones are gone from it.
  const own = (await sql<{ id: string; title: string; starts_at: Date; ends_at: Date | null; all_day: boolean }>`
    select e.id::text as id, e.title, e.starts_at, e.ends_at, e.all_day
      from calendar_entries e
     where e.business_id = ${bid} and e.removed_at is null
       and e.starts_at >= ${start} and e.starts_at < ${end}
     order by e.starts_at
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of own) {
    out.push({ category: 'yours', kind: 'own', day: dayKey(r.starts_at, zone), at: r.starts_at, allDay: r.all_day,
      conversationId: null, orderId: null, buyer: null, identity: null,
      detail: { title: r.title, ...(r.ends_at ? { endsAt: r.ends_at } : {}), entryId: r.id },
      source: { table: 'calendar_entries', id: r.id, column: 'starts_at' } });
  }

  // ── Conversations: when one was closed.
  const closed = (await sql<BuyerCols & { id: string; closed_at: Date }>`
    select c.id::text as id, c.closed_at, cl.id::text as client_id, cl.display_name as buyer, cl.country
      from conversations c
      left join clients cl on cl.id = c.client_id
     where c.business_id = ${bid} and c.closed_at >= ${start} and c.closed_at < ${end}
     limit ${PER_SOURCE}`.execute(tx)).rows;
  for (const r of closed) {
    timed({ category: 'conversations', kind: 'conversation_closed', at: r.closed_at, conversationId: r.id, orderId: null,
      buyer: buyerOf(r), identity: null, detail: {},
      source: { table: 'conversations', id: r.id, column: 'closed_at' } });
  }

  // ── The filters. Buyers and categories are offered from what is here.
  const buyers = new Map<string, CalendarBuyer>();
  for (const e of out) if (e.buyer && !buyers.has(e.buyer.id)) buyers.set(e.buyer.id, e.buyer);
  let buyer: CalendarBuyer | null = q.buyer ? buyers.get(q.buyer) ?? null : null;
  if (q.buyer && !buyer) {
    // A buyer with nothing in THIS window is still a buyer: the filter holds
    // while she pages. Read through RLS, so another tenant's id finds nothing
    // and the filter simply falls away.
    const r = (await sql<{ id: string; buyer: string | null; country: string | null }>`
      select cl.id::text as id, cl.display_name as buyer, cl.country
        from clients cl where cl.business_id = ${bid} and cl.id = ${q.buyer}::uuid`.execute(tx)).rows[0];
    if (r) buyer = { id: r.id, name: r.buyer, country: r.country };
  }
  // THE WARMTH RUN, phase 6 — every customer's face, asked once for the whole
  // window: the page draws each date with it and never fetches a photo itself.
  const photos = await faceVersions(tx, [...buyers.keys(), ...(buyer ? [buyer.id] : [])]);
  const withFace = (b: CalendarBuyer): CalendarBuyer => ({ ...b, photo: photos.get(b.id) ?? null });
  for (const [k, b] of buyers) buyers.set(k, withFace(b));
  if (buyer) buyer = withFace(buyer);
  const faced = out.map((e): CalendarEntry => (e.buyer ? { ...e, buyer: buyers.get(e.buyer.id) ?? withFace(e.buyer) } : e));
  const chosen = buyer;
  const forBuyer = chosen ? faced.filter((e) => e.buyer?.id === chosen.id) : faced;
  const present = new Set(forBuyer.map((e) => e.category));
  const order = (e: CalendarEntry): number => CALENDAR_CATEGORIES.indexOf(e.category);
  const entries = forBuyer
    .filter((e) => q.category === null || e.category === q.category)
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)
      || Number(b.allDay) - Number(a.allDay)
      || a.at.getTime() - b.at.getTime()
      || order(a) - order(b));

  return {
    from: q.from, to: q.to, today: dayKey(now, zone), category: q.category, buyer,
    buyers: [...buyers.values()].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '')),
    categories: CALENDAR_CATEGORIES.filter((c) => present.has(c)),
    entries,
  };
}

export async function loadCalendar(db: Db, businessIdRaw: string, q: CalendarQuery, now: Date): Promise<CalendarView> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) {
    return { from: q.from, to: q.to, today: dayKey(now, 'UTC'), category: q.category, buyer: null, buyers: [], categories: [], entries: [] };
  }
  return withTenantTx(db, bid.value, (tx) => read(tx, bid.value, q, now));
}
