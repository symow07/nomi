import { stateBlock, stateNext } from './stateBlock.js';
import { zoneOf } from '../../db/zone.js';
import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { notOwnerTesting } from '../../db/handled.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { detectClaims } from '../../core/safety/claims.js';
import type { KnowledgeKind, KnowledgeSource } from '../../core/types/knowledge.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';

import { deeper, esc } from './layout.js';
import { flashBanner, type Flash } from './flash.js';
import * as show from './values.js';

/**
 * M14 — Factory Intelligence Operations, READ MODELS ONLY.
 *
 * Every number is a COUNT of real rows/events — no invented metrics, no scores.
 * Gaps are DERIVED (an anti-join of turns against knowledge_used events), never
 * stored. Reasons are classified deterministically from the stored decision +
 * the buyer's own words — no model inference. All queries run inside a tenant
 * transaction, so RLS scopes them; the explicit business_id predicate is
 * belt-and-braces.
 */

export type Range = 'today' | 'week' | 'month';
const RANGE_UNIT: Record<Range, 'day' | 'week' | 'month'> = { today: 'day', week: 'week', month: 'month' };
export const parseRange = (r: string | undefined): Range => (r === 'today' || r === 'month' ? r : 'week');

/** Deterministic — no inference. Order = most actionable first. */
export type GapReason =
  | 'claim_requires_authorization'
  | 'no_product_match'
  | 'product_not_confirmed'
  | 'product_known_no_knowledge';

export type Gap = {
  readonly question: string;
  readonly reason: GapReason;
  readonly productId: string | null;
  readonly count: number;
  readonly lastAt: Date;
  /**
   * The customers who asked it, by id: everyone whose question is in the group. The question is said in the
   * newest one's words, and they are each of theirs (the same words, but for case and punctuation) — so the
   * advisor links a kept turn quoting it to each of them (0130). Always set here; optional only so a gap
   * drawn by hand for a page need not invent one.
   */
  readonly askers?: readonly string[];
};

export type ActivityItem = {
  readonly id: string; readonly productId: string | null;
  readonly kind: KnowledgeKind; readonly label: string;
  readonly change: 'taught' | 'corrected' | 'archived';
  readonly at: Date;
};

export type KnowledgeOps = {
  readonly range: Range;
  readonly hasActivity: boolean;
  readonly report: {
    readonly factsAdded: number; readonly answersCorrected: number;
    readonly certsAuthorized: number; readonly archived: number;
    readonly commonRequests: readonly { readonly question: string; readonly count: number }[];
  };
  readonly gaps: readonly Gap[];
  readonly activity: readonly ActivityItem[];
};

const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} ]/gu, '').trim();

function classify(question: string, productId: string | null, confirmed: boolean | null, authorizedCerts: ReadonlySet<string>): GapReason {
  const claims = detectClaims(question).filter((c) => c.kind === 'certification' || c.kind === 'compliance');
  if (claims.some((c) => !authorizedCerts.has(c.claimKey))) return 'claim_requires_authorization';
  if (!productId) return 'no_product_match';
  if (confirmed === false) return 'product_not_confirmed';
  return 'product_known_no_knowledge';
}

