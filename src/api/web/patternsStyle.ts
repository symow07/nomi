/**
 * Jury fixes, A2 — where the six approved new patterns sit (patterns.ts; docs/architecture/UI-PATTERNS.md). Shell values only:
 * the colours, spaces, radii and lift the other sheets already use. The chart uses Copilot's picture styles
 * (askPictureStyle.ts) as they are; a row's state is a pill as it is.
 */
const LIFT = '0 0 0 1px var(--color-border), 0 6px 20px -10px var(--color-rail-shadow)';

export const PATTERNS_CSS = `
.p-viewing { display:inline-flex; align-items:center; gap:var(--space-8); margin:0; font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.p-side { display:flex; flex-direction:column; min-block-size:0; background:var(--color-surface); border-radius:var(--radius-panel); box-shadow:${LIFT}; }
.p-side-head { display:flex; align-items:center; justify-content:space-between; gap:var(--space-12); padding:var(--space-12) var(--space-16); border-block-end:1px solid var(--color-border); }
.p-side-head h2 { margin:0; font-size:var(--font-size-base); }
.p-side-close { display:inline-grid; place-items:center; inline-size:44px; block-size:44px; border-radius:var(--radius-control); color:var(--color-ink); text-decoration:none; }
.p-side-close:hover { background:var(--color-sand); }
.p-side-body { padding:var(--space-16); overflow:auto; }
.p-full > [data-p-full-back] { display:none; }
@media (max-width:720px) {
  .p-full { position:fixed; inset:0; z-index:20; display:flex; flex-direction:column; background:var(--color-paper); overflow:auto; }
  .p-full > [data-p-full-back] { display:inline-flex; min-block-size:44px; align-items:center; padding-inline:var(--space-16); }
  .p-sample .p-full { position:relative; inset:auto; z-index:auto; max-block-size:420px; border-radius:var(--radius-panel); box-shadow:${LIFT}; }
}
.p-find input { inline-size:100%; max-inline-size:var(--measure-form); min-block-size:44px; }
.p-find + .rows .row { gap:var(--space-8); }
.p-rowstate { flex:none; }
`;
