import { esc } from './layout.js';

/**
 * THE PATTERNS (jury fixes, thread A, item A1; `docs/UI-PATTERNS.md`). The ONE place a page takes its parts from.
 *
 * The parts that had no helper of their own until the jury fixes. Each draws exactly what its reference page drew
 * before this file existed (the reference is named in `docs/UI-PATTERNS.md`), and that page now calls it: nothing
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
export const metric = (label: string, valueHtml: string): string =>
  `<div class="result-row"><dt>${esc(label)}</dt><dd>${valueHtml}</dd></div>`;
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
