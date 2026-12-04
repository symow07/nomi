import { zoneOf } from '../../db/zone.js';
import { sql } from 'kysely';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { promotionDecision } from '../../core/trust/evidence.js';
import { loadCapabilityEvidence, NON_PROMOTABLE } from '../../pipeline/capability.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { capabilityName, type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, assistantName, tn } from './say.js';
import { biggestChange, MONTH_DRIVERS, MONTH_CHANGE_MIN_DAYS, type MonthDriver } from '../../core/insights/changed.js';
import { esc, conversationUrl, deeper, ASSISTANT_HOME } from './layout.js';
import { quietAfterPrice } from '../../db/inboxAttention.js';
import { faceLink, type FaceOf } from './faces.js';


/**
 * M34.10 — insights, not counts.
 *
 * PORTED FROM core/insights/daily.ts, which was written in M7, tested, and
 * reached by nothing. The module is deleted; the RULE it existed to carry is
 * kept, and it is the whole point of this file:
 *
 *   AN INSIGHT THAT DOES NOT TELL THE OWNER WHAT TO TAP DOES NOT RENDER.
 *
 * That is enforced by the TYPE — every Insight carries a mandatory action — and
 * by a test, because a rule that lives only in a type is a rule the next
 * `as never` walks through. It is what would have stopped /app/analytics
 * becoming four counts with nothing to do about them, which is exactly what the
 * live page had become while a better implementation sat unwired.
 *
 * WHAT DID NOT COME ACROSS. The M7 module's sibling, `questions.ts`, ranked its
 * drivers by percentage — "询盘多了67%", "报价成单率升到23%". The product banned
 * percentages and conversion rates afterwards, and the ranking mechanism WAS the
 * percentage, so there was nothing left to port. This half needed none: every
 * number below is a count of rows or a dollar figure the owner already agreed
 * to, and the ordering is by severity, fixed in code.
 *
 * Three locales, like everything the owner reads. The M7 original was zh-only,
 * which is the other reason it could not simply be wired.
 */

/** The at-most-three findings, most urgent first. */
export const MAX_INSIGHTS = 3;

/** Every action is a real route. A label with nowhere to go is not an action. */
export type InsightAction =
  | { readonly kind: 'review_drafts'; readonly href: '/app/inbox' }
  | { readonly kind: 'follow_up'; readonly href: string; readonly buyer: string }
  // Jury fix D18 — the people who went quiet are one view (Gone quiet); Today's line leads there.
  | { readonly kind: 'see_quiet'; readonly href: '/app/inbox?filter=quiet'; readonly buyer: string }
  | { readonly kind: 'consider_promotion'; readonly href: typeof ASSISTANT_HOME; readonly capability: string }
  | { readonly kind: 'fix_catalog'; readonly href: '/app/products' }
  /** 0052 — a send nobody can account for; only she can close it. */
  | { readonly kind: 'settle_uncertain'; readonly href: string; readonly buyer: string }
  /** 0051 — follow-ups that stop in a week unless someone looks in her inbox. */
  | { readonly kind: 'confirm_follow_ups'; readonly href: '/app/sequences' }
  /** M51.5 — a change in the month is a change in HER BUYERS. That is where
   *  it is visible one conversation at a time, so that is where it points. */
  | { readonly kind: 'seeBuyers'; readonly href: '/app/inbox?filter=all' };

/**
 * The design pass (§4) — the insights that count something are said through
 * the plural rules: one catalogue key per form (`.one`, `.other`…), `{n}` the
 * count, taken from `params.count`. "1 replies are written" was the old way.
 */
export const COUNTED_INSIGHTS = ['insight.draftsWaiting', 'insight.productsNoPrice', 'insight.uncertainSends', 'insight.followUpsWaiting'] as const;
type CountedInsight = (typeof COUNTED_INSIGHTS)[number];
const isCounted = (k: string): k is CountedInsight => (COUNTED_INSIGHTS as readonly string[]).includes(k);

