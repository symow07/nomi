/**
 * Rule 148 (2026-12-09) — THE CUSTOMER PREVIEW, design A (customerCard.ts `renderCustomerPreview`). One calm card:
 * the head reads from the start edge (face, name, where they are from), their last words in a quiet box, three
 * figures between hairlines, one row of chips, one row of actions. In the sheet the close button sits inside the
 * card's corner (it floated outside it); on a phone the card is a bottom sheet with a grab line.
 */
export const PREVIEW_CSS = `
  .pview { display:flex; flex-direction:column; gap:var(--space-16); max-inline-size:28rem; margin-inline:auto;
    padding:var(--space-24); background:var(--color-surface); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift1); }
  .pv-head { display:flex; align-items:center; gap:var(--space-16); padding-inline-end:var(--space-32); }
  .pv-face { position:relative; flex:none; display:inline-flex; }
  .pv-mark { position:absolute; inset-block-end:-2px; inset-inline-end:-2px; display:grid; place-items:center;
    inline-size:22px; block-size:22px; border-radius:var(--radius-chip); background:var(--color-surface); box-shadow:0 0 0 2px var(--color-surface); }
  .pv-mark > svg { inline-size:16px; block-size:16px; }
  .pv-who { min-inline-size:0; flex:1; }
  .pv-name { margin:0; font-size:var(--font-size-title); font-weight:650; line-height:var(--line-height-tight);
    letter-spacing:var(--tracking-tight); overflow-wrap:anywhere; }
  .pv-sub { margin:var(--space-4) 0 0; display:flex; flex-wrap:wrap; color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
  .pv-sub > span + span::before { content:"·"; padding-inline:var(--space-4); }
  .pv-said { margin:0; padding:var(--space-12) var(--space-16); background:var(--color-paper); border:1px solid var(--color-border);
    border-radius:var(--radius-card); }
  .pv-said blockquote { margin:0; font-size:var(--font-size-base); overflow-wrap:anywhere;
    display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:3; overflow:hidden; }
  .pv-said figcaption { display:flex; justify-content:space-between; align-items:baseline; gap:var(--space-8); flex-wrap:wrap;
    margin-block-start:var(--space-4); color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
  .pv-said .pv-wait { color:var(--color-ink); font-weight:600; }
  .pv-none { color:var(--color-ink-secondary); font-size:var(--font-size-small); }
  .pv-figs { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); margin:0; border-block:1px solid var(--color-border); }
  .pv-figs.two { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .pv-figs > div { padding-block:var(--space-12); min-inline-size:0; }
  .pv-figs > div + div { padding-inline-start:var(--space-16); border-inline-start:1px solid var(--color-border); }
  .pv-figs dt { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .pv-figs dd { margin:var(--space-4) 0 0; white-space:nowrap; font-size:var(--font-size-title); font-weight:600; line-height:var(--line-height-tight);
    letter-spacing:var(--tracking-tight); font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
  .pv-figs dd.pv-owed { color:var(--color-quiet); }
  .pv-figs dd small { display:block; white-space:normal; margin-block-start:var(--space-4); font-size:var(--font-size-caption); font-weight:500; letter-spacing:0; }
  .pv-figs dd small a { color:var(--color-ink-secondary); }
  .pv-chips { display:flex; flex-wrap:wrap; gap:var(--space-8); }
  .pv-chip { display:inline-flex; align-items:center; gap:var(--space-4); min-block-size:28px; padding:0 var(--space-12);
    border:1px solid var(--color-border); border-radius:var(--radius-chip); font-size:var(--font-size-caption); color:var(--color-ink);
    text-decoration:none; white-space:nowrap; }
  .pv-chip.pc-wait { border-color:transparent; background:var(--color-rail-top); font-size:var(--font-size-caption); }
  .pv-chip.pc-wait::before { margin-inline-end:0; }
  .pv-chip.pv-add { border-style:dashed; color:var(--color-ink-secondary); }
  .pv-acts { display:flex; align-items:center; gap:var(--space-8); }
  .pv-acts > a { display:inline-flex; align-items:center; justify-content:center; gap:var(--space-8); min-block-size:44px;
    padding:0 var(--space-16); border-radius:var(--radius-chip); font-size:var(--font-size-small); font-weight:600;
    text-decoration:none; white-space:nowrap; }
  .pv-acts > .pv-go { flex:1 1 auto; background:var(--color-ink); color:var(--color-surface); }
  .pv-acts > .pv-go .go { color:var(--color-surface); }
  .pv-acts > .pv-full { border:1px solid var(--color-border); background:var(--color-surface); color:var(--color-ink); }
  .pv-acts.no-door > .pv-full { flex:1 1 auto; background:var(--color-ink); border-color:var(--color-ink); color:var(--color-surface); }
  .pv-acts > .pv-ask { flex:none; inline-size:44px; padding:0; border:1px solid var(--color-border); color:var(--color-ink); }
  .pv-ask > .pv-ic { inline-size:20px; block-size:20px; }
  .pv-acts > a:hover { border-color:var(--color-control-line); }
  .pv-acts > .pv-go:hover { background:var(--color-ink); }
  dialog.sheet:has(.pview) { inline-size:min(28rem, calc(100vw - var(--space-32))); max-width:100%; }
  dialog.sheet:has(.pview) .sheet-bar { position:absolute; inset-block-start:var(--space-12); inset-inline-end:var(--space-12); margin:0; z-index:1; }
  dialog.sheet:has(.pview) .sheet-x { inline-size:36px; block-size:36px; background:transparent; color:var(--color-ink-secondary); box-shadow:none; }
  dialog.sheet:has(.pview) .sheet-x:hover { background:var(--color-sand); color:var(--color-ink); }
  dialog.sheet .pview { position:relative; box-shadow:var(--shadow-lift2); max-block-size:calc(100vh - 2 * var(--space-48)); overflow-y:auto; }
  @media (max-width: 720px) {
    dialog.sheet:has(.pview) { inline-size:100%; max-width:100%; }
    dialog.sheet .pview { max-inline-size:none; border-end-start-radius:0; border-end-end-radius:0; padding-block-start:var(--space-32);
      padding-block-end:calc(var(--space-24) + env(safe-area-inset-bottom)); }
    dialog.sheet .pview::before { content:""; position:absolute; inset-block-start:var(--space-8); inset-inline:0; margin-inline:auto;
      inline-size:36px; block-size:4px; border-radius:var(--radius-chip); background:var(--color-border); }
    .pv-acts { flex-wrap:wrap; }
    .pv-acts > .pv-go { flex:1 1 100%; }
    .pv-acts > .pv-full { flex:1 1 auto; }
  }
`;
