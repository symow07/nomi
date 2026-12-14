/**
 * THE POLISH PASS (the owner, 2026-11-30, with seven screenshots). Linked last, after the conversation's own sheet, so it
 * is the final word on what it touches:
 *
 *   1. The ground: pulling the page past any edge shows the magenta ground, never white (the canvas carries the colour
 *      itself, and the page does not rubber-band at all where the browser allows it to be held still).
 *   2. One look for "you are here" and one lift for a card, everywhere (the owner: "the highlighting and shadowing ... I
 *      want everything to be even and similar"): the selected conversation's look is the reference — a white tile, a
 *      hairline and a soft blush shadow, a short brand bar at its start. Hover stays the quiet sand.
 *   3. Edges that line up: the Inbox's head keeps clear of the "?", its two columns start on one line, its rows' columns
 *      do not shift with the width of a time.
 *   4. The profile bubble at the rail's foot (profileMenu.ts).
 *   5. Copilot, alive: the orb breathes and turns its light, the asks rise in one after another, the box glows when it is
 *      used; on an empty pane or page the seal rests faded in the middle and the box sits at the foot.
 *   6. The conversation's head: where things stand sits in its middle, in its own colour; gone quiet is amber.
 *
 * Every movement is in the no-preference block at the end, on the shell's own durations and curve.
 */
const LIFT = '0 0 0 1px var(--color-border), 0 6px 20px -10px var(--color-rail-shadow)';
const LIFT_UP = '0 0 0 1px var(--color-border), 0 10px 28px -12px var(--color-rail-shadow)';
/** The selected tile, after the selected conversation in the list (the owner's reference). */
const PICKED = `background:var(--color-surface); color:var(--color-ink); font-weight:600; box-shadow:${LIFT};`;
const BAR = `content:""; position:absolute; inset-inline-start:0; inset-block:var(--space-12); inline-size:3px; border-radius:var(--radius-chip); background:var(--color-cue);`;

