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

const GLASS = 'color-mix(in srgb, var(--color-surface) 66%, transparent)';
const FROST = 'blur(20px) saturate(180%)';
const RIM = 'color-mix(in srgb, var(--color-border) 70%, transparent)';
const BAR = '.owner-shell .layout > nav.side';
const LIFT = 'max(var(--space-8), calc(env(safe-area-inset-bottom) - var(--space-12)))';

export const GLASS_CSS = `
@media (max-width:720px) {
  .owner-shell .layout { box-sizing:border-box; padding-block-start:env(safe-area-inset-top); }
  .owner-shell::before { content:""; position:fixed; z-index:6; inset-block-start:0; inset-inline:0; block-size:env(safe-area-inset-top);
    background:${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST}; pointer-events:none; }
  ${BAR}.side { inset-inline:var(--space-12); inset-block-end:${LIFT}; inline-size:auto; box-sizing:border-box; padding:var(--space-4);
    border:1px solid ${RIM}; border-radius:var(--radius-chip); background:${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST};
    box-shadow:0 var(--space-8) var(--space-24) color-mix(in srgb, var(--color-ink) 12%, transparent); }
  ${BAR}.side :is(a, button).navlink, ${BAR}.side .nav-more > summary { min-block-size:52px; padding-block:var(--space-4); border-radius:var(--radius-chip); }
  ${BAR}.side :is(a.navlink.active, .nav-more > summary.active) { background:color-mix(in srgb, var(--color-ink) 7%, transparent); box-shadow:none; }
  ${BAR}.side .navcount { background:transparent; }
  .owner-shell .layout > .content { padding-block-end:calc(96px + env(safe-area-inset-bottom)); }
  .owner-shell .toasts { inset-block-end:calc(80px + env(safe-area-inset-bottom)); }
  .owner-shell .nav-more-menu { inset-block-end:calc(100% + var(--space-12)); border-radius:var(--radius-panel); background:${GLASS};
    -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST}; }
  /* A record page keeps the bar in its own row under the scrolling record: the glass pane floats in that row. */
  ${RECORD_PAGE} > nav.side.side { inset:auto; margin:0 var(--space-12) ${LIFT}; }
  ${RECORD_PAGE} > .content { padding-block-end:var(--space-16); }
  /* A conversation: its head stays put at the top, frosted, while the thread scrolls under it. */
  .owner-shell .conversation-workspace .conv-top { position:sticky; inset-block-start:0; z-index:2; padding-block-start:var(--space-8);
    background:${GLASS}; -webkit-backdrop-filter:${FROST}; backdrop-filter:${FROST}; }
  /* Its foot bar (Hand to me) fills the room under the status bar and stands clear of the home indicator. */
  .owner-shell .conversation-workspace > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) { min-block-size:calc(100dvh - env(safe-area-inset-top)); }
  .owner-shell .conversation-workspace > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) > .conv-acts { padding-block-end:max(var(--space-16), env(safe-area-inset-bottom)); }
}
/* A tap answers at once, before the next page arrives: the grey flash goes, what is pressed dims. */
@media (max-width:720px) {
  html:has(body.owner-shell) { -webkit-tap-highlight-color:transparent; touch-action:manipulation; }
  ${BAR}.side :is(a, button).navlink:active, ${BAR}.side .nav-more > summary:active { background:color-mix(in srgb, var(--color-ink) 10%, transparent); }
  .owner-shell main :is(a, button, summary):active { opacity:0.6; }
}
@media (max-width:720px) and (prefers-reduced-transparency:reduce) {
  .owner-shell::before, ${BAR}.side, .owner-shell .nav-more-menu, .owner-shell .conversation-workspace .conv-top { background:var(--color-surface); -webkit-backdrop-filter:none; backdrop-filter:none; }
}
`;
