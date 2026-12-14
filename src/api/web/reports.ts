import type { Locale } from '../../core/owner/i18n/locale.js';
import { emojiMark } from './emojiMark.js';
import { messages, languageDisplay, type MessageKey } from '../../core/owner/i18n/messages.js';
import type { Money } from '../../core/types/money.js';
import type { Report, ReportPeriod, Figures, ReplyWho, Timed } from '../../db/reports.js';
import type { Satisfaction } from '../../db/surveyAsks.js';
import type { SupportReport, SupportCounts } from '../../db/supportReport.js';
import { esc, deeper } from './layout.js';
import { t, assistantName } from './say.js';
import * as show from './values.js';
import { withZone } from './zone.js';
import { flashBanner, type Flash } from './flash.js';
import { lineChart, metric, metrics } from './patterns.js';
import { channelName } from './inbox.js';
import { sourceText } from './knowledge-insights.js';
import { dateFormat, numberFormat } from '../../core/owner/intl.js';

/**
 * Jury fixes K1–K4 (2026-12-07) — THE ONE REPORTS PAGE. One period at the top (Today, This week, This month, or an
 * earlier month), then four sections over it: at a glance, the assistant's work ("is it worth paying for?"), the desk,
 * and sales. Every figure has the span before it beside it ("Before: 9"), in words, never an arrow or a colour alone.
 * The two charts are the approved line chart (Q13), each with its legend in words.
 *
 * The three questions (master prompt §2): what is this page — "Reports" and the period; what is my state — the
 * figures against the span before; what do I do next — teach the questions it could not answer, open what waits.
 */

const BASE = '/app/results';
const words = (text: string): string => `<bdi>${esc(text)}</bdi>`;

export type ReportPageOptions = {
  /** Rule 181 — the Support part: the span's cases by how they ended, on every channel or one. Absent: not drawn. */
  readonly support?: SupportReport;
  /** The owner: invoices and the minutes form are drawn. A colleague sees neither. */
  readonly owner: boolean;
  /** J7 (rule 138) — who answered what, person by person: the owner and a team lead. Absent: as `owner`. */
  readonly team?: boolean;
  readonly flash: Flash | null;
  /** Getting started is complete (an empty period offers a door to it while it is not). */
  readonly setupDone: boolean;
  /** The ad spend card, drawn by its own route helper in the ad account's own months (or ''). */
  readonly adSpend: string;
};

/** A duration as a person says it: under a minute, minutes and hours, or days and hours. */
export function duration(locale: Locale, seconds: number): string {
  if (seconds < 60) return t(locale, 'monthReport.duration.underMinute');
  if (seconds < 48 * 3600) return show.timeLeft(locale, seconds * 1000);
  const hours = Math.floor(seconds / 3600);
  const tag = locale === 'ar' ? 'ar-u-nu-latn' : locale;
  const unit = (n: number, kind: 'day' | 'hour') => numberFormat(tag, { style: 'unit', unit: kind, unitDisplay: 'long' }).format(n);
  return show.isolate(locale, new Intl.ListFormat(tag, { type: 'unit', style: 'long' }).format([
    unit(Math.floor(hours / 24), 'day'), ...(hours % 24 ? [unit(hours % 24, 'hour')] : []),
  ]));
}

const plural = (locale: Locale, base: string, n: number, params: Record<string, string | number> = {}): string =>
  t(locale, `${base}.${n === 1 ? 'one' : 'other'}` as MessageKey, { n: show.count(locale, n), ...params });

/** The span a period's tab names, and the span before it. */
const periodHref = (p: ReportPeriod): string => p === 'month' ? BASE : `${BASE}?period=${encodeURIComponent(p)}`;

