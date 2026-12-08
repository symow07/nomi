import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { moneyFromRow } from '../../core/types/money.js';
import { dayKey } from '../../core/owner/i18n/format.js';
import { sellsByQuantity } from '../../core/owner/sellingStyle.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { zoneOf } from '../../db/zone.js';
import { openSuggestionCount } from '../../db/persons.js';
import { RECENT_CUSTOMERS, decisionExtras, loadSplitBooks, loadSplitSales, type DecisionExtras, type BooksEntry, type RecentCustomer, type SplitBooks, type SplitSales } from '../../db/splitToday.js';
import { markSmall } from '../../core/owner/brand.js';
import { esc, deeper, conversationUrl, LIVE_SLOT, signalMark } from './layout.js';
import { t, tn, assistantName, businessName, outreachShown } from './say.js';
import { GO, solarSvg } from './icons.js';
import { face, faceLink } from './faces.js';
import { channelMark } from './splitInbox.js';
import { approvalChecks, channelName, loadConversationDetail, replyRows, productName, type ConversationDetail } from './inbox.js';
import { homeParts, type OperationsSnapshot } from './operations.js';
import { renderSending, renderWaitingPeople, shortName, type TodayData } from './today.js';
import { workspaceZone } from './zone.js';
import * as show from './values.js';
import { sendingMarkHere } from './sendingStatus.js';

/**
 * THE SPLIT TODAY PREVIEW (2026-11-04, the owner's locked design; behind `SPLIT_TODAY=on`, on its branch, not merged).
 * Today as two panels: Sales (the decision in front of the owner, the stage strip, the recent customers) and Books (money
 * this month, what is owed, payments matched, the year). docs/DESIGN-SYSTEM.md is its design system.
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
        <p class="sp-from">${markSmall(16, null)} ${esc(t(locale, 'card.drafted', { name: assistantName(locale) }))}${channel ? ` · ${esc(t(locale, 'card.goes', { channel }))}` : ''}</p>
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

/** A stage's state, in shape as well as colour: filled when there is any, a ring when it waits or has none. */
const stageRow = (cls: string, label: string, n: number, value: string | null, locale: Locale): string =>
  `<li class="${cls}"><span class="sp-dot" aria-hidden="true"></span><span class="sp-stage">${esc(label)}</span>`
  + `<span class="sp-fig">${esc(show.count(locale, n))}</span>${value ? `<span class="sp-val">${esc(value)}</span>` : ''}</li>`;

function stageStrip(sales: SplitSales, ordersWaiting: number, locale: Locale): string {
  const done = (n: number): string => (n > 0 ? 'is-done' : '');
  const money = (m: SplitSales['price']['value']): string | null => (m ? whole(show.money(locale, m)) : null);
  // A sample is a stage of a business that sells by quantity, or of one whose customers asked for one (docs/DESIGN-SYSTEM.md).
  const sampled = sellsByQuantity(sales.kind) || sales.sample.count > 0;
  return `<section class="sp-card" aria-labelledby="sp-month">
    <h3 class="sp-cap" id="sp-month">${esc(t(locale, 'split.month'))}</h3>
    <ol class="sp-stages">
      ${stageRow(done(sales.asked), t(locale, 'split.stage.asked'), sales.asked, null, locale)}
      ${stageRow(done(sales.price.count), t(locale, 'split.stage.price'), sales.price.count, money(sales.price.value), locale)}
      ${sampled ? stageRow(sales.sample.open > 0 ? 'is-waiting' : done(sales.sample.count), t(locale, 'split.stage.sample'), sales.sample.count, null, locale) : ''}
      ${stageRow(ordersWaiting > 0 ? 'is-waiting' : done(sales.order.count), t(locale, 'split.stage.order'), sales.order.count, money(sales.order.value), locale)}
    </ol>
    ${sales.price.otherCurrency > 0 ? `<p class="sp-note">${esc(t(locale, sales.price.otherCurrency === 1 ? 'area1.sales.quotesOther.one' : 'area1.sales.quotesOther.other', { n: show.count(locale, sales.price.otherCurrency) }))}</p>` : ''}
    ${sales.order.otherCurrency > 0 ? `<p class="sp-note">${esc(t(locale, sales.order.otherCurrency === 1 ? 'area1.sales.ordersOther.one' : 'area1.sales.ordersOther.other', { n: show.count(locale, sales.order.otherCurrency) }))}</p>` : ''}
  </section>`;
}