export type Insight = {
  /** Language-NEUTRAL: the renderer localizes. Params are counts and names. */
  readonly key: MessageKey | CountedInsight;
  readonly params: Record<string, string | number>;
  /** Structurally mandatory. There is no Insight without somewhere to go. */
  readonly action: InsightAction;
  /**
   * The warmth run, phase 9 (w4-today-setup-05) — the one customer the line is
   * about, so Today draws their face (the profile card's door) beside it, as
   * it draws everyone it names. Absent: the line is about no one person.
   */
  readonly who?: FaceOf;
};

export type InsightsData = {
  /** At most MAX_INSIGHTS things to DO, most urgent first. */
  readonly insights: readonly Insight[];
  /**
   * G19 — what CHANGED this month, kept out of the three.
   *
   * It used to be pushed onto the same list and then cut by `slice(0, 3)`: on
   * exactly the busy month it exists to explain, three things to do crowded it
   * out, so the owner saw it only when little was happening. It is a different
   * kind of thing — something to know, not something to do — and it now has its
   * own place instead of competing for theirs. Null when nothing moved.
   */
  readonly monthChange: Insight | null;
};

export async function loadInsights(db: Db, businessIdRaw: string, viewerId?: string): Promise<InsightsData> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { insights: [], monthChange: null };

  return withTenantTx(db, bid.value, async (tx) => {
    const out: Insight[] = [];

    // 1. A buyer who was quoted and went quiet. The most expensive silence in
    //    the product: the work is done and the deal is dying of nothing.
    //    Phase 9 (w4-customers-02) — the Inbox band's own reading, its first
    //    "went quiet after a price" (`quietAfterPrice`): a price they were
    //    actually given, nothing from them in 3–30 days, nobody waiting for
    //    this reader. Today named a customer the band left out.
    const quoted = await quietAfterPrice(tx, new Date(), viewerId);
    if (quoted) {
      // No name on record is said in the reader's language when drawn, not as an English word here.
      const buyer = quoted.name ?? '';
      out.push({
        key: 'insight.quotedNoReply',
        params: { buyer },
        // Jury fix D18 (IA-23) — follow-ups have one home: the Gone quiet view, which lists everyone to follow up and
        // links to the rule. The line's face still opens this customer's card.
        action: { kind: 'see_quiet', href: '/app/inbox?filter=quiet', buyer },
        // The fix wave — the line carries their face, which opens their card (Today's).
        who: { clientId: quoted.clientId, name: quoted.name, photo: quoted.photo },
      });
    }

    // 1b. A message nobody can account for. Above drafts: a draft waiting is
    //     work not yet done, while this one may ALREADY have reached a buyer,
    //     and every hour it waits is an hour she does not know where she stands.
    const unsure = (await sql<{ n: number; conversation_id: string | null; buyer: string | null }>`
      select count(*)::int as n,
             (array_agg(o.conversation_id::text order by o.created_at desc))[1] as conversation_id,
             (array_agg(cl.display_name order by o.created_at desc))[1] as buyer
        from outbound_messages o
        join conversations c on c.id = o.conversation_id
        left join clients cl on cl.id = c.client_id
       where o.business_id = ${bid.value} and o.status = 'uncertain'`.execute(tx)).rows[0]!;
    if (unsure.n > 0 && unsure.conversation_id) {
      out.push({
        key: 'insight.uncertainSends',
        params: { count: unsure.n },
        action: {
          kind: 'settle_uncertain',
          href: conversationUrl(unsure.conversation_id),
          buyer: unsure.buyer ?? '',
        },
      });
    }

    // 2. Drafts waiting. She has done the work and cannot send it.
    const waiting = (await sql<{ n: number }>`
      select count(*)::int as n from drafts
       where business_id = ${bid.value} and status = 'pending'`.execute(tx)).rows[0]!.n;
    if (waiting > 0) {
      out.push({
        key: 'insight.draftsWaiting',
        params: { count: waiting },
        action: { kind: 'review_drafts', href: '/app/inbox' },
      });
    }

    // 2b. Follow-ups waiting for a person to check her inbox. A draft by
    //     another name, with a week's clock on it — so it sits beside drafts.
    //     D — only where the outreach area exists: the door it opens would 404
    //     otherwise, and an enrolment that predates the area being switched off
    //     is paused with it, not surfaced.
    const follow = (await sql<{ n: number }>`
      select count(*)::int as n from sequence_enrollments
       where business_id = ${bid.value} and awaiting_confirmation_since is not null
         and stopped_at is null and completed_at is null
         and (select outreach_area from businesses where id = ${bid.value})`.execute(tx)).rows[0]!.n;
    if (follow > 0) {
      out.push({
        key: 'insight.followUpsWaiting',
        params: { count: follow },
        action: { kind: 'confirm_follow_ups', href: '/app/sequences' },
      });
    }

    // 3. A capability that has earned promotion. Only reachable at all since
    //    M34.7 gave spot checks a producer.
    const caps = (await sql<{ capability: string }>`
      select capability from autonomy_policy
       where business_id = ${bid.value} and mode = 'draft' order by capability`.execute(tx)).rows;
    for (const c of caps) {
      if (NON_PROMOTABLE.includes(c.capability)) continue;
      if (!promotionDecision(await loadCapabilityEvidence(tx, c.capability)).eligible) continue;
      out.push({
        key: 'insight.promotionReady',
        params: { cap: c.capability },
        action: { kind: 'consider_promotion', href: ASSISTANT_HOME, capability: c.capability },
      });
      break;   // one at a time; a list of promotions is a chore, not an insight
    }

    // 4. Products she cannot quote. M29: absence is not a default, so a product
    //    with no stated price is a product she must refuse on.
    const noPrice = (await sql<{ n: number }>`
      select count(*)::int as n from products p
       where p.business_id = ${bid.value} and p.is_active
         and not exists (select 1 from price_tiers pt where pt.product_id = p.id)`.execute(tx)).rows[0]!.n;
    if (noPrice > 0) {
      out.push({
        key: 'insight.productsNoPrice',
        params: { count: noPrice },
        action: { kind: 'fix_catalog', href: '/app/products' },
      });
    }

    /**
     * 5. M51.5 — WHY DID THIS MONTH CHANGE?
     *
     * Last, and deliberately: the four above are things to DO, and this is
     * something to KNOW. It appears only when there is something to say, and
     * it says it as two counts — never a rate, which is the whole reason its
     * first implementation was deleted rather than wired.
     *
     * A month boundary in the WORKSPACE's zone (TZ): "this month" for a shop is not
     * this month in UTC, and a driver that moved because of a date line is a
     * fact about our servers rather than about her business.
     */
    const zone = await zoneOf(tx, bid.value);
    const months = (await sql<{
      driver: string; from_count: number; to_count: number; days: number | null;
    }>`
      -- Phase 9 (V1-087) — like with like: the days of this month so far
      -- against the SAME days of last month (never past its end), not a whole
      -- month against two days; and customers, not messages, where the
      -- sentence says customers.
      with b0 as (
        select date_trunc('month', (now() at time zone ${zone})) as this_start,
               date_trunc('month', (now() at time zone ${zone}) - interval '1 month') as last_start,
               (now() at time zone ${zone}) - date_trunc('month', (now() at time zone ${zone})) as elapsed,
               extract(day from (now() at time zone ${zone}))::int as days
      ),
      bounds as (
        select this_start, last_start, least(last_start + elapsed, this_start) as last_end, days from b0
      ),
      inquiries as (
        select 'inquiries' as driver,
               count(distinct m.conversation_id) filter (where m.sent_at >= (b.last_start at time zone ${zone})
                                  and m.sent_at <  (b.last_end at time zone ${zone}))::int as from_count,
               count(distinct m.conversation_id) filter (where m.sent_at >= (b.this_start at time zone ${zone}))::int as to_count,
               max(b.days) as days
          from messages m
          join conversations c on c.id = m.conversation_id
          cross join bounds b
         where c.business_id = ${bid.value} and m.direction = 'inbound'
      ),
      quoted as (
        select 'quotes' as driver,
               count(*) filter (where q.created_at >= (b.last_start at time zone ${zone})
                                  and q.created_at <  (b.last_end at time zone ${zone}))::int as from_count,
               count(*) filter (where q.created_at >= (b.this_start at time zone ${zone}))::int as to_count,
               max(b.days) as days
          from quotes q cross join bounds b
         where q.business_id = ${bid.value}
      ),
      ordered as (
        select 'orders' as driver,
               count(*) filter (where o.created_at >= (b.last_start at time zone ${zone})
                                  and o.created_at <  (b.last_end at time zone ${zone}))::int as from_count,
               count(*) filter (where o.created_at >= (b.this_start at time zone ${zone}))::int as to_count,
               max(b.days) as days
          from orders o cross join bounds b
         where o.business_id = ${bid.value}
      )
      select * from inquiries union all select * from quoted union all select * from ordered
    `.execute(tx)).rows;

    const counts = Object.fromEntries(MONTH_DRIVERS.map((d) => {
      const row = months.find((r) => r.driver === d);
      return [d, { from: Number(row?.from_count ?? 0), to: Number(row?.to_count ?? 0) }];
    })) as Record<MonthDriver, { from: number; to: number }>;

    // Fewer than a week into the month, a change is noise, and saying it
    // would be a notification nothing corresponds to: nothing is said.
    const days = Number(months.find((r) => r.days !== null)?.days ?? 0);
    const changed = days >= MONTH_CHANGE_MIN_DAYS ? biggestChange(counts) : null;
    const monthChange: Insight | null = changed
      ? {
          key: `insight.monthChange.${changed.driver}.${changed.change > 0 ? 'up' : 'down'}` as MessageKey,
          params: { from: changed.from, to: changed.to, days },
          // A — every buyer, on the one list (Customers merged into Buyers).
          action: { kind: 'seeBuyers', href: '/app/inbox?filter=all' },
        }
      : null;

    return { insights: out.slice(0, MAX_INSIGHTS), monthChange };
  });
}

