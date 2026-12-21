/** Area 2 list and saved-reply surfaces. Conversation geometry belongs to conversationStyle.ts. */
export const INBOX_LIST_CSS = `
.si-fils .si-fil .si-tabn { margin-inline-start:var(--space-8); color:var(--color-accent); }
.il-page { padding:var(--space-24) var(--space-24) var(--space-32); }
.il-header { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-16); margin-block-end:var(--space-24); }
.il-header h1 { margin:0; flex:1; font-family:var(--font-family); font-size:var(--font-size-hero); }
.il-business { display:none; }
.il-header .sp-new { margin:0; }
.il-header .sp-btn { min-block-size:44px; }
.il-header > .live { flex-basis:100%; }
.il-workspace { display:grid; grid-template-columns:200px minmax(0, 1fr); gap:var(--space-24); }
.il-menu { min-inline-size:0; padding-inline-end:var(--space-16); border-inline-end:1px solid var(--color-border); }
.il-main.sp-sheet { min-inline-size:0; background:var(--color-surface); border:0; border-radius:0; }
.il-views .si-tabs { display:flex; flex-direction:column; overflow:visible; border:0; margin:0; gap:var(--space-4); }
.il-views .si-tab { display:flex; align-items:center; gap:var(--space-12); white-space:normal; min-block-size:44px; padding:var(--space-8) var(--space-12); border:0; border-radius:var(--radius-control); color:var(--color-ink); }
.il-views .si-tab.on { color:var(--color-accent); background:var(--color-assistant-wash); }
.il-views .si-tabw { flex:1 1 auto; min-inline-size:0; }
.il-views .si-tabn { color:var(--color-accent); font-variant-numeric:tabular-nums; }
.il-views .si-tab.on .sect-ic { color:var(--color-ink); }
.il-views .si-tab:hover { background:var(--color-sand); }
.il-view-form { display:none; grid-template-columns:minmax(0, 1fr) auto; align-items:end; gap:var(--space-8); margin:0; }
.il-view-form label { display:grid; gap:var(--space-8); min-inline-size:0; margin:0; }
.il-view-form label > span { font-size:var(--font-size-small); }
.il-view-form select { inline-size:100%; min-inline-size:0; margin:0; }
.il-view-form .sp-btn { min-block-size:44px; margin:0; }
.il-views.is-compact .il-view-form { display:grid; }
.il-menu .si-doors { display:grid; gap:var(--space-4); margin-block-start:var(--space-24); padding-block-start:var(--space-16); border-block-start:1px solid var(--color-border); }
.il-menu .si-tool { display:flex; align-items:center; gap:var(--space-12); min-block-size:44px; padding:var(--space-8) var(--space-12); border-radius:var(--radius-control); font-size:var(--font-size-small); color:var(--color-ink); text-decoration:none; }
.il-menu .si-tool:hover { background:var(--color-sand); }
.il-page .si-tools { padding:var(--space-16); }
/* The search form is a grid item: it must shrink before a longer translated button widens the page. */
.owner-shell main .il-page .si-search .sp-btn.find-quiet { position:static; inline-size:auto; block-size:auto; min-block-size:44px; overflow:visible; clip-path:none; padding-inline:var(--space-12); }
.il-page .si-search .field-search { flex:1; min-inline-size:0; }
.il-page .si-search { min-inline-size:0; }
.il-page .si-search input { flex:1; min-inline-size:0; margin:0; }
.il-page .si-search .sp-btn { min-block-size:44px; }
.il-filter { margin:0; }
.il-filter > summary { min-block-size:44px; display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-8); font-size:var(--font-size-small); }
.il-filter .si-filters { align-items:start; gap:var(--space-8) var(--space-16); }
.il-filter .si-fils { flex-wrap:wrap; overflow:visible; }
.il-filter .si-fil { min-block-size:44px; }
.il-filter .si-fil.on { color:var(--color-accent); }
.il-filter .si-fil.on::before { background:var(--color-assistant-wash); }
.il-page .si-list, .il-page .si-pager { padding-inline:var(--space-16); }
.il-page .si-group > .sp-cap { padding-block:var(--space-16) var(--space-8); margin:0; }
.il-page .sp-rows > li, .il-compact-list .sp-rows > li { scroll-margin-block-start:calc(3 * var(--space-32)); }
.il-page .si-row { min-block-size:80px; }
.il-page .si-row .si-face::after, .il-compact-list .si-row .si-face::after { content:""; position:absolute; inset:-4px; }
.il-page .si-row.is-selected { background:var(--color-assistant-wash); }
.il-page .si-row.is-selected .sp-rname { color:var(--color-accent); }
.il-page .si-door .sp-rname { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; line-clamp:2; max-inline-size:100%; white-space:normal; overflow:hidden; overflow-wrap:anywhere; text-overflow:ellipsis; }
.il-page .sp-chip.is-order, .il-compact-list .sp-chip.is-order { color:var(--color-ink); background:var(--color-sand); }
/* Why a row needs you, one coloured chip per reason where the stage stood (the owner, 2026-12-14). */
.il-page .si-row .sp-chip.is-why { justify-self:start; max-inline-size:100%; white-space:normal; text-wrap:balance; padding:var(--space-4) var(--space-12); font-size:var(--font-size-caption); font-weight:500; line-height:1.3; border-radius:var(--radius-chip); }
.il-page .si-row .sp-chip.is-why.rs-draft { color:var(--color-cue); background:var(--color-voice-assistant); }
.il-page .si-row .sp-chip.is-why.rs-person { color:var(--color-reason-person); background:var(--color-reason-person-wash); }
.il-page .si-row .sp-chip.is-why.rs-order { color:var(--color-quiet); background:var(--color-quiet-wash); }
.il-page .si-row .sp-chip.is-why.rs-fresh { color:var(--color-reason-fresh); background:var(--color-reason-fresh-wash); }
.il-page .si-row .sp-chip.is-why.rs-plain { color:var(--color-ink-secondary); background:var(--color-sand); }
.il-page .sp-rname, .il-compact-list .sp-rname { font-size:var(--font-size-base); }
.il-page .si-why, .il-page .si-said, .il-compact-list .si-why, .il-compact-list .si-said { font-size:var(--font-size-small); }
.il-page .sp-rval, .il-compact-list .sp-rval { font-variant-numeric:tabular-nums; }
.il-empty { max-inline-size:65ch; padding:var(--space-24) 0 var(--space-32); }
.il-empty h3 { margin-block:0 var(--space-8); font-size:var(--font-size-title); }
.il-empty p { margin-block:0 var(--space-16); }
.il-empty .deeper { min-block-size:44px; display:inline-flex; align-items:center; }
/* THE UI CORRECTION (2026-11-13, audit F11) — the list beside a conversation is scanned, not read: one toolbar
   (the view and the search, a row each), then two lines a customer — the name and when on the first, why they wait
   and their last words on the second, each cut at its own end. The dot before a row is the state; the row open now
   is a quiet tile with an ink edge, never a block of colour, and never bold (bold is "not opened yet"). The stage,
   the product's picture and the figure stay on the Inbox itself and in the conversation's own head. */
.listpane.il-compact-list .lp-h { display:flex; align-items:center; min-block-size:44px; margin:0 var(--space-12) var(--space-8); }
.listpane.il-compact-list .il-view-form { margin:0 var(--space-12) var(--space-8); align-items:center; }
.listpane.il-compact-list .il-view-form label > span { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.listpane.il-compact-list .il-view-form .sp-btn, .listpane.il-compact-list .search .btn { min-block-size:44px; padding-inline:var(--space-12); font-size:var(--font-size-small); white-space:nowrap; }
.listpane.il-compact-list .search { display:flex; flex-wrap:nowrap; gap:var(--space-8); margin:0 var(--space-12) var(--space-8); }
.listpane.il-compact-list .search input { flex:1 1 0; inline-size:auto; min-inline-size:0; margin:0; }
.il-compact-list .si-row { grid-template-columns:8px 36px minmax(0, 1fr) auto; grid-template-areas:"dot face name day" "dot face line line"; align-items:center; gap:0 var(--space-8);
  min-block-size:60px; padding:var(--space-8) var(--space-12) var(--space-8) var(--space-8); border-inline-start:2px solid transparent; }
.il-compact-list .si-dot { grid-area:dot; }
.il-compact-list .si-row .si-face { grid-area:face; }
.il-compact-list .si-who { display:contents; }
.il-compact-list .si-door { grid-area:name; min-inline-size:0; }
.il-compact-list .si-door .sp-rname { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; -webkit-line-clamp:none; line-clamp:none; font-size:var(--font-size-small); }
.il-compact-list .si-line { grid-area:line; display:flex; flex-wrap:nowrap; align-items:baseline; gap:var(--space-8); min-inline-size:0; overflow:hidden; white-space:nowrap; }
.il-compact-list .si-why { flex:0 1 auto; min-inline-size:0; max-inline-size:100%; overflow:hidden; text-overflow:ellipsis; font-size:var(--font-size-caption); }
.il-compact-list .si-said { flex:1 1 0; min-inline-size:0; font-size:var(--font-size-caption); }
.il-compact-list .si-row .sp-thumb, .il-compact-list .sp-chip, .il-compact-list .sp-rval, .il-compact-list .si-row .go { display:none; }
.il-compact-list .sp-rday { grid-area:day; }
.il-compact-list .si-row.is-selected { background:var(--color-sand); border-inline-start-color:var(--color-ink); }
.il-compact-list .si-row.is-selected .sp-rname { color:var(--color-ink); }
.il-compact-list .si-group > h2 { font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); margin:var(--space-12) var(--space-12) var(--space-4); padding:0; }
.il-compact-list .lp-group { padding:var(--space-12) var(--space-12) var(--space-4); margin:0; font-weight:500; }
.saved-replies-page { max-inline-size:960px; }
.saved-replies-header { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-16); margin-block:var(--space-16) var(--space-24); }
.saved-replies-header h1 { min-inline-size:0; overflow-wrap:anywhere; margin:0; }
.saved-replies-header .deeper { min-block-size:44px; display:inline-flex; align-items:center; margin:0; }
.saved-replies-intro { max-inline-size:70ch; margin-block:0 var(--space-32); }
.saved-reply-rows { list-style:none; margin:0; padding:0; }
.saved-reply-row { display:grid; grid-template-columns:minmax(0, 1fr) auto 16px; align-items:center; gap:var(--space-16); min-block-size:80px; padding-block:var(--space-16); border-block-end:1px solid var(--color-border); text-decoration:none; color:var(--color-ink); }
.saved-reply-copy { min-inline-size:0; display:grid; gap:var(--space-8); }
.saved-reply-title { font-weight:600; overflow-wrap:anywhere; }
.saved-reply-preview { min-inline-size:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--color-ink-secondary); font-size:var(--font-size-small); }
.saved-reply-languages { color:var(--color-ink-secondary); font-size:var(--font-size-small); max-inline-size:22ch; }
.saved-reply-editor { max-inline-size:70ch; margin-block-start:var(--space-32); padding-block-start:var(--space-24); border-block-start:1px solid var(--color-border); }
.saved-reply-form { gap:var(--space-24); }
.saved-reply-form .pq { margin:0; }
.saved-languages { min-inline-size:0; margin:0; padding:0; border:0; }
.saved-languages legend { padding-inline:0; font-weight:600; margin-block-end:var(--space-8); }
.saved-languages > .caption { font-size:var(--font-size-small); }
.saved-language { border-block-end:1px solid var(--color-border); }
.saved-language > summary, .saved-archive > summary { min-block-size:44px; padding-block:var(--space-8); }
.saved-language textarea { margin-block:var(--space-8) var(--space-16); inline-size:100%; }
.saved-archive { margin-block-start:var(--space-24); }
.saved-reply-state { margin:0; }
.saved-replies-page .btn { min-block-size:44px; }
.saved-search { display:flex; align-items:end; flex-wrap:wrap; gap:var(--space-12); margin-block:0 var(--space-24); }
.saved-search label { display:grid; gap:var(--space-8); flex:1 1 16rem; min-inline-size:0; font-size:var(--font-size-small); }
.saved-search input { inline-size:100%; }
.saved-search>a, .saved-editor-actions>a { display:inline-flex; align-items:center; min-inline-size:44px; min-block-size:44px; }
.saved-reply-focus { max-inline-size:var(--measure-prose); }
.saved-reply-focus .saved-reply-editor { margin-block-start:0; padding-block-start:var(--space-16); max-inline-size:none; }
.saved-reply-focus .saved-reply-form { inline-size:100%; max-inline-size:none; gap:var(--space-16); }
.saved-reply-focus .saved-reply-form .pq, .saved-reply-focus .saved-reply-form input { max-inline-size:100%; inline-size:100%; }
.saved-scope { margin-block:0 var(--space-24); font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.saved-editor-actions { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12) var(--space-24); margin-block-start:var(--space-24); padding-block-start:var(--space-16); border-block-start:1px solid var(--color-border); }
.saved-editor-actions .saved-reply-state { margin-inline-start:auto; }
.il-quick { display:none; }
@media (max-width: 1000px) {
  .il-quick { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:var(--space-4); margin-block:var(--space-4); }
  .il-quick a { border:1px solid var(--color-border); display:flex; flex-direction:column-reverse; align-items:flex-start;
    justify-content:flex-end; gap:var(--space-4); line-height:1.15; overflow-wrap:anywhere; min-block-size:44px; padding:var(--space-4); font-size:var(--font-size-small); border-radius:var(--radius-control); }
  .il-quick a[aria-current], .il-quick a:hover { background:var(--color-assistant-wash); color:var(--color-ink); }
  .il-quick bdi { color:var(--color-accent); font-weight:600; }
  .il-workspace { grid-template-columns:minmax(0, 1fr); gap:var(--space-16); }
  .il-menu { border:0; padding:0; }
  .il-views .si-tabs { display:none; }
  .il-view-form { display:grid; }
  .il-menu .si-doors { display:flex; flex-wrap:wrap; gap:0 var(--space-16); margin-block-start:var(--space-12); padding:0; border:0; }
}
@media (max-width: 720px) {
  /* Alignment pass (2026-12-09): the head and the list share one 16 px edge; 24 px made names wrap. */
  .il-page { padding:var(--space-16) var(--space-16) var(--space-24); }
  /* Audit F04: a compact head — the business below the title, then the view and its button on one row. The
     view's label is kept for a reader; the select itself says which view is shown. */
  .il-header { align-items:baseline; gap:var(--space-4) var(--space-12); margin-block-end:var(--space-12); }
  .il-header h1 { flex:none; font-size:var(--font-size-display); }
  .il-business { display:block; flex:1 1 100%; min-inline-size:0; margin:0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); overflow-wrap:anywhere; }
  .il-page .il-view-form { align-items:center; }
  .il-page .il-view-form label > span { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  .il-page .si-tools { padding:var(--space-12); }
  .il-page .si-list, .il-page .si-pager { padding-inline:var(--space-12); }
  .il-page .si-row { grid-template-columns:8px 36px minmax(0, 1fr) 28px auto 16px; grid-template-areas:"dot face name name val go" "dot face chip thumb day go" "dot face why why why go" "dot face said said said go"; gap:var(--space-4) var(--space-8); }
  .il-page .si-row .sp-thumb { grid-area:thumb; }
  .il-page .si-why { grid-area:why; }
  /* A row that needs nothing is two lines: the name and its day, then where it stands and the last words. */
  .il-page .si-row:not(:has(.si-why:not(.is-quiet))) { grid-template-columns:8px 36px auto minmax(0, 1fr) auto auto 16px; grid-template-areas:"dot face name name thumb day go" "dot face chip said thumb val go"; }
  .il-page .si-row:not(:has(.si-why:not(.is-quiet))) .sp-thumb-none { display:none; }
  .il-page .si-row:not(:has(.si-why:not(.is-quiet))) .si-why { grid-area:said; }
  .saved-reply-row { grid-template-columns:minmax(0, 1fr) 16px; gap:var(--space-8) var(--space-12); }
  .saved-reply-copy { grid-column:1; }
  .saved-reply-row .go { grid-column:2; grid-row:1 / 3; }
  .saved-reply-languages { grid-column:1; max-inline-size:none; }
  .saved-replies-header { align-items:start; }
}
/* The Inbox's window fills the screen's height, so the sheet does not stop short of the frame. */
@media (min-width:721px) { .il-page { min-block-size:calc(100dvh - var(--space-16) - 2px); display:flex; flex-direction:column; } .il-page > .il-workspace { flex:1 1 auto; } }
/* On a phone the last words may take a second line before they are cut. */
@media (max-width:720px) { .il-page .si-said { align-items:flex-start; } .il-page .si-last { white-space:normal; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; } }

.il-tools-fold > summary, .il-chip { min-block-size:44px; font-size:var(--font-size-small); }
.il-tools-fold > summary { align-content:center; }
.il-active, .il-chip { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); }
.il-chip { border-radius:var(--radius-chip); padding-inline:var(--space-12); background:var(--color-sand); overflow-wrap:anywhere; }
@media (min-width:721px) {
  @supports selector(details::details-content) {
    .il-tools-fold::details-content { content-visibility:visible; display:block; }
    .il-tools-fold > summary { display:none; }
  }
}
@media (max-width:720px) {
  .owner-shell main .il-page .si-tools details.il-filter:not([open])::details-content { display:none; }
  .owner-shell main .il-page .si-tools details.il-filter > summary { display:flex; }
  .owner-shell main .il-page .il-workspace { gap:var(--space-4); }
  .owner-shell main .il-page div.si-tools { padding-block:var(--space-4); gap:0; }
  .owner-shell main .il-page .si-tools details.il-filter .si-fil { min-block-size:44px; }
}
`;
