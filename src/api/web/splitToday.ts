import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { addMoney, moneyFromRow, moneyOf, numeralOf, isPositive, type Money } from '../../core/types/money.js';
import { divDecimal, fromInteger } from '../../core/types/decimal.js';
import { dayKey } from '../../core/owner/i18n/format.js';
import { sellsByQuantity } from '../../core/owner/sellingStyle.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { zoneOf } from '../../db/zone.js';
import { openSuggestionCount } from '../../db/persons.js';
import { decisionExtras, loadActivity, loadDayLine, loadMonthLine, loadSplitBooks, loadSplitSales, type ActivityItem, type DayLine, type DecisionExtras, type MonthLine, type SplitBooks, type SplitSales } from '../../db/splitToday.js';
import { markSmall, copilotMark } from '../../core/owner/brand.js';
import { esc, deeper, conversationUrl, LIVE_SLOT, signalMark } from './layout.js';
import { t, tn, assistantName, outreachShown } from './say.js';
import { GO, solarSvg } from './icons.js';
import { face, faceLink } from './faces.js';
import { channelMark } from './splitInbox.js';
import { brandSvg } from './brandLogos.js';
import { approvalChecks, channelName, loadConversationDetail, needsWhy, replyRows, rowState, productName, type ConversationDetail, type ConversationSummary } from './inbox.js';
import { homeParts, type OperationsSnapshot } from './operations.js';
import { renderSending, shortName, type TodayData } from './today.js';
import * as show from './values.js';

/**
 * THE SPLIT TODAY PREVIEW (2026-11-04, the owner's locked design; behind `SPLIT_TODAY=on`, on its branch, not merged).
 * Today as two panels: Sales (the decision in front of the owner, the stage strip, the recent customers) and Books (money
 * this month, what is owed, payments matched, the year). docs/architecture/DESIGN-SYSTEM.md is its design system.
 *
 * NOTHING HERE DECIDES OR SENDS. Send and Hand to me post to the conversation's own routes (`/act`, `/takeover`), the
 * same approval path as the conversation page; every check on the card is `approvalChecks`, the card's own; every
 * notice and door is `homeParts`, Today's own. With the flag off this module is not reached.
 */

export type SplitData = {
  /** The first reply waiting for the owner. A conversation whose order waits for the owner's tap is not offered: its reply is held. */
  readonly decision: { readonly detail: ConversationDetail; readonly extras: DecisionExtras } | null;
  readonly sales: SplitSales;
  /** Null where the books are off, or this person may not see them. */
  readonly books: SplitBooks | null;
  /** Block P (0244) — pairs of customers that may be one person, waiting for someone to decide. Absent: none. */
  readonly samePerson?: number;
  /** Jury fix I5 (rule 144) — Books is off and this person is the owner: a door to turn it on. */
  readonly booksOffer?: boolean;
  /** Rule 147 — the day, hour by hour. Absent: not read (the band says the figure alone). */
  readonly day?: DayLine;
  /** Rule 166, round 5 — the month, day by day, for the band's "This month" side. Absent: not read. */
  readonly month?: MonthLine;
  /**
   * Rule 158 (the owner, 2026-12-10) — the assistant's day-to-day work, which its own page (gone) held: the sent
   * replies it asks a person to check, and the recent questions it could not answer. Absent: not read.
   */
  readonly assistantWork?: { readonly checks: number; readonly questions: readonly string[] };
  /** Rule 166 — the latest thing that happened in each of the last few conversations. Absent: not read. */
  readonly activity?: readonly ActivityItem[];
};

export async function loadSplitData(db: Db, businessId: string, opts: { readonly showBooks: boolean; readonly needs: readonly { readonly conversationId: string; readonly awaitingReview: boolean; readonly orderWaiting?: boolean; readonly deletionWaiting?: boolean; readonly windowExpired?: boolean; readonly ownership?: ConversationSummary['ownership'] }[] }, now: Date): Promise<SplitData> {
  const bid = parseBusinessId(businessId);
  if (!bid.ok) throw new Error('splitToday: no business');
  const B = bid.value;
  const first = opts.needs.find((c) => c.awaitingReview && !c.orderWaiting && !c.deletionWaiting && !c.windowExpired && (!c.ownership || c.ownership === 'AI'));
  const detail = first ? await loadConversationDetail(db, businessId, first.conversationId, now) : null;
  return withTenantTx(db, B, async (tx) => {
    const zone = await zoneOf(tx, B);
    return {
      decision: detail?.pendingDraft ? { detail, extras: await decisionExtras(tx, detail.conversationId) } : null,
      sales: await loadSplitSales(tx, B, zone, now),
      books: opts.showBooks ? await loadSplitBooks(tx, businessId, dayKey(now, zone)) : null,
      samePerson: await openSuggestionCount(tx),
      day: await loadDayLine(tx, B, zone, now),
      month: await loadMonthLine(tx, B, zone, now),
      activity: await loadActivity(tx, B, now, 8),
    };
  });
}

/** Money in the books' currency; a currency the product cannot format is written as it stands. */
const booksMoney = (locale: Locale, amount: string, currency: string): string => {
  const m = moneyFromRow(amount, currency);
  return m ? whole(show.money(locale, m)) : `${amount} ${currency}`;
};

/** "$7,250", not "$7,250.00": a summary drops cents that say nothing. "$1.45" and "Rp 150.000" stay exactly as they are. */
export function whole(money: string): string {
  return money.replace(/[.,]00(?=\D*$)/u, '');
}

/** A first name only where the name begins with a letter: "+34 612…" and "@shop" are not names to address. */
const addressable = (name: string | null): string | null => (name && /^\p{L}/u.test(name.trim()) ? shortName(name) : null);

const thumbOf = (src: string | null, small = false): string =>
  src ? `<img class="sp-thumb${small ? ' sp-thumb-s' : ''}" src="${esc(src)}" alt="" width="${small ? 28 : 36}" height="${small ? 28 : 36}" loading="lazy" decoding="async">`
    : small ? '<span class="sp-thumb sp-thumb-s sp-thumb-none" aria-hidden="true"></span>' : '';

// ── Sales ────────────────────────────────────────────────────────────────────