/** ── Renderer (pure, localized) ───────────────────────────────────────────── */

export function renderInsights(d: InsightsData, locale: Locale, o: {
  /** The design pass (§4): Today folds these lines into its first block — no box, no heading of their own. */
  readonly bare?: boolean;
} = {}): string {
  if (d.insights.length === 0 && !d.monthChange) return '';
  const name = assistantName(locale);
  const row = (i: Insight): string => {
    const params = { ...i.params, name, ...(i.params['cap'] !== undefined
      ? { cap: capabilityName(locale, String(i.params['cap'])) } : {}),
      // A customer with no name on record: the word for one, in the reader's language.
      ...(i.params['buyer'] === '' ? { buyer: t(locale, 'common.buyer') } : {}) };
    const line = isCounted(i.key) ? tn(locale, i.key, Number(i.params['count']), params) : t(locale, i.key, params);
    const label = t(locale, `insight.action.${i.action.kind}` as MessageKey);
    // Phase 9 (w4-today-setup-05) — on Today, a line about one customer leads with their face, which opens their card.
    const face = o.bare && i.who
      ? faceLink(i.who, { size: 's', label: String(params['buyer'] ?? t(locale, 'common.buyer')), className: 'tw-face' }) : '';
    return `<div class="row${face ? ' has-face' : ''}">${face}
      <div class="grow">${esc(line)}</div>
      ${deeper(esc(i.action.href), label)}
    </div>`;
  };
  // On Today the first block already names everyone whose reply waits for a
  // review, so the line that counts them would say it twice.
  const shown = o.bare ? d.insights.filter((i) => i.key !== 'insight.draftsWaiting') : d.insights;
  const rows = `${shown.map(row).join('')}${d.monthChange ? row(d.monthChange) : ''}`;
  // The quiet-day run — a bare list with nothing to show is nothing (Home's card reads an empty string as
  // "no line worth the owner's attention"; it was `<div class="insights"></div>`).
  if (o.bare) return rows ? `<div class="insights">${rows}</div>` : '';
  return `<div class="block insights"><h2>${esc(t(locale, 'insight.title'))}</h2>
    ${rows}
  </div>`;
}

