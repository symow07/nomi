/**
 * Rule 191, the app on a phone's home screen (the owner, 2026-12-15: the bar "doesn't look good and it located too far
 * up", "once you scroll down you can't see the nav bar anymore", "the glass finish that apple have").
 * - The tab bar floats as one rounded pane of frosted glass just above the home indicator, the page passing under it.
 * - Nothing is drawn under the clock: the page starts below the status bar, and a strip of the same glass covers it.
 * - A conversation's head (back, its tools, the name) holds at the top while the messages scroll under it.
 * - A tap answers at once: no grey flash, and what is pressed dims.
 * Loaded after every area sheet (just before rules 187 and 170); its selectors are heavier, so it wins. Browsers without backdrop-filter get a solid bar.
 */

import { RECORD_PAGE } from './splitStyle.js';

/* Apple's glass: little tint, a strong blur that lifts the colour behind, a bright rim on the top edge, a soft shadow. */
const GLASS = 'color-mix(in srgb, var(--color-surface) 48%, transparent)';
const SHEEN = 'linear-gradient(to bottom, color-mix(in srgb, var(--color-surface) 45%, transparent), transparent 70%)';
const FROST = 'blur(14px) saturate(190%) brightness(1.04)';
const EDGE = 'inset 0 1px 0 color-mix(in srgb, var(--color-surface) 90%, transparent), inset 0 -1px 0 color-mix(in srgb, var(--color-ink) 4%, transparent)';
const RIM = 'color-mix(in srgb, var(--color-surface) 70%, var(--color-border))';
const DROP = '0 var(--space-8) var(--space-32) color-mix(in srgb, var(--color-ink) 14%, transparent)';
const BAR = '.owner-shell .layout > nav.side';
const LIFT = 'max(var(--space-8), calc(env(safe-area-inset-bottom) - var(--space-12)))';
const HEAD = '.owner-shell .layout .conversation-workspace .conv-top';
const CONV_PAGE = '.owner-shell .layout:has(.conversation-workspace)';
const SPRING = 'var(--motion-max) var(--motion-spring)';

