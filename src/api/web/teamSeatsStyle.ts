/**
 * Rule 172 (2026-12-12) — Team and each person's seat. The seat reuses the customer record's layout (a timeline beside
 * one profile card); Team is the settings' people table with figures; hairlines and type, no card per block.
 */
export const TEAM_SEATS_CSS = `
  .team-page { display:flex; flex-direction:column; gap:var(--space-16); }
  .team-page .results-header { margin-block-end:var(--space-8); }
  .team-page .results-header > p { margin-block-end:0; }
  .ts-tabs { flex-wrap:wrap; margin-block:var(--space-12) var(--space-8); }
  .ts-tabs .tab { min-block-size:44px; align-content:center; }
  .team-page .ts-anyone { margin:0; }
  .team-page .ts-table { margin-top:0; }
  .ts-table thead th { white-space:nowrap; }
  .ts-table th[scope="row"] { min-inline-size:14rem; }
  .ts-table td.ts-n { font-variant-numeric:tabular-nums; vertical-align:middle; }
  .ts-who { display:flex; align-items:center; gap:var(--space-12); min-block-size:44px; color:var(--color-ink); text-decoration:none; }
  .ts-who:hover .ts-name { color:var(--color-accent); }
  .ts-id { display:flex; flex-direction:column; min-inline-size:0; }
  .ts-name { font-weight:600; overflow-wrap:anywhere; }
  .ts-you { font-weight:400; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .ts-agent { display:grid; place-items:center; inline-size:32px; block-size:32px; flex:none; }
  .ts-here { font-weight:600; color:var(--color-ink); }
  .ts-mine-h { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); flex-wrap:wrap; }
  .ts-mine-h h2 { margin:0; font-size:var(--font-size-title); }
  .ts-also h2 { margin:0 0 var(--space-8); font-size:var(--font-size-title); }
  .ts-also-list, .ts-holds-list { list-style:none; margin:0; padding:0; }
  .ts-also-list li { display:flex; align-items:center; gap:var(--space-12); padding-block:var(--space-8); border-block-start:1px solid var(--color-border); }
  .ts-private { margin:0; }
  .ts-doors { margin:0; }
  .ts-hold { display:flex; align-items:center; gap:var(--space-12); min-block-size:44px; padding-block:var(--space-8);
    border-block-start:1px solid var(--color-border); color:var(--color-ink); text-decoration:none; }
  .ts-hold-n { display:flex; flex-direction:column; flex:1 1 auto; min-inline-size:0; font-weight:600; }
  .ts-hold-n .caption { font-weight:400; }
  .ts-wait { flex:none; padding:0 var(--space-8); border-radius:var(--radius-chip); background:var(--color-sand); font-size:var(--font-size-caption); line-height:24px; }
  .ts-diff { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:var(--space-12); margin-block-start:var(--space-8); }
  .ts-diff > div { min-inline-size:0; padding:var(--space-8) var(--space-12); border-radius:var(--radius-control); background:var(--color-surface);
    box-shadow:0 0 0 1px var(--color-border); }
  .ts-diff .rc-said { margin:0; padding:0; background:none; font-size:var(--font-size-small); }
  .ts-now { box-shadow:0 0 0 1px var(--color-ink) !important; }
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
  @media (max-width:600px) {
    .ts-table th[scope="row"] { min-inline-size:0; }
    .team-page .ts-tabs { flex-wrap:nowrap; gap:var(--space-4); }
    .team-page .ts-tabs .tab { padding-inline:var(--space-12); white-space:nowrap; }
    .team-page .ts-table:not(.ts-plain) tr.tm { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--space-12); padding-block:var(--space-12); }
    .team-page .ts-table:not(.ts-plain) tr.tm > th { grid-column:1 / -1; padding:0; }
    .team-page .ts-table td.ts-n { display:flex; flex-direction:column; gap:var(--space-4); padding:0; border:0; font-size:var(--font-size-base); font-weight:600; }
    .team-page .ts-table td.ts-n .tm-k { margin:0; font-size:var(--font-size-caption); font-weight:400; }
    .ts-diff { grid-template-columns:minmax(0, 1fr); }
  }
`;
