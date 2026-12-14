/**
 * Rule 187 (the owner, 2026-12-14: "a lot of alignment mistakes… especially in the phone version"): on a phone every
 * row lines up. A row of filters, tabs or periods stays one line and slides sideways instead of breaking into a
 * ragged block; the page's title starts on the same edge as the page; a mark, a box or a button sits level with the
 * words it belongs to. Most of it applies at 720 px and narrower; a few fixes were wrong at every width.
 * Loaded near the end of the split sheet, just before the rule 170 sheet, so it wins over the area sheets.
 */

/** The rows that slide sideways on a phone: filters, tabs and period choices. */
const ROWS = [
  '.il-filter .si-fils',
  'nav.ba-actions',
  'nav.aa-filter',
  'nav.ak-tabs',
  'nav.kh-filters',
  '.tabs',
  'fieldset.ts-chips',
].join(', ');

export const PHONE_CSS = `
.help-home .help-new .help-lines { list-style:none; padding-inline-start:0; }
.help-home .help-new .help-lines > li { padding-inline-start:var(--space-16); }
.owner-shell main .assistant-area .kitem { box-shadow:none; }
.owner-shell main dl.ba-money dd:not(:has(bdi)) { font-size:var(--font-size-base); font-weight:400; color:var(--color-ink-secondary); overflow-wrap:normal; }
.owner-shell main dl.ba-money > div { display:flex; flex-direction:column; }
.owner-shell main dl.ba-money > div > dd { margin-block-start:auto; }
.owner-shell main .ba-report > p:has(> a) { line-height:var(--line-height); }
.owner-shell main .ba-report > p > a { min-block-size:0; }
.owner-shell main .fsteps li:has(> a.blink) { display:flex; align-items:center; gap:var(--space-8); }
.owner-shell main .set-rows > .setrow.setrow.setrow.setrow:has(> .fr-c > :is(.chkbox, input[type=checkbox]):only-child) { align-items:start; }
.owner-shell main .set-rows > .setrow:has(> .fr-c > :is(.chkbox, input[type=checkbox]):only-child) > .fr-c { padding-block-start:2px; }
@media (max-width:720px) {
  .owner-shell .content > nav.area-nav { padding-inline:var(--space-24); }
  .owner-shell main :is(${ROWS}) { flex-wrap:nowrap; overflow-x:auto; overflow-y:hidden; overscroll-behavior-inline:contain; scrollbar-width:none; max-inline-size:100%; box-sizing:border-box; padding-inline-end:var(--space-24); mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  [dir="rtl"] .owner-shell main :is(${ROWS}) { mask-image:linear-gradient(to left, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  .owner-shell main :is(${ROWS})::-webkit-scrollbar { display:none; }
  .owner-shell main :is(${ROWS}) > :is(a, label, button, span, form) { flex:none; white-space:nowrap; }
  .owner-shell main nav.ba-actions { display:flex; inline-size:fit-content; }
  .owner-shell main ul.sa-index-list.sa-index-list > li > a { grid-template-columns:minmax(0, 1fr); row-gap:var(--space-4); }
  .owner-shell main ul.sa-index-list.sa-index-list .sa-menu-end { justify-self:start; padding-inline-start:calc(40px + var(--space-16)); }
  .owner-shell main ul.sa-index-list.sa-index-list .sa-menu-end:not(:has(.sr-value)) { display:none; }
  .owner-shell main .conversation-workspace .ctx { flex-direction:column; align-items:flex-start; border-radius:var(--radius-panel); padding:var(--space-12) var(--space-16); }
  .owner-shell main .conversation-workspace .ctx > div:first-child { flex:none; }
  .owner-shell main .al-head > .al-where, .owner-shell main ul.al-counts > li, .owner-shell main ul.al-counts > li > .al-count { inline-size:100%; box-sizing:border-box; }
  .owner-shell main ul.al-counts { flex-direction:column; align-items:stretch; }
  .owner-shell main .today-next { flex-direction:column; align-items:stretch; }
  .owner-shell main .today-next > a.deeper { inline-size:100%; box-sizing:border-box; justify-content:space-between; }
  .owner-shell main .ak-actions[id="add"] { display:grid; grid-template-columns:minmax(0, 1fr); gap:var(--space-8); }
  .owner-shell main .ak-actions[id="add"] > * { inline-size:100%; }
  .owner-shell main .ak-actions[id="add"] > * > summary, .owner-shell main .ak-actions[id="add"] > a { inline-size:100%; box-sizing:border-box; justify-content:space-between; }
  .owner-shell main .reqs > li:has(> .pill) { flex-direction:column; align-items:flex-start; gap:var(--space-4); }
  .owner-shell main a.srow.sr-menu.sr-two:has(> .sr-value) { display:grid; grid-template-columns:minmax(0, 1fr) auto; column-gap:var(--space-12); row-gap:var(--space-4); }
  .owner-shell main a.srow.sr-menu.sr-two:has(> .sr-value) > .sr-main { grid-column:1; grid-row:1; }
  .owner-shell main a.srow.sr-menu.sr-two:has(> .sr-value) > .sr-value { grid-column:1; grid-row:2; justify-self:start; text-align:start; max-inline-size:none; margin:0; padding:0; }
  .owner-shell main a.srow.sr-menu.sr-two:has(> .sr-value) > .go { grid-column:2; grid-row:1 / span 2; align-self:center; }
  .owner-shell main form.pform:has(> label.pq + button.btn) > button.btn { align-self:flex-end; margin-block:0; }
  .owner-shell main ul.rows > li.row { align-items:center; }
  .owner-shell main table.bk-sources tr.tm { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-4) var(--space-12); padding-block:var(--space-12); padding-inline:0; }
  .owner-shell main table.bk-sources tr.tm > :is(th, td) { display:block; padding:0; border:0; }
  .owner-shell main table.bk-sources tr.tm > td:empty { display:none; }
  .owner-shell main table.bk-sources tr.tm > th { flex:1 1 auto; min-inline-size:0; }
  .owner-shell main details.cal-tools:not(.cal-add-own) { flex-basis:100%; inline-size:100%; }
  .owner-shell main details.cal-tools:not(.cal-add-own) form.cal-filter { inline-size:100%; }
  .owner-shell main form.pform > label.fld:has(> select) { inline-size:100%; align-self:stretch; }
  .owner-shell main .ca-customers .ca-customer .ca-row-facts > .ca-f-value { padding-inline-start:44px; }
  .owner-shell main .ca-who { flex-direction:column; align-items:flex-start; gap:var(--space-4); }
  .owner-shell main :is(.pform, .set-rows .fr-c, label.fld, label.pq):not(.quiet-one, .tm-role, .fbar-f) > select:not(.bare):not([multiple]) { inline-size:100%; max-inline-size:none; align-self:stretch; }
  .owner-shell main div.ord-acts { flex-wrap:wrap; justify-content:flex-start; }
  .owner-shell main div.ord-acts > .pill:first-child { margin-inline-end:calc(100% - 1px); }
  .owner-shell main .gs-heading { align-items:center; }
  .owner-shell main .gs-heading > .pill + .gs-min { margin-inline-end:auto; }
  .owner-shell .content:not(:has(> nav.area-nav)):has(> main > .business-name:first-child + :is(.settings-area, .search-page, .alerts-page)) > .help-door { inset-block-start:calc(var(--space-24) - 6px); }
  .owner-shell main span.prod-h { flex-direction:column; align-items:flex-start; gap:0; }
  .owner-shell main ul.dl-files > li.row { padding-inline:0; }
  .owner-shell main .team-table tr.tm > td:has(> .tm-k + :is(form, input, select)) { display:flex; align-items:center; flex-wrap:wrap; }
  .owner-shell main .team-table tr.tm > td > .tm-k + form { margin-block:0; }
  .owner-shell main section.contact-import pre { white-space:pre; overflow-x:auto; overflow-wrap:normal; }
}
`;