/** How long since the last word, either way: "Today", or the days in the workspace's own calendar. */
export function quietWords(locale: Locale, lastAt: Date | null, now: Date, zone: string): string {
  if (!lastAt) return '';
  const days = Math.round((Date.parse(dayKey(now, zone)) - Date.parse(dayKey(lastAt, zone))) / 86_400_000);
  return days <= 0 ? t(locale, 'split.title') : tn(locale, 'split.days', days);
}

function recentRow(r: RecentCustomer, waiting: ReadonlySet<string>, locale: Locale, now: Date, zone: string): string {
  const name = r.name ?? t(locale, 'common.buyer');
  const isWaiting = waiting.has(r.conversationId);
  // The cleanup (2026-11-26) - "Asked" stood on every row: a stage is said once a customer is past asking.
  const chip = isWaiting
    ? `<span class="sp-chip is-waiting">${esc(t(locale, 'split.chip.waiting'))}</span>`
    : r.stage === 'asked' ? '<span class="sp-chip" aria-hidden="true"></span>'
    : `<span class="sp-chip${r.stage === 'order' ? ' is-order' : ''}">${esc(t(locale, `split.stage.${r.stage}`))}</span>`;
  const when = quietWords(locale, r.lastAt, now, zone);
  return `<li><a class="sp-row" href="${conversationUrl(r.conversationId)}">
    ${face({ clientId: r.clientId, name: r.name, photo: r.photo }, 's')}
    <bdi class="sp-rname">${esc(name)}</bdi>
    ${thumbOf(r.thumb, true)}
    ${chip}
    <span class="sp-rval">${r.value ? esc(whole(show.money(locale, r.value))) : ''}</span>
    <span class="sp-rday">${esc(when)}</span>
    ${GO}
  </a></li>`;
}

// ── Books ────────────────────────────────────────────────────────────────────