export async function loadKnowledgeOps(db: Db, businessIdRaw: string, range: Range): Promise<KnowledgeOps> {
  const empty: KnowledgeOps = {
    range, hasActivity: false,
    report: { factsAdded: 0, answersCorrected: 0, certsAuthorized: 0, archived: 0, commonRequests: [] },
    gaps: [], activity: [],
  };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return empty;
  const B = bid.value;
  const unit = RANGE_UNIT[range];

  return withTenantTx(db, B, async (tx) => {
    // TZ — the period starts in the workspace's own zone.
    const zone = await zoneOf(tx, B);
    const cutoff = (await sql<{ c: Date }>`
      select (date_trunc(${unit}, now() at time zone ${zone}) at time zone ${zone}) as c
    `.execute(tx)).rows[0]!.c;

    // ── learning report (plain counts) ──────────────────────────────────────
    const r = (await sql<{ facts: number; corrected: number; certs: number; archived: number }>`
      select
        (select count(*)::int from product_knowledge where business_id=${B} and source='owner_confirmed' and status='active' and created_at>=${cutoff}) as facts,
        (select count(*)::int from product_knowledge where business_id=${B} and source='owner_corrected' and created_at>=${cutoff}) as corrected,
        (select count(*)::int from claims_policy      where business_id=${B} and allowed and created_at>=${cutoff}) as certs,
        (select count(*)::int from product_knowledge where business_id=${B} and status='archived' and updated_at>=${cutoff}) as archived
    `.execute(tx)).rows[0]!;

    const commonRequests = (await sql<{ question: string; n: number }>`
      select (array_agg(input->>'text' order by created_at desc))[1] as question, count(*)::int as n
        from turns tr
       where business_id=${B} and created_at>=${cutoff} and coalesce(input->>'text','') <> ''
         and ${notOwnerTesting('tr.conversation_id')}   -- the advisor batch: the owner's own tests are not customers' questions
       group by lower(regexp_replace(trim(input->>'text'), '\\s+', ' ', 'g'))
       order by n desc, max(created_at) desc
       limit 5
    `.execute(tx)).rows.map((x) => ({ question: x.question, count: x.n }));

    // ── recent activity ─────────────────────────────────────────────────────
    const activity = (await sql<{ id: string; product_id: string | null; kind: string; label: string; source: string; status: string; ts: Date }>`
      select id, product_id, kind, label, source, status, greatest(created_at, updated_at) as ts
        from product_knowledge
       where business_id=${B} and source <> 'system_seed' and (created_at>=${cutoff} or updated_at>=${cutoff})
       order by ts desc limit 20
    `.execute(tx)).rows.map((x): ActivityItem => ({
      id: x.id, productId: x.product_id, kind: x.kind as KnowledgeKind, label: x.label,
      change: x.status === 'archived' ? 'archived' : (x.source as KnowledgeSource) === 'owner_corrected' ? 'corrected' : 'taught',
      at: x.ts,
    }));

    const gaps = await gapsBetween(tx, B, cutoff, null);

    const hasActivity = r.facts + r.corrected + r.certs + r.archived + gaps.length + activity.length + commonRequests.length > 0;
    return {
      range, hasActivity,
      report: { factsAdded: r.facts, answersCorrected: r.corrected, certsAuthorized: r.certs, archived: r.archived, commonRequests },
      gaps, activity,
    };
  });
}


/**
 * The questions answered WITHOUT taught knowledge between `from` and `to` (to: null, up to now), grouped by their
 * words, most asked first — the "needs an answer" list. Derived: an anti-join of turns against knowledge_used events.
 * Jury fix K2: Reports lists the same questions for its own period, each with Teach, so the two cannot disagree.
 */
export async function gapsBetween(tx: Tx, B: BusinessId, from: Date, to: Date | null, limit = 12): Promise<Gap[]> {
  const authorized = new Set((await sql<{ claim_key: string }>`
    select claim_key from claims_policy where business_id=${B} and kind in ('certification','compliance') and allowed
  `.execute(tx)).rows.map((x) => x.claim_key));

  const gapRows = (await sql<{ question: string; product_id: string | null; confirmed: boolean | null; created_at: Date; client_id: string | null }>`
    select t.input->>'text' as question,
           t.decision->'product'->>'productId' as product_id,
           (t.decision->'product'->>'confirmedByClient')::boolean as confirmed,
           t.created_at,
           (select c.client_id::text from conversations c where c.id = t.conversation_id) as client_id
      from turns t
     where t.business_id=${B} and t.created_at>=${from} and (${to}::timestamptz is null or t.created_at < ${to}::timestamptz)
       and ${notOwnerTesting('t.conversation_id')}
       and t.decision->'action'->>'kind' = 'generate_reply'
       and coalesce(t.input->>'text','') <> ''
       and t.message_id not in (
         select payload->>'messageId' from conversation_events
          where business_id=${B} and type='knowledge_used' and payload->>'messageId' is not null
       )
     order by t.created_at desc limit 300
  `.execute(tx)).rows;

  const groups = new Map<string, Gap & { question: string }>();
  const askers = new Map<string, Set<string>>();
  for (const row of gapRows) {
    const reason = classify(row.question, row.product_id, row.confirmed, authorized);
    const key = norm(row.question);
    if (row.client_id) askers.set(key, (askers.get(key) ?? new Set<string>()).add(row.client_id));
    const g = groups.get(key);
    if (!g) {
      groups.set(key, { question: row.question, reason, productId: row.product_id, count: 1, lastAt: row.created_at });
    } else {
      (g as { count: number }).count += 1;
      if (row.created_at > g.lastAt) Object.assign(g, { question: row.question, reason, productId: row.product_id, lastAt: row.created_at });
    }
  }
  const gaps = [...groups.entries()].map(([key, g]): Gap => ({ ...g, askers: [...(askers.get(key) ?? [])] }))
    .sort((a, b) => b.count - a.count || b.lastAt.getTime() - a.lastAt.getTime())
    .slice(0, limit);
  return gaps;
}

// ── per-knowledge-row usage facts (for the product page) ─────────────────────

export type UsageFact = {
  readonly usedCount: number;
  readonly lastUsedAt: Date | null;
  readonly correctionCount: number;   // prior archived versions of this topic
  readonly source: KnowledgeSource;
};

