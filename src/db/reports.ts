import { satisfactionBetween, type Satisfaction } from './surveyAsks.js';
import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { zoneOf } from './zone.js';
import { notOwnerTesting } from './handled.js';
import { PRICE_GIVEN } from './quotesGiven.js';
import { monthFrame, loadWindowFigures, type WindowFigures } from './monthReport.js';
import { estimateOf, isMonth, type MonthReport } from '../core/report/month.js';
import { isHoldReason, type HoldReason } from '../core/conversation/hold.js';
import { gapsBetween, type Gap } from '../api/web/knowledge-insights.js';

/**
 * Jury fixes K1–K4 (2026-12-07) — ONE REPORTS PAGE. It replaces the five views that counted the same things five ways
 * (Sales results, "This month", "How it is going", the Monthly report, the assistant's "See this month's work"): one
 * period, chosen at the top, and every section counted over it by the monthly e-mail's own rules
 * (`loadWindowFigures`, src/db/monthReport.ts), with the span before it counted the same way beside each figure.
 *
 * Every figure is a COUNT, a SUM or a median of real rows. Nothing is estimated except the owner's own time-saved
 * formula (`estimateOf`), and nothing is a percentage: a share is said as "8 of 12" (ADR-0008, no rates, no scores).
 * The owner's own test conversations count for nothing; a practice copy is another business row.
 */

/** The period a report covers: so far today, this week, this month, or one whole month ("YYYY-MM") before it. */
export type ReportPeriod = 'today' | 'week' | 'month' | `${number}-${number}`;

/**
 * The period in the address: `period`, else the old Sales `range`, else this month. (`month` is the ad spend card's own
 * month, in the ad account's zone; the Monthly report's old address answers with `period` set to its month.)
 */
export function parsePeriod(q: { readonly period?: unknown; readonly range?: unknown }): ReportPeriod | 'bad' {
  const raw = q.period ?? q.range;
  if (raw === undefined || raw === '') return 'month';
  if (raw === 'today' || raw === 'week' || raw === 'month') return raw;
  return isMonth(raw) ? raw as ReportPeriod : 'bad';
}

export type ReportFrame = {
  readonly period: ReportPeriod;
  readonly zone: string;
  /** The span, half open, and the one before it of the same length ("by this time" while the period runs). */
  readonly from: Date; readonly to: Date;
  readonly before: { readonly from: Date; readonly to: Date };
  /** A past month is whole; today, this week and this month are so far. */
  readonly running: boolean;
  /** The chart's steps: hours for today, days otherwise; each step's start, for the span and the one before. */
  readonly unit: 'hour' | 'day';
  readonly steps: readonly Date[];
  readonly beforeSteps: readonly Date[];
  /** The months the picker offers, newest first, and the current one. */
  readonly months: readonly string[];
  readonly current: string;
  readonly startedAt: Date;
};

/** A first reply, by who wrote it: the assistant, a person of the team (by name), or the channel's own app. */
export type ReplyWho = { readonly kind: 'assistant' } | { readonly kind: 'person'; readonly name: string } | { readonly kind: 'app' } | { readonly kind: 'team' };
export type Timed = { readonly n: number; readonly medianSeconds: number | null };

export type Figures = WindowFigures & {
  /** Customers who wrote in the span. */
  readonly wrote: number;
  /** Of them, those answered by the assistant alone: replies sent alone, nothing approved, typed or handed over. */
  readonly alone: number;
  /** Customers in conversation (either way), the new ones among them, and prices given (`PRICE_GIVEN`). */
  readonly talked: number; readonly newCustomers: number; readonly pricesGiven: number;
  /** Replies the guards held for a person, by the reason they were held (`HOLD_REASONS`). */
  readonly held: readonly { readonly reason: HoldReason; readonly n: number }[];
  /** Conversations marked done in the span, and the median time from the start of their stretch to done. */
  readonly resolution: Timed;
};

