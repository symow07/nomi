/**
 * Rule 168 (2026-12-11) — THE CUSTOMER RECORD, FOLLOW-UPS AND ALERTS, redrawn. Alerts are cards (the owner allowed
 * cards there); the record is a timeline beside one profile column; Follow-ups is one flat table that answers one
 * question per person. Hairlines and type elsewhere: no card per block.
 */
export const ALERTS_CSS = `
  .al-page { display:flex; flex-direction:column; gap:var(--space-24); }
  .al-head { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-16); flex-wrap:wrap; }
  .al-head .page { margin:0; }
  .al-head .lede { margin:var(--space-4) 0 0; }
  .al-where { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:40px; padding:0 var(--space-16);
    border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink);
    font-size:var(--font-size-small); font-weight:600; text-decoration:none; white-space:nowrap; }
  .al-where:hover { border-color:var(--color-control-line); }
  .al-ic { inline-size:18px; block-size:18px; flex:none; }
  .al-counts { display:flex; flex-wrap:wrap; gap:var(--space-8); margin:0; padding:0; list-style:none; }
  .al-count { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:36px; padding:0 var(--space-12) 0 var(--space-16);
    border-radius:var(--radius-chip); background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border);
    color:var(--color-ink); font-size:var(--font-size-small); font-weight:600; text-decoration:none; }
  .al-count:hover { box-shadow:0 0 0 1px var(--color-control-line); }
  .al-count .go { color:var(--color-ink-secondary); }
  .al-cards { display:grid; grid-template-columns:repeat(auto-fill, minmax(min(100%, 21rem), 1fr)); gap:var(--space-16);
    margin:0; padding:0; list-style:none; }
  .al-card { position:relative; display:flex; flex-direction:column; gap:var(--space-12); padding:var(--space-16) var(--space-16) var(--space-16) var(--space-24);
    background:var(--color-surface); border-radius:var(--radius-card); box-shadow:0 0 0 1px var(--color-border), var(--shadow-lift1); overflow:hidden; }
  .al-top { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); }
  .al-why { display:inline-flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-caption); font-weight:650; color:var(--color-ink); }
  .al-age { font-size:var(--font-size-caption); color:var(--color-ink-secondary); white-space:nowrap; font-variant-numeric:tabular-nums; }
  .al-who { display:flex; align-items:center; gap:var(--space-12); min-inline-size:0; }
  .al-who > div { display:flex; flex-direction:column; min-inline-size:0; flex:1 1 9rem; }
  .al-name { font-size:var(--font-size-base); font-weight:650; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .al-ch { display:inline-flex; align-items:center; gap:var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .al-chm { inline-size:14px; block-size:14px; flex:none; }
  .al-said { margin:0; padding:var(--space-12); border-radius:var(--radius-control); background:var(--color-sand); font-size:var(--font-size-small); overflow-wrap:anywhere; }
  .al-said > bdi { display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; }
  .al-said.is-draft { background:var(--color-voice-assistant); }
  .al-by { display:block; margin-block-end:var(--space-4); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
  .al-none { color:var(--color-ink-secondary); }
  .al-soon { display:inline-flex; align-items:center; gap:var(--space-4); font-size:var(--font-size-caption); font-weight:600; color:var(--color-quiet); }
  .al-soon .al-ic { inline-size:16px; block-size:16px; }
  .al-go { display:inline-flex; align-items:center; gap:var(--space-4); flex:none; min-block-size:36px; padding:0 var(--space-8) 0 var(--space-16);
    border-radius:var(--radius-chip); background:var(--color-ink); color:var(--color-surface); font-size:var(--font-size-small); font-weight:600;
    text-decoration:none; white-space:nowrap; }
  .al-go .go { color:var(--color-surface); }
  @media (max-width:720px) {
    .al-head > div { padding-inline-end:var(--space-48); }
    .al-who { flex-wrap:wrap; }
    .al-go { margin-inline-start:auto; }
  }
  .al-clear p { margin:0; }
  .al-clear .ok-line { font-size:var(--font-size-title); font-weight:650; }
`;

