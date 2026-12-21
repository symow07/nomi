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
/** White at a share over whatever is behind: the deck's cards are a gradient, so their lines and washes see through. */
const ON_INK = (pct: number): string => `color-mix(in srgb, var(--color-surface) ${pct}%, transparent)`;
/** The deck's chart ink: near white with a breath of the brand. */
const LIGHT = 'color-mix(in srgb, var(--color-cue) 14%, var(--color-surface))';
/** The deck's magenta, deepest to brightest. */
const DEEP = 'color-mix(in srgb, var(--color-cue) 62%, var(--color-ink))';
const MID = 'color-mix(in srgb, var(--color-cue) 88%, var(--color-ink))';
/** The deck's light end (round 5, the owner: "a bit lighter"): magenta lifted toward white, still white-text strong. */
const LIFT = 'color-mix(in srgb, var(--color-cue) 80%, var(--color-surface))';
const PINK = 'color-mix(in srgb, var(--color-cue) 55%, var(--color-surface))';

export const TODAY_FACE_CSS = `${FACES_DISPLAY_CSS}
.fc .fc-head { align-items:flex-start; }
.fc .fc-head .sp-headt { display:flex; flex-direction:column; align-items:flex-start; gap:0; }
.fc .fc-date { display:flex; align-items:center; gap:var(--space-8); margin:0 0 var(--space-8); font-size:var(--font-size-title); font-weight:500; color:var(--color-ink); }
.fc .fc-spanh { display:flex; align-items:baseline; gap:var(--space-16); margin:0; }
.owner-shell .fc .fc-sw { cursor:pointer; margin:0; font-family:var(--font-display); font-size:var(--font-size-face-title); font-weight:500; color:var(--color-ink); }
.owner-shell .fc .fc-sw.is-m, .owner-shell .fc:has(#fc-span-m:checked) .fc-sw.is-d { font-size:var(--font-size-title); color:var(--color-ink-secondary); }
.owner-shell .fc:has(#fc-span-m:checked) .fc-sw.is-m { font-size:var(--font-size-face-title); color:var(--color-ink); }
.owner-shell .fc .fc-sw:hover { color:var(--color-ink); }
.fc #fc-span-d:focus-visible ~ .fc-spanh .is-d, .fc #fc-span-m:focus-visible ~ .fc-spanh .is-m { box-shadow:0 0 12px 1px var(--color-focus-edge); border-radius:var(--radius-chip); }
.fc .fc-pane { display:flex; flex-direction:column; flex:1 1 auto; min-inline-size:0; }
.fc .fc-band .fc-card .fc-pane > :last-child { margin-block-start:auto; }
.fc .fc-pane.is-month, .fc .fc-tab .fc-sm { display:none; }
.fc:has(#fc-span-m:checked) .fc-pane.is-month { display:flex; }
.fc:has(#fc-span-m:checked) .fc-pane.is-day, .fc:has(#fc-span-m:checked) .fc-tab .fc-sd { display:none; }
.fc:has(#fc-span-m:checked) .fc-tab .fc-sm { display:inline; }
@media (min-width:901px) { .owner-shell .content:has(.fc > .fc-head) .sp-head.fc-head { padding-inline-end:${GUT}; align-items:flex-start; } }
.fc .fc-date .dy-date { color:var(--color-ink); }
.fc .fc-date .dy-date::after { content:none; }
.fc .fc-titlerow { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-12); }
.fc .fc-head h1.page { font-family:var(--font-display); font-size:var(--font-size-face-title); font-weight:500; line-height:1.05; letter-spacing:-0.015em; }
.fc .fc-head .dy-lead { margin:var(--space-8) 0 0; padding:0; font-size:var(--font-size-base); color:var(--color-ink-secondary); }
.fc .sp-start { margin-block-start:var(--space-20); }
.fc .fc-headend { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:var(--space-12); }
.owner-shell .fc .fc-headend .sp-setup { margin:0; padding:0; }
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
.fc-stack::before { inset-inline:var(--space-24); inset-block:var(--space-24) var(--space-8); background:linear-gradient(to bottom, ${MID}, color-mix(in srgb, ${MID} 55%, var(--color-paper))); opacity:0.55; }
/* Under the pile, no second edge: a soft glow of the cards' own colour that fades into the page (the owner, 2026-12-14). */
.fc-stack::after { inset-inline:var(--space-48); inset-block:var(--space-48) 0; background:var(--color-cue); opacity:0.22; filter:blur(var(--space-16)); }
/* The deck (the owner, 2026-12-14): every card lies in the one place; the front one is seen, the next waits
   under it, and a change sends the front card off its side while the one under rises into its place. */
/* The card that leaves goes past the window's edge whole, its corners round: on Today the window does not cut it, the screen does. */
.owner-shell .layout > .content:has(.fc-band) { overflow:visible; }
body.owner-shell:has(.fc-band) { overflow-x:clip; }
.fc-cards { position:relative; z-index:1; display:grid; grid-template-areas:"deck"; border-radius:var(--radius-hero); touch-action:pan-y; }
.fc-card { grid-area:deck; display:flex; flex-direction:column; min-inline-size:0; visibility:hidden; opacity:0; transform:translateY(var(--space-24)) scale(0.94); transform-origin:50% 100%; padding:var(--space-24) var(--space-32) var(--space-16); border-radius:var(--radius-hero); color:var(--color-surface); box-sizing:border-box;
  background:radial-gradient(60% 110% at 100% 0%, color-mix(in srgb, var(--color-cue) 58%, var(--color-surface)) 0%, transparent 62%), radial-gradient(70% 120% at 0% 100%, ${MID} 0%, transparent 70%), linear-gradient(125deg, ${MID} 0%, var(--color-cue) 46%, ${LIFT} 100%);
  box-shadow:0 24px 48px -24px ${MID}; }
.fc .fc-band .fc-card > :last-child { margin-block-start:auto; }
.fc-card[data-card="front"] { z-index:2; visibility:visible; opacity:1; transform:none; }
.fc-card[data-card="going"], .fc-card[data-card="back"] { z-index:3; visibility:visible; opacity:0; transform:translateX(-72%) rotate(-6deg); }
.fc-card[data-card="back"], [dir="rtl"] .fc-card[data-card="going"] { transform:translateX(72%) rotate(6deg); }
[dir="rtl"] .fc-card[data-card="back"] { transform:translateX(-72%) rotate(-6deg); }
/* Without the page's script a tab is a link to its card: the card it names comes to the front. */
.fc-cards:not([data-deck-live]):has(> .fc-card:target) > .fc-card[data-card="front"]:not(:target) { visibility:hidden; opacity:0; z-index:auto; }
.fc-cards:not([data-deck-live]) > .fc-card:target { z-index:2; visibility:visible; opacity:1; transform:none; }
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
.fc-minis { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0, 1fr); margin-block-start:auto; padding-block:var(--space-32) var(--space-16); }
.fc-mini { min-inline-size:0; padding-inline:var(--space-24); border-inline-start:1px solid ${ON_INK(14)}; }
.fc-mini:first-child { padding-inline-start:0; border-inline-start:0; }
.fc-ml { margin:0; font-size:var(--font-size-small); color:${ON_INK(60)}; }
.fc-mn { margin:var(--space-8) 0 0; font-family:var(--font-display); font-size:var(--font-size-face-head); font-weight:400; line-height:1.05; color:var(--color-surface); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:lining-nums; }
.fc-card .fc-bmain { margin-block-start:0; }
.fc-card .fc-bl { color:${ON_INK(60)}; }
.fc-card .fc-bn { color:var(--color-surface); font-weight:400; }
.fc-card .fc-profit .fc-bn { color:${LIGHT}; }
.fc-card .fc-bfig { border-color:${ON_INK(14)}; }
.fc-card .fc-money-line { stroke:${LIGHT}; }
.fc-card .fc-fade-a { stop-color:${LIGHT}; stop-opacity:0.3; }
.fc-card .fc-fade-b { stop-color:${LIGHT}; }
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
.fc-delta.is-up { background:${ON_INK(22)}; }
.fc .fc-band .dy-still { margin-block-start:var(--space-24); padding-block-end:var(--space-16); color:${ON_INK(68)}; }

.fc .dy-grid { grid-template-columns:minmax(0, 1.5fr) minmax(0, 1fr); gap:var(--space-32) var(--space-48); padding-block-start:var(--space-48); }
.fc .dy-main > .tw-head { margin:0 0 var(--space-16); line-height:1.25; }
.owner-shell .fc .dy-main > .tw-head .tw-need .dot { display:none; }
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

.fc-pipe { position:relative; aspect-ratio:312 / 114; margin-block-start:var(--space-12); container-type:inline-size; }
.fc-pipe.is-4 { aspect-ratio:412 / 114; }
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
.fc-stages { position:absolute; inset:10.5% calc(100% * 6 / 312) 12.3%; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); grid-template-rows:auto auto auto; align-content:center; margin:0; padding:0; list-style:none; }
.fc-pipe.is-4 .fc-stages { grid-template-columns:repeat(4, minmax(0, 1fr)); inset-inline:calc(100% * 6 / 412); }
.fc-stages li { display:grid; grid-row:1 / 4; grid-template-rows:subgrid; justify-items:center; min-inline-size:0; text-align:center; }
.fc-stages .sp-fig { grid-row:1; font-family:var(--font-display); font-size:min(var(--font-size-hero), 8.7cqi); font-weight:500; line-height:1; color:var(--color-ink); font-variant-numeric:lining-nums; }
.fc-stages .sp-stage { grid-row:2; align-self:start; max-inline-size:84%; margin-block-start:1.6cqi; font-size:min(var(--font-size-small), 4.1cqi); color:var(--color-ink); line-height:1.25; text-wrap:balance; hyphens:auto; }
.fc-stages .sp-val { grid-row:3; margin-block-start:0.8cqi; font-size:min(var(--font-size-caption), 4cqi); line-height:1.2; color:var(--color-ink-secondary); font-weight:600; }
.fc-pipe.is-4 .sp-fig { font-size:min(var(--font-size-hero), 6.6cqi); }
.fc-pipe.is-4 .sp-stage { margin-block-start:1.2cqi; font-size:min(var(--font-size-small), 3.1cqi); }
.fc-pipe.is-4 .sp-val { margin-block-start:0.6cqi; font-size:min(var(--font-size-caption), 3cqi); }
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

.fc-tabrow { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--space-8) var(--space-16); margin-block-end:var(--space-12); }
.fc-tabrow .fc-tabs { margin:0; }
.fc .fc-notes { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); margin:0; padding:0; list-style:none; }
.fc-note { display:inline-flex; flex:none; white-space:nowrap; align-items:center; gap:var(--space-8); padding:var(--space-4) var(--space-12) var(--space-4) var(--space-4); border-radius:var(--radius-chip); font-size:var(--font-size-small); font-weight:500; color:var(--color-ink); background:var(--color-surface); box-shadow:var(--shadow-lift1); text-decoration:none; }
.fc-note .cm { inline-size:28px; block-size:28px; }
.fc-note.is-clear { padding-inline-start:var(--space-12); }
.fc-note .go { display:grid; place-items:center; color:var(--color-cue); }
.fc-note .go .gi { inline-size:14px; block-size:14px; }
.fc-faces { display:inline-flex; }
.fc-faces > * { box-shadow:0 0 0 2px var(--color-surface); border-radius:var(--radius-chip); }
.fc-faces > * + * { margin-inline-start:calc(-1 * var(--space-8)); }
.fc-note.is-waiting { box-shadow:inset 0 0 0 1px ${PINK}, var(--shadow-lift1); }
.fc-note.is-waiting:hover { background:${BLUSH}; }
.fc .sp-notices { margin:0; }
.owner-shell .fc .sp-notices .notlive { display:inline-flex; align-items:center; gap:var(--space-8); margin:var(--space-8) 0 0; padding:var(--space-8) var(--space-16); border-radius:var(--radius-chip); font-size:var(--font-size-small); color:var(--color-quiet); background:var(--color-quiet-wash); }

.fc .sp-setup .today-foot { margin:0; padding:0; border:0; background:none; }
.fc .sp-setup .today-next { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:var(--space-8); counter-reset:fc-step; }
.owner-shell .fc .sp-setup .today-next a.deeper { counter-increment:fc-step; display:inline-flex; align-items:center; gap:var(--space-12); margin:0; padding:var(--space-8) var(--space-8) var(--space-8) var(--space-8); border-radius:var(--radius-chip); background:var(--color-ink); box-shadow:var(--shadow-lift1); font-size:var(--font-size-small); font-weight:600; color:var(--color-surface); }
.owner-shell .fc .sp-setup .today-next a.deeper::before { content:counter(fc-step); display:grid; place-items:center; inline-size:28px; block-size:28px; border-radius:var(--radius-chip); background:${ON_INK(16)}; color:var(--color-surface); font-size:var(--font-size-caption); font-weight:700; }
.owner-shell .fc .sp-setup .today-next a.deeper .go { display:grid; place-items:center; inline-size:28px; block-size:28px; border-radius:var(--radius-chip); background:${ON_INK(14)}; color:var(--color-surface); }
.owner-shell .fc .sp-setup .today-next a.deeper .go .gi { inline-size:16px; block-size:16px; }
.owner-shell .fc .sp-setup .today-next a.deeper:hover { box-shadow:0 10px 22px -12px var(--color-ink); }
.owner-shell .fc .sp-setup .today-next a.deeper:hover .go { background:var(--color-cue); color:var(--color-surface); }

.fc .sp-decide .sp-from { display:inline-flex; align-items:center; gap:var(--space-8); margin-block-start:var(--space-8); padding:var(--space-4) var(--space-12) var(--space-4) var(--space-8); border-radius:var(--radius-chip); background:var(--color-sand); font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink); }
.fc .sp-decide .sp-from .si-ch { inline-size:16px; block-size:16px; }
.owner-shell .fc .dy-main > .sp-decide .sp-btn { border:0; background:var(--color-sand); color:var(--color-ink); font-weight:500; }
.owner-shell .fc .dy-main > .sp-decide .sp-btn:hover { background:${BLUSH2}; }
.owner-shell .fc .dy-main > .sp-decide .sp-send { background:linear-gradient(125deg, ${MID}, var(--color-cue)); color:var(--color-surface); box-shadow:0 10px 22px -12px var(--color-cue); }
.owner-shell .fc .dy-main > .sp-decide .sp-send:hover { background:linear-gradient(125deg, ${DEEP}, ${MID}); }

.fc-ring { display:grid; grid-template-columns:auto minmax(0, 1fr); align-items:center; gap:var(--space-32); }
.fc-donut { position:relative; margin:0; inline-size:160px; block-size:160px; }
.fc-donut-art { display:block; inline-size:100%; block-size:100%; }
.fc-track { fill:none; stroke:${ON_INK(12)}; stroke-width:12; }
.fc-seg { fill:none; stroke:${LIGHT}; stroke-width:12; stroke-linecap:round; }
.fc-seg.is-n0, .fc-src.is-n0 .fc-swatch { stroke:var(--color-surface); background:var(--color-surface); }
.fc-seg.is-n1, .fc-src.is-n1 .fc-swatch { stroke:${LIGHT}; background:${LIGHT}; }
.fc-seg.is-n2, .fc-src.is-n2 .fc-swatch { stroke:${PINK}; background:${PINK}; }
.fc-seg.is-n3, .fc-src.is-n3 .fc-swatch { stroke:${ON_INK(55)}; background:${ON_INK(55)}; }
.fc-seg.is-n4, .fc-src.is-n4 .fc-swatch { stroke:${ON_INK(38)}; background:${ON_INK(38)}; }
.fc-seg.is-n5, .fc-src.is-n5 .fc-swatch { stroke:${ON_INK(24)}; background:${ON_INK(24)}; }
.fc-donut-c { position:absolute; inset:0; display:grid; place-items:center; font-family:var(--font-display); font-size:var(--font-size-title); color:var(--color-surface); }
.fc-srcs ul { margin:var(--space-8) 0 0; padding:0; list-style:none; }
.fc-src { display:grid; grid-template-columns:10px 16px minmax(0, 1fr) auto auto; align-items:center; gap:var(--space-12); padding-block:var(--space-8); border-block-start:1px solid ${ON_INK(14)}; font-size:var(--font-size-small); }
.fc-src:first-child { border-block-start:0; }
.fc-swatch { inline-size:10px; block-size:10px; border-radius:var(--radius-chip); background:${LIGHT}; }
.fc-src .si-ch { inline-size:16px; block-size:16px; color:var(--color-surface); }
.fc-srcn { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.fc-srcv { font-weight:600; }
.fc-srcp { min-inline-size:3em; text-align:end; color:${ON_INK(65)}; font-variant-numeric:tabular-nums; }

.owner-shell .fc .fc-band .fc-card .fc-cols { flex:1 1 auto; display:flex; flex-direction:column; min-block-size:180px; margin:var(--space-32) 0 0; }
.fc-cols ol { position:relative; flex:1 1 auto; display:grid; align-items:end; gap:var(--space-4); margin:0; padding:calc(var(--space-32) + var(--space-8)) 0 0; list-style:none;
  background:repeating-linear-gradient(to top, ${ON_INK(10)} 0 1px, transparent 1px 25%) content-box; border-block-end:1px solid ${ON_INK(22)}; }
.fc-cols li { position:relative; display:flex; justify-content:center; align-items:flex-end; block-size:100%; }
.fc-cols .fc-ghost, .fc-cols .fc-col { position:absolute; inset-block-end:0; inline-size:72%; max-inline-size:22px; border-start-start-radius:var(--radius-chip); border-start-end-radius:var(--radius-chip); }
.fc-cols .fc-ghost { background:${ON_INK(14)}; }
.fc-cols .fc-col { background:linear-gradient(to top, ${ON_INK(70)}, var(--color-surface)); }
.fc-cols li.is-now .fc-col { box-shadow:0 0 18px 2px ${ON_INK(45)}; }
.fc-cols li.is-later .fc-ghost { background:${ON_INK(8)}; }
.fc-cols .fc-peak { position:absolute; inset-block-end:calc(100% + var(--space-8)); white-space:nowrap; padding:var(--space-4) var(--space-8); border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-cue); font-size:var(--font-size-caption); font-weight:600; }
.fc-cols li.is-peak { z-index:1; }
.fc-cols li.is-peak .fc-peak { inset-block-end:auto; inset-block-start:calc(-1 * var(--space-32)); }
/* The busiest label sits in the room kept above the columns, and near either end it opens inward, never past the card. */
.fc-cols li.is-peak:nth-child(-n+3) .fc-peak { inset-inline-start:0; }
.fc-cols li.is-peak:nth-last-child(-n+3) .fc-peak { inset-inline-end:0; }
@media (max-width: 480px) {
  .fc-cols li.is-peak:nth-child(-n+10) .fc-peak { inset-inline-start:0; }
  .fc-cols li.is-peak:nth-last-child(-n+10) .fc-peak { inset-inline-end:0; }
  .fc-fig .fc-ft { max-inline-size:100%; overflow-wrap:anywhere; }
  .fc-fig.is-money .fc-n { font-size:var(--font-size-title); }
}
.fc-cticks { display:grid; margin-block-start:var(--space-8); font-size:var(--font-size-caption); color:${ON_INK(55)}; }
.fc-cticks span { display:flex; justify-content:center; white-space:nowrap; }
.fc-cticks span:first-child { justify-content:flex-start; }
.fc-cticks span:last-child { justify-content:flex-end; }
.fc-ckeys { display:flex; justify-content:flex-end; gap:var(--space-16); margin-block-start:var(--space-8); font-size:var(--font-size-caption); color:${ON_INK(60)}; }
.fc-ckey { display:inline-flex; align-items:center; gap:var(--space-8); }
.fc-ckey::before { content:""; inline-size:10px; block-size:10px; border-radius:var(--radius-chip); background:var(--color-surface); }
.fc-ckey.is-then::before { background:${ON_INK(22)}; }
.fc-bars { margin:var(--space-24) 0 0; block-size:88px; }
.fc-bars ol { display:flex; align-items:flex-end; gap:var(--space-4); block-size:100%; margin:0; padding:0; list-style:none; }
.fc-bars li { flex:1 1 0; display:flex; align-items:flex-end; justify-content:center; block-size:100%; }
.fc-bars li span { display:block; inline-size:100%; max-inline-size:16px; border-radius:var(--radius-chip); background:${ON_INK(16)}; }
.fc-bars li.is-on span { background:${LIGHT}; }
.fc-bars li.is-today span { background:var(--color-surface); box-shadow:0 0 0 3px ${ON_INK(22)}; }

.fc-gauge { position:relative; justify-self:center; margin:0; inline-size:100%; max-inline-size:260px; }
.fc-gauge-art { display:block; inline-size:100%; overflow:visible; }
.fc-gtrack { fill:none; stroke:${ON_INK(16)}; stroke-width:12; stroke-linecap:round; }
.fc-gval { fill:none; stroke:${LIGHT}; stroke-width:12; stroke-linecap:round; }
.fc-gauge figcaption { position:absolute; inset-inline:0; inset-block-end:0; display:flex; flex-direction:column; align-items:center; }
.fc-gn { font-family:var(--font-display); font-size:var(--font-size-face-figure); line-height:1; color:var(--color-surface); }
.fc-gl { margin-block-start:var(--space-4); font-size:var(--font-size-small); color:${ON_INK(65)}; }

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
  .fc-card { transition:transform var(--motion-max) var(--motion-ease), opacity var(--motion-fast) var(--motion-ease), visibility var(--motion-max) var(--motion-ease); }
  .fc-card[data-card="going"], .fc-card[data-card="back"] { transition:transform var(--motion-max) var(--motion-ease-in), opacity var(--motion-max) var(--motion-ease-in), visibility var(--motion-max) var(--motion-ease); }
  .fc-card .fc-big, .fc-card .fc-figs { animation:fc-rise var(--motion-normal) var(--motion-ease) both; }
  .fc-bars li span { transform-origin:50% 100%; animation:fc-grow var(--motion-max) var(--motion-ease) both; }
  .fc-cols .fc-col { transform-origin:50% 100%; animation:fc-grow var(--motion-max) var(--motion-ease) both; }
  .owner-shell .fc .sp-setup .today-next a.deeper { transition:box-shadow var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease); }
  .owner-shell .fc .sp-setup .today-next a.deeper:hover { transform:translateY(calc(-1 * var(--travel-nudge))); }
  .fc-note.is-waiting { transition:transform var(--motion-fast) var(--motion-ease), background-color var(--motion-fast) var(--motion-ease); }
  .fc-note.is-waiting:hover { transform:translateY(calc(-1 * var(--travel-nudge))); }
  .owner-shell .fc .fc-sw { transition:font-size var(--motion-normal) var(--motion-ease), color var(--motion-normal) var(--motion-ease); }
  @keyframes fc-grow { from { transform:scaleY(0); } to { transform:none; } }
  @keyframes fc-rise { from { opacity:0; transform:translateY(var(--travel-fold)); } to { opacity:1; transform:none; } }
  @keyframes fc-fill { from { opacity:0; } to { opacity:1; } }
}
@media (max-width:900px) {
  .owner-shell .content:has(.fc > .fc-head) > .area-nav .ac-page { display:none; }
  .owner-shell .content:has(.fc > .fc-head) > .area-nav .ac-area { display:inline; }
  .owner-shell .fc .sp-head.fc-head { display:flex; flex-direction:column; align-items:stretch; gap:var(--space-16); }
  .owner-shell .fc .sp-setup .today-next a.deeper { white-space:nowrap; }
  .fc .fc-headend, .fc .sp-setup .today-next { justify-content:flex-start; }
  .fc-card { padding:var(--space-20) var(--space-20) var(--space-8); }
  .fc-big { font-size:var(--font-size-face-figure); }
  .fc-mini { padding-inline:var(--space-12); }
  .fc-mn { font-size:var(--font-size-title); }
  .fc-figs { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-24) 0; }
  .fc-fig { flex-direction:column; align-items:flex-start; gap:var(--space-12); padding-inline:var(--space-16); }
  .fc-fig:nth-child(odd) { padding-inline-start:0; border-inline-start:0; }
  .fc-mark { inline-size:40px; block-size:40px; }
  .fc-n { font-size:var(--font-size-face-figure); }
  .fc .fc-head h1.page { font-size:var(--font-size-face-figure); }
  .fc .dy-grid { grid-template-columns:minmax(0, 1fr); padding-block-start:var(--space-32); }
  .fc-bmain, .fc-split { grid-template-columns:minmax(0, 1fr); gap:var(--space-16); }
  .fc-bfig { padding-inline:var(--space-12); }
  .fc-bn { font-size:var(--font-size-title); }
}
@media (max-width:480px) {
  .fc-cticks:has(> :nth-child(24):last-child) > :nth-child(6n+4) { visibility:hidden; }
  .fc .fc-notes { flex-wrap:nowrap; inline-size:100%; overflow-x:auto; scrollbar-width:none; }
  .fc-note { flex:none; }
  .fc-minis:has(> :nth-child(4)) { grid-auto-flow:row; grid-template-columns:repeat(2, minmax(0, 1fr)); row-gap:var(--space-16); }
  .fc-minis:has(> :nth-child(4)) > .fc-mini:nth-child(odd) { padding-inline-start:0; border-inline-start:0; }
  .fc-bfigs { grid-template-columns:minmax(0, 1fr); }
  .fc .fc-band .fc-bfig { display:flex; align-items:baseline; justify-content:space-between; padding:var(--space-8) 0; border-inline-start:0; border-block-start:1px solid ${ON_INK(14)}; }
  .fc .fc-band .fc-bfig:first-child { border-block-start:0; }
  .fc .fc-band .fc-bfig .fc-bn { margin:0; }
  .fc-ring { grid-template-columns:96px minmax(0, 1fr); gap:var(--space-16); }
  .fc-donut { inline-size:96px; block-size:96px; }
  .fc-donut-c { font-size:var(--font-size-base); }
  .fc-srcs .fc-ml { display:none; }
  .fc-srcp { display:none; }
  .fc-src { gap:var(--space-8); }
  .fc .fc-row { grid-template-columns:44px minmax(0, 1fr) auto; }
  .fc .fc-row .dy-age { display:none; }
  .fc-ev a { grid-template-columns:12px 28px minmax(0, 1fr) auto; gap:var(--space-8); }
  .fc-ev .fc-at { display:none; }
}
`;