function decisionCard(d: ConversationDetail, extras: DecisionExtras, locale: Locale, now: Date): string {
  const { thumb } = extras;
  const p = d.pendingDraft!;
  const cid = encodeURIComponent(d.conversationId);
  const to = { act: `/app/inbox/${cid}/act`, handTo: `/app/inbox/${cid}/takeover`, translate: `/app/inbox/${cid}/translate`, fix: true };
  const { closing, state, foreign, how, window, statesPrice, fixes, cutSend, unavailable } = approvalChecks(d, p, locale, now, to);
  const primary = !unavailable && cutSend ? (cutSend.clean ? { command: 'cutsend', label: cutSend.label } : null)
    : { command: 'send', label: t(locale, 'inbox.action.send') };
  const name = d.buyer ?? t(locale, 'common.buyer');
  const first = addressable(d.buyer);
  const question = statesPrice
    ? first ? t(locale, 'split.q.price', { name: first }) : t(locale, 'split.q.price.anon')
    : first ? t(locale, 'split.q.reply', { name: first }) : t(locale, 'split.q.reply.anon');
  const product = productName(locale, d.product);
  const unit = d.reading?.quantity?.unit || t(locale, 'product.unit.pcs');
  const deal = d.quote && statesPrice
    ? [d.quote.quantity > 1 ? show.quantityOf(locale, d.quote.quantity, unit) : null, whole(show.money(locale, d.quote.total))].filter(Boolean).join(' · ')
    : product ?? '';
  const channel = d.channel ? channelName(locale, d.channel) : null;
  const who = extras.clientId ? { clientId: extras.clientId, name: d.buyer, photo: extras.photo } : null;
  const incoming = [...(d.messages ?? [])].reverse().find(m => m.direction === 'inbound' && m.text.trim());
  return `<article class="sp-card sp-decide" id="approve" aria-labelledby="sp-q">
    <div class="sp-who">
      ${who ? faceLink(who, { size: 'xl', label: name }) : face({ clientId: d.conversationId, name: d.buyer }, 'xl')}
      <div class="sp-who-t">
        <a class="sp-name" href="${conversationUrl(d.conversationId)}"><bdi>${esc(name)}</bdi></a>
        ${deal || thumb ? `<p class="sp-deal">${thumbOf(thumb)}<span><bdi>${esc(deal)}</bdi></span></p>` : ''}
        ${channel && d.channel ? `<p class="sp-from">${channelMark(d.channel)}<span>${esc(channel)}</span></p>` : ''}
      </div>
    </div>
    ${/* The cleanup (2026-11-26) - "Send them this reply?" over a Send button said it twice: it is the card's name, for a reader. */ ''}<h2 class="sp-q sr" id="sp-q">${esc(question)}</h2>
    ${incoming ? `<p class="shop-request"><strong>${esc(t(locale,'shop.incoming'))}</strong> <bdi dir="auto">${esc(incoming.text)}</bdi></p>` : ''}
    ${closing}${state}${foreign}
    <form method="post" action="${esc(to.act)}" class="sp-form">
      <input type="hidden" name="draftId" value="${esc(p.draftId)}" />
      ${/* Jury fix C8 (DESK-6) — sent or set aside here, Today comes back with the next reply waiting. */ ''}<input type="hidden" name="next" value="today" />
      <label for="reply" class="shop-caption">${esc(t(locale, 'shop.draft'))}</label>
      ${p.ownerEdit ? `<p class="muted" role="note">${esc(t(locale, 'inbox.edit.kept'))}</p>` : ''}
      <textarea id="reply" class="sp-reply" name="edit" rows="${replyRows(p.ownerEdit ?? p.draftText)}" dir="auto" data-keep="${esc(`${d.conversationId}:edit`)}">${esc(p.ownerEdit ?? p.draftText)}</textarea>
      ${fixes}
      ${unavailable ? `<p class="sp-window" id="send-off" role="note">${esc(unavailable)}</p>` : ''}
      ${window ? `<p class="sp-window">${window}</p>` : ''}
      <div class="sp-acts">
        ${/* Jury fix D5 — an unconfirmed claim takes the strong button from Send, as on the conversation page. */ ''}${primary
          ? `<button class="sp-btn sp-send needs" type="${unavailable ? 'button' : 'submit'}" name="command" value="${primary.command}"${unavailable ? ' disabled aria-describedby="send-off"' : ''}>${esc(primary.label)}</button>` : ''}
        ${!unavailable && cutSend ? `<button class="sp-btn" type="submit" name="command" value="send">${esc(t(locale, 'card.d5.sendAsIs'))}</button>` : ''}
        <button class="sp-btn" type="submit" formaction="${esc(to.handTo)}">${esc(t(locale, 'card.handToMe'))}</button>
      </div>
      <div class="sp-acts-more">
        <button class="sp-btn" type="submit" name="command" value="不回"
          onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'card.noReply.confirm'))}">${esc(t(locale, 'card.noReply'))}</button>
      </div>
    </form>
    ${how}
  </article>`;
}

/**
 * Rule 166 — the sales pipeline as one glassy wave (the owner's reference, 2026-12-11): every stage a soft lobe of one
 * outline, joined to the next by a narrow waist, the first stage filled deep magenta. The drawing says only the order
 * of the stages; the figures say the numbers. A flow, so it reads from the start of the line in every language.
 * Rule 198 (2026-12-15): the lobes are full enough that every stage's words sit inside its own lobe.
 */
function pipeline(stages: readonly { readonly cls: string; readonly label: string; readonly n: number; readonly value: string | null }[], locale: Locale): string {
  const n = stages.length, W = 100, H = 96, cy = H / 2, R = 45, waist = 13, total = W * n;
  const f = (v: number): string => v.toFixed(1);
  const cx = (i: number): number => W * i + W / 2;
  // The top edge, left to right: a round cap, then each lobe's crest and the waist after it; the bottom mirrors it.
  const edge = (sgn: 1 | -1): string[] => {
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const x = cx(i);
      const fromX = i === 0 ? 2 : x - W / 2, fromY = i === 0 ? cy : cy + sgn * waist;
      const toX = i === n - 1 ? total - 2 : x + W / 2, toY = i === n - 1 ? cy : cy + sgn * waist;
      out.push(i === 0
        ? `C${f(fromX)} ${f(cy + sgn * R * 0.62)} ${f(x - W * 0.36)} ${f(cy + sgn * R)} ${f(x)} ${f(cy + sgn * R)}`
        : `C${f(fromX + W * 0.12)} ${f(fromY)} ${f(x - W * 0.36)} ${f(cy + sgn * R)} ${f(x)} ${f(cy + sgn * R)}`);
      out.push(i === n - 1
        ? `C${f(x + W * 0.36)} ${f(cy + sgn * R)} ${f(toX)} ${f(cy + sgn * R * 0.62)} ${f(toX)} ${f(toY)}`
        : `C${f(x + W * 0.36)} ${f(cy + sgn * R)} ${f(toX - W * 0.12)} ${f(toY)} ${f(toX)} ${f(toY)}`);
    }
    return out;
  };
  const top = edge(-1);
  // The bottom runs right to left: the same curves, each reversed.
  const rev = (segs: string[], startX: number): string => {
    const pts: [number, number][] = [[startX, cy]];
    const parsed = segs.map((sg) => sg.slice(1).split(' ').map(Number));
    for (const p of parsed) pts.push([p[4]!, p[5]!]);
    let d = '';
    for (let k = parsed.length - 1; k >= 0; k--) {
      const p = parsed[k]!;
      const [sx, sy] = pts[k]!;
      d += `C${f(p[2]!)} ${f(p[3]!)} ${f(p[0]!)} ${f(p[1]!)} ${f(sx)} ${f(sy)}`;
    }
    return d;
  };
  const d = `M2 ${cy}${top.join('')}${rev(edge(1), 2)}Z`;
  const fillTo = (W * 1.12) / total;
  return `<div class="fc-pipe is-${n}">
    <svg class="fc-pipe-art" viewBox="-6 -8 ${total + 12} ${H + 18}" preserveAspectRatio="none" aria-hidden="true" focusable="false"${show.rtl(locale) ? ' data-flip' : ''}>
      <defs>
        <linearGradient id="fc-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="fc-glass-a"/><stop offset="1" class="fc-glass-b"/></linearGradient>
        <linearGradient id="fc-first" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${total}" y2="0"><stop offset="0" class="fc-first-a"/><stop offset="${(fillTo * 0.66).toFixed(3)}" class="fc-first-b"/><stop offset="${fillTo.toFixed(3)}" class="fc-first-c"/></linearGradient>
        <filter id="fc-soft" x="-10%" y="-30%" width="120%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="4" class="fc-shadow"/></filter>
      </defs>
      <path class="fc-wave" d="${d}" filter="url(#fc-soft)"/>
      <path class="fc-wave-first" d="${d}"/>
    </svg>
    <ol class="fc-stages">${stages.map((st, i) => `<li class="${[st.cls, i === 0 ? 'is-first' : ''].filter(Boolean).join(' ')}"><span class="sp-stage">${esc(st.label)}</span><span class="sp-fig">${esc(show.count(locale, st.n))}</span>${st.value ? `<span class="sp-val">${esc(st.value)}</span>` : ''}</li>`).join('')}</ol>
  </div>`;
}

