import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import type { Money } from '../core/types/money.js';
import { SPEND_STATUSES } from './customerValue.js';
import { moneyRows } from './monthReport.js';
import { firstReplies, median, type Timed } from './reports.js';
import { SOLVED_AFTER_DAYS, UNANSWERED_AFTER_HOURS, SUPPORT_TOPICS, topicOf, type SupportTopic } from '../core/report/support.js';

/**
 * Rule 181 — THE SUPPORT PART OF REPORTS: the span's cases (conversations a customer wrote in), by how they ended, on
 * every channel or on one. Counted over real rows only, read at `now`: a case closes as solved once its quiet days
 * have passed, so this week's figures can still move while last month's cannot.
 */
export type SupportCounts = {
  /** Conversations a customer wrote in, in the span. */
  readonly cases: number;
  /** Solved with no person: only the assistant answered, and it was marked Done or the customer went quiet. */
  readonly solvedAlone: number;
  /** A person took part: a hand-over, a reply typed or approved here, or one sent from the channel's own app. */
  readonly handed: number;
  /** The customer's last message was never answered, and it is older than `UNANSWERED_AFTER_HOURS`. */
  readonly unanswered: number;
  /** Everything else: answered by the assistant, and the customer may still write back. */
  readonly open: number;
};

export type SupportReport = {
  /** The channel this part counts, or null for every channel; and the channels with a case in the span. */
  readonly channel: string | null;
  readonly channels: readonly string[];
  readonly now: SupportCounts;
  readonly before: SupportCounts;
  /** The first answer to each customer who wrote, by the assistant and by a person. */
  readonly firstAnswer: { readonly assistant: Timed; readonly team: Timed };
  /** What customers asked about (customers per topic), most asked first. */
  readonly topics: readonly { readonly topic: SupportTopic; readonly n: number }[];
  /** Orders that stand, confirmed in the span in these conversations, and their value (one per currency). */
  readonly orders: { readonly n: number; readonly totals: readonly Money[] };
};

const channelIs = (channel: string | null) => channel === null ? sql<boolean>`true` : sql<boolean>`c.channel = ${channel}`;

async function countsOf(tx: Tx, B: BusinessId, from: Date, to: Date, channel: string | null, now: Date): Promise<SupportCounts> {
  const solvedBefore = new Date(now.getTime() - SOLVED_AFTER_DAYS * 86_400_000);
  const unansweredBefore = new Date(now.getTime() - UNANSWERED_AFTER_HOURS * 3_600_000);
  const r = (await sql<SupportCounts>`
    with cases as (
      select c.id, c.done_at,
             (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound') as last_in,
             (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'outbound') as last_out,
             (exists (select 1 from conversation_events e where e.conversation_id = c.id and e.type in ('handoff', 'takeover')
                       and e.created_at >= ${from})
              or exists (select 1 from outbound_messages o where o.conversation_id = c.id and o.origin = 'owner' and o.sent_at >= ${from})
              or exists (select 1 from drafts d where d.conversation_id = c.id and d.status in ('approved', 'edited')
                          and d.decided_at >= ${from})
              or exists (select 1 from messages m where m.conversation_id = c.id and m.direction = 'outbound'
                          and m.external_id like 'echo:%' and m.sent_at >= ${from})) as handed
        from conversations c
       where c.business_id = ${B} and not c.owner_testing and ${channelIs(channel)}
         and not exists (select 1 from clients nc where nc.id = c.client_id and nc.not_customer_at is not null)
         and exists (select 1 from messages m where m.conversation_id = c.id and m.direction = 'inbound'
                      and m.sent_at >= ${from} and m.sent_at < ${to})
    ), judged as (
      select handed,
             coalesce(done_at >= last_in, false) as done,
             coalesce(last_out >= last_in, false) as ours_last,
             last_in, last_out from cases
    )
    select count(*)::int as cases,
           count(*) filter (where not handed and (done or (ours_last and last_out < ${solvedBefore})))::int as "solvedAlone",
           count(*) filter (where handed)::int as handed,
           count(*) filter (where not handed and not done and not ours_last and last_in < ${unansweredBefore})::int as unanswered,
           count(*) filter (where not handed and not done
                              and ((ours_last and last_out >= ${solvedBefore}) or (not ours_last and last_in >= ${unansweredBefore})))::int as open
      from judged`.execute(tx)).rows[0];
  return r ?? { cases: 0, solvedAlone: 0, handed: 0, unanswered: 0, open: 0 };
}

export async function loadSupportReport(tx: Tx, B: BusinessId, span: {
  readonly zone: string; readonly from: Date; readonly to: Date; readonly before: { readonly from: Date; readonly to: Date };
}, channel: string | null, now: Date = new Date()): Promise<SupportReport> {
  const { zone, from, to } = span;
  const channels = (await sql<{ channel: string }>`
    select distinct c.channel from conversations c
     where c.business_id = ${B} and not c.owner_testing
       and exists (select 1 from messages m where m.conversation_id = c.id and m.direction = 'inbound'
                    and m.sent_at >= ${from} and m.sent_at < ${to})
     order by 1`.execute(tx)).rows.map((r) => r.channel);
  // A channel that is not one of the span's (an old link, a typed address) counts nothing: every channel instead.
  const chosen = channel !== null && channels.includes(channel) ? channel : null;

  const firsts = (await firstReplies(tx, B, zone, from, to)).filter((f) => chosen === null || f.channel === chosen);
  const timed = (rows: readonly { secs: number | null }[]): Timed => ({ n: rows.length, medianSeconds: median(rows.flatMap((x) => x.secs === null ? [] : [x.secs])) });

  const intents = (await sql<{ intent: string | null; n: number }>`
    select t.analysis->'intent'->>'primary' as intent, count(distinct c.client_id)::int as n
      from turns t join conversations c on c.id = t.conversation_id
     where t.business_id = ${B} and not c.owner_testing and ${channelIs(chosen)}
       and t.created_at >= ${from} and t.created_at < ${to}
     group by 1`.execute(tx)).rows;
  const perTopic = new Map<SupportTopic, number>();
  for (const r of intents) perTopic.set(topicOf(r.intent), (perTopic.get(topicOf(r.intent)) ?? 0) + r.n);
  const topics = SUPPORT_TOPICS.flatMap((topic) => (perTopic.get(topic) ?? 0) > 0 ? [{ topic, n: perTopic.get(topic)! }] : [])
    .sort((a, b) => b.n - a.n);

  const spend = [...SPEND_STATUSES];
  const orderRows = (await sql<{ currency: string; n: number; total: string | null }>`
    select o.currency, count(*)::int as n, sum(o.total_value_usd)::text as total
      from orders o join conversations c on c.id = o.conversation_id
     where o.business_id = ${B} and o.status = any(${spend}::text[]) and not c.owner_testing and ${channelIs(chosen)}
       and coalesce(o.confirmed_at, o.created_at) >= ${from} and coalesce(o.confirmed_at, o.created_at) < ${to}
     group by o.currency order by o.currency`.execute(tx)).rows;

  return {
    channel: chosen, channels,
    now: await countsOf(tx, B, from, to, chosen, now),
    before: await countsOf(tx, B, span.before.from, span.before.to, chosen, now),
    firstAnswer: {
      assistant: timed(firsts.filter((f) => f.who === 'assistant')),
      team: timed(firsts.filter((f) => f.who !== null && f.who !== 'assistant')),
    },
    topics,
    orders: { n: orderRows.reduce((n, r) => n + r.n, 0), totals: moneyRows(orderRows) },
  };
}