export type Report = {
  readonly frame: ReportFrame;
  readonly now: Figures;
  readonly before: Figures;
  /** Customers who wrote, per step; and the conversations waiting for a reply at each step's end. */
  readonly trend: { readonly now: readonly number[]; readonly then: readonly number[] };
  readonly backlog: { readonly now: readonly number[]; readonly then: readonly number[] };
  readonly assistant: {
    /** The assistant's replies that went out in the span, by channel and by the customer's language (null: unknown). */
    readonly channels: readonly { readonly channel: string; readonly n: number }[];
    readonly languages: readonly { readonly language: string | null; readonly n: number }[];
    /** Questions answered without anything taught, most asked first (Knowledge's "needs an answer"). */
    readonly gaps: readonly Gap[];
  };
  readonly desk: {
    readonly byWho: readonly (Timed & { readonly who: ReplyWho })[];
    readonly byChannel: readonly (Timed & { readonly channel: string })[];
    /** Customers who first wrote in each hour of the day (0–23, the workspace's clock), and the median wait then. */
    readonly byHour: readonly Timed[];
    readonly resolutionByChannel: readonly (Timed & { readonly channel: string })[];
    /** "How did we do?" asked in the span (after an order or a closed conversation), answered, the average (K4). */
    readonly satisfaction: { readonly now: Satisfaction; readonly then: Satisfaction };
  };
  /** The owner's time-saved formula over the span (only once they typed their minutes per reply). */
  readonly estimate: MonthReport['estimate'];
};

/** Where the period and the span before it start and end, in the workspace's zone; and the chart's steps. */
export async function reportFrame(tx: Tx, businessId: BusinessId, period: ReportPeriod, now: Date = new Date()): Promise<ReportFrame> {
  const zone = await zoneOf(tx, businessId);
  const m = await monthFrame(tx, businessId, now);
  // A month after the current one, or before the workspace began, is clamped by the route; here it is taken as given.
  const unit = period === 'today' ? 'hour' : 'day';
  const r = (await sql<{ from_l: string; to_l: string; bfrom_l: string; bto_l: string }>`
    with l as (select (${now}::timestamptz at time zone ${zone}) as n),
    p as (
      select case ${period}
               when 'today' then date_trunc('day', l.n)
               when 'week' then date_trunc('week', l.n)
               when 'month' then date_trunc('month', l.n)
               else (${period} || '-01')::timestamp end as f,
             case when ${period} in ('today', 'week', 'month') then l.n
                  else (${period} || '-01')::timestamp + interval '1 month' end as t,
             case ${period} when 'today' then interval '1 day' when 'week' then interval '7 days' else interval '1 month' end as back
        from l
    )
    select to_char(f, 'YYYY-MM-DD"T"HH24:MI:SS.US') as from_l, to_char(t, 'YYYY-MM-DD"T"HH24:MI:SS.US') as to_l,
           to_char(f - back, 'YYYY-MM-DD"T"HH24:MI:SS.US') as bfrom_l,
           to_char(least(f - back + (t - f), f), 'YYYY-MM-DD"T"HH24:MI:SS.US') as bto_l
      from p`.execute(tx)).rows[0]!;
  const toInstant = async (locals: readonly string[]): Promise<Date[]> => locals.length === 0 ? [] :
    (await sql<{ i: Date }>`select (x::timestamp at time zone ${zone}) as i from unnest(${locals}::text[]) with ordinality u(x, o) order by o`
      .execute(tx)).rows.map((row) => row.i);
  const stepsOf = async (fromLocal: string, toLocal: string): Promise<string[]> =>
    (await sql<{ s: string }>`select to_char(g, 'YYYY-MM-DD"T"HH24:MI:SS.US') as s
       from generate_series(${fromLocal}::timestamp, ${toLocal}::timestamp - interval '1 microsecond', ${`1 ${unit}`}::interval) g`.execute(tx)).rows.map((x) => x.s);
  const nowSteps = await stepsOf(r.from_l, r.to_l);
  // The span before has as many steps as this one (a past month against the month before: up to the shorter of the two).
  const beforeSteps = (await stepsOf(r.bfrom_l, r.from_l)).slice(0, Math.max(1, nowSteps.length));
  const [from, to, bfrom, bto] = await toInstant([r.from_l, r.to_l, r.bfrom_l, r.bto_l]);
  return {
    period, zone, from: from!, to: to!, before: { from: bfrom!, to: bto! },
    running: period === 'today' || period === 'week' || period === 'month',
    unit, steps: await toInstant(nowSteps.length ? nowSteps : [r.from_l]), beforeSteps: await toInstant(beforeSteps),
    months: m.months, current: m.current, startedAt: m.startedAt,
  };
}

/** The span's first day and the day after its last, in the zone ("YYYY-MM-DD"), for what is dated by the day. */
async function daysOf(tx: Tx, zone: string, from: Date, to: Date): Promise<{ fromDay: string; toDay: string }> {
  return (await sql<{ fromDay: string; toDay: string }>`
    select to_char((${from}::timestamptz at time zone ${zone})::date, 'YYYY-MM-DD') as "fromDay",
           to_char(((${to}::timestamptz at time zone ${zone}) - interval '1 microsecond')::date + 1, 'YYYY-MM-DD') as "toDay"`.execute(tx)).rows[0]!;
}