export const RECORD_CSS = `
  .rc-page .dhead { margin-block-end:var(--space-16); }
  .rc-grid { display:grid; grid-template-columns:minmax(0, 1fr) minmax(18rem, 22rem); gap:var(--space-32); align-items:start; }
  .rc-main { display:flex; flex-direction:column; gap:var(--space-24); min-inline-size:0; }
  .rc-head { display:flex; align-items:center; justify-content:space-between; gap:var(--space-16); flex-wrap:wrap;
    padding-block-end:var(--space-16); border-block-end:1px solid var(--color-border); }
  .rc-head-t { display:flex; align-items:center; gap:var(--space-12); flex-wrap:wrap; min-inline-size:0; }
  .rc-h1 { margin:0; font-size:var(--font-size-display); font-weight:700; letter-spacing:var(--tracking-tight); line-height:var(--line-height-tight); }
  .rc-open { display:inline-flex; align-items:center; gap:var(--space-4); min-block-size:40px; padding:0 var(--space-12) 0 var(--space-16);
    border-radius:var(--radius-chip); background:var(--color-ink); color:var(--color-surface); font-size:var(--font-size-small); font-weight:600; text-decoration:none; white-space:nowrap; }
  .rc-open .go { color:var(--color-surface); }
  .rc-status { display:inline-flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); white-space:nowrap; }
  .rc-head .rc-status { min-block-size:28px; padding:0 var(--space-12); border-radius:var(--radius-chip); background:var(--color-sand); font-size:var(--font-size-caption); }
  .rc-h2 { margin:0 0 var(--space-8); font-size:var(--font-size-title); font-weight:650; }
  .rc-days, .rc-evs { margin:0; padding:0; list-style:none; }
  .rc-day + .rc-day { margin-block-start:var(--space-16); }
  .rc-day-h { position:sticky; inset-block-start:0; z-index:1; margin:0; padding-block:var(--space-8); background:var(--color-paper);
    font-size:var(--font-size-caption); font-weight:650; color:var(--color-ink-secondary); }
  .rc-ev { position:relative; display:grid; grid-template-columns:24px minmax(0, 1fr); gap:var(--space-12); padding-block:var(--space-8); }
  .rc-ev::before { content:""; position:absolute; inset-block:calc(var(--space-8) + 28px) calc(0px - var(--space-8)); inset-inline-start:11px;
    inline-size:2px; background:var(--color-border); }
  .rc-ev:last-child::before { display:none; }
  .rc-mark { display:grid; place-items:center; inline-size:24px; block-size:24px; border-radius:var(--radius-chip); background:var(--color-surface); }
  .rc-mark .face { inline-size:24px; block-size:24px; }
  .rc-you { background:var(--color-ink); color:var(--color-surface); }
  .rc-warn { background:var(--color-quiet-wash); color:var(--color-quiet); }
  .rc-ok { background:var(--color-sand); color:var(--color-ink); }
  .rc-ic { inline-size:14px; block-size:14px; flex:none; }
  .rc-ev-b { min-inline-size:0; }
  .rc-ev-h { display:flex; align-items:center; gap:var(--space-8); margin:0; min-block-size:24px; font-size:var(--font-size-small); font-weight:600; }
  .rc-ev-h > span:first-child { min-inline-size:0; overflow-wrap:anywhere; }
  .rc-ev-ch { display:inline-flex; }
  .rc-chm { inline-size:14px; block-size:14px; flex:none; }
  .rc-time { margin-inline-start:auto; font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); white-space:nowrap; font-variant-numeric:tabular-nums; }
  .rc-said { margin:var(--space-4) 0 0; padding:var(--space-8) var(--space-12); inline-size:fit-content; max-inline-size:100%;
    border-radius:var(--radius-card); background:var(--color-sand); font-size:var(--font-size-small); overflow-wrap:anywhere;
    display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:4; overflow:hidden; }
  .is-agent .rc-said, .is-pending .rc-said { background:var(--color-voice-assistant); }
  .is-you .rc-said { background:var(--color-ink); color:var(--color-surface); }
  .is-failed .rc-said { background:var(--color-quiet-wash); }
  .is-pending .rc-said { box-shadow:inset 0 0 0 1px var(--color-control-line); }
  .rc-draft-h { color:var(--color-ink); }
  .rc-review, .rc-whole { display:inline-flex; align-items:center; gap:var(--space-4); margin-block-start:var(--space-8);
    font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); text-decoration:none; }
  .rc-whole { margin-block-start:var(--space-16); }
  .rc-privacy { border-block-start:1px solid var(--color-border); }
  .rc-told { padding-inline:0; }
  .rc-told > .block { margin:0 0 var(--space-16); padding:0; border:0; background:none; box-shadow:none; }
  .rc-told .cx { max-inline-size:none; }
  .rc-told .rc-sec-h { margin-block-start:var(--space-16); }
  .rc-facts { list-style:none; margin:0; padding:0; font-size:var(--font-size-small); }
  .rc-facts > li { display:flex; justify-content:space-between; gap:var(--space-16); padding-block:var(--space-8); min-inline-size:0; overflow-wrap:anywhere; }
  .rc-facts > li + li { border-block-start:1px solid var(--color-border); }
  .rc-fact-r { flex:none; color:var(--color-ink-secondary); }
  .rc-regular { margin-inline-start:var(--space-8); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
  .rc-grid > .ca-side { display:block; border:0; padding:0; }
  .rc-grid > .ca-side { position:sticky; inset-block-start:var(--space-16); }
  .rc-card { overflow:hidden; border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border), var(--shadow-lift1); }
  .rc-cover { block-size:88px; background:
      radial-gradient(120% 90% at 15% 110%, var(--color-rail-bottom) 0 40%, transparent 41%),
      radial-gradient(90% 120% at 85% 120%, var(--color-focus-edge) 0 35%, transparent 36%),
      linear-gradient(180deg, var(--color-rail-top), var(--color-voice-assistant)); }
  .rc-id { display:flex; flex-direction:column; align-items:center; gap:var(--space-4); padding:0 var(--space-16) var(--space-16); margin-block-start:calc(var(--space-48) * -1); text-align:center; }
  .rc-face { box-shadow:0 0 0 4px var(--color-surface); }
  .rc-name { margin:var(--space-8) 0 0; font-size:var(--font-size-title); font-weight:700; line-height:var(--line-height-tight); overflow-wrap:anywhere; }
  .rc-role { margin:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .rc-chips { display:flex; flex-wrap:wrap; justify-content:center; gap:var(--space-4); margin-block-start:var(--space-8); }
  .rc-chip { display:inline-flex; align-items:center; min-block-size:26px; padding:0 var(--space-12); border-radius:var(--radius-control);
    box-shadow:inset 0 0 0 1px var(--color-border); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink); text-decoration:none; }
  .rc-chip.is-first { background:var(--color-ink); color:var(--color-surface); box-shadow:none; }
  .rc-where { display:flex; flex-wrap:wrap; justify-content:center; gap:var(--space-4) var(--space-16); margin:var(--space-8) 0 0;
    font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .rc-where > span { display:inline-flex; align-items:center; gap:var(--space-4); }
  .rc-sec { padding:var(--space-16); border-block-start:1px solid var(--color-border); }
  .rc-sec-h { display:flex; align-items:baseline; justify-content:space-between; gap:var(--space-8); margin:0 0 var(--space-8);
    font-size:var(--font-size-small); font-weight:650; }
  .rc-edit { font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
  .rc-dl { margin:0; }
  .rc-row { display:grid; grid-template-columns:minmax(6rem, 40%) minmax(0, 1fr); gap:var(--space-8); align-items:center;
    min-block-size:36px; padding-block:var(--space-4); }
  .rc-row + .rc-row { border-block-start:1px solid var(--color-border); }
  .rc-row dt { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
  .rc-row dd { margin:0; min-inline-size:0; font-size:var(--font-size-small); font-weight:500; overflow-wrap:anywhere; }
  .rc-row .ca-value-note { margin:var(--space-4) 0 0; font-size:var(--font-size-caption); font-weight:400; color:var(--color-ink-secondary); }
  .rc-notes { margin:var(--space-8) 0 0; font-size:var(--font-size-small); color:var(--color-ink-secondary); overflow-wrap:anywhere; }
  .rc-who, .rc-stage { display:inline-flex; align-items:center; gap:var(--space-8); min-inline-size:0; }
  .rc-team { display:flex; flex-direction:column; gap:var(--space-8); }
  .rc-init { display:inline-grid; place-items:center; inline-size:18px; block-size:18px; flex:none; border-radius:var(--radius-chip);
    background:var(--color-sand); color:var(--color-ink); font-size:var(--font-size-caption); font-weight:700; line-height:1; }
  .rc-who.is-gone { color:var(--color-ink-secondary); }
  .rc-chs { display:flex; flex-wrap:wrap; gap:var(--space-4) var(--space-12); }
  .rc-am-s { inline-size:16px; block-size:16px; }
  .rc-pct { font-size:var(--font-size-small); font-weight:700; color:var(--color-ink); font-variant-numeric:tabular-nums; }
  .rc-bars { display:grid; grid-template-columns:repeat(24, minmax(0, 1fr)); gap:var(--space-4); block-size:28px; }
  .rc-bars > span { border-radius:var(--radius-chip); background:var(--color-sand); }
  .rc-bars > span.on { background:var(--color-ink); }
  .rc-cap { margin:var(--space-8) 0 0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .rc-convs { display:flex; flex-direction:column; gap:var(--space-8); margin:0; padding:0; list-style:none; }
  .rc-conv { display:flex; flex-direction:column; gap:var(--space-4); padding:var(--space-12); border-radius:var(--radius-card);
    box-shadow:inset 0 0 0 1px var(--color-border); color:var(--color-ink); text-decoration:none; }
  .rc-conv:hover { box-shadow:inset 0 0 0 1px var(--color-control-line); }
  .rc-conv-h { display:flex; align-items:center; gap:var(--space-8); min-inline-size:0; font-size:var(--font-size-small); font-weight:600; }
  .rc-conv-t { min-inline-size:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .rc-conv-f { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .rc-badge { display:inline-flex; align-items:center; gap:var(--space-4); min-block-size:22px; box-shadow:inset 0 0 0 1px var(--color-border); padding:0 var(--space-8); border-radius:var(--radius-control);
    font-size:var(--font-size-caption); font-weight:600; }
  .rc-badge.is-done { color:var(--color-ink-secondary); }
  .rc-badge.is-open { color:var(--color-ink); }
  .rc-labels h3 { margin-block-start:0; font-size:var(--font-size-small); }
  .rc-person > details, .rc-person > section { margin:0; }
  @media (max-width: 900px) {
    .rc-grid { display:flex; flex-direction:column; gap:var(--space-24); }
    .rc-main { display:contents; }
    .rc-head { order:0; }
    .rc-grid > .ca-side { position:static; order:1; min-inline-size:0; inline-size:100%; }
    .rc-story { order:2; }
    .rc-told { order:2; }
    .rc-privacy { order:3; }
    .rc-h1 { font-size:var(--font-size-title); }
  }
`;