/** Sales this month: the stages as one connected pipeline (rule 166). */
function salesBlock(sales: SplitSales, ordersWaiting: number, locale: Locale): string {
  const money = (m: SplitSales['price']['value']): string | null => (m ? whole(show.money(locale, m)) : null);
  // A sample is a stage of a business that sells by quantity, or of one whose customers asked for one (docs/architecture/DESIGN-SYSTEM.md).
  const sampled = sellsByQuantity(sales.kind) || sales.sample.count > 0;
  const stages = [
    { cls: '', label: t(locale, 'split.stage.asked'), n: sales.asked, value: null },
    { cls: '', label: t(locale, 'split.stage.price'), n: sales.price.count, value: money(sales.price.value) },
    ...(sampled ? [{ cls: sales.sample.open > 0 ? 'is-waiting' : '', label: t(locale, 'split.stage.sample'), n: sales.sample.count, value: null }] : []),
    { cls: ordersWaiting > 0 ? 'is-waiting' : '', label: t(locale, 'split.stage.order'), n: sales.order.count, value: money(sales.order.value) },
  ];
  return `<section class="dy-block sp-sales fc-sales" aria-labelledby="sp-sales">
    ${/* Jury fix IA-32: a heading's "View all" opens the page with that heading's name. */ ''}<div class="sp-phead"><h2 id="sp-sales">${esc(t(locale, 'face.pipeline'))} <span class="dy-when">${esc(t(locale, 'split.month'))}</span></h2>${deeper('/app/results#sales', t(locale, 'split.viewAll'))}</div>
    ${pipeline(stages, locale)}
    ${sales.price.otherCurrency > 0 ? `<p class="sp-note">${esc(t(locale, sales.price.otherCurrency === 1 ? 'area1.sales.quotesOther.one' : 'area1.sales.quotesOther.other', { n: show.count(locale, sales.price.otherCurrency) }))}</p>` : ''}
    ${sales.order.otherCurrency > 0 ? `<p class="sp-note">${esc(t(locale, sales.order.otherCurrency === 1 ? 'area1.sales.ordersOther.one' : 'area1.sales.ordersOther.other', { n: show.count(locale, sales.order.otherCurrency) }))}</p>` : ''}
  </section>`;
}


// ── Books ────────────────────────────────────────────────────────────────────

/** Rule 166 — money in this month as one soft area, day by day to today, counted up. Nothing in: nothing drawn. */
function moneyChart(daily: readonly number[], locale: Locale, label = t(locale, 'face.books.chart')): string {
  const sum: number[] = [];
  daily.reduce((a, v, i) => (sum[i] = a + v), 0);
  const hi = Math.max(...sum, 0);
  if (hi <= 0 || sum.length < 2) return '';
  const W = 520, H = 120, T = 10, B = 6;
  const x = (i: number): number => (i * W) / (sum.length - 1);
  const y = (v: number): number => H - B - (v * (H - T - B)) / hi;
  const pts = sum.map((v, i): [number, number] => [x(i), y(v)]);
  const line = curve(pts);
  const [ex, ey] = pts[pts.length - 1]!;
  return `<figure class="fc-money" dir="ltr">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
      <defs><linearGradient id="fc-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="fc-fade-a"/><stop offset="1" class="fc-fade-b"/></linearGradient></defs>
      <path class="fc-money-area" d="${line}L${ex.toFixed(1)} ${H}L0 ${H}Z"/>
      <path class="fc-money-line" d="${line}" vector-effect="non-scaling-stroke"/>
    </svg>
    <span class="fc-money-end" style="inset-inline-start:${((ex / W) * 100).toFixed(2)}%;inset-block-start:${((ey / H) * 100).toFixed(2)}%" aria-hidden="true"></span>
  </figure>`;
}

/** Rule 166 (0276) — a place sales came from: a conversation's channel, or a part of the connected store (`shopify_*`). */
const STORE_PLACES = {
  shopify_web: 'face.src.shopify_web', shopify_pos: 'face.src.shopify_pos',
  shopify_draft: 'face.src.shopify_draft', shopify_other: 'face.src.shopify_other',
} as const;
const sourceMark = (ch: string): string => (ch in STORE_PLACES ? brandSvg('si-ch', 'shopify', 16, `-${ch}`) : ch === 'more' ? solarSvg('si-ch', 'widget-2', 16) : channelMark(ch));
const sourceName = (locale: Locale, ch: string): string => ch === 'more' ? t(locale, 'face.src.more') :
  (ch in STORE_PLACES ? t(locale, STORE_PLACES[ch as keyof typeof STORE_PLACES]) : channelName(locale, ch));

/** Two sums of money in one currency, either missing; a different currency keeps the first. */
const plus = (a: Money | null | undefined, b: Money | null | undefined): Money | null =>
  (a && b ? (a.currency === b.currency ? addMoney(a, b) : a) : a ?? b ?? null);

/**
 * Rule 166 — where this month's sales came from, as a ring: one arc a channel, the biggest brightest, the share
 * beside each. Only orders in the workspace's currency are drawn; none: nothing drawn.
 */
function sourceRing(src: SplitSales['bySource'], total: string, locale: Locale): string {
  const all = (src ?? []).filter((x) => x.value && isPositive(x.value));
  if (!all.length) return '';
  // Six places at most: past five, the rest are one "other" row, so the list never outgrows the ring.
  const rest = all.length > 6 ? all.slice(5) : [];
  const items = rest.length
    ? [...all.slice(0, 5), { channel: 'more', count: rest.reduce((a, x) => a + x.count, 0), value: rest.reduce<Money | null>((a, x) => plus(a, x.value), null) }]
    : all;
  const sum = items.reduce((a, x) => a + numeralOf(x.value!), 0);
  let at = 0;
  const gap = items.length > 1 ? 1.4 : 0;
  const arcs = items.map((x, i) => {
    const len = (numeralOf(x.value!) / sum) * 100;
    const arc = `<circle class="fc-seg is-n${Math.min(i, 5)}" cx="50" cy="50" r="40" pathLength="100" stroke-dasharray="${Math.max(len - gap, 0.5).toFixed(2)} ${(100 - Math.max(len - gap, 0.5)).toFixed(2)}" stroke-dashoffset="${(-at).toFixed(2)}"/>`;
    at += len;
    return arc;
  }).join('');
  const legend = items.map((x, i) => `<li class="fc-src is-n${Math.min(i, 5)}"><span class="fc-swatch" aria-hidden="true"></span>${sourceMark(x.channel)}<span class="fc-srcn">${esc(sourceName(locale, x.channel))}</span><span class="fc-srcv"><bdi>${esc(whole(show.money(locale, x.value!)))}</bdi></span><span class="fc-srcp">${esc(show.percent(locale, Math.round((numeralOf(x.value!) / sum) * 100)))}</span></li>`).join('');
  const said = `${t(locale, 'face.sales.fromChart')}: ${items.map((x) => `${sourceName(locale, x.channel)} ${whole(show.money(locale, x.value!))}`).join(', ')}`;
  return `<div class="fc-ring">
    <figure class="fc-donut" dir="ltr">
      <svg class="fc-donut-art" viewBox="0 0 100 100" role="img" aria-label="${esc(said)}"><circle class="fc-track" cx="50" cy="50" r="40"/><g transform="rotate(-90 50 50)">${arcs}</g></svg>
      <figcaption class="fc-donut-c"><bdi>${esc(total)}</bdi></figcaption>
    </figure>
    <div class="fc-srcs"><p class="fc-ml">${esc(t(locale, 'face.sales.from'))}</p><ul>${legend}</ul></div>
  </div>`;
}

/** Rule 166 — orders day by day this month as columns, today's the brightest. No order: nothing drawn. */
function orderBars(daily: readonly number[] | undefined, locale: Locale): string {
  const days = daily ?? [];
  const hi = Math.max(...days, 0);
  if (hi <= 0) return '';
  const total = days.reduce((a, v) => a + v, 0);
  const bars = days.map((n, i) => `<li class="${[n > 0 ? 'is-on' : '', i === days.length - 1 ? 'is-today' : ''].filter(Boolean).join(' ')}"><span style="block-size:${n > 0 ? Math.max((n / hi) * 100, 8).toFixed(1) : '4'}%"></span></li>`).join('');
  return `<figure class="fc-bars" dir="ltr" role="img" aria-label="${esc(`${t(locale, 'face.orders.chart')}: ${show.count(locale, total)}`)}"><ol>${bars}</ol></figure>`;
}