export const GLASS_CSS = `
@media (max-width:720px) {
  .owner-shell .layout { box-sizing:border-box; padding-block-start:env(safe-area-inset-top); }
  .owner-shell::before { content:""; position:fixed; z-index:6; inset-block-start:0; inset-inline:0; block-size:env(safe-area-inset-top);
    background:${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST}; pointer-events:none; }
  ${BAR}.side { inset-inline:var(--space-12); inset-block-end:${LIFT}; inline-size:auto; box-sizing:border-box; padding:var(--space-4);
    border:1px solid ${RIM}; border-radius:var(--radius-chip); background:${SHEEN}, ${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST};
    box-shadow:${EDGE}, ${DROP}; }
  ${BAR}.side :is(a, button).navlink, ${BAR}.side .nav-more > summary { min-block-size:52px; padding-block:var(--space-4); border-radius:var(--radius-chip); }
  ${BAR}.side :is(a.navlink.active, .nav-more > summary.active) { background:color-mix(in srgb, var(--color-ink) 7%, transparent); box-shadow:none; }
  ${BAR}.side .navcount { background:transparent; }
  /* The one highlight (tabsScript.ts): a lighter drop of glass that slides, with a little spring, to the tab pressed. */
  ${BAR}.side .tab-pill { position:absolute; z-index:0; inset-block-start:0; inset-inline-start:0; border-radius:var(--radius-chip); pointer-events:none; opacity:0;
    background:color-mix(in srgb, var(--color-ink) 7%, transparent); box-shadow:${EDGE}; }
  ${BAR}.side .tab-pill[data-on] { opacity:1; }
  ${BAR}.side .tab-pill[data-still] { transition:none; }
  ${BAR}.side .tab-pill[data-press] { scale:1.08; }
  ${BAR}[data-pill] :is(a.navlink, .nav-more > summary) { position:relative; z-index:1; }
  ${BAR}[data-pill] :is(a.navlink.active, .nav-more > summary.active) { background:transparent; }
  .owner-shell .layout > .content { padding-block-end:calc(96px + env(safe-area-inset-bottom)); }
  .owner-shell .toasts { inset-block-end:calc(80px + env(safe-area-inset-bottom)); }
  /* More opens a solid card: words are read on it, so nothing shows through. */
  ${BAR} .nav-more-menu { z-index:2; inset-block-end:calc(100% + var(--space-12)); border-radius:var(--radius-panel); background:var(--color-surface);
    border-color:var(--color-border); box-shadow:${DROP}; }
  /* A record page keeps the bar in its own row under the scrolling record: the glass pane floats in that row. */
  ${RECORD_PAGE} > nav.side.side { inset:auto; margin:0 var(--space-12) ${LIFT}; }
  ${RECORD_PAGE} > .content { padding-block-end:var(--space-16); }
  /* A conversation's head, as a phone app draws it: back, the face, the name with its state under it, then the tools,
     in ONE row that stays put, frosted, while the thread scrolls under it. Help is in the profile pop-up (rule 196). */
  ${HEAD} { position:sticky; inset-block-start:0; z-index:3; display:grid; grid-template-columns:auto minmax(0, 1fr) auto; align-items:center;
    column-gap:var(--space-8); margin:calc(-1 * var(--space-16)) calc(-1 * var(--space-16)) 0; padding:var(--space-8) var(--space-8) var(--space-8) var(--space-4); border-block-end:1px solid color-mix(in srgb, var(--color-border) 60%, transparent);
    background:${SHEEN}, ${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST}; }
  ${HEAD} > .dhead { display:contents; }
  ${HEAD} > .dhead > .back { grid-column:1; grid-row:1; display:flex; align-items:center; justify-content:center; inline-size:32px; min-block-size:44px; margin:0; padding:0; font-size:0; }
  ${HEAD} > .dhead > .back .go { font-size:var(--font-size-base); }
  ${HEAD} > .dhead > .live { grid-column:1 / -1; grid-row:2; }
  ${HEAD} > .dhead > .conversation-actions { grid-column:3; grid-row:1; display:flex; align-items:center; gap:var(--space-4); margin:0; padding:0; }
  ${HEAD} .conversation-actions, ${HEAD} .conv-setaside { gap:0; }
  ${HEAD} .conversation-actions :is(.cp-open, .conv-snooze > summary, .conv-done, .conv-more > summary) { box-sizing:border-box; inline-size:40px; min-inline-size:40px;
    block-size:40px; min-block-size:40px; padding:0; justify-content:center; }
  ${HEAD} .conversation-actions :is(.cp-open, .conv-snooze > summary, .conv-more > summary) { background:transparent; border-color:transparent; box-shadow:none; }
  ${HEAD} .conversation-actions .conv-done { font-size:0; }
  /* Done is one more plain icon in the row, not a black disc. */
  ${HEAD} .conversation-actions .conv-setaside:not(.is-aside) .btn.conv-done, ${HEAD} .conversation-actions .conv-setaside:not(.is-aside) .btn.conv-done:hover {
    background:transparent; border-color:transparent; box-shadow:none; color:var(--color-ink); }
  ${HEAD} .conversation-actions .conv-setaside:not(.is-aside) .btn.conv-done .mi { color:var(--color-ink); }
  ${HEAD} .conversation-actions .conv-setaside:not(.is-aside) { display:flex; align-items:center; block-size:40px; }
  ${HEAD} .conversation-actions .conv-setaside:not(.is-aside) :is(.conv-snooze, .btn.conv-done) { block-size:40px; }
  ${HEAD} > .catchup > .cu-line > .cu-fact { display:none; }
  ${HEAD} > .catchup { grid-column:2; grid-row:1; display:grid; grid-template-columns:36px minmax(0, 1fr); grid-template-rows:auto auto; grid-template-areas:none; align-items:center;
    column-gap:var(--space-8); row-gap:0; margin:0; padding:0; min-inline-size:0; }
  ${HEAD} > .catchup > .face-link { grid-column:1; grid-row:1 / 3; }
  ${HEAD} > .catchup > .cu-ch { grid-area:auto; grid-column:1; grid-row:1 / 3; align-self:center; inset-block-start:var(--space-12); }
  ${HEAD} > .catchup .face-l { inline-size:36px; block-size:36px; font-size:var(--font-size-small); }
  ${HEAD} > .catchup > h1.who { grid-column:2; grid-row:1; display:block; margin:0; font-size:var(--font-size-base); font-weight:600; line-height:1.25;
    white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  ${HEAD} > .catchup > .cu-line { grid-column:2; grid-row:2; display:flex; flex-wrap:nowrap; align-items:center; gap:var(--space-4); margin:0; min-inline-size:0;
    overflow:hidden; white-space:nowrap; font-size:var(--font-size-caption); }
  ${HEAD} > .catchup > .cu-line > * { flex:none; margin:0; }
  ${HEAD} > .catchup > .cu-line .pill { padding:0; background:transparent; font-size:var(--font-size-caption); }
  ${HEAD} > .catchup > :not(.face-link, h1.who, .cu-line, .cu-ch, .cu-who) { display:none; }
  /* A teammate with this conversation open stays named, on a line of its own under the state. */
  ${HEAD} > .catchup > .cu-who { grid-column:2; grid-row:3; margin:0; font-size:var(--font-size-caption); }
  /* The page itself scrolls, as a phone app's does (the owner, 2026-12-15, on a recording: neither bar stayed): the head
     holds under the status bar and the foot bar (Hand to me) at the foot, with the thread passing between them. */
  ${CONV_PAGE} { display:block; block-size:auto; }
  ${CONV_PAGE} > .content { overflow:visible; flex:none; min-block-size:0; }
  ${HEAD} { inset-block-start:env(safe-area-inset-top); }
  .owner-shell .conversation-workspace > .conv > .conv-acts:not([data-band]):has(> .takeover.dock) { position:sticky; inset-block-end:0; z-index:2;
    margin-inline:calc(-1 * var(--space-16)); padding-inline:var(--space-16); background:${SHEEN}, ${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST}; }
  /* Inside the bar, Nomi's seal and Hand to me keep the same even margin from its rim, never touching it. */
  .owner-shell .conversation-workspace .conv-acts > .card.takeover.dock:not(.is-quiet) { padding:var(--space-8); padding-inline-start:var(--space-12); gap:var(--space-12); }
  .owner-shell .conversation-workspace .dock .dock-seal { inline-size:32px; block-size:32px; }
  /* Its menus open in their own shape at once: their fold-in only fades, so the head stays what they hang from. */
  ${HEAD} :is(.conv-more, .conv-snooze)::details-content { transform:none; }
  ${HEAD} .conv-more-menu { max-block-size:70dvh; overflow-y:auto; }
  /* Its foot bar (Hand to me) fills the room under the status bar and stands clear of the home indicator. */
  .owner-shell .conversation-workspace > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) { min-block-size:calc(100dvh - env(safe-area-inset-top)); }
  .owner-shell .conversation-workspace > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) > .conv-acts { padding-block-end:max(var(--space-16), env(safe-area-inset-bottom)); }
}
/* A tap answers at once, before the next page arrives: the grey flash goes, what is pressed dims. */
@media (max-width:720px) {
  html:has(body.owner-shell) { -webkit-tap-highlight-color:transparent; touch-action:manipulation; }
  .owner-shell main :is(a, button, summary):active { opacity:0.6; }
}
@media (prefers-reduced-motion: no-preference) {
  @media (max-width:720px) {
    ${BAR}.side .tab-pill:not([data-still]) { transition:transform ${SPRING}, inline-size ${SPRING}, scale var(--motion-fast) var(--motion-ease), opacity var(--motion-fast) var(--motion-ease); }
  }
}
@media (max-width:720px) and (prefers-reduced-transparency:reduce) {
  .owner-shell::before, ${BAR}.side, ${HEAD}, .owner-shell .conversation-workspace > .conv > .conv-acts:not([data-band]):has(> .takeover.dock) { background:var(--color-surface); -webkit-backdrop-filter:none; backdrop-filter:none; }
}
`;
