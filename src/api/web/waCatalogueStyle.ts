export const WA_CATALOGUE_CSS=String.raw`
.wa-catalogue{min-width:0;max-width:100%;}
.wa-catalogue .wc-words{unicode-bidi:isolate;text-align:match-parent;}
.wc-item,.wc-review-row{padding-block:var(--space-24);border-bottom:1px solid var(--color-border);overflow-wrap:anywhere;}
.wc-item h2,.wc-review-row h2{margin-bottom:var(--space-8);}
.wc-item summary{min-height:44px;cursor:pointer;padding-block:var(--space-12);}
.wc-why ul{margin:0 0 var(--space-12);padding-inline-start:var(--space-24);}
.wc-form{display:grid;gap:var(--space-16);max-width:var(--measure-prose);padding-block:var(--space-16);min-width:0;}
.wc-form input,.wc-form textarea,.wc-form select{box-sizing:border-box;max-width:100%;min-width:0;}
.wc-check{display:flex;align-items:center;gap:var(--space-12);min-height:44px;}
.wc-check input{flex:none;width:20px;height:20px;}
.wc-check bdi{flex:1;min-width:0;text-align:match-parent;}
/* Match the existing isolate fallback for engines retaining logical start. */
[dir="rtl"] .wa-catalogue .wc-words:dir(ltr),[dir="rtl"] .wc-check bdi:dir(ltr),
[dir="ltr"] .wc-check bdi:dir(rtl){text-align:end;}
.wa-catalogue form>.btn{margin-block:var(--space-16);}
/* Block 4 fix1: each item's link to its product is a 44 px target (it stands alone on its line). */
.wc-item>p>a[href]{display:inline-flex;align-items:center;min-height:44px;}
.wc-counts{display:flex;flex-wrap:wrap;gap:var(--space-8) var(--space-24);color:var(--color-ink-secondary);}
.wc-update{display:grid;gap:var(--space-8);justify-items:start;}
.wc-update>p{margin:0;}
.wc-shared{display:grid;gap:var(--space-12);border:1px solid var(--color-border);border-radius:var(--radius-panel);padding:var(--space-16);margin:var(--space-16) 0;min-width:0;}
.wc-shared legend{font-weight:600;padding-inline:var(--space-4);}
.wc-shared>p{margin:0;}
.wc-shared-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(12rem,1fr));gap:var(--space-12);}
.wc-shared-fields input,.wc-shared-fields select{box-sizing:border-box;width:100%;min-width:0;}
.wc-shared>.btn{justify-self:start;}
.wc-list{list-style:none;margin:0;padding:0;}
.wc-row{display:flex;align-items:center;gap:var(--space-12);min-height:56px;padding-block:var(--space-8);border-bottom:1px solid var(--color-border);overflow-wrap:anywhere;}
.wc-row .pa-thumb{width:40px;height:40px;}
.wc-tick{display:flex;align-items:center;justify-content:center;flex:none;min-width:44px;min-height:44px;}
.wc-tick input{width:20px;height:20px;}
.wc-tick .sr,.wc-row .sr{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}
.wc-m{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--space-4) var(--space-12);}
.wc-open{color:inherit;text-decoration:none;display:inline-flex;align-items:center;min-height:44px;}
.wc-open:hover b{text-decoration:underline;}
.wc-m .wc-why[open]{flex-basis:100%;}
.wc-m .wc-why summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--color-ink-secondary);}
.wc-error{flex-basis:100%;}
.wc-row .p-rowstate{flex:none;}
.wc-reasons{padding-inline-start:var(--space-24);}
@media (max-width:640px){.wc-row{display:grid;grid-template-columns:auto 40px minmax(0,1fr);column-gap:var(--space-12);}.wc-row>.wc-m{grid-column:3;}.wc-row>.p-rowstate{grid-column:3;justify-self:start;}.wc-row:not(:has(.wc-tick))>.wc-m,.wc-row:not(:has(.wc-tick))>.p-rowstate{grid-column:2;}.wc-row:not(:has(.wc-tick)){grid-template-columns:40px minmax(0,1fr);}}
`;