export const FOLLOW_UPS_CSS = `
  .fu-page { display:flex; flex-direction:column; gap:var(--space-24); }
  .fu-head { display:flex; align-items:flex-end; justify-content:space-between; gap:var(--space-16); flex-wrap:wrap; }
  .fu-head .page { margin:0; }
  .fu-head .lede { margin:var(--space-4) 0 0; }
  .fu-head-acts { display:flex; align-items:center; gap:var(--space-8); position:relative; }
  .fu-btn { display:inline-flex; align-items:center; justify-content:center; min-block-size:36px; padding:0 var(--space-16);
    border:1px solid var(--color-border); border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink);
    font:inherit; font-size:var(--font-size-small); font-weight:600; text-decoration:none; white-space:nowrap; cursor:pointer; }
  .fu-btn:hover { border-color:var(--color-control-line); }
  .fu-btn.is-go { background:var(--color-ink); border-color:var(--color-ink); color:var(--color-surface); }
  .fu-add > summary { list-style:none; }
  .fu-add > summary::-webkit-details-marker { display:none; }
  .fu-add[open] > form { position:absolute; inset-inline-end:0; inset-block-start:calc(100% + var(--space-8)); z-index:5;
    inline-size:min(26rem, calc(100vw - var(--space-32))); padding:var(--space-16); border-radius:var(--radius-panel);
    background:var(--color-surface); box-shadow:0 0 0 1px var(--color-border), var(--shadow-lift2); }
  .fu-lanes { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); border-block:1px solid var(--color-border); }
  .fu-lane { display:flex; flex-direction:column; gap:var(--space-4); padding:var(--space-16); color:var(--color-ink); text-decoration:none; min-inline-size:0; }
  .fu-lane + .fu-lane { border-inline-start:1px solid var(--color-border); }
  .fu-lane:hover, .fu-lane[aria-current] { background:var(--color-surface); }
  .fu-lane-h { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); font-size:var(--font-size-small); font-weight:650; }
  .fu-lane-h .go { margin-inline-start:auto; color:var(--color-ink-secondary); }
  .fu-lane-n { font-size:var(--font-size-display); font-weight:700; line-height:var(--line-height-tight); letter-spacing:var(--tracking-tight); font-variant-numeric:tabular-nums; }
  .fu-lane-p { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .fu-list { display:flex; flex-direction:column; gap:var(--space-12); margin:0; }
  .fu-toolbar { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  .fu-tabs { display:inline-flex; flex-wrap:wrap; gap:var(--space-4); padding:var(--space-4); border-radius:var(--radius-chip); background:var(--color-sand); }
  .fu-tabs a { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:32px; padding:0 var(--space-12); border-radius:var(--radius-chip);
    color:var(--color-ink-secondary); font-size:var(--font-size-small); font-weight:600; text-decoration:none; white-space:nowrap; }
  .fu-tabs a span { font-variant-numeric:tabular-nums; font-weight:500; }
  .fu-tabs a[aria-current] { background:var(--color-surface); color:var(--color-ink); box-shadow:0 1px 2px var(--color-border); }
  .fu-search { flex:1 1 16rem; max-inline-size:24rem; }
  .fu-table { border-block-start:1px solid var(--color-border); }
  .fu-thead, .fu-rows > .fu-row { display:grid; grid-template-columns:minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1.8fr) 17rem; gap:var(--space-16); align-items:center; }
  .fu-thead { padding:var(--space-8) var(--space-8); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); border-block-end:1px solid var(--color-border); }
  .fu-rows { margin:0; padding:0; list-style:none; }
  .fu-rows > .fu-row { margin:0; padding:var(--space-12) var(--space-8); border-block-end:1px solid var(--color-border); }
  .fu-rows > .fu-row:last-child { border-block-end:1px solid var(--color-border); }
  .fu-row:hover { background:var(--color-surface); }
  .fu-person { display:flex; align-items:center; gap:var(--space-12); min-inline-size:0; }
  .fu-id { display:flex; flex-direction:column; min-inline-size:0; }
  .fu-name { font-size:var(--font-size-small); font-weight:650; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fu-addr { font-size:var(--font-size-caption); color:var(--color-ink-secondary); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  .fu-co { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .fu-link { padding:0; border:0; background:none; font:inherit; color:var(--color-ink); font-weight:600; text-decoration:none; cursor:pointer; }
  .fu-ch { display:inline-flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-small); min-inline-size:0; }
  .fu-chm { inline-size:16px; block-size:16px; flex:none; }
  .fu-ans { display:inline-flex; align-items:center; gap:var(--space-8); flex-wrap:wrap; font-size:var(--font-size-small); }
  .fu-ans b { font-weight:650; }
  .fu-answer { min-inline-size:0; }
  .fu-ans > span:last-child { flex:1 1 100%; min-inline-size:0; color:var(--color-ink-secondary); font-size:var(--font-size-caption); overflow-wrap:anywhere; }
  .fu-acts { display:flex; align-items:center; justify-content:flex-end; gap:var(--space-8); }
  .fu-acts form { margin:0; }
  .fu-more { position:relative; }
  .fu-more > summary { display:inline-flex; align-items:center; gap:var(--space-4); min-block-size:36px; padding:0 var(--space-8);
    border-radius:var(--radius-chip); list-style:none; cursor:pointer; color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .fu-more > summary::-webkit-details-marker, .fu-more > summary::before, .fu-add > summary::before { display:none; }
  .fu-more > summary:hover { background:var(--color-sand); color:var(--color-ink); }
  .fu-ic { inline-size:14px; block-size:14px; }
  .fu-menu { position:absolute; inset-inline-end:0; inset-block-start:calc(100% + var(--space-4)); z-index:5; display:flex; flex-direction:column;
    min-inline-size:14rem; padding:var(--space-4); border-radius:var(--radius-card); background:var(--color-surface);
    box-shadow:0 0 0 1px var(--color-border), var(--shadow-lift2); }
  .fu-menu button { inline-size:100%; padding:var(--space-8) var(--space-12); border:0; border-radius:var(--radius-control); background:none;
    font:inherit; font-size:var(--font-size-small); text-align:start; color:var(--color-ink); cursor:pointer; }
  .fu-menu button:hover { background:var(--color-sand); }
  @media (max-width:720px) {
    .fu-lanes { grid-template-columns:repeat(2, minmax(0, 1fr)); }
    .fu-lane:nth-child(3) { border-inline-start:0; }
    .fu-lane:nth-child(n+3) { border-block-start:1px solid var(--color-border); }
    .fu-thead { display:none; }
    .fu-rows > .fu-row { grid-template-columns:minmax(0, 1fr); gap:var(--space-8); }
    .fu-ch, .fu-answer, .fu-acts { padding-inline-start:44px; }
    .fu-acts { justify-content:flex-start; }
    .fu-search { max-inline-size:none; }
  }
`;

export const CUSTOMER_REDESIGN_CSS = ALERTS_CSS + RECORD_CSS + FOLLOW_UPS_CSS;