export function renderUsageFact(f: UsageFact | undefined, locale: Locale, now: Date): string {
  if (!f) return '';
  const parts = [
    `${esc(t(locale, 'knowledge.usage.used'))} ${f.usedCount}`,
    f.lastUsedAt ? `${esc(t(locale, 'knowledge.usage.lastUsed'))} ${esc(show.when(locale, f.lastUsedAt, now))}` : esc(t(locale, 'knowledge.usage.never')),
    f.correctionCount > 0 ? `${esc(t(locale, 'knowledge.usage.revised', { n: f.correctionCount }))}` : '',
    esc(t(locale, `knowledge.source.${f.source}` as MessageKey)),
  ].filter(Boolean);
  return `<div class="usage muted">${parts.join(' · ')}</div>`;
}

// ── ops overview renderer (pure, localized, escaped) ─────────────────────────

/**
 * THE UI CORRECTION (2026-11-13, audit F29) — a customer's own words on a Knowledge page. A long message (an e-mail
 * with its footer, a pasted address) is shown as its first lines with the whole message one press away, in place:
 * nothing is cut from what is kept, and the page never grows wider than its column for it.
 */
export const SOURCE_PREVIEW = 180;
export function sourceText(locale: Locale, text: string): string {
  const chars = Array.from(text);
  if (chars.length <= SOURCE_PREVIEW + 40) return `<bdi dir="auto" class="src-text">${esc(text)}</bdi>`;
  return `<details class="src-long"><summary><bdi dir="auto" class="src-text src-preview">${esc(chars.slice(0, SOURCE_PREVIEW).join('').trimEnd())}…</bdi>
      <span class="src-more">${esc(t(locale, 'assistantKnowledge.wholeMessage'))}</span></summary><bdi dir="auto" class="src-text src-full">${esc(text)}</bdi></details>`;
}

const reasonLabel = (l: Locale, r: GapReason) => t(l, `knowledge.gap.reason.${r}` as MessageKey);

/**
 * `flash` (phase 5): what the last action said — a fact taught or set aside here, with its Undo.
 *
 * Phase 9 (V1-358) — the page opens on what there is to do: the questions
 * waiting for an answer, then (`renderKnowledgeIndex`) what is taught and the
 * form to teach more. The period's counts come last (`renderKnowledgePeriod`):
 * they were first, four zeros and two empty panels before anything to do.
 */
export function renderKnowledgeOps(ops: KnowledgeOps, locale: Locale, now: Date, flash: Flash | null = null, options:{embedded?:boolean}={}): string {
  const gapCard = (g: Gap) => {
    const teachHref = g.productId
      ? `/app/assistant/knowledge/products/${encodeURIComponent(g.productId)}?teach=${encodeURIComponent(g.question)}`
      : `/app/assistant/knowledge?view=facts&teach=${encodeURIComponent(g.question)}`;
    // CC-25 — onto the box the question is waiting in, which follows the
    // practice transcript now rather than preceding it.
    const testHref = `/app/assistant/practice?ask=${encodeURIComponent(g.question)}#compose`;
    return `<div class="gap">
      <div class="ki-q">${sourceText(locale, g.question)}${g.count > 1 ? ` <span class="muted">×${g.count}</span>` : ''}</div>
      <div class="ki-meta"><span class="pill reason">${esc(reasonLabel(locale, g.reason))}</span>
        <span class="muted">${esc(show.when(locale, g.lastAt, now))}</span></div>
      <div class="gacts">${deeper(esc(teachHref), t(locale, 'knowledge.gap.teach'))}
        ${deeper(testHref, t(locale, 'knowledge.gap.test'))}</div>
    </div>`;
  };
  // Phase 9 (V1-359) — "every question was answered from what you taught" only
  // when a customer asked something; with no question at all, that is what it says.
  const noGaps = ops.report.commonRequests.length === 0 ? 'knowledge.ops.noQuestions' : 'knowledge.ops.noGaps';
  const gaps = `<div class="block"><h2>${esc(t(locale, 'knowledge.ops.gaps'))}</h2>
    ${ops.gaps.length ? ops.gaps.map(gapCard).join('') : stateBlock('empty', { heading: t(locale, 'state.gaps.h'), body: t(locale, noGaps, { period: periodWord(locale, ops.range) }), nextHtml: stateNext('/app/assistant/knowledge?open=teach', t(locale, 'state.gaps.next')) }, { level: 3 })}
  </div>`;

  // The page's one title and its lede; the list of what was taught follows
  // (`renderKnowledgeIndex`), under this same heading.
  return `${options.embedded?'':`<h1 class="page">${esc(t(locale, 'nav.knowledge'))}</h1>${flashBanner(flash)}`}
    ${gaps}`;
}

/** The period, as a sentence names it: "this week", "today so far", "this month". */
const periodWord = (locale: Locale, r: Range): string => t(locale, `knowledge.ops.period.${r}` as MessageKey);

