/** The settings window shares its scale, colours and controls with the owner shell.
 * Keep the destination list in normal flow, even on narrow screens and without script. */
export const SETTINGS_LOOK = `
.owner-shell .sa-jump {
  display:flex; align-items:center; min-inline-size:0; gap:var(--space-12);
  min-block-size:44px; padding:var(--space-12); font-weight:550;
  color:var(--color-ink); text-decoration:none; border-radius:var(--radius-card); overflow-wrap:anywhere;
}
.sa-jump > svg,.sa-jump .go { flex:none; }
.sa-jump .go { margin-inline-start:auto; color:var(--color-ink-secondary); }
.owner-shell .sa-jump small { display:block; margin-block-start:var(--space-4); color:var(--color-ink-secondary); font-size:var(--font-size-small); font-weight:400; line-height:1.45; }
.owner-shell .sa-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:var(--space-12); margin-block:var(--space-24); }
.owner-shell .sa-grid .sa-jump { padding:var(--space-16); background:var(--color-surface); border:1px solid var(--color-border); }
.sa-grid .sect-ic { box-sizing:content-box; padding:var(--space-12); background:var(--color-paper); border-radius:var(--radius-card); }
.owner-shell .sa-grid .sa-jump:hover,.owner-shell .sa-grid .sa-jump:focus-visible,
.owner-shell .layout:has(.sa-content) .sect a[aria-current] { background:color-mix(in srgb,var(--color-cue) 6%,var(--color-surface)); color:var(--color-cue); }
.owner-shell .layout:has(.sa-content) .sect a[aria-current] .sect-ic { color:inherit; }
.owner-shell .sa-content .sa-menu:target,.owner-shell .sa-content .sa-jump:target { scroll-margin-block-start:var(--space-32); }
.owner-shell .sa-content .sa-menu:target .sa-menu-h { color:var(--color-cue); }
.owner-shell main .sa-content :is(.sa-menu-h,section.set-sec > .set-h:first-child,.sb .sb-head) {
  font-size:var(--font-size-title); color:var(--color-ink); font-weight:620; line-height:var(--line-height-tight);
}
.owner-shell main .sa-content :is(.sa-index-list,section.set-sec) {
  border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface);
}
.owner-shell main .sa-content #profile-form section.set-sec.set-sec { border:1px solid var(--color-border); }
.owner-shell main .sa-content #profile-form section.set-sec.set-sec,
.owner-shell main .sa-content section.set-sec { padding:var(--space-20); margin-block-start:var(--space-20); min-inline-size:0; }
.owner-shell main .sa-content :is(#questions,#kept).set-sec .sgroup { margin-block:var(--space-8) 0; }
.owner-shell main .sa-content ul.sa-index-list.sa-index-list { margin:var(--space-12) 0 0; padding:var(--space-4); }
.owner-shell main .sa-content ul.sa-index-list.sa-index-list > li > a { padding:var(--space-12); }
.owner-shell main .sa-content ul.sa-index-list.sa-index-list .sect-ic { background:var(--color-paper); color:var(--color-ink); border-radius:var(--radius-card); }
.owner-shell main .sa-content ul.sa-index-list .sa-menu-end .go { display:inline-flex; }
.owner-shell main .sa-tasks { display:block; border-radius:var(--radius-card); background:color-mix(in srgb,var(--color-cue) 6%,var(--color-surface)); margin-block-start:var(--space-16); padding:var(--space-20); }
.owner-shell main .sa-tasks > summary { display:flex; align-items:center; gap:var(--space-12); cursor:pointer; font-size:var(--font-size-field); font-weight:600; list-style:none; }
.owner-shell main .sa-tasks > summary::before,.sa-tasks > summary::-webkit-details-marker { display:none; }
.sa-down { margin-inline-start:auto; }
.sa-tasks[open] .sa-down { transform:rotate(180deg); }
.sa-total { flex:none; display:grid; place-items:center; border-radius:var(--radius-chip); block-size:44px; inline-size:44px; background:var(--color-surface); border:2px solid var(--color-cue); font-weight:650; color:var(--color-cue); }
.owner-shell main .sa-tasks section.sa-menu { margin:0; min-inline-size:0; }
.owner-shell main .sa-content .sa-tasks ul.sa-index-list.sa-index-list { flex-direction:row; flex-wrap:wrap; gap:var(--space-8); margin:var(--space-8) 0 0; padding:0; border:0; background:transparent; }
.owner-shell main .sa-tasks .sa-index-list > li { max-inline-size:100%; }
.owner-shell main .sa-content .sa-tasks ul.sa-index-list.sa-index-list > li > a { display:flex; background:var(--color-surface); border-radius:var(--radius-card); min-block-size:44px; padding:var(--space-8) var(--space-12); }
.owner-shell main .sa-content .sa-tasks ul.sa-index-list.sa-index-list > li > a:hover { color:var(--color-cue); }
.owner-shell main .sa-content .sa-tasks .sa-index-list :is(.sect-ic,.sa-menu-end,.sa-menu-desc) { display:none; }
.owner-shell main .sa-content .sa-tasks .sa-index-list .sa-menu-words > span:first-child { font-size:var(--font-size-small); }
.owner-shell .sa-content .set-save { justify-content:flex-end; gap:var(--space-12); }
.owner-shell .sa-content .set-save .btn { border-radius:var(--radius-chip); }
.owner-shell .sa-content .wk-open input[type=checkbox] {
  appearance:none; flex:none; inline-size:36px; block-size:22px; border:none; margin:0;
  padding:3px; background:var(--color-control-line); border-radius:var(--radius-chip); cursor:pointer;
}
.owner-shell .sa-content .wk-open input[type=checkbox]::before { content:""; display:block; inline-size:16px; block-size:16px; border-radius:var(--radius-chip); background:var(--color-surface); }
.owner-shell .sa-content .wk-open input[type=checkbox]:checked { background:var(--color-cue); }
.owner-shell .sa-content .wk-open input[type=checkbox]:checked::before { margin-inline-start:auto; }
.owner-shell main .sa-content .wk-copy:not([hidden]) {
  display:block; min-block-size:44px; padding:var(--space-8) var(--space-12); margin-block:var(--space-8);
  border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-paper);
  color:var(--color-ink); text-align:start; font-size:var(--font-size-small); white-space:normal; cursor:pointer;
}
.owner-shell main .sa-content .wk-copy:disabled { opacity:.6; cursor:default; }
.owner-shell main .sa-content .sa-tasks a:target { outline:2px solid var(--color-cue); }
.wk-closed { display:none; color:var(--color-ink-secondary); }
.wk-day:has(input[type=checkbox]:not(:checked)) .wk-closed { display:block; }
.owner-shell .sa-content .wk-day:has(input[type=checkbox]:not(:checked)) .wk-c > :not(.wk-closed) { display:none; }
.owner-shell #hours-form .set-rows > .setrow.wk-day { grid-template-columns:minmax(6rem,auto) minmax(0,1fr); gap:var(--space-8); padding-block:var(--space-8); }
.owner-shell .sa-content .wk-day .fr-l { padding:0; }
.owner-shell .sa-content .wk-open { min-width:0; }
@media(forced-colors:active) { .owner-shell .sa-content .wk-open input[type=checkbox] { appearance:auto; } }
@media(max-width:960px) {
  .owner-shell .content > .area-nav > .sa-back {
    display:inline-flex; align-items:center; gap:var(--space-4); min-block-size:44px;
    padding:0; color:var(--color-ink-secondary); font-size:var(--font-size-small); text-decoration:none;
  }
  .owner-shell .content > nav.area-nav .sa-back + .area-chooser > summary .ac-area { display:none; }
}
@media(min-width:961px) and (min-height:560px) {
  .owner-shell .layout:has(.sa-content) > .sect:has(> .sa-find) { display:flex; flex-direction:column; }
  .owner-shell .layout:has(.sa-content) > .sect:has(> .sa-find) > nav { flex:1; min-block-size:0; overflow-y:auto; }
}
@media(min-width:961px) {
  .owner-shell .layout:has(.sa-content) > .sect { display:flex; flex-direction:column; gap:var(--space-8); }
  .owner-shell .layout:has(.sa-content) > .sect > * { flex:none; }
  .owner-shell .layout:has(.sa-content) > .sect > nav { order:1; }
  .owner-shell .sa-find { border:0; padding:var(--space-8); }
  .owner-shell .sa-find label { border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); }
  .owner-shell .layout:has(.sa-directory) .sa-content > .ss-form:not(:has(input:not(:placeholder-shown))) { display:none; }
}
@media(min-width:1180px) {
  .sa-content:has(> #hours-form) { display:grid; grid-template-columns:minmax(0,1.8fr) minmax(0,1fr); column-gap:var(--space-24); align-items:start; }
  .sa-content:has(> #hours-form) > :not(#hours-form,#closures-now) { grid-column:1/-1; }
}
/* The settings panel can be much narrower than the viewport on a small laptop. */
@media(min-width:601px) {
  .sa-content #people .team-table:has(.tm-k) { display:block; }
  .sa-content #people .team-table thead { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
  .sa-content #people .team-table tbody { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr)); gap:var(--space-16); }
  .sa-content #people .team-table tr.tm { display:flex; flex-direction:column; min-inline-size:0; border:1px solid var(--color-border); border-radius:var(--radius-card); padding:var(--space-16); }
  .sa-content #people .team-table tr.tm > th { display:block; padding:0 0 var(--space-12); font-weight:600; border:0; }
  .sa-content #people .team-table tr.tm > td { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; padding:var(--space-8) 0; gap:var(--space-8); }
  .sa-content #people .team-table .tm-k { display:inline; color:var(--color-ink-secondary); }
}
@media(max-width:600px) {
  .owner-shell main #hours-form .set-rows > .setrow.wk-day { padding-block:var(--space-4); }
  .owner-shell main .sa-content #people table.team-table tr.tm > td:has(.tm-role) { display:flex; flex-wrap:wrap; gap:var(--space-8); }
  .owner-shell main .sa-content #people .tm-role { display:flex; flex-wrap:wrap; min-inline-size:0; max-inline-size:100%; }
  .owner-shell main .sa-content #people .tm-role > select { min-inline-size:0; max-inline-size:100%; }
}
@media(max-width:390px) {
  .owner-shell main #hours-form .set-rows > .setrow.wk-day { grid-template-columns:minmax(5rem,auto) minmax(0,1fr); gap:var(--space-4); }
  .owner-shell main #hours-form .wk-day .wk-c input[type=time] { padding-inline:var(--space-4); font-size:var(--font-size-small); }
}
@media(max-width:720px) {
  .owner-shell main .sa-content section.set-sec { padding:var(--space-12); }
  .owner-shell .sa-grid { grid-template-columns:minmax(0,1fr); gap:0; border-radius:var(--radius-card); background:var(--color-surface); border:1px solid var(--color-border); margin-block:var(--space-16); }
  .owner-shell .sa-grid .sa-jump { padding:var(--space-12); border:0; background:transparent; }
  .owner-shell .sa-grid .sa-jump + .sa-jump { border-block-start:1px solid var(--color-border); }
  .owner-shell .sa-grid .sect-ic { padding:0; background:transparent; }
  .owner-shell .sa-content .ss-form .ss-row input { padding-inline-start:var(--space-16); }
  .owner-shell main .sa-content .sa-grid .sa-jump { min-block-size:48px; }
  .owner-shell main .sa-content .sa-tasks > summary { min-block-size:44px; }
  .owner-shell main .sa-tasks { padding:var(--space-12); }
  .owner-shell main .sa-content .sa-tasks ul.sa-index-list.sa-index-list { gap:var(--space-4); }
  .owner-shell main .sa-content .sa-tasks ul.sa-index-list.sa-index-list > li > a { padding-inline:var(--space-8); }
}
.owner-shell main .sa-content .sb { display:flex; flex-direction:column; gap:var(--space-20); padding:0; background:none; }
.owner-shell main .sa-content .sb::before { content:none; }
.owner-shell main .sa-content .sb .sb-mid {
  display:flex; order:-1; align-items:center; justify-content:center; gap:var(--space-16); padding:var(--space-24);
  margin:0; block-size:auto; background:linear-gradient(120deg,color-mix(in srgb,var(--color-cue) 6%,var(--color-surface)),var(--color-paper),color-mix(in srgb,var(--color-cue) 6%,var(--color-surface))); border-radius:var(--radius-panel);
}
.owner-shell main .sa-content .sb .sb-lines { display:none; }
.sb-pins { display:flex; flex:1; min-inline-size:0; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:var(--space-8); }
.sb-pins:last-child { justify-content:flex-start; }
.sb-pins:not(:empty)::after { content:""; flex:0 1 16%; border-block-start:1px solid var(--color-cue); }
.sb-pins:last-child::after { order:-1; }
@media(max-width:600px) { .sb-pins:not(:empty)::after { content:none; } }
.sb-pin { display:grid; place-items:center; background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); inline-size:48px; block-size:48px; }
.owner-shell .sa-content .sb .sb-seal { position:relative; inset:auto; margin:0; inline-size:72px; block-size:72px; flex:none; }
.owner-shell .sa-content .sb .sb-seal > .mark { inline-size:46px; block-size:46px; }
.owner-shell main .sa-content .sb .sb-head { padding:0; margin:0 0 var(--space-12); text-align:start; white-space:normal; block-size:auto; }
.owner-shell main .sa-content .sb .sb-list { block-size:auto; border:1px solid var(--color-border); background:var(--color-surface); border-radius:var(--radius-card); }
.owner-shell main .sa-content .sb-node { block-size:auto; }
.sb-node + .sb-node { border-block-start:1px solid var(--color-border); }
.owner-shell main .sa-content .sb-link { flex-direction:row; text-align:start; padding:var(--space-16); }
.owner-shell main .sa-content a.sb-link:hover { background:var(--color-paper); }
.owner-shell main .sa-content a.sb-link::after { content:""; inline-size:7px; block-size:7px; border-block-start:1px solid currentColor; border-inline-end:1px solid currentColor; transform:rotate(45deg); flex:none; }
[dir=rtl] .sa-content a.sb-link::after { transform:rotate(-45deg); }
.owner-shell main .sa-content .sb-text { display:grid; flex:1; grid-template-columns:minmax(0,1fr) auto; align-items:center; gap:var(--space-4) var(--space-12); }
.owner-shell .sa-content .sb-text > * { overflow-wrap:anywhere; white-space:normal; }
.sb-account { font-size:var(--font-size-small); color:var(--color-ink-secondary); grid-column:1; }
.owner-shell .sa-content .sb-state { grid-column:2; grid-row:1/3; }
@media(max-width:600px) {
  .owner-shell main .sa-content .sb .sb-mid { padding:var(--space-16); }
  .owner-shell main .sa-content .sb-link { padding:var(--space-12); }
  .owner-shell main .sa-content .sb-tile { inline-size:32px; block-size:32px; border:0; margin:0; }
  .owner-shell main .sa-content .sb-text { display:flex; align-items:flex-start; }
}
`;
