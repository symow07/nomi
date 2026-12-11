import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { moneyFromRow } from '../../core/types/money.js';
import { dayKey } from '../../core/owner/i18n/format.js';
import { sellsByQuantity } from '../../core/owner/sellingStyle.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { zoneOf } from '../../db/zone.js';
import { openSuggestionCount } from '../../db/persons.js';
import { decisionExtras, loadDayLine, loadSplitBooks, loadSplitSales, type DayLine, type DecisionExtras, type SplitBooks, type SplitSales } from '../../db/splitToday.js';
import { ADVISOR_MAX } from './advisor.js';
import { markSmall, copilotMark } from '../../core/owner/brand.js';
import { esc, deeper, conversationUrl, LIVE_SLOT, signalMark } from './layout.js';
import { t, tn, assistantName, outreachShown } from './say.js';
import { GO, solarSvg } from './icons.js';
import { face, faceLink } from './faces.js';
import { channelMark } from './splitInbox.js';
import { approvalChecks, channelName, loadConversationDetail, needsWhy, replyRows, rowState, productName, type ConversationDetail, type ConversationSummary } from './inbox.js';
import { homeParts, type OperationsSnapshot } from './operations.js';
import { renderSending, shortName, type TodayData } from './today.js';
import * as show from './values.js';
import { sendingMarkHere } from './sendingStatus.js';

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
  /**
   * Rule 158 (the owner, 2026-12-10) — the assistant's day-to-day work, which its own page (gone) held: the sent
   * replies it asks a person to check, and the recent questions it could not answer. Absent: not read.
   */
  readonly assistantWork?: { readonly checks: number; readonly questions: readonly string[] };
};

