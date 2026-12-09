/**
 * The alignment audit, bundle 2 (the owner, 2026-12-09: "all"). Small corrections that put a page's parts on one
 * edge or one line; each names the finding it closes. Loaded last in the split sheet, so it wins over the area sheets.
 */
import { iconMask } from './icons.js';

export const ALIGN_CSS = `
.owner-shell .il-page .il-header > h1.page { flex:none; }
.ca-pager > span:empty { display:none; }
.ca-conversations li { grid-template-columns:minmax(0,1fr); gap:var(--space-4); }
.ca-conversations li > a { grid-column:1; grid-row:auto; justify-self:start; }
@media (min-width:721px) { .ca-oh-facts, .customer-orders .ca-order-facts { column-gap:var(--space-32); } }
.aa-event { align-items:center; }
.aa-body { display:flex; flex-wrap:wrap; align-items:center; gap:0 var(--space-16); }
.aa-body > .aa-what { flex:1 1 16rem; margin:0; }
.aa-body > a { margin-inline-start:auto; }
.assistant-practice ul.checks { max-inline-size:var(--measure-prose); }
.ak-actions > a.deeper { min-block-size:44px; padding:0 var(--space-16); border:1px solid var(--color-control-line); border-radius:var(--radius-control); background:var(--color-surface); font-size:var(--font-size-small); font-weight:500; display:inline-flex; align-items:center; margin:0; }
.settings-area .set-rows > .as-disclosure { max-inline-size:calc(22rem + var(--space-24) + 34rem); }
.pd-photo-form > .btn, .pd-photo-slot .pd-apart .btn { align-self:flex-start; width:auto; }
/* C3: Send's waiting dot is balanced by an equal space after the word, so the word sits in the button's middle. */
.btn.send.needs::after, .sp-btn.sp-send.needs::after { content:""; display:inline-block; inline-size:0.55em; margin-inline-start:0.5em; flex:none; }
/* D2: in the list beside a conversation the name takes the whole first line; the wait goes beside the last message. */
.il-compact-list .si-row { grid-template-areas:"dot face name name" "dot face line day"; }
.il-compact-list .si-door { display:flex; align-items:center; gap:var(--space-4); }
.il-compact-list .si-door > svg { flex:none; }
/* D3: Copilot's title on the conversation head's line. */
.owner-shell .copilot-panel > .cp-head { display:flex; align-items:center; min-block-size:56px; margin:0; }
/* B6: a conversation's door in a list carries the same arrow as every other door. */
:is(.ca-conversations li > a:last-child, .aa-body > a)::after { content:""; display:inline-block; inline-size:16px; block-size:16px; margin-inline-start:var(--space-4);
  background-color:var(--color-brand); ${iconMask('go', 16, 1.5)} forced-color-adjust:none; }
[dir="rtl"] :is(.ca-conversations li > a:last-child, .aa-body > a)::after { transform:scaleX(-1); }
@media (max-width:720px) {
  /* D5: the reply card's words stand in from its edge. */
  .conv-acts > .card.draft { padding-inline:var(--space-12); }
  /* F3: Activity's filters are one line that scrolls; each event's door sits under its words. */
  .aa-filter { flex-wrap:nowrap; overflow-x:auto; scrollbar-width:none; }
  .aa-filter > a { flex:none; white-space:nowrap; }
  .aa-body > a { margin-inline-start:0; }
}
/* Bundle 3. H5: a search form's button beside its box. */
.owner-shell form.pform:has(> label.pq:only-of-type > input[type=search]) { display:flex; flex-direction:row; flex-wrap:nowrap; align-items:flex-end; gap:var(--space-8); max-inline-size:var(--measure-form); }
.owner-shell form.pform:has(> label.pq:only-of-type > input[type=search]) > label.pq { flex:1 1 auto; margin:0; }
.owner-shell form.pform:has(> label.pq:only-of-type > input[type=search]) > .btn { flex:none; margin:0; }
/* H6, O3: the new invoice's customer form is the page's own form, not a narrow box inside it. */
.bd-add-customer > form.pform { border:0; padding:0; background:transparent; box-shadow:none; }
/* H2: a state chip level with its row's words. */
.owner-shell li.row:has(> span > .pill) { align-items:center; }
/* I3: "Needed" on its link's line. */
.fr-name:has(> .set-need) { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-4) var(--space-8); }
/* I7: every cell of the sources' table on its row's middle. */
.bk-sources :is(th, td) { vertical-align:middle; }
/* I8: a person's role and its Change on one line; the roles page says its title once. */
.tm-role { display:flex; flex-wrap:nowrap; align-items:center; gap:var(--space-8); }
.tm-role > select { flex:1 1 auto; min-inline-size:0; }
.tm-role > .btn { flex:none; margin:0; }
.sa-content:has(> .dhead) #roles > h2.set-h:first-child { display:none; }
/* I9: a settings form's buttons on the headings' edge. */
.settings-area .set-rows .fr-acts { padding-inline:0; }
@media (max-width:720px) {
  /* M4: the phone Inbox's "Tools" label on its own line, its two tools level under it. */
  .il-menu .si-doors > .sect-head { flex-basis:100%; margin:0; }
  /* M3: the More menu stands in from the screen's edge like the bar under it. */
  .owner-shell .nav-more-menu { inset-inline-end:var(--space-8); }
  /* M4: the area chooser's list is as wide as the page, though its button leaves room for the "?". */
  .owner-shell .content > .area-nav .area-chooser > div { inline-size:calc(100vw - var(--space-32)); }
}
/* I5: Hours' days use the page's two columns, so the times start where the time zone's box starts. */
@media (min-width:721px) { .settings-area .set-rows > .setrow.wk-day { grid-template-columns:minmax(0,22rem) minmax(0,34rem); gap:var(--space-8) var(--space-24); } }
`;
