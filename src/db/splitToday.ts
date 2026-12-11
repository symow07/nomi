import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { addMoney, isPositive, moneyFromRow, numeralOf, type Money } from '../core/types/money.js';
import { SPEND_STATUSES } from './customerValue.js';
import { PRICE_GIVEN } from './quotesGiven.js';
import { dayStart, notOwnerTesting } from './handled.js';
import { faceVersions } from './faces.js';
import { productPhotoPath } from './productPhotos.js';

/**
 * TODAY'S FIGURES. A read model: it writes nothing and every
 * number is read from rows the product already keeps, by the definitions the other pages read — a price given is
 * `PRICE_GIVEN`, an order that stands is `SPEND_STATUSES`, the owner's own test conversations count for nothing
 * (`notOwnerTesting`). "This month" is the workspace's own month, in its own zone.
 *
 * Money is summed in one currency: the workspace's for sales, the books' for the books. A row in another currency is
 * counted and left out of the sum, and the page says so; nothing is converted.
 */

export type SplitSales = {
  /** The business's kind: whether a sample is a stage here at all is the page's to ask. */
  readonly kind: string | null;
  readonly asked: number;
  /** Counts include every currency; values include only the workspace currency, or null when none match. */
  readonly price: { readonly count: number; readonly value: Money | null; readonly otherCurrency: number };
  readonly sample: { readonly count: number; readonly open: number };
  readonly order: { readonly count: number; readonly value: Money | null; readonly otherCurrency: number };
  /**
   * Rule 166 — orders that stand from the first of last month to the same moment of last month, in the workspace
   * currency: what this month's figure is compared with. Null when last month had none to compare.
   */
  readonly orderBefore?: Money | null;
  /** Rule 166 — orders that stand, day by day from the first of the month to today, in the workspace currency. */
  readonly daily?: readonly number[];
  /** Rule 166 — the three latest orders that stand this month, newest first. */
  readonly latest?: readonly { readonly conversationId: string | null; readonly name: string | null; readonly channel: string | null; readonly at: Date; readonly value: Money | null }[];
  /** Rule 166 — orders that stand this month by the channel their conversation came in on, biggest first. */
  readonly bySource?: readonly { readonly channel: string; readonly count: number; readonly value: Money | null }[];
  /** Rule 166 — how many orders stand, day by day from the first of the month to today. */
  readonly dailyCount?: readonly number[];
  /** Rule 166 — the customers (not orders) with an order that stands this month: the share of those who asked. */
  readonly buyers?: number;
  /**
   * Rule 166 (0276) — the connected Shopify store's own sales this month, in the workspace currency, as the 30-minute
   * read keeps them: in all, by place (`web`, `pos`, `draft`, `other`, biggest first), day by day, and the same days of
   * last month. Absent: no store's sales are kept.
   */
  readonly store?: StoreSales;
};

export type StoreSales = {
  readonly count: number;
  readonly value: Money | null;
  readonly before: Money | null;
  readonly bySource: readonly { readonly source: string; readonly count: number; readonly value: Money | null }[];
  readonly daily: readonly number[];
  readonly dailyCount: readonly number[];
};

