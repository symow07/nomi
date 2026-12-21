/**
 * Rule 172 (2026-12-12) — Team and each person's seat, in the look the owner approved ("make it look different, but
 * interactive and beneficial"; then "use better colours … I like the multiple colour things"): a Right-now band in the
 * product's own magenta, deep to light (the owner, 2026-12-14: "stick to our original pattern … the magenta, the light
 * magenta stuff with grading"; the same field as Today's cards),
 * three things worth acting on, who carries what, and people as cards in their own colour, ranked by the figure picked.
 * Each person's colour is one team hue (`--team-N`, class `tcN`), mixed with white for its lighter shades (`tone`).
 */
/** The magenta field, as Today's cards draw it (todayFaceStyle.ts): deep at one corner, light at the other. */
const CUE_MID = 'color-mix(in srgb, var(--color-cue) 88%, var(--color-ink))';
const CUE_LIFT = 'color-mix(in srgb, var(--color-cue) 80%, var(--color-surface))';
const CUE_GLOW = 'color-mix(in srgb, var(--color-cue) 58%, var(--color-surface))';
const mix = (c: string, pct: number): string => `color-mix(in srgb, ${c} ${pct}%, var(--color-surface))`;
/** One person's colour on everything of theirs: face, bars, card, figures, line, chart, the reply they sent. */
const tone = (sel: string, D: string): string => {
  const M = mix(D, 50), S = mix(D, 12), S2 = mix(D, 8);
  return `
  ${sel} .face.ts-face, .owner-shell ${sel} .face.ts-face.ts-face, .owner-shell .face.ts-face.ts-face${sel} { background:linear-gradient(145deg, ${M} -30%, ${D} 70%); color:var(--color-surface); }
  .ts-in${sel}::before, ${sel} .ts-bw, ${sel} .ts-st, ${sel} .ts-key-t { background:${D}; }
  ${sel} .ts-bo, ${sel} .ts-sd, ${sel} .ts-key-d { background:${M}; }
  ${sel} .ts-card-a { background:linear-gradient(180deg, var(--color-surface) 55%, ${S2}); }
  ${sel} .ts-card-a:hover { border-color:${D}; }
  ${sel} .ts-cover { background:radial-gradient(120% 140% at 0% 0%, ${D} 0%, transparent 60%), radial-gradient(90% 120% at 100% 0%, ${M} 0%, transparent 65%), linear-gradient(120deg, ${D}, ${M} 70%, ${S}); }
  ${sel} .ts-fig b, ${sel} .ts-kp-v { color:${D}; }
  ${sel} .ts-count { color:${D}; background:${S}; }
  ${sel} .ts-spark-a { fill:${S}; }
  ${sel} .ts-spark-l { stroke:${D}; }
  ${sel} .ts-kp { background:linear-gradient(180deg, var(--color-surface) 40%, ${S} 240%); }
  ${sel} .ts-diff .ts-now { box-shadow:0 0 0 1px ${D}; background:${S}; }`;
};
const TONES = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => tone(`.tc${i}`, `var(--team-${i})`)).join('') + tone('.tcn', 'var(--team-assistant)');
const RANK_BY = ['replies', 'customers', 'first', 'closed', 'changed'].map((k) => `
  .ts-cards.ranked:has(#ts-by-${k}:checked) .ts-by-${k} { display:grid; }`).join('');