/**
 * Phase 9 (V1-358, V1-367, V1-370) — what changed in a period, at the foot of
 * the page. Its heading names the period; the tab for today is "So far today",
 * not the nav's "Today"; with nothing in the period, one line — no zero tiles.
 */
export function renderKnowledgePeriod(ops: KnowledgeOps, locale: Locale, now: Date): string {
  const tab = (r: Range) =>
    `<a class="tab ${ops.range === r ? 'on' : ''}"${ops.range === r ? ' aria-current="page"' : ''} href="/app/assistant/knowledge?range=${r}#period">${esc(t(locale, `knowledge.ops.range.${r}` as MessageKey))}</a>`;
  const tabs = `<div class="tabs">${tab('today')}${tab('week')}${tab('month')}</div>`;
  const stat = (labelKey: MessageKey, n: number) =>
    `<div class="stat"><div class="v">${esc(show.count(locale, n))}</div><div class="l">${esc(t(locale, labelKey, {}))}</div></div>`;
  const counted = ops.report.factsAdded + ops.report.answersCorrected + ops.report.certsAuthorized + ops.report.archived > 0;
  const report = counted ? `<div class="stats">
      ${stat('knowledge.report.facts', ops.report.factsAdded)}
      ${stat('knowledge.report.corrected', ops.report.answersCorrected)}
      ${stat('knowledge.report.certs', ops.report.certsAuthorized)}
      ${stat('knowledge.report.archived', ops.report.archived)}
    </div>` : '';
  const asked = ops.report.commonRequests.length ? `<h3 class="sub">${esc(t(locale, 'knowledge.ops.commonRequests'))}</h3>
      <ul class="reqs">${ops.report.commonRequests.map((q) =>
        `<li><span class="q">${sourceText(locale, q.question)}</span> <span class="muted">×${q.count}</span></li>`).join('')}</ul>` : '';
  // UI Block 6 (F30) — recent changes are the newest five; the older ones wait in a disclosure, and the whole list of
  // what is taught is one door away.
  const change = (a: KnowledgeOps['activity'][number]) => `<li><span class="pill ${a.change}">${esc(t(locale, `knowledge.activity.${a.change}` as MessageKey))}</span>
        <span><bdi>${esc(a.label)}</bdi></span> <span class="muted">${esc(show.when(locale, a.at, now))}</span></li>`;
  const RECENT = 5;
  const activity = ops.activity.length ? `<h3 class="sub">${esc(t(locale, 'knowledge.ops.activity'))}</h3><ul class="ki-acts">${ops.activity.slice(0, RECENT).map(change).join('')}</ul>${
      ops.activity.length > RECENT ? `<details class="ki-older"><summary>${esc(t(locale, 'knowledgeList.olderChanges'))}</summary><ul class="ki-acts">${ops.activity.slice(RECENT).map(change).join('')}</ul></details>` : ''}<p class="ki-all"><a class="deeper" href="/app/assistant/knowledge?view=facts">${esc(t(locale, 'knowledgeList.allFacts'))}</a></p>` : '';
  return `<div class="block" id="period"><h2>${esc(t(locale, 'knowledge.ops.thisPeriod', { period: periodWord(locale, ops.range) }))}</h2>
    ${tabs}
    ${report || asked || activity ? `${report}${asked}${activity}` : `<div class="empty">${esc(t(locale, 'knowledge.ops.noActivity', { period: periodWord(locale, ops.range) }))}</div>`}
  </div>`;
}


/** Usage facts keyed by knowledge row id, for a product's active rows. */
export async function loadUsageFacts(db: Db, businessIdRaw: string, productId: string): Promise<Map<string, UsageFact>> {
  const bid = parseBusinessId(businessIdRaw);
  const out = new Map<string, UsageFact>();
  if (!bid.ok) return out;
  const B = bid.value;
  return withTenantTx(db, B, async (tx) => {
    const rows = (await sql<{ id: string; source: string; used: number; last_used: Date | null; corrections: number }>`
      select k.id, k.source,
             (select count(*)::int from conversation_events e
               where e.business_id=${B} and e.type='knowledge_used' and e.payload->'ids' ? k.id::text) as used,
             (select max(e.created_at) from conversation_events e
               where e.business_id=${B} and e.type='knowledge_used' and e.payload->'ids' ? k.id::text) as last_used,
             (select count(*)::int from product_knowledge o
               where o.business_id=${B} and o.status='archived'
                 and o.product_id is not distinct from k.product_id and o.label = k.label) as corrections
        from product_knowledge k
       where k.business_id=${B} and k.product_id=${productId} and k.status='active'
    `.execute(tx)).rows;
    for (const x of rows) {
      out.set(x.id, {
        usedCount: x.used, lastUsedAt: x.last_used, correctionCount: x.corrections, source: x.source as KnowledgeSource,
      });
    }
    return out;
  });
}