/** Rule 166 (0276) — the store's own sales this month (and the same days of last month), from `shopify_sales_days`. */
export async function loadStoreSales(tx: Tx, B: BusinessId, zone: string, now: Date): Promise<StoreSales | undefined> {
  // Summed in the database, in the workspace currency only: money never passes through a JavaScript number.
  const rows = (await sql<{ part: string; key: string; orders: number; total: string; currency: string }>`
    with m as (select date_trunc('month', (${now}::timestamptz at time zone ${zone}))::date as first,
                      (${now}::timestamptz at time zone ${zone})::date as today),
    d as (
      select d.day, d.source, d.orders, d.total, b.currency, d.day >= m.first as now_month
        from shopify_sales_days d join businesses b on b.id = d.business_id, m
       where d.business_id = ${B}::uuid and d.currency = b.currency and d.orders > 0
         and ((d.day >= m.first and d.day <= m.today)
           or (d.day >= (m.first - interval '1 month')::date and d.day <= (m.first - interval '1 month')::date + (m.today - m.first)))
    )
    select 'before' as part, '' as key, sum(orders)::int as orders, sum(total)::text as total, min(currency) as currency from d where not now_month having count(*) > 0
    union all select 'place', source, sum(orders)::int, sum(total)::text, min(currency) from d where now_month group by source
    union all select 'day', extract(day from day)::int::text, sum(orders)::int, sum(total)::text, min(currency) from d where now_month group by day`.execute(tx)).rows;
  const places = rows.filter((r) => r.part === 'place');
  const before = rows.find((r) => r.part === 'before');
  // Nothing sold this month but some the same days of last month: the store still counts, at nothing, so the
  // comparison shows the fall instead of leaving the store out.
  if (!places.length && !before) return undefined;
  const currency = (places[0] ?? before)!.currency;
  const today = Number((await sql<{ d: number }>`select extract(day from (${now}::timestamptz at time zone ${zone}))::int as d`.execute(tx)).rows[0]?.d ?? 1);
  const daily = new Array<number>(today).fill(0);
  const dailyCount = new Array<number>(today).fill(0);
  for (const r of rows.filter((x) => x.part === 'day')) {
    const n = Number(r.key);
    const m = moneyFromRow(r.total, currency);
    if (n >= 1 && n <= today) { daily[n - 1] = m ? numeralOf(m) : 0; dailyCount[n - 1] = r.orders; }
  }
  const positive = (m: Money | null): Money | null => (m && isPositive(m) ? m : null);
  const bySource = places.map((p) => ({ source: p.key, count: p.orders, value: positive(moneyFromRow(p.total, currency)) }))
    .sort((x, y) => (y.value ? numeralOf(y.value) : 0) - (x.value ? numeralOf(x.value) : 0) || y.count - x.count);
  const total = bySource.reduce<Money | null>((a, p) => (p.value ? (a ? addMoney(a, p.value) : p.value) : a), null);
  return {
    count: bySource.reduce((a, p) => a + p.count, 0),
    value: positive(total),
    before: before ? positive(moneyFromRow(before.total, currency)) : null,
    bySource,
    daily, dailyCount,
  };
}

/** Midnight on the first of this month, in the workspace's zone. */
const monthStart = (zone: string, now: Date) =>
  sql<Date>`(date_trunc('month', ${now}::timestamptz at time zone ${zone}) at time zone ${zone})`;

