import { FACES_DISPLAY_CSS } from './type.js';

/**
 * TODAY AS NOMI'S FACE (rule 166, the owner's mockups of 2026-12-11, then "introduce some black", the same day). The
 * display serif for the title, headings and big figures; the day as a black band of four headline figures over its own
 * line; black for the one act on a row; the sales pipeline as connected bubbles; recent activity as a timeline; Books as
 * a light strip across the foot. Linked after the app's own sheet, so it only refines Today (`.fc`). Every colour is a
 * token or two tokens mixed.
 */
const GUT = `max(var(--space-24), calc((100% - 1240px) / 2))`;
const BLUSH = 'color-mix(in srgb, var(--color-cue) 6%, var(--color-surface))';
const BLUSH2 = 'color-mix(in srgb, var(--color-cue) 12%, var(--color-surface))';
const LINE = 'color-mix(in srgb, var(--color-cue) 12%, var(--color-border))';
const ON_INK = (pct: number): string => `color-mix(in srgb, var(--color-surface) ${pct}%, var(--color-ink))`;
const PINK = 'color-mix(in srgb, var(--color-cue) 55%, var(--color-surface))';

export const TODAY_FACE_CSS = `${FACES_DISPLAY_CSS}
.fc .fc-head { align-items:flex-start; }
.fc .fc-head .sp-headt { display:flex; flex-direction:column; align-items:flex-start; gap:0; }
.fc .fc-date { display:flex; align-items:center; gap:var(--space-8); margin:0 0 var(--space-8); font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.fc .fc-date .ni { inline-size:18px; block-size:18px; color:var(--color-cue); }
.fc .fc-date .dy-date::after { content:none; }
.fc .fc-titlerow { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12); }
.fc .fc-head h1.page { font-family:var(--font-display); font-size:var(--font-size-face-title); font-weight:500; line-height:1.05; letter-spacing:-0.015em; }
.fc .fc-head .dy-lead { margin:var(--space-8) 0 0; padding:0; font-size:var(--font-size-base); color:var(--color-ink-secondary); }
.fc .sp-setup, .fc .sp-start { margin-block-start:var(--space-20); }
.fc .dy-top { margin-block-start:var(--space-8); }
.fc .sp-phead h2, .fc .dy-main > .tw-head { font-family:var(--font-display); font-size:var(--font-size-face-head); font-weight:500; letter-spacing:-0.01em; color:var(--color-ink); }
.fc .sp-phead h2 .dy-when { font-family:var(--font-family); font-size:var(--font-size-small); font-weight:400; color:var(--color-ink-secondary); letter-spacing:0; }
.fc .sp-phead .deeper { color:var(--color-ink); font-weight:500; }
.fc .dy-block { border-block-start:0; padding-block:0 var(--space-32); }

.fc .fc-band { display:block; position:relative; margin:var(--space-24) ${GUT} 0; padding:0; border:0; background:none; }
.fc-tabs { display:flex; gap:var(--space-4); margin-block-end:var(--space-12); overflow-x:auto; scrollbar-width:none; }
.fc-tab { flex:none; padding:var(--space-8) var(--space-16); border-radius:var(--radius-chip); font-size:var(--font-size-small); font-weight:500; color:var(--color-ink-secondary); text-decoration:none; }
.fc-tab:hover { color:var(--color-ink); background:var(--color-sand); }
.fc-tab[aria-selected="true"] { background:var(--color-ink); color:var(--color-surface); }
.fc-stack { position:relative; padding-block-end:var(--space-20); }
.fc-stack::before, .fc-stack::after { content:""; position:absolute; border-radius:var(--radius-hero); }
.fc-stack::before { inset-inline:var(--space-24); inset-block:var(--space-24) var(--space-8); background:color-mix(in srgb, var(--color-ink) 82%, var(--color-cue)); opacity:0.55; }
.fc-stack::after { inset-inline:var(--space-48); inset-block:var(--space-48) 0; background:color-mix(in srgb, var(--color-cue) 30%, var(--color-surface)); opacity:0.7; }
.fc-cards { position:relative; z-index:1; display:flex; gap:var(--space-16); overflow-x:auto; scroll-snap-type:x mandatory; scrollbar-width:none; border-radius:var(--radius-hero); }
.fc-cards::-webkit-scrollbar { display:none; }
.fc-card { flex:0 0 100%; display:flex; flex-direction:column; min-inline-size:0; scroll-snap-align:start; padding:var(--space-24) var(--space-32) var(--space-16); border-radius:var(--radius-hero); color:var(--color-surface); box-sizing:border-box;
  background:radial-gradient(55% 90% at 100% 0%, color-mix(in srgb, var(--color-cue) 45%, var(--color-ink)) 0%, transparent 70%), radial-gradient(40% 70% at 0% 100%, color-mix(in srgb, var(--color-cue) 22%, var(--color-ink)) 0%, transparent 70%), var(--color-ink); }
.fc-ctop { display:flex; align-items:center; justify-content:space-between; gap:var(--space-16); margin-block-end:var(--space-24); }
.fc-ct { display:flex; align-items:baseline; gap:var(--space-8); margin:0; font-family:var(--font-display); font-size:var(--font-size-title); font-weight:500; color:var(--color-surface); }
.fc-ct .dy-when { font-family:var(--font-family); font-size:var(--font-size-small); font-weight:400; color:${ON_INK(60)}; }
.fc-open { flex:none; display:grid; place-items:center; inline-size:40px; block-size:40px; border-radius:var(--radius-chip); background:${ON_INK(10)}; color:var(--color-surface); box-shadow:inset 0 0 0 1px ${ON_INK(18)}; }
.fc-open:hover { background:var(--color-surface); color:var(--color-ink); }
.fc-open .ni { inline-size:20px; block-size:20px; }
[dir="rtl"] .fc-open .ni { transform:scaleX(-1); }
.fc-big { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12); margin:0; font-family:var(--font-display); font-size:var(--font-size-face-title); font-weight:400; line-height:1; letter-spacing:-0.02em; color:var(--color-surface); font-variant-numeric:lining-nums; }
.fc-csub { margin:var(--space-12) 0 0; font-size:var(--font-size-small); color:${ON_INK(68)}; }
.fc-split { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1.25fr); align-items:center; gap:var(--space-32); }
.fc-split.is-flat { grid-template-columns:minmax(0, 1fr); }
.fc-split .fc-money { block-size:120px; }
.fc-orders { margin:0; padding:0; list-style:none; }
.fc-orow { display:grid; grid-template-columns:20px minmax(0, 1fr) auto auto; align-items:center; gap:var(--space-12); padding-block:var(--space-12); border-block-start:1px solid ${ON_INK(14)}; color:var(--color-surface); text-decoration:none; }
.fc-orders li:first-child .fc-orow { border-block-start:0; }
.fc-och { display:inline-flex; inline-size:16px; block-size:16px; color:var(--color-surface); }
.fc-och svg, .fc-och .si-ch { inline-size:16px; block-size:16px; }
.fc-on { font-weight:500; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.fc-ow { font-size:var(--font-size-caption); color:${ON_INK(60)}; }
.fc-ov { font-family:var(--font-display); font-size:var(--font-size-title); }
.fc-orow:hover .fc-on { color:var(--color-cue); }
.fc-minis { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); margin-block-start:auto; padding-block:var(--space-32) var(--space-16); }
.fc-mini { min-inline-size:0; padding-inline:var(--space-24); border-inline-start:1px solid ${ON_INK(14)}; }
.fc-mini:first-child { padding-inline-start:0; border-inline-start:0; }
.fc-ml { margin:0; font-size:var(--font-size-small); color:${ON_INK(60)}; }
.fc-mn { margin:var(--space-8) 0 0; font-family:var(--font-display); font-size:var(--font-size-face-head); font-weight:400; line-height:1.05; color:var(--color-surface); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:lining-nums; }
.fc-card .fc-bmain { margin-block-start:0; }
.fc-card .fc-bl { color:${ON_INK(60)}; }
.fc-card .fc-bn { color:var(--color-surface); font-weight:400; }
.fc-card .fc-profit .fc-bn { color:${PINK}; }
.fc-card .fc-bfig { border-color:${ON_INK(14)}; }
.fc-card .fc-money-line { stroke:${PINK}; }
.fc-card .fc-fade-a { stop-color:${PINK}; stop-opacity:0.3; }
.fc-card .fc-fade-b { stop-color:${PINK}; }
.fc-card .fc-money-end { background:var(--color-surface); box-shadow:0 0 0 4px color-mix(in srgb, var(--color-cue) 45%, var(--color-ink)); }
.fc-card .fc-bfoot { border-color:${ON_INK(14)}; margin-block-start:var(--space-20); }
.fc-card .dy-owed, .fc-card .dy-owed h4, .fc-card .sp-owed, .fc-card .sp-over, .fc-card .sp-late, .fc-card .sp-note { color:var(--color-surface); }
.fc-card .dy-owed h4 { margin:0 0 var(--space-4); font-size:var(--font-size-small); font-weight:400; color:${ON_INK(60)}; }
.fc-card .sp-door { color:var(--color-surface); border-color:${ON_INK(14)}; }
.fc-card .sp-door .ni, .fc-card .sp-door .go { color:var(--color-surface); }
.fc-card .sp-late-d { color:${ON_INK(60)}; }
.fc-figs { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); margin:0; padding:0; list-style:none; }
.fc-fig { display:flex; align-items:center; gap:var(--space-16); min-inline-size:0; padding-inline:var(--space-24); border-inline-start:1px solid ${ON_INK(14)}; }
.fc-fig:first-child { padding-inline-start:0; border-inline-start:0; }
.fc-mark { flex:none; display:grid; place-items:center; inline-size:48px; block-size:48px; border-radius:var(--radius-chip); background:${ON_INK(8)}; color:var(--color-surface); box-shadow:inset 0 0 0 1px ${ON_INK(16)}; }
.fc-mark .ni { inline-size:22px; block-size:22px; }
.fc-ft { display:flex; flex-direction:column; min-inline-size:0; }
.fc-n { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4) var(--space-8); font-family:var(--font-display); font-size:var(--font-size-face-figure); font-weight:400; line-height:1; letter-spacing:-0.02em; color:var(--color-surface); font-variant-numeric:lining-nums; }
.fc-l { margin-block-start:var(--space-8); font-size:var(--font-size-small); color:${ON_INK(68)}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.fc-delta { display:inline-flex; align-items:center; padding:var(--space-4) var(--space-8); border-radius:var(--radius-chip); font-family:var(--font-family); font-size:var(--font-size-caption); font-weight:600; letter-spacing:0; line-height:1; white-space:nowrap; background:${ON_INK(12)}; color:var(--color-surface); }
.fc-delta.is-up { background:color-mix(in srgb, var(--color-cue) 55%, var(--color-ink)); }
.fc .fc-band .dy-chart { margin:var(--space-24) calc(-1 * var(--space-8)) 0; }
.fc .fc-band .dy-base { stroke:${ON_INK(14)}; }
.fc .fc-band .dy-then { stroke:${ON_INK(45)}; opacity:1; }
.fc .fc-band .dy-area { fill:${PINK}; fill-opacity:0.16; }
.fc .fc-band .dy-now { stroke:${PINK}; stroke-width:2.5; }
.fc .fc-band .dy-ring { fill:var(--color-ink); stroke:${PINK}; }
.fc .fc-band .dy-end { fill:var(--color-surface); stroke:${PINK}; stroke-width:3; }
.fc .fc-band .dy-tick { fill:${ON_INK(50)}; }
.fc .fc-band .dy-legend { margin-block-start:0; color:${ON_INK(60)}; }
.fc .fc-band .dy-key::before { border-block-start-color:${PINK}; }
.fc .fc-band .dy-key.is-then::before { border-block-start-color:${ON_INK(45)}; }
.fc .fc-band .dy-key.is-ring::before { border-color:${PINK}; }
.fc .fc-band .dy-still { margin-block-start:var(--space-24); padding-block-end:var(--space-16); color:${ON_INK(68)}; }

.fc .dy-grid { grid-template-columns:minmax(0, 1.5fr) minmax(0, 1fr); gap:var(--space-32) var(--space-48); padding-block-start:var(--space-48); }
.fc .dy-main > .tw-head { margin:0 0 var(--space-16); line-height:1.25; }
.fc .dy-main > .tw-head .tw-need { display:inline-flex; align-items:center; gap:var(--space-8); }
.fc .dy-main > .sp-decide { padding:var(--space-24); border-radius:var(--radius-hero); border:1px solid var(--color-border); background:var(--color-surface); box-shadow:var(--shadow-lift1); }
.fc .dy-main > .sp-decide::before { content:none; }
.fc .dy-main > .sp-decide .sp-name { font-family:var(--font-display); font-size:var(--font-size-display); font-weight:500; }
.owner-shell .fc .dy-main > .sp-decide .sp-reply { margin-block-start:var(--space-12); padding:var(--space-16) var(--space-20); border:0; border-radius:var(--radius-panel); background:${BLUSH}; }

.fc .fc-row { grid-template-columns:44px minmax(0, 1fr) auto auto; gap:var(--space-16); min-block-size:72px; padding-block:var(--space-12); border-color:var(--color-border); }
.fc-who { position:relative; display:inline-flex; inline-size:44px; block-size:44px; }
.fc-who .face { inline-size:44px; block-size:44px; font-size:var(--font-size-base); }
.fc-who .dy-ch { position:absolute; inset-block-end:-3px; inset-inline-end:-5px; display:grid; place-items:center; inline-size:20px; block-size:20px; border-radius:var(--radius-chip); background:var(--color-surface); box-shadow:0 0 0 2px var(--color-surface); }
.fc-who .dy-ch svg, .fc-who .dy-ch .si-ch { inline-size:15px; block-size:15px; }
.fc-rt { display:flex; flex-direction:column; gap:var(--space-4); min-inline-size:0; }
.fc .fc-row .dy-name { font-weight:600; }
.fc .fc-row .dy-why::before { display:none; }
.fc-pill { display:inline-flex; align-items:center; gap:var(--space-4); padding:var(--space-8) var(--space-16); border-radius:var(--radius-chip); background:var(--color-ink); color:var(--color-surface); font-size:var(--font-size-small); font-weight:600; white-space:nowrap; }
.fc-pill .go { inline-size:16px; block-size:16px; }
.fc-row:hover .fc-pill, .fc-row:focus-visible .fc-pill { background:var(--color-cue); }

.fc .dy-side > .fc-activity { padding-block-start:0; }
.fc-line { position:relative; margin:var(--space-8) 0 0; padding:0; list-style:none; }
.fc-line::before { content:""; position:absolute; inset-block:var(--space-24); inset-inline-start:5px; inline-size:2px; border-radius:var(--radius-chip); background:${BLUSH2}; }
.fc-ev a { display:grid; grid-template-columns:12px 28px minmax(0, 1fr) auto auto; align-items:center; gap:var(--space-12); padding-block:var(--space-12); color:inherit; text-decoration:none; }
.fc-dot { position:relative; z-index:1; inline-size:12px; block-size:12px; border-radius:var(--radius-chip); background:var(--color-surface); box-shadow:inset 0 0 0 2px ${PINK}; }
.fc-ev.is-waiting .fc-dot, .fc-ev.is-order .fc-dot { background:var(--color-cue); box-shadow:0 0 0 4px ${BLUSH2}; }
.fc-evmark { display:grid; place-items:center; inline-size:28px; block-size:28px; border-radius:var(--radius-chip); background:var(--color-surface); box-shadow:inset 0 0 0 1px var(--color-border); color:var(--color-ink); }
.fc-evmark svg, .fc-evmark .si-ch, .fc-evmark .ni { inline-size:16px; block-size:16px; }
.fc-evt { display:flex; flex-direction:column; gap:var(--space-4); min-inline-size:0; }
.fc-evwho { font-weight:600; min-inline-size:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.fc-evwhat { display:flex; align-items:center; gap:var(--space-4); min-inline-size:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.fc-evwhat .ni, .fc-evwhat .cm { flex:none; inline-size:14px; block-size:14px; color:var(--color-ink-secondary); }
.fc-evwhat bdi { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.fc-at { font-size:var(--font-size-caption); color:var(--color-ink-secondary); font-variant-numeric:tabular-nums; white-space:nowrap; }
.fc-ev .fc-pill { padding:var(--space-4) var(--space-12); background:var(--color-surface); color:var(--color-ink); box-shadow:inset 0 0 0 1px var(--color-border); }
.fc-ev .fc-pill.is-reply { background:var(--color-ink); color:var(--color-surface); box-shadow:none; }
.fc-ev a:hover .fc-pill { background:var(--color-cue); color:var(--color-surface); box-shadow:none; }

.fc-pipe { position:relative; aspect-ratio:312 / 96; margin-block-start:var(--space-12); }
.fc-pipe.is-4 { aspect-ratio:412 / 96; }
.fc-pipe-art { position:absolute; inset:0; inline-size:100%; block-size:100%; overflow:visible; }
.fc-pipe-art[data-flip] { transform:scaleX(-1); }
.fc-wave { fill:url(#fc-glass); stroke:color-mix(in srgb, var(--color-cue) 22%, var(--color-surface)); stroke-width:1; vector-effect:non-scaling-stroke; }
.fc-wave-first { fill:url(#fc-first); }
.fc-glass-a { stop-color:var(--color-surface); }
.fc-glass-b { stop-color:${BLUSH2}; }
.fc-first-a { stop-color:color-mix(in srgb, var(--color-cue) 70%, var(--color-ink)); }
.fc-first-b { stop-color:var(--color-cue); }
.fc-first-c { stop-color:var(--color-cue); stop-opacity:0; }
.fc-shadow { flood-color:var(--color-cue); flood-opacity:0.14; }
.fc-stages { position:absolute; inset:8.3% 1.9% 10.4%; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); margin:0; padding:0; list-style:none; }
.fc-pipe.is-4 .fc-stages { grid-template-columns:repeat(4, minmax(0, 1fr)); inset-inline:1.5%; }
.fc-stages li { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:var(--space-4); padding-inline:var(--space-8); text-align:center; }
.fc-stages .sp-fig { order:-1; font-family:var(--font-display); font-size:var(--font-size-hero); font-weight:500; line-height:1; color:var(--color-ink); font-variant-numeric:lining-nums; }
.fc-stages .sp-stage { font-size:var(--font-size-small); color:var(--color-ink); line-height:1.3; }
.fc-stages .sp-val { font-size:var(--font-size-caption); color:var(--color-ink-secondary); font-weight:600; }
.fc-stages li.is-first .sp-fig, .fc-stages li.is-first .sp-stage, .fc-stages li.is-first .sp-val { color:var(--color-surface); }
.fc-stages li.is-waiting .sp-stage::after { content:""; display:inline-block; inline-size:6px; block-size:6px; margin-inline-start:var(--space-4); border-radius:var(--radius-chip); background:var(--color-cue); vertical-align:middle; }
.fc-stages li.is-first.is-waiting .sp-stage::after { background:var(--color-surface); }

.fc-bmain { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1.35fr); align-items:center; gap:var(--space-32); margin-block-start:var(--space-12); }
.fc-bmain.is-flat { grid-template-columns:minmax(0, 1fr); }
.fc-money { position:relative; margin:0; block-size:132px; }
.fc-money svg { display:block; inline-size:100%; block-size:100%; overflow:visible; }
.fc-money-area { fill:url(#fc-fade); }
.fc-fade-a { stop-color:var(--color-cue); stop-opacity:0.24; }
.fc-fade-b { stop-color:var(--color-cue); stop-opacity:0; }
.fc-money-line { fill:none; stroke:var(--color-cue); stroke-width:2.25; stroke-linecap:round; }
.fc-money-end { position:absolute; inline-size:8px; block-size:8px; margin:calc(-1 * var(--space-4)); border-radius:var(--radius-chip); background:var(--color-ink); box-shadow:0 0 0 4px ${BLUSH2}; }
.fc-bfigs { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); }
.fc-bfig { min-inline-size:0; padding-inline:var(--space-24); border-inline-start:1px solid var(--color-border); }
.fc-bfig:first-child { padding-inline-start:0; border-inline-start:0; }
.fc-bl { margin:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.fc-bn { margin:var(--space-8) 0 0; font-family:var(--font-display); font-size:var(--font-size-face-head); font-weight:500; line-height:1.05; letter-spacing:-0.015em; color:var(--color-ink); font-variant-numeric:lining-nums; white-space:nowrap; }
.fc-profit .fc-bn { color:var(--color-cue); }
.fc-profit.is-down .fc-bn { color:var(--color-ink); }
.fc-bfoot { display:flex; flex-wrap:wrap; align-items:flex-start; gap:var(--space-16) var(--space-48); margin-block-start:var(--space-24); padding-block-start:var(--space-16); border-block-start:1px solid var(--color-border); }
.fc-bfoot .dy-owed { flex:1 1 320px; margin:0; padding:0; border:0; }
.fc-bdoors { display:flex; flex-direction:column; flex:1 1 260px; }

@media (prefers-reduced-motion: no-preference) {
  .fc-band, .fc .dy-grid > * { animation:fc-rise var(--motion-max) var(--motion-ease) both; }
  .fc .dy-grid > .dy-side { animation-delay:var(--motion-step); }
  .fc-wave-first { animation:fc-fill var(--motion-max) var(--motion-ease) both; animation-delay:var(--motion-step); }
  .fc-row, .fc-ev a, .fc-orow { transition:background-color var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease); }
  .fc-row:active, .fc-ev a:active, .fc-orow:active { transform:scale(var(--motion-scale-press)); background:${BLUSH}; }
  .fc-pill, .fc-open, .fc-tab, .fc-dot { transition:background-color var(--motion-fast) var(--motion-ease), color var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease); }
  .fc-row:hover .fc-pill, .fc-ev a:hover .fc-pill { transform:scale(1.04); }
  .fc-open:hover { transform:rotate(45deg); }
  .fc-ev a:hover .fc-dot { transform:scale(1.2); }
  .fc-cards { scroll-behavior:smooth; }
  .fc-card .fc-big, .fc-card .fc-figs { animation:fc-rise var(--motion-normal) var(--motion-ease) both; }
  @keyframes fc-rise { from { opacity:0; transform:translateY(var(--travel-fold)); } to { opacity:1; transform:none; } }
  @keyframes fc-fill { from { opacity:0; } to { opacity:1; } }
}
@media (max-width:900px) {
  .fc-card { padding:var(--space-20) var(--space-20) var(--space-8); }
  .fc-big { font-size:var(--font-size-face-figure); }
  .fc-mini { padding-inline:var(--space-12); }
  .fc-mn { font-size:var(--font-size-title); }
  .fc-figs { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-24) 0; }
  .fc-fig { flex-direction:column; align-items:flex-start; gap:var(--space-12); padding-inline:var(--space-16); }
  .fc-fig:nth-child(odd) { padding-inline-start:0; border-inline-start:0; }
  .fc-mark { inline-size:40px; block-size:40px; }
  .fc-n { font-size:var(--font-size-face-figure); }
  .fc .fc-band .dy-tick { display:none; }
  .fc .fc-head h1.page { font-size:var(--font-size-face-figure); }
  .fc .dy-grid { grid-template-columns:minmax(0, 1fr); padding-block-start:var(--space-32); }
  .fc-bmain, .fc-split { grid-template-columns:minmax(0, 1fr); gap:var(--space-16); }
  .fc-bfig { padding-inline:var(--space-12); }
  .fc-bn { font-size:var(--font-size-title); }
}
@media (max-width:480px) {
  .fc .fc-row { grid-template-columns:44px minmax(0, 1fr) auto; }
  .fc .fc-row .dy-age { display:none; }
  .fc-ev a { grid-template-columns:12px 28px minmax(0, 1fr) auto; gap:var(--space-8); }
  .fc-ev .fc-at { display:none; }
  .fc-stages .sp-fig { font-size:var(--font-size-display); }
}
`;