export const POLISH_CSS = `
/* 1 · The ground. */
/* Up and down the page stops at its ends; sideways a trackpad's two-finger swipe stays the browser's back and forward (the owner, 2026-12-14). */
html:has(> body.owner-shell) { background-color:var(--color-paper); overscroll-behavior-y:none; }
body.owner-shell { overscroll-behavior-y:none; }
@media (min-width:721px) {
  html:has(> body.owner-shell) { background-color:var(--color-rail-bottom); }
  .owner-shell :is(.sect, .listpane, .conv-thread, .conversation-tools) { overscroll-behavior-y:contain; }
}

/* 2 · One lift, one "you are here". */
.owner-shell { --shadow-lift1:${LIFT}; --shadow-lift2:${LIFT_UP}; }
.owner-shell .layout > nav.side a.navlink.active { background:var(--color-surface); box-shadow:${LIFT}; }
.owner-shell :is(.sect a, .il-views .si-tab, .sa-nav a, .aa-nav a, .ba-nav a, .area-chooser > div > a, .nav-more-menu a) { position:relative; }
.owner-shell :is(.sect a[aria-current], .il-views .si-tab.on, :is(.sa-nav, .aa-nav, .ba-nav) a[aria-current]:not(.sa-index), .area-chooser > div > a[aria-current], .nav-more-menu a[aria-current]),
.owner-shell :is(.sect a[aria-current], .il-views .si-tab.on):hover { ${PICKED} }
.owner-shell :is(.sect a[aria-current], .il-views .si-tab.on, :is(.sa-nav, .aa-nav, .ba-nav) a[aria-current]:not(.sa-index), .area-chooser > div > a[aria-current], .nav-more-menu a[aria-current])::before { ${BAR} }
.owner-shell .sect a[aria-current] .sect-ic { color:var(--color-ink); }
.owner-shell .il-views .si-tab.on .si-tabn { color:var(--color-ink); }
.owner-shell .content .il-page .si-row.is-selected { border-radius:var(--radius-card); ${PICKED} border-inline-start-color:transparent; }
.owner-shell .content .il-page .si-row.is-selected::before { ${BAR} }
.owner-shell .content .il-page .si-row.is-selected .sp-rname { color:var(--color-ink); }

/* 3 · Edges that line up. */
.owner-shell .content:has(> .help-door) .il-header { padding-inline-end:calc(44px + var(--space-16)); }
.owner-shell .il-page { padding-block-start:var(--space-16); }
.owner-shell .il-header { min-block-size:44px; align-items:center; align-content:flex-start; }
.owner-shell .il-page .il-header > h1.page { line-height:44px; margin:0; }
.owner-shell .il-page .il-header > .sp-new { align-self:center; margin-block:0; }
.owner-shell .il-header > .live:empty { display:none; }
@media (min-width:1001px) { .owner-shell .il-workspace { grid-template-columns:220px minmax(0, 1fr); } }
.owner-shell .il-workspace { align-items:start; }
.owner-shell .il-menu .si-doors .deeper { padding-inline:var(--space-12); border-radius:var(--radius-control); }
.owner-shell .il-menu .si-doors .deeper:hover { background:var(--color-sand); }
.owner-shell .il-main.sp-sheet { border-radius:var(--radius-panel); box-shadow:${LIFT}; overflow:clip; }
/* On a phone a row is two clean lines (the owner's image 3: "a lot of misalignments"): the name and its day, then the last
   words cut at the end of the line; the stage chip is the desktop's. */
@media (max-width:720px) {
  .owner-shell .il-page .si-row, .owner-shell .il-page .si-row:not(:has(.si-why:not(.is-quiet))) { grid-template-columns:8px 36px minmax(0, 1fr) auto 16px;
    grid-template-areas:"dot face name day go" "dot face why why go" "dot face said said go"; gap:0 var(--space-12); align-items:center; }
  .owner-shell .il-page .si-row :is(.sp-chip, .sp-thumb, .sp-rval) { display:none; }
  .owner-shell .il-page .si-row .si-why { grid-area:why; }
  .owner-shell .il-page .si-row .si-said { grid-area:said; display:block; min-inline-size:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .owner-shell .il-page .si-row .si-said > * { display:inline; white-space:nowrap; -webkit-line-clamp:none; line-clamp:none; }
  .owner-shell .il-page .si-row .si-said > .si-by { margin-inline-end:var(--space-4); }
  .owner-shell .il-page .si-row :is(.si-said, .si-why) { margin-block-start:var(--space-4); }
  .owner-shell .il-page .si-row .sp-rday { grid-area:day; }
  .owner-shell .il-page .il-header { align-items:center; }
  .owner-shell .content:has(.il-page) > .help-door { inset-block-start:var(--space-16); }
}
@media (min-width:1101px) {
  .owner-shell .il-page .si-row { grid-template-columns:8px 36px minmax(0, 1fr) 28px 12.5em 88px minmax(8.5em, max-content) 16px; }
  .owner-shell .il-page .si-row .sp-rday { justify-self:end; text-align:end; }
}

/* 4 · The profile bubble. */
.owner-shell .me-menu { display:contents; }
.owner-shell button.sp-me { inline-size:100%; margin:0; border:0; background:transparent; font:inherit; cursor:pointer; }
.owner-shell button.sp-me:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
.owner-shell .layout > nav.side button.sp-me { border-radius:var(--radius-panel); }
.me-pop { position:fixed; inset:auto; inset-block-end:var(--space-16); inset-inline-start:calc(56px + var(--space-8)); margin:0; inline-size:min(280px, calc(100vw - 96px));
  padding:var(--space-8); border:0; border-radius:var(--radius-panel); background:var(--color-surface); color:var(--color-ink); box-shadow:${LIFT_UP}; }
.me-pop .mp-who { display:flex; align-items:center; gap:var(--space-12); padding:var(--space-12); }
.me-pop .mp-who p { display:flex; flex-direction:column; min-inline-size:0; margin:0; line-height:1.3; }
.me-pop .mp-who b { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.me-pop .mp-who bdi { font-size:var(--font-size-caption); color:var(--color-ink-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.me-pop .mp-rows { display:flex; flex-direction:column; padding-block:var(--space-4); border-block:1px solid var(--color-border); }
.me-pop .mp-rows + .mp-rows { border-block-start:0; }
.me-pop .mp-head { margin:0; padding:var(--space-8) var(--space-12) var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.send-mark { display:inline-flex; align-items:center; min-block-size:44px; min-inline-size:44px; text-decoration:none; }
/* The pill's own bottom margin pushed it 4 px above the header's middle, out of line with the title and the "?" (the owner, 2026-12-08). */
.send-mark .pill { margin:0; }
.sp-headt .send-mark, .il-header .send-mark { margin-inline-start:var(--space-8); }
.catchup .send-mark { justify-self:end; }
.sect-count { margin-inline-start:auto; flex:none; color:var(--color-cue); font-weight:600; }
.folds { display:flex; flex-wrap:wrap; gap:var(--space-8) var(--space-16); margin:0 0 var(--space-12); }
.folds a { display:inline-flex; align-items:center; min-block-size:44px; gap:var(--space-4); color:var(--color-ink-secondary); text-decoration:none; }
.me-pop .mp-out { margin:var(--space-4) 0 0; }
.me-pop .mp-row { display:flex; align-items:center; gap:var(--space-12); inline-size:100%; min-block-size:44px; margin:0; padding:var(--space-8) var(--space-12);
  border:0; border-radius:var(--radius-control); background:transparent; color:var(--color-ink); font:inherit; font-size:var(--font-size-small); text-align:start; text-decoration:none; cursor:pointer; }
.me-pop .mp-row:hover { background:var(--color-sand); }
.me-pop .mp-row:focus-visible { outline:2px solid transparent; outline-offset:-2px; box-shadow:inset 0 0 10px 1px var(--color-focus-edge) !important; }
.me-pop .mp-ic { flex:none; color:var(--color-ink-secondary); }

/* 5 · Copilot. The seal at rest, faded, in the middle; the box at the foot. */
.cp-seal { display:flex; align-items:center; justify-content:center; flex:1 1 auto; min-block-size:160px; pointer-events:none; }
.cp-seal .mark { opacity:0.08; filter:saturate(0.8); }
.copilot-panel:not(.has-answer) > .cp-seal { margin-block:var(--space-24); }
.ask-page { display:flex; flex-direction:column; min-block-size:calc(100dvh - var(--space-16) - 2 * var(--space-32)); }
.ask-page > .ask-workspace { flex:1 1 auto; }
.ask-page .ask-conversation { display:flex; flex-direction:column; min-block-size:100%; }
.ask-page .ask-workspace { display:grid; grid-template-columns:auto minmax(0, 1fr); gap:var(--space-24); align-items:stretch; }
/* The owner, 2026-12-01: the conversations open OVER the page. The column keeps the button's width open or shut, so
   the seal, the cards and the box never move; the list is a card of its own height that floats under the button. */
.ask-threads { position:relative; z-index:3; inline-size:44px; min-inline-size:0; }
.ask-threads > summary { list-style:none; display:grid; place-items:center; inline-size:44px; block-size:44px; border-radius:var(--radius-control); color:var(--color-ink-secondary); cursor:pointer; }
.ask-threads > summary::-webkit-details-marker, .ask-threads > summary::before { display:none; }
.ask-threads > summary:hover, .ask-threads[open] > summary { background:var(--color-surface); color:var(--color-ink); box-shadow:${LIFT}; }
.ask-threads > summary:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
.ask-threads > .ask-history { position:absolute; inset-block-start:100%; inset-inline-start:0; inline-size:min(280px, calc(100vw - 2 * var(--space-32))); max-block-size:min(60dvh, 480px); overflow-y:auto; overscroll-behavior-y:contain;
  display:flex; flex-direction:column; gap:var(--space-4); margin-block-start:var(--space-8); padding:var(--space-8); border:0; background:var(--color-surface); border-radius:var(--radius-panel); box-shadow:${LIFT_UP}; }
/* Where the browser has the fold's own box, that box is what the list hangs from, moving or still. */
@supports selector(::details-content) {
  .ask-threads::details-content { position:relative; transform-origin:top left; }
  .ask-threads > .ask-history { inset-block-start:0; }
}
.ask-threads .ask-history h2 { margin:var(--space-12) 0 var(--space-4); padding-inline:var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.ask-threads .ask-history ul { margin:0; }
.ask-threads .ask-history li { margin:0; }
.ask-threads .ask-history a { min-block-size:40px; padding-inline:var(--space-8); border-radius:var(--radius-control); color:var(--color-ink); text-decoration:none; }
.ask-threads .ask-history a:hover { background:var(--color-sand); }
.ask-threads .ask-history a.at-new { font-weight:600; }
.ask-page .ask-conversation > .ask-line { flex:0 1 auto; }
.ask-page .ask-conversation > .cp-start { flex:1 1 auto; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:var(--space-32); padding-block:var(--space-32); }
.cp-start > .cp-seal { flex:0 0 auto; min-block-size:0; }
.ask-cards { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--space-16); inline-size:min(100%, 760px); }
.ask-cards > form { display:flex; margin:0; }
.ask-card { flex:1 1 auto; display:flex; flex-direction:column; align-items:flex-start; justify-content:space-between; gap:var(--space-24); min-block-size:132px; padding:var(--space-16); text-align:start; font:inherit; line-height:1.4; color:var(--color-ink); background:var(--color-surface); border:0; border-radius:var(--radius-panel); box-shadow:${LIFT}; cursor:pointer; }
.ask-card:hover { box-shadow:${LIFT_UP}; }
.ask-card:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }
.ask-card .ac-ic { color:var(--color-cue); }
@media (max-width:720px) {
  .ask-page .ask-workspace { grid-template-columns:minmax(0, 1fr); gap:var(--space-8); }
  .ask-cards { grid-template-columns:minmax(0, 1fr); gap:var(--space-8); }
  .ask-card { flex-direction:row; align-items:center; justify-content:flex-start; gap:var(--space-12); min-block-size:56px; }
}
.ask-page .ask-form { position:sticky; inset-block-end:var(--space-16); z-index:2; margin-block:auto 0; padding-block-start:var(--space-16); }
/* The owner, 2026-12-01: the box stays at the foot once a question is asked too; the answers fill the page above it. */
.ask-page .cp-composer textarea { min-block-size:96px; }
/* The owner, 2026-11-30: one soft glow round the whole box, the same width and strength all the way round, at rest
   and in use alike. Nothing in it moves (he had the drifting highlights removed the same day): the edge is one even
   line of the brand, and the same shape, blurred, is the glow under the box. */
.cp-composer { isolation:isolate; }
.cp-orbit { position:absolute; inset:0; pointer-events:none; }
.cp-orbit > span { position:absolute; inset:0; border-radius:var(--radius-panel); }
.cp-orbit > .cp-ring { z-index:1; padding:2px; background:color-mix(in srgb, var(--color-cue) 30%, var(--color-rail-bottom));
  -webkit-mask:linear-gradient(var(--color-ink) 0 0) content-box, linear-gradient(var(--color-ink) 0 0); -webkit-mask-composite:xor;
  mask:linear-gradient(var(--color-ink) 0 0) content-box exclude, linear-gradient(var(--color-ink) 0 0); }
.cp-orbit > .cp-glow { z-index:-1; inset:calc(-1 * var(--space-4)); filter:blur(10px); opacity:0.32; background:color-mix(in srgb, var(--color-cue) 30%, transparent); }
.owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare), .owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare):focus {
  background:linear-gradient(var(--color-surface), var(--color-surface)) padding-box, linear-gradient(var(--color-border), var(--color-border)) border-box;
  box-shadow:0 12px 28px -18px color-mix(in srgb, var(--color-cue) 40%, transparent); }
.ask-page .ask-form::before { content:""; position:absolute; inset:calc(-1 * var(--space-32)) calc(-1 * var(--space-16)) calc(-1 * var(--space-16)); z-index:-1; pointer-events:none;
  background:radial-gradient(closest-side at 50% 80%, color-mix(in srgb, var(--color-cue) 12%, transparent), transparent); }
/* Copilot's own page for one conversation (a phone opens it there): the same column, the box at the foot, no white band. */
.owner-shell .copilot-panel:not(.conversation-tools .copilot-panel) { min-block-size:calc(100dvh - 22rem); }
.owner-shell .copilot-panel:not(.conversation-tools .copilot-panel) .cp-ask { background:transparent; }
@media (max-width:720px) {
  .ask-page .ask-form { inset-block-end:calc(88px + var(--space-8)); }
  .ask-page { min-block-size:calc(100dvh - 14rem); }
}
/* The asks and the answer: the same lift as every card. */
.copilot-panel .cp-prompts .btn.cp-prompt { box-shadow:none; }
.copilot-panel .cp-prompts .btn.cp-prompt:not(:disabled):hover { background:var(--color-surface); border-color:var(--color-rail-bottom); box-shadow:${LIFT}; }

/* 6 · The conversation's head: the state in its middle. */
@media (min-width:721px) {
  .owner-shell .conversation-workspace .catchup { flex-wrap:nowrap; }
  .owner-shell .conversation-workspace .catchup::after { content:none; }
  .owner-shell .conversation-workspace .catchup > h1.who { flex:0 1 auto; }
  .owner-shell .conversation-workspace .catchup > .cu-line { order:2; flex:1 1 auto; display:flex; justify-content:center; align-items:center; inline-size:auto; max-inline-size:none;
    min-inline-size:0; margin:0; padding-inline:var(--space-16); }
}
.owner-shell .conversation-workspace .catchup .cu-state { display:inline-flex; align-items:center; gap:var(--space-8); min-inline-size:0; }
.owner-shell .conversation-workspace .catchup .cu-state > .pill { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:28px; padding:0 var(--space-12);
  border:0; border-radius:var(--radius-chip); font-size:var(--font-size-caption); font-weight:600; white-space:nowrap; }
.owner-shell .conversation-workspace .catchup .cu-state > .pill:not(.warn) { background:var(--color-quiet-wash); color:var(--color-quiet); }
.owner-shell .conversation-workspace .catchup .cu-state > .pill:not(.warn)::before { content:""; inline-size:6px; block-size:6px; border-radius:var(--radius-chip); background:currentColor; }
.owner-shell .conversation-workspace .catchup .cu-state > .pill.warn { background:var(--color-voice-assistant); color:var(--color-ink); }
.owner-shell .conversation-workspace .catchup .cu-story { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
@media (max-width:720px) {
  .owner-shell .conversation-workspace .catchup > .cu-line { grid-column:1 / -1; justify-content:center; display:flex; }
}

@media (prefers-reduced-motion: no-preference) {
  /* The bubble opens from the rail. */
  .me-pop { transition:opacity var(--motion-normal) var(--motion-ease), transform var(--motion-normal) var(--motion-ease), overlay var(--motion-normal) allow-discrete, display var(--motion-normal) allow-discrete;
    opacity:0; transform:translateY(var(--travel-fold)) scale(var(--motion-scale-enter)); transform-origin:bottom left; }
  .me-pop:popover-open { opacity:1; transform:none; }
  @starting-style { .me-pop:popover-open { opacity:0; transform:translateY(var(--travel-fold)) scale(var(--motion-scale-enter)); } }
  .owner-shell button.sp-me .face { transition:transform var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease); }
  .owner-shell button.sp-me:hover .face { transform:scale(1.08); box-shadow:0 0 0 3px var(--color-surface), 0 4px 12px -4px var(--color-rail-shadow); }
  .me-pop .mp-row { transition:background-color var(--motion-fast) var(--motion-ease); }

  /* "You are here" moves with you: the bar grows in, a tile under the pointer lifts. */
  .owner-shell .sect a, .owner-shell .il-views .si-tab, .owner-shell .il-page .si-row { transition:background-color var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease); }
  .owner-shell .sect a[aria-current]::before, .owner-shell .il-views .si-tab.on::before { animation:pl-bar var(--motion-max) var(--motion-ease) both; }

  /* Copilot breathes: its orb turns its light and glows; the seal floats. */
  .cp-orb { animation:pl-orb calc(var(--motion-max) * 24) var(--motion-ease) infinite; }
  .cp-orb::after { animation:pl-glint calc(var(--motion-max) * 12) var(--motion-ease) infinite alternate; }
  .cp-seal .mark { animation:pl-float calc(var(--motion-max) * 32) var(--motion-ease) infinite alternate, pl-seal-in calc(var(--motion-max) * 4) var(--motion-ease) both; }
  /* The asks rise in one after another, and lift under the pointer. */
  .copilot-panel .cp-prompts > form { animation:nomi-rise var(--motion-max) var(--motion-ease) both; }
  .copilot-panel .cp-prompts > form:nth-child(1) { animation-delay:calc(var(--motion-step) * 3); }
  .copilot-panel .cp-prompts > form:nth-child(2) { animation-delay:calc(var(--motion-step) * 5); }
  .copilot-panel .cp-prompts > form:nth-child(3) { animation-delay:calc(var(--motion-step) * 7); }
  .ask-cards > form { animation:nomi-rise var(--motion-max) var(--motion-ease) both; }
  .ask-cards > form:nth-child(1) { animation-delay:calc(var(--motion-step) * 3); }
  .ask-cards > form:nth-child(2) { animation-delay:calc(var(--motion-step) * 5); }
  .ask-cards > form:nth-child(3) { animation-delay:calc(var(--motion-step) * 7); }
  .ask-card { transition:box-shadow var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease); }
  .ask-card:hover { transform:translateY(calc(-2 * var(--travel-nudge))); }
  .ask-card:active { transform:scale(var(--motion-scale-press)); }
  .copilot-panel .cp-prompts .btn.cp-prompt { transition:background-color var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease); }
  .copilot-panel .cp-prompts .btn.cp-prompt:hover { transform:translateY(calc(-2 * var(--travel-nudge))); }
  .copilot-panel .cp-prompts .btn.cp-prompt:active, .cp-composer .btn.cp-send:active { transform:scale(var(--motion-scale-press)); }
  .copilot-panel .cp-question, .ask-page .ask-form { animation:nomi-rise var(--motion-max) var(--motion-ease) both; animation-delay:calc(var(--motion-step) * 2); }
  /* The box: its glow drifts while it waits, and swells when it is used. */
  .cp-question::before, .ask-page .ask-form::before { animation:pl-aura calc(var(--motion-max) * 20) var(--motion-ease) infinite alternate; }
  .cp-question:focus-within::before, .ask-page .ask-form:focus-within::before { animation:pl-aura-on calc(var(--motion-max) * 6) var(--motion-ease) infinite alternate; }
  .cp-composer .btn.cp-send { transition:transform var(--motion-fast) var(--motion-ease), box-shadow var(--motion-fast) var(--motion-ease); }
  /* Waiting: three dots in a wave, not a blink. */
  .cp-waiting i { animation:pl-wave calc(var(--motion-max) * 4) var(--motion-ease) infinite; }
  .cp-waiting i + i { animation-delay:calc(var(--motion-step) * 4); }
  .cp-waiting i + i + i { animation-delay:calc(var(--motion-step) * 8); }
  /* An answer arrives: it rises and comes into focus. */
  .copilot-panel .cp-answer { animation:pl-arrive calc(var(--motion-max) * 2) var(--motion-ease) both; }
  .conversation-tools .ct-head > a.back { transition:transform var(--motion-normal) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease); }
  .conversation-tools .ct-head > a.back:hover { transform:rotate(90deg); }

  /* The state in the head arrives softly. */
  .catchup .cu-state > .pill { animation:pl-pop var(--motion-max) var(--motion-ease) both; animation-delay:var(--motion-step); }
}
@keyframes pl-bar { from { transform:scaleY(0); opacity:0; } }
@keyframes pl-orb { 0%, 100% { transform:rotate(0deg) scale(1); box-shadow:0 0 0 0 transparent; }
  50% { transform:rotate(180deg) scale(1.06); box-shadow:0 0 14px 1px color-mix(in srgb, var(--color-cue) 30%, transparent); } }
@keyframes pl-glint { from { opacity:0.45; } to { opacity:0.95; } }
@keyframes pl-float { from { transform:translateY(calc(-1 * var(--travel-fold))) rotate(-2deg); } to { transform:translateY(var(--travel-fold)) rotate(2deg); } }
@keyframes pl-seal-in { from { opacity:0; scale:0.9; } }
@keyframes pl-aura { from { opacity:0.55; transform:scale(0.96); } to { opacity:1; transform:scale(1.04); } }
/* The "?" and the page's first line on one line (the owner, 2026-12-08: "the small details"). The "?" is centred
   46 px down the window; each kind of page head that started elsewhere is put on that line, or the "?" is moved to it. */
@media (min-width:721px) {
  .owner-shell .content:has(:is(:is(.dhead, .pd-head, .kpage, .aa-content, .wa-catalogue, .book-doc-editor, .books-party-edit, main) > a.back:first-child, main > .business-name:first-child + a.back)) > .help-door { inset-block-start:var(--space-24); }
  .products-page .phead { margin-block-start:calc(-1 * var(--space-4)); }
  .saved-replies-header { margin-block-start:calc(-1 * var(--space-8)); }
  .owner-shell .content .saved-replies-header > h1.page { margin-block:0; }
  .ba-report > p:first-child { margin-block-start:calc(-1 * var(--space-8)); }
  /* Arabic titles have a taller line: lift the box by half the difference, so the title's middle stays on the "?"'s line. */
  html[lang="ar"] .owner-shell .content :is(h1.page, .ca-heading > h1):not(.il-header > h1, .sp-headt > h1, .phead > h1) { margin-block-start:calc(var(--space-4) * -0.75); }
}
@media (max-width:720px) {
  /* Settings, Search and Alerts on a phone: the business's name is above the title, so the "?" moves down to the title. */
  .owner-shell .content:not(:has(> nav.area-nav)):has(> main > .business-name:first-child + :is(.settings-area, .search-page, .alerts-page)) > .help-door { inset-block-start:calc(var(--space-24) + var(--space-16)); }
}
@keyframes pl-aura-on { from { opacity:0.9; transform:scale(1.02); } to { opacity:1; transform:scale(1.1); } }
@keyframes pl-wave { 0%, 60%, 100% { transform:translateY(0); opacity:0.4; } 30% { transform:translateY(calc(-1 * var(--travel-fold) / 2)); opacity:1; } }
@keyframes pl-arrive { from { opacity:0; transform:translateY(var(--travel-rise)); filter:blur(4px); } }
@keyframes pl-pop { from { opacity:0; transform:scale(0.9); } }
`;