export const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return Math.round(s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2);
};

/** Everything counted over one span: the month report's figures, and what Reports adds to them. */
async function figuresOf(tx: Tx, B: BusinessId, zone: string, from: Date, to: Date): Promise<Figures> {
  const base = await loadWindowFigures(tx, B, { from, to, ...await daysOf(tx, zone, from, to) });
  const c = (await sql<{ wrote: number; alone: number; talked: number; new_customers: number; prices: number }>`
    with wrote as (
      select distinct c.client_id from messages m join conversations c on c.id = m.conversation_id
       where c.business_id = ${B} and m.direction = 'inbound' and m.sent_at >= ${from} and m.sent_at < ${to} and not c.owner_testing
    ), talked as (
      select distinct c.client_id from messages m join conversations c on c.id = m.conversation_id
       where c.business_id = ${B} and m.sent_at >= ${from} and m.sent_at < ${to} and not c.owner_testing
    )
    select (select count(*)::int from wrote) as wrote,
           (select count(*)::int from wrote w where
              exists (select 1 from conversation_events e join conversations c on c.id = e.conversation_id
                       where c.client_id = w.client_id and e.type = 'auto_sent' and e.created_at >= ${from} and e.created_at < ${to})
              and not exists (select 1 from outbound_messages o join conversations c on c.id = o.conversation_id
                               where c.client_id = w.client_id and o.origin = 'owner' and o.sent_at >= ${from} and o.sent_at < ${to})
              and not exists (select 1 from drafts d join conversations c on c.id = d.conversation_id
                               where c.client_id = w.client_id and d.status in ('approved', 'edited')
                                 and d.decided_at >= ${from} and d.decided_at < ${to})
              and not exists (select 1 from conversation_events e join conversations c on c.id = e.conversation_id
                               where c.client_id = w.client_id and e.type in ('handoff', 'takeover')
                                 and e.created_at >= ${from} and e.created_at < ${to})
              and not exists (select 1 from messages m join conversations c on c.id = m.conversation_id
                               where c.client_id = w.client_id and m.direction = 'outbound' and m.external_id like 'echo:%'
                                 and m.sent_at >= ${from} and m.sent_at < ${to})) as alone,
           (select count(*)::int from talked) as talked,
           (select count(*)::int from talked t join clients cl on cl.id = t.client_id where cl.created_at >= ${from} and cl.created_at < ${to}) as new_customers,
           (select count(*)::int from quotes q where q.business_id = ${B} and q.created_at >= ${from} and q.created_at < ${to}
               and ${PRICE_GIVEN} and ${notOwnerTesting('q.conversation_id')}) as prices`.execute(tx)).rows[0]!;
  const held = (await sql<{ reason: string; n: number }>`
    select e.payload->>'heldBecause' as reason, count(*)::int as n from conversation_events e
     where e.business_id = ${B} and e.type = 'draft_pending' and e.payload ? 'heldBecause'
       and e.created_at >= ${from} and e.created_at < ${to} and ${notOwnerTesting('e.conversation_id')}
     group by 1 order by 2 desc, 1`.execute(tx)).rows
    .flatMap((r) => isHoldReason(r.reason) ? [{ reason: r.reason, n: r.n }] : []);
  const done = (await sql<{ secs: number }>`${resolutionRows(B, from, to)}`.execute(tx)).rows;
  return {
    ...base, wrote: c.wrote, alone: c.alone, talked: c.talked, newCustomers: c.new_customers, pricesGiven: c.prices, held,
    resolution: { n: done.length, medianSeconds: median(done.map((d) => d.secs)) },
  };
}

/**
 * Conversations marked done in the span, each with the seconds from the start of its stretch to done. A stretch starts
 * at the customer's message that came after a day with no message either way (the conversation's own start counts):
 * "done" is not kept as a history, so this is when that round of talking began.
 */
const resolutionRows = (B: BusinessId, from: Date, to: Date) => sql<{ secs: number; channel: string }>`
  select extract(epoch from c.done_at - s.start_at)::float8 as secs, c.channel
    from conversations c
    cross join lateral (
      select max(m.sent_at) as start_at from messages m
       where m.conversation_id = c.id and m.direction = 'inbound' and m.sent_at <= c.done_at
         and not exists (select 1 from messages p where p.conversation_id = c.id
                          and p.sent_at < m.sent_at and p.sent_at >= m.sent_at - interval '1 day')) s
   where c.business_id = ${B} and not c.owner_testing and c.done_at >= ${from} and c.done_at < ${to} and s.start_at is not null`;