export async function loadSplitSales(tx: Tx, B: BusinessId, zone: string, now: Date): Promise<SplitSales> {
  const start = monthStart(zone, now);
  const r = (await sql<{
    kind: string | null; currency: string; asked: number; price_n: number; price_v: string; price_other: number;
    samples: number; samples_open: number; orders: number; order_v: string; order_other: number; prev_n: number; prev_v: string; buyers: number;
  }>`
    with b as (select kind, currency from businesses where id = ${B}::uuid),
    given as (
      select distinct on (q.conversation_id) q.total_usd as total, q.currency
        from quotes q
       where q.business_id = ${B}::uuid and q.created_at >= ${start} and ${PRICE_GIVEN} and ${notOwnerTesting('q.conversation_id')}
       order by q.conversation_id, q.created_at desc
    ),
    standing as (
      select o.total_value_usd as total, o.currency, o.conversation_id from orders o
       where o.business_id = ${B}::uuid and o.status = any(${[...SPEND_STATUSES]}::text[])
         and coalesce(o.confirmed_at, o.created_at) >= ${start} and ${notOwnerTesting('o.conversation_id')}
    ),
    before as (
      select o.total_value_usd as total, o.currency from orders o
       where o.business_id = ${B}::uuid and o.status = any(${[...SPEND_STATUSES]}::text[])
         and coalesce(o.confirmed_at, o.created_at) >= ${start} - interval '1 month'
         and coalesce(o.confirmed_at, o.created_at) < (${start} - interval '1 month') + (${now}::timestamptz - ${start})
         and ${notOwnerTesting('o.conversation_id')}
    )
    select b.kind, b.currency,
      (select count(distinct c.client_id)::int from messages m join conversations c on c.id = m.conversation_id
        where c.business_id = ${B}::uuid and m.direction = 'inbound' and m.sent_at >= ${start} and not c.owner_testing) as asked,
      (select count(*)::int from given) as price_n,
      (select count(*) filter (where currency is distinct from b.currency)::int from given) as price_other,
      (select coalesce(sum(total) filter (where currency = b.currency), 0)::text from given) as price_v,
      (select count(*)::int from sample_requests s where s.business_id = ${B}::uuid and s.requested_at >= ${start} and ${notOwnerTesting('s.conversation_id')}) as samples,
      (select count(*)::int from sample_requests s where s.business_id = ${B}::uuid and s.requested_at >= ${start} and s.handled_at is null and ${notOwnerTesting('s.conversation_id')}) as samples_open,
      (select count(*)::int from standing) as orders,
      (select count(*) filter (where currency is distinct from b.currency)::int from standing) as order_other,
      (select coalesce(sum(total) filter (where currency = b.currency), 0)::text from standing) as order_v,
      (select count(distinct c.client_id)::int from standing st join conversations c on c.id = st.conversation_id) as buyers,
      (select count(*)::int from before) as prev_n,
      (select coalesce(sum(total) filter (where currency = b.currency), 0)::text from before) as prev_v
    from b`.execute(tx)).rows[0];
  const daily = (await sql<{ d: number; v: string }>`
    select extract(day from (coalesce(o.confirmed_at, o.created_at) at time zone ${zone}))::int as d, sum(o.total_value_usd)::text as v
      from orders o join businesses b on b.id = o.business_id
     where o.business_id = ${B}::uuid and o.status = any(${[...SPEND_STATUSES]}::text[]) and o.currency = b.currency
       and coalesce(o.confirmed_at, o.created_at) >= ${start} and ${notOwnerTesting('o.conversation_id')}
     group by 1`.execute(tx)).rows;
  const counts = (await sql<{ d: number; n: number }>`
    select extract(day from (coalesce(o.confirmed_at, o.created_at) at time zone ${zone}))::int as d, count(*)::int as n
      from orders o
     where o.business_id = ${B}::uuid and o.status = any(${[...SPEND_STATUSES]}::text[])
       and coalesce(o.confirmed_at, o.created_at) >= ${start} and ${notOwnerTesting('o.conversation_id')}
     group by 1`.execute(tx)).rows;
  const sources = (await sql<{ channel: string; n: number; v: string; other: number; currency: string }>`
    select coalesce(c.channel, 'other') as channel, count(*)::int as n,
           coalesce(sum(o.total_value_usd) filter (where o.currency = b.currency), 0)::text as v,
           count(*) filter (where o.currency is distinct from b.currency)::int as other, b.currency
      from orders o join businesses b on b.id = o.business_id left join conversations c on c.id = o.conversation_id
     where o.business_id = ${B}::uuid and o.status = any(${[...SPEND_STATUSES]}::text[])
       and coalesce(o.confirmed_at, o.created_at) >= ${start} and ${notOwnerTesting('o.conversation_id')}
     group by 1, b.currency order by coalesce(sum(o.total_value_usd) filter (where o.currency = b.currency), 0) desc, count(*) desc`.execute(tx)).rows
    .map((x) => ({ channel: x.channel, count: x.n, value: x.n > x.other ? moneyFromRow(x.v, x.currency) : null }));
  const today = Number((await sql<{ d: number }>`select extract(day from (${now}::timestamptz at time zone ${zone}))::int as d`.execute(tx)).rows[0]?.d ?? 1);
  const days = new Array<number>(today).fill(0);
  for (const d of daily) if (d.d >= 1 && d.d <= today) days[d.d - 1] = Number(d.v);
  const dayCounts = new Array<number>(today).fill(0);
  for (const d of counts) if (d.d >= 1 && d.d <= today) dayCounts[d.d - 1] = d.n;
  const latest = (await sql<{ conversation_id: string | null; name: string | null; channel: string | null; at: Date; total: string; currency: string }>`
    select o.conversation_id::text as conversation_id, cl.display_name as name, c.channel, coalesce(o.confirmed_at, o.created_at) as at, o.total_value_usd::text as total, o.currency
      from orders o left join conversations c on c.id = o.conversation_id left join clients cl on cl.id = c.client_id
     where o.business_id = ${B}::uuid and o.status = any(${[...SPEND_STATUSES]}::text[])
       and coalesce(o.confirmed_at, o.created_at) >= ${start} and ${notOwnerTesting('o.conversation_id')}
     order by at desc limit 3`.execute(tx)).rows.map((o) => ({ conversationId: o.conversation_id, name: o.name, channel: o.channel, at: new Date(o.at), value: moneyFromRow(o.total, o.currency) }));
  const store = await loadStoreSales(tx, B, zone, now);
  if (!r) return { kind: null, asked: 0, price: { count: 0, value: null, otherCurrency: 0 }, sample: { count: 0, open: 0 }, order: { count: 0, value: null, otherCurrency: 0 } };
  return {
    kind: r.kind,
    asked: r.asked,
    buyers: r.buyers,
    price: { count: r.price_n, value: r.price_n > r.price_other ? moneyFromRow(r.price_v, r.currency) : null, otherCurrency: r.price_other },
    sample: { count: r.samples, open: r.samples_open },
    order: { count: r.orders, value: r.orders > r.order_other ? moneyFromRow(r.order_v, r.currency) : null, otherCurrency: r.order_other },
    orderBefore: r.prev_n > 0 && Number(r.prev_v) > 0 ? moneyFromRow(r.prev_v, r.currency) : null,
    daily: days,
    latest,
    bySource: sources,
    dailyCount: dayCounts,
    ...(store ? { store } : {}),
  };
}

