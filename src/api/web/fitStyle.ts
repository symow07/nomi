/**
 * Rule 170 (the owner, 2026-12-12: "where multiple letters do not fit… it's in a bunch of places. Fix it"): no word is
 * cut. A list's chosen value, a field's hint, a label and a switch's word show whole, in every language and at every
 * width. Loaded last in the split sheet, so it wins over the area sheets that sized these parts.
 */
export const FIT_CSS = `
.owner-shell select:not([multiple]) { text-overflow:ellipsis; }
.owner-shell input { text-overflow:ellipsis; }
.fbar .fbar-fields { display:flex; flex-wrap:wrap; align-items:flex-end; }
.fbar .fbar-f:not(.fbar-q) { flex:1 1 auto; min-inline-size:auto; }
.fbar .fbar-f > select { inline-size:auto; max-inline-size:none; }
@media (min-width:721px) { .fbar .fbar-f:not(.fbar-q) { flex:0 1 auto; } }
.owner-shell main form.ca-filters .fbar-fields { display:flex; flex-wrap:wrap; }
.owner-shell main form.ca-filters .fbar-fields > * { flex:1 1 auto; min-inline-size:auto; }
@media (min-width:721px) {
  .owner-shell main form.ca-filters.fbar-fold { grid-template-columns:minmax(0, 1fr); }
  .owner-shell main form.ca-filters.fbar-fold .fbar-q { max-inline-size:32rem; }
  .owner-shell main form.ca-filters .fbar-fields > * { flex:0 1 auto; }
  .owner-shell main form.ca-filters .fbar-fields select { field-sizing:content; min-inline-size:8rem; }
}
.owner-shell main form.cal-filter .fld { inline-size:auto; min-inline-size:11rem; }
.owner-shell main form.cal-filter .fld > select { inline-size:100%; max-inline-size:none; }
@media (max-width:720px) { .owner-shell main form.cal-filter .fld { inline-size:100%; } }
.tm-role > select { min-inline-size:max-content; }
.set-switch .set-state { white-space:nowrap; }
.quiet-one { flex:1 1 auto; min-inline-size:max-content; }
.quiet-one > select { max-inline-size:none; }
@media (min-width:901px) { .sb-why { white-space:normal; text-overflow:clip; } }
.fc-l { white-space:normal; overflow:visible; text-wrap:balance; }
.fc-mn { white-space:normal; overflow:visible; text-overflow:clip; }
@media (max-width:720px) {
  .owner-shell .conv-top .dhead > a.back { display:inline-flex; align-items:center; justify-content:center; inline-size:44px; min-block-size:44px; padding:0; font-size:0; }
}
`;
