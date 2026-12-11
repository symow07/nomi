/**
 * Shared owner theme and overview layouts. Every signed-in shell links this
 * sheet. `.split` scopes the full-width Today/Inbox layout; `.owner-shell`
 * makes their navigation and palette consistent with all existing pages.
 */

/** The page gutter centres the overview while retaining room for the rail. */
const GUT = `max(var(--space-24), calc((100% - 1240px) / 2))`;
/** Block 3 uses the same separate scrolling region / tab row as the conversation. */
const RECORD_PAGE = '.owner-shell .layout:has(main :is(.customer-record, .order-record, .customer-orders, .saved-replies-page, .calendar-page, .customer-tools:is(.tool-contacts, .tool-sequences, .tool-sequence, .tool-find, .tool-write, .tool-suppress)))';

export const SPLIT_CSS = `
/* Rule 38 / 86: the English words isolate direction without changing page alignment. */
.owner-shell bdi[lang="en"] { text-align:match-parent; }

.split {
  /* The UI correction (2026-11-13, audit F01): one sans for the working app, titles and names included. */
  --font-voice:var(--font-family);
  --color-brand:var(--color-ink);
  --color-assistant:var(--color-ink);
  --color-ok-wash:var(--color-surface); --color-warn:var(--color-ink); --color-warn-wash:var(--color-surface);
  --shadow-lift1:none; --shadow-lift2:none; --shadow-lift3:none;
  background:var(--color-paper);
}

/* A customer with no photo: a neutral initial, one colour for everyone. */
.split .face { background:var(--color-sand); color:var(--color-ink-secondary); }

/* The rail */
.split nav.side { background:var(--color-paper); border-inline-end:1px solid var(--color-border); }
.split nav.side a.navlink.active { background:var(--color-sand); box-shadow:none; color:var(--color-ink); }
.split nav.side a.navlink.active .ni { color:var(--color-ink); }
.owner-shell .sp-me { display:flex; align-items:center; gap:var(--space-8); min-height:44px; padding:var(--space-4) var(--space-8); color:var(--color-ink);
  font-size:var(--font-size-small); text-decoration:none; border-radius:var(--radius-control); }
.owner-shell .sp-me:hover { background:var(--color-sand); }

/* The page: a keyboard's focus never lands under the phone's tab bar */
html:has(body.split) { scroll-padding-block-end:96px; }
.split main.wide { max-inline-size:none; padding:0; }
.sp { padding-block-end:var(--space-32); }
.sp-head { position:relative; display:flex; align-items:flex-start; justify-content:space-between; gap:var(--space-16);
  padding:var(--space-32) ${GUT} var(--space-24); }
.sp-head { isolation:isolate; }
.sp-panels { position:relative; }
.sp-headmark { display:none; }
.split h1.page { margin:0; font-family:var(--font-family); font-size:var(--font-size-overview-title); font-weight:600; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); color:var(--color-ink); }
html[lang="ar"] .split h1.page, html[lang="zh"] .split h1.page { letter-spacing:0; line-height:1.3; }
.sp-sub { margin:var(--space-4) 0 0; font-size:var(--font-size-small); color:var(--color-ink); }
.sp-new { flex:none; margin:0; }
.sp-panels { display:grid; grid-template-columns:minmax(0, 1.15fr) minmax(0, 1fr); gap:var(--space-24); padding-inline:${GUT}; align-items:start; }
.sp-panels.is-one { grid-template-columns:minmax(0, 840px); }
.sp-start { padding-inline:${GUT}; }
.sp-setup { padding:0 ${GUT} var(--space-24); }
.sp-start { padding-block-end:var(--space-24); }
/* Jury fix C8: who waits at a glance, and the iPhone's home-screen step. */
.sp-waiting { margin:0 0 var(--space-12); }
.sp-wold { margin:0; color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
.sp-wchips { display:flex; flex-wrap:wrap; gap:var(--space-8); margin:var(--space-8) 0 0; padding:0; list-style:none; }
.sp-wchip { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:36px; padding:0 var(--space-12); border:1px solid var(--color-border);
  border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink); font-size:var(--font-size-caption); text-decoration:none; }
.sp-wchip:hover { background:var(--color-sand); }
.sp-wchip svg, .sp-wchip .mi { flex:none; inline-size:16px; block-size:16px; }
@media (max-width:760px) { .sp-wchip { min-block-size:44px; } }
.sp-a2hs p { margin:var(--space-8) 0 var(--space-12); }
.sp-a2hs[hidden] { display:none; }
@media (max-width: 1100px) { .sp-panels { grid-template-columns:minmax(0, 1fr); } }

/* A panel: a heading on the paper, then flat cards with a hairline */
.sp-panel { display:grid; gap:var(--space-12); min-inline-size:0; }
.sp-phead { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); min-block-size:44px; }
.sp-phead h2 { display:flex; align-items:center; gap:var(--space-8); margin:0; font-family:var(--font-voice); font-size:var(--font-size-title); font-weight:500; line-height:1.3; letter-spacing:0; color:var(--color-ink); }
.sp-phead .ni { inline-size:22px; block-size:22px; }
.sp-phead .deeper { margin:0; font-size:var(--font-size-small); }
.sp-phead .sp-cap { margin:0; }
.sp-card { padding:var(--space-20); background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); min-inline-size:0; }
.sp-card > *:first-child { margin-block-start:0; }
.sp-card h3 { margin:0; font-family:var(--font-voice); font-size:var(--font-size-title); font-weight:500; line-height:1.3; letter-spacing:0; color:var(--color-ink); }
.sp-cap { margin:0 0 var(--space-12); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.sp-card h3.sp-cap { margin-block-end:var(--space-16); font-family:inherit; font-size:var(--font-size-small); font-weight:500; line-height:1.4; color:var(--color-ink-secondary); }
.sp-phead h3.sp-cap { margin:0; }
/* Today: a panel's parts are ruled apart on the page, under its heading — no box around them (audit F05: the box round
   the whole panel was a container round containers; a card is kept for the one decision waiting, an independent unit).
   The Inbox's list keeps its sheet: one white working surface. */
.sp-sheet { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); min-inline-size:0; }
.sp-panel > .sp-sheet { background:transparent; border:0; border-radius:0; border-block-start:1px solid var(--color-border); }
.sp-sheet > .sp-card { background:transparent; border:0; border-radius:0; border-block-start:1px solid var(--color-border); padding-block:var(--space-16); }
.sp-panel > .sp-sheet > .sp-card { padding-inline:0; }
.sp-sheet > .sp-card:first-child { border-block-start:0; }
.sp-sheet > .sp-decide { padding-block-start:var(--space-20); }
.sp-sheet > .sp-door { padding-block:var(--space-12); }

/* Primary actions, including Send, are black. Secondary actions are outlined. */
.sp-btn { display:inline-flex; align-items:center; justify-content:center; min-block-size:44px; padding:0 var(--space-20); cursor:pointer;
  font:inherit; font-size:var(--font-size-small); font-weight:500; color:var(--color-ink); background:var(--color-surface);
  border:1px solid var(--color-control-line); border-radius:var(--radius-control); }
.sp-btn:hover { background:var(--color-sand); }
.sp-btn:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
.sp-btn.sp-send { color:var(--color-surface); background:var(--color-ink); border-color:var(--color-ink); }
.sp-btn.sp-send:hover { background:var(--color-ink); filter:brightness(0.92); }
.sp-btn.sp-quiet { min-block-size:36px; padding-inline:var(--space-12); font-size:var(--font-size-caption); }
.sp-remind { margin:0; }

/* The decision card */
.sp-who { display:flex; align-items:center; gap:var(--space-16); min-inline-size:0; }
.sp-who .face { inline-size:72px; block-size:72px; font-size:var(--font-size-display); }
/* The face (or the door round it) never gives up its width to the name: at 320 px it shrank under "5,000 pcs". */
.sp-who > .face, .sp-who > a { flex:none; }
.sp-who-t { min-inline-size:0; }
.sp-name { display:block; font-family:var(--font-voice); font-size:var(--font-size-title); font-weight:500; line-height:1.3; color:var(--color-ink); text-decoration:none; overflow-wrap:anywhere; }
.sp-deal { display:flex; align-items:center; gap:var(--space-8); margin:var(--space-4) 0 0; font-size:var(--font-size-small); color:var(--color-ink); }
.sp-from { margin:var(--space-4) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.sp-thumb { display:inline-block; flex:none; inline-size:36px; block-size:36px; object-fit:cover; border-radius:var(--radius-control); background:var(--color-sand); }
.sp-thumb-s { inline-size:28px; block-size:28px; }
.sp-thumb-none { background:transparent; }
.sp-q { margin:var(--space-16) 0 var(--space-8) !important; font-size:var(--font-size-display) !important; font-weight:400 !important; line-height:1.25 !important; }
.sp-form { margin:0; }
.sp-reply { display:block; inline-size:100%; margin:0 0 var(--space-12); padding:var(--space-12); font:inherit; font-size:var(--font-size-small); line-height:1.55; color:var(--color-ink);
  background:var(--color-paper); border:1px solid var(--color-control-line); border-radius:var(--radius-control); resize:none; field-sizing:content; }
.sp-reply:focus { background:var(--color-surface); }
.sp-acts { display:flex; flex-wrap:wrap; gap:var(--space-8); }
.sp-window { margin:var(--space-8) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.sp-decide details.reading { margin-block-start:var(--space-12); }

/* What else waits */
.sp-also { margin-block-start:var(--space-16); padding-block-start:var(--space-16); border-block-start:1px solid var(--color-border); }
.sp-also:first-child { margin-block-start:0; padding-block-start:0; border-block-start:0; }
.split .tw-head, .split .tw-need { color:var(--color-ink); }
.split .tw-note { background:transparent; border:0; padding:0; margin:0 0 var(--space-12); }
.split .notlive { margin:0 0 var(--space-12); color:var(--color-ink); font-size:var(--font-size-small); }
.split .today-foot { margin:0; font-size:var(--font-size-caption); }
.sp-notices:empty { display:none; }

/* The stage strip */
.sp-stages { display:flex; margin:0; padding:0; list-style:none; }
.sp-stages li { position:relative; flex:1 1 0; min-inline-size:0; display:flex; flex-direction:column; align-items:center; text-align:center; padding-block-start:var(--space-20); }
.sp-stages li::before { content:""; position:absolute; inset-block-start:6px; inset-inline-start:50%; inline-size:100%; block-size:1px; background:var(--color-border); }
.sp-stages li:last-child::before { display:none; }
.sp-dot { position:absolute; inset-block-start:0; z-index:1; inline-size:13px; block-size:13px; border-radius:50%; background:var(--color-surface); border:2px solid var(--color-border); }
.sp-stages li.is-done .sp-dot { background:var(--color-ok); border-color:var(--color-ok); }
.sp-stages li.is-waiting .sp-dot { border-color:var(--color-accent); }
.sp-stage { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.sp-fig { font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); font-variant-numeric:lining-nums; }
.sp-val { font-size:var(--font-size-caption); color:var(--color-ink); font-variant-numeric:lining-nums; overflow-wrap:anywhere; }

/* Rows */
.sp-rows { display:block; margin:0; padding:0; list-style:none; }
.sp-row { display:grid; grid-template-columns:36px minmax(0, 1fr) 28px 96px 72px 40px 16px; align-items:center; gap:var(--space-8) var(--space-12); min-block-size:52px; padding-block:var(--space-8);
  color:var(--color-ink); text-decoration:none; border-block-start:1px solid var(--color-border); }
.sp-rows li:first-child .sp-row { border-block-start:0; }
.sp-row .face { inline-size:36px; block-size:36px; font-size:var(--font-size-small); }
.sp-rname { display:block; text-align:match-parent; font-size:var(--font-size-small); font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
/* A name in the other direction keeps the page's edge: its own "end" is the page's "start". */
[dir="rtl"] .sp-rname:dir(ltr), [dir="ltr"] .sp-rname:dir(rtl) { text-align:end; }
.sp-rval { font-size:var(--font-size-small); text-align:end; font-variant-numeric:lining-nums tabular-nums; white-space:nowrap; }
.sp-rday { font-size:var(--font-size-caption); color:var(--color-ink-secondary); text-align:end; white-space:nowrap; }
.sp-chip { justify-self:start; padding:2px var(--space-8); font-size:var(--font-size-caption); line-height:1.5; white-space:nowrap; color:var(--color-ink-secondary); background:var(--color-sand); border-radius:var(--radius-chip); }
.sp-chip.is-done { color:var(--color-ok); background:var(--color-surface); }
.sp-chip.is-waiting { color:var(--color-ink); background:var(--color-surface); }
.sp-row .go { justify-self:end; color:var(--color-ink-secondary); }
.sp-row.sp-entry { grid-template-columns:36px minmax(0, 1fr) 96px 72px 60px 16px; }


/* The Inbox: its views over one flat sheet of Today's rows */
.si-body { position:relative; padding-inline:${GUT}; }
.si-tabs { display:flex; gap:var(--space-4); margin-block-end:var(--space-12); overflow-x:auto; scrollbar-width:none; border-block-end:1px solid var(--color-border); }
.si-tab { display:inline-flex; flex:none; align-items:center; gap:var(--space-8); min-block-size:44px; padding-inline:var(--space-12); font-size:var(--font-size-small); color:var(--color-ink-secondary); text-decoration:none; white-space:nowrap; border-block-end:2px solid transparent; }
.si-tab:hover { color:var(--color-ink); }
.si-tab.on { color:var(--color-ink); font-weight:600; border-block-end-color:var(--color-ink); }
.si-tab:focus-visible, .si-fil:focus-visible, .si-door:focus-visible::after { outline:2px solid transparent; outline-offset:-2px; box-shadow:inset 0 0 10px 1px var(--color-focus-edge) !important; }
.si-tabn { font-size:var(--font-size-caption); font-weight:400; font-variant-numeric:lining-nums tabular-nums; }
.si-tools { display:grid; gap:var(--space-8); padding:var(--space-16) var(--space-20) var(--space-8); border-block-end:1px solid var(--color-border); }
.si-search { display:flex; gap:var(--space-8); margin:0; }
.split .si-search input[type="search"] { flex:1 1 auto; inline-size:auto; min-inline-size:0; margin:0; box-shadow:none; background:var(--color-paper); }
.split .si-search input[type="search"]:focus { background:var(--color-surface); }
.si-filters { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0 var(--space-16); }
.si-fils { display:flex; align-items:center; gap:var(--space-4); min-inline-size:0; overflow-x:auto; scrollbar-width:none; }
.si-fil { position:relative; isolation:isolate; display:inline-flex; flex:none; align-items:center; min-block-size:44px; padding-inline:var(--space-12); font-size:var(--font-size-caption); color:var(--color-ink-secondary); text-decoration:none; white-space:nowrap; border-radius:var(--radius-control); }
.si-fil:hover { color:var(--color-ink); }
.si-fil.on { color:var(--color-ink); font-weight:600; }
/* The chosen one is a chip within its 44 px of reach. */
.si-fil.on::before { content:""; position:absolute; z-index:-1; inset-block:var(--space-8); inset-inline:0; background:var(--color-sand); border-radius:var(--radius-chip); }
.si-found { margin:0 0 var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.si-list { padding-inline:var(--space-20); }
.si-group + .si-group { border-block-start:1px solid var(--color-border); }
.si-group > .sp-cap { margin:0; padding-block:var(--space-12) var(--space-4); font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); }
.si-group > h2.sp-cap + .sp-rows li:first-child .sp-row { border-block-start:0; }
/* N2: Today is longer in some languages; its own content width ends before the chevron. */
.si-row { position:relative; grid-template-columns:8px 36px minmax(0, 1fr) 28px 96px 88px minmax(8.5em, max-content) 16px; }
.si-row .si-face { position:relative; z-index:1; display:block; line-height:0; border-radius:50%; }
.si-dot { display:flex; align-items:center; justify-content:center; }
.split .si-dot .row-dot { flex:none; inline-size:8px; block-size:8px; border-radius:50%; background:var(--color-accent); }
.si-who { min-inline-size:0; }
.si-door { display:flex; align-items:center; gap:var(--space-8); min-inline-size:0; color:inherit; text-decoration:none; }
.si-door .sp-rname { min-inline-size:0; }
.si-door::after { content:""; position:absolute; inset:0; border-radius:var(--radius-control); }
.si-row.is-new .sp-rname { font-weight:700; }
.si-line { display:flex; flex-wrap:wrap; align-items:baseline; gap:0 var(--space-8); min-inline-size:0; }
.si-why { font-size:var(--font-size-caption); line-height:1.4; color:var(--color-ink-secondary); }
/* The last message: one faded line, cut by the isolate that holds it. */
.si-said { flex:1 1 40%; display:flex; align-items:baseline; gap:var(--space-4); min-inline-size:0; font-size:var(--font-size-caption); line-height:1.4; color:var(--color-ink-secondary); }
.si-by { flex:none; }
.si-last { flex:1 1 auto; min-inline-size:0; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; text-align:match-parent; }
[dir="rtl"] .si-last:dir(ltr), [dir="ltr"] .si-last:dir(rtl) { text-align:end; }
.si-row.is-needs .si-why { color:var(--color-ink); }
.si-row .sp-rday.is-waiting { color:var(--color-ink); }
.si-ch { flex:none; inline-size:16px; block-size:16px; }
.si-fil .si-ch { margin-inline-end:var(--space-4); }
.si-empty { margin:0; padding-block:var(--space-24); font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.si-empty strong { color:var(--color-ink); font-weight:600; }
.si-emptydoor { padding-block-end:var(--space-24); }
.si-pager { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); min-block-size:44px; padding-inline:var(--space-20); font-size:var(--font-size-small); }
.si-pager .deeper, .si-pager .back { margin:0; }
.list-pager { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); min-block-size:44px; font-size:var(--font-size-small); }
.list-pager .deeper, .list-pager .back { margin:0; }
.si-doors { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-20); padding-block-start:var(--space-16); font-size:var(--font-size-small); }
.si-doors .deeper { margin:0; }

/* The list of who else waits sits on the sheet, at its edge */
.split .tw-list { background:transparent; box-shadow:none; }
.split .tw-item { padding-inline-start:0; }

/* Books */
.sp-money { display:grid; grid-template-columns:minmax(0, 1fr) 150px; gap:var(--space-4) var(--space-16); align-items:end; }
.sp-money h3 { grid-column:1 / -1; }
.sp-inout { margin:var(--space-4) 0 0; font-size:var(--font-size-small); color:var(--color-ink); font-variant-numeric:lining-nums; }
.sp-profit { display:flex; flex-wrap:wrap; align-items:baseline; gap:var(--space-8); margin:var(--space-8) 0 0; font-family:var(--font-voice); font-size:var(--font-size-title); color:var(--color-ink); }
.sp-profit.is-down { color:var(--color-ink); }
.sp-big { font-size:var(--font-size-overview-money); line-height:1.1; font-variant-numeric:lining-nums; }
.sp-trend { display:block; margin:0; }
.sp-tarea { fill:var(--color-ink); fill-opacity:0.1; }
.sp-tline { fill:none; stroke:var(--color-ink); stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.sp-tdot { fill:var(--color-ink); stroke:var(--color-surface); stroke-width:2; }
.sp-trend svg { display:block; inline-size:100%; block-size:auto; overflow:visible; }
.sp-owed { margin:var(--space-4) 0 0; font-size:var(--font-size-small); font-variant-numeric:lining-nums; }
.sp-over { margin:var(--space-4) 0 0; font-family:var(--font-voice); font-size:var(--font-size-title); font-weight:700; color:var(--color-accent); }
.sp-note { margin:var(--space-4) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.sp-late { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-12); margin-block-start:var(--space-12); padding-block-start:var(--space-12); border-block-start:1px solid var(--color-border); font-size:var(--font-size-small); }
.sp-late .face { inline-size:32px; block-size:32px; font-size:var(--font-size-small); }
.sp-late-n { font-weight:500; min-inline-size:0; overflow-wrap:anywhere; }
.sp-late-d { color:var(--color-ink); font-size:var(--font-size-caption); }
.sp-remind { margin-inline-start:auto; }
.sp-door { display:flex; align-items:center; gap:var(--space-12); min-block-size:44px; color:var(--color-ink); text-decoration:none; font-size:var(--font-size-small); }
.sp-door > .go { margin-inline-start:auto; color:var(--color-ink-secondary); }
.sp-door .ni { inline-size:22px; block-size:22px; flex:none; }
.sp-phonedoor { display:none; }

/* Block 2 review: a section has one heading role; the doors keep a 44 px row rhythm. */
.sp-also > .sp-cap { font-size:var(--font-size-title); font-weight:500; color:var(--color-ink); }
.sp-also .doors { gap:0; }
.sp-also .doors .deeper { margin:0; min-block-size:44px; display:flex; align-items:center; }
.sp .sp-chip:not(.is-waiting):not(.is-order), .il-page .sp-chip:not(.is-waiting):not(.is-order) { padding-inline:0; background:transparent; border:0; border-radius:0; }
@media (min-width:721px) {
  .content:has(.sp > .sp-panels.is-one) > .help-door { inset-inline-start:min(calc(100% - 60px), calc(${GUT} + 840px - 44px)); inset-inline-end:auto; }
}
/* A phone: Sales first, Books below, the tab bar at the foot */
@media (max-width: 720px) {
  .split nav.side { position:fixed; inset-block:auto 0; inset-inline:0; z-index:5; padding:var(--space-4) var(--space-4) calc(var(--space-4) + env(safe-area-inset-bottom));
    background:var(--color-surface); border-inline-end:0; border-block-end:0; border-block-start:1px solid var(--color-border); animation:none; }
  .split nav.side .brand, .split .sp-me, .split nav.side a.navlink.sp-notab { display:none; }
  .split nav.side a.navlink { min-block-size:56px; gap:var(--space-4); animation:none; }
  .split nav.side a.navlink.active { background:transparent; font-weight:600; }
  .split nav.side .ni { inline-size:24px; block-size:24px; }
  .split .business-name { display:none; }
  .split .content { padding-block-end:calc(84px + env(safe-area-inset-bottom)); }
  .split .toasts { inset-block-end:calc(84px + env(safe-area-inset-bottom)); }
  .sp-head { display:grid; grid-template-columns:auto minmax(0, 1fr) auto; align-items:center; gap:0 var(--space-12); padding:var(--space-16) var(--space-16) var(--space-12); }
  .sp-headmark { display:block; line-height:0; }
  .sp-headt { display:contents; }
  .sp-headt > :not(h1) { grid-column:1 / -1; grid-row:2; }
  .sp-headt > .live { grid-row:3; }
  .sp-new { grid-column:3; grid-row:1; }
  .sp-new .sp-btn { min-block-size:40px; padding-inline:var(--space-12); }
  .split h1.page { font-size:var(--font-size-overview-phone); }
  .sp-panels { gap:var(--space-20); padding-inline:var(--space-12); }
  .sp-start { padding-inline:var(--space-12); }
  .sp-setup { padding-inline:var(--space-12); }
  .sp-card { padding:var(--space-16); }
  .sp-who .face { inline-size:56px; block-size:56px; font-size:var(--font-size-title); }
  .sp-acts .sp-btn { flex:1 1 auto; }
  .sp-row { grid-template-columns:36px 28px minmax(0, 1fr) auto 14px; grid-template-areas:"face thumb name val go" "face thumb chip day go"; gap:var(--space-4) var(--space-8); }
  .sp-row .face { grid-area:face; }
  .sp-row .sp-thumb { grid-area:thumb; }
  .sp-rname { grid-area:name; }
  .sp-chip { grid-area:chip; }
  .sp-rval { grid-area:val; }
  .sp-rday { grid-area:day; }
  .sp-row .go { grid-area:go; }
  .sp-row.sp-entry { grid-template-columns:36px minmax(0, 1fr) auto 14px; grid-template-areas:"face name val go" "face chip day go"; }
  .si-body { padding-inline:var(--space-12); }
  .si-tools { padding:var(--space-12) var(--space-12) var(--space-4); }
  .si-filters { flex-direction:column; align-items:stretch; }
  .si-list, .si-pager { padding-inline:var(--space-12); }
  .si-tab { padding-inline:var(--space-8); }
  .si-fil { padding-inline:var(--space-8); }
  .si-doors { padding-inline:var(--space-4); }
  .si-row { grid-template-columns:8px 36px 28px auto minmax(0, 1fr) auto 14px; grid-template-areas:"dot face thumb name name val go" "dot face thumb chip why day go" "dot face thumb said said said go"; gap:var(--space-4) var(--space-8); }
  .si-dot { grid-area:dot; }
  .si-row .si-face { grid-area:face; }
  .si-who { display:contents; }
  .si-door { grid-area:name; min-inline-size:0; }
  .si-line { display:contents; }
  .si-why { grid-area:why; align-self:center; min-inline-size:0; }
  .si-said { grid-area:said; }
  .si-row .sp-chip { justify-self:start; align-self:center; }
  .si-row .sp-rday { align-self:center; }
  .sp-money { grid-template-columns:minmax(0, 1fr) 110px; }
  .sp-big { font-size:var(--font-size-hero); }
  .sp-phonedoor { display:block; padding:var(--space-16) var(--space-16) 0; }
}

/* Shared owner shell: every area keeps the same rail and paper. */
/* The UI correction (2026-11-13): the voice is the one sans on every signed-in page (the per-script order comes from
   html[lang], so Chinese and Arabic keep their own face first); figures are tabular wherever they are drawn. */
html .owner-shell { --font-voice:var(--font-family); font-variant-numeric:tabular-nums; }
.owner-shell { --color-brand:var(--color-ink); --color-needs-wash:var(--color-assistant-wash);
  --color-warn:var(--color-ink); --color-warn-wash:var(--color-surface);
  --shadow-lift1:none; --shadow-lift2:none; caret-color:var(--color-ink); scrollbar-color:var(--color-ink-secondary) var(--color-paper); }
.owner-shell ::selection { color:var(--color-surface); background:var(--color-accent); }
/* THE UI CORRECTION (2026-11-13, audit F02) — what waits is said in INK, in weight, with the accent as the dot alone:
   every line the shell colours as "needs" reads in the ink here, and the dot before it keeps the accent. */
.owner-shell .pill.warn, .owner-shell .pill.reason, .owner-shell .chip.draft, .owner-shell .tw-need, .owner-shell .pc-wait, .owner-shell .ir-wait,
.owner-shell .is-needs .cr-why, .owner-shell .is-needs .cr-mark, .owner-shell .draft .held-why, .owner-shell .sig-waiting { color:var(--color-ink); }
.owner-shell .pill.warn::before, .owner-shell .pill.reason::before, .owner-shell .chip.draft::before, .owner-shell .tw-need::before, .owner-shell .pc-wait::before,
.owner-shell .ir-wait::before, .owner-shell .sig-waiting::before { color:var(--color-cue); }
:where(.owner-shell) :focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
/* The seal keeps its own ink: the one place the brand magenta is drawn large. */
.owner-shell .mark { --color-brand:var(--color-cue); }
.owner-shell .row-dot, .owner-shell .si-dot .row-dot { color:var(--color-cue); background:currentColor; }
.owner-shell .wk-scroll { background-image:none; }
.owner-shell .adv-bar { background:var(--color-paper); }
.owner-shell .td-row { mask-image:none; -webkit-mask-image:none; }
.owner-shell .layout { grid-template-columns:224px minmax(0, 1fr); }
.owner-shell nav.side { inline-size:224px; padding:var(--space-24) var(--space-12); background:var(--color-paper); border-inline-end:1px solid var(--color-border); }
.owner-shell nav.side .brand { padding:0 var(--space-12) var(--space-24); gap:var(--space-12); }
.owner-shell nav.side .brandname { min-inline-size:0; font-size:var(--font-size-small); overflow-wrap:anywhere; }
.owner-shell nav.side .brandname small { font-size:var(--font-size-caption); }
.owner-shell nav.side .navgroup { display:flex; flex-direction:column; gap:var(--space-4); }
.owner-shell nav.side .navfoot { margin-block-start:auto; padding-block-start:var(--space-32); }
.owner-shell nav.side :is(a,button).navlink { min-height:48px; padding:10px var(--space-12); gap:var(--space-12); border-radius:var(--radius-control); font-size:var(--font-size-small); color:var(--color-ink); }
/* Where you are: a quiet tile and weight, never a colour alone. */
.owner-shell nav.side a.navlink.active { color:var(--color-ink); background:var(--color-sand); box-shadow:none; font-weight:600; }
.owner-shell nav.side a.navlink.active .ni { color:inherit; }
/* Audit F03: a 20 px working icon in a 48 px target. */
.owner-shell nav.side .ni { inline-size:20px; block-size:20px; flex:none; }
.owner-shell nav.side .navcount { color:var(--color-cue); background:transparent; }
.owner-shell nav.side .navlink:hover { background:var(--color-sand); }
.owner-shell .nav-more { display:none; }
.owner-shell .face { background:var(--color-sand); color:var(--color-ink-secondary); }
.owner-shell .btn.send.needs, .owner-shell .sp-send { color:var(--color-surface); background:var(--color-ink); border-color:var(--color-ink); }
.owner-shell .deeper, .owner-shell .back, .owner-shell .fmore, .owner-shell p a, .owner-shell .reading a { color:var(--color-accent); text-underline-offset:3px; }
.owner-shell .held-all, .owner-shell .notlive, .owner-shell .setup-strip { background:transparent; border:0; border-radius:0; box-shadow:none; color:var(--color-ink); }
.owner-shell .held-all { padding:var(--space-16) 0; border-block-end:1px solid var(--color-border); }
.owner-shell .fwarn, .owner-shell .perr, .owner-shell .fielderr { color:var(--color-ink); }
.owner-shell .sp-profit, .owner-shell .sp-late-d, .owner-shell .notlive { color:var(--color-ink); }
.owner-shell .sp-tline { stroke:var(--color-ink); }
.owner-shell .sp-tarea, .owner-shell .sp-tdot { fill:var(--color-ink); }
.owner-shell .sp-chip.is-waiting { color:var(--color-ink); background:transparent; }
.owner-shell .sp-stages li.is-waiting .sp-dot, .owner-shell .si-dot { color:var(--color-cue); }
.owner-shell .sp-stages li.is-waiting .sp-dot { border-color:currentColor; }
.owner-shell .si-tab.on, .owner-shell .si-fil.on { color:var(--color-accent); border-color:var(--color-accent); }
.owner-shell .sp-phonedoor { display:none; }
.area-nav { padding:var(--space-12) 0 0; border-block-end:1px solid var(--color-border); }
/* Audit F04: the section tabs start where the page's own title starts — the page's column (main's measure and padding),
   or Today's gutter where the page is drawn wide — at every width. */
.area-links { display:flex; flex-wrap:wrap; gap:var(--space-8) var(--space-24); box-sizing:border-box; max-inline-size:var(--measure-column); margin-inline:auto; padding-inline:var(--space-32); }
.content:has(> main.wide) > .area-nav .area-links { max-inline-size:none; margin-inline:0; padding-inline:${GUT}; }
.area-nav a { display:flex; align-items:center; justify-content:center; min-block-size:44px; min-inline-size:44px; font-size:var(--font-size-small); color:var(--color-ink-secondary); border-block-end:2px solid transparent; }
.area-nav a[aria-current] { color:var(--color-accent); font-weight:600; border-block-end-color:var(--color-accent); }
.area-chooser { display:none; }
.sp-priority { padding:0 ${GUT} 32px; }
/* Audit F04: one measure for Today's column — the decision, who else waits and the panel under them line up. */
.sp-priority .sp-decide, .sp-priority .sp-attention, .sp-priority .sp-notices { max-inline-size:840px; }
.sp-priority .sp-decide + .sp-attention { margin-block-start:var(--space-24); }
/* With one panel the head ends where the column ends: "New message" stands over the column, not at the screen's edge. */
@media (min-width:721px) { .sp:has(> .sp-panels.is-one) > .sp-head { box-sizing:content-box; max-inline-size:840px; } }
/* The second test (2026-11-26) - the title, "New message" and the "?" at the page's head stand on one line. */
@media (min-width:721px) { .sp-head { align-items:flex-start; padding-block-start:var(--space-24); } .sp-head > .sp-new { margin-block-start:calc(-1 * var(--space-4)); } }
.sp-priority .sp-reply { background:var(--color-assistant-wash); }
.results-page, .setup-page { max-inline-size:960px; }
.results-header, .setup-intro { max-inline-size:70ch; margin-block-end:var(--space-32); }
.results-page .results-header > .tabs { flex-wrap:wrap; }
.results-page .results-header > .tabs > .tab { white-space:nowrap; }
/* UI Block 6 · F39 — the period and what is counted, one line under the period's tabs. */
.results-page .results-header > .an-since { display:inline; margin:0; }
.results-page .results-header > .tabs { margin-block-end:var(--space-8); }
.results-sections { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-32); }
.results-section { min-inline-size:0; }
.results-section h2 { margin-block:0 var(--space-16); }
.results-totals { margin:0; }
.result-row { display:flex; justify-content:space-between; align-items:baseline; gap:var(--space-24); padding-block:var(--space-12); border-block-end:1px solid var(--color-border); }
.result-row dt { font-size:var(--font-size-base); }
.result-row dd { margin:0; font-variant-numeric:tabular-nums; text-align:end; }
.setup-steps { margin-block:var(--space-32); }
.setup-steps .guide-step { padding:var(--space-20) 0; border-block-start:1px solid var(--color-border); background:transparent; box-shadow:none; border-radius:0; }
.gs-heading { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12) var(--space-20); }
.gs-heading h2 { margin:0; flex:1; }
.gs-heading .deeper { margin:0; }
.gs-heading > form.inline { display:inline-flex; align-items:center; margin:0; }
.gs-help { max-inline-size:70ch; margin-block-start:var(--space-12); }
/* UI Block 6 · F38 — the next step is the one framed card, its instructions open; the others are compact rows. */
.setup-steps .guide-step.next { border:1px solid var(--color-ink); border-radius:var(--radius-card); padding:var(--space-20); background:var(--color-surface); }
.setup-steps .guide-step.next + .guide-step { border-block-start:0; }
.setup-steps .guide-step:not(.next) { padding-block:var(--space-8); }
.setup-steps .guide-step:not(.next) .gs-h { font-size:var(--font-size-base); }
.setup-steps .guide-step:not(.next) .gs-help { margin-block-start:0; }
.setup-steps .guide-step.done .gs-h { color:var(--color-ink-secondary); font-weight:400; }
.gs-progress { margin-block:var(--space-16) 0; }
.gs-progress > summary { font-weight:600; font-size:var(--font-size-base); }
.gs-progress .setup-clock { margin-block:var(--space-12) var(--space-16); }
.gs-progress > summary:focus-visible, .setup-steps summary:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
.readiness-section { margin-block-start:var(--space-40); }
.calendar-page .cal-context { display:grid; gap:var(--space-12) var(--space-24); padding-block:var(--space-8) var(--space-16); border-block-end:1px solid var(--color-border); }
.cal-context .cal-period { margin:0; align-items:start; }
.cal-context-actions { display:flex; flex-wrap:wrap; align-items:end; gap:var(--space-8) var(--space-24); min-inline-size:0; }
.calendar-page .cal-date-choice { display:grid; grid-template-columns:minmax(0, 220px) auto; align-items:end; gap:var(--space-4) var(--space-12); max-inline-size:400px; margin:0; }
.cal-context .cal-tools { margin:0; }
.cal-context .cal-tools[open] { flex-basis:100%; }
.cal-context .cal-tools-in { max-inline-size:none; margin-block-end:0; }
.cal-context .cal-legend { margin:0; gap:var(--space-4) var(--space-12); }
.cal-context .cal-chosen, .cal-context .cal-legend { grid-column:1 / -1; }
.cal-date-choice label { grid-column:1 / -1; font-size:var(--font-size-small); }
.calendar-page .cal-grid { margin:0; border:0; padding:0; }
.calendar-page .cal-grid-label { font-size:var(--font-size-base); min-block-size:44px; }
/* F40: a week grows only for its own names. Equal fractional tracks made one
   crowded day stretch all six weeks. The 2026-11-16 owner decision caps grid
   names at two lines; the three-item cap / +N door and whole agenda names remain.
   On a phone the seven days fit the screen (the phone sheet below). */
.calendar-page .mo { min-inline-size:371px; }
.calendar-page .mo tbody { display:block; }
.calendar-page .mo tr { display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); }
.calendar-page .mo th { width:auto; min-inline-size:0; }
.calendar-page .mo td { height:auto; min-block-size:7.5em; min-inline-size:0; }
.calendar-page .mo-e .face-link { min-inline-size:44px; min-block-size:44px; justify-content:center; }
.calendar-page .mo-d { min-inline-size:44px; min-block-size:44px; }
.calendar-page .mo-more { min-inline-size:44px; min-block-size:44px; }
.calendar-page .dl-who { inline-size:44px; block-size:44px; }
.calendar-page .dl-who .face-link { min-inline-size:44px; min-block-size:44px; justify-content:center; }
.calendar-page .cal-rm .btn { min-inline-size:44px; min-block-size:44px; }
.calendar-page .dl-row.done .face, .calendar-page .mo-e.done .face { opacity:1; }
/* The date and action have their own lines: translated buttons cannot squeeze
   a full customer name into the space left between three fixed-width columns. */
.calendar-page .dl-row { display:grid; grid-template-columns:44px minmax(0, 1fr); gap:var(--space-8) var(--space-12); }
.calendar-page .dl-hour { grid-column:2; inline-size:auto; padding:0; display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-8); }
.calendar-page .dl-who { grid-column:1; grid-row:1 / span 2; }
.calendar-page .dl-go { grid-column:2; min-block-size:44px; }
.calendar-page .dl-row > .cal-rm { grid-column:2; justify-self:start; }
.calendar-page .dl-go:has(> .cal-rm) { flex-wrap:wrap; }
.calendar-page .dl-go > .cal-rm { flex-basis:100%; }
.sp-from .cm-pic { vertical-align:middle; margin-inline-end:var(--space-4); }
.sp-acts-more { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-16); margin-block-start:var(--space-12); }
@media (min-width:1200px) {
  .calendar-page .cal-context { grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); }
  .cal-context .cal-period { flex-direction:column; justify-content:start; }
  .calendar-page .cal-grid { grid-column:1; grid-row:1; }
  .calendar-page .cal-list { grid-column:2; grid-row:1; }
  .calendar-page .cal-grid-label { display:none; }
}
@media (max-width:720px) {
  /* The seven days fit the screen: a day keeps its 44 px and the cell gives up its side padding (Sunday sat 20 px past the edge). */
  .calendar-page .mo { min-inline-size:0; }
  .calendar-page .mo th, .calendar-page .mo td { padding-inline:0; }
  .content:has(.sp, .il-page) > .help-door { inset-block-start:var(--space-8); }
  /* Focus brings the reply plus the following answer row above the layer tab bar. */
  .sp-decide textarea { scroll-margin-block-end:calc(152px + env(safe-area-inset-bottom)); }
  html:has(body.owner-shell) { scroll-padding-block-end:100px; }
  .owner-shell .layout { display:block; }
  .owner-shell .content { padding-block-end:88px; }
  .owner-shell .toasts { inset-block-end:calc(84px + env(safe-area-inset-bottom)); }
  .owner-shell nav.side { position:fixed; inset-block:auto 0; inset-inline:0; inline-size:100%; z-index:5; display:flex; flex-direction:row; align-items:stretch;
    padding:var(--space-4) var(--space-4) calc(var(--space-4) + env(safe-area-inset-bottom)); gap:0; background:var(--color-surface); border-inline-end:0; border-block-end:0; border-block-start:1px solid var(--color-border); overflow:visible; animation:none; }
  .owner-shell nav.side .brand, .owner-shell nav.side a.nav-desktop, .owner-shell nav.side .sp-me { display:none; }
  .owner-shell nav.side .navgroup, .owner-shell nav.side .navfoot { display:contents; }
  .owner-shell nav.side :is(a,button).navlink, .owner-shell nav.side .nav-more > summary { display:flex; flex:1 0 auto; flex-direction:column; justify-content:center; align-items:center;
    min-inline-size:44px; min-block-size:60px; padding:var(--space-4) 0; gap:var(--space-4); font-size:var(--font-size-caption); border:0; animation:none; background:transparent; }
  .owner-shell nav.side a.nav-desktop { display:none; }
  .owner-shell nav.side button.navlink { inline-size:auto; }
  .owner-shell nav.side .navcount { inset-block-start:0; inset-inline-start:calc(50% + 5px); background:var(--color-surface); }
  /* N1: give every whole word its intrinsic width before sharing spare room. No mid-word breaks or smaller type. */
  .owner-shell nav.side .nl-text { flex:none; max-inline-size:none; white-space:normal; overflow:visible; text-overflow:clip; text-align:center; line-height:1.15; overflow-wrap:normal; word-break:normal; }
  .owner-shell nav.side .nav-more { position:relative; display:block; flex:1 0 auto; min-inline-size:44px; }
  .owner-shell nav.side .nav-more > summary { cursor:pointer; list-style:none; }
  .owner-shell .nav-more > summary::-webkit-details-marker { display:none; }
  .owner-shell .nav-more > summary::before { display:none; }
  .owner-shell nav.side .nav-more > summary.active { color:var(--color-accent); font-weight:600; background:var(--color-sand); border-radius:var(--radius-control); }
  .owner-shell .nav-more-menu { position:absolute; inset-block-end:calc(100% + 8px); inset-inline-end:0; min-inline-size:220px; padding:var(--space-8);
    background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-control); }
  .owner-shell .nav-more-menu a { display:flex; gap:var(--space-12); align-items:center; min-block-size:48px; padding:var(--space-8); font-size:var(--font-size-base); }
  .owner-shell .nav-more-menu a[aria-current] { color:var(--color-accent); font-weight:600; }
  /* Jury fix E4: the person's own entry closes the menu, under a rule (the face is not drawn on a phone). The menu scrolls
     when it is taller than the space above the bar. */
  .owner-shell .nav-more-menu .nav-you { border-block-start:1px solid var(--color-border); margin-block-start:var(--space-4); }
  .owner-shell .nav-more-menu { max-block-size:calc(100dvh - 120px); overflow-y:auto; }
  .area-nav { padding:var(--space-8) var(--space-16); }
  .area-links { display:none; }
  .area-chooser { display:block; margin:0; }
  .area-chooser > summary { display:flex; align-items:center; justify-content:space-between; min-block-size:44px; font-size:var(--font-size-base); list-style:none; }
  .area-chooser > summary::before, .area-chooser > summary::-webkit-details-marker { display:none; }
  .area-chooser > div { display:flex; flex-direction:column; padding-block-end:var(--space-8); }
  .area-nav a { min-block-size:48px; border:0; }
  /* Audit F04: where the page IS the section, the chooser is its title — drawn once, the h1 kept for a reader. */
  .area-nav:has(> .area-chooser[data-titled]) { border-block-end:0; }
  /* Jury fix F2 — ONE phone header (DESIGN-20): every chooser is drawn the same way, the area's name small over the
     page's name at the title size, its arrow beside it; the business's name under it. A page whose heading says more
     than the page's name keeps that heading under the chooser, one size down. */
  .area-chooser > summary { justify-content:flex-start; gap:var(--space-8); }
  .area-chooser > summary .ac-page { font-size:var(--font-size-overview-phone); font-weight:600; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); color:var(--color-ink); }
  html[lang="ar"] .area-chooser > summary .ac-page, html[lang="zh"] .area-chooser > summary .ac-page { letter-spacing:0; line-height:1.3; }
  .area-chooser > summary .gi { inline-size:20px; block-size:20px; transform:rotate(90deg); color:var(--color-ink-secondary); }
  .area-chooser[open] > summary .gi { transform:rotate(-90deg); }
  .area-nav .area-chooser:not([data-titled]) > summary .gi { rotate:none; }
  /* The open chooser is a list read down its start edge, groups under their headings (DESIGN-20), not a centred column. */
  .area-nav .area-chooser > div > a { justify-content:flex-start; gap:var(--space-12); padding-inline:var(--space-8); text-align:start; }
  .area-nav .area-chooser .sect-head { padding-inline:var(--space-8); }
  .area-nav .area-chooser > div > .ac-find { padding:var(--space-8) 0 var(--space-12); border-block-end:0; }
  .area-nav:has(> .area-chooser) { border-block-end:0; }
  .content:has(> .area-nav > .area-chooser:not([data-titled])) > main h1.page { font-size:var(--font-size-title); }
  .area-chooser[data-titled] > summary { justify-content:flex-start; gap:var(--space-8); font-size:var(--font-size-overview-phone); font-weight:600; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); color:var(--color-ink); }
  html[lang="ar"] .area-chooser[data-titled] > summary, html[lang="zh"] .area-chooser[data-titled] > summary { letter-spacing:0; line-height:1.3; }
  .area-chooser[data-titled] > summary .gi { inline-size:20px; block-size:20px; transform:rotate(90deg); color:var(--color-ink-secondary); }
  .area-chooser[data-titled][open] > summary .gi { transform:rotate(-90deg); }
  .content:has(> .area-nav > .area-chooser[data-titled]) > main h1 { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-headmark { display:none; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-head { grid-template-columns:minmax(0, 1fr) auto; padding-block-start:var(--space-4); }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-headt > :not(h1) { grid-column:1 / -1; grid-row:2; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-headt > .live { grid-column:1 / -1; grid-row:3; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-new { grid-column:2; }
  /* The cleanup (2026-11-26) - Today's title is said once (no area name over the same word), and "New message" stands
     in the title's row. Only the button is lifted there, out of the head's flow: the head itself stays below the
     chooser and covers no part of it, so a press on the title always reaches the title. */
  .content:has(.sp-head) > .area-nav > .area-chooser[data-titled] .ac-area { display:none; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-head { padding-block-start:0; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-new { position:absolute; inset-block-start:calc(-44px - var(--space-8)); inset-inline-end:var(--space-16); margin:0; }
  .content:has(> .area-nav > .area-chooser[data-titled]) .sp-new .sp-btn { min-block-size:44px; }
  /* ...and it stops short of the "?" at the page's head: the button stands beside it, never under it. */
  .content:has(> .help-door):has(> .area-nav > .area-chooser[data-titled]) .sp-new { inset-inline-end:calc(44px + var(--space-16) + var(--space-8)); }
  /* An open chooser lists its pages where the button stood: the button waits below until it closes. */
  .content:has(> .area-nav > .area-chooser[data-titled][open]) .sp-new { position:static; justify-self:end; margin-block:var(--space-8); }
  /* A row with no stage to say: the name stands in the middle of the row, not over an empty line. */
  .sp-row > .sp-chip:empty { display:none; }
  .sp-row:has(> .sp-chip:empty) { grid-template-areas:"face thumb name val go" "face thumb name day go"; }
  .sp-row:has(> .sp-chip:empty):has(> .sp-rval:empty) { grid-template-areas:"face thumb name day go"; }
  .sp-row:has(> .sp-chip:empty) > .sp-rval:empty { display:none; }
  .sp-priority { padding:0 var(--space-12) var(--space-24); }
  .calendar-page .cal-screen { display:flex; flex-direction:column; }
  .calendar-page .cal-list { order:0; }
  .calendar-page .cal-move { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); gap:var(--space-4); font-size:var(--font-size-small); }
  .calendar-page .cal-move > a { margin:0; min-inline-size:0; white-space:normal; }
  .calendar-page .cal-move > a:last-child { justify-self:end; }
  .calendar-page .cal-move .cal-today { padding-inline:var(--space-8); }
  .calendar-page .cal-grid { order:1; inline-size:100%; }
  .calendar-page .cal-grid-label { display:flex; align-items:center; }
  /* Keep the whole native date ahead of its picker; the button wraps when both cannot fit. */
  .calendar-page .cal-date-choice { display:flex; flex-wrap:wrap; align-items:stretch; inline-size:100%; }
  .cal-date-choice label { flex:0 0 100%; min-inline-size:0; }
  .cal-date-choice input { flex:1 1 10em; inline-size:100%; min-inline-size:0; }
  /* A tab bar takes its own row, including wrapped translations and safe area.
     Records scroll above it; no control is painted underneath it, even midway
     through a long page or with JavaScript unavailable. */
  ${RECORD_PAGE} { display:flex; flex-direction:column; block-size:100vh; block-size:100dvh; }
  ${RECORD_PAGE} > nav.side { position:relative; order:2; flex:none; }
  ${RECORD_PAGE} > .content { order:1; flex:1 1 0; min-block-size:0; overflow-y:auto; padding-block-end:var(--space-16); scroll-padding-block:var(--space-16); }
  /* Native keyboard focus scrolls a textarea's caret into view. Give it enough
     margin to reveal the field as well, including when scripts are unavailable. */
  ${RECORD_PAGE} .content :is(input, textarea, select, button, a, summary) { scroll-margin-block:120px; }
  .sp-acts-more { align-items:flex-start; }
  .results-sections { grid-template-columns:minmax(0, 1fr); gap:var(--space-32); }
  .gs-heading { align-items:flex-start; }
  .gs-heading h2 { flex-basis:100%; }
}
/* A row with no product picture gives no column to one: the name stands beside the face, not a thumbnail's width away. */
@media (max-width:720px) {
  .sp-row:has(> .sp-thumb-none) { grid-template-columns:36px 0 minmax(0, 1fr) auto 14px; }
  .sp-row:has(> .sp-thumb-none) > :is(.sp-rname, .sp-chip) { margin-inline-start:calc(-1 * var(--space-8)); }
}

/* Today (rule 147): a head, the day as one band, then two columns: what to do, and how it is going. */
.dy-lead { margin:calc(-1 * var(--space-16)) 0 var(--space-24); padding-inline:${GUT}; font-size:var(--font-size-small); color:var(--color-ink); }
.dy-date { color:var(--color-ink-secondary); }
.dy-date::after { content:"·"; margin-inline:var(--space-8); }
.dy-top { padding-inline:${GUT}; }
.dy-top:has(> .sp-notices:empty):not(:has(> .sp-a2hs:not([hidden]))) { display:none; }
.dy-top > * { margin-block-end:var(--space-16); }
.dy-band { display:grid; grid-template-columns:minmax(200px, 0.6fr) minmax(0, 1.75fr); gap:var(--space-32); align-items:end; margin-inline:${GUT};
  padding:var(--space-24) var(--space-32); background:var(--color-assistant-wash); border-radius:var(--radius-panel); }
.dy-band.is-still { grid-template-columns:minmax(200px, 0.6fr) minmax(0, 1.75fr); align-items:center; }
.dy-sum { min-inline-size:0; }
.dy-band .dy-cap { margin:0; font-family:inherit; font-size:var(--font-size-small); line-height:1.4; font-weight:500; color:var(--color-ink-secondary); letter-spacing:0; }
.dy-figure { margin:var(--space-8) 0 0; font-size:var(--font-size-hero); font-weight:500; line-height:1; letter-spacing:var(--tracking-tight); color:var(--color-ink); font-variant-numeric:lining-nums tabular-nums; }
.dy-what { margin:var(--space-8) 0 0; font-size:var(--font-size-small); color:var(--color-ink); }
.dy-of { color:var(--color-ink-secondary); }
.dy-of { display:block; }
.dy-delta { margin:var(--space-4) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.dy-facts { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-16); margin:var(--space-16) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.dy-facts bdi { color:var(--color-ink); font-weight:600; }
.dy-still { margin:0; max-inline-size:52ch; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.dy-chart { margin:0; min-inline-size:0; }
.dy-chart svg { display:block; inline-size:100%; block-size:auto; overflow:visible; }
.dy-base { stroke:var(--color-border); stroke-width:1; }
.dy-then { fill:none; stroke:var(--color-ink-secondary); stroke-width:1.5; stroke-dasharray:3 5; stroke-linecap:round; opacity:0.6; }
.dy-area { fill:var(--color-cue); fill-opacity:0.06; }
.dy-now { fill:none; stroke:var(--color-cue); stroke-width:2.25; stroke-linecap:round; stroke-linejoin:round; }
.dy-ring { fill:var(--color-surface); stroke:var(--color-cue); stroke-width:1.75; }
.dy-end { fill:var(--color-cue); stroke:var(--color-surface); stroke-width:2; }
.dy-tick { font-size:var(--font-size-caption); fill:var(--color-ink-secondary); }
.dy-legend { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:var(--space-4) var(--space-16); margin-block-start:var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.dy-key { display:inline-flex; align-items:center; gap:var(--space-8); }
.dy-key::before { content:""; inline-size:16px; block-size:0; border-block-start:2px solid var(--color-cue); }
.dy-key.is-then::before { border-block-start:2px dotted var(--color-ink-secondary); }
.dy-key.is-ring::before { inline-size:8px; block-size:8px; border:1.75px solid var(--color-cue); border-radius:var(--radius-chip); box-sizing:border-box; }
@media (prefers-reduced-motion: no-preference) {
  .dy-now { stroke-dasharray:1; stroke-dashoffset:1; animation:dy-draw var(--motion-max) var(--motion-ease) forwards; animation-delay:var(--motion-step); }
  .dy-area, .dy-end, .dy-ring { opacity:0; animation:dy-in var(--motion-normal) var(--motion-ease) forwards; animation-delay:var(--motion-max); }
  @keyframes dy-draw { to { stroke-dashoffset:0; } }
  @keyframes dy-in { to { opacity:1; } }
}

.dy-grid { display:grid; grid-template-columns:minmax(0, 1.75fr) minmax(0, 1fr); gap:var(--space-32) var(--space-48); align-items:start; padding:var(--space-32) ${GUT} 0; }
.dy-main, .dy-side { min-inline-size:0; }
.dy-main > .tw-head { margin:0 0 var(--space-12); font-size:var(--font-size-title); font-weight:500; line-height:1.3; letter-spacing:0; }
/* The reply that is open: the one card on the page, on white, marked at its start in the accent. */
.dy-main > .sp-decide { position:relative; padding:var(--space-20) var(--space-24); border-radius:var(--radius-card); overflow:hidden; }
.dy-main > .sp-decide::before { content:""; position:absolute; inset-block:0; inset-inline-start:0; inline-size:3px; background:var(--color-cue); }
.dy-main > .sp-decide .sp-who { gap:var(--space-12); margin-block-end:var(--space-12); }
.dy-main > .sp-decide .sp-who .face { inline-size:44px; block-size:44px; font-size:var(--font-size-base); }
.owner-shell .dy-main > .sp-decide .sp-reply { background:var(--color-surface); border:0; padding:var(--space-8) 0; font-size:var(--font-size-base); line-height:1.6; border-block-start:1px solid var(--color-border); }
.owner-shell .dy-main > .sp-decide .sp-reply:focus { box-shadow:none !important; outline:0; }
.dy-rows { margin:0; padding:0; list-style:none; }
.dy-row { display:grid; grid-template-columns:16px minmax(0, auto) minmax(0, 1fr) auto 16px; align-items:center; gap:var(--space-12); min-block-size:52px; padding-block:var(--space-8);
  color:var(--color-ink); text-decoration:none; border-block-start:1px solid var(--color-border); }
.dy-rows li:first-child .dy-row { border-block-start:0; }
.dy-main > .sp-decide + .sp-attention .dy-rows li:first-child .dy-row { border-block-start:0; }
.dy-ch { display:inline-flex; inline-size:16px; block-size:16px; }
.dy-ch svg, .dy-ch .si-ch { inline-size:16px; block-size:16px; }
.dy-name { font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dy-why { display:flex; align-items:center; gap:var(--space-8); min-inline-size:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); overflow:hidden; white-space:nowrap; }
.dy-why::before { content:""; flex:none; inline-size:5px; block-size:5px; border-radius:var(--radius-chip); background:var(--color-cue); }
.dy-why bdi { overflow:hidden; text-overflow:ellipsis; }
.dy-age { font-size:var(--font-size-caption); color:var(--color-ink-secondary); white-space:nowrap; }
.dy-row > .go { color:var(--color-ink-secondary); }
.td .sp-also { margin:0; padding:0; border:0; }
.td .sp-waiting { margin-block:var(--space-16) var(--space-8); }
.dy-main > .sp-decide + .sp-attention { margin-block-start:var(--space-16); }

.dy-block { padding-block:var(--space-20); border-block-start:1px solid var(--color-border); }
.dy-side > .dy-block:first-child { padding-block-start:0; border-block-start:0; }
.dy-block .sp-phead { min-block-size:0; margin-block-end:var(--space-12); align-items:baseline; }
.dy-block .sp-phead h2 { display:block; }
.dy-when { margin-inline-start:var(--space-4); font-size:var(--font-size-caption); font-weight:400; color:var(--color-ink-secondary); }
.dy-bars { display:grid; gap:var(--space-12); margin:0; padding:0; list-style:none; }
.dy-bars li { display:grid; grid-template-columns:minmax(0, 1fr) auto auto; align-items:baseline; gap:var(--space-4) var(--space-12); }
.dy-bars .sp-stage { font-size:var(--font-size-small); color:var(--color-ink); }
.dy-bars .sp-val { order:2; color:var(--color-ink-secondary); }
.dy-bars .sp-fig { order:3; min-inline-size:2ch; text-align:end; }
.dy-bar { order:4; grid-column:1 / -1; display:block; inline-size:100%; block-size:4px; border:0; border-radius:var(--radius-chip); background:var(--color-sand); overflow:hidden; appearance:none; -webkit-appearance:none; color:var(--color-cue); }
.dy-bar::-webkit-progress-bar { background:var(--color-sand); }
.dy-bar::-webkit-progress-value { background:currentColor; border-radius:var(--radius-chip); }
.dy-bar::-moz-progress-bar { background:currentColor; border-radius:var(--radius-chip); }
.dy-bar.is-ink { color:var(--color-ink); }
.dy-bar.is-soft { color:var(--color-ink-secondary); }
.dy-block .sp-money { display:block; }
.dy-block .sp-profit { margin:0 0 var(--space-16); font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.dy-block .sp-profit .sp-big { font-size:var(--font-size-display); font-weight:500; color:var(--color-ink); }
.dy-inout li { grid-template-columns:minmax(0, 1fr); }
.dy-inout .sp-inout { margin:0; }
.dy-owed { margin-block-start:var(--space-20); }
.dy-owed h3 { margin:0; font-size:var(--font-size-small); font-weight:500; color:var(--color-ink-secondary); }
.dy-block .sp-over { font-size:var(--font-size-small); font-weight:600; }
.dy-block > .sp-door { margin-block-start:var(--space-8); }
.dy-side .today-worth { margin:0; }
.dy-side .today-worth .row { flex-direction:column; align-items:flex-start; gap:0; }
.dy-side .today-worth .row.has-face { grid-template-columns:min-content minmax(0, 1fr); align-items:center; }
.dy-side .today-worth .row.has-face > .tw-face { grid-row:1 / 3; align-self:start; }
.dy-side .today-worth .row.has-face > .deeper { grid-column:2; }
.dy-quiet { padding-block:var(--space-12); border-block-start:1px solid var(--color-border); }
.dy-checks > .sp-fig { margin-inline-start:auto; font-variant-numeric:tabular-nums; }
.dy-checks > .sp-fig + .go { margin-inline-start:0; }
.dy-qs { margin:0; padding:0; list-style:none; }
.dy-q { display:grid; grid-template-columns:minmax(0, 1fr) 16px; align-items:center; gap:var(--space-12); min-block-size:44px; padding-block:var(--space-8); border-block-start:1px solid var(--color-border); color:var(--color-ink); text-decoration:none; }
.dy-qs li:first-child .dy-q { border-block-start:0; }
.dy-qtext { min-inline-size:0; overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow-wrap:anywhere; }
.dy-q > .go { color:var(--color-ink-secondary); }
.dy-ask { display:flex; align-items:center; gap:var(--space-8); margin:0; padding-inline:var(--space-16) var(--space-4); min-block-size:48px; background:var(--color-surface);
  border:1px solid var(--color-control-line); border-radius:var(--radius-chip); }
.dy-ask:focus-within { border-color:var(--color-ink); }
.dy-ask .ni { flex:none; inline-size:20px; block-size:20px; color:var(--color-cue); }
.owner-shell .dy-ask input { flex:1 1 auto; min-inline-size:0; block-size:44px; padding:0; font:inherit; font-size:var(--font-size-small); color:var(--color-ink); background:transparent !important; border:0 !important; outline:0; box-shadow:none !important; }
.dy-ask .sp-btn { white-space:nowrap; min-block-size:36px; padding-inline:var(--space-16); border-radius:var(--radius-chip); }
.dy-starters { display:grid; margin-block-start:var(--space-8); }
.dy-starters form { margin:0; }
.dy-starter { display:block; inline-size:100%; min-block-size:44px; padding:0; text-align:start; font:inherit; font-size:var(--font-size-small); color:var(--color-ink-secondary); background:transparent; border:0; cursor:pointer; }
.dy-starter:hover { color:var(--color-ink); }
@media (max-width:1100px) {
  .dy-grid { grid-template-columns:minmax(0, 1fr); }
  .dy-band { grid-template-columns:minmax(0, 1fr); gap:var(--space-16); }
}
@media (max-width:720px) {
  .dy-lead { margin-block:0 var(--space-16); padding-inline:var(--space-16); }
  .dy-date { display:block; }
  .dy-date::after { content:none; }
  .dy-top { padding-inline:var(--space-12); }
  .dy-band { margin-inline:var(--space-12); padding:var(--space-16); }
  .dy-facts, .dy-legend { display:none; }
  .dy-grid { padding:var(--space-24) var(--space-16) 0; }
  .dy-main > .sp-decide { padding:var(--space-16); }
  .dy-row { grid-template-columns:16px minmax(0, 1fr) auto 14px; grid-template-areas:"ch name age go" "ch why why go"; gap:0 var(--space-12); }
  .dy-ch { grid-area:ch; } .dy-name { grid-area:name; } .dy-why { grid-area:why; } .dy-age { grid-area:age; } .dy-row > .go { grid-area:go; }
}
`;
