
/**
 * THE SWITCHBOARD's sheet (switchboard.ts). Wide: three columns, the places customers write, the seal with its
 * lines, the tools; each place a row of one fixed height, so the drawing's lines leave from the middle of each row.
 * Narrow: a spine, the seal on top and every mark on one line under it.
 */
/** A row's height on the wide board, in px, and the most rows it is tall (seven places a side): the drawing's lines
 * are placed from the same two numbers (switchboard.ts). Kept here, the module that imports nothing. Jury fix S4: a
 * row holds the name, the status word and up to two lines of reason; the board is as tall as its longer side
 * (`.sb.r-N`, at least three rows), so a board of two places is not drawn seven rows tall. */
export const BOARD_ROW = 80;
export const BOARD_ROWS = 7;
export const BOARD_MIN_ROWS = 3;
const ROW = `${BOARD_ROW}px`;
const TALLS = Array.from({ length: BOARD_ROWS - BOARD_MIN_ROWS + 1 }, (_, i) => BOARD_MIN_ROWS + i)
  .map((n) => `.sb.r-${n} .sb-list, .sb.r-${n} .sb-mid { block-size:${BOARD_ROW * n}px; }`).join(' ');
export const SWITCHBOARD_CSS = `
.sb { position:relative; display:grid; grid-template-columns:minmax(0,33fr) minmax(180px,34fr) minmax(0,33fr);
  margin-block:var(--space-24) var(--space-32); padding:var(--space-24) var(--space-24) var(--space-32);
  border-radius:var(--radius-panel); background:linear-gradient(180deg, var(--color-rail-top), color-mix(in srgb, var(--color-rail-top) 40%, var(--color-surface))); }
.sb-side { min-inline-size:0; display:flex; flex-direction:column; }
.sb .sb-head { margin:0 0 var(--space-12); padding-inline:var(--space-8); block-size:24px; font-size:var(--font-size-small); line-height:24px; font-weight:400; letter-spacing:0; color:var(--color-ink-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.sb .sb-side-in .sb-head { text-align:end; }
.sb-list { list-style:none; margin:0; padding:0; display:flex; flex-direction:column; justify-content:center; }
@media (min-width:901px) { ${TALLS} }
.sb-node { block-size:${ROW}; min-inline-size:0; }
.sb-link { display:flex; align-items:center; gap:var(--space-12); block-size:100%; min-inline-size:0; padding-inline:var(--space-8); border-radius:var(--radius-card);
  color:var(--color-ink); text-decoration:none; }
.sb-in .sb-link { flex-direction:row-reverse; text-align:end; }
a.sb-link:hover { background:color-mix(in srgb, var(--color-surface) 70%, transparent); }
a.sb-link:hover .sb-tile { border-color:var(--color-rail-shadow); }
.sb-tile { position:relative; flex:none; display:inline-flex; align-items:center; justify-content:center; inline-size:44px; block-size:44px;
  border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); }
.sb-logo { display:block; inline-size:24px; block-size:24px; }
.sb-glyph { color:var(--color-ink); }
.sb-text { display:flex; flex-direction:column; min-inline-size:0; }
.sb-name { font-size:var(--font-size-base); font-weight:600; line-height:1.25; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.sb-state { font-size:var(--font-size-small); line-height:1.3; color:var(--color-ink-secondary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.sb-st.ok { color:var(--color-ok); font-weight:600; }
.sb-st.warn { color:var(--color-needs); font-weight:600; }
.sb-why { font-size:var(--font-size-small); line-height:1.3; color:var(--color-ink-secondary); white-space:normal; overflow:hidden; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:2; overflow-wrap:anywhere; }
.sb-node.is-none .sb-link { opacity:.55; }
.sb-mid { position:relative; min-inline-size:0; margin-block-start:calc(24px + var(--space-12)); }
.sb-lines { position:absolute; inset:0; inline-size:100%; block-size:100%; overflow:visible; }
[dir=rtl] .sb-lines { transform:scaleX(-1); }
.sb-line { fill:none; stroke:var(--color-rail-shadow); stroke-width:1; stroke-dasharray:3 5; stroke-linecap:round; vector-effect:non-scaling-stroke; }
.sb-line.is-on { stroke:var(--color-cue); stroke-width:1.25; stroke-dasharray:none; opacity:.55; }
.sb-line.is-none { opacity:.5; }
.sb-seal { position:absolute; inset:0; margin:auto; display:flex; align-items:center; justify-content:center; inline-size:116px; block-size:116px;
  border-radius:var(--radius-panel); background:var(--color-surface);
  box-shadow:0 22px 40px -24px var(--color-rail-shadow), 0 0 0 1px color-mix(in srgb, var(--color-rail-shadow) 45%, transparent); }
.sb-seal > .mark { display:block; }
@media (max-width:900px) {
  .sb { display:flex; flex-direction:column; padding:var(--space-20) var(--space-16) var(--space-24); }
  .sb::before { content:""; position:absolute; inset-block:calc(var(--space-20) + 52px) calc(var(--space-24) + 31px); inset-inline-start:calc(var(--space-16) + 26px);
    border-inline-start:1px solid var(--color-rail-shadow); }
  .sb .sb-mid { order:-1; margin:0 0 var(--space-12); block-size:52px; }
  .sb-lines { display:none; }
  .sb-seal { position:relative; inset:auto; margin:0; inline-size:52px; block-size:52px; border-radius:var(--radius-card); }
  .sb-seal > .mark { inline-size:34px; block-size:34px; }
  .sb .sb-head, .sb .sb-side-in .sb-head { margin-block:var(--space-12) var(--space-4); padding-inline:68px 0; text-align:start; white-space:normal; block-size:auto; }
  .sb .sb-list { block-size:auto; }
  .sb-in .sb-link { flex-direction:row; text-align:start; }
  .sb-link { padding-inline:0; gap:var(--space-12); }
  .sb-tile { margin-inline:var(--space-4) var(--space-8); }
  .sb-state { white-space:normal; }
}
`;