export type DecisionExtras = { readonly clientId: string | null; readonly photo: string | null; readonly thumb: string | null };

/** For the decision card: the customer and their photo, and the photo of the product the conversation is about. */
export async function decisionExtras(tx: Tx, conversationId: string): Promise<DecisionExtras> {
  const r = (await sql<{ client_id: string | null; token: string | null }>`
    select c.client_id::text as client_id,
           (select i.token from product_images i where i.product_id = cs.identified_product_id and i.token is not null limit 1) as token
      from conversations c left join conversation_state cs on cs.conversation_id = c.id where c.id = ${conversationId}::uuid`.execute(tx)).rows[0];
  const photo = r?.client_id ? (await faceVersions(tx, [r.client_id])).get(r.client_id) ?? null : null;
  return { clientId: r?.client_id ?? null, photo, thumb: r?.token ? productPhotoPath(r.token) : null };
}

// ── The books ────────────────────────────────────────────────────────────────

export type OverdueCustomer = {
  readonly invoiceId: string;
  readonly party: string;
  readonly owed: string;
  readonly currency: string;
  readonly daysLate: number;
  /** Set only where the invoice was made from a Nomi order: a party is the books' record, not a customer. */
  readonly conversationId: string | null;
  readonly clientId: string | null;
  readonly photo: string | null;
};

export type SplitBooks = {
  readonly currency: string;
  readonly moneyIn: string;
  readonly moneyOut: string;
  readonly profit: string;
  readonly owed: {
    readonly count: number; readonly total: string; readonly overdue: number;
    /** Open invoices in another currency: counted, left out of the total. */
    readonly otherCurrency: number;
    readonly worst: OverdueCustomer | null;
  };
  /** Bank lines not yet matched for which the rule found a posted payment: what the bank page offers to approve. */
  readonly matched: number;
  readonly year: { readonly startsOn: string; readonly endsOn: string; readonly state: 'open' | 'closed' } | null;
  /** Rule 166 — money in, day by day from the first of the month to today (one figure a day, in the books' currency). */
  readonly daily?: readonly number[];
};