/** The year's profit, month by month: one line, in jade, the last month marked. Time runs left to right on every page: a time chart never flips right to left. */
function trendChart(b: SplitBooks, locale: Locale): string {
  // The cleanup (2026-11-26) - a year with nothing in it draws no line: a flat rule at zero is not a chart.
  if (b.trend.length < 2 || b.trend.every((p) => p.value === 0)) return '';
  const W = 160, H = 76, PAD = 5;
  const values = b.trend.map((p) => p.value);
  const lo = Math.min(0, ...values), hi = Math.max(0, ...values);
  const span = hi - lo || 1;
  const x = (i: number): number => PAD + (i * (W - 2 * PAD)) / (b.trend.length - 1);
  const y = (v: number): number => H - PAD - ((v - lo) * (H - 2 * PAD)) / span;
  const pts = b.trend.map((p, i) => `${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`);
  const line = `M${pts.join('L')}`;
  const area = `${line}L${x(b.trend.length - 1).toFixed(1)} ${y(lo).toFixed(1)}L${x(0).toFixed(1)} ${y(lo).toFixed(1)}Z`;
  const tell = (p: SplitBooks['trend'][number]): string => t(locale, 'split.trend.point', { month: show.month(locale, p.month), money: booksMoney(locale, p.value.toFixed(2), b.currency) });
  const last = b.trend[b.trend.length - 1]!;
  const hits = b.trend.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="7" fill="transparent"><title>${esc(tell(p))}</title></circle>`).join('');
  return `<figure class="sp-trend" dir="ltr"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`${t(locale, 'split.trend.label')}. ${tell(last)}`)}">
    <path class="sp-tarea" d="${area}"/>
    <path class="sp-tline" d="${line}"/>
    <circle cx="${x(b.trend.length - 1).toFixed(1)}" cy="${y(last.value).toFixed(1)}" r="3.5" class="sp-tdot"/>
    ${hits}
  </svg></figure>`;
}

/** One invoice, or money the bank received for no invoice yet, in the row Recent customers uses. Green is settled, ochre is late, the rest plain. */
function entryRow(e: BooksEntry, locale: Locale): string {
  const mood = e.status === null || e.status === 'paid' ? ' is-done' : e.status === 'overdue' ? ' is-waiting' : '';
  const word = e.status === null ? t(locale, 'split.entry.payment') : t(locale, `books.invoice.status.${e.status}` as MessageKey);
  const who = e.party ?? t(locale, 'split.entry.fromBank');
  const door = e.kind === 'invoice' ? `/app/books/invoices/${esc(e.id)}` : '/app/books/bank';
  return `<li><a class="sp-row sp-entry" href="${door}">
    ${face({ clientId: e.clientId ?? e.id, name: who, photo: e.photo }, 's')}
    <bdi class="sp-rname">${esc(who)}</bdi>
    <span class="sp-chip${mood}">${esc(word)}</span>
    <span class="sp-rval">${esc(booksMoney(locale, e.amount, e.currency))}</span>
    <span class="sp-rday">${esc(show.dayMonth(locale, e.on))}</span>
    ${GO}
  </a></li>`;
}

function booksPanel(b: SplitBooks, locale: Locale): string {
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
  // The cleanup (2026-11-26) - nothing owed and no year yet are not cards: each is drawn when there is something in it.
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
  return `<section class="sp-panel sp-books" aria-labelledby="sp-books">
    <div class="sp-phead"><h2 id="sp-books">${solarSvg('ni', 'notebook-minimalistic', 22)}${esc(t(locale, 'nav.books'))}</h2>${deeper('/app/books', t(locale, 'split.viewAll'))}</div>
    <div class="sp-sheet">
    <section class="sp-card sp-money" aria-labelledby="sp-mt">
      <h3 id="sp-mt">${esc(t(locale, 'area1.money.title'))}</h3>
      ${unset ? `<p class="sp-inout">${esc(t(locale, 'askPicture.notOnRecord'))}</p>` : `<div>
        <p class="sp-inout"><bdi>${esc(t(locale, 'area1.money.income', { money: money(b.moneyIn) }))}</bdi> · <bdi>${esc(t(locale, 'area1.money.expenses', { money: money(b.moneyOut) }))}</bdi></p>
        <p class="sp-profit${down ? ' is-down' : ''}"><span>${esc(t(locale, 'split.money.profit'))}</span> <span class="sp-big">${esc(money(b.profit))}</span></p>
      </div>
      ${trendChart(b, locale)}`}
    </section>
    ${owed ? `<section class="sp-card" aria-labelledby="sp-ot">
      <h3 id="sp-ot">${esc(t(locale, 'split.owed.title'))}</h3>
      ${owed}
    </section>` : ''}
    ${b.matched > 0 ? `<a class="sp-card sp-door" href="/app/books/bank">${signalMark('ok')}<span>${esc(tn(locale, 'split.matched', b.matched))}</span>${GO}</a>` : ''}
    ${year ? `<a class="sp-card sp-door" href="/app/books/year-end">${solarSvg('ni', 'calendar', 22)}<span>${esc(year)}</span>${GO}</a>` : ''}
    ${b.entries.length ? `<section class="sp-card sp-entries" aria-labelledby="sp-et">
      <div class="sp-phead"><h3 class="sp-cap" id="sp-et">${esc(t(locale, 'split.entries'))}</h3></div>
      <ul class="sp-rows">${b.entries.map((e) => entryRow(e, locale)).join('')}</ul>
    </section>` : ''}
    </div>
  </section>`;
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

export function renderSplitToday(s: OperationsSnapshot, locale: Locale, today: TodayData, lead: string, data: SplitData, now: Date): string {
  const parts = homeParts(s, locale, today, lead);
  const decidedId = data.decision?.detail.conversationId ?? null;
  const others = { ...today, needs: { ...today.needs, rows: today.needs.rows.filter((c) => c.conversationId !== decidedId) } };
  const people = renderWaitingPeople(others, locale);
  const waiting = new Set(today.needs.rows.filter((c) => c.needsAction || c.awaitingReview).map((c) => c.conversationId));
  const ordersWaiting = today.needs.rows.filter((c) => c.orderWaiting).length;
  const zone = workspaceZone();
  const business = businessName();
  // Every word of what is held, in Today's own sentences, first.
  const notices = `<div class="sp-notices">${parts.refusing}${parts.silenced}${parts.stopped}${parts.budget}${parts.notLive}</div>`;
  const alsoHead = data.decision
    ? people ? `<h3 class="sp-cap">${esc(t(locale, 'split.alsoWaiting'))}</h3>` : ''
    : parts.head;
  const team = (today.waiting?.byHolder.some((h) => h.holder !== null) ?? false) || (today.needs.rows.some((r) => r.heldBy !== undefined && r.heldBy !== null));
  const glance = today.waiting ? waitingGlance(today.waiting, locale, now, team) : '';
  const also = alsoHead || parts.more || people
    ? `<div class="sp-also">${alsoHead}${glance}${people}${parts.more ? `<div class="doors">${parts.more}</div>` : ''}</div>` : '';
  const showBooks = data.books !== null;
  // The customer on the decision card is not listed under it as well.
  const recent = data.sales.recent.filter((r) => r.conversationId !== decidedId).slice(0, RECENT_CUSTOMERS);
  // Jury fix C8 (DESK-28) — "New message" starts one where the workspace may write first; elsewhere it is not drawn
  // (it opened the Inbox, which starts nothing).
  const newMessage = outreachShown()
    ? `<form class="sp-new" method="get" action="/app/contacts/write"><button class="sp-btn" type="submit">${esc(t(locale, 'split.new'))}</button></form>` : '';
  // Jury fix C8 (SELLER-25) — setting up comes first while there is any of it left.
  const setup = parts.startCard ? `<div class="sp-start">${parts.startCard}</div>` : parts.finishSetup ? `<div class="sp-setup">${parts.finishSetup}</div>` : '';
  return `<div class="sp">
  <header class="sp-head">
    <span class="sp-headmark">${markSmall(32, null)}</span>
    <div class="sp-headt"><h1 class="page">${esc(t(locale, 'split.title'))}</h1>${sendingMarkHere(locale)}${LIVE_SLOT}</div>
    ${newMessage}
  </header>
  ${setup}
  <div class="sp-priority">
    ${notices}
    ${homeScreenCard(locale)}
    ${data.decision ? decisionCard(data.decision.detail, data.decision.extras, locale, now) : ''}
    ${also ? `<section class="sp-attention">${also}</section>` : ''}
  </div>
  <div class="sp-panels${showBooks ? '' : ' is-one'}">
    ${/* Jury fix IA-32: a heading's "View all" opens the page with that heading's name: Sales opens Reports' Sales, the
      recent conversations the Inbox; the Books panel's own door is the Books page (its entries have no page of one kind). */ ''}
    <section class="sp-panel sp-sales" aria-labelledby="sp-sales">
      <div class="sp-phead"><h2 id="sp-sales">${solarSvg('ni', 'chat-round', 22)}${esc(t(locale, 'split.sales'))}</h2>${deeper('/app/results#sales', t(locale, 'split.viewAll'))}</div>
      <div class="sp-sheet">
      ${stageStrip(data.sales, ordersWaiting, locale)}
      ${recent.length ? `<section class="sp-card" aria-labelledby="sp-recent">
        <div class="sp-phead"><h3 class="sp-cap" id="sp-recent">${esc(t(locale, 'split.recent'))}</h3>${deeper('/app/inbox', t(locale, 'split.viewAll'))}</div>
        <ul class="sp-rows">${recent.map((r) => recentRow(r, waiting, locale, now, zone)).join('')}</ul>
      </section>` : ''}
      ${data.samePerson ? `<a class="sp-card sp-door" href="/app/customers/same-person">${solarSvg('ni', 'user-id', 22)}<span>${esc(tn(locale, 'samePerson.today', data.samePerson))}</span>${GO}</a>` : ''}
      ${data.booksOffer ? `<a class="sp-card sp-door" href="/app/settings/books/switch">${solarSvg('ni', 'notebook-minimalistic', 22)}<span>${esc(t(locale, 'booksOn.today'))}</span>${GO}</a>` : ''}
      ${lead ? `<div class="sp-card today-worth">${lead}</div>` : ''}
      ${/* The cleanup (2026-11-26) - which channels send is Settings' to say; here only when sending is paused. */ ''}${
        parts.live && (s.assistantStoppedAt || s.opsSilenced) && today.sending.length > 0 ? `<div class="sp-card">${renderSending(today, locale, true)}</div>` : ''}
      </div>
    </section>
    ${data.books ? booksPanel(data.books, locale) : ''}
  </div>
  ${showBooks ? `<div class="sp-phonedoor">${deeper('/app/assistant/ask', t(locale, 'nav.advisor'))}</div>` : ''}
</div>`;
}
