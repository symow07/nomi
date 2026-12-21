/** Keep task links legible at phone widths, including when labels wrap. */
export const SHOP_CSS = `
.owner-shell .shop-link, .owner-shell .shop-browse { color:var(--color-cue); font-weight:550; font-size:var(--font-size-small); }
.owner-shell .shop-browse { margin-inline-start:var(--space-12); }
.owner-shell .shop-link { display:inline-flex; align-items:center; min-block-size:44px; }
.owner-shell .products-page .shop-actions, .owner-shell .products-page .phead { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-12); }
.owner-shell .products-page .shop-actions { margin-block-end:var(--space-16); }
.owner-shell .products-page .shop-actions .phead { margin:0; flex:1 1 auto; }
.owner-shell .products-page .phead h1 { margin-inline-end:auto; }
.owner-shell .products-page .pa-search.fbar > .fbar-acts { position:static; display:flex; flex-wrap:wrap; gap:var(--space-8); }
.owner-shell .products-page .pa-search .btn.find-quiet { position:static; inline-size:auto; block-size:auto; min-block-size:44px; clip-path:none; padding-inline:var(--space-16); }
.owner-shell .shop-limit { display:block; white-space:normal; margin-block-start:var(--space-8); }
.owner-shell [data-options]:not([hidden]) { display:grid; gap:var(--space-12); padding:var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-card); }
.owner-shell [data-choices] { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-12); }
.owner-shell .shop-buttons { display:flex; flex-wrap:wrap; gap:var(--space-8); }
.owner-shell .pa-choose-h { scroll-margin-block-start:calc(var(--space-48) + var(--space-32)); }
.owner-shell .shop-request { overflow-wrap:anywhere; max-block-size:10rem; overflow:auto; }
.owner-shell .shop-request strong,.owner-shell .shop-caption { display:block; font-size:var(--font-size-small); font-weight:600; margin-block:var(--space-8); }
.owner-shell .fc .shop-setup { margin:var(--space-16) var(--space-24); }
.owner-shell .fc .shop-setup .today-next { display:flex; flex-wrap:wrap; gap:var(--space-12); }
.owner-shell main .fc .shop-setup .today-next a.deeper { background:transparent; color:var(--color-cue); box-shadow:none; padding-inline:0; font-weight:500; }
.owner-shell .fc .shop-setup .sp-setup .today-next a.deeper { white-space:normal; overflow-wrap:anywhere; height:auto; min-height:44px; }
.owner-shell .fc .shop-setup .sp-setup .today-next a.deeper::before { content:none; }
.owner-shell .fc .shop-setup .sp-setup .today-next a.deeper .go { color:inherit; background:transparent; }
.owner-shell .fc .shop-setup .sp-setup { padding:0; }
.owner-shell .fc .shop-setup .sp-setup .today-next { justify-content:flex-start; border-block:1px solid var(--color-border); }
.owner-shell .fc .fc-pane.is-day .fc-fig.is-money .fc-ft { display:flex; flex-direction:column; }
.owner-shell .fc .fc-pane.is-day .fc-fig.is-money .fc-l { order:-1; font-weight:600; white-space:normal; }
.owner-shell .fc[data-waiting] .fc-note.is-waiting { background:var(--color-cue); color:var(--color-surface); min-block-size:44px; padding-inline:var(--space-12); }
.owner-shell .fc[data-waiting] .fc-note.is-waiting .go { color:inherit; }
.owner-shell .fc .fc-note { white-space:normal; overflow-wrap:anywhere; max-inline-size:100%; }
.owner-shell main .fc ul.fc-notes { mask-image:none; padding-inline-end:0; flex-wrap:wrap; overflow:visible; }
.owner-shell .fc .fc-notes li { max-inline-size:100%; }
@media(max-width:960px) {
  .owner-shell:has(.area-nav .sa-back) main [data-setup-return] { display:none; }
}
.owner-shell .customer-tools-link { display:inline-flex; align-items:center; gap:var(--space-4); max-inline-size:100%; }
.owner-shell .customer-tools-link .shop-browse { margin-inline-start:var(--space-4); }
.owner-shell .shop-sample { display:none; }
@media(max-width:720px) {
  .owner-shell .area-chooser:not([open]) .shop-sample { display:block; margin-block-start:var(--space-4); font-weight:400; font-size:var(--font-size-caption); color:var(--color-ink-secondary); white-space:normal; }

  .owner-shell main .il-page .si-row a.si-door > bdi.sp-rname { white-space:normal; overflow-wrap:anywhere; }
  .owner-shell main .il-page .si-row, .owner-shell main .il-page .si-row:not(:has(.si-why:not(.is-quiet))) { column-gap:var(--space-8); }
  .owner-shell .products-page .pa-search.fbar { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:var(--space-8); }
  .owner-shell .products-page .pa-search.fbar .fbar-acts:has(.fbar-clear) { flex-direction:column; }
  .owner-shell .fc .fc-notes .fc-faces { display:none; }
  .owner-shell .fc .fc-note.is-waiting { flex-wrap:wrap; }
  .owner-shell .fc .fc-tabrow .fc-tabs { min-inline-size:0; max-inline-size:100%; flex-wrap:wrap; }
  .owner-shell .fc .fc-tabrow .fc-tabs .fc-tab { padding-inline:var(--space-12); min-block-size:44px; display:inline-flex; align-items:center; }
  .owner-shell .fc .fc-tabrow { display:flex; flex-direction:column; align-items:stretch; }
  .owner-shell .fc .fc-tabrow ul.fc-notes { order:-1; }
  .owner-shell .fc[data-waiting] .fc-figs { row-gap:var(--space-12); }
  .owner-shell .fc[data-waiting] .fc-fig { gap:var(--space-4); }
  .owner-shell .fc .shop-setup .today-next { gap:var(--space-4); }
}
@media(max-width:359px) {
  .owner-shell main .il-page .si-row, .owner-shell main .il-page .si-row:not(:has(.si-why:not(.is-quiet))) {
    grid-template-areas:"dot face name name go" "dot face day day go" "dot face why why go" "dot face said said go";
  }
}
`;