export function renderReport(r: Report, locale: Locale, o: ReportPageOptions): string {
  const say = (key: MessageKey, params?: Record<string, string | number>) => t(locale, key, params);
  const name = assistantName(locale);
  const f = r.frame;
  const past = !f.running;
  const thenLabel = past ? show.month(locale, f.months[f.months.indexOf(f.period) + 1] ?? prevMonth(f.period))
    : say(`reports.then.${f.period as 'today' | 'week' | 'month'}`);
  const nowLabel = past ? show.month(locale, f.period) : say(`reports.period.${f.period as 'today' | 'week' | 'month'}`);

  // ── the period ──────────────────────────────────────────────────────────────────────────────────────────────────
  const tab = (p: 'today' | 'week' | 'month') =>
    `<a class="tab${f.period === p ? ' on' : ''}"${f.period === p ? ' aria-current="page"' : ''} href="${esc(periodHref(p))}">${esc(say(`reports.period.${p}`))}</a>`;
  const earlier = f.months.filter((m) => m !== f.current);
  const picker = earlier.length ? `<form method="get" action="${BASE}" class="mr-month-form" data-apply>
      <label for="reports-month">${words(say('reports.period.earlier'))}</label>
      <div class="mr-month-controls"><select id="reports-month" name="period">${past ? '' : '<option value="" selected>—</option>'}${earlier.map((m) =>
        `<option value="${esc(m)}"${m === f.period ? ' selected' : ''}>${esc(show.month(locale, m))}</option>`).join('')}</select>
      <button class="btn" type="submit" data-apply-btn>${words(say('verb.apply'))}</button></div></form>` : '';
  const compare = past ? say('reports.compare.past', { month: thenLabel }) : say(`reports.compare.${f.period as 'today' | 'week' | 'month'}`);
  const firstSpan = f.startedAt.getTime() > f.from.getTime()
    ? `<p class="caption muted">${words(say('monthReport.state.firstMonth', { date: withZone(f.zone, () => show.date(locale, f.startedAt)) }))}</p>` : '';
  const head = `<header class="results-header">
    <h1 class="page">${words(say('nav.reports'))}</h1>
    <div class="tabs">${tab('today')}${tab('week')}${tab('month')}</div>${picker}
    <p class="caption muted">${words(compare)}</p>${firstSpan}</header>${flashBanner(o.flash)}`;

  const n = r.now, b = r.before;
  const any = n.wrote + n.talked + n.customersAnswered + n.replies.alone + n.replies.drafted + n.replies.notSent
    + n.orders.confirmed + n.invoicesPaid.count + n.pricesGiven + n.resolution.n + n.handedToYou.length + n.held.length > 0;
  if (!any) {
    return `<div class="results-page month-report reports">${head}<section class="empty results-empty">
      <p class="muted">${emojiMark('empty.reports')}${words(say('reports.empty'))}</p>${f.running && !o.setupDone ? `<p>${deeper('/app/assistant/go-live', say('monthReport.empty.setup'))}</p>` : ''}</section>${o.adSpend}</div>`;
  }

  // ── a figure, with the span before it ───────────────────────────────────────────────────────────────────────────
  const row = (label: string, value: string, before: string | null, o2: { definition?: string; captions?: readonly string[]; subrow?: boolean; english?: boolean } = {}): string =>
    metric(o2.definition ? `<details class="mr-def"><summary>${words(label)}</summary><p>${words(o2.definition)}</p></details>` : words(label),
      before === null ? esc(value) : `<span>${esc(value)}</span><span class="caption muted">${esc(say('reports.before', { value: before }))}</span>`, {
        labelHtml: true,
        ...(before === null ? {} : { valueClass: 'mr-amounts' }),
        ...(o2.subrow ? { rowClass: 'mr-subrow' } : {}),
        ...(o2.captions?.length ? { afterHtml: `<dd class="mr-definition caption muted">${o2.captions.map((c) => `<p>${words(c)}</p>`).join('')}</dd>` } : {}),
      });
  const count = (x: number) => show.count(locale, x);
  const counted = (label: string, now: number, before: number, definition?: string) => row(label, count(now), count(before), definition ? { definition } : {});
  const list = (rows: string) => metrics([rows]);
  const section = (id: string, title: string, body: string) =>
    `<section class="results-section" id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${words(title)}</h2>${body}</section>`;
  const sub = (title: string, body: string) => `<h3 class="sub">${words(title)}</h3>${body}`;
  const para = (text: string) => `<p class="caption muted">${words(text)}</p>`;
  const time = (s: number | null) => s === null ? '—' : duration(locale, s);
  // One amount per currency, each on its own line under one label: never two currencies added together.
  const moneyRow = (key: MessageKey, totals: readonly Money[]) => totals.length
    ? metric(words(say(key)), totals.map((m) => `<span>${esc(show.money(locale, m))}</span>`).join(''), { labelHtml: true, valueClass: 'mr-amounts' }) : '';
  const axis = (d: Date) => withZone(f.zone, () => f.unit === 'hour' ? show.time(locale, d) : show.date(locale, d));
  const chart = (title: string, now: readonly number[], then: readonly number[], amounts: [string, string], definition?: string) => now.length < 2 ? '' :
    sub(title, (definition ? para(definition) : '') + lineChart({
      now, nowLabel, nowAmount: amounts[0],
      ...(then.length >= 2 ? { then: { values: then, label: thenLabel, amount: amounts[1] } } : {}),
      from: axis(f.steps[0]!), to: axis(f.steps[f.steps.length - 1]!), wide: true,
    }));
  const medianRow = (label: string, x: Figures['firstReply'], y: Figures['firstReply']) => x.medianSeconds === null
    ? para(say('reports.median.none')) + (x.waiting ? para(plural(locale, 'reports.median.waiting', x.waiting)) : '')
    : list(row(label, time(x.medianSeconds), time(y.medianSeconds), {
      definition: say('reports.def.median'),
      captions: [plural(locale, 'monthReport.median.from', x.measured), ...(x.waiting ? [plural(locale, 'reports.median.waiting', x.waiting)] : [])],
    }));

  // ── at a glance ─────────────────────────────────────────────────────────────────────────────────────────────────
  const alone = (x: Figures) => say('reports.alone.of', { alone: count(x.alone), wrote: count(x.wrote) });
  const overview = section('overview', say('reports.section.overview'),
    chart(say('reports.chart.wrote'), r.trend.now, r.trend.then, [count(n.wrote), count(b.wrote)])
    + list(counted(say('reports.n.wrote'), n.wrote, b.wrote)
      + row(say('reports.n.alone', { name }), alone(n), alone(b), { definition: say('reports.def.alone', { name }) })
      + counted(say('monthReport.n.answered'), n.customersAnswered, b.customersAnswered, say('monthReport.def.answered', { name })))
    + medianRow(say('monthReport.median.label'), n.firstReply, b.firstReply));

  // ── support (rule 181) ──────────────────────────────────────────────────────────────────────────────────────────
  const support = o.support ? supportSection(o.support) : '';
  function supportSection(sp: SupportReport): string {
    const href = (channel: string | null) => `${f.period === 'month' ? BASE : `${BASE}?period=${encodeURIComponent(f.period)}`}${channel === null ? ''
      : `${f.period === 'month' ? '?' : '&'}channel=${encodeURIComponent(channel)}`}#support`;
    const pick = (channel: string | null, label: string) => `<a class="tab${sp.channel === channel ? ' on' : ''}"${sp.channel === channel ? ' aria-current="true"' : ''} href="${esc(href(channel))}">${words(label)}</a>`;
    const chooser = sp.channels.length > 1 ? `<nav class="tabs mr-channels" aria-label="${esc(say('support.channels'))}">${pick(null, say('support.channel.all'))}${sp.channels.map((c) => pick(c, channelName(locale, c))).join('')}</nav>` : '';
    const lede = para(say('support.lede'));
    if (sp.now.cases === 0) return section('support', say('support.h'), chooser + para(say('support.none')));
    const of = (x: SupportCounts) => say('reports.alone.of', { alone: count(x.solvedAlone), wrote: count(x.cases) });
    const cases = list(row(say('support.n.solved', { name }), of(sp.now), of(sp.before), { definition: say('support.def.solved', { name }) })
      + counted(say('support.n.handed'), sp.now.handed, sp.before.handed, say('support.def.handed'))
      + counted(say('support.n.unanswered'), sp.now.unanswered, sp.before.unanswered, say('support.def.unanswered'))
      + counted(say('support.n.open'), sp.now.open, sp.before.open, say('support.def.open')));
    const firstRow = (label: string, x: { n: number; medianSeconds: number | null }) => x.medianSeconds === null ? ''
      : row(label, time(x.medianSeconds), null, { captions: [plural(locale, 'monthReport.median.from', x.n)] });
    const firsts = firstRow(say('support.first.assistant', { name }), sp.firstAnswer.assistant) + firstRow(say('support.first.team'), sp.firstAnswer.team);
    const topics = sp.topics.length ? list(sp.topics.map((x) => metric(emojiMark(`topic.${x.topic}`) + words(say(`support.topic.${x.topic}`)), esc(count(x.n)), { labelHtml: true })).join('')) : para(say('reports.none'));
    const orders = list(row(say('support.orders'), count(sp.orders.n), null) + moneyRow('monthReport.orders.value', sp.orders.totals));
    return section('support', say('support.h'), chooser + lede + cases
      + (firsts ? sub(say('support.first'), list(firsts)) : '')
      + sub(say('support.topics'), topics)
      + orders);
  }

  // ── the assistant's work (K2) ───────────────────────────────────────────────────────────────────────────────────
  const capital = (s: string) => s.charAt(0).toLocaleUpperCase(locale) + s.slice(1);
  const handedTotal = (x: Figures) => x.handedToYou.reduce((sum, h) => sum + h.n, 0);
  const handedBefore = new Map(b.handedToYou.map((h) => [h.reason, h.n]));
  const known = (reason: string) => Object.hasOwn(messages.en, `takeover.reason.${reason}`);
  const handed = list(counted(say('monthReport.n.handed'), handedTotal(n), handedTotal(b), say('monthReport.def.handed', { name }))
    + [...n.handedToYou].sort((x, y) => Number(known(y.reason)) - Number(known(x.reason)) || y.n - x.n).map((h) =>
      row(known(h.reason) ? capital(say(`takeover.reason.${h.reason}` as MessageKey)) : say('monthReport.handed.other'),
        count(h.n), count(handedBefore.get(h.reason) ?? 0), { subrow: true })).join(''))
    + (handedTotal(n) === 0 ? para(say('reports.handed.none', { name })) : '');
  const heldTotal = (x: Figures) => x.held.reduce((sum, h) => sum + h.n, 0);
  const heldBefore = new Map(b.held.map((h) => [h.reason, h.n]));
  const held = list(counted(say('reports.n.held'), heldTotal(n), heldTotal(b), say('reports.def.held'))
    + n.held.map((h) => row(say(`reports.held.${h.reason}`), count(h.n), count(heldBefore.get(h.reason) ?? 0), { subrow: true })).join(''))
    + (heldTotal(n) === 0 ? para(say('reports.held.none')) : '');
  const split = (rows: readonly { label: string; n: number }[]) => rows.length
    ? list(rows.map((x) => row(x.label, count(x.n), null)).join('')) : para(say('reports.none'));
  const gaps = r.assistant.gaps.length ? `<ul class="reqs">${r.assistant.gaps.map((g) => {
    const teach = g.productId
      ? `/app/assistant/knowledge/products/${encodeURIComponent(g.productId)}?teach=${encodeURIComponent(g.question)}`
      : `/app/assistant/knowledge?view=needs-answer&teach=${encodeURIComponent(g.question)}#teach`;
    return `<li><span class="q">${sourceText(locale, g.question)}</span>${g.count > 1 ? ` <span class="muted">${esc(show.isolate(locale, `×${g.count}`))}</span>` : ''}
      ${deeper(esc(teach), say('knowledge.gap.teach', { name }))}</li>`;
  }).join('')}</ul>` : para(say('reports.gaps.none'));
  const estimate = r.estimate ? sub(say('monthReport.section.estimate'), (r.estimate.replies === 0 ? para(say('reports.estimate.nothing'))
    : `<p class="mr-formula">${esc(say('monthReport.estimate.formula', {
      replies: count(r.estimate.replies), minutes: count(r.estimate.minutesPerReply), hours: count(Math.round(r.estimate.minutes / 6) / 10),
    }))}</p>`) + para(say('monthReport.estimate.label', { name }))) : '';
  const minutes = o.owner ? `<details class="mr-minutes"><summary>${words(say(r.estimate ? 'monthReport.estimate.change' : 'monthReport.estimate.open'))}</summary>
    <form method="post" action="${BASE}/month/minutes" class="pform"><input type="hidden" name="period" value="${esc(f.period)}">
      <label for="reports-minutes">${words(say('monthReport.estimate.minutes'))}</label>
      <input id="reports-minutes" name="minutes" type="text" value="${r.estimate?.minutesPerReply ?? ''}" inputmode="numeric" aria-describedby="reports-minutes-hint">
      <p id="reports-minutes-hint" class="caption muted">${words(say('monthReport.estimate.hint'))}</p>
      <button class="btn send" type="submit">${words(say('monthReport.estimate.save'))}</button></form></details>` : '';
  const assistant = section('assistant', say('analytics.section.employee', { name }),
    sub(say('reports.section.replies'), list(
      counted(say('monthReport.n.alone', { name }), n.replies.alone, b.replies.alone, say('monthReport.def.alone'))
      + counted(say('monthReport.n.asWritten'), n.replies.asWritten, b.replies.asWritten, say('monthReport.def.asWritten', { name }))
      + counted(say('monthReport.n.edited'), n.replies.edited, b.replies.edited, say('monthReport.def.edited', { name }))
      + counted(say('monthReport.replies.notSent'), n.replies.notSent, b.replies.notSent, say('monthReport.def.notSent')))
      + para(say('followUp.month', { n: count(n.followUpsSent) })))
    + sub(say('reports.section.handed'), handed)
    + sub(say('reports.section.held'), held)
    + sub(say('reports.section.gaps', { name }), gaps)
    + sub(say('reports.section.channels'), split(r.assistant.channels.map((c) => ({ label: channelName(locale, c.channel), n: c.n }))))
    + sub(say('reports.section.languages'), split(r.assistant.languages.map((l) => ({
      label: l.language ? languageDisplay(locale, l.language) : say('reports.language.unknown'), n: l.n }))))
    + estimate + minutes
    + `<p>${deeper('/app/assistant/activity', say('reports.activity', { name }))}</p>`);

  // ── the desk (K4) ───────────────────────────────────────────────────────────────────────────────────────────────
  const whoLabel = (w: ReplyWho) => w.kind === 'assistant' ? name : w.kind === 'person' ? w.name
    : w.kind === 'app' ? say('reports.who.app') : say('reports.who.team');
  const timed = (x: Timed, base = 'reports.timed') => plural(locale, base, x.n, { time: time(x.medianSeconds) });
  const timedRows = (rows: readonly (Timed & { label: string })[], base?: string) => rows.length
    ? list(rows.map((x) => row(x.label, timed(x, base), null)).join('')) : para(say('reports.none'));
  const hourLabel = (h: number) => dateFormat(locale === 'ar' ? 'ar-u-nu-latn' : locale, { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2026, 0, 1, h)));
  const hours = r.desk.byHour;
  const busiest = hours.reduce((best, x, h) => x.n > (hours[best]?.n ?? 0) ? h : best, 0);
  const slowest = hours.reduce((worst, x, h) => (x.medianSeconds ?? -1) > (hours[worst]?.medianSeconds ?? -1) ? h : worst, 0);
  const hourRows = (hours[busiest]?.n ?? 0) > 0 ? list(
    row(say('reports.hour.busiest'), say('reports.hour.value', { hour: show.isolate(locale, hourLabel(busiest)), value: plural(locale, 'reports.customers', hours[busiest]!.n) }), null)
    + (hours[slowest]?.medianSeconds != null ? row(say('reports.hour.slowest'), say('reports.hour.value', { hour: show.isolate(locale, hourLabel(slowest)), value: time(hours[slowest]!.medianSeconds) }), null) : ''))
    : para(say('reports.none'));
  const hourChart = hours.some((x) => x.n > 0) ? sub(say('reports.chart.hours'), lineChart({
    now: hours.map((x) => x.n), nowLabel, nowAmount: count(n.wrote), from: show.isolate(locale, hourLabel(0)), to: show.isolate(locale, hourLabel(23)), wide: true,
  })) : '';
  const done = n.resolution.medianSeconds === null ? para(say('reports.done.none'))
    : list(row(say('reports.n.done'), time(n.resolution.medianSeconds), time(b.resolution.medianSeconds), {
      definition: say('reports.def.done'), captions: [plural(locale, 'reports.done.from', n.resolution.n)],
    }));
  // K4 — "How did we do?" (after an order, or after a closed conversation): answered as "X of Y", and the average.
  const sat = r.desk.satisfaction;
  const rated = (x: Satisfaction) => say('reports.alone.of', { alone: count(x.answered), wrote: count(x.asked) });
  const average = (x: Satisfaction) => x.average === null ? '—' : say('reports.average', { n: show.count(locale, x.average) });
  const satisfaction = sat.now.asked + sat.then.asked === 0 ? para(say('reports.satisfaction.none'))
    : list(row(say('reports.n.rated'), rated(sat.now), rated(sat.then)) + row(say('reports.n.average'), average(sat.now), average(sat.then)));
  const desk = section('desk', say('reports.section.desk'),
    chart(say('reports.chart.waiting'), r.backlog.now, r.backlog.then,
      [count(r.backlog.now.at(-1) ?? 0), count(r.backlog.then.at(-1) ?? 0)], say('reports.def.waiting'))
    + done
    + sub(say('reports.section.byWho'), (o.team ?? o.owner) ? timedRows(r.desk.byWho.map((x) => ({ ...x, label: whoLabel(x.who) })))
      : para(say('j7.report.teamOnly')))
    + sub(say('reports.section.byChannel'), timedRows(r.desk.byChannel.map((x) => ({ ...x, label: channelName(locale, x.channel) }))))
    + sub(say('reports.section.byHour'), hourRows + hourChart)
    + sub(say('reports.section.doneByChannel'), timedRows(r.desk.resolutionByChannel.map((x) => ({ ...x, label: channelName(locale, x.channel) })), 'reports.doneTimed'))
    + sub(say('reports.section.satisfaction'), satisfaction)
    + `<p>${deeper('/app/customers/feedback', say('reports.feedback'))}</p>`);

  // ── sales ───────────────────────────────────────────────────────────────────────────────────────────────────────
  const invoices = o.owner ? (n.invoicesPaid.booksStarted
    ? counted(say('monthReport.n.invoicesPaid'), n.invoicesPaid.count, b.invoicesPaid.count, say('reports.def.invoices'))
      + moneyRow('monthReport.invoices.value', n.invoicesPaid.totals) : '') : '';
  const sales = section('sales', say('reports.section.sales'), list(
    counted(say('reports.n.talked'), n.talked, b.talked)
    + counted(say('analytics.summary.newClients'), n.newCustomers, b.newCustomers)
    + counted(say('reports.n.prices'), n.pricesGiven, b.pricesGiven)
    + counted(say('monthReport.n.orders'), n.orders.confirmed, b.orders.confirmed, say('reports.def.orders'))
    + moneyRow('monthReport.orders.value', n.orders.totals)
    + invoices) + o.adSpend);

  return `<div class="results-page month-report reports">${head}${overview}${support}${assistant}${desk}${sales}</div>`;
}

function prevMonth(month: string): string {
  const [y, m] = [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}
