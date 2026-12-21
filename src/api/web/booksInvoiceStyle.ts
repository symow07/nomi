/** Owner documents and editors. Commands stay outside printable paper. */
export const BOOKS_INVOICE_CSS = String.raw`
.books-invoices,.book-doc-page,.book-doc-editor{font-size:var(--font-size-base);line-height:var(--line-height);}
.bd-setup{padding:var(--space-16);border:1px solid var(--color-border);border-radius:var(--radius-control);margin-block:var(--space-16);}
.bd-setup h2{margin:0;}
.bd-setup .deeper{display:inline-flex;align-items:center;min-height:44px;}
.bd-filters{display:flex;flex-wrap:wrap;gap:var(--space-16);align-items:end;margin-block:var(--space-24);}
.bd-filters label{display:grid;gap:var(--space-8);min-width:0;flex:1;}
.bd-filters input,.bd-filters select{width:100%;}
.bd-filters a,.bd-pager a{min-height:44px;display:flex;align-items:center;}
.bd-pager a{justify-content:center;min-width:44px;}
.bd-invoices{list-style:none;margin:0;padding:0;}
.bd-invoice-row{display:grid;grid-template-columns:minmax(12rem,1fr) minmax(0,2fr);gap:var(--space-24);padding-block:var(--space-24);border-top:1px solid var(--color-border);scroll-margin-block-start:var(--space-24);}
.bd-invoice-name{display:flex;align-items:start;flex-direction:column;gap:var(--space-8);min-width:0;overflow-wrap:anywhere;}
.bd-invoice-name>a{min-height:44px;display:flex;align-items:center;font-weight:600;}
.bd-invoice-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-16);margin:0;font-variant-numeric:tabular-nums;}
.bd-invoice-facts dt{font-size:var(--font-size-small);margin-bottom:var(--space-4);}
.bd-invoice-facts dd{margin:0;overflow-wrap:anywhere;}
.bd-pager{display:flex;align-items:center;justify-content:space-between;gap:var(--space-16);border-top:1px solid var(--color-border);padding-block:var(--space-16);font-size:var(--font-size-small);}
.book-document{background:var(--color-surface);border:1px solid var(--color-border);padding:var(--space-32);margin-block:var(--space-24);max-width:var(--measure-column);}
.book-document .caption,.book-doc-editor .caption{font-size:var(--font-size-small);}
.bd-header{border-bottom:1px solid var(--color-border);padding-bottom:var(--space-24);margin-bottom:var(--space-32);}
.bd-header h1{font-size:var(--font-size-hero);margin:0 0 var(--space-16);overflow-wrap:anywhere;}
/* F19: the invoice at a glance, above the paper; the paper's own title; a line's rounding; the owner's notes under the paper. */
.bd-summary{margin-block:var(--space-16) 0;max-width:var(--measure-column);}
.bd-summary h1{margin:0 0 var(--space-4);overflow-wrap:anywhere;}
.bd-summary>p{margin:0;overflow-wrap:anywhere;}
.bd-sum-facts{display:flex;flex-wrap:wrap;gap:var(--space-12) var(--space-32);margin:var(--space-16) 0 0;}
.bd-sum-facts>div{min-width:0;}
.bd-sum-facts dt{font-size:var(--font-size-small);color:var(--color-ink-secondary);}
.bd-sum-facts dd{margin:var(--space-4) 0 0;font-variant-numeric:tabular-nums;}
.bd-sum-facts strong{font-size:var(--font-size-title);}
.bd-next{margin:var(--space-16) 0 0;}
.bd-next a{min-height:44px;display:inline-flex;align-items:center;font-weight:600;}
.bd-title{font-size:var(--font-size-hero);font-weight:600;line-height:1.2;margin:0 0 var(--space-16);overflow-wrap:anywhere;}
.bd-round{font-size:var(--font-size-small);color:var(--color-ink-secondary);margin:var(--space-4) 0 0;font-variant-numeric:tabular-nums;}
.bd-notes{max-width:var(--measure-column);margin:calc(-1 * var(--space-8)) 0 var(--space-24);padding:var(--space-8) var(--space-16);border-inline-start:3px solid var(--color-border);}
/* F20: a credit note — what it is against, its running total, and what it does to the balance. */
.bd-effect{margin:var(--space-12) 0 0;font-variant-numeric:tabular-nums;max-width:var(--measure-prose);}
.bd-credit-source{margin-block:var(--space-8) var(--space-24);}
.bd-credit-source a,.bd-summary dd a{display:inline-flex;align-items:center;min-height:44px;}
.bd-line-facts dd{font-variant-numeric:tabular-nums;}
.bd-outside a,.bd-notes a{display:inline-flex;align-items:center;min-height:44px;}
.bd-notes p{margin:var(--space-4) 0;font-size:var(--font-size-small);color:var(--color-ink);}
.bd-header>p{margin-block:var(--space-8);}
.bd-parties{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-32);margin-bottom:var(--space-32);}
.bd-parties h2{font-size:var(--font-size-base);margin:0 0 var(--space-16);}
.bd-parties p{margin-block:var(--space-8);overflow-wrap:anywhere;}
.bd-address{margin:0;}
.bd-address .row{display:block;border:0;padding-block:var(--space-4);min-width:0;}
.bd-address dt{font-size:var(--font-size-small);}
.bd-address dd{margin:0;white-space:pre-line;overflow-wrap:anywhere;}
.bd-address-text{white-space:pre-line;}
.bd-currency{font-size:var(--font-size-small);margin-top:var(--space-24);}
.bd-lines table{width:100%;border-collapse:collapse;font-size:var(--font-size-base);font-variant-numeric:tabular-nums;}
.bd-lines th,.bd-lines td{padding:var(--space-12) var(--space-8);border-bottom:1px solid var(--color-border);text-align:end;vertical-align:top;overflow-wrap:anywhere;}
.bd-lines th:first-child,.bd-lines td:first-child{text-align:start;width:35%;}
.bd-lines th{font-size:var(--font-size-small);font-weight:500;}
.bd-totals{margin:var(--space-24) 0 0 auto;max-width:var(--measure-form);font-variant-numeric:tabular-nums;}
.bd-totals .row{display:flex;justify-content:space-between;gap:var(--space-24);padding-block:var(--space-12);border-bottom:1px solid var(--color-border);}
.bd-totals dd{margin:0;text-align:end;}
.bd-totals strong{font-size:var(--font-size-title);}
.bd-outside{max-width:var(--measure-prose);}
.bd-outside .row{flex-wrap:wrap;gap:var(--space-8) var(--space-24);}
.bd-actions{margin-block:var(--space-32);padding-top:var(--space-24);border-top:1px solid var(--color-border);}
.bd-actions>.pform{margin-top:var(--space-16);}
.book-doc-page .pq,.book-doc-editor .pq{font-size:var(--font-size-base);gap:var(--space-8);}
.book-doc-page .pq input,.book-doc-page .pq select,.book-doc-editor input,.book-doc-editor select,.book-doc-editor textarea{max-width:100%;}
.book-doc-page .btn.send,.book-doc-editor .btn.send,.bd-filters .btn{background:var(--color-ink);border-color:var(--color-ink);color:var(--color-surface);min-height:44px;}
.book-doc-editor .bd-editor-form{max-width:100%;gap:var(--space-32);}
.bd-header-fields{border:0;padding:0;margin:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-24);min-width:0;}
.bd-header-fields>legend{font-size:var(--font-size-title);font-weight:500;margin-bottom:var(--space-24);}
.book-doc-editor .bd-choose{display:inline-flex;min-block-size:44px;align-items:center;color:var(--color-cue)}
.book-doc-editor .bd-customer [hidden]{display:none}
.book-doc-editor .bd-edit-line .bd-line-product{grid-column:1/-1}
@media (min-width:1100px){.owner-shell .book-doc-editor .bd-edit-line:has(> .bd-line-product){grid-template-columns:minmax(0,2.6fr) minmax(0,0.8fr) minmax(0,1.1fr) minmax(0,1.3fr) minmax(0,0.9fr)}}
.bd-edit-lines{min-width:0;}
.bd-edit-lines>h2{font-size:var(--font-size-title);margin-bottom:var(--space-24);}
.bd-edit-line{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-24);border:0;border-top:1px solid var(--color-border);padding:var(--space-24) 0;margin:0 0 var(--space-24);min-width:0;}
.bd-edit-line>legend{font-size:var(--font-size-base);font-weight:600;padding-inline-end:var(--space-16);max-width:100%;overflow-wrap:anywhere;}
.bd-edit-line .pq,.bd-header-fields .pq{min-width:0;}
.bd-edit-line input,.bd-edit-line select{width:100%;}
.bd-line-description{grid-column:1/-1;}
.bd-line-facts{display:flex;flex-wrap:wrap;gap:var(--space-24);grid-column:1/-1;margin:0;}
.bd-line-facts dt{font-size:var(--font-size-small);}
.bd-line-facts dd{margin:0;}
.bd-editor-form>.btn{align-self:flex-start;}
/* THE UI CORRECTION (2026-11-13, audit F18) — the editor in its task's order: customer, one item, the rest on request, the total by Save. */
.book-doc-editor{max-width:var(--measure-column);}
.book-doc-editor .lede{margin-block-end:var(--space-24);}
.bd-customer{margin-block-end:var(--space-32);}
.bd-customer>h2,.bd-edit-lines>h2{font-size:var(--font-size-title);margin:0 0 var(--space-12);}
.bd-customer>.pq select{width:100%;max-width:var(--measure-form);}
.bd-customer .sr,.bd-edit-line .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}
.bd-optional{min-width:0;}
.bd-optional>summary{display:inline-flex;align-items:center;gap:var(--space-4);min-height:44px;cursor:pointer;font-size:var(--font-size-small);color:var(--color-ink-secondary);}
.bd-optional[open]>summary{color:var(--color-ink);font-weight:600;}
.bd-add-customer>.pform{margin-top:var(--space-8);padding:var(--space-16);border:1px solid var(--color-border);border-radius:var(--radius-card);max-width:var(--measure-form);}
.book-doc-editor .bd-editor-form{gap:var(--space-24);}
.bd-edit-line{grid-template-columns:minmax(0,3fr) minmax(0,1fr) minmax(0,1.4fr) minmax(0,1.6fr);gap:var(--space-12) var(--space-16);padding:var(--space-16) 0 var(--space-8);margin:0;}
.bd-edit-line .bd-line-description{grid-column:auto;}
.bd-edit-line .bd-line-account{grid-column:1/-1;}
.bd-edit-line .bd-line-account>.pq{max-width:var(--measure-form);margin-block:var(--space-4) var(--space-12);}
.bd-edit-line input[name^="quantity"],.bd-edit-line input[name^="price"]{text-align:end;font-variant-numeric:tabular-nums;}
.bd-add-item>summary{display:inline-flex;list-style:none;cursor:pointer;margin-block:var(--space-8);border-radius:var(--radius-control);}
.bd-add-item>summary::-webkit-details-marker,.bd-add-item>summary::before{display:none;}
.bd-add-item>summary .btn::before{content:"+";margin-inline-end:var(--space-8);font-weight:400;}
.bd-add-item[open]>summary{display:none;}
.bd-header-fields{grid-template-columns:minmax(0,1fr);gap:var(--space-8);}
.bd-header-fields>legend{margin-bottom:var(--space-12);}
.bd-header-fields>.pq{max-width:var(--measure-form);}
.bd-more-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--space-16);margin-block:var(--space-4) var(--space-8);}
.bd-save{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-16) var(--space-24);padding-block:var(--space-16);border-top:1px solid var(--color-border);}
.bd-save .bd-editor-total{margin:0;flex:1 1 280px;max-width:var(--measure-form);min-height:3lh;}
.bd-save .bd-editor-total>*,.bd-save .bd-editor-total [data-total-body]>*{margin:0;}
.bd-save .btn{flex:none;}
@media(max-width:600px){
 .bd-filters{align-items:stretch;}.bd-filters label{flex-basis:100%;}.bd-filters .btn{flex:1;}
 .bd-invoice-row{grid-template-columns:minmax(0,1fr);gap:var(--space-16);}
 .book-document{padding:var(--space-20);margin-inline:0;}
 .bd-parties{grid-template-columns:minmax(0,1fr);gap:var(--space-24);}
 .bd-header h1{font-size:var(--font-size-title);}
 .bd-title{font-size:var(--font-size-title);}
 .bd-lines thead{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);}
 .bd-lines tbody,.bd-lines tr,.bd-lines td{display:block;width:100%;}
 .bd-lines tr{padding-block:var(--space-16);border-bottom:1px solid var(--color-border);}
 .bd-lines td,.bd-lines td:first-child{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-12);border:0;width:100%;padding:var(--space-4) 0;text-align:end;}
 .bd-lines td::before{content:attr(data-label);font-size:var(--font-size-small);text-align:start;}
 .bd-lines td:first-child{display:block;text-align:start;margin-bottom:var(--space-8);}
 .bd-lines td:first-child::before{display:none;}
 .bd-totals{max-width:100%;}.bd-totals .row{gap:var(--space-12);}
 .bd-header-fields,.bd-edit-line{grid-template-columns:minmax(0,1fr);}
 .bd-edit-line{grid-template-columns:minmax(0,1fr) minmax(0,1fr);}
 .bd-edit-line .bd-line-description,.bd-edit-line>label:nth-of-type(4){grid-column:1/-1;}
 .bd-more-fields{grid-template-columns:minmax(0,1fr);}
 .bd-save .btn{flex:1 1 100%;}
 .bd-editor-form>.btn{align-self:stretch;}
}
/* Statement evidence stays beside its available match on wide screens. */
.books-bank,.bank-mapping{font-size:var(--font-size-base);line-height:var(--line-height);}
.books-bank .pq,.bank-mapping .pq{font-size:var(--font-size-base);gap:var(--space-8);min-width:0;}
.books-bank .pform input,.books-bank .pform select,.bank-mapping .pform select{width:100%;max-width:100%;}
.books-bank .bb-account{display:flex;flex-direction:row;align-items:end;flex-wrap:wrap;gap:var(--space-16);max-width:100%;margin-block:var(--space-24);}
.bb-account .pq{flex:1 1 20rem;}
.books-bank .btn{min-height:44px;}
.books-bank .btn:not(.ghost),.bank-mapping .btn.send{background:var(--color-ink);border-color:var(--color-ink);color:var(--color-surface);}
.bb-scope{font-size:var(--font-size-small);max-width:var(--measure-prose);}
.bb-upload{margin-block:var(--space-24);border-block:1px solid var(--color-border);padding-block:var(--space-8);}
.bb-upload>summary{cursor:pointer;min-height:44px;padding-block:var(--space-12);font-weight:500;}
.bb-upload>div{padding-block:var(--space-16);scroll-margin-block-start:var(--space-24);}
.bb-upload .caption{font-size:var(--font-size-small);}
.bb-sections{display:flex;flex-wrap:wrap;gap:var(--space-8) var(--space-24);margin-block:var(--space-24) var(--space-8);}
.bb-sections a{display:flex;align-items:center;min-height:44px;}
.bb-review{margin-block:var(--space-32);scroll-margin-block-start:var(--space-24);}
.bb-review>h2{font-size:var(--font-size-title);margin-bottom:var(--space-24);}
.bb-lines{list-style:none;padding:0;margin:0;}
.bb-review-line{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--space-32);border-top:1px solid var(--color-border);padding-block:var(--space-24);}
.bb-wording{font-weight:500;margin:0 0 var(--space-16);overflow-wrap:anywhere;}
.bb-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-16);margin:0;}
.bb-facts dt{font-size:var(--font-size-small);margin-bottom:var(--space-4);}
.bb-facts dd{margin:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}
.bb-reference{grid-column:1/-1;}
.bb-amount{font-weight:600;}
.bb-line-actions{min-width:0;}
.bb-suggestion+.bb-suggestion{border-top:1px solid var(--color-border);margin-top:var(--space-24);padding-top:var(--space-24);}
.bb-suggestion p,.bb-line-actions>p{margin-block:0 var(--space-8);overflow-wrap:anywhere;}
.bb-suggestion>a,.bb-line-actions>a{display:inline-flex;align-items:center;min-height:44px;font-weight:500;}
.bb-suggested{font-size:var(--font-size-small);}
.bb-line-actions .pform{margin-block:var(--space-16) 0;max-width:100%;}
.bb-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:var(--space-4) var(--space-16);margin:0 0 var(--space-8);}
.bb-head .bb-amount{font-size:var(--font-size-title);font-variant-numeric:tabular-nums;}
.bb-flow{font-size:var(--font-size-small);font-weight:400;color:var(--color-ink-secondary);}
.bb-wide{grid-column:1/-1;}
.bb-ref,.bb-others{margin-top:var(--space-8);}
.bb-ref>summary,.bb-others>summary{display:flex;align-items:center;min-height:44px;cursor:pointer;font-size:var(--font-size-small);}
.bb-ref p{margin:0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;}
.bb-others>.bb-suggestion{border-top:1px solid var(--color-border);padding-top:var(--space-16);margin-top:var(--space-8);}
.bb-facts dd a{display:inline-flex;align-items:center;min-height:44px;}
.bb-empty{font-weight:500;margin-block:var(--space-16);}
.bb-no-other{margin-top:var(--space-12);}
@media(max-width:720px){.bb-review-line{grid-template-columns:minmax(0,1fr);gap:var(--space-16);}}
.bank-mapping .bb-preview{overflow:auto;max-width:100%;border:1px solid var(--color-border);margin-bottom:var(--space-32);}
.bank-mapping .bb-preview:focus-visible{outline:2px solid transparent;outline-offset:3px;box-shadow:0 0 12px 1px var(--color-focus-edge) !important;}
.bank-mapping .bb-preview table{font-size:var(--font-size-small);min-width:100%;}
.bank-mapping .bb-map-form{max-width:100%;gap:var(--space-32);}
.bb-map-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-24);padding:0;border:0;margin:0;min-width:0;}
.bb-map-fields legend{font-size:var(--font-size-title);font-weight:500;margin-bottom:var(--space-24);}
@media(max-width:720px){
 .bb-review-line{grid-template-columns:minmax(0,1fr);gap:var(--space-24);}
 .bb-line-actions .btn{width:100%;}
 .bb-map-fields{grid-template-columns:minmax(0,1fr);}
 .books-bank .bb-account{align-items:stretch;}.bb-account .pq{flex-basis:100%;}.bb-account .btn{width:100%;}
}
.bp-list .row{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,2fr) auto;gap:var(--space-16);align-items:center;}
.bp-list .row>span:last-child{text-align:end;}
@media (max-width:640px){.bp-list .row{grid-template-columns:minmax(0,1fr) auto;}.bp-list .row>span:nth-child(2){grid-column:1/-1;grid-row:2;}}
/* The invoice, 2026-12-11: a printed invoice's look, the logo at its head, and the page around it in two columns. */
.bd-layout{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-24);align-items:start;margin-block-start:var(--space-24);}
.bd-paper{min-width:0;}
.bd-summary{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:var(--space-16) var(--space-32);max-width:100%;padding:var(--space-24);border:1px solid var(--color-border);border-radius:var(--radius-panel);background:var(--color-surface);}
.bd-summary>h1,.bd-summary>p{flex:1 1 100%;}
.bd-summary>h1{margin:0;}
.bd-summary>p{color:var(--color-ink-secondary);margin-block-start:calc(-1 * var(--space-12));}
.bd-sum-facts{margin:0;gap:var(--space-12) var(--space-48);}
.bd-sum-facts dt{font-size:var(--font-size-caption);}
.bd-sum-facts strong{font-size:var(--font-size-hero);font-weight:600;letter-spacing:-.01em;}
.bd-next{margin:0;}
.bd-next a{padding-inline:var(--space-16);border-radius:var(--radius-control);background:var(--color-ink);color:var(--color-surface);text-decoration:none;}
.book-document{max-width:100%;margin:0;padding:var(--space-48);border-radius:var(--radius-card);box-shadow:var(--shadow-lift1);print-color-adjust:exact;-webkit-print-color-adjust:exact;}
.book-document .bd-header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:var(--space-24);border-bottom:0;padding:0;margin:0 0 var(--space-32);}
.bd-brand{min-width:0;flex:1 1 12rem;}
.bd-logo{display:block;max-width:100%;max-height:72px;width:auto;height:auto;object-fit:contain;}
.bd-brand-name{margin:0;font-size:var(--font-size-hero);font-weight:700;line-height:1.15;letter-spacing:-.01em;overflow-wrap:anywhere;}
.bd-doc{flex:0 1 auto;text-align:end;min-width:0;}
.book-document .bd-title{font-size:var(--font-size-hero);font-weight:700;letter-spacing:-.01em;margin:0 0 var(--space-16);}
.bd-meta{display:grid;grid-template-columns:auto auto;justify-content:end;gap:var(--space-4) var(--space-16);margin:0;font-size:var(--font-size-small);font-variant-numeric:tabular-nums;}
.bd-meta>div{display:contents;}
.bd-meta dt{color:var(--color-ink-secondary);}
.bd-meta dd{margin:0;font-weight:600;text-align:end;}
.book-document .bd-parties{gap:var(--space-32);padding-block:var(--space-24);border-block:1px solid var(--color-border);margin-bottom:var(--space-32);}
.book-document .bd-parties h2{font-size:var(--font-size-caption);font-weight:600;color:var(--color-ink-secondary);margin:0 0 var(--space-8);}
.book-document .bd-parties p{margin-block:0 var(--space-4);}
.bd-party-name{font-size:var(--font-size-title);}
.bd-country,.bd-address-text,.bd-issuer>p:not(:first-of-type){color:var(--color-ink-secondary);}
.book-document .bd-address{margin-block-start:var(--space-8);font-size:var(--font-size-small);}
.book-document .bd-address .row{display:flex;gap:var(--space-8);padding-block:0;}
.book-document .bd-address dt{color:var(--color-ink-secondary);}
.bd-lines table{border-collapse:separate;border-spacing:0;}
.bd-lines thead th{background:var(--color-ink);color:var(--color-surface);font-size:var(--font-size-caption);font-weight:600;border:0;padding-block:var(--space-12);}
.bd-lines thead th:first-child{border-start-start-radius:var(--radius-control);border-end-start-radius:var(--radius-control);padding-inline-start:var(--space-16);}
.bd-lines thead th:last-child{border-start-end-radius:var(--radius-control);border-end-end-radius:var(--radius-control);padding-inline-end:var(--space-16);}
.bd-lines tbody td{padding-block:var(--space-16);}
.bd-lines tbody td:first-child{padding-inline-start:var(--space-16);font-weight:500;}
.bd-lines tbody td:last-child{padding-inline-end:var(--space-16);font-weight:600;}
.book-document .bd-totals{min-width:min(100%,20rem);margin-block-start:var(--space-24);}
.book-document .bd-totals .row{border:0;padding-block:var(--space-8);padding-inline:var(--space-16);}
.book-document .bd-totals .row dt{color:var(--color-ink-secondary);}
.book-document .bd-totals .row:has(strong){border-block-start:1px solid var(--color-border);margin-block-start:var(--space-4);}
.book-document .bd-totals .row:has(strong) dt{color:var(--color-ink);font-weight:600;}
.book-document .bd-totals .bd-due{margin-block-start:var(--space-8);padding-block:var(--space-12);border-radius:var(--radius-control);background:var(--color-ink);color:var(--color-surface);font-weight:700;}
.book-document .bd-totals .bd-due dt{color:var(--color-surface);}
.book-document .bd-terms,.book-document .bd-reason{margin:var(--space-32) 0 0;padding-block-start:var(--space-16);border-block-start:1px solid var(--color-border);font-size:var(--font-size-small);color:var(--color-ink-secondary);max-width:var(--measure-prose);}
.book-document .bd-reason{margin:0 0 var(--space-24);padding:0;border:0;}
.bd-paper>.bd-notes{margin:var(--space-16) 0 0;}
.bd-side{max-width:100%;min-width:0;padding:var(--space-24);border:1px solid var(--color-border);border-radius:var(--radius-panel);background:var(--color-surface);}
.bd-side>:first-child{margin-block-start:0;}
.bd-side h2{font-size:var(--font-size-base);font-weight:600;margin:var(--space-24) 0 var(--space-8);}
.bd-side .bd-actions{margin:0;padding:0;border:0;}
.bd-side .bd-actions>h2{margin-block-start:0;}
.bd-side .block{margin-block:var(--space-16);padding:0;border:0;}
.bd-side .pform{max-width:100%;}
.bd-side .rows .row{flex-wrap:wrap;font-size:var(--font-size-small);}
@media(min-width:1100px){
 .bd-layout{grid-template-columns:minmax(0,1fr) minmax(18rem,22rem);}
 .bd-side{position:sticky;inset-block-start:var(--space-24);max-height:calc(100vh - 48px);overflow:auto;}
}
@media(max-width:600px){
 .bd-summary{padding:var(--space-16);}
 .book-document{padding:var(--space-24) var(--space-16);}
 .book-document .bd-header{flex-direction:column;gap:var(--space-16);}
 .bd-brand,.bd-doc{flex:none;}
 .bd-doc{text-align:start;}
 .bd-meta{justify-content:start;}
 .bd-meta dd{text-align:start;}
 .bd-lines thead{position:absolute;}
 .bd-lines tbody td:first-child,.bd-lines tbody td:last-child{padding-inline:0;}
 .bd-side{padding:var(--space-16);}
}
/* Settings › Invoices: the logo as the invoice prints it, and its two acts. */
.inv-logo{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-16) var(--space-24);}
.inv-logo-shot{display:block;max-width:100%;max-height:72px;width:auto;height:auto;object-fit:contain;padding:var(--space-12);border:1px solid var(--color-border);border-radius:var(--radius-card);background:var(--color-surface);}
.inv-logo-none{margin:0;padding:var(--space-16) var(--space-24);border:1px dashed var(--color-border);border-radius:var(--radius-card);color:var(--color-ink-secondary);font-size:var(--font-size-small);}
.inv-logo-acts{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-12);}
.inv-logo-form,.settings-area .inv-logo .inv-logo-form{display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-12);margin:0;}
.inv-logo-acts form,.inv-logo-acts .btn{margin:0;}
.settings-area .inv-logo .inv-logo-acts .btn,.settings-area .inv-logo .inv-logo-acts .btn.danger{margin:0;align-self:center;background:var(--color-ink);border-color:var(--color-ink);color:var(--color-surface);}
.inv-logo-pick input,.settings-area .inv-logo-pick input{margin:0;max-width:100%;font-size:var(--font-size-small);}
.inv-logo .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;}
@media print{
 body:has(.book-document){background:var(--color-surface);}
 body:has(.book-document) nav,body:has(.book-document) .area-chooser,body:has(.book-document) .skip,body:has(.book-document) dialog,body:has(.book-document) .flash,body:has(.book-document) .live,.bd-outside,.bd-summary,.bd-notes{display:none!important;}
 body:has(.book-document) main>:not(:has(.book-document)):not(.book-document){display:none!important;}
 body:has(.book-document) .layout,body:has(.book-document) .content{display:block;margin:0;padding:0;}
 body:has(.book-document) main{max-width:100%;width:100%;margin:0;padding:0;}
 .book-document{border:0;padding:0;margin:0;max-width:100%;background:var(--color-surface);box-shadow:none;}
 .bd-layout{display:block;margin:0;}
 .bd-parties{grid-template-columns:repeat(2,minmax(0,1fr));}
 .bd-header,.bd-parties,.bd-totals,.bd-lines tr{break-inside:avoid;}
 .bd-lines thead{position:static;width:auto;height:auto;overflow:visible;clip-path:none;display:table-header-group;}
 .bd-lines tbody{display:table-row-group;}.bd-lines tr{display:table-row;}
 .bd-lines td,.bd-lines td:first-child{display:table-cell;width:auto;text-align:end;padding:var(--space-8);border-bottom:1px solid var(--color-border);}
 .bd-lines td:first-child{text-align:start;}.bd-lines td::before{display:none;}
 .book-document a{color:var(--color-ink);text-decoration:none;}
}
`;