export async function loadSplitBooks(tx: Tx, businessId: string, today: string): Promise<SplitBooks> {
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  // A closing entry moves the year's result to equity: it is not money in or out.
  const counted = sql`e.state = 'posted' and j.kind <> 'closing'`;
  const m = (await sql<{ currency: string; money_in: string; money_out: string }>`
    select books_currency(${businessId}::uuid) as currency,
      coalesce((select sum(l.book_credit - l.book_debit) from journal_lines l join journal_entries e on e.id = l.entry_id
         join journals j on j.id = e.journal_id join accounts a on a.id = l.account_id
        where l.business_id = ${businessId}::uuid and ${counted} and a.kind = 'income' and e.entry_date between ${firstOfMonth}::date and ${today}::date), 0)::text as money_in,
      coalesce((select sum(l.book_debit - l.book_credit) from journal_lines l join journal_entries e on e.id = l.entry_id
         join journals j on j.id = e.journal_id join accounts a on a.id = l.account_id
        where l.business_id = ${businessId}::uuid and ${counted} and a.kind = 'expense' and e.entry_date between ${firstOfMonth}::date and ${today}::date), 0)::text as money_out`
    .execute(tx)).rows[0]!;
  const daily = (await sql<{ d: number; v: string }>`
    select extract(day from e.entry_date)::int as d, sum(l.book_credit - l.book_debit)::text as v
      from journal_lines l join journal_entries e on e.id = l.entry_id join journals j on j.id = e.journal_id join accounts a on a.id = l.account_id
     where l.business_id = ${businessId}::uuid and ${counted} and a.kind = 'income' and e.entry_date between ${firstOfMonth}::date and ${today}::date
     group by 1`.execute(tx)).rows;
  const days = new Array<number>(Number(today.slice(8, 10))).fill(0);
  for (const r of daily) if (r.d >= 1 && r.d <= days.length) days[r.d - 1] = Number(r.v);
  const profit = (await sql<{ p: string }>`select (${m.money_in}::numeric - ${m.money_out}::numeric)::text as p`.execute(tx)).rows[0]!.p;

  const owedRows = sql`
    select i.id, coalesce(i.party_name, p.name) as party, i.due_date, i.currency, i.source_order_id,
           invoice_total(i.id) - invoice_credited(i.id) - invoice_paid(i.id) as owed
      from invoices i join parties p on p.id = i.party_id
     where i.business_id = ${businessId}::uuid and i.state = 'issued'`;
  const o = (await sql<{ n: number; total: string; overdue: number; other: number }>`
    select count(*) filter (where v.currency = bc.c)::int as n,
           coalesce(sum(v.owed) filter (where v.currency = bc.c), 0)::text as total,
           count(*) filter (where v.due_date < ${today}::date)::int as overdue,
           count(*) filter (where v.currency <> bc.c)::int as other
      from (${owedRows}) v, (select books_currency(${businessId}::uuid) as c) bc where v.owed > 0`.execute(tx)).rows[0]!;
  const w = (await sql<{ id: string; party: string; owed: string; currency: string; days: number; conversation_id: string | null; client_id: string | null }>`
    select v.id::text as id, v.party, v.owed::text as owed, v.currency, (${today}::date - v.due_date)::int as days,
           r.conversation_id::text as conversation_id, r.client_id::text as client_id
      from (${owedRows}) v left join orders r on r.id = v.source_order_id
     where v.owed > 0 and v.due_date < ${today}::date
     order by v.due_date, v.owed desc limit 1`.execute(tx)).rows[0];
  const photo = w?.client_id ? (await faceVersions(tx, [w.client_id])).get(w.client_id) ?? null : null;

  // The rule `openLines` offers (bankStatements.ts), counted: the same account and currency, the same amount, within a week.
  const matched = (await sql<{ n: number }>`
    select count(*)::int as n
      from (select id, business_id, account_id, currency, booked_on, amount as figure from statement_lines where business_id = ${businessId}::uuid) s
     where not exists (select 1 from statement_matches m where m.statement_line_id = s.id and m.unmatched_at is null)
       and exists (select 1 from journal_lines jl join journal_entries e on e.id = jl.entry_id
        where jl.business_id = s.business_id and jl.account_id = s.account_id and e.state = 'posted' and jl.currency = s.currency
          and (case when s.figure > 0 then jl.debit = s.figure else jl.credit = -s.figure end)
          and abs(e.entry_date - s.booked_on) <= 7
          and not exists (select 1 from statement_matches m where m.journal_line_id = jl.id and m.unmatched_at is null))`.execute(tx)).rows[0]!.n;

  const y = (await sql<{ starts_on: string; ends_on: string; state: 'open' | 'closed' }>`
    select starts_on::text as starts_on, ends_on::text as ends_on, state from fiscal_years
     where business_id = ${businessId}::uuid and starts_on <= ${today}::date and ends_on >= ${today}::date`.execute(tx)).rows[0];

  return {
    currency: m.currency, moneyIn: m.money_in, moneyOut: m.money_out, profit,
    owed: {
      count: o.n, total: o.total, overdue: o.overdue, otherCurrency: o.other,
      worst: w ? { invoiceId: w.id, party: w.party, owed: w.owed, currency: w.currency, daysLate: w.days, conversationId: w.conversation_id, clientId: w.client_id, photo } : null,
    },
    matched,
    year: y ? { startsOn: y.starts_on, endsOn: y.ends_on, state: y.state } : null,
    daily: days,
  };
}

