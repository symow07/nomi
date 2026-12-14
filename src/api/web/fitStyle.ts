/**
 * Rule 170 (the owner, 2026-12-12: "where multiple letters do not fit… it's in a bunch of places. Fix it"): no word is
 * cut. A list's chosen value, a field's hint, a label and a switch's word show whole, in every language and at every
 * width. A part that already fits keeps its look (the owner, 2026-12-12: "if it's fine, keep it fine"): on a phone
 * the filters stay two to a row and quiet hours side by side, where a long word ends in "…". Loaded last in the split sheet, so it wins over the area sheets that sized these parts.
 */
export const FIT_CSS = `
.owner-shell select:not([multiple]) { text-overflow:ellipsis; }
.owner-shell input { text-overflow:ellipsis; }
@media (min-width:721px) {
  .fbar .fbar-fields { display:flex; flex-wrap:wrap; align-items:flex-end; }
  .fbar .fbar-f:not(.fbar-q) { flex:0 1 auto; min-inline-size:auto; }
  .fbar .fbar-f > select { inline-size:auto; max-inline-size:none; }
  .owner-shell main form.ca-filters.fbar-fold { grid-template-columns:minmax(0, 1fr); }
  .owner-shell main form.ca-filters.fbar-fold .fbar-q { max-inline-size:32rem; }
  .owner-shell main form.ca-filters .fbar-fields { display:flex; flex-wrap:wrap; }
  .owner-shell main form.ca-filters .fbar-fields > * { flex:0 1 auto; min-inline-size:auto; }
  .owner-shell main form.ca-filters .fbar-fields select { field-sizing:content; min-inline-size:8rem; }
}
.owner-shell main form.cal-filter .fld { inline-size:auto; min-inline-size:11rem; }
.owner-shell main form.cal-filter .fld > select { inline-size:100%; max-inline-size:none; }
@media (max-width:720px) { .owner-shell main form.cal-filter .fld { inline-size:100%; } }
.tm-role > select { min-inline-size:max-content; }
@media (max-width:720px) {
  .owner-shell main .quiet-one > select:not(.bare):not([multiple]) { padding-inline-end:calc(var(--space-8) + 16px + var(--space-4)); background-position:right var(--space-8) center; }
  [dir="rtl"] .owner-shell main .quiet-one > select:not(.bare):not([multiple]) { background-position:left var(--space-8) center; }
}
.set-switch .set-state { white-space:nowrap; }
.fc-l { white-space:normal; overflow:visible; text-wrap:balance; }
.fc-mn { white-space:normal; overflow:visible; text-overflow:clip; }
.fc .fc-row .dy-why { white-space:normal; } .fc .fc-row .dy-why bdi { text-overflow:clip; }
.fc .fc-activity .fc-evwhat bdi { white-space:normal; text-overflow:clip; overflow:visible; }
@media (max-width:720px) {
  .owner-shell .conv-top .dhead > a.back { display:inline-flex; align-items:center; justify-content:center; inline-size:44px; min-block-size:44px; padding:0; font-size:0; }
}
`;
