/**
 * The page's width is used (the owner, 2026-12-09: "most of the informations cover only half of the page and the rest is
 * just empty"). Inside the page column the prose and form measures were 62ch and 40ch, so a form, a report or a
 * description stopped near the middle and left the right half bare. On a page they now run to the column's edge; the
 * product's dialogs, sheets and notices keep the measures they were drawn at. Forms of several short fields set them two
 * to a row, as the admin pages of the large commerce and support products do, so a form is not one long thin column.
 * Loaded last in the split sheet.
 */
import { DESIGN_TOKENS } from '../../core/owner/tokens.js';

export const WIDTH_CSS = `
.owner-shell main { --measure-prose:100%; --measure-form:100%; }
.owner-shell main :is(dialog, .toasts, [popover]) { --measure-prose:${DESIGN_TOKENS.measure.prose}; --measure-form:${DESIGN_TOKENS.measure.form}; }
.owner-shell main :is(.results-page, .setup-page, .results-header, .setup-intro, .saved-replies-intro, .copilot-panel, .state, .state-p) { max-inline-size:100%; }
.owner-shell main .help:not(dialog *) { max-inline-size:100%; }
.owner-shell main .state { box-sizing:border-box; inline-size:100%; }
.owner-shell main .settings-area .set-rows > .as-disclosure { max-inline-size:100%; }
@media (min-width:721px) {
  .owner-shell main .setrow.setrow:not(.wk-day), .owner-shell main .settings-area .set-rows .setrow.setrow:not(.wk-day) { grid-template-columns:minmax(0, 22rem) minmax(0, 1fr); column-gap:var(--space-24); }
}
.ap-chart[data-wide] { block-size:220px; }
.ap-chart[data-wide] :is(.ap-now-line, .ap-then-line, .ap-end) { vector-effect:non-scaling-stroke; }
.ap-chart[data-wide] .ap-end { fill:none; stroke:var(--color-cue); stroke-width:10; stroke-linecap:round; }
@media (max-width:720px) { .ap-chart[data-wide] { block-size:140px; } }
@media (min-width:1100px) {
  .owner-shell main form.pform:has(> label + label),
  .owner-shell main .product-add form:has(> label + label),
  .owner-shell main form.wc-form:has(> label + label) {
    display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); column-gap:var(--space-24); row-gap:var(--space-16); align-items:start; }
  .owner-shell main :is(form.pform:has(> label + label), .product-add form:has(> label + label), form.wc-form:has(> label + label)) > * { grid-column:1 / -1; }
  .owner-shell main :is(form.pform:has(> label + label), .product-add form:has(> label + label), form.wc-form:has(> label + label)) > label:has(> :is(input:not([type=checkbox], [type=radio], [type=file]), select)):not(:has(textarea)) { grid-column:auto; margin:0; }
  .owner-shell main :is(form.pform:has(> label + label), .product-add form:has(> label + label), form.wc-form:has(> label + label)) > :is(.btn, button) { justify-self:start; }
}
`;