/** Rule 166 — the share of income kept as profit, as a half ring. No income, or a loss: nothing drawn. */
function marginGauge(income: string, profit: string, locale: Locale): string {
  const inn = Number(income), kept = Number(profit);
  if (!(inn > 0) || !(kept > 0)) return '';
  const pct = Math.min(Math.round((kept / inn) * 100), 100);
  return `<figure class="fc-gauge" dir="ltr">
    <svg class="fc-gauge-art" viewBox="0 0 120 66" role="img" aria-label="${esc(`${t(locale, 'face.books.margin')}: ${show.percent(locale, pct)}`)}">
      <path class="fc-gtrack" d="M10 60 A50 50 0 0 1 110 60" pathLength="100"/>
      <path class="fc-gval" d="M10 60 A50 50 0 0 1 110 60" pathLength="100" stroke-dasharray="${pct} 100"/>
    </svg>
    <figcaption><span class="fc-gn">${esc(show.percent(locale, pct))}</span><span class="fc-gl">${esc(t(locale, 'face.books.margin'))}</span></figcaption>
  </figure>`;
}

function booksCard(b: SplitBooks, locale: Locale): string {
  const money = (amount: string): string => booksMoney(locale, amount, b.currency);
  const down = b.profit.startsWith('-');
  // The text pass (2026-11-26) — books with no year yet have no figure to show: three zeros read as a record of
  // nothing earned. "Not on record" is said instead, as on the books' own page; the door below says there is no year.
  const unset = !b.year && [b.moneyIn, b.moneyOut, b.profit].every((amount) => Number(amount) === 0);
  const w = b.owed.worst;
  const remind = w
    ? `<form class="sp-remind" method="get" action="${w.conversationId ? conversationUrl(w.conversationId) : `/app/books/invoices/${esc(w.invoiceId)}`}"><button class="sp-btn sp-quiet" type="submit">${esc(t(locale, 'split.remind'))}</button></form>`
    : '';
  const late = w ? `<div class="sp-late">
      ${w.clientId ? face({ clientId: w.clientId, name: w.party, photo: w.photo }, 's') : face({ clientId: w.invoiceId, name: w.party }, 's')}
      <span class="sp-late-n"><bdi>${esc(w.party)}</bdi></span>
      <span>${esc(booksMoney(locale, w.owed, w.currency))}</span>
      <span class="sp-late-d">${esc(tn(locale, 'split.owed.late', w.daysLate))}</span>
      ${remind}
    </div>` : '';
  // The cleanup (2026-11-26) - nothing owed and no year yet are not drawn: each is said when there is something in it.
  const owed = b.owed.count === 0 && b.owed.otherCurrency === 0
    ? ''
    : `<p class="sp-owed">${esc(tn(locale, 'split.owed.invoices', b.owed.count))} · ${esc(money(b.owed.total))}</p>
       ${b.owed.otherCurrency > 0 ? `<p class="sp-note">${esc(tn(locale, 'split.owed.other', b.owed.otherCurrency))}</p>` : ''}
       ${b.owed.overdue > 0 ? `<p class="sp-over">${esc(tn(locale, 'split.owed.overdue', b.owed.overdue))}</p>` : ''}
       ${late}`;
  const year = b.year
    ? b.year.state === 'open'
      ? t(locale, 'split.year.open', { year: b.year.startsOn.slice(0, 4), month: show.month(locale, b.year.endsOn) })
      : t(locale, 'split.year.closed', { year: b.year.startsOn.slice(0, 4) })
    : '';
  const fig = (label: string, amount: string, cls = ''): string =>
    `<div class="fc-bfig${cls}"><p class="fc-bl">${esc(label)}</p><p class="fc-bn"><bdi>${esc(money(amount))}</bdi></p></div>`;
  const chart = unset ? '' : marginGauge(b.moneyIn, b.profit, locale) || moneyChart(b.daily ?? [], locale);
  const doors = [
    b.matched > 0 ? `<a class="sp-door" href="/app/books/bank">${signalMark('ok')}<span>${esc(tn(locale, 'split.matched', b.matched))}</span>${GO}</a>` : '',
    year ? `<a class="sp-door" href="/app/books/year-end">${solarSvg('ni', 'calendar', 22)}<span>${esc(year)}</span>${GO}</a>` : '',
  ].join('');
  return `
    <div class="fc-ctop"><h3 class="fc-ct" id="sp-books">${esc(t(locale, 'nav.books'))} <span class="dy-when">${esc(t(locale, 'split.month'))}</span></h3>${cardDoor('/app/books', t(locale, 'face.open.books'))}</div>
    <div class="fc-bmain${chart ? '' : ' is-flat'}">
      ${chart}
      <div class="sp-money">
        <h4 class="sr" id="sp-mt">${esc(t(locale, 'area1.money.title'))}</h4>
        ${unset ? `<p class="sp-inout">${esc(t(locale, 'askPicture.notOnRecord'))}</p>` : `
        <div class="fc-bfigs">
          ${fig(t(locale, 'face.books.income'), b.moneyIn)}
          ${fig(t(locale, 'face.books.expenses'), b.moneyOut)}
          ${fig(t(locale, 'face.books.profit'), b.profit, down ? ' fc-profit is-down' : ' fc-profit')}
        </div>
        <div class="sr"><p class="sp-inout"><bdi>${esc(t(locale, 'area1.money.income', { money: money(b.moneyIn) }))}</bdi></p><p class="sp-inout"><bdi>${esc(t(locale, 'area1.money.expenses', { money: money(b.moneyOut) }))}</bdi></p></div>`}
      </div>
    </div>
    ${owed || doors ? `<div class="fc-bfoot">
      ${owed ? `<div class="dy-owed" role="group" aria-labelledby="sp-ot"><h4 id="sp-ot">${esc(t(locale, 'split.owed.title'))}</h4>${owed}</div>` : ''}
      ${doors ? `<div class="fc-bdoors">${doors}</div>` : ''}
    </div>` : ''}`;
}

// ── The day ──────────────────────────────────────────────────────────────────

