import { esc, back, deeper } from './layout.js';
import { icon } from './icons.js';

/**
 * THE PATTERNS (jury fixes, thread A, item A1; `docs/architecture/UI-PATTERNS.md`). The ONE place a page takes its parts from.
 *
 * The parts that had no helper of their own until the jury fixes. Each draws exactly what its reference page drew
 * before this file existed (the reference is named in `docs/architecture/UI-PATTERNS.md`), and that page now calls it: nothing
 * about the look changed when it was written. The parts that already had one helper keep it where it was (the
 * settings page template in settingsPage.ts, the state block, the notice in flash.ts, the sidebar in sections.ts);
 * the document names each. `tests/parity/ui-patterns.test.ts` holds every helper to its reference markup.
 *
 * New pages take their parts from these helpers. A page that draws a part by hand is drift (A5 brings it back).
 */

// ── Buttons ─────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A button's kind, by what it does. `primary` is the ONE act a page exists for (graphite; one per page, the surface
 * walk holds it); `needs` is that act drawn where it waits for the owner (layout.ts `NEEDS_ACT`); `secondary` is any
 * other act; `ghost` a quiet one beside it; `danger` one that removes (it always asks first).
 * A button acts. A link that goes somewhere is a door (`deeper`, `back`), never a button.
 */
export type ButtonKind = 'primary' | 'needs' | 'secondary' | 'ghost' | 'danger';
const BUTTON_CLASS: Readonly<Record<ButtonKind, string>> = {
  primary: 'btn send', needs: 'btn send needs', secondary: 'btn', ghost: 'btn ghost', danger: 'btn danger',
};

/**
 * A button. `label` is plain words (escaped here); `attrs` is any attribute already escaped, written after `type`
 * (a name and value, an aria-label, the ask-first pair).
 * Reference: Settings › Name and identity, its Save and Cancel (`saveActs`).
 */
export const button = (o: {
  readonly kind: ButtonKind; readonly label: string;
  readonly type?: 'submit' | 'button' | 'reset'; readonly attrs?: string;
}): string =>
  `<button class="${BUTTON_CLASS[o.kind]}" type="${o.type ?? 'submit'}"${o.attrs ?? ''}>${esc(o.label)}</button>`;

// ── A plain list of rows ────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A plain list: each item one row, its words on the start side and anything after them (a mark, a figure, an act) on
 * the end side. `items` are already drawn. `muted` rows are the quiet line under the one before.
 * Reference: Settings › Billing, "What you use this month".
 */
export const plainRows = (items: readonly (string | { readonly html: string; readonly muted?: boolean })[], o: { readonly status?: boolean } = {}): string =>
  `<ul class="rows"${o.status ? ' role="status"' : ''}>${items.map((i) => typeof i === 'string'
    ? `<li class="row">${i}</li>` : `<li class="row${i.muted ? ' muted' : ''}">${i.html}</li>`).join('')}</ul>`;

// ── A number with its label ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * A figure with what it counts: the label on the start side, the figure on the end side, one per line, in a
 * description list. `value` is already drawn (a count from `values.ts`, isolated where it must be).
 * Reference: Reports (`/app/results`), "Summary" and "Activity".
 */
export const metric = (label: string, valueHtml: string, o: MetricOptions = {}): string =>
  `<div class="result-row${o.rowClass ? ` ${o.rowClass}` : ''}"><dt>${o.labelHtml ? label : esc(label)}</dt>`
  + `<dd${o.valueClass ? ` class="${o.valueClass}"` : ''}>${valueHtml}</dd>${o.afterHtml ?? ''}</div>`;
/**
 * Jury K1 — what Reports needs of the same row: a label already drawn (isolated, or a definition that opens), a value
 * cell with its own class (a figure beside the span before it), a sub-row, and a line under the value.
 */
export type MetricOptions = { readonly labelHtml?: boolean; readonly valueClass?: string; readonly rowClass?: string; readonly afterHtml?: string };
/** The list the metrics sit in. */
export const metrics = (rows: readonly string[]): string => `<dl class="result-rows">${rows.join('')}</dl>`;