export const TEAM_SEATS_CSS = `${TONES}${RANK_BY}
  .team-page { display:flex; flex-direction:column; gap:var(--space-24); }
  .ts-header { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-16); flex-wrap:wrap; margin:0; }
  .ts-header .ts-title > p { margin:var(--space-4) 0 0; }
  .ts-head-acts { display:flex; align-items:center; gap:var(--space-16); flex-wrap:wrap; }
  .ts-tabs { flex-wrap:nowrap; margin:0; }
  .ts-tabs .tab { min-block-size:44px; align-content:center; white-space:nowrap; }
  .ts-nowband .ts-kicker { margin:0 0 var(--space-12); font-size:var(--font-size-caption); font-weight:600; letter-spacing:.04em; color:var(--color-surface); opacity:.7; }
  .ts-sh { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; margin-block-end:var(--space-12); }
  .ts-sh h2 { margin:0; font-size:var(--font-size-title); }
  .ts-sh p { margin:0; }
  .ts-panel { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel); padding:var(--space-20); }

  /* Right now */
  .ts-nowband { position:relative; overflow:hidden; display:grid; grid-template-columns:minmax(0, 1fr) auto; gap:var(--space-24); align-items:center;
    padding:var(--space-24); border-radius:var(--radius-panel); color:var(--color-surface); isolation:isolate;
    background:radial-gradient(60% 110% at 100% 0%, ${CUE_GLOW} 0%, transparent 62%), radial-gradient(70% 120% at 0% 100%, ${CUE_MID} 0%, transparent 70%),
      linear-gradient(125deg, ${CUE_MID} 0%, var(--color-cue) 46%, ${CUE_LIFT} 100%);
    box-shadow:0 24px 48px -28px ${CUE_MID}; }
  .ts-nowband::before, .ts-nowband::after { content:""; position:absolute; z-index:-1; border-radius:var(--radius-chip); pointer-events:none; }
  .ts-nowband::before { inset-inline-end:-6rem; inset-block-start:-8rem; inline-size:24rem; block-size:24rem;
    background:radial-gradient(circle, color-mix(in srgb, var(--color-surface) 22%, transparent), transparent 70%); }
  .ts-nowband::after { inset-inline-end:14rem; inset-block-end:-10rem; inline-size:20rem; block-size:20rem;
    background:radial-gradient(circle, color-mix(in srgb, ${CUE_LIFT} 55%, transparent), transparent 70%); }
  .ts-faces { list-style:none; margin:0; padding:0; display:flex; gap:var(--space-20); flex-wrap:wrap; }
  .ts-pf { display:flex; flex-direction:column; align-items:center; gap:var(--space-4); inline-size:5rem; color:var(--color-surface); text-decoration:none; }
  .ts-ring { position:relative; display:grid; place-items:center; border-radius:var(--radius-chip); padding:3px; }
  .ts-pf.here .ts-ring { box-shadow:0 0 0 2px var(--color-surface); }
  .ts-pf.away .face { filter:saturate(.55); opacity:.6; }
  .ts-badge { position:absolute; inset-block-start:-4px; inset-inline-end:-6px; min-inline-size:22px; block-size:22px; padding:0 6px; border-radius:var(--radius-chip);
    background:var(--color-surface); color:${CUE_MID}; font-size:var(--font-size-caption); font-weight:700; display:grid; place-items:center; box-shadow:0 0 0 2px ${CUE_MID}; }
  .ts-pf-n { font-size:var(--font-size-small); font-weight:600; }
  .ts-pf-s { font-size:var(--font-size-caption); opacity:.65; line-height:1.3; }
  .ts-nomi-face { display:grid; place-items:center; inline-size:56px; block-size:56px; border-radius:var(--radius-chip); background:var(--color-surface); box-shadow:inset 0 0 0 3px var(--team-assistant); }
  .ts-nomi-face.sm { inline-size:32px; block-size:32px; box-shadow:inset 0 0 0 2px var(--team-assistant); }
  .ts-nomi-face.lg { inline-size:56px; block-size:56px; box-shadow:0 0 0 3px var(--color-surface), inset 0 0 0 3px var(--team-assistant); }
  .ts-queue { text-align:end; }
  .ts-big { margin:0; font-size:3rem; line-height:1; font-weight:800; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
  .ts-queue-l { margin:var(--space-8) 0 var(--space-12); opacity:.8; font-size:var(--font-size-small); }
  .ts-queue form { margin:0; }
  .ts-take { background:var(--color-surface); color:${CUE_MID}; border-color:var(--color-surface); font-weight:600; }

  /* At a glance */
  .ts-glance { display:grid; grid-template-columns:repeat(auto-fit, minmax(16rem, 1fr)); gap:var(--space-12); }
  .ts-alone { display:flex; align-items:center; justify-content:space-between; gap:var(--space-16); flex-wrap:wrap; padding:var(--space-20); border:1px dashed var(--color-border); border-radius:var(--radius-panel); background:var(--color-surface); }
  .ts-alone h2 { margin:0 0 var(--space-4); }
  .ts-alone p { margin:0; }
  .ts-in { position:relative; overflow:hidden; background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel); padding:var(--space-20); }
  .ts-in::before { content:""; position:absolute; inset:0 0 auto; block-size:4px; background:var(--color-border); }
  .ts-in-learn { background:linear-gradient(180deg, var(--color-surface), var(--color-voice-assistant) 260%); }
  .ts-in-learn::before { background:var(--team-assistant); }
  .ts-in-nomi::before { background:linear-gradient(90deg, var(--team-1), var(--team-5), var(--team-assistant)); }
  .ts-in-k { margin:0; font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
  .ts-in-v { display:flex; align-items:center; gap:var(--space-8); margin:var(--space-12) 0 var(--space-8); font-size:var(--font-size-title); font-weight:700; }
  .ts-in-p { margin:0; color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .ts-in-go { display:inline-block; margin-block-start:var(--space-12); color:var(--color-ink); font-weight:600; text-decoration:none; box-shadow:inset 0 -2px 0 var(--team-assistant); }

  /* Who is carrying what */
  .ts-lrows { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-12); }
  .ts-lrow { display:grid; grid-template-columns:10rem minmax(0, 1fr) 10rem; align-items:center; gap:var(--space-16); }
  .ts-lwho { display:flex; align-items:center; gap:var(--space-8); font-weight:600; color:var(--color-ink); text-decoration:none; min-block-size:32px; }
  .ts-bar { display:flex; gap:var(--space-4); block-size:20px; border-radius:var(--radius-chip); background:var(--color-sand); overflow:hidden; }
  .ts-bw, .ts-bo { display:block; block-size:100%; border-radius:var(--radius-chip); }
  .ts-nobody .ts-bw, .ts-key-n, .ts-dot-nobody { background:repeating-linear-gradient(135deg, var(--team-assistant) 0 6px, color-mix(in srgb, var(--team-assistant) 70%, var(--color-surface)) 6px 12px); }
  .ts-dot-nobody { inline-size:24px; block-size:24px; border-radius:var(--radius-chip); flex:none; }
  .ts-lnum { text-align:end; font-size:var(--font-size-small); color:var(--color-ink-secondary); font-variant-numeric:tabular-nums; white-space:nowrap; }
  .ts-legend { display:flex; flex-wrap:wrap; gap:var(--space-16); margin:var(--space-16) 0 0; }
  .ts-legend i { display:inline-block; inline-size:10px; block-size:10px; border-radius:var(--radius-chip); margin-inline-end:var(--space-8); vertical-align:-1px; }
  .ts-key-w { background:var(--color-ink); }
  .ts-key-o { background:var(--color-border); }
  .ts-suggest { display:flex; align-items:center; justify-content:space-between; gap:var(--space-16); flex-wrap:wrap; margin-block-start:var(--space-16);
    padding:var(--space-12) var(--space-16); border-radius:var(--radius-card); background:var(--color-voice-assistant); }
  .ts-suggest p { margin:0; font-weight:600; }
  .ts-suggest form { margin:0; }

  /* The team as cards */
  .ts-chips { display:flex; flex-wrap:wrap; gap:var(--space-8); margin:0; padding:0; border:0; }
  .ts-chip { display:inline-flex; align-items:center; min-block-size:36px; padding:0 var(--space-12); border:1px solid var(--color-border); border-radius:var(--radius-chip);
    background:var(--color-surface); color:var(--color-ink-secondary); font-size:var(--font-size-small); cursor:pointer; }
  .ts-chips input:checked + .ts-chip { border-color:var(--color-ink); color:var(--color-ink); font-weight:600; }
  .ts-chips input:focus-visible + .ts-chip { box-shadow:0 0 0 3px var(--color-focus-edge); }
  .ts-cards.ranked .ts-grid { display:none; }
  .ts-grid { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(auto-fill, minmax(13rem, 1fr)); gap:var(--space-12); }
  .ts-card-a { display:flex; flex-direction:column; block-size:100%; overflow:hidden; border:1px solid var(--color-border); border-radius:var(--radius-panel);
    background:var(--color-surface); color:var(--color-ink); text-decoration:none; }

  .ts-cover { position:relative; display:block; block-size:72px; flex:none; }
  .ts-card.tcn .ts-cover { background:repeating-linear-gradient(135deg, var(--color-voice-assistant) 0 12px, color-mix(in srgb, var(--team-assistant) 14%, var(--color-surface)) 12px 24px); }
  .ts-rank { position:absolute; inset-block-start:var(--space-8); inset-inline-start:var(--space-12); padding:2px var(--space-8); border-radius:var(--radius-chip);
    background:color-mix(in srgb, var(--color-ink) 25%, transparent); color:var(--color-surface); font-size:var(--font-size-caption); font-weight:700; }
  .ts-card-b { display:flex; flex-direction:column; flex:1; padding:0 var(--space-16) var(--space-16); margin-block-start:calc(-1 * var(--space-24)); position:relative; }
  .ts-card-b > .face, .ts-card-b > .ts-nomi-face { box-shadow:0 0 0 3px var(--color-surface); }
  .ts-card-n { margin-block-start:var(--space-8); font-weight:700; }
  .ts-card-r { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .ts-fig { display:flex; align-items:baseline; gap:var(--space-8); margin-block-start:var(--space-12); }
  .ts-fig b { font-size:2rem; line-height:1.1; letter-spacing:-.03em; font-variant-numeric:tabular-nums; }
  .ts-fig span { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .ts-delta { display:inline-block; margin-block-start:var(--space-4); padding:var(--space-4) var(--space-8); border-radius:var(--radius-card); font-size:var(--font-size-caption); font-weight:600; background:var(--color-sand); color:var(--color-ink-secondary); }
  .ts-spark { display:block; inline-size:100%; block-size:40px; margin-block-start:var(--space-8); }
  .ts-spark-l { fill:none; stroke-width:2; vector-effect:non-scaling-stroke; stroke-linejoin:round; }
  .ts-lock { margin-block-start:var(--space-12); }
  .ts-tags { display:flex; flex-wrap:wrap; gap:var(--space-4); margin-block-start:auto; padding-block-start:var(--space-12); }
  .ts-tag { display:inline-flex; align-items:center; gap:var(--space-4); padding:2px var(--space-8); border-radius:var(--radius-chip); background:var(--color-sand);
    color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
  .ts-tag.here::before { content:""; inline-size:6px; block-size:6px; border-radius:var(--radius-chip); background:var(--color-ok); }
  .ts-tag-ic { inline-size:14px; block-size:14px; }
  .ts-you { font-weight:400; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  /* One figure at a time: the chip picked shows its figure and orders the cards by it. */
  .ts-also h2 { margin:0 0 var(--space-8); font-size:var(--font-size-title); }
  .ts-also-list, .ts-holds-list { list-style:none; margin:0; padding:0; }
  .ts-also-list li { display:flex; align-items:center; gap:var(--space-12); padding-block:var(--space-8); border-block-start:1px solid var(--color-border); }
  .ts-id { display:flex; flex-direction:column; min-inline-size:0; }
  .ts-name { font-weight:600; overflow-wrap:anywhere; }
  .ts-private { margin:0; }

  /* A seat */
  .ts-seat { display:flex; flex-direction:column; gap:var(--space-24); }
  .ts-seat .dhead { margin:0; }
  .ts-hero { position:relative; }
  .ts-hero .ts-cover { block-size:150px; border-radius:var(--radius-panel); }
  .ts-hero-id { display:flex; align-items:flex-start; gap:var(--space-20); padding-inline:var(--space-24); margin-block-start:calc(-1 * var(--space-48)); position:relative; }
  .ts-hero-id > .face { box-shadow:0 0 0 5px var(--color-paper); flex:none; }
  .ts-hero-t { flex:1; min-inline-size:0; padding-block-start:56px; }
  .ts-hero-t h1 { margin:0; }
  .ts-hero .ts-tags { margin:var(--space-8) 0 0; padding:0; }
  .ts-hero-acts { margin:0; padding-block-start:60px; flex:none; }
  .ts-kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(9rem, 1fr)); gap:var(--space-12); }
  .ts-kp { padding:var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); }
  .ts-kp-l { margin:0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .ts-kp-v { margin:var(--space-4) 0; font-size:1.75rem; font-weight:800; letter-spacing:-.02em; font-variant-numeric:tabular-nums; }
  .ts-week { margin-block-start:var(--space-16); padding:var(--space-16) var(--space-20) var(--space-8); border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); }
  .ts-bars { list-style:none; margin:0; padding:0; display:flex; align-items:stretch; gap:var(--space-8); block-size:9rem; }
  .ts-bars li { flex:1; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:var(--space-4); min-inline-size:0; }
  .ts-stk { display:flex; flex-direction:column; gap:var(--space-4); inline-size:100%; max-inline-size:34px; border-radius:var(--radius-control); overflow:hidden; }
  .ts-bl { font-size:var(--font-size-caption); color:var(--color-ink-secondary); white-space:nowrap; min-block-size:1.2em; }
  .ts-cols { display:grid; grid-template-columns:minmax(0, 1.6fr) minmax(16rem, 1fr); gap:var(--space-32); align-items:start; }
  .ts-acts .ts-show { margin-block-end:var(--space-16); }
  .ts-acts .ts-none { display:none; }
  .ts-acts:has(#ts-show-replies:checked) .rc-ev:not([data-k="replies"]), .ts-acts:has(#ts-show-replies:checked) .rc-day:not(.has-replies) { display:none; }
  .ts-acts:has(#ts-show-replies:checked):not(:has(.rc-day.has-replies)) .ts-none { display:block; }
  .ts-acts:has(#ts-show-drafts:checked) .rc-ev:not([data-k="drafts"]), .ts-acts:has(#ts-show-drafts:checked) .rc-day:not(.has-drafts) { display:none; }
  .ts-acts:has(#ts-show-drafts:checked):not(:has(.rc-day.has-drafts)) .ts-none { display:block; }
  .ts-acts:has(#ts-show-done:checked) .rc-ev:not([data-k="done"]), .ts-acts:has(#ts-show-done:checked) .rc-day:not(.has-done) { display:none; }
  .ts-acts:has(#ts-show-done:checked):not(:has(.rc-day.has-done)) .ts-none { display:block; }
  .ts-acts:has(#ts-show-notes:checked) .rc-ev:not([data-k="notes"]), .ts-acts:has(#ts-show-notes:checked) .rc-day:not(.has-notes) { display:none; }
  .ts-acts:has(#ts-show-notes:checked):not(:has(.rc-day.has-notes)) .ts-none { display:block; }
  .ts-count { margin-inline-start:var(--space-4); padding:0 var(--space-8); border-radius:var(--radius-chip); font-size:var(--font-size-small); }
  .ts-private-note { margin:0; }
  .ts-hold { display:flex; align-items:center; gap:var(--space-12); min-block-size:44px; padding-block:var(--space-8);
    border-block-start:1px solid var(--color-border); color:var(--color-ink); text-decoration:none; }
  .ts-hold-n { display:flex; flex-direction:column; flex:1 1 auto; min-inline-size:0; font-weight:600; }
  .ts-hold-n .caption { font-weight:400; }
  .ts-wait { flex:none; padding:0 var(--space-8); border-radius:var(--radius-chip); background:var(--color-voice-assistant); color:var(--team-assistant); font-weight:600; font-size:var(--font-size-caption); line-height:24px; }
  .ts-diff { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:var(--space-12); margin-block-start:var(--space-8); }
  .ts-diff > div { min-inline-size:0; padding:var(--space-8) var(--space-12); border-radius:var(--radius-control); background:var(--color-surface);
    box-shadow:0 0 0 1px var(--color-border); }
  .ts-diff .rc-said { margin:0; padding:0; background:none; font-size:var(--font-size-small); }
  .ts-diff-h { margin:0 0 var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .ts-was .rc-said { color:var(--color-ink-secondary); }
  .ts-facts { display:flex; flex-direction:column; align-items:center; gap:var(--space-4); }
  .ts-facts > span { display:inline-flex; align-items:center; gap:var(--space-4); }
  .ts-edit { margin:var(--space-8) 0 0; }
  .ts-more > summary { display:flex; align-items:center; min-block-size:44px; cursor:pointer; font-size:var(--font-size-small); font-weight:600; }
  .seat-page .rc-ev-h a { color:var(--color-ink); }
  .ts-photo { display:flex; align-items:flex-start; gap:var(--space-16); flex-wrap:wrap; padding-block:var(--space-12); }
  .ts-photo-acts { display:flex; flex-direction:column; gap:var(--space-8); }
  .ts-upload { display:flex; flex-direction:column; align-items:flex-start; gap:var(--space-8); }

  /* Rules 177 and 178: Team, My desk and Messages */
  .tm-tabs { margin:0; flex-wrap:nowrap; overflow-x:auto; }
  .tm-tabs .tab { min-block-size:44px; align-content:center; white-space:nowrap; display:inline-flex; align-items:center; gap:var(--space-8); }
  .tm-n { display:inline-flex; align-items:center; justify-content:center; min-inline-size:1.5rem; padding:0 var(--space-4); border-radius:var(--radius-chip);
    background:var(--color-cue); color:var(--color-surface); font-size:var(--font-size-caption); font-weight:600; line-height:1.5rem; }
  .tm-at { background:${mix('var(--color-cue)', 14)}; color:${CUE_MID}; font-weight:600; border-radius:var(--radius-control); padding:0 var(--space-4); }
  .tm-cols { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:var(--space-20); align-items:start; }
  .tm-col { display:flex; flex-direction:column; gap:var(--space-20); min-inline-size:0; }
  .tm-sec .rc-h2 { margin:0 0 var(--space-8); }
  .tm-row { display:flex; align-items:center; gap:var(--space-12); border-block-start:1px solid var(--color-border); }
  .tm-row .ts-hold { flex:1 1 auto; min-inline-size:0; border-block-start:0; }
  .tm-take { flex:none; margin:0; }
  .tm-week { padding:var(--space-20); border-radius:var(--radius-panel);
    background:radial-gradient(70% 140% at 100% 0%, ${mix('var(--color-cue)', 16)} 0%, transparent 70%), var(--color-surface); border:1px solid var(--color-border); }
  .tm-mentions { list-style:none; margin:0; padding:0; }
  .tm-men > a { display:flex; flex-direction:column; gap:var(--space-4); padding:var(--space-12); margin-inline:calc(-1 * var(--space-12));
    border-radius:var(--radius-card); color:var(--color-ink); text-decoration:none; }
  .tm-men + .tm-men { border-block-start:1px solid var(--color-border); }
  .tm-men.new > a { background:${mix('var(--color-cue)', 7)}; }
  .tm-men-h { display:flex; align-items:center; gap:var(--space-8); font-weight:600; }
  .tm-men-h .rc-time { margin-inline-start:auto; }
  .tm-new { padding:0 var(--space-8); border-radius:var(--radius-chip); background:var(--color-cue); color:var(--color-surface); font-size:var(--font-size-caption); line-height:1.5rem; }
  .tm-men-x { color:var(--color-ink-secondary); }
  .tm-here { list-style:none; margin:0; padding:0; }
  .tm-here li { display:flex; align-items:center; gap:var(--space-12); min-block-size:52px; border-block-start:1px solid var(--color-border); }
  .tm-say, .tm-who { color:var(--color-ink); text-decoration:none; font-weight:600; }
  .tm-say { flex:none; min-block-size:44px; display:inline-flex; align-items:center; box-shadow:inset 0 -2px 0 var(--color-cue); }
  .tm-split { display:grid; grid-template-columns:18rem minmax(0, 1fr); gap:var(--space-20); align-items:start; }
  .tm-rooms ul { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-4); }
  .tm-room { display:flex; align-items:center; gap:var(--space-12); min-block-size:56px; padding:var(--space-8) var(--space-12); border-radius:var(--radius-card);
    color:var(--color-ink); text-decoration:none; }
  .tm-room .caption { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .tm-room.on { background:${mix('var(--color-cue)', 12)}; box-shadow:inset 0 0 0 1px ${mix('var(--color-cue)', 40)}; }
  .tm-all { display:inline-flex; align-items:center; justify-content:center; flex:none; inline-size:36px; block-size:36px; border-radius:var(--radius-chip);
    background:linear-gradient(125deg, ${CUE_MID}, var(--color-cue) 50%, ${CUE_LIFT}); color:var(--color-surface); }
  .tm-room-p { display:flex; flex-direction:column; gap:var(--space-16); min-block-size:28rem; }
  .tm-room-h { padding-block-end:var(--space-12); border-block-end:1px solid var(--color-border); }
  .tm-who { display:inline-flex; align-items:center; gap:var(--space-12); }
  .tm-thread { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; gap:var(--space-16); flex:1 1 auto; }
  .tm-msg { display:flex; align-items:flex-start; gap:var(--space-12); }
  .tm-msg.mine { flex-direction:row-reverse; }
  .tm-b { max-inline-size:min(36rem, 80%); padding:var(--space-12) var(--space-16); border-radius:var(--radius-card); background:var(--color-paper); }
  .tm-msg.mine .tm-b { background:${mix('var(--color-cue)', 10)}; }
  .tm-h { display:flex; align-items:baseline; gap:var(--space-8); margin:0 0 var(--space-4); font-weight:600; font-size:var(--font-size-small); }
  .tm-text { margin:0; white-space:pre-wrap; overflow-wrap:anywhere; }
  .tm-card { display:flex; align-items:center; gap:var(--space-12); margin-block-start:var(--space-8); padding:var(--space-8) var(--space-12); min-block-size:44px;
    border-radius:var(--radius-control); background:var(--color-surface); border:1px solid var(--color-border); color:var(--color-ink); text-decoration:none; }
  .tm-card-off { border-style:dashed; }
  .tm-empty { flex:1 1 auto; }
  .tm-write { display:flex; flex-direction:column; gap:var(--space-8); padding-block-start:var(--space-12); border-block-start:1px solid var(--color-border); }
  .tm-write textarea { inline-size:100%; min-block-size:5rem; }
  .tm-write-row { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  .tm-pick { display:flex; flex-direction:column; gap:var(--space-4); min-inline-size:0; flex:1 1 14rem; }
  .conv-toteam { display:flex; align-items:center; min-block-size:44px; padding-inline:var(--space-12); color:var(--color-ink); font-weight:600; text-decoration:none; }
  @media (max-width:900px) {
    .ts-cols, .tm-cols, .tm-split { grid-template-columns:minmax(0, 1fr); }
    .tm-rooms ul { flex-direction:row; overflow-x:auto; }
    .tm-room { flex:none; max-inline-size:13rem; }
  }
  @media (max-width:360px) {
    .owner-shell main .team-page .ts-head-acts .ts-tabs { padding-inline-end:0; mask-image:none; scrollbar-width:thin; }
    .owner-shell main .team-page .ts-head-acts .ts-tabs .tab { padding-inline:var(--space-4); font-size:var(--font-size-caption); }
  }
  @media (max-width:600px) {
    .ts-nowband { grid-template-columns:minmax(0, 1fr); padding:var(--space-16); }
    .ts-queue { text-align:start; }
    .ts-big { font-size:2.25rem; }
    .ts-faces { gap:var(--space-8); padding-block:var(--space-4); }
    .ts-faces > li { min-inline-size:0; inline-size:calc((100% - 2 * var(--space-8)) / 3); }
    .ts-faces .ts-pf { inline-size:100%; overflow-wrap:anywhere; }
    .owner-shell main .team-page :is(.tm-tabs, .ts-tabs) { gap:var(--space-4); }
    .owner-shell main .team-page :is(.tm-tabs, .ts-tabs) .tab { padding-inline:var(--space-8); }
    .ts-lrow { grid-template-columns:6.5rem minmax(0, 1fr); }
    .ts-lnum { grid-column:2; text-align:start; margin-block-start:calc(-1 * var(--space-8)); }
    .ts-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); gap:var(--space-8); }
    .ts-fig b { font-size:1.5rem; }
    .ts-card-b { padding:0 var(--space-12) var(--space-12); }
    .ts-head-acts { min-inline-size:0; max-inline-size:100%; }
    .ts-head-acts .ts-tabs { max-inline-size:100%; flex-wrap:wrap; gap:var(--space-4); }
    .ts-tabs .tab { padding-inline:var(--space-12); }
    .ts-hero-id { flex-wrap:wrap; padding-inline:var(--space-12); }
    .ts-hero-t, .ts-hero-acts { padding-block-start:0; flex-basis:100%; }
    .ts-diff { grid-template-columns:minmax(0, 1fr); }
  }
`;