/** A line through its points that never dips between two of them: each span is one curve, level at both ends. */
const curve = (pts: readonly (readonly [number, number])[]): string => pts.map(([x, y], i) => {
  if (i === 0) return `M${x.toFixed(1)} ${y.toFixed(1)}`;
  const [px, py] = pts[i - 1]!;
  const mid = ((px + x) / 2).toFixed(1);
  return `C${mid} ${py.toFixed(1)} ${mid} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
}).join('');

/** The running count at the end of each hour. */
const running = (perHour: readonly number[], to: number): number[] => {
  let n = 0;
  return perHour.slice(0, to + 1).map((v) => (n += v));
};

/**
 * Rule 166, round 7 (the owner, 2026-12-11: make the chart look better) — the day or the month as columns: one a slot
 * (an hour, a day), what Nomi answered in it, the same slot before as a faint ghost behind, the slot now lit, the
 * busiest one named. Left to right in every language; past "now" only the ghosts.
 */
function columnChart(o: {
  readonly values: readonly number[]; readonly ghosts: readonly number[]; readonly now: number;
  readonly slot: (i: number) => string; readonly tickEvery: number; readonly label: string;
  readonly nowKey: string; readonly thenKey: string; readonly locale: Locale;
}): string {
  const { values, ghosts, now, slot, tickEvery, locale } = o;
  const len = Math.max(values.length, ghosts.length);
  const hi = Math.max(1, ...values.slice(0, now + 1), ...ghosts);
  let peak = -1;
  for (let i = 0; i <= now && i < values.length; i++) if ((values[i] ?? 0) > 0 && (peak < 0 || (values[i] ?? 0) > (values[peak] ?? 0))) peak = i;
  const pct = (n: number): string => `${Math.max(0, Math.min(100, (n / hi) * 100)).toFixed(1)}%`;
  const cols = Array.from({ length: len }, (_, i) => {
    const v = i <= now ? values[i] ?? 0 : 0;
    const cls = [i === now ? 'is-now' : '', i === peak ? 'is-peak' : '', i > now ? 'is-later' : ''].filter(Boolean).join(' ');
    const tip = i === peak ? `<span class="fc-peak">${esc(t(locale, 'face.chart.peak', { when: slot(i), n: show.count(locale, v) }))}</span>` : '';
    return `<li${cls ? ` class="${cls}"` : ''}><span class="fc-ghost" style="block-size:${pct(ghosts[i] ?? 0)}"></span>${v > 0 ? `<span class="fc-col" style="block-size:${pct(v)}"></span>` : ''}${tip}</li>`;
  }).join('');
  const ticks = Array.from({ length: len }, (_, i) => `<span>${i % tickEvery === 0 ? esc(slot(i)) : ''}</span>`).join('');
  return `<figure class="fc-cols" dir="ltr" role="img" aria-label="${esc(o.label)}">
    <ol style="grid-template-columns:repeat(${len}, minmax(0, 1fr))">${cols}</ol>
    <div class="fc-cticks" aria-hidden="true" style="grid-template-columns:repeat(${len}, minmax(0, 1fr))">${ticks}</div>
    <figcaption class="fc-ckeys" aria-hidden="true"><span class="fc-ckey is-now">${esc(o.nowKey)}</span><span class="fc-ckey is-then">${esc(o.thenKey)}</span></figcaption>
  </figure>`;
}

/** One headline figure: its mark, the figure, what it counts, and how it compares where there is something to compare. */
const headline = (mark: string, figure: string, label: string, delta = '', cls = ''): string =>
  `<li class="fc-fig${cls}"><span class="fc-mark">${mark}</span><span class="fc-ft"><span class="fc-n"><bdi>${esc(figure)}</bdi>${delta}</span><span class="fc-l">${esc(label)}</span></span></li>`;

/** A comparison as a small chip: the sign and the figure are seen, the sentence is read. */
const chip = (up: boolean, shown: string, said: string): string =>
  `<span class="fc-delta ${up ? 'is-up' : 'is-down'}" title="${esc(said)}"><span aria-hidden="true">${up ? '↑' : '↓'} ${esc(shown)}</span><span class="sr">${esc(said)}</span></span>`;

/** A card's door: the round arrow in its corner that opens the area's own page. */
const cardDoor = (href: string, label: string): string =>
  `<a class="fc-open" href="${esc(href)}" aria-label="${esc(label)}">${solarSvg('ni', 'arrow-right-up', 20)}</a>`;

/** One small figure on a card: what it counts over the figure. */
const mini = (label: string, figure: string): string =>
  `<div class="fc-mini"><p class="fc-ml">${esc(label)}</p><p class="fc-mn"><bdi>${esc(figure)}</bdi></p></div>`;

/**
 * The band (rule 166; the owner's comment of 2026-12-11, "a bunch of stacked cards… you can swap them"): a stack of
 * black cards, one an area — the day, sales, orders, books — each a summary of this month with a door to its page.
 * Tabs and a swipe move through them; without the page's script the tabs are links to each card.
 */
function dayBand(today: TodayData, data: SplitData, locale: Locale, ordersWaiting: number, now: Date, notes = ''): string {
  const day = data.day;
  const name = assistantName(locale);
  const answered = day ? day.today.reduce((a, b) => a + b, 0) : today.winsScope === undefined || today.winsScope === 'today' ? today.handled?.total ?? 0 : 0;
  const before = day ? running(day.yesterday, day.hour).pop() ?? 0 : 0;
  const drawn = Boolean(day && (answered > 0 || day.yesterday.some((n) => n > 0)));
  const vsYesterday = !day || !drawn || answered === before ? ''
    : chip(answered > before, show.count(locale, Math.abs(answered - before)), t(locale, answered > before ? 'face.delta.more' : 'face.delta.fewer', { n: show.count(locale, Math.abs(answered - before)) }));
  // The day's figures are today's only when the wins are today's (the quiet-day run reads a wider period).
  const tally = today.winsScope === undefined || today.winsScope === 'today' ? today.tally : undefined;
  const ordersToday = tally?.orders ?? 0;
  const wrote = day?.wrote ?? 0;
  const s = data.sales;
  // Rule 166 (0276) — sales are the conversations' orders and the connected store's own, in the workspace currency.
  const store = s.store;
  const sales = plus(s.order.value, store?.value);
  const was = plus(s.orderBefore, store?.before);
  const sold = s.order.count + (store?.count ?? 0);
  const sources = [...(s.bySource ?? []), ...(store?.bySource ?? []).map((x) => ({ channel: `shopify_${x.source}`, count: x.count, value: x.value }))]
    .sort((a, b) => (b.value ? numeralOf(b.value) : 0) - (a.value ? numeralOf(a.value) : 0) || b.count - a.count);
  const dailySales = (s.daily ?? []).map((v, i) => v + (store?.daily[i] ?? 0));
  const change = sales && was && was.currency === sales.currency && isPositive(was)
    ? Math.round(((numeralOf(sales) - numeralOf(was)) / numeralOf(was)) * 100) : null;
  const vsMonth = change === null || change === 0 ? ''
    : chip(change > 0, show.percent(locale, Math.abs(change)), t(locale, change > 0 ? 'face.delta.up' : 'face.delta.down', { n: show.percent(locale, Math.abs(change)) }));
  const salesFigure = sales ? whole(show.money(locale, sales)) : show.count(locale, sold);
  const money = (m: Money | null): string => (m ? whole(show.money(locale, m)) : '—');

  const cards: { readonly key: string; readonly tab: string; readonly html: string }[] = [];
  // Rule 166, round 5 (the owner, 2026-12-11: "a switch between today and the whole month") — the first card has two
  // sides, today's and this month's; the head's switch shows one (CSS, no script: `.fc:has(#fc-span-m:checked)`).
  const month = data.month;
  const answeredMonth = month ? month.thisMonth.reduce((a, b) => a + b, 0) : 0;
  const answeredBefore = month ? month.lastMonth.slice(0, month.day).reduce((a, b) => a + b, 0) : 0;
  const vsLastMonth = !month || answeredMonth === answeredBefore ? ''
    : chip(answeredMonth > answeredBefore, show.count(locale, Math.abs(answeredMonth - answeredBefore)), t(locale, answeredMonth > answeredBefore ? 'face.delta.more' : 'face.delta.fewer', { n: show.count(locale, Math.abs(answeredMonth - answeredBefore)) }));
  const monthDrawn = Boolean(month && (answeredMonth > 0 || month.lastMonth.some((n) => n > 0)));
  cards.push({ key: 'day', tab: `<span class="fc-sd">${esc(t(locale, 'face.tab.day'))}</span><span class="fc-sm">${esc(t(locale, 'face.span.month'))}</span>`, html: `
    <div class="fc-pane is-day">
    <div class="fc-ctop"><h3 class="fc-ct">${esc(t(locale, 'day.cap', { name }))}</h3>${cardDoor('/app/inbox', t(locale, 'face.open.day'))}</div>
    <ul class="fc-figs">
      ${headline(solarSvg('ni', 'chat-round-line', 22), show.count(locale, wrote), tn(locale, 'face.fig.wrote', wrote))}
      ${headline(copilotMark(24, 'cm'), show.count(locale, answered), t(locale, 'face.fig.answered', { name }), vsYesterday, ' is-nomi')}
      ${headline(solarSvg('ni', 'box', 22), show.count(locale, ordersToday), tn(locale, 'face.fig.orders', ordersToday))}
      ${headline(solarSvg('ni', 'banknote', 22), salesFigure, t(locale, 'face.fig.sales'), vsMonth, ' is-money')}
    </ul>
    ${drawn && day ? columnChart({ values: day.today, ghosts: day.yesterday, now: day.hour, slot: (h) => show.hourOfDay(locale, h), tickEvery: 3, label: `${t(locale, 'day.chart.label')}. ${t(locale, 'day.legend.today')}: ${show.count(locale, answered)}. ${t(locale, 'day.legend.yesterday')}: ${show.count(locale, day.yesterday.reduce((a, b) => a + b, 0))}.`, nowKey: t(locale, 'day.legend.today'), thenKey: t(locale, 'day.legend.yesterday'), locale }) : `<p class="dy-still">${esc(t(locale, 'day.still', { name }))}</p>`}
    </div>
    <div class="fc-pane is-month">
    <div class="fc-ctop"><h3 class="fc-ct">${esc(t(locale, 'face.month.cap', { name }))}</h3>${cardDoor('/app/results', t(locale, 'face.open.day'))}</div>
    <ul class="fc-figs">
      ${headline(solarSvg('ni', 'chat-round-line', 22), show.count(locale, s.asked), tn(locale, 'face.fig.wroteMonth', s.asked))}
      ${headline(copilotMark(24, 'cm'), show.count(locale, answeredMonth), t(locale, 'face.fig.answered', { name }), vsLastMonth, ' is-nomi')}
      ${headline(solarSvg('ni', 'box', 22), show.count(locale, sold), tn(locale, 'face.fig.ordersMonth', sold))}
      ${headline(solarSvg('ni', 'banknote', 22), salesFigure, t(locale, 'face.fig.sales'), vsMonth, ' is-money')}
    </ul>
    ${monthDrawn && month ? columnChart({ values: month.thisMonth, ghosts: month.lastMonth, now: month.day - 1, slot: (d) => show.date(locale, new Date(now.getTime() - (month.day - 1 - d) * 86_400_000)), tickEvery: 7, label: `${t(locale, 'face.month.chart', { name })}. ${t(locale, 'face.span.month')}: ${show.count(locale, answeredMonth)}. ${t(locale, 'face.legend.last')}: ${show.count(locale, month.lastMonth.reduce((a, b) => a + b, 0))}.`, nowKey: t(locale, 'face.span.month'), thenKey: t(locale, 'face.legend.last'), locale }) : `<p class="dy-still">${esc(t(locale, 'day.still', { name }))}</p>`}
    </div>` });

  const share = s.asked > 0 && s.buyers !== undefined ? Math.round((Math.min(s.buyers, s.asked) / s.asked) * 100) : null;
  const salesChart = sourceRing(sources, salesFigure, locale) || moneyChart(dailySales, locale, t(locale, 'face.sales.chart'));
  cards.push({ key: 'sales', tab: t(locale, 'face.tab.sales'), html: `
    <div class="fc-ctop"><h3 class="fc-ct">${esc(t(locale, 'face.fig.sales'))}</h3>${cardDoor('/app/results#sales', t(locale, 'face.open.sales'))}</div>
    <div class="fc-split${salesChart ? '' : ' is-flat'}">
      <div>
        <p class="fc-big"><bdi>${esc(salesFigure)}</bdi>${vsMonth}</p>
        ${share !== null ? `<p class="fc-csub">${esc(t(locale, 'face.sales.share', { n: show.percent(locale, share) }))}</p>` : ''}
      </div>
      ${salesChart}
    </div>
    <div class="fc-minis">
      ${mini(t(locale, 'split.stage.asked'), show.count(locale, s.asked))}
      ${mini(t(locale, 'split.stage.price'), s.price.value ? `${show.count(locale, s.price.count)} · ${money(s.price.value)}` : show.count(locale, s.price.count))}
      ${mini(t(locale, 'face.tab.orders'), show.count(locale, s.order.count))}
      ${store ? mini(t(locale, 'face.sales.store'), store.value ? `${show.count(locale, store.count)} · ${money(store.value)}` : show.count(locale, store.count)) : ''}
    </div>` });

  const chats = s.order.value;
  const average = chats && s.order.count > s.order.otherCurrency && s.order.count > 0
    ? moneyOf(divDecimal(chats.amount, fromInteger(s.order.count - s.order.otherCurrency), 2), chats.currency) : null;
  const latest = (s.latest ?? []).map((o) => `<li><a class="fc-orow" href="${o.conversationId ? conversationUrl(o.conversationId) : '/app/customers/orders'}">
      <span class="fc-och">${o.channel ? channelMark(o.channel) : solarSvg('ni', 'box', 16)}</span>
      <bdi class="fc-on">${esc(o.name ?? t(locale, 'common.buyer'))}</bdi>
      <span class="fc-ow">${esc(show.shortWhen(locale, o.at, now))}</span>
      <span class="fc-ov"><bdi>${esc(money(o.value))}</bdi></span>
    </a></li>`).join('');
  cards.push({ key: 'orders', tab: t(locale, 'face.tab.orders'), html: `
    <div class="fc-ctop"><h3 class="fc-ct">${esc(t(locale, 'face.orders.title'))}</h3>${cardDoor('/app/customers/orders', t(locale, 'face.open.orders'))}</div>
    <div class="fc-split${latest ? '' : ' is-flat'}">
      <div>
        <p class="fc-big"><bdi>${esc(show.count(locale, s.order.count))}</bdi></p>
        <p class="fc-csub">${esc(tn(locale, 'face.orders.month', s.order.count))}${chats ? ` · ${esc(money(chats))}` : ''}</p>
      </div>
      ${latest ? `<ol class="fc-orders">${latest}</ol>` : ''}
    </div>
    ${orderBars(s.dailyCount, locale)}
    <div class="fc-minis">
      ${mini(t(locale, 'face.orders.today'), show.count(locale, ordersToday))}
      ${mini(t(locale, 'face.orders.waiting'), show.count(locale, ordersWaiting))}
      ${mini(t(locale, 'face.orders.average'), money(average))}
    </div>` });

  if (data.books) cards.push({ key: 'books', tab: t(locale, 'nav.books'), html: booksCard(data.books, locale) });

  const tabs = cards.map((c, i) =>
    `<a class="fc-tab" href="#fc-c-${c.key}" role="tab" id="fc-t-${c.key}" aria-controls="fc-c-${c.key}" aria-selected="${i === 0}" data-deck-tab="${i}">${c.key === 'day' ? c.tab : esc(c.tab)}</a>`).join('');
  return `<section class="dy-band fc-band${drawn ? '' : ' is-still'}" aria-labelledby="dy-day" data-deck>
    <h2 class="sr" id="dy-day">${esc(t(locale, 'day.cap', { name }))}</h2>
    <div class="fc-tabrow"><div class="fc-tabs" role="tablist" aria-label="${esc(t(locale, 'face.tabs'))}">${tabs}</div>${notes}</div>
    <div class="fc-stack">
      <div class="fc-cards" data-deck-cards>
        ${cards.map((c, i) => `<article class="fc-card fc-c-${c.key}${c.key === 'books' ? ' sp-books' : ''}"${i === 0 ? ' data-card="front"' : ''} id="fc-c-${c.key}" role="tabpanel" aria-labelledby="fc-t-${c.key}">${c.html}</article>`).join('')}
      </div>
    </div>
  </section>`;
}

// ── Who waits ────────────────────────────────────────────────────────────────

/** One person waiting: where they wrote, who, why they wait, since when, and Reply. The whole row opens the conversation. */
function waitingRow(c: ConversationSummary, locale: Locale, now: Date, faceOf?: TodayData['needs']['faces']): string {
  const name = c.buyer ?? t(locale, 'common.buyer');
  const why = c.windowExpired && !c.orderWaiting && !c.deletionWaiting ? t(locale, 'queue.next') : rowState(c) === 'yours' ? t(locale, 'buyers.group.yours') : needsWhy(locale, c);
  const f = faceOf?.[c.conversationId];
  return `<li><a class="dy-row fc-row" href="${conversationUrl(c.conversationId)}">
    <span class="fc-who">${f ? face(f, 's') : face({ clientId: c.conversationId, name: c.buyer }, 's')}<span class="dy-ch">${c.channel ? `${channelMark(c.channel)}<span class="sr">${esc(channelName(locale, c.channel))}</span>` : ''}</span></span>
    <span class="fc-rt"><bdi class="dy-name">${esc(name)}</bdi><span class="dy-why"><bdi>${esc(why)}</bdi></span></span>
    <span class="dy-age">${c.latestAt ? esc(show.shortWhen(locale, c.latestAt, now)) : ''}</span>
    <span class="fc-pill">${esc(t(locale, c.windowExpired ? 'queue.open' : 'face.reply'))}${GO}</span>
  </a></li>`;
}

// ── What happened lately ─────────────────────────────────────────────────────

const ACT_MARK: Record<ActivityItem['kind'], () => string> = {
  order: () => solarSvg('ni', 'box', 16),
  price: () => solarSvg('ni', 'tag', 16),
  handed: () => solarSvg('ni', 'user', 16),
  answered: () => copilotMark(16, 'cm'),
  new: () => solarSvg('ni', 'chat-round-dots', 16),
};

/**
 * Rule 166 — recent activity as a timeline: when, where, who, what happened, and one door — Reply where the customer
 * waits for a person, View elsewhere. Each opens the conversation.
 */
function activityBlock(items: readonly ActivityItem[], waiting: ReadonlySet<string>, locale: Locale, now: Date): string {
  const name = assistantName(locale);
  const what = (a: ActivityItem): string => {
    const base = a.kind === 'answered' ? t(locale, 'face.act.answered', { name }) : t(locale, `face.act.${a.kind}`);
    return a.value && (a.kind === 'order' || a.kind === 'price') ? `${base} · ${whole(show.money(locale, a.value))}` : base;
  };
  const rows = items.map((a) => {
    const replies = waiting.has(a.conversationId);
    return `<li class="fc-ev is-${a.kind}${replies ? ' is-waiting' : ''}"><a href="${conversationUrl(a.conversationId)}">
      <span class="fc-dot" aria-hidden="true"></span>
      <span class="fc-evmark">${a.channel ? channelMark(a.channel) : ACT_MARK[a.kind]()}</span>
      <span class="fc-evt"><span class="fc-evwho"><bdi>${esc(a.name ?? t(locale, 'common.buyer'))}</bdi></span><span class="fc-evwhat">${ACT_MARK[a.kind]()}<bdi>${esc(what(a))}</bdi></span></span>
      <span class="fc-at">${esc(show.shortWhen(locale, a.at, now))}</span>
      <span class="fc-pill${replies ? ' is-reply' : ''}">${esc(t(locale, replies ? 'face.reply' : 'face.view'))}</span>
    </a></li>`;
  }).join('');
  return `<section class="dy-block fc-activity" aria-labelledby="fc-activity">
    <div class="sp-phead"><h2 id="fc-activity">${esc(t(locale, 'face.activity'))}</h2>${deeper('/app/inbox', t(locale, 'split.viewAll'))}</div>
    ${rows ? `<ol class="fc-line">${rows}</ol>` : `<p class="sp-note">${esc(t(locale, 'face.activity.none'))}</p>`}
  </section>`;
}

/**
 * Rule 158 — what the assistant asks of the owner, on Today now that it has no page of its own: the sent replies to
 * check (a door to them, with how many) and up to three recent questions it could not answer, each opening Knowledge
 * with the question ready to teach. Nothing waiting draws nothing.
 */
const TODAY_QUESTIONS = 3;
export function assistantWorkBlock(w: NonNullable<SplitData['assistantWork']>, locale: Locale): string {
  const checks = w.checks > 0
    ? `<a class="sp-door dy-quiet dy-checks" href="/app/assistant/review">${solarSvg('ni', 'check-circle', 22)}<span>${esc(t(locale, 'assistantArea.checks'))}</span><span class="sp-fig">${esc(show.count(locale, w.checks))}</span>${GO}</a>` : '';
  const qs = w.questions.slice(0, TODAY_QUESTIONS);
  const questions = qs.length ? `<section class="dy-block dy-teach" aria-labelledby="dy-teach">
    <div class="sp-phead"><h2 id="dy-teach">${esc(t(locale, 'assistantArea.recentQuestions'))}</h2>${deeper('/app/assistant/knowledge?view=needs-answer&amp;range=month', t(locale, 'split.viewAll'))}</div>
    <ul class="dy-qs">${qs.map((q) => `<li><a class="dy-q" href="/app/assistant/knowledge?view=needs-answer&amp;range=month&amp;teach=${esc(encodeURIComponent(q))}#teach"><bdi dir="auto" class="dy-qtext">${esc(q)}</bdi><span class="sr">${esc(t(locale, 'assistantArea.teach'))}</span>${GO}</a></li>`).join('')}</ul>
  </section>` : '';
  return checks + questions;
}

// ── Who waits ────────────────────────────────────────────────────────────────

/**
 * Jury fix C8 (DESK-27) — who waits for you, at a glance: how many and the longest wait, then the same split by channel
 * and, where more than one person works the Inbox, by who holds them. Each part opens the Inbox on that list.
 */
function waitingGlance(w: NonNullable<TodayData['waiting']>, locale: Locale, now: Date, team: boolean): string {
  if (w.total === 0) return '';
  const chip = (href: string, inner: string, n: number): string =>
    `<li><a class="sp-wchip" href="${esc(href)}">${inner}<span class="sp-fig">${esc(show.count(locale, n))}</span></a></li>`;
  const channels = w.byChannel.length > 1 ? `<ul class="sp-wchips" aria-label="${esc(t(locale, 'split.waiting.byChannel'))}">${w.byChannel.map((c) =>
    chip(`/app/inbox?filter=pending&channel=${encodeURIComponent(c.channel)}`, `${channelMark(c.channel)}<span>${esc(channelName(locale, c.channel))}</span>`, c.n)).join('')}</ul>` : '';
  const holders = team && w.byHolder.length > 0 ? `<ul class="sp-wchips" aria-label="${esc(t(locale, 'split.waiting.byPerson'))}">${w.byHolder.map((h) =>
    chip(h.holder === null ? '/app/inbox?filter=unassigned' : '/app/inbox?filter=pending',
      `<bdi>${esc(h.holder ?? t(locale, 'inbox.view.unassigned'))}</bdi>`, h.n)).join('')}</ul>` : '';
  // Under the list's own head ("N waiting for you"): the longest wait, then the splits.
  return `<div class="sp-waiting">${w.oldest ? `<p class="sp-wold">${esc(t(locale, 'split.waiting.oldest', { time: show.waited(locale, w.oldest, now) }))}</p>` : ''}${channels}${holders}</div>`;
}

/**
 * Jury fix C0/C8, widened by rule 191 (2026-12-15) — on a phone that has not installed Nomi, one card offers it:
 * the browser's own Install where it has one (Android), else "Show me how" (`/app/install`; an iPhone has no
 * Install button). Shown by the page's script only where it applies; "Not now" puts it away on that phone.
 */
const homeScreenCard = (locale: Locale): string => `<section class="sp-card sp-a2hs" data-homescreen hidden aria-labelledby="sp-a2hs">
    <h2 class="sp-cap" id="sp-a2hs">${esc(t(locale, 'install.card.title'))}</h2>
    <p>${esc(t(locale, 'install.card.body'))}</p>
    <div class="sp-acts"><button class="sp-btn" type="button" data-install-now hidden>${esc(t(locale, 'install.now'))}</button><a class="sp-btn" href="/app/install" data-install-how>${esc(t(locale, 'install.card.how'))}</a><button class="sp-btn" type="button" data-homescreen-dismiss>${esc(t(locale, 'split.a2hs.dismiss'))}</button></div>
  </section>`;

// ── The page ─────────────────────────────────────────────────────────────────

/**
 * TODAY (rule 147, the owner's approved design, 2026-12-08). A head, the day as one band, then two columns: what to do
 * (who needs you, the first reply open with Send) and how it is going (Sales, Books, Copilot).
 */
export function renderSplitToday(s: OperationsSnapshot, locale: Locale, today: TodayData, lead: string, data: SplitData, now: Date): string {
  const parts = homeParts(s, locale, today, lead);
  const decidedId = data.decision?.detail.conversationId ?? null;
  const others = today.needs.rows.filter((c) => c.conversationId !== decidedId);
  const people = others.length ? `<ul class="dy-rows">${others.map((c) => waitingRow(c, locale, now, today.needs.faces)).join('')}</ul>` : '';
  const ordersWaiting = today.needs.rows.filter((c) => c.orderWaiting).length;
  const name = assistantName(locale);
  // Every word of what is held, in Today's own sentences, first.
  const notices = `<div class="sp-notices">${parts.refusing}${parts.silenced}${parts.stopped}${parts.budget}${parts.notLive}</div>`;
  // The head is Today's own sentence of who waits (`homeParts`): the one place the count is said.
  const needsHead = today.needs.expiredCount && parts.head
    ? `<h2 id="today-now" class="tw-head">${esc(t(locale,'discover.total'))} · ${esc(show.count(locale,today.needs.total))}</h2>` : parts.head;
  const team = (today.waiting?.byHolder.some((h) => h.holder !== null) ?? false) || (today.needs.rows.some((r) => r.heldBy !== undefined && r.heldBy !== null));
  const glance = today.waiting ? waitingGlance(today.waiting, locale, now, team) : '';
  const also = glance || parts.more || people
    ? `<div class="sp-also">${decidedId && people ? `<h3 class="shop-caption">${esc(t(locale,'shop.queue'))}</h3>` : ''}${glance}${people}${parts.more ? `<div class="doors">${parts.more}</div>` : ''}</div>` : '';
  // Jury fix C8 (DESK-28) — "New message" starts one where the workspace may write first; elsewhere it is not drawn
  // (it opened the Inbox, which starts nothing).
  const newMessage = outreachShown()
    ? `<form class="sp-new" method="get" action="/app/contacts/write"><button class="sp-btn" type="submit">${esc(t(locale, 'split.new'))}</button></form>` : '';
  // Jury fix C8 (SELLER-25) — setting up comes first while there is any of it left.
  const setup = parts.startCard ? `<div class="sp-start">${parts.startCard}</div>` : parts.finishSetup ? `<div class="sp-setup">${parts.finishSetup}</div>` : '';
  const busy = today.needs.total > 0 && !!parts.finishSetup;
  const headSetup = busy ? '' : setup;
  const answered = data.day ? data.day.today.reduce((a, b) => a + b, 0) : 0;
  const said = [
    today.needs.total > 0 ? (today.needs.expiredCount ? `${t(locale,'discover.total')} · ${show.count(locale,today.needs.total)}` : tn(locale, 'day.lead.waiting', today.needs.total)) : t(locale, 'day.lead.clear'),
    answered > 0 ? tn(locale, 'day.lead.answered', answered, { name }) : '',
  ].filter(Boolean).join(' ');
  // Rule 166, round 5 (the owner, 2026-12-11) — who waits and what Nomi answered sit beside the deck's tabs as two
  // small notes: the faces of the first three who wait, then Nomi's mark with today's count.
  const firstFaces = [...(data.decision ? [data.decision.detail.conversationId] : []), ...others.map((c) => c.conversationId)].slice(0, 3)
    .map((id) => { const c = today.needs.rows.find((r) => r.conversationId === id); const f = today.needs.faces?.[id];
      return f ? face(f, 's') : face({ clientId: id, name: c?.buyer ?? null }, 's'); }).join('');
  const notes = `<ul class="fc-notes" aria-label="${esc(said)}">
    ${today.needs.total > 0
      ? `<li><a class="fc-note is-waiting" href="#today-now"><strong>${esc(t(locale,'shop.waiting'))}</strong><span class="fc-faces" aria-hidden="true">${firstFaces}</span><span>${esc((today.needs.expiredCount ? `${t(locale,'discover.total')} · ${show.count(locale,today.needs.total)}` : tn(locale, 'face.chip.waiting', today.needs.total)))}</span>${GO}</a></li>`
      : `<li><span class="fc-note is-clear">${signalMark('ok')}<span>${esc(t(locale, 'face.chip.clear'))}</span></span></li>`}
    ${answered > 0 ? `<li><span class="fc-note is-nomi">${copilotMark(18, 'cm')}<span>${esc(tn(locale, 'face.chip.answered', answered, { name }))}</span></span></li>` : ''}
  </ul>`;
  const waiting = new Set([...today.needs.rows.map((r) => r.conversationId), ...(decidedId ? [decidedId] : [])]);
  // Rule 166 — Books is a card of the band; the owner without Books gets the door that turns it on.
  const books = data.booksOffer && !data.books ? `<a class="sp-door dy-quiet fc-booksoff" href="/app/settings/books/switch">${solarSvg('ni', 'notebook-minimalistic', 22)}<span>${esc(t(locale, 'booksOn.today'))}</span>${GO}</a>` : '';
  return `<div class="sp td fc"${today.needs.total ? ' data-waiting' : ''}>
  <header class="sp-head fc-head">
    <div class="sp-headt">
      <p class="fc-date"><span class="dy-date">${esc(show.dayLong(locale, now))}</span></p>
      <div class="fc-titlerow">
        <input class="sr" type="radio" name="fc-span" id="fc-span-d" checked><input class="sr" type="radio" name="fc-span" id="fc-span-m">
        <h1 class="page fc-spanh" data-switch role="radiogroup" aria-label="${esc(t(locale, 'face.span.label'))}"><label class="fc-sw is-d" for="fc-span-d">${esc(t(locale, 'split.title'))}</label><label class="fc-sw is-m" for="fc-span-m">${esc(t(locale, 'face.span.short'))}</label></h1>${LIVE_SLOT}</div>
    </div>
    ${headSetup || newMessage ? `<div class="fc-headend">${headSetup}${newMessage}</div>` : ''}
  </header>
  <div class="dy-top">${notices}${homeScreenCard(locale)}</div>
  ${dayBand(today, data, locale, ordersWaiting, now, notes)}
  ${busy ? `<div class="shop-setup">${setup}</div>` : ''}
  <div class="dy-grid">
    <section class="dy-main"${needsHead ? ' aria-labelledby="today-now"' : ''}>
      ${needsHead}
      ${today.needs.expiredCount ? `<p class="caption muted">${esc(t(locale,'discover.groups'))}</p>` : ''}
      ${today.needs.total ? `<div class="sp-acts">
        ${(['drafts', 'personal', 'expired', 'pending'] as const).map((filter) => {
          const count = filter === 'personal' ? today.needs.personalCount : filter === 'pending' ? today.needs.total : filter === 'drafts' ? today.needs.draftCount : today.needs.expiredCount;
          return count ? `<a class="sp-btn" href="/app/inbox?filter=${filter}">${esc(t(locale, filter === 'personal' ? 'discover.action' : filter === 'pending' ? 'discover.total' : filter === 'drafts' ? 'queue.drafts' : 'discover.wait'))} · <bdi>${esc(show.count(locale, count))}</bdi></a>` : '';
        }).join('')}
      </div>` : ''}
      ${data.decision ? decisionCard(data.decision.detail, data.decision.extras, locale, now) : ''}
      ${also ? `<div class="sp-attention">${also}</div>` : ''}
      ${lead ? `<div class="dy-block today-worth">${lead}</div>` : ''}
    </section>
    <div class="dy-side">
      ${salesBlock(data.sales, ordersWaiting, locale)}
      ${data.activity ? activityBlock(data.activity, waiting, locale, now) : ''}
      ${data.assistantWork ? assistantWorkBlock(data.assistantWork, locale) : ''}
      ${data.samePerson ? `<a class="sp-door dy-quiet" href="/app/customers/same-person">${solarSvg('ni', 'user-id', 22)}<span>${esc(tn(locale, 'samePerson.today', data.samePerson))}</span>${GO}</a>` : ''}
      ${/* The cleanup (2026-11-26) - which channels send is Settings' to say; here only when sending is paused. */ ''}${
        parts.live && (s.assistantStoppedAt || s.opsSilenced) && today.sending.length > 0 ? `<div class="dy-block">${renderSending(today, locale, true)}</div>` : ''}
      ${books}
    </div>
  </div>
</div>`;
}