export async function loadSplitData(db: Db, businessId: string, opts: { readonly showBooks: boolean; readonly needs: readonly { readonly conversationId: string; readonly awaitingReview: boolean; readonly orderWaiting?: boolean }[] }, now: Date): Promise<SplitData> {
  const bid = parseBusinessId(businessId);
  if (!bid.ok) throw new Error('splitToday: no business');
  const B = bid.value;
  const first = opts.needs.find((c) => c.awaitingReview && !c.orderWaiting);
  const detail = first ? await loadConversationDetail(db, businessId, first.conversationId, now) : null;
  return withTenantTx(db, B, async (tx) => {
    const zone = await zoneOf(tx, B);
    return {
      decision: detail?.pendingDraft ? { detail, extras: await decisionExtras(tx, detail.conversationId) } : null,
      sales: await loadSplitSales(tx, B, zone, now),
      books: opts.showBooks ? await loadSplitBooks(tx, businessId, dayKey(now, zone)) : null,
      samePerson: await openSuggestionCount(tx),
      day: await loadDayLine(tx, B, zone, now),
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
  const { closing, state, foreign, how, window, statesPrice, fixes, cutSend } = approvalChecks(d, p, locale, now, to);
  const primary = cutSend ? (cutSend.clean ? { command: 'cutsend', label: cutSend.label } : null)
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
  return `<article class="sp-card sp-decide" id="approve" aria-labelledby="sp-q">
    <div class="sp-who">
      ${who ? faceLink(who, { size: 'xl', label: name }) : face({ clientId: d.conversationId, name: d.buyer }, 'xl')}
      <div class="sp-who-t">
        <a class="sp-name" href="${conversationUrl(d.conversationId)}"><bdi>${esc(name)}</bdi></a>
        ${deal || thumb ? `<p class="sp-deal">${thumbOf(thumb)}<span><bdi>${esc(deal)}</bdi></span></p>` : ''}
        <p class="sp-from">${copilotMark(16, 'cm')} ${esc(t(locale, 'card.drafted', { name: assistantName(locale) }))}${channel ? ` · ${esc(t(locale, 'card.goes', { channel }))}` : ''}</p>
      </div>
    </div>
    ${/* The cleanup (2026-11-26) - "Send them this reply?" over a Send button said it twice: it is the card's name, for a reader. */ ''}<h2 class="sp-q sr" id="sp-q">${esc(question)}</h2>
    ${closing}${state}${foreign}
    <form method="post" action="${esc(to.act)}" class="sp-form">
      <input type="hidden" name="draftId" value="${esc(p.draftId)}" />
      ${/* Jury fix C8 (DESK-6) — sent or set aside here, Today comes back with the next reply waiting. */ ''}<input type="hidden" name="next" value="today" />
      <label for="reply" class="sr">${esc(t(locale, 'card.reply'))}</label>
      ${p.ownerEdit ? `<p class="muted" role="note">${esc(t(locale, 'inbox.edit.kept'))}</p>` : ''}
      <textarea id="reply" class="sp-reply" name="edit" rows="${replyRows(p.ownerEdit ?? p.draftText)}" dir="auto" data-keep="${esc(`${d.conversationId}:edit`)}">${esc(p.ownerEdit ?? p.draftText)}</textarea>
      ${fixes}
      <div class="sp-acts">
        ${/* Jury fix D5 — an unconfirmed claim takes the strong button from Send, as on the conversation page. */ ''}${primary
          ? `<button class="sp-btn sp-send needs" type="submit" name="command" value="${primary.command}">${esc(primary.label)}</button>` : ''}
        ${cutSend ? `<button class="sp-btn" type="submit" name="command" value="send">${esc(t(locale, 'card.d5.sendAsIs'))}</button>` : ''}
        <button class="sp-btn" type="submit" formaction="${esc(to.handTo)}">${esc(t(locale, 'card.handToMe'))}</button>
      </div>
      <div class="sp-acts-more">
        <button class="sp-btn" type="submit" name="command" value="不回"
          onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'card.noReply.confirm'))}">${esc(t(locale, 'card.noReply'))}</button>
        ${window ? `<p class="sp-window">${window}</p>` : ''}
      </div>
    </form>
    ${how}
  </article>`;
}

/** A share of the widest row, drawn as one thin bar: the figure beside it says the number, the bar only how it compares. */
const bar = (share: number, tone = ''): string => {
  const w = Math.max(0, Math.min(100, Math.round(share * 100)));
  return `<progress class="dy-bar${tone ? ` ${tone}` : ''}" max="100" value="${w}" aria-hidden="true"></progress>`;
};

const stageRow = (cls: string, label: string, n: number, value: string | null, share: number, locale: Locale): string =>
  `<li class="${cls}"><span class="sp-stage">${esc(label)}</span>`
  + `<span class="sp-fig">${esc(show.count(locale, n))}</span>${value ? `<span class="sp-val">${esc(value)}</span>` : ''}${bar(share)}</li>`;

/** Sales this month: each stage a row with its count, its value where there is one, and a bar against the first. */
function salesBlock(sales: SplitSales, ordersWaiting: number, locale: Locale): string {
  const money = (m: SplitSales['price']['value']): string | null => (m ? whole(show.money(locale, m)) : null);
  // A sample is a stage of a business that sells by quantity, or of one whose customers asked for one (docs/architecture/DESIGN-SYSTEM.md).
  const sampled = sellsByQuantity(sales.kind) || sales.sample.count > 0;
  const counts = [sales.asked, sales.price.count, sales.sample.count, sales.order.count];
  const top = counts.reduce((a, b) => (b > a ? b : a), 1);
  const of = (n: number): number => n / top;
  return `<section class="dy-block sp-sales" aria-labelledby="sp-sales">
    ${/* Jury fix IA-32: a heading's "View all" opens the page with that heading's name. */ ''}<div class="sp-phead"><h2 id="sp-sales">${esc(t(locale, 'split.sales'))} <span class="dy-when">${esc(t(locale, 'split.month'))}</span></h2>${deeper('/app/results#sales', t(locale, 'split.viewAll'))}</div>
    <ol class="dy-bars">
      ${stageRow('', t(locale, 'split.stage.asked'), sales.asked, null, of(sales.asked), locale)}
      ${stageRow('', t(locale, 'split.stage.price'), sales.price.count, money(sales.price.value), of(sales.price.count), locale)}
      ${sampled ? stageRow(sales.sample.open > 0 ? 'is-waiting' : '', t(locale, 'split.stage.sample'), sales.sample.count, null, of(sales.sample.count), locale) : ''}
      ${stageRow(ordersWaiting > 0 ? 'is-waiting' : '', t(locale, 'split.stage.order'), sales.order.count, money(sales.order.value), of(sales.order.count), locale)}
    </ol>
    ${sales.price.otherCurrency > 0 ? `<p class="sp-note">${esc(t(locale, sales.price.otherCurrency === 1 ? 'area1.sales.quotesOther.one' : 'area1.sales.quotesOther.other', { n: show.count(locale, sales.price.otherCurrency) }))}</p>` : ''}
    ${sales.order.otherCurrency > 0 ? `<p class="sp-note">${esc(t(locale, sales.order.otherCurrency === 1 ? 'area1.sales.ordersOther.one' : 'area1.sales.ordersOther.other', { n: show.count(locale, sales.order.otherCurrency) }))}</p>` : ''}
  </section>`;
}


// ── Books ────────────────────────────────────────────────────────────────────

function booksBlock(b: SplitBooks, locale: Locale): string {
  const money = (amount: string): string => booksMoney(locale, amount, b.currency);
  const down = b.profit.startsWith('-');
  // The text pass (2026-11-26) — books with no year yet have no figure to show: three zeros read as a record of
  // nothing earned. "Not on record" is said instead, as on the books' own page; the door below says there is no year.
  const unset = !b.year && [b.moneyIn, b.moneyOut, b.profit].every((amount) => Number(amount) === 0);
  const inN = Math.max(0, Number(b.moneyIn)), outN = Math.max(0, Number(b.moneyOut));
  const top = Math.max(inN, outN, 1);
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
  return `<section class="dy-block sp-books" aria-labelledby="sp-books">
    <div class="sp-phead"><h2 id="sp-books">${esc(t(locale, 'nav.books'))} <span class="dy-when">${esc(t(locale, 'split.month'))}</span></h2>${deeper('/app/books', t(locale, 'split.viewAll'))}</div>
    <div class="sp-money">
      <h3 class="sr" id="sp-mt">${esc(t(locale, 'area1.money.title'))}</h3>
      ${unset ? `<p class="sp-inout">${esc(t(locale, 'askPicture.notOnRecord'))}</p>` : `
      <p class="sp-profit${down ? ' is-down' : ''}"><span class="sp-big">${esc(money(b.profit))}</span> <span>${esc(t(locale, 'split.money.profit'))}</span></p>
      <ul class="dy-bars dy-inout">
        <li><p class="sp-inout"><bdi>${esc(t(locale, 'area1.money.income', { money: money(b.moneyIn) }))}</bdi></p>${bar(inN / top, 'is-ink')}</li>
        <li><p class="sp-inout"><bdi>${esc(t(locale, 'area1.money.expenses', { money: money(b.moneyOut) }))}</bdi></p>${bar(outN / top, 'is-soft')}</li>
      </ul>`}
    </div>
    ${owed ? `<div class="dy-owed" role="group" aria-labelledby="sp-ot">
      <h3 id="sp-ot">${esc(t(locale, 'split.owed.title'))}</h3>
      ${owed}
    </div>` : ''}
    ${b.matched > 0 ? `<a class="sp-door" href="/app/books/bank">${signalMark('ok')}<span>${esc(tn(locale, 'split.matched', b.matched))}</span>${GO}</a>` : ''}
    ${year ? `<a class="sp-door" href="/app/books/year-end">${solarSvg('ni', 'calendar', 22)}<span>${esc(year)}</span>${GO}</a>` : ''}
  </section>`;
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
 * The day as one line (rule 147): conversations the assistant answered, counted up through the day, today against
 * yesterday, with a ring at each hour in which one was handed to a person. Time runs left to right in every language:
 * a time chart never flips.
 */
function dayChart(day: DayLine, locale: Locale): string {
  const W = 720, H = 168, L = 8, R = 8, T = 14, B = 26;
  const now = running(day.today, day.hour), then = running(day.yesterday, 23);
  const hi = Math.max(now[now.length - 1] ?? 0, then[23] ?? 0, 1);
  const x = (h: number): number => L + ((h + 1) * (W - L - R)) / 24;
  const y = (v: number): number => H - B - (v * (H - T - B)) / hi;
  const line = (values: readonly number[]): string => curve([[L, y(0)], ...values.map((v, h): [number, number] => [x(h), y(v)])]);
  const nowLine = line(now), thenLine = line(then);
  const endX = x(day.hour), endY = y(now[now.length - 1] ?? 0);
  const rings = day.handed.map((n, h) => (n > 0 && h <= day.hour
    ? `<circle class="dy-ring" cx="${x(h).toFixed(1)}" cy="${y(now[h] ?? 0).toFixed(1)}" r="5"><title>${esc(`${show.hourOfDay(locale, h)} · ${t(locale, 'day.legend.handed')}: ${show.count(locale, n)}`)}</title></circle>` : '')).join('');
  const ticks = [0, 6, 12, 18].map((h) =>
    `<text class="dy-tick" x="${(L + (h * (W - L - R)) / 24).toFixed(1)}" y="${H - 6}">${esc(show.hourOfDay(locale, h))}</text>`).join('');
  const label = `${t(locale, 'day.chart.label')}. ${t(locale, 'day.legend.today')}: ${show.count(locale, now[now.length - 1] ?? 0)}. ${t(locale, 'day.legend.yesterday')}: ${show.count(locale, then[23] ?? 0)}.`;
  const anyHanded = day.handed.some((n, h) => n > 0 && h <= day.hour);
  return `<figure class="dy-chart" dir="ltr">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
      <line class="dy-base" x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}"/>
      <path class="dy-then" d="${thenLine}"/>
      <path class="dy-area" d="${nowLine}L${endX.toFixed(1)} ${H - B}L${L} ${H - B}Z"/>
      <path class="dy-now" d="${nowLine}" pathLength="1"/>
      ${rings}
      <circle class="dy-end" cx="${endX.toFixed(1)}" cy="${endY.toFixed(1)}" r="4.5"/>
      ${ticks}
    </svg>
    <figcaption class="dy-legend" dir="${show.rtl(locale) ? 'rtl' : 'ltr'}">
      <span class="dy-key is-now">${esc(t(locale, 'day.legend.today'))}</span>
      <span class="dy-key is-then">${esc(t(locale, 'day.legend.yesterday'))}</span>
      ${anyHanded ? `<span class="dy-key is-ring">${esc(t(locale, 'day.legend.handed'))}</span>` : ''}
    </figcaption>
  </figure>`;
}

/** The band: what the assistant did today, as one figure and one line. */
function dayBand(today: TodayData, day: DayLine | undefined, locale: Locale): string {
  const name = assistantName(locale);
  const answered = day ? day.today.reduce((a, b) => a + b, 0) : today.winsScope === undefined || today.winsScope === 'today' ? today.handled?.total ?? 0 : 0;
  const before = day ? running(day.yesterday, day.hour).pop() ?? 0 : 0;
  const drawn = Boolean(day && (answered > 0 || day.yesterday.some((n) => n > 0)));
  const delta = !day || !drawn ? '' : answered > before ? t(locale, 'day.more', { n: show.count(locale, answered - before) })
    : answered < before ? t(locale, 'day.fewer', { n: show.count(locale, before - answered) }) : t(locale, 'day.same');
  // The day's three figures are today's only when the wins are today's (the quiet-day run reads a wider period).
  const tally = today.winsScope === undefined || today.winsScope === 'today' ? today.tally : undefined;
  const facts = tally ? ([['orders', tally.orders], ['quotes', tally.quotes], ['late', tally.afterHours]] as const).filter(([, n]) => n > 0)
    .map(([k, n]) => `<span><bdi>${esc(show.count(locale, n))}</bdi> ${esc(tn(locale, `today.tally.${k}`, n))}</span>`).join('') : '';
  return `<section class="dy-band${drawn ? '' : ' is-still'}" aria-labelledby="dy-day">
    <div class="dy-sum">
      <h2 class="dy-cap" id="dy-day">${esc(t(locale, 'day.cap', { name }))}</h2>
      <p class="dy-figure"><bdi>${esc(show.count(locale, answered))}</bdi></p>
      <p class="dy-what">${esc(tn(locale, 'day.answered', answered))}${day && day.wrote > 0 ? `<span class="dy-of">${esc(tn(locale, 'day.wrote', day.wrote))}</span>` : ''}</p>
      ${delta ? `<p class="dy-delta">${esc(delta)}</p>` : ''}
      ${facts ? `<p class="dy-facts">${facts}</p>` : ''}
    </div>
    ${drawn && day ? dayChart(day, locale) : `<p class="dy-still">${esc(t(locale, 'day.still', { name }))}</p>`}
  </section>`;
}

// ── Who waits ────────────────────────────────────────────────────────────────

/** One person waiting: where they wrote, who, why they wait, and since when. The whole row opens the conversation. */
function waitingRow(c: ConversationSummary, locale: Locale, now: Date): string {
  const name = c.buyer ?? t(locale, 'common.buyer');
  const why = rowState(c) === 'yours' ? t(locale, 'buyers.group.yours') : needsWhy(locale, c);
  return `<li><a class="dy-row" href="${conversationUrl(c.conversationId)}">
    <span class="dy-ch">${c.channel ? `${channelMark(c.channel)}<span class="sr">${esc(channelName(locale, c.channel))}</span>` : ''}</span>
    <bdi class="dy-name">${esc(name)}</bdi>
    <span class="dy-why"><bdi>${esc(why)}</bdi></span>
    <span class="dy-age">${c.latestAt ? esc(show.shortWhen(locale, c.latestAt, now)) : ''}</span>
    ${GO}
  </a></li>`;
}

/** Copilot, where the day is read: one question box and two questions to start from. They post to the one Copilot. */
function copilotBlock(locale: Locale): string {
  const starters = (['advisor.example.1', 'advisor.example.2'] as const).map((k) =>
    `<form method="post" action="/app/advisor"><input type="hidden" name="q" value="${esc(t(locale, k))}"><input type="hidden" name="known" value="${esc(k)}"><button class="dy-starter" type="submit">${esc(t(locale, k))}</button></form>`).join('');
  return `<section class="dy-block dy-copilot" aria-labelledby="dy-copilot">
    <div class="sp-phead"><h2 id="dy-copilot">${esc(t(locale, 'nav.advisor'))}</h2>${deeper('/app/assistant/ask', t(locale, 'split.viewAll'))}</div>
    <form method="post" action="/app/advisor" class="dy-ask">
      <label class="sr" for="dy-q">${esc(t(locale, 'advisor.label'))}</label>
      ${copilotMark(20, 'ni cm')}
      <input id="dy-q" class="bare" name="q" type="text" dir="auto" maxlength="${ADVISOR_MAX}" required autocomplete="off" placeholder="${esc(t(locale, 'day.ask'))}">
      <button class="sp-btn sp-send" type="submit">${esc(t(locale, 'advisor.ask'))}</button>
    </form>
    <div class="dy-starters">${starters}</div>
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

/** Jury fix C0/C8 — the iPhone's one extra step for alerts, shown by the page's script only where it applies. */
const homeScreenCard = (locale: Locale): string => `<section class="sp-card sp-a2hs" data-homescreen hidden aria-labelledby="sp-a2hs">
    <h2 class="sp-cap" id="sp-a2hs">${esc(t(locale, 'split.a2hs.title'))}</h2>
    <p>${esc(t(locale, 'alerts.phone.iphone'))}</p>
    <div class="sp-acts"><a class="sp-btn" href="/app/settings/alerts">${esc(t(locale, 'split.a2hs.go'))}</a><button class="sp-btn" type="button" data-homescreen-dismiss>${esc(t(locale, 'split.a2hs.dismiss'))}</button></div>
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
  const people = others.length ? `<ul class="dy-rows">${others.map((c) => waitingRow(c, locale, now)).join('')}</ul>` : '';
  const ordersWaiting = today.needs.rows.filter((c) => c.orderWaiting).length;
  const name = assistantName(locale);
  // Every word of what is held, in Today's own sentences, first.
  const notices = `<div class="sp-notices">${parts.refusing}${parts.silenced}${parts.stopped}${parts.budget}${parts.notLive}</div>`;
  // The head is Today's own sentence of who waits (`homeParts`): the one place the count is said.
  const needsHead = parts.head;
  const team = (today.waiting?.byHolder.some((h) => h.holder !== null) ?? false) || (today.needs.rows.some((r) => r.heldBy !== undefined && r.heldBy !== null));
  const glance = today.waiting ? waitingGlance(today.waiting, locale, now, team) : '';
  const also = glance || parts.more || people
    ? `<div class="sp-also">${glance}${people}${parts.more ? `<div class="doors">${parts.more}</div>` : ''}</div>` : '';
  // Jury fix C8 (DESK-28) — "New message" starts one where the workspace may write first; elsewhere it is not drawn
  // (it opened the Inbox, which starts nothing).
  const newMessage = outreachShown()
    ? `<form class="sp-new" method="get" action="/app/contacts/write"><button class="sp-btn" type="submit">${esc(t(locale, 'split.new'))}</button></form>` : '';
  // Jury fix C8 (SELLER-25) — setting up comes first while there is any of it left.
  const setup = parts.startCard ? `<div class="sp-start">${parts.startCard}</div>` : parts.finishSetup ? `<div class="sp-setup">${parts.finishSetup}</div>` : '';
  const answered = data.day ? data.day.today.reduce((a, b) => a + b, 0) : 0;
  const said = [
    today.needs.total > 0 ? tn(locale, 'day.lead.waiting', today.needs.total) : t(locale, 'day.lead.clear'),
    answered > 0 ? tn(locale, 'day.lead.answered', answered, { name }) : '',
  ].filter(Boolean).join(' ');
  return `<div class="sp td">
  <header class="sp-head">
    <span class="sp-headmark">${markSmall(32, null)}</span>
    <div class="sp-headt"><h1 class="page">${esc(t(locale, 'split.title'))}</h1>${sendingMarkHere(locale)}${LIVE_SLOT}</div>
    ${newMessage}
  </header>
  <p class="dy-lead"><span class="dy-date">${esc(show.dayLong(locale, now))}</span> <span>${esc(said)}</span></p>
  ${setup}
  <div class="dy-top">${notices}${homeScreenCard(locale)}</div>
  ${dayBand(today, data.day, locale)}
  <div class="dy-grid">
    <section class="dy-main"${needsHead ? ' aria-labelledby="today-now"' : ''}>
      ${needsHead}
      ${data.decision ? decisionCard(data.decision.detail, data.decision.extras, locale, now) : ''}
      ${also ? `<div class="sp-attention">${also}</div>` : ''}
    </section>
    <div class="dy-side">
      ${salesBlock(data.sales, ordersWaiting, locale)}
      ${data.books ? booksBlock(data.books, locale) : ''}
      ${data.assistantWork ? assistantWorkBlock(data.assistantWork, locale) : ''}
      ${data.samePerson ? `<a class="sp-door dy-quiet" href="/app/customers/same-person">${solarSvg('ni', 'user-id', 22)}<span>${esc(tn(locale, 'samePerson.today', data.samePerson))}</span>${GO}</a>` : ''}
      ${data.booksOffer ? `<a class="sp-door dy-quiet" href="/app/settings/books/switch">${solarSvg('ni', 'notebook-minimalistic', 22)}<span>${esc(t(locale, 'booksOn.today'))}</span>${GO}</a>` : ''}
      ${lead ? `<div class="dy-block today-worth">${lead}</div>` : ''}
      ${/* The cleanup (2026-11-26) - which channels send is Settings' to say; here only when sending is paused. */ ''}${
        parts.live && (s.assistantStoppedAt || s.opsSilenced) && today.sending.length > 0 ? `<div class="dy-block">${renderSending(today, locale, true)}</div>` : ''}
      ${copilotBlock(locale)}
    </div>
  </div>
</div>`;
}