// ── A status, said in a word ────────────────────────────────────────────────────────────────────────────────────────

/**
 * A state in a word, on its tone: `ok` (done, clear), `warn` (waits for someone), `bad` (failed), `owner` (the
 * owner's own), `muted` (off, not started). The word always says the state; the tone only repeats it.
 * Reference: Books › Close the year, the checklist ("Clear" / "3 waiting") and the years ("Open" / "Closed").
 */
export type StatusTone = 'ok' | 'warn' | 'bad' | 'owner' | 'muted';
export const statusPill = (tone: StatusTone, word: string): string => `<span class="pill ${tone}">${esc(word)}</span>`;

// ── A fold ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * A fold: what it holds named on its summary, the rest behind it. A fold holds only what is optional or advanced,
 * never the page's main task (A8). `body` is already drawn.
 * Reference: Settings › Channels, "Who your assistant may message", each requirement and how to meet it.
 */
export const fold = (summary: string, body: string, o: { readonly open?: boolean } = {}): string =>
  `<details class="note-fold"${o.open ? ' open' : ''}><summary>${esc(summary)}</summary>${body}</details>`;

// ═════ The six approved new patterns (jury fixes A2; master prompt §2, Q13). Each is built from the parts above and
// the shell's own styles (patternsStyle.ts adds only what places them), and is drawn on the gallery before any page
// uses it. ════════════════════════════════════════════════════════════════════════════════════════════════════════════

const bdi = (s: string): string => `<bdi>${esc(s)}</bdi>`;

/** A line chart's figures: this period against the one before, the same number of points in each. */
export type LineChart = {
  readonly now: readonly number[]; readonly nowLabel: string; readonly nowAmount: string;
  readonly then?: { readonly values: readonly number[]; readonly label: string; readonly amount: string } | undefined;
  /** What the first and last points are (two dates), drawn under the line. */
  readonly from: string; readonly to: string;
  /** A page's own report stretches it to the page's width at one height (the owner, 2026-12-09): lines keep their weight and
   *  the last point is a round cap, so nothing is drawn out of shape. Copilot's picture keeps its proportions. */
  readonly wide?: boolean | undefined;
};
/** The plot's own box, in its own units: the page scales it whole, so a mark keeps its shape at any width. */
const PLOT_BASE = { w: 640, h: 220, pad: 10, top: 18, base: 200 } as const;

/**
 * 1 · A simple line chart. Its legend says each line in words with its total, so the picture is never the only way
 * to read it (the svg itself is hidden from a screen reader). Time runs left to right on every page, Arabic included
 * (rule 85: a time chart never flips). Reference: Copilot's picture "This month against last month" (askPicture.ts),
 * which draws through it.
 */
export const lineChart = (c: LineChart): string => {
  const PLOT = PLOT_BASE;
  const then = c.then?.values ?? [];
  const n = c.then ? Math.min(c.now.length, then.length) : c.now.length;
  const top = Math.max(1, ...c.now, ...then);
  const x = (i: number): number => PLOT.pad + (n < 2 ? 0 : i * (PLOT.w - 2 * PLOT.pad) / (n - 1));
  const y = (v: number): number => PLOT.base - (v / top) * (PLOT.base - PLOT.top);
  const line = (a: readonly number[]): string => a.slice(0, n).map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const last = n - 1;
  const legend = (cls: string, label: string, amount: string): string =>
    `<li class="${cls}"><span class="ap-key" aria-hidden="true"></span><span dir="auto">${esc(label)}</span> <strong>${bdi(amount)}</strong></li>`;
  return `<div class="ap-trend">
    <ul class="ap-legend">${legend('ap-now', c.nowLabel, c.nowAmount)}${c.then ? legend('ap-then', c.then.label, c.then.amount) : ''}</ul>
    <div class="ap-plot" dir="ltr"><svg class="ap-chart" viewBox="0 0 ${PLOT.w} ${PLOT.h}"${c.wide ? ' data-wide preserveAspectRatio="none"' : ''} aria-hidden="true" focusable="false">
      ${c.then ? `<path class="ap-then-line" d="${line(then)}"/>` : ''}
      <path class="ap-area" d="${line(c.now)}L${x(last).toFixed(1)},${PLOT.base}L${x(0).toFixed(1)},${PLOT.base}Z"/>
      <path class="ap-now-line" pathLength="1" d="${line(c.now)}"/>
      ${c.wide ? `<path class="ap-end" d="M${x(last).toFixed(1)},${y(c.now[last] ?? 0).toFixed(1)}h0"/>` : `<circle class="ap-pulse" cx="${x(last).toFixed(1)}" cy="${y(c.now[last] ?? 0).toFixed(1)}" r="6"/>
      <circle class="ap-dot" cx="${x(last).toFixed(1)}" cy="${y(c.now[last] ?? 0).toFixed(1)}" r="5"/>`}
    </svg></div>
    <p class="ap-axis" dir="ltr"><span>${bdi(c.from)}</span><span>${bdi(c.to)}</span></p></div>`;
};

