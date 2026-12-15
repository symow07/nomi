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
.owner-shell :is(.gs-heading, .ch-h, .kh, .ord-marks, .ord-acts, li:has(> .pill.taught)) > .pill { margin-block:0; }
.owner-shell :is(.ch-h, .kh, li:has(> .pill.taught)) { padding-block-end:var(--space-8); }
.owner-shell main :is(.ord-head, .fc-titlerow, .cp-side-head) > h1.page, .owner-shell .cp-side-head > h1.page { margin-block:0; }
.owner-shell main .fc-titlerow, .owner-shell main .ts-head-acts { padding-block-end:var(--space-16); }
.owner-shell .cp-side-head { padding-block-end:var(--space-8); }
.owner-shell main .ts-head-acts > .tabs { margin-block:0; }
.owner-shell main :is(details > summary > h2.sa-sname, .gs-heading > h2.gs-h) { margin-block:0; }
.owner-shell main .gs-heading { row-gap:var(--space-12); }
.owner-shell main label:is(.pr-choice, .tm-choice) > input { margin-block:0; }
.owner-shell main :is(li.ca-customer, ul.ca-orders > li) { border-block-start-color:transparent; }
.owner-shell main :is(li.ca-customer, ul.ca-orders > li)::before { content:""; position:absolute; inset-inline:0; inset-block-start:-1px; block-size:1px; background:var(--color-border); pointer-events:none; }
.owner-shell main :is(li.ca-customer, ul.ca-orders > li) { position:relative; }
.owner-shell main .set-rows > .setrow:has(> .fr-c > :is(.chkbox, input[type=checkbox]):only-child) > .fr-c { padding-block-start:2px; }
.owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare):lang(ar) { padding-inline-end:calc(var(--space-48) + var(--space-48) + var(--space-24)); }
@media (max-width:720px) {
  .owner-shell .content > nav.area-nav { padding-inline:var(--space-24); }
  .owner-shell .content > nav.area-nav .area-chooser > summary { display:block; }
  .owner-shell .content > nav.area-nav .area-chooser > summary > .ac-name { display:contents; }
  .owner-shell .content > nav.area-nav .area-chooser > summary .ac-area { display:block; }
  .owner-shell .content > nav.area-nav .area-chooser > summary > .go { display:inline-flex; vertical-align:middle; margin-inline-start:var(--space-4); }
  .owner-shell .content:has(.dy-grid) > nav.area-nav { padding-inline:var(--space-16); }
  .owner-shell main .dy-main .sp-decide .sp-who { align-items:flex-start; }
  .owner-shell main li.aa-event { align-items:start; }
  .owner-shell main div.si-tools { grid-template-columns:minmax(0, 1fr); }
  .owner-shell main div.si-tools > * { min-inline-size:0; }
  .owner-shell main .il-filter .si-filters { align-items:flex-start; }
  .owner-shell main .il-filter .si-filters > nav.si-fils { margin-inline:0; }
  .owner-shell main a.si-door { min-inline-size:0; }
  .owner-shell main a.si-door > bdi.sp-rname { min-inline-size:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .owner-shell main :is(${ROWS}) { flex-wrap:nowrap; overflow-x:auto; overflow-y:hidden; overscroll-behavior-inline:contain; scrollbar-width:none; max-inline-size:100%; box-sizing:border-box; padding-inline-end:var(--space-24); mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  [dir="rtl"] .owner-shell main :is(${ROWS}) { mask-image:linear-gradient(to left, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  .owner-shell main :is(${ROWS})::-webkit-scrollbar { display:none; }
  .owner-shell main :is(${ROWS}) > :is(a, label, button, span, form) { flex:none; white-space:nowrap; }
  .owner-shell main nav.ba-actions { display:flex; flex-direction:row; inline-size:fit-content; }
  .owner-shell main ul.sa-index-list.sa-index-list > li > a { grid-template-columns:minmax(0, 1fr); row-gap:var(--space-4); }
  .owner-shell main ul.sa-index-list.sa-index-list .sa-menu-end { justify-self:start; padding-inline-start:calc(40px + var(--space-16)); }
  .owner-shell main ul.sa-index-list.sa-index-list .sa-menu-end:not(:has(.sr-value)) { display:none; }
  .owner-shell main ul.sa-index-list.sa-index-list a:has(> .sa-menu-end .sr-value) { grid-template-columns:40px minmax(0, 1fr); column-gap:var(--space-16); }
  .owner-shell main ul.sa-index-list.sa-index-list a:has(> .sa-menu-end .sr-value) > .sa-menu-name { display:contents; }
  .owner-shell main ul.sa-index-list.sa-index-list a:has(> .sa-menu-end .sr-value) > .sa-menu-name > svg.sect-ic { grid-column:1; grid-row:1 / span 2; margin-block:0; }
  .owner-shell main ul.sa-index-list.sa-index-list a:has(> .sa-menu-end .sr-value) > :is(.sa-menu-name > .sa-menu-words, .sa-menu-end) { grid-column:2; padding-inline-start:0; }
  .owner-shell main li.row > form.pform:last-child { margin-block:0; }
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
  .owner-shell main .set-rows > ul.dl-files > li.row { padding-inline:0; }
  .owner-shell main .team-table tr.tm > td:has(> .tm-k + :is(form, input, select)) { display:flex; align-items:center; flex-wrap:wrap; }
  .owner-shell main .team-table tr.tm > td > .tm-k + form { margin-block:0; }
  .owner-shell main table.team-table:not(.mo) :is(td, tbody th) { padding-inline:0; padding-block:var(--space-4); border-block-end:0; }
  .owner-shell main table.team-table.as-certs:not(.mo) :is(td, tbody th) { padding-block:0; }
  .owner-shell main table.team-table:not(.mo) tr.tm-edit > td { padding-block:0 var(--space-8); }
  .owner-shell main :is(.entry-lines, .bk-rows) table:not(.mo) :is(td, tbody th) { padding:0; border-block-end:0; }
  .owner-shell main .entry-lines td.el-fx { flex-direction:row-reverse; justify-content:flex-end; align-items:center; gap:var(--space-8); }
  .owner-shell main .entry-lines td.el-fx > .el-fx-hit { min-inline-size:24px; justify-content:flex-start; }
  .owner-shell main fieldset.bd-edit-line > :not(legend, .bd-line-discount, :has(+ .bd-line-discount)) { grid-column:1 / -1; }
  .owner-shell main fieldset.bd-edit-line { row-gap:var(--space-16); }
  .owner-shell main .order-record table.ord-lines:not(.mo) :is(th, td) { padding-inline:0 var(--space-12); }
  .owner-shell main .order-record table.ord-lines:not(.mo) :is(th, td).num { inline-size:1%; padding-inline-start:var(--space-12); }
  .owner-shell main .order-record table.ord-lines:not(:has(td.ord-line-act:not(:empty))) :is(thead th:last-child, td.ord-line-act, tfoot td:last-child:empty) { display:none; }
  .owner-shell main .order-record table.ord-lines:not(.mo) tr > :is(th, td):nth-last-child(1 of :not(.ord-line-act, :has(> .sr:only-child))) { padding-inline-end:0; }
  .owner-shell main dl.ba-money { grid-template-columns:minmax(0, 1fr); padding-block:0; }
  .owner-shell main dl.ba-money > div, .owner-shell main dl.ba-money > div:first-child { flex-direction:row; align-items:baseline; justify-content:space-between; gap:var(--space-12); padding:var(--space-12) 0; border:0; }
  .owner-shell main dl.ba-money > div + div { border-block-start:1px solid var(--color-border); }
  .owner-shell main dl.ba-money > div > dt { margin:0; }
  .owner-shell main dl.ba-money > div > dd { margin:0; text-align:end; }
  .owner-shell main input[type=file] { inline-size:100%; max-inline-size:100%; box-sizing:border-box; }
  .owner-shell main .set-danger-row .btn { block-size:auto; min-block-size:44px; padding-block:var(--space-8); line-height:1.3; }
  .owner-shell main .pill.long { border-radius:var(--radius-card); }
  .owner-shell main .chips > span.chip { display:inline-flex; align-items:center; }
  .owner-shell main .ak-actions[id="add"] > a.deeper { border-radius:var(--radius-chip); border-color:var(--color-border); }
  .owner-shell main .kh-entry summary:has(> .kh-title) { flex-wrap:wrap; }
  .owner-shell main .kh-entry summary > .kh-marks { margin-inline-start:var(--space-32); }
  .owner-shell main .wc-m > details.wc-why { flex-basis:100%; }
  .owner-shell .settings-area .card { padding-inline:0; }
  .owner-shell .settings-area .scard.ways > label.way { padding-inline:0; }
  .owner-shell main .set-rows > .setrow:has(> .fr-c > input[type=checkbox]:only-child) { grid-template-columns:auto minmax(0, 1fr); }
  .owner-shell main .set-rows > .setrow > .fr-c > input[type=checkbox]:only-child { margin:0; }
  .owner-shell main fieldset.ways > label.way > input[type=radio] { inline-size:20px; block-size:20px; margin:0; flex:none; }
  .owner-shell main span.ts-delta { border-radius:var(--radius-card); padding:var(--space-4) var(--space-8); }
  .owner-shell .conversation-workspace .conv-top .conversation-actions > a.cp-open { background:var(--color-sand); border-radius:var(--radius-chip); }
  .owner-shell main div.acts > a.deeper { margin-block:0; }
  .owner-shell main form.pform > label.pq + p.caption { margin-block-start:calc(0px - var(--space-8)); }
  .owner-shell .settings-area .setrow:has(> .fr-c > :is(input:not([type=checkbox], [type=radio], [type=hidden]), select, textarea)) { padding-block:var(--space-12); }
  .owner-shell main .feedback-layout > .block:first-child { padding-block-start:0; }
  .owner-shell main input:is([type=radio], [type=checkbox]):not([class]) { inline-size:20px; block-size:20px; flex:none; }
  .owner-shell main input:is([type=search], [type=text], :not([type])) { text-overflow:ellipsis; }
  .owner-shell main details.fbar-more > div.fbar-fields { margin-block-start:var(--space-12); }
  .owner-shell main ul.fc-notes { padding-inline-end:var(--space-24); mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  [dir="rtl"] .owner-shell main ul.fc-notes { mask-image:linear-gradient(to left, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  .owner-shell .conversation-workspace :is(form, div).conv-more-menu .btn.ghost.quiet, .owner-shell .conversation-workspace .conv-more-menu form .btn.ghost.quiet { padding-inline:var(--space-12); }
  .owner-shell main section.contact-import pre { white-space:pre; overflow-x:auto; overflow-wrap:normal; mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  [dir="rtl"] .owner-shell main section.contact-import pre { mask-image:linear-gradient(to left, var(--color-ink) calc(100% - var(--space-24)), transparent); }
  .owner-shell { -webkit-tap-highlight-color:color-mix(in srgb, var(--color-cue) 12%, transparent); }
  .owner-shell :is(input:not([type=checkbox], [type=radio], [type=range], [type=file]), select, textarea) { font-size:max(var(--font-size-base), 1em); }
  .owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare) { font-size:var(--font-size-base); }
  .owner-shell main :is(a.deeper, summary, label, dd, .caption) { text-wrap:pretty; }
  .owner-shell .fc > .dy-top { padding-inline:var(--space-16); }
  .owner-shell .fc > .dy-band { margin-inline:var(--space-16); }
  .owner-shell .fc .fc-headend > .sp-setup, .owner-shell .fc .sp-setup > .today-foot { flex:1 1 100%; inline-size:100%; }
}
@media (max-width:600px) {
  .owner-shell main table[class="team-table"] tr.tm > td:has(> .tm-k:first-child) { display:grid; grid-template-columns:minmax(5rem, max-content) minmax(0, 1fr); align-items:center; column-gap:var(--space-12); }
  .owner-shell main table[class="team-table"] tr.tm > td > .tm-k:first-child + .caption { display:flex; }
  .owner-shell main table[class="team-table"] tr.tm > td > .caption > .pill { margin-block:0; }
  .owner-shell main table[class="team-table"] tr.tm > td > .tm-k:first-child { margin-inline-end:0; }
  .owner-shell main table[class="team-table"] tr.tm > td > .tm-k:first-child ~ * { grid-column:2; justify-self:start; }
}
`;