/** Per step: customers who wrote in it, and conversations waiting for a reply at its end. */
async function seriesOf(tx: Tx, B: BusinessId, steps: readonly Date[], end: Date, unit: 'hour' | 'day'): Promise<{ wrote: number[]; waiting: number[] }> {
  if (steps.length === 0) return { wrote: [], waiting: [] };
  const starts = steps.map((d) => d.toISOString());
  const rows = (await sql<{ wrote: number; waiting: number }>`
    select (select count(distinct c.client_id)::int from messages m join conversations c on c.id = m.conversation_id
             where c.business_id = ${B} and not c.owner_testing and m.direction = 'inbound' and m.sent_at >= u.s and m.sent_at < u.e) as wrote,
           (select count(*)::int from conversations c
             cross join lateral (select m.direction, m.sent_at from messages m where m.conversation_id = c.id and m.sent_at < u.e
                                  order by m.sent_at desc limit 1) last
             where c.business_id = ${B} and not c.owner_testing and last.direction = 'inbound'
               and not (c.done_at is not null and c.done_at < u.e and c.done_at >= last.sent_at)) as waiting
      from (select x.s, least(x.s + ${`1 ${unit}`}::interval, ${end}::timestamptz) as e, x.o
              from unnest(${starts}::timestamptz[]) with ordinality x(s, o)) u
     order by u.o`.execute(tx)).rows;
  return { wrote: rows.map((r) => r.wrote), waiting: rows.map((r) => r.waiting) };
}

/** Each customer who wrote in the span: their first message, the first reply after it, and who wrote that reply. */
export async function firstReplies(tx: Tx, B: BusinessId, zone: string, from: Date, to: Date) {
  return (await sql<{ channel: string; hour: number; secs: number | null; who: string | null }>`
    with wrote as (
      select c.client_id, min(m.sent_at) as first_at, (array_agg(c.channel order by m.sent_at))[1] as channel
        from messages m join conversations c on c.id = m.conversation_id
       where c.business_id = ${B} and m.direction = 'inbound' and m.sent_at >= ${from} and m.sent_at < ${to} and not c.owner_testing
       group by c.client_id
    ), replies as (
      select c.client_id, o.sent_at as at, o.origin, o.conversation_id, o.created_at, o.body
        from outbound_messages o join conversations c on c.id = o.conversation_id
       where o.business_id = ${B} and o.status in ('sent', 'delivered', 'read') and o.origin <> 'outreach'
         and o.sent_at is not null and not c.owner_testing
      union all
      select c.client_id, m.sent_at, 'app', m.conversation_id, m.sent_at, null
        from messages m join conversations c on c.id = m.conversation_id
       where c.business_id = ${B} and m.direction = 'outbound' and m.external_id like 'echo:%' and not c.owner_testing
    )
    select w.channel, extract(hour from w.first_at at time zone ${zone})::int as hour,
           extract(epoch from r.at - w.first_at)::float8 as secs,
           case when r.at is null then null
                when r.origin = 'app' then 'app'
                when r.origin = 'owner' then coalesce((select e.payload->>'actor' from conversation_events e
                     where e.conversation_id = r.conversation_id and e.type = 'owner_reply' and e.created_at = r.created_at limit 1), 'team')
                else coalesce((select e.payload->>'actor' from drafts d join conversation_events e
                       on e.conversation_id = d.conversation_id and e.type = 'draft_resolved' and e.payload->>'draftId' = d.id::text
                     where d.conversation_id = r.conversation_id and d.status in ('approved', 'edited')
                       and coalesce(d.sent_text, d.draft_text) = r.body and d.decided_at <= r.created_at
                     order by d.decided_at desc limit 1), 'assistant') end as who
      from wrote w
      left join lateral (select r.* from replies r where r.client_id = w.client_id and r.at > w.first_at order by r.at limit 1) r on true`
    .execute(tx)).rows;
}