/**
 * 2 · Who is looking: another person of the team on the same page, by face and name, in words. `faceHtml` is drawn by
 * faces.ts (`face`, size `xs`); `words` is "{name} is looking at this" (`patterns.viewing`).
 */
export const viewingMark = (faceHtml: string, words: string): string =>
  `<p class="p-viewing" role="status">${faceHtml}<span>${esc(words)}</span></p>`;

/**
 * 3 · A side panel: help or Copilot beside the page, never over what it explains. Its heading names it; its close is
 * a door back to the page without it (no script needed). `body` is already drawn.
 */
export const sidePanel = (o: { readonly id: string; readonly title: string; readonly body: string; readonly closeHref: string; readonly closeLabel: string }): string =>
  `<aside class="p-side" id="${esc(o.id)}" aria-labelledby="${esc(o.id)}-h"><header class="p-side-head"><h2 id="${esc(o.id)}-h">${esc(o.title)}</h2>`
  + `<a class="p-side-close" href="${esc(o.closeHref)}" aria-label="${esc(o.closeLabel)}">${icon('close', 'xi')}</a></header>`
  + `<div class="p-side-body">${o.body}</div></aside>`;

/**
 * 4 · A conversation on a phone: at 720 px and narrower the conversation takes the whole screen (its head, its
 * messages, its reply box), with its own way back; wider, it is drawn where the page puts it. `inner` is the
 * conversation as the page draws it.
 */
export const fullOnPhone = (inner: string, o: { readonly backHref: string; readonly backLabel: string }): string =>
  `<div class="p-full">${back(o.backHref, o.backLabel, 'data-p-full-back')}${inner}</div>`;

/**
 * 5 · A search field with its results: a plain GET form (it works with no script), and under it each result as a
 * door with its kind beside it, or the state block's "nothing matches".
 */
export const searchWithResults = (o: {
  readonly action: string; readonly name: string; readonly label: string; readonly value: string;
  readonly results: readonly { readonly href: string; readonly label: string; readonly kind: string }[] | null;
  readonly none: string;
}): string =>
  `<form class="p-find" method="get" action="${esc(o.action)}" role="search"><label class="sr" for="p-find-q">${esc(o.label)}</label>`
  + `<input id="p-find-q" type="search" name="${esc(o.name)}" value="${esc(o.value)}" placeholder="${esc(o.label)}" autocomplete="off" dir="auto" /></form>`
  + (o.results === null ? '' : o.results.length === 0 ? `<p class="set-none muted" role="status">${esc(o.none)}</p>`
    : plainRows(o.results.map((r) => `${deeper(r.href, r.label)}<span class="muted">${esc(r.kind)}</span>`), { status: true }));

/**
 * 6 · Where a row stands, in one of three words: it needs the owner, it is done, or it is off. Built on `statusPill`
 * (the word always says it); sits at the row's end side.
 */
export type RowState = 'needs' | 'done' | 'off';
const ROW_TONE: Readonly<Record<RowState, StatusTone>> = { needs: 'warn', done: 'ok', off: 'muted' };
export const rowStatus = (state: RowState, word: string): string =>
  `<span class="p-rowstate" data-state="${state}">${statusPill(ROW_TONE[state], word)}</span>`;
