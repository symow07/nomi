/**
 * The lift (the owner, 2026-12-09, on the page-by-page critique: "I wanted to make it 100 times better", and no more
 * fold-outs that "drop a bunch of boring texts"). One layer over the split sheet, loaded last: titles with weight,
 * lists and figures on white cards with a soft depth, ONE state mark, softer fields, a tint of each person's colour
 * on their face, and the main pages laid out as boards instead of ruled lists. Rule 150.
 */
export const LIFT_CSS = `
/* ── type ── */
.owner-shell main h1.page, .owner-shell main .ca-heading h1 { font-size:var(--font-size-hero); font-weight:650; letter-spacing:-0.022em; line-height:1.15; }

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

/* ── fields ── */
.owner-shell main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden]), select, textarea) { border:1px solid var(--color-border); border-radius:var(--radius-control); background-color:var(--color-surface); box-shadow:0 1px 1px color-mix(in srgb, var(--color-ink) 3%, transparent); }
.owner-shell main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file]), select, textarea):hover { border-color:var(--color-control-line); }
.owner-shell main .field-search { border-radius:var(--radius-control); }

/* ── cards for lists ── */
.owner-shell main :is(ul.ca-customers, div.pa-products) { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); overflow:hidden; padding:0; }
.owner-shell main :is(ul.sa-index-list > li, li.ca-customer, div.prod) { border-block-end:1px solid var(--color-border); }
.owner-shell main :is(ul.sa-index-list > li, li.ca-customer, div.prod):last-child { border-block-end:0; }
.owner-shell main :is(ul.sa-index-list > li, li.ca-customer, div.prod):hover { background:var(--color-paper); }

/* ── Settings home: a board of cards ── */
.owner-shell main .settings-area .sa-content { max-inline-size:1180px; }
.owner-shell main .sa-menu { margin-block-start:var(--space-32); }
.owner-shell main .sa-menu-h { font-size:var(--font-size-caption); font-weight:600;  color:var(--color-ink-secondary); margin-block-end:var(--space-12); }
.owner-shell main ul.sa-index-list { display:grid; grid-template-columns:repeat(auto-fill, minmax(300px, 1fr)); gap:var(--space-16); }
.owner-shell main ul.sa-index-list > li { border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main ul.sa-index-list > li:last-child { border-block-end:1px solid var(--color-border); }
.owner-shell main ul.sa-index-list > li:hover { background:var(--color-surface); transform:translateY(-2px); border-color:color-mix(in srgb, var(--color-cue) 35%, var(--color-border)); }
.owner-shell main ul.sa-index-list > li > a { display:grid; grid-template-columns:1fr auto; align-items:start; gap:var(--space-12); block-size:100%; box-sizing:border-box; padding:var(--space-20); }
.owner-shell main ul.sa-index-list .sa-menu-name { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-16); min-inline-size:0; }
.owner-shell main ul.sa-index-list .sect-ic { box-sizing:content-box; inline-size:20px; block-size:20px; padding:10px; border-radius:var(--radius-card); background:color-mix(in srgb, var(--color-cue) 7%, var(--color-surface)); color:var(--color-cue); }
.owner-shell main ul.sa-index-list .sa-menu-words > span:first-child { font-size:var(--font-size-base); font-weight:600; }
.owner-shell main ul.sa-index-list .sa-menu-desc { margin-block-start:0; line-height:1.45; }
.owner-shell main ul.sa-index-list .sa-menu-end .go { display:none; }
.owner-shell main .ss-form { max-inline-size:560px; }
.owner-shell main .ss-label { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); }
.owner-shell main .ss-row input { block-size:44px; border-radius:var(--radius-chip); padding-inline:var(--space-20); }

/* ── Assistant overview: a status band, three figures, three doors ── */
.owner-shell main .aa-overview { max-inline-size:1180px; }
.owner-shell main .aa-status { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-16); margin-block:var(--space-20) var(--space-32); padding:var(--space-16) var(--space-20); border:1px solid color-mix(in srgb, var(--color-cue) 14%, var(--color-border)); border-radius:var(--radius-panel); background:linear-gradient(100deg, var(--color-rail-top), var(--color-surface) 60%); box-shadow:var(--shadow-lift1); }
.owner-shell main .aa-status > p { flex:1; margin:0; }
.owner-shell main .aa-status .pill { margin:0; background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border); }
.owner-shell main .aa-work > h2 { font-size:var(--font-size-caption); font-weight:600;  color:var(--color-ink-secondary); border:0; margin-block-end:var(--space-12); }
.owner-shell main ul.aa-doors { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:var(--space-16); border:0; }
.owner-shell main ul.aa-doors > li { border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main ul.aa-doors > li:hover { transform:translateY(-2px); border-color:color-mix(in srgb, var(--color-cue) 35%, var(--color-border)); }
.owner-shell main ul.aa-doors > li > a { display:flex; flex-direction:column-reverse; align-items:flex-start; justify-content:flex-end; gap:var(--space-4); min-block-size:0; padding:var(--space-20); }
.owner-shell main ul.aa-doors > li > a > span:first-child { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.owner-shell main ul.aa-doors .pill { margin:0; padding:0; background:none; color:var(--color-ink); font-size:calc(var(--font-size-title) * 2); font-weight:600; letter-spacing:-0.03em; line-height:1.1; gap:var(--space-8); }
.owner-shell main ul.aa-doors .pill::before { inline-size:8px; block-size:8px; }
.owner-shell main .aa-facts { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:var(--space-16); margin-block-start:var(--space-16); }
.owner-shell main .aa-facts > :is(span, a) { display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; min-block-size:56px; margin:0; padding:var(--space-12) var(--space-20); border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); font-weight:600; }
.owner-shell main .aa-facts > span { background:none; border-style:dashed; font-weight:400; color:var(--color-ink-secondary); }
.owner-shell main .aa-facts > a:hover { border-color:color-mix(in srgb, var(--color-cue) 35%, var(--color-border)); }

/* ── Customers: one toolbar, one table card ── */
.owner-shell main .ca-heading { display:flex; align-items:center; justify-content:space-between; gap:var(--space-16); }
.owner-shell main .ca-heading h1 { margin:0; }
.owner-shell main form.ca-filters { display:grid; grid-template-columns:minmax(240px, 1.2fr) 3fr; align-items:end; gap:var(--space-12); margin-block:var(--space-16) var(--space-8); padding:var(--space-12); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main form.ca-filters .fbar-l { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.owner-shell main form.ca-filters details.fbar-more > summary { display:none; }
.owner-shell main form.ca-filters .fbar-fields { display:grid; grid-template-columns:repeat(6, minmax(0, 1fr)); gap:var(--space-8); margin:0; padding:0; }
.owner-shell main form.ca-filters .fbar-fields > * { min-inline-size:0; margin:0; }
.owner-shell main form.ca-filters :is(select, input) { block-size:36px; min-block-size:36px; font-size:var(--font-size-small); box-shadow:none; background-color:var(--color-paper); }
.owner-shell main .ca-head { margin:0; padding-block:var(--space-8); border:0; font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
.owner-shell main :is(.ca-head, li.ca-customer) { padding-inline:var(--space-16); box-sizing:border-box; }
.owner-shell main .ca-name { font-weight:600; }
/* ── Products ── */
.owner-shell main .pa-head { margin:0; padding:var(--space-8) var(--space-16); border:0; font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); box-sizing:border-box; }
.owner-shell main div.prod { padding-inline:var(--space-16); box-sizing:border-box; }
.owner-shell main .pa-thumb { border-radius:var(--radius-control); }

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
.owner-shell main table.mo { border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); border-collapse:separate; border-spacing:0; overflow:hidden; }
.owner-shell main .cal-context { display:flex; flex-wrap:wrap; align-items:end; justify-content:space-between; gap:var(--space-12) var(--space-24); }
.owner-shell main .cal-context-actions { display:flex; flex-wrap:wrap; align-items:end; gap:var(--space-12); }
.owner-shell main .cal-context .cal-legend { flex-basis:100%; }

/* ── Shared: sections of a settings page are cards ── */
.owner-shell main section.set-sec { margin-block:var(--space-16) 0; padding:var(--space-24); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main section.set-sec > :is(h2, .set-h):first-child { margin-block-start:0; font-size:var(--font-size-field); font-weight:650; letter-spacing:-0.01em; }
.owner-shell main section.set-sec :is(input:not([type=checkbox],[type=radio],[type=range],[type=file]), select, textarea) { background-color:var(--color-paper); box-shadow:none; }
.owner-shell main section.set-sec :is(input, select, textarea):focus { background-color:var(--color-surface); }
.owner-shell main :is(p.lede, .set-lede, .results-header p) { color:var(--color-ink-secondary); }
/* ── Shared: figures are tiles ── */
.owner-shell main dl.ba-money { display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:var(--space-16); margin-block:var(--space-16); border:0; }
.owner-shell main dl.ba-money > div { margin:0; padding:var(--space-20); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main dl.ba-money dt { font-size:var(--font-size-caption); font-weight:600;  color:var(--color-ink-secondary); }
.owner-shell main dl.ba-money dd { margin:var(--space-8) 0 0; font-size:var(--font-size-hero); font-weight:600; letter-spacing:-0.02em; line-height:1.15; font-variant-numeric:tabular-nums; }
.owner-shell main dl.ba-money.ba-compare > div { background:none; box-shadow:none; border-style:dashed; }
.owner-shell main dl.ba-money.ba-compare dd { font-size:var(--font-size-title); color:var(--color-ink-secondary); }
/* ── Shared: a set of periods or views is one segmented control ── */
.owner-shell main nav.ba-actions { display:inline-flex; flex-wrap:wrap; gap:0; padding:3px; border-radius:var(--radius-chip); background:var(--color-sand); }
.owner-shell main nav.ba-actions > a { display:inline-flex; align-items:center; min-block-size:32px; padding:0 var(--space-16); border-radius:var(--radius-chip); background:none; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.owner-shell main nav.ba-actions > a[aria-current] { background:var(--color-surface); color:var(--color-ink); font-weight:600; box-shadow:0 1px 2px color-mix(in srgb, var(--color-ink) 12%, transparent); }
/* ── Shared: every table is a card with a quiet head ── */
.owner-shell main table:not(.mo) { border-collapse:separate; border-spacing:0; border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); overflow:hidden; }
/* a row's own heading keeps its case */
.owner-shell main table:not(.mo) tbody th { padding:var(--space-12) var(--space-16); border-block-end:1px solid var(--color-border); text-align:start; font-weight:600; }
.owner-shell main table:not(.mo) tr:last-child > th { border-block-end:0; }
.owner-shell main section.set-sec table:not(.mo) { box-shadow:none; }
.owner-shell main table:not(.mo) thead th { padding:var(--space-12) var(--space-16); background:var(--color-paper); font-size:var(--font-size-caption); font-weight:600;  color:var(--color-ink-secondary); border-block-end:1px solid var(--color-border); }
.owner-shell main table:not(.mo) td { padding:var(--space-12) var(--space-16); border-block-end:1px solid var(--color-border); }
.owner-shell main table:not(.mo) tr:last-child > td { border-block-end:0; }
.owner-shell main table:not(.mo) tbody tr:hover > td { background:var(--color-paper); }
/* ── Shared: a fold that stays a fold is a button, and what it opens is a card ── */
.owner-shell main details[class]:not(.il-filter, .cal-tools, .fbar-more, .cal-grid, .record-section, .conv-more, .conv-snooze, .ask-threads, .reading, .reading-proof, .conv-note, [class*="help"]) > summary:not(.btn) { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:36px; padding:0 var(--space-12); border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); font-size:var(--font-size-small); font-weight:500; inline-size:fit-content; }
.owner-shell main details[class]:not(.il-filter, .cal-tools, .fbar-more, .cal-grid, .record-section, .conv-more, .conv-snooze, .ask-threads, .reading, .reading-proof, .conv-note, [class*="help"])[open] > summary:not(.btn) { background:var(--color-sand); }

/* ── Today ── */
.owner-shell main .sp-headt { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-12); }
.owner-shell main .sp-headt .send-mark { min-block-size:0; }
.owner-shell main .sp-headt .pill, .owner-shell main .il-header .pill { margin:0; background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border); }
.owner-shell main .dy-lead { font-size:var(--font-size-base); }
.owner-shell main .today-next { display:flex; flex-wrap:wrap; gap:var(--space-8); }
.owner-shell main .today-next > a.deeper { min-block-size:36px; padding:0 var(--space-12) 0 var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); font-size:var(--font-size-small); font-weight:500; }
.owner-shell main .today-next > a.deeper:hover { border-color:color-mix(in srgb, var(--color-cue) 35%, var(--color-border)); }
.owner-shell main section.dy-band { border:1px solid color-mix(in srgb, var(--color-cue) 12%, var(--color-border)); border-radius:var(--radius-panel); background:linear-gradient(120deg, var(--color-rail-top), var(--color-surface) 55%); box-shadow:var(--shadow-lift1); }
.owner-shell main .dy-figure { font-size:calc(var(--font-size-hero) * 2); font-weight:600; letter-spacing:-0.04em; line-height:1; }
.owner-shell main .dy-cap { font-size:var(--font-size-caption); font-weight:600;  color:var(--color-ink-secondary); }
.owner-shell main article.sp-decide { border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); }
.owner-shell main .dy-side > section { padding:var(--space-20); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main .dy-side > section + section { margin-block-start:var(--space-16); }
/* ── Books home, orders ── */
.owner-shell main section.bs-setup { border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); padding:var(--space-24); }
.owner-shell main ol.bs-steps > li:hover { background:var(--color-paper); }
.owner-shell main ul.ca-orders { border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); overflow:hidden; padding:0; }
.owner-shell main ul.ca-orders > li { padding-inline:var(--space-16); box-sizing:border-box; }
.owner-shell main ul.ca-orders > li:hover { background:var(--color-paper); }
.owner-shell main form.fbar:not(.ca-filters, .fbar-alone) { padding:var(--space-12); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
/* ── Shared blocks ── */
.owner-shell main :is(section.block, section.fblock, section.card) { padding:var(--space-24); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.owner-shell main :is(section.block, section.fblock, section.card) + :is(section.block, section.fblock, section.card) { margin-block-start:var(--space-16); }
.owner-shell main ul.rows { border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); overflow:hidden; }
.owner-shell main ul.rows > li { padding-inline:var(--space-16); }

@media (prefers-reduced-motion: no-preference) {
  .owner-shell main :is(input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=hidden]), select, textarea) { transition:border-color var(--motion-fast), box-shadow var(--motion-fast); }
  .owner-shell main :is(ul.sa-index-list > li, li.ca-customer, div.prod) { transition:background var(--motion-fast); }
  .owner-shell main ul.sa-index-list > li { transition:transform var(--motion-fast), box-shadow var(--motion-fast), border-color var(--motion-fast); }
  .owner-shell main ul.aa-doors > li { transition:transform var(--motion-fast), border-color var(--motion-fast); }
}
`;

/** The door wears the same field as the shell. */
export const DOOR_LIFT_CSS = `
/* The door: the shell's own magenta field behind, the form as one lit card */
body.door { min-block-size:100vh; background:radial-gradient(70% 55% at 50% 110%, var(--color-rail-shadow), transparent), linear-gradient(180deg, var(--color-rail-top), var(--color-rail-bottom)) fixed; }
body.door .login .door-top { border:0; }
body.door .login .brand > span { font-size:var(--font-size-title); }
body.door .login main.card { border:0; border-radius:var(--radius-panel); box-shadow:0 0 0 1px var(--color-rail-bottom), 0 32px 64px -32px var(--color-brand); padding:var(--space-40) var(--space-32); }
body.door .login main.card h1 { font-size:var(--font-size-hero); letter-spacing:-0.022em; }
body.door .login main.card :is(input, select) { background:var(--color-paper); border-color:var(--color-border); }
body.door .langmenu > summary { background:var(--color-surface); }
`;