function timedBy<K>(rows: readonly { secs: number | null }[], key: (r: never) => K): Map<K, Timed> {
  const groups = new Map<K, number[]>();
  const counts = new Map<K, number>();
  for (const r of rows) {
    const k = key(r as never);
    counts.set(k, (counts.get(k) ?? 0) + 1);
    if (r.secs !== null) groups.set(k, [...(groups.get(k) ?? []), r.secs]);
  }
  return new Map([...counts].map(([k, n]) => [k, { n, medianSeconds: median(groups.get(k) ?? []) }]));
}

export async function loadReport(tx: Tx, businessId: BusinessId, period: ReportPeriod, now: Date = new Date()): Promise<Report> {
  const B = businessId;
  const frame = await reportFrame(tx, B, period, now);
  const { zone, from, to, before } = frame;
  const [nowFigures, beforeFigures] = [await figuresOf(tx, B, zone, from, to), await figuresOf(tx, B, zone, before.from, before.to)];
  const series = await seriesOf(tx, B, frame.steps, to, frame.unit);
  const beforeSeries = await seriesOf(tx, B, frame.beforeSteps, before.to, frame.unit);

  const channels = (await sql<{ channel: string; n: number }>`
    select o.channel, count(*)::int as n from outbound_messages o
     where o.business_id = ${B} and o.origin = 'employee' and o.status in ('sent', 'delivered', 'read')
       and o.sent_at >= ${from} and o.sent_at < ${to} and ${notOwnerTesting('o.conversation_id')}
     group by 1 order by 2 desc, 1`.execute(tx)).rows;
  const languages = (await sql<{ language: string | null; n: number }>`
    select nullif(left(coalesce(cl.preferred_language, ''), 2), '') as language, count(*)::int as n
      from outbound_messages o join conversations c on c.id = o.conversation_id join clients cl on cl.id = c.client_id
     where o.business_id = ${B} and o.origin = 'employee' and o.status in ('sent', 'delivered', 'read')
       and o.sent_at >= ${from} and o.sent_at < ${to} and not c.owner_testing
     group by 1 order by 2 desc, 1 nulls last`.execute(tx)).rows;
  const gaps = await gapsBetween(tx, B, from, to, 5);

  const firsts = await firstReplies(tx, B, zone, from, to);
  const people = new Map((await sql<{ id: string; name: string; is_owner: boolean }>`
    select id::text, name, is_owner from people where business_id = ${B}::uuid`.execute(tx)).rows.map((p) => [p.id, p]));
  const ownerName = [...people.values()].find((p) => p.is_owner)?.name;
  const whoKey = (raw: string | null): string => {
    if (raw === null) return 'none';
    if (raw === 'assistant' || raw === 'app' || raw === 'team') return raw;
    const name = raw === 'owner' ? ownerName : people.get(raw)?.name;
    return name ? `person:${name}` : 'team';
  };
  const answered = firsts.filter((f) => f.who !== null);
  const byWhoMap = timedBy(answered, (r: { who: string | null }) => whoKey(r.who));
  const byWho = [...byWhoMap].map(([k, v]) => ({
    ...v, who: (k.startsWith('person:') ? { kind: 'person', name: k.slice(7) } : { kind: k }) as ReplyWho,
  })).sort((a, b) => b.n - a.n);
  const byChannel = [...timedBy(firsts, (r: { channel: string }) => r.channel)].map(([channel, v]) => ({ ...v, channel })).sort((a, b) => b.n - a.n);
  const hours = timedBy(firsts, (r: { hour: number }) => r.hour);
  const byHour = Array.from({ length: 24 }, (_, h) => hours.get(h) ?? { n: 0, medianSeconds: null });
  const done = (await sql<{ secs: number; channel: string }>`${resolutionRows(B, from, to)}`.execute(tx)).rows;
  const resolutionByChannel = [...timedBy(done, (r: { channel: string }) => r.channel)].map(([channel, v]) => ({ ...v, channel })).sort((a, b) => b.n - a.n);

  const minutes = (await sql<{ minutes: number | null }>`select report_minutes_per_reply as minutes from businesses where id = ${B}::uuid`
    .execute(tx)).rows[0]?.minutes ?? null;
  return {
    frame, now: nowFigures, before: beforeFigures,
    trend: { now: series.wrote, then: beforeSeries.wrote },
    backlog: { now: series.waiting, then: beforeSeries.waiting },
    assistant: { channels, languages, gaps },
    desk: { byWho, byChannel, byHour, resolutionByChannel,
      satisfaction: { now: await satisfactionBetween(tx, B, from, to), then: await satisfactionBetween(tx, B, before.from, before.to) } },
    estimate: estimateOf(minutes, nowFigures.replies),
  };
}