// ── The day ──────────────────────────────────────────────────────────────────

/**
 * THE DAY, HOUR BY HOUR (rule 147). Conversations in which a reply the assistant wrote first went out in each hour of
 * the workspace's day (`readHandled`'s own reading of "handled", the owner's test conversations left out), today and
 * yesterday; the hours of today in which a conversation was handed to a person; and how many customers wrote today.
 */
export type DayLine = {
  /** The workspace's hour now, 0 to 23. */
  readonly hour: number;
  /** Per hour, 24 figures each: conversations first answered in that hour. Today's stop at `hour`. */
  readonly today: readonly number[];
  readonly yesterday: readonly number[];
  /** Per hour of today: conversations handed to a person. */
  readonly handed: readonly number[];
  /** Customers who wrote today. */
  readonly wrote: number;
};

export async function loadDayLine(tx: Tx, B: BusinessId, zone: string, now: Date): Promise<DayLine> {
  const { start, hour } = await dayStart(tx, zone, now);
  const before = new Date(start.getTime() - 36 * 3_600_000);
  const rows = (await sql<{ day: number; h: number; n: number }>`
    with firsts as (
      select o.conversation_id, (date_trunc('day', o.sent_at at time zone ${zone}))::date as d, min(o.sent_at) as at
        from outbound_messages o
       where o.business_id = ${B} and o.origin = 'employee' and o.status in ('sent', 'delivered', 'read')
         and o.sent_at >= ${before} and ${notOwnerTesting('o.conversation_id')}
       group by 1, 2
    )
    select ((date_trunc('day', ${now}::timestamptz at time zone ${zone}))::date - f.d)::int as day,
           extract(hour from f.at at time zone ${zone})::int as h, count(*)::int as n
      from firsts f group by 1, 2`.execute(tx)).rows;
  const handedRows = (await sql<{ h: number; n: number }>`
    select extract(hour from e.created_at at time zone ${zone})::int as h, count(distinct e.conversation_id)::int as n
      from conversation_events e join conversations c on c.id = e.conversation_id
     where c.business_id = ${B} and e.type = 'handoff' and e.created_at >= ${start} and not c.owner_testing
     group by 1`.execute(tx)).rows;
  const wrote = (await sql<{ n: number }>`
    select count(distinct c.client_id)::int as n from messages m join conversations c on c.id = m.conversation_id
     where c.business_id = ${B} and m.direction = 'inbound' and m.sent_at >= ${start} and not c.owner_testing`.execute(tx)).rows[0]!.n;
  const today = new Array<number>(24).fill(0), yesterday = new Array<number>(24).fill(0), handed = new Array<number>(24).fill(0);
  for (const r of rows) { if (r.day === 0) today[r.h] = r.n; else if (r.day === 1) yesterday[r.h] = r.n; }
  for (const r of handedRows) handed[r.h] = r.n;
  return { hour, today, yesterday, handed, wrote };
}

/** Rule 166, round 5 — the month, day by day: conversations first answered each day, this month and last. */
export type MonthLine = {
  /** Today's day of the month, 1 to 31. */
  readonly day: number;
  /** Per day of this month, from the 1st to today. */
  readonly thisMonth: readonly number[];
  /** Per day of last month, its whole length. */
  readonly lastMonth: readonly number[];
};

export async function loadMonthLine(tx: Tx, B: BusinessId, zone: string, now: Date): Promise<MonthLine> {
  const m = (await sql<{ first: Date; day: number; last_len: number }>`
    select (date_trunc('month', ${now}::timestamptz at time zone ${zone}) - interval '1 month') at time zone ${zone} as first,
           extract(day from ${now}::timestamptz at time zone ${zone})::int as day,
           extract(day from date_trunc('month', ${now}::timestamptz at time zone ${zone}) - interval '1 day')::int as last_len`.execute(tx)).rows[0]!;
  const rows = (await sql<{ ago: number; d: number; n: number }>`
    with firsts as (
      select o.conversation_id, (date_trunc('day', o.sent_at at time zone ${zone}))::date as d
        from outbound_messages o
       where o.business_id = ${B} and o.origin = 'employee' and o.status in ('sent', 'delivered', 'read')
         and o.sent_at >= ${m.first} and ${notOwnerTesting('o.conversation_id')}
       group by 1, 2
    )
    select ((date_trunc('month', ${now}::timestamptz at time zone ${zone}))::date > f.d)::int as ago,
           extract(day from f.d)::int as d, count(*)::int as n
      from firsts f group by 1, 2`.execute(tx)).rows;
  const thisMonth = new Array<number>(m.day).fill(0), lastMonth = new Array<number>(m.last_len).fill(0);
  for (const r of rows) {
    if (r.ago === 0 && r.d <= m.day) thisMonth[r.d - 1] = r.n;
    else if (r.ago === 1 && r.d <= m.last_len) lastMonth[r.d - 1] = r.n;
  }
  return { day: m.day, thisMonth, lastMonth };
}

