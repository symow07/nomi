/**
 * The navigation block (2026-11-25, the owner's decision): two layers, as Intercom has them. The rail is narrow (an
 * icon over its word), and beside it each area's section sidebar lists all of the area (sections.ts). Below 960 px
 * the sidebar gives way to the chooser at the top of the page; on a phone the rail is the bottom bar, as before.
 * One "you are here" style for both layers: the rail's quiet sand tile and weight.
 */
export const SECTIONS_CSS = String.raw`
/* The rail's two drawings (the owner, 2026-12-11): the line at rest, the solid one where you are. */
nav.side .ni-solid .ni-here { display:none; }
nav.side .active .ni-solid .ni-rest, nav.side [aria-current="page"] .ni-solid .ni-rest { display:none; }
nav.side .active .ni-solid .ni-here, nav.side [aria-current="page"] .ni-solid .ni-here { display:inline; }

@media (min-width:721px) {
  /* The rail after Intercom's (the owner, 2026-12-11: "our sidebar should be similar to this size … highlighting in
     black … the way they arranged their sidebar"): 56 px wide, a 36 px tile per entry, solid 20 px icons in the ink
     (icons.ts railIcon), the white tile for where you are. Every way in sits in one column under the mark — the areas,
     a short rule, then Search, Alerts and Copilot — and only the face waits at the foot. */
  .owner-shell .layout { grid-template-columns:56px minmax(0, 1fr); }
  .owner-shell nav.side { inline-size:56px; padding:var(--space-12) var(--space-8); overflow:visible; z-index:3; }
  .owner-shell nav.side .brand { padding-block-end:var(--space-24); }
  .owner-shell nav.side .brand { justify-content:center; padding:0 0 var(--space-16); }
  .owner-shell nav.side .brand .brandname { display:none; }
  /* The rail is icons only again (the owner, 2026-12-08: no words under the icons, the size of 2 Dec); each one's word
     is still its name to a screen reader, and shows beside the icon on hover or focus. Search, Alerts, Help and Copilot stay. */
  .owner-shell nav.side .navgroup, .owner-shell nav.side .navfoot { display:flex; flex-direction:column; gap:var(--space-4); }
  .owner-shell nav.side .navgroup::after { content:""; display:block; inline-size:20px; block-size:1px; margin:var(--space-8) auto var(--space-4); background:var(--color-ink); opacity:0.12; }
  .owner-shell nav.side .navfoot { flex:1 1 auto; margin-block-start:0; padding-block-start:0; }
  .owner-shell nav.side .navfoot .sp-me { margin-block-start:auto; }
  .owner-shell .layout > nav.side :is(a,button).navlink { position:relative; display:flex; align-items:center; justify-content:center; inline-size:36px;
    min-block-size:36px; margin-inline:auto; margin-block-end:0; padding:0; gap:0; border-radius:var(--radius-control); color:var(--color-ink); }
  .owner-shell nav.side .ni { inline-size:20px; block-size:20px; margin:0; color:var(--color-ink); }
  .owner-shell nav.side .ni.cm { inline-size:22px; block-size:22px; }
  .owner-shell nav.side .nl-body { display:contents; }
  /* A little bubbly (the owner, 2026-11-26): the rail on a soft magenta gradient, round tiles, the one you are on
     lifted in white. */
  /* The frame (the owner, 2026-11-26, after Intercom's inbox): the rail's ground is the whole screen, and the work sits
     on it as one window — the sidebar and the page together, inset on every side, rounded, with a thin edge and a soft
     shadow. The rail has no edge of its own: it is the frame. */
  /* ONE ground, painted once (the owner, 2026-11-28: the magenta was not the same at the top and bottom edge): the gradient
     is on the page's canvas, fixed to the screen, so it also fills what a trackpad pulls past either end. The strips below
     paint this same gradient and are only cut to the window's corner by a mask. */
  html:has(> body.owner-shell) { background:linear-gradient(to bottom, var(--color-rail-top), var(--color-rail-bottom)) fixed; }
  .owner-shell { background:transparent; }
  .owner-shell .layout { min-block-size:100vh; }
  .owner-shell .layout > nav.side { background:transparent; border-inline-end:0; }
  .owner-shell .layout > .content { margin-block:var(--space-8); margin-inline-end:var(--space-8); min-block-size:calc(100vh - var(--space-16));
    background:var(--color-paper); border:0; border-start-end-radius:var(--radius-panel); border-end-end-radius:var(--radius-panel); overflow:clip;
    box-shadow:none; }
  /* The window keeps its round corners and its inset at the top and the bottom of the SCREEN while a long page scrolls
     under them: two fixed strips of the frame's own ground, cut to the window's corner. Nothing in them takes a click. */
  .owner-shell .layout::before, .owner-shell .layout::after { content:""; position:fixed; z-index:4; inset-inline:56px var(--space-8); block-size:24px; pointer-events:none;
    background:linear-gradient(to bottom, var(--color-rail-top), var(--color-rail-bottom)) fixed; }
  .owner-shell .layout::before { inset-block-start:0;
    -webkit-mask:radial-gradient(circle at 16px 16px, transparent 15.25px, black 16.25px) left bottom / 16px 16px no-repeat,
      radial-gradient(circle at 0 16px, transparent 15.25px, black 16.25px) right bottom / 16px 16px no-repeat,
      linear-gradient(black, black) 0 0 / 16px 8px repeat-x;
    mask:radial-gradient(circle at 16px 16px, transparent 15.25px, black 16.25px) left bottom / 16px 16px no-repeat,
      radial-gradient(circle at 0 16px, transparent 15.25px, black 16.25px) right bottom / 16px 16px no-repeat,
      linear-gradient(black, black) 0 0 / 16px 8px repeat-x; }
  .owner-shell .layout::after { inset-block-end:0;
    -webkit-mask:radial-gradient(circle at 16px 0, transparent 15.25px, black 16.25px) left top / 16px 16px no-repeat,
      radial-gradient(circle at 0 0, transparent 15.25px, black 16.25px) right top / 16px 16px no-repeat,
      linear-gradient(black, black) 0 16px / 16px 8px repeat-x;
    mask:radial-gradient(circle at 16px 0, transparent 15.25px, black 16.25px) left top / 16px 16px no-repeat,
      radial-gradient(circle at 0 0, transparent 15.25px, black 16.25px) right top / 16px 16px no-repeat,
      linear-gradient(black, black) 0 16px / 16px 8px repeat-x; }
  /* Alone (no sidebar beside it, or a tablet's width), the page is the whole window: its first corners round too. */
  .owner-shell .layout:not(:has(> .sect)) > .content { border-start-start-radius:var(--radius-panel); border-end-start-radius:var(--radius-panel); }
  .owner-shell .layout > nav.side :is(a,button).navlink { border-radius:var(--radius-control); }
  .owner-shell .layout > nav.side .navlink:hover { background:var(--color-surface); }
  .owner-shell .layout > nav.side a.navlink.active { background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border), 0 2px 6px var(--color-rail-shadow); }
  .owner-shell nav.side .nl-text { position:absolute; inset-inline-start:calc(100% + var(--space-8)); inset-block-start:50%; z-index:20; translate:0 -50%;
    padding:var(--space-4) var(--space-8); border-radius:var(--radius-chip); background:var(--color-ink); color:var(--color-surface);
    font-size:var(--font-size-caption); font-weight:500; line-height:1.3; white-space:nowrap; letter-spacing:0; pointer-events:none;
    max-inline-size:none; overflow:visible;
    opacity:0; visibility:hidden; }
  .owner-shell nav.side :is(a,button).navlink:is(:hover, :focus-visible) .nl-text { opacity:1; visibility:visible; }
  /* The count sits just past the icon's corner, clear of the drawing (alignment pass, 2026-12-08). */
  .owner-shell nav.side .navcount { position:absolute; inset-block-start:var(--space-4); inset-inline-start:calc(50% + 8px); inset-inline-end:auto; margin:0; padding:0; line-height:1; }
  .owner-shell nav.side .sp-me { justify-content:center; }
  .owner-shell nav.side .sp-me > span:not(.face) { display:none; }
  .owner-shell .content > .area-nav { display:none; }
}
/* The inbox, after the same reference (the owner, 2026-11-26: "check all the details"): the conversation you are in is a
   raised white card in the list, the head's buttons are pills, and what you can do next sits in a rounded card. */
@media (min-width:721px) {
  .listpane.il-compact-list .si-row { margin-inline:var(--space-8); border-radius:var(--radius-card); border-inline-start:0; }
  .owner-shell .content .listpane.il-compact-list .si-row.is-selected { background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border), 0 2px 6px var(--color-rail-shadow); }
  .conversation-workspace .conversation-actions .btn { border-radius:var(--radius-chip); padding-inline:var(--space-16); }
}
@media (min-width:1100px) {
  /* A conversation fills the window, not the screen: the window's two insets and its edge come off each full height. */
  .owner-shell .conversation-workspace { min-height:calc(100dvh - var(--space-16) - 2px); }
  .owner-shell .conversation-workspace > .listpane { height:calc(100dvh - var(--space-16) - 2px); }
  .owner-shell .conversation-workspace > .conversation-tools { block-size:calc(100dvh - var(--space-16) - 2px); max-height:calc(100dvh - var(--space-16) - 2px); }
  .owner-shell .conversation-workspace > .conv { block-size:calc(100dvh - var(--space-16) - 2px); }
  .conversation-workspace .conv-acts:not(:empty) { margin-block-end:var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); }
}
@media (min-width:961px) {
  .owner-shell .layout:has(> .sect) { grid-template-columns:56px 264px minmax(0, 1fr); }
  /* The window's outer edge is its shadow alone (the owner, 2026-11-28: a hairline that stopped where the page scrolled away read as a white line). */
  /* With a sidebar, the window is the two of them: the sidebar its first part, the page the rest, one edge round both. */
  .owner-shell .layout > .sect { inset-block-start:var(--space-8); margin-block:var(--space-8); block-size:calc(100vh - var(--space-16));
    border:0; border-inline-end:1px solid var(--color-border); border-start-start-radius:var(--radius-panel); border-end-start-radius:var(--radius-panel);
    box-shadow:none; }
  .owner-shell .layout:has(> .sect) > .content { border-inline-start:0; }
}
.sect { display:none; }
@media (min-width:961px) {
  .sect { display:block; position:sticky; top:0; block-size:100vh; overflow-y:auto; padding:0;
    background:var(--color-surface); border-inline-end:1px solid var(--color-border); }
}
@media (min-width:721px) and (max-width:960px) {
  .owner-shell .layout > .content { border-start-start-radius:var(--radius-panel); border-end-start-radius:var(--radius-panel); }
  .owner-shell .content > .area-nav { display:block; padding:var(--space-8) var(--space-24); }
  .owner-shell .content > .area-nav .area-links { display:none; }
  .owner-shell .content > .area-nav .area-chooser { display:block; margin:0; }
  .area-chooser > summary { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); min-block-size:44px; list-style:none; text-align:start; }
  .area-chooser > summary::before, .area-chooser > summary::-webkit-details-marker { display:none; }
  .area-chooser > div { display:flex; flex-direction:column; padding-block-end:var(--space-8); }
  .area-chooser > div > a { display:flex; align-items:center; min-block-size:44px; }
  .owner-shell .content > .area-nav .area-chooser a { justify-content:flex-start; border:0; padding-inline:var(--space-8); text-align:start; }
}
/* The sidebar's look (2026-11-26, the owner's reference): a search on top, then each group between thin rules, under a
   small heading; every item an icon and its words, with room around them. */
/* Jury fix E1: the area's name heads its sidebar. */
.sect-title { margin:0; padding:var(--space-24) calc(var(--space-8) + var(--space-12)) var(--space-8); font-size:var(--font-size-title); font-weight:600; line-height:var(--line-height-tight); color:var(--color-ink); }
.sect-search { padding:var(--space-16) var(--space-8); border-block-end:1px solid var(--color-border); }
.sect-search label { display:flex; align-items:center; gap:var(--space-8); min-block-size:44px; padding-inline:var(--space-12);
  border:1px solid var(--color-border); border-radius:var(--radius-control); background:var(--color-surface); color:var(--color-ink-secondary); }
.sect-search input { flex:1; min-inline-size:0; border:0; padding:0; background:transparent; font:inherit; font-size:var(--font-size-small); color:var(--color-ink); }
.sect-search input:focus { outline:none; }
.sect-group { padding:var(--space-16) var(--space-8); }
.sect-group + .sect-group { border-block-start:1px solid var(--color-border); }
.sect-head { margin:0; padding:var(--space-4) var(--space-12) var(--space-12); font-size:var(--font-size-caption); font-weight:500;
  color:var(--color-ink-secondary); }
/* Alignment pass (the owner, 2026-12-08): an item that takes two lines keeps its icon on its first line, level with the
   one-line items' icons; title, search, headings and icons share one left edge. */
.sect a { display:flex; align-items:flex-start; gap:var(--space-12); min-block-size:44px; padding:calc((44px - 1lh) / 2) var(--space-12); border-radius:var(--radius-control);
  font-size:var(--font-size-small); color:var(--color-ink); text-decoration:none; }
.sect-ic { flex:none; color:var(--color-ink-secondary); margin-block-start:calc((1lh - 20px) / 2); }
.sect a:hover { background:var(--color-sand); }
.sect a[aria-current] { background:var(--color-sand); font-weight:600; }
.sect a[aria-current] .sect-ic { color:var(--color-ink); }
.area-chooser > div > a { gap:var(--space-12); }
/* The chooser names the area, then the page in it; its arrow points down, the way it opens. */
.area-chooser .ac-name { display:flex; flex-direction:column; line-height:1.25; }
.area-chooser .ac-area { font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); }
.area-chooser .ac-page { font-weight:600; }
.area-chooser:not([data-titled]) > summary .gi { rotate:90deg; }
.area-chooser:not([data-titled])[open] > summary .gi { rotate:-90deg; }
.sect a:focus-visible { outline:2px solid transparent; outline-offset:-2px; box-shadow:inset 0 0 10px 1px var(--color-focus-edge) !important; }
.area-chooser .sect-head { padding-inline:var(--space-8); padding-block-start:var(--space-12); }
.area-chooser a[aria-current] { font-weight:600; }
@media print { .sect, .owner-shell .content > .area-nav { display:none; } }
/* Jury fixes E5–E7: the search, alerts and help pages' one field (the Settings search's look), and their lists. */
.search-form { margin-block:var(--space-16) var(--space-24); }
.search-form > label:not(.sr) { display:block; font-size:var(--font-size-small); color:var(--color-ink-secondary); margin-block-end:var(--space-8); }
.search-row { display:flex; gap:var(--space-8); align-items:stretch; }
.search-field { position:relative; flex:1 1 auto; min-inline-size:0; display:flex; }
.search-field input { flex:1 1 auto; min-inline-size:0; min-block-size:44px; }
.search-field .search-ic { position:absolute; inset-inline-start:var(--space-12); inset-block-start:50%; translate:0 -50%; color:var(--color-ink-secondary); pointer-events:none; }
.search-row .btn { flex:none; min-block-size:44px; }
.gs-results > .gs-group + .gs-group { margin-block-start:var(--space-24); }
.help-home .help-new { margin-block-start:var(--space-8); }
.help-home .help-new time { color:var(--color-ink-secondary); }
.help-course > h2 { margin-block-end:var(--space-4); }
.help-course > p { margin-block:0 var(--space-16); }
.lessons { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-24) var(--space-16); }
.lesson video { display:block; inline-size:100%; aspect-ratio:16 / 9; border-radius:var(--radius-card); background:var(--color-ink); box-shadow:var(--shadow-lift1); }
.lesson h3 { margin:var(--space-8) 0 0; font-size:var(--font-size-small); font-weight:600; line-height:1.35; }
.lesson-lang { color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
@media (max-width:720px) { .lessons { grid-template-columns:minmax(0, 1fr); } }
`;
