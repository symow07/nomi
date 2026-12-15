/**
 * The lift (the owner, 2026-12-09, on the page-by-page critique: "I wanted to make it 100 times better", and no more
 * fold-outs that "drop a bunch of boring texts"). One layer over the split sheet, loaded last: titles with weight,
 * lists and figures on white cards with a soft depth, ONE state mark, softer fields, a tint of each person's colour
 * on their face, and the main pages laid out as boards instead of ruled lists. Rule 151.
 */
export const LIFT_CSS = `
/* ── type: a page says its name once, with weight ── */
.owner-shell main h1.page, .owner-shell main .ca-heading h1 { font-size:var(--font-size-hero); font-weight:650; letter-spacing:-0.022em; line-height:1.15; }
.owner-shell main :is(p.lede, .set-lede) { color:var(--color-ink-secondary); }

/* ── faces: a soft tint of each person's colour ── */
.owner-shell .face.t1 { background:color-mix(in srgb, var(--face-1-bg) 14%, var(--color-surface)); color:var(--face-1-bg); }
.owner-shell .face.t2 { background:color-mix(in srgb, var(--face-2-bg) 14%, var(--color-surface)); color:var(--face-2-bg); }
.owner-shell .face.t3 { background:color-mix(in srgb, var(--face-3-bg) 14%, var(--color-surface)); color:var(--face-3-bg); }
.owner-shell .face.t4 { background:color-mix(in srgb, var(--face-4-bg) 14%, var(--color-surface)); color:var(--face-4-bg); }
.owner-shell .face.t5 { background:color-mix(in srgb, var(--face-5-bg) 14%, var(--color-surface)); color:var(--face-5-bg); }
.owner-shell .face.t6 { background:color-mix(in srgb, var(--face-6-bg) 14%, var(--color-surface)); color:var(--face-6-bg); }
.owner-shell .face.t7 { background:color-mix(in srgb, var(--face-7-bg) 14%, var(--color-surface)); color:var(--face-7-bg); }
.owner-shell .face.t8 { background:color-mix(in srgb, var(--face-8-bg) 14%, var(--color-surface)); color:var(--face-8-bg); }
.owner-shell .face { font-weight:600; }

/* ── the one state mark ── */
.owner-shell main :is(.pill, .set-need, .ca-wait, .pc-wait, .sa-mark, .sb-st) { display:inline-flex; align-items:center; gap:var(--space-4); box-sizing:border-box; padding:3px 10px; border:0; border-radius:var(--radius-chip); background:var(--color-sand); font-size:var(--font-size-caption); font-weight:600; line-height:1.45; white-space:nowrap; }
.owner-shell main .pill.long { white-space:normal; }
.owner-shell main :is(.pill:not(.ok,.taught,.warn,.reason,.owner,.bad,.corrected,.as), .sb-st:not(.ok,.warn)) { color:var(--color-ink-secondary); }
.owner-shell main :is(.pill.ok, .pill.taught, .sa-mark.ok, .sb-st.ok) { background:color-mix(in srgb, var(--color-ok) 10%, var(--color-surface)); }
.owner-shell main :is(.pill.warn, .pill.reason, .set-need, .ca-wait, .pc-wait, .sa-mark.warn, .sb-st.warn) { background:color-mix(in srgb, var(--color-cue) 8%, var(--color-surface)); color:var(--color-ink); }
.owner-shell main :is(.set-need, .ca-wait, .sa-mark.warn)::before { content:""; flex:none; inline-size:6px; block-size:6px; border-radius:var(--radius-chip); background:var(--color-cue); -webkit-mask:none; mask:none; }
.owner-shell main :is(.pill.warn, .pill.reason, .sb-st.warn, .pc-wait)::before { flex:none; inline-size:6px; block-size:6px; margin:0; }
.owner-shell main :is(.pill.ok, .pill.taught, .sa-mark.ok, .sb-st.ok)::before { flex:none; margin:0; }

/* ── fields: quieter lines, the page's own white ── */
.owner-shell main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden]), select, textarea) { border:1px solid var(--color-border); border-radius:var(--radius-control); background-color:var(--color-surface); }
.owner-shell main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file]), select, textarea):hover { border-color:var(--color-control-line); }
.owner-shell main .field-search { border-radius:var(--radius-control); }

/* ── lists: no box; a row answers the pointer ── */
.owner-shell main :is(li.ca-customer, div.prod, ul.ca-orders > li, ol.bs-steps > li) { border-radius:var(--radius-control); }
.owner-shell main :is(li.ca-customer, div.prod, ul.ca-orders > li, ol.bs-steps > li):hover { background:var(--color-sand); }
.owner-shell main :is(li.ca-customer, div.prod, ul.ca-orders > li) { padding-inline:var(--space-12); box-sizing:border-box; }
.owner-shell main :is(.ca-head, .pa-head) { padding-inline:var(--space-12); box-sizing:border-box; font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); }
.owner-shell main .ca-name { font-weight:600; }
.owner-shell main .pa-thumb { border-radius:var(--radius-control); }

/* ── tables: a quiet head, hairlines, a row that answers the pointer; never a frame ── */
.owner-shell main table:not(.mo) thead th { padding:var(--space-8) var(--space-12); font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); border-block-end:1px solid var(--color-border); }
.owner-shell main table:not(.mo) :is(td, tbody th) { padding:var(--space-12); border-block-end:1px solid var(--color-border); }
.owner-shell main table:not(.mo) tbody tr:hover > :is(td, th) { background:var(--color-sand); }

/* ── Settings home: a board of cards ── */
.owner-shell main .settings-area .sa-content { max-inline-size:1180px; }
.owner-shell main .sa-menu { margin-block-start:var(--space-32); }
.owner-shell main .sa-menu-h { font-size:var(--font-size-caption); font-weight:600;  color:var(--color-ink-secondary); margin-block-end:var(--space-12); }
.owner-shell main ul.sa-index-list { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:var(--space-16); }
.owner-shell main ul.sa-index-list > li { border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main ul.sa-index-list > li:last-child { border-block-end:1px solid var(--color-border); }
.owner-shell main ul.sa-index-list > li:hover { background:var(--color-surface); border-color:color-mix(in srgb, var(--color-cue) 35%, var(--color-border)); }
.owner-shell main ul.sa-index-list > li > a { display:grid; grid-template-columns:1fr auto; align-items:start; gap:var(--space-12); block-size:100%; box-sizing:border-box; padding:var(--space-20); }
.owner-shell main ul.sa-index-list .sa-menu-name { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-16); min-inline-size:0; }
.owner-shell main ul.sa-index-list .sect-ic { box-sizing:content-box; inline-size:20px; block-size:20px; padding:10px; border-radius:var(--radius-card); background:color-mix(in srgb, var(--color-cue) 7%, var(--color-surface)); color:var(--color-cue); }
.owner-shell main ul.sa-index-list .sa-menu-words > span:first-child { font-size:var(--font-size-base); font-weight:600; }
.owner-shell main ul.sa-index-list .sa-menu-desc { margin-block-start:0; line-height:1.45; }
.owner-shell main ul.sa-index-list .sa-menu-end .go { display:none; }
.owner-shell main .ss-form { max-inline-size:560px; }
.owner-shell main .ss-label { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
.owner-shell main .ss-row input { block-size:44px; border-radius:var(--radius-chip); padding-inline:var(--space-20); }

/* ── a settings page: each section named in the margin, its rows beside it, a rule between sections ── */
.owner-shell main section.set-sec { margin-block-start:var(--space-32); padding-block-start:var(--space-32); border-block-start:1px solid var(--color-border); }
.owner-shell main section.set-sec > :is(h2, .set-h):first-child { margin:0; font-size:var(--font-size-field); font-weight:650; letter-spacing:-0.01em; }
@media (min-width:1100px) {
}

/* a row that is one tick: the box sits beside its own words, never a column away */
.owner-shell main .set-rows > .setrow.setrow.setrow.setrow:has(> .fr-c > :is(.chkbox, input[type=checkbox]):only-child) { grid-template-columns:auto minmax(0, 1fr); column-gap:var(--space-12); }

/* ── figures: one strip, a rule between them; the number is the thing ── */
.owner-shell main :is(dl.ba-money, ul.aa-doors) { display:grid; grid-template-columns:repeat(auto-fit, minmax(160px, 1fr)); gap:0; margin-block:var(--space-24); padding-block:var(--space-20); border-block:1px solid var(--color-border); }
.owner-shell main :is(dl.ba-money > div, ul.aa-doors > li) { margin:0; padding:0 var(--space-24); border:0; border-inline-start:1px solid var(--color-border); }
.owner-shell main :is(dl.ba-money > div, ul.aa-doors > li):first-child { padding-inline-start:0; border-inline-start:0; }
.owner-shell main dl.ba-money dt, .owner-shell main ul.aa-doors > li > a > span:first-child { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.owner-shell main dl.ba-money dd { margin:var(--space-4) 0 0; font-size:var(--font-size-hero); font-weight:600; letter-spacing:-0.022em; line-height:1.15; font-variant-numeric:tabular-nums; }
.owner-shell main dl.ba-money.ba-compare { border-block-start:0; margin-block-start:0; padding-block-start:0; }
.owner-shell main dl.ba-money.ba-compare dd { font-size:var(--font-size-title); font-weight:500; color:var(--color-ink-secondary); }
.owner-shell main ul.aa-doors > li > a { display:flex; flex-direction:column-reverse; align-items:flex-start; justify-content:flex-end; gap:var(--space-4); min-block-size:0; padding:0; }
.owner-shell main ul.aa-doors .pill { margin:0; padding:0; background:none; color:var(--color-ink); font-size:calc(var(--font-size-title) * 2); font-weight:600; letter-spacing:-0.03em; line-height:1.1; gap:var(--space-8); }
.owner-shell main ul.aa-doors .pill::before { inline-size:8px; block-size:8px; }
.owner-shell main .aa-work > h2 { font-size:var(--font-size-small); font-weight:500; color:var(--color-ink-secondary); border:0; margin-block-end:0; }
.owner-shell main :is(.aa-overview, .settings-area .sa-content) { max-inline-size:1180px; }

/* ── Shared: a set of periods or views is one segmented control ── */
.owner-shell main nav.ba-actions { display:inline-flex; flex-wrap:wrap; gap:0; padding:3px; border-radius:var(--radius-chip); background:var(--color-sand); }
.owner-shell main nav.ba-actions > a { display:inline-flex; align-items:center; min-block-size:32px; padding:0 var(--space-16); border-radius:var(--radius-chip); background:none; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.owner-shell main nav.ba-actions > a[aria-current] { background:var(--color-surface); color:var(--color-ink); font-weight:600; box-shadow:0 1px 2px color-mix(in srgb, var(--color-ink) 12%, transparent); }
/* ── No fold where a choice is short: the filters are simply there ── */
@supports selector(::details-content) {
  .owner-shell main :is(details.il-filter, details.cal-tools:not(.cal-add-own), form.ca-filters details.fbar-more)::details-content { content-visibility:visible; display:block; block-size:auto; opacity:1; transform:none; }
  .owner-shell main :is(details.il-filter, details.cal-tools:not(.cal-add-own)) > summary { display:none; }
}
/* Inbox: the three choices as one line of chips */
.owner-shell main .il-filter .si-filters { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-24); margin:var(--space-8) 0 0; }
.owner-shell main .il-filter .si-fils { display:flex; flex-wrap:wrap; gap:var(--space-4); padding:3px; border-radius:var(--radius-chip); background:var(--color-sand); }
.owner-shell main .il-filter .si-fil { min-block-size:30px; display:inline-flex; align-items:center; padding:0 var(--space-12); border-radius:var(--radius-chip); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.owner-shell main .il-filter .si-fil::before { display:none; }
.owner-shell main .il-filter .si-fil.on { background:var(--color-surface); color:var(--color-ink); font-weight:600; box-shadow:0 1px 2px color-mix(in srgb, var(--color-ink) 12%, transparent); }
/* Calendar: kind and customer beside the date; adding a date is a small card over the page */
.owner-shell main details.cal-tools:not(.cal-add-own) { margin:0; }
.owner-shell main details.cal-tools:not(.cal-add-own) .cal-tools-in { margin:0; padding:0; border:0; background:none; box-shadow:none; max-inline-size:none; }
.owner-shell main form.cal-filter { display:flex; flex-wrap:wrap; align-items:end; gap:var(--space-8); margin:0; }
.owner-shell main form.cal-filter .cal-sub { display:none; }
.owner-shell main form.cal-filter .fld { margin:0; inline-size:11rem; }
.owner-shell main details.cal-add-own { position:relative; }
.owner-shell main details.cal-add-own[open] > .cal-tools-in { position:absolute; inset-inline-end:0; z-index:20; inline-size:320px; margin-block-start:var(--space-8); padding:var(--space-20); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:0 16px 48px -12px color-mix(in srgb, var(--color-ink) 28%, transparent); }
.owner-shell main details.cal-add-own .cal-key { display:none; }
.owner-shell main .cal-context { display:flex; flex-wrap:wrap; align-items:end; justify-content:space-between; gap:var(--space-12) var(--space-24); }
.owner-shell main .cal-context-actions { display:flex; flex-wrap:wrap; align-items:end; gap:var(--space-12); }
.owner-shell main .cal-context .cal-legend { flex-basis:100%; }

/* ── Customers: search and filters in one line, no frame ── */
.owner-shell main .ca-heading { display:flex; align-items:center; justify-content:space-between; gap:var(--space-16); padding-inline-end:var(--space-48); }
.owner-shell main .ca-heading h1 { margin:0; }
.owner-shell main form.ca-filters { display:grid; grid-template-columns:minmax(240px, 1.2fr) 3fr; align-items:end; gap:var(--space-12); margin-block:var(--space-16) var(--space-8); }
.owner-shell main form.ca-filters .fbar-l { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
@media (min-width:721px) { .owner-shell main form.ca-filters details.fbar-more > summary { display:none; } }
.owner-shell main form.ca-filters .fbar-fields { display:grid; grid-template-columns:repeat(6, minmax(0, 1fr)); gap:var(--space-8); margin:0; padding:0; }
.owner-shell main form.ca-filters .fbar-fields > * { min-inline-size:0; margin:0; }
.owner-shell main form.ca-filters :is(select, input) { block-size:36px; min-block-size:36px; font-size:var(--font-size-small); }

/* ── Today: the title and how replies go out on one line; what is left to set up as two quiet buttons ── */
.owner-shell main .sp-headt { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-12); }
.owner-shell main .sp-headt .send-mark { min-block-size:0; }
.owner-shell main .sp-headt .pill, .owner-shell main .il-header .pill, .owner-shell main .aa-status .pill { margin:0; background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border); }
.owner-shell main .today-next { display:flex; flex-wrap:wrap; gap:var(--space-8); }
.owner-shell main .today-next > a.deeper { min-block-size:36px; padding:0 var(--space-12) 0 var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); font-size:var(--font-size-small); font-weight:500; }
.owner-shell main .dy-figure { font-size:calc(var(--font-size-hero) * 2); font-weight:600; letter-spacing:-0.04em; line-height:1; }

/* ── The conversation: the draft is one calm card; its words sit in a soft field with room on every side (rule 186) ── */
.owner-shell main .conversation-workspace section.card.draft { padding:var(--space-20); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); border:0; }
.owner-shell main .conversation-workspace .draft-dock textarea { border:0; box-shadow:none; background:color-mix(in srgb, var(--color-ink) 5%, var(--color-surface)); padding:var(--space-12) var(--space-16); font-size:var(--font-size-field); line-height:1.55; }
.owner-shell main .conversation-workspace .draft-dock textarea:focus { box-shadow:none !important; }
.owner-shell main .conversation-workspace .draft-dock .teach-it { min-block-size:0; margin-block:var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.owner-shell main .conversation-workspace section.card.draft .src { font-size:var(--font-size-caption); }
.owner-shell main .conversation-workspace section.card.draft details.reading { border:0; }
.owner-shell main .conversation-workspace section.card.draft details.reading > summary { min-block-size:0; padding-block:var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.owner-shell main .conversation-workspace .ctx { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-8) var(--space-16); padding:var(--space-8) var(--space-8) var(--space-8) var(--space-20); border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); }
.owner-shell main .conversation-workspace .ctx .proofrow { margin:0; }
/* In the list beside a conversation the customer's own words lead; why they wait is said by the dot and the time */
.owner-shell main .conversation-workspace .si-line .si-why { display:none; }
.owner-shell main .conversation-workspace .ctx > div:first-child { flex:1; text-align:start; }
/* ── On a phone ── */
@media (max-width:720px) {
  .owner-shell main form.ca-filters { grid-template-columns:minmax(0, 1fr); }
  .owner-shell main form.ca-filters .fbar-fields { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .owner-shell main ul.sa-index-list { grid-template-columns:minmax(0, 1fr); gap:var(--space-8); }
  .owner-shell main ul.sa-index-list > li > a { align-items:center; padding:var(--space-12) var(--space-16); }
  .owner-shell main ul.sa-index-list .sa-menu-name { flex-direction:row; align-items:center; gap:var(--space-12); }
  .owner-shell main :is(dl.ba-money, ul.aa-doors) { grid-template-columns:repeat(3, minmax(0, 1fr)); padding-block:var(--space-12); margin-block:var(--space-12); }
  .owner-shell main :is(dl.ba-money > div, ul.aa-doors > li) { padding-inline:var(--space-12); }
  .owner-shell main ul.aa-doors .pill { font-size:var(--font-size-hero); }
  .owner-shell main dl.ba-money dd { font-size:var(--font-size-title); }
  .owner-shell main section.set-sec { margin-block-start:var(--space-8); padding-block-start:var(--space-8); }
  .owner-shell main section.set-sec > .set-h { margin-block-end:var(--space-4); }
  .owner-shell main fieldset.choices { row-gap:0; }
  .owner-shell main .set-rows > .setrow.setrow.setrow { padding-block:var(--space-8); }
  .owner-shell main p.business-name, .owner-shell main .il-business { display:none; }
  .owner-shell main .dy-figure { font-size:calc(var(--font-size-title) * 2); }
}

/* Business profile: fields stacked under their names, languages as chips, the doors beside the form */
.owner-shell main #profile-form section.set-sec.set-sec { display:block; margin-block-start:var(--space-24); padding:0; border:0; }
.owner-shell main #profile-form section.set-sec > .set-h.set-h { position:static; margin-block-end:var(--space-20); font-size:var(--font-size-title); }
.owner-shell main #profile-form .set-rows { display:grid; grid-template-columns:minmax(0, 1fr); gap:var(--space-24); margin:0; }
.owner-shell main #profile-form .set-rows > .setrow.setrow.setrow.setrow { display:flex; flex-direction:column; align-items:stretch; gap:var(--space-8); padding:0; border:0; }
.owner-shell main #profile-form .fr-l { display:flex; flex-direction:column; gap:var(--space-4); }
.owner-shell main #profile-form .fr-name { font-size:var(--font-size-small); font-weight:600; }
.owner-shell main #profile-form .fr-c { display:block; }
.owner-shell main #profile-form .fr-c > :is(input, select, textarea) { box-sizing:border-box; inline-size:100%; }
.owner-shell main #profile-form textarea { min-block-size:7rem; }
.owner-shell main #profile-form .langs { display:flex; flex-wrap:wrap; gap:var(--space-8); }
.owner-shell main #profile-form .langs .chkbox { position:relative; box-sizing:border-box; min-block-size:40px; padding:0 var(--space-16); gap:var(--space-8); border:1px solid var(--color-control-line); border-radius:var(--radius-chip); background:var(--color-surface); font-size:var(--font-size-small); font-weight:500; cursor:pointer; }
.owner-shell main #profile-form .langs .chkbox:hover { border-color:var(--color-ink); }
.owner-shell main #profile-form .langs .chkbox input { position:absolute; inset:0; inline-size:100%; block-size:100%; margin:0; opacity:0; cursor:pointer; }
.owner-shell main #profile-form .langs .chkbox:has(input:checked) { border-color:var(--color-ink); background:var(--color-ink); color:var(--color-surface); }
.owner-shell main #profile-form .langs .chkbox:has(input:checked)::before { content:""; flex:none; inline-size:9px; block-size:5px; position:relative; inset-block-start:-2px; border-inline-start:2px solid currentColor; border-block-end:2px solid currentColor; transform:rotate(-45deg); }
.owner-shell main #profile-form .langs .chkbox:has(input:focus-visible) { box-shadow:0 0 12px 1px var(--color-focus-edge); }
.owner-shell main #profile-form .set-save { display:flex; flex-direction:row-reverse; justify-content:flex-start; gap:var(--space-8); margin-block-start:var(--space-32); padding-block-start:var(--space-20); border-block-start:1px solid var(--color-border); }
.owner-shell main #profile-form ~ section.set-sec.set-sec { display:block; margin-block-start:var(--space-32); padding:0; border:0; }
.owner-shell main #profile-form ~ section.set-sec > .set-h.set-h { position:static; margin-block-end:var(--space-16); font-size:var(--font-size-small); font-weight:600; color:var(--color-ink-secondary); }
.owner-shell main #profile-form ~ section.set-sec .set-rows { display:grid; gap:var(--space-12); margin:0; }
.owner-shell main #profile-form ~ section.set-sec .set-rows > .setrow.setrow.setrow.setrow { position:relative; display:flex; flex-direction:column; gap:var(--space-4); padding:var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); }
.owner-shell main #profile-form ~ section.set-sec .setrow:hover { border-color:var(--color-ink-secondary); }
.owner-shell main #profile-form ~ section.set-sec .fr-name { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-8); font-weight:600; }
.owner-shell main #profile-form ~ section.set-sec a.deeper::before { content:""; position:absolute; inset:0; }
.owner-shell main #profile-form ~ section.set-sec .fr-value { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
@media (min-width:721px) {
  .owner-shell main #profile-form .set-rows { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .owner-shell main #profile-form .setrow:has(textarea), .owner-shell main #profile-form .setrow:has(.langs) { grid-column:1 / -1; }
}
@media (min-width:1100px) {
  .owner-shell main #profile-form ~ section.set-sec .set-rows { grid-template-columns:repeat(3, minmax(0, 1fr)); }
}
@media (max-width:720px) {
  .owner-shell main #profile-form .langs .chkbox { min-block-size:44px; }
}

/* Settings is a window over the app: its menu on one side, the page on the other, one way out */
.owner-shell main .sa-close { display:none; }
@media (min-width:1000px) {
  .owner-shell .layout:has(.navfoot > a[data-nav="settings"][aria-current="page"]) > .sect { position:fixed; z-index:42; inset-block:4vh; inset-inline-start:max(var(--space-24), calc(50vw - 640px)); box-sizing:border-box; inline-size:17rem; block-size:auto; margin:0; padding:var(--space-12); border:0; border-start-start-radius:var(--radius-panel); border-end-start-radius:var(--radius-panel); background:var(--color-paper); box-shadow:none; overflow-y:auto; }
  .owner-shell .layout:has(.navfoot > a[data-nav="settings"][aria-current="page"]) > .content { position:fixed; z-index:41; inset-block:4vh; inset-inline-start:calc(max(var(--space-24), 50vw - 640px) + 17rem); inset-inline-end:max(var(--space-24), calc(50vw - 640px)); box-sizing:border-box; block-size:auto; min-block-size:0; margin:0; border:0; border-inline-start:1px solid var(--color-border); border-start-end-radius:var(--radius-panel); border-end-end-radius:var(--radius-panel); background:var(--color-surface); box-shadow:0 0 0 200vmax color-mix(in srgb, var(--color-ink) 38%, transparent); overflow-y:auto; }
  .owner-shell .layout:has(.navfoot > a[data-nav="settings"][aria-current="page"]) > .content > main { padding:var(--space-32) var(--space-40) var(--space-40); }
  .owner-shell .layout:has(.navfoot > a[data-nav="settings"][aria-current="page"]) main .sa-close { position:fixed; z-index:42; inset-block-start:calc(4vh + var(--space-12)); inset-inline-end:calc(max(var(--space-24), 50vw - 640px) + var(--space-12)); display:inline-grid; place-items:center; inline-size:36px; block-size:36px; border-radius:var(--radius-chip); color:var(--color-ink-secondary); }
  .owner-shell main .sa-close:hover { background:var(--color-sand); color:var(--color-ink); }
  .owner-shell main .sa-close > .xi { inline-size:18px; block-size:18px; }
}

/* rounder: fields with soft corners, a search field as one bubble */
.owner-shell main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden]), select, textarea) { border-radius:var(--radius-card); }
.owner-shell main :is(input[type=search], .field-search, .field-search input) { border-radius:var(--radius-chip); }
.owner-shell main .ss-form .ss-row input { block-size:44px; padding-inline:var(--space-20); border-color:var(--color-border); background-color:var(--color-paper); }
.owner-shell main .ss-form .ss-row input:hover, .owner-shell main .ss-form .ss-row input:focus { border-color:var(--color-border); background-color:var(--color-surface); }
/* Settings' menu: rows, each with its round mark, no frames */
.owner-shell main ul.sa-index-list.sa-index-list { display:flex; flex-direction:column; gap:0; }
.owner-shell main ul.sa-index-list.sa-index-list > li { border:0; border-radius:var(--radius-panel); background:transparent; box-shadow:none; }
.owner-shell main ul.sa-index-list.sa-index-list > li:hover { border:0; background:var(--color-sand); }
.owner-shell main ul.sa-index-list.sa-index-list > li > a { display:grid; grid-template-columns:minmax(0, 1fr) auto; align-items:center; gap:var(--space-12); padding:var(--space-12); }
.owner-shell main ul.sa-index-list.sa-index-list .sa-menu-name { flex-direction:row; align-items:center; gap:var(--space-16); }
.owner-shell main ul.sa-index-list.sa-index-list .sect-ic { border-radius:var(--radius-chip); }
.owner-shell main section.sa-menu { margin-block-start:var(--space-24); }
@media (min-width:1000px) {
  .owner-shell .layout:has(.navfoot > a[data-nav="settings"][aria-current="page"]):not(:has(> .sect)) > .content { inset-inline-start:max(var(--space-24), calc(50vw - 640px)); border:0; border-radius:var(--radius-panel); }
}

/* Settings opens from the face at the rail's foot, so the rail keeps no second way in */
.owner-shell .layout .side .navfoot > a.navlink.nav-desktop[data-nav="settings"] { display:none; }

/* Settings' search: one bubble as wide as the window, its button inside it */
.owner-shell main form.ss-form { inline-size:100%; max-inline-size:none; }
.owner-shell main .ss-form .ss-row { position:relative; display:block; }
.owner-shell main .ss-form .ss-row input { box-sizing:border-box; inline-size:100%; max-inline-size:none; block-size:48px; padding-inline:var(--space-20) 7rem; }
.owner-shell main .ss-form .ss-row .btn { position:absolute; inset-block:6px; inset-inline-end:6px; min-block-size:0; block-size:36px; padding-inline:var(--space-20); border:0; background:var(--color-ink); color:var(--color-surface); }
/* typing boxes: a soft fill instead of a drawn frame; a box of several lines is as tall as its words */
.owner-shell .layout .content main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden],.bare), select, textarea:not(.bare)) { border:1px solid transparent; border-radius:var(--radius-card); background-color:color-mix(in srgb, var(--color-ink) 5%, var(--color-surface)); }
.owner-shell .layout .content main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden],.bare), select, textarea:not(.bare)):hover { border-color:transparent; background-color:color-mix(in srgb, var(--color-ink) 8%, var(--color-surface)); }
.owner-shell .layout .content main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden],.bare), select, textarea:not(.bare)):focus { border-color:var(--color-control-line); background-color:var(--color-surface); }
.owner-shell .layout .content main textarea:not(.bare) { field-sizing:content; min-block-size:2.75rem; max-block-size:18rem; }
.owner-shell main #profile-form textarea { min-block-size:2.75rem; }
.owner-shell main .set-rows .fr-c > select { field-sizing:content; inline-size:auto; min-inline-size:11rem; max-inline-size:100%; }
.owner-shell .layout .content main :is(input[type=search]:not(.bare), .field-search, .field-search input:not(.bare)) { border-radius:var(--radius-chip); }
/* The owner, 2026-12-15: Copilot's box is drawn by its ring, so the field under it has the ring's corners and no grey of its own. */
.owner-shell .layout .content main .cp-composer textarea:not(.bare):is(*, :hover, :focus) { border-color:transparent; border-radius:var(--radius-panel); background-color:transparent; }

/* one search bar everywhere: a bubble as wide as its place, its button inside it */
.owner-shell main form.search-form { inline-size:100%; max-inline-size:none; }
.owner-shell main form.search-form .search-row { position:relative; display:block; }
.owner-shell main form.search-form .search-field { display:block; inline-size:100%; max-inline-size:none; }
.owner-shell .layout .content main form.search-form .search-field input { box-sizing:border-box; inline-size:100%; max-inline-size:none; block-size:48px; padding-inline-end:7rem; border-radius:var(--radius-chip); }
.owner-shell main form.search-form .search-row > .btn { position:absolute; inset-block:6px; inset-inline-end:6px; min-block-size:0; block-size:36px; padding-inline:var(--space-20); border:0; background:var(--color-ink); color:var(--color-surface); }
.owner-shell .layout .content main .field-search input { block-size:44px; }
/* one form everywhere: a section says its name large; a field sits under its own name; a set of ticks is chips; Save ends the form on its far side */
.owner-shell main section.set-sec > .set-h.set-h { margin-block-end:var(--space-20); font-size:var(--font-size-title); }
.owner-shell main .set-rows > .setrow.setrow.setrow.setrow:not(.wk-day):has(> .fr-c > :is(input:not([type=checkbox],[type=radio]), select, textarea, .langs, fieldset.choices)) { display:flex; flex-direction:column; align-items:stretch; gap:var(--space-8); padding-block:var(--space-12); border:0; }
.owner-shell main .set-rows > .setrow:not(.wk-day):has(> .fr-c > :is(input:not([type=checkbox],[type=radio]), select, textarea, .langs, fieldset.choices)) > .fr-l { display:flex; flex-direction:column; gap:var(--space-4); }
.owner-shell main .set-rows > .setrow:not(.wk-day):has(> .fr-c > :is(input:not([type=checkbox],[type=radio]), select, textarea, .langs, fieldset.choices)) > .fr-l .fr-name { font-size:var(--font-size-small); font-weight:600; }
.owner-shell main .set-rows > .setrow > .fr-c > :is(input:not([type=checkbox],[type=radio]), textarea) { box-sizing:border-box; inline-size:100%; }
.owner-shell main :is(.langs, fieldset.choices) { display:flex; flex-wrap:wrap; gap:var(--space-8); }
.owner-shell main fieldset.choices > legend { margin-block-end:var(--space-8); }
.owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck) { position:relative; display:inline-flex; align-items:center; box-sizing:border-box; min-block-size:40px; padding:0 var(--space-16); gap:var(--space-8); border:1px solid var(--color-control-line); border-radius:var(--radius-chip); background:var(--color-surface); font-size:var(--font-size-small); font-weight:500; cursor:pointer; }
.owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck):hover { border-color:var(--color-ink); }
.owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck) input { position:absolute; inset:0; inline-size:100%; block-size:100%; margin:0; opacity:0; cursor:pointer; }
.owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck):has(input:checked) { border-color:var(--color-ink); background:var(--color-ink); color:var(--color-surface); }
.owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck):has(input:checked)::before { content:""; flex:none; inline-size:9px; block-size:5px; position:relative; inset-block-start:-2px; border-inline-start:2px solid currentColor; border-block-end:2px solid currentColor; transform:rotate(-45deg); }
.owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck):has(input:focus-visible) { box-shadow:0 0 12px 1px var(--color-focus-edge); }
.owner-shell main form .set-save { display:flex; flex-direction:row-reverse; justify-content:flex-start; gap:var(--space-8); margin-block-start:var(--space-32); padding-block-start:var(--space-20); border-block-start:1px solid var(--color-border); }
@media (max-width:720px) {
  .owner-shell main :is(.langs .chkbox, fieldset.choices > label.pcheck) { min-block-size:44px; }
  .owner-shell main section.set-sec > .set-h.set-h { margin-block-end:var(--space-8); font-size:var(--font-size-field); }
  .owner-shell main .set-rows > .setrow.setrow.setrow.setrow:not(.wk-day):has(> .fr-c > :is(input:not([type=checkbox],[type=radio]), select, textarea, .langs, fieldset.choices)) { padding-block:var(--space-8); }
  .owner-shell main form .set-save { margin-block-start:var(--space-16); padding-block-start:var(--space-12); }
}

.owner-shell main .set-rows > .setrow:not(.wk-day) > .fr-c > select { align-self:flex-start; }
.owner-shell main .set-rows > .setrow:not(.wk-day) > .fr-c > input:not([type=checkbox],[type=radio]) { inline-size:min(100%, 28rem); }
.owner-shell main .set-rows > .setrow:not(.wk-day) > .fr-c > input:is([type=number], [inputmode=numeric], [inputmode=decimal]) { inline-size:9rem; }
.owner-shell main fieldset.choices { margin-block-end:var(--space-12); }

/* The Inbox mark on the rail and the phone bar (the owner, 2026-12-09: "this plus nine thing looks so bad"): one small dot says someone waits; the figure stays for a screen reader's label and inside the Inbox. */
.owner-shell .layout nav.side .navcount.navcount { position:absolute; inset-block-start:var(--space-8); inset-inline-start:calc(50% + var(--space-8)); inset-inline-end:auto; inline-size:8px; block-size:8px; min-inline-size:0; margin:0; padding:0; overflow:hidden; font-size:0; line-height:0; color:transparent; background:var(--color-cue); border-radius:var(--radius-chip); box-shadow:none; }
`;

/** The door wears the same field as the shell. */
export const DOOR_LIFT_CSS = `
/* The door: the shell's own magenta field behind, the form as one lit card */
body.door { min-block-size:100vh; background:radial-gradient(70% 55% at 50% 110%, var(--color-rail-shadow), transparent), linear-gradient(180deg, var(--color-rail-top), var(--color-rail-bottom)) fixed; }
body.door .login .door-top { border:0; }
body.door .login .brand > span { font-size:var(--font-size-title); }
body.door .login main.card { border:0; border-radius:var(--radius-panel); box-shadow:0 0 0 1px var(--color-rail-bottom), 0 32px 64px -32px var(--color-rail-shadow); padding:var(--space-40) var(--space-32); }
body.door .login main.card h1 { font-size:var(--font-size-hero); letter-spacing:-0.022em; }
body.door .login main.card :is(input, select) { background:var(--color-paper); border-color:var(--color-border); }
body.door .langmenu > summary { background:var(--color-surface); }
`;