// ── What happened lately ─────────────────────────────────────────────────────

/** Rule 166 — one line of the activity on Today: the latest thing that happened in one conversation. */
export type ActivityItem = {
  readonly kind: 'order' | 'price' | 'handed' | 'answered' | 'new';
  readonly conversationId: string;
  readonly at: Date;
  readonly name: string | null;
  readonly channel: string | null;
  /** The order's or the price's total, in the currency it was given in. */
  readonly value: Money | null;
};

/**
 * Rule 166 — WHAT HAPPENED LATELY. The latest event of each conversation in the last seven days, newest first: an order
 * that stands, a price given, a hand-over to a person, a reply of the assistant's that went out, a customer writing for
 * the first time. Each by the definition the other pages read (`SPEND_STATUSES`, `PRICE_GIVEN`, "handled"); the
 * owner's own test conversations are left out. One line a conversation, so one busy customer does not fill the list.
 */
export async function loadActivity(tx: Tx, B: BusinessId, now: Date, limit = 6): Promise<readonly ActivityItem[]> {
  const since = new Date(now.getTime() - 7 * 86_400_000);
  const rows = (await sql<{ kind: ActivityItem['kind']; conversation_id: string; at: Date; name: string | null; channel: string | null; total: string | null; currency: string | null }>`
    with ev as (
      select 'order' as kind, o.conversation_id, coalesce(o.confirmed_at, o.created_at) as at, o.total_value_usd::text as total, o.currency, 5 as rank
        from orders o where o.business_id = ${B} and o.status = any(${[...SPEND_STATUSES]}::text[])
         and coalesce(o.confirmed_at, o.created_at) >= ${since} and o.conversation_id is not null
      union all
      select 'price', q.conversation_id, q.created_at, q.total_usd::text, q.currency, 4
        from quotes q where q.business_id = ${B} and q.created_at >= ${since} and ${PRICE_GIVEN}
      union all
      select 'handed', e.conversation_id, e.created_at, null, null, 3
        from conversation_events e join conversations c on c.id = e.conversation_id
       where c.business_id = ${B} and e.type = 'handoff' and e.created_at >= ${since}
      union all
      select 'answered', o.conversation_id, max(o.sent_at), null, null, 2
        from outbound_messages o where o.business_id = ${B} and o.origin = 'employee' and o.status in ('sent', 'delivered', 'read') and o.sent_at >= ${since}
       group by o.conversation_id
      union all
      select 'new', c.id, min(m.sent_at), null, null, 1
        from messages m join conversations c on c.id = m.conversation_id
       where c.business_id = ${B} and m.direction = 'inbound'
       group by c.id having min(m.sent_at) >= ${since}
    ),
    latest as (
      select distinct on (ev.conversation_id) ev.* from ev
       where ${notOwnerTesting('ev.conversation_id')}
       order by ev.conversation_id, ev.at desc, ev.rank desc
    )
    select l.kind, l.conversation_id::text as conversation_id, l.at, cl.display_name as name, c.channel, l.total, l.currency
      from latest l join conversations c on c.id = l.conversation_id left join clients cl on cl.id = c.client_id
     where l.at <= ${now}
     order by l.at desc limit ${limit}`.execute(tx)).rows;
  return rows.map((r) => ({
    kind: r.kind, conversationId: r.conversation_id, at: new Date(r.at), name: r.name, channel: r.channel,
    value: r.total !== null && r.currency ? moneyFromRow(r.total, r.currency) : null,
  }));
}
