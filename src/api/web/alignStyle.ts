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
`;
