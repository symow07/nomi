/**
 * THE CONVERSATION'S DESK (the owner, 2026-11-30, with Intercom's inbox beside ours: "take ideas from it, don't copy it",
 * in Nomi's own magenta and blush). Linked after the polish pass, so it is the last word on what it touches:
 *
 *   1. Copilot is its own window. Beside a conversation it was a third column INSIDE the page's window, in another white;
 *      now the page's window ends, rounded, at the conversation's edge, and Copilot stands beside it on the ground as a
 *      card of its own, in the page's own white. Its corner holds one control, drawn as the pane it folds away.
 *   2. The head is a bar of its own, ruled off from the thread: the face (with a dot while the customer is writing), the
 *      name, the language they write in under it, where things stand in the middle, the tools at its end.
 *   3. A bubble carries its own time and receipt in its foot, and who spoke stands beside the last bubble of their run.
 *   4. An order named in a message is a chip.
 *   5. Copilot's answer is set out in parts, and what to ask next is one numbered box over the typing box.
 *   6. The owner's reply box is one card: where it goes, the words, and a bar at its foot with the tools and Send.
 *
 * The typing box's travelling light is the polish pass's and is not touched here. Motion: the no-preference block at the end.
 */
const WS = '.owner-shell .conversation-workspace';
const LIFT = '0 0 0 1px var(--color-border), 0 6px 20px -10px var(--color-rail-shadow)';
/** The window's inset on the screen, top and bottom together (sectionsStyle.ts: the frame). */
const FRAME = 'var(--space-16)';

export const CONVERSATION_DESK_CSS = `
/* 1 · Copilot, its own window. */
@media (min-width:1300px) and (min-height:640px) {
  /* The columns end where the window does, so a corner drawn on one is a corner seen. */
  ${WS} > .listpane, ${WS} > .conv, ${WS} > .conversation-tools { block-size:calc(100dvh - ${FRAME}); min-block-size:0; max-block-size:calc(100dvh - ${FRAME}); }
  .owner-shell .layout:has(.conversation-workspace[data-tool-open]) > .content { background:transparent; }
  ${WS}[data-tool-open] { min-block-size:0; background:transparent; }
  ${WS} > .conversation-tools { padding-block-end:0; }
  ${WS}[data-tool-open] > .conv { border-start-end-radius:var(--radius-panel); border-end-end-radius:var(--radius-panel); overflow:clip; }
  /* The owner, 2026-11-30: "the background of the Copilot shouldn't be white … the light magenta that is in the background".
     Then, of the card drawn for it: "don't add any card to it, don't add this white line … the exact colour of the
     background". So Copilot has no surface and no edge of its own: it stands on the ground; what is typed in or
     pressed (the follow ups, the box, the facts) stays white on it. */
  ${WS}[data-tool-open] > .conversation-tools, [dir="rtl"] ${WS}[data-tool-open] > .conversation-tools { margin-inline-start:var(--space-8); border:0; border-radius:var(--radius-panel);
    background:transparent; box-shadow:none; }
  ${WS}[data-tool-open] .conversation-tools .copilot-panel .cp-ask { background:transparent; }
  ${WS}[data-tool-open] .conversation-tools .copilot-panel .cp-sources { background:var(--color-surface); }
  ${WS}[data-tool-open] .conversation-tools .ct-head > a.back:hover { background:var(--color-surface); }
  ${WS}[data-tool-open] { grid-template-columns:300px minmax(0, 1fr) calc(340px + var(--space-8)); }
}
${WS} > .conversation-tools, [dir="rtl"] ${WS} > .conversation-tools { background:var(--color-surface); }
@media (min-width:1300px) {
  ${WS} .conversation-tools .ct-head > a.back { inline-size:36px; block-size:36px; min-block-size:36px; inset-block-start:var(--space-4); inset-inline-end:calc(-1 * var(--space-4));
    border-radius:var(--radius-control); color:var(--color-ink-secondary); }
  ${WS} .conversation-tools .ct-head > a.back::after { content:""; box-sizing:border-box; inline-size:16px; block-size:14px; border:1.5px solid currentColor; border-radius:calc(var(--radius-control) / 2);
    background:linear-gradient(to left, currentColor 5px, transparent 5px); }
  [dir="rtl"] ${WS} .conversation-tools .ct-head > a.back::after { background:linear-gradient(to right, currentColor 5px, transparent 5px); }
  ${WS} .conversation-tools .ct-head > a.back:hover { background:var(--color-sand); color:var(--color-ink); }
  /* The owner, 2026-12-15: opening Copilot must not lift its fold-away control. The head's buttons are 44 high from the
     column's top, so the control (36, set 4 down) and the pane's title (44 high) share their middle line. */
  ${WS} .conversation-tools .copilot-panel > .cp-head { min-block-size:44px; }
}

/* 2 · The head, a bar of its own. */
/* The owner, 2026-12-15: a menu opened from the head fades in and out, and while it fades it is drawn in its own layer;
   the head is lifted over the thread and the phone's reply bar, so nothing below is ever drawn across it. */
${WS} .conv-top { position:relative; z-index:4; }
${WS} .conv-top > .dhead, ${WS} .conv-top .conversation-actions { z-index:2; }
${WS} .conv-top { margin-inline:calc(-1 * var(--space-16)); padding-inline:var(--space-16); padding-block-end:var(--space-12); border-block-end:1px solid var(--color-border); }
@media (min-width:1100px) { ${WS} .conv-top { margin-inline:calc(-1 * var(--space-24)); padding-inline:var(--space-24); } }
${WS} .face-link, ${WS} .msg-face { position:relative; }
.ok-dot { position:absolute; inset-inline-end:-1px; inset-block-end:-1px; inline-size:10px; block-size:10px; border-radius:var(--radius-chip);
  background:var(--color-ok); box-shadow:0 0 0 2px var(--color-surface); }
${WS} .cu-lang { display:inline-flex; align-items:center; gap:var(--space-4); inline-size:max-content; max-inline-size:100%; min-block-size:20px; margin:0; padding:0 var(--space-8);
  border-radius:var(--radius-chip); background:var(--color-rail-top); color:var(--color-ink-secondary); font-size:var(--font-size-caption); font-weight:500; line-height:1.3; white-space:nowrap; }
${WS} .cu-lang .mi { flex:none; inline-size:12px; block-size:12px; color:var(--color-cue); }
@media (min-width:721px) {
  ${WS} .conv-top > .catchup { display:grid; grid-template-columns:auto auto minmax(0, 1fr); grid-template-areas:"face who state" "face lang state"; align-items:center; column-gap:var(--space-12); row-gap:var(--space-4); }
  ${WS} .conv-top > .catchup.bare { grid-template-columns:auto minmax(0, 1fr); grid-template-areas:"who state" "lang state"; }
  ${WS} .conv-top > .catchup > .face-link { grid-area:face; }
  ${WS} .conv-top > .catchup .face-l { inline-size:36px; block-size:36px; }
  ${WS} .conv-top { align-items:center; }
  ${WS} .conv-top > .catchup > h1.who { grid-area:who; min-inline-size:0; line-height:1.25; }
  ${WS} .conv-top > .catchup:not(:has(> .cu-lang)) > h1.who { grid-row:1 / span 2; }
  ${WS} .conv-top > .catchup > .cu-lang { grid-area:lang; }
  ${WS} .conv-top > .catchup > .cu-line { grid-area:state; justify-self:stretch; inline-size:auto; max-inline-size:none; min-inline-size:0; margin:0; padding-inline:var(--space-8); }
  ${WS} .conv-top > .catchup .cu-state { flex-wrap:nowrap; max-inline-size:100%; margin:0; white-space:nowrap; }
  ${WS} .conv-top > .catchup .cu-story { min-inline-size:0; }
}
@media (max-width:720px) { ${WS} .catchup > .cu-lang { grid-column:2; } }
/* Jury fix C9 — whose it is (the name opens the hand-over) and who else has it open, at the head's end. */
${WS} .cu-who { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); margin:0; }
${WS} .conv-more-menu > .conv-assign { display:flex; flex-direction:column; align-items:flex-end; gap:var(--space-8); margin:0 0 var(--space-8);
  padding-block-end:var(--space-8); border-block-end:1px solid var(--color-border); }
${WS} .conv-more-menu > .conv-assign > :is(.conv-menu-h, .cu-assignee, select) { align-self:stretch; }
${WS} .conv-more-menu .cu-assignee { margin:0; padding:0 var(--space-12); font-size:var(--font-size-small); color:var(--color-ink); }
${WS} .conv-more-menu > .conv-assign select { flex:none; inline-size:100%; block-size:44px; box-sizing:border-box; }
${WS} .conv-more-menu > .conv-assign > .btn { align-self:stretch; }
${WS} .cu-viewing { display:inline-flex; align-items:center; gap:var(--space-4); margin:0; color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
${WS} .cu-viewing[hidden] { display:none; }
${WS} .ok-viewing { flex:none; inline-size:8px; block-size:8px; border-radius:var(--radius-chip); background:var(--color-ok); }
@media (min-width:721px) {
  ${WS} .conv-top > .catchup:has(> .cu-who) { grid-template-columns:auto auto minmax(0, 1fr) auto; grid-template-areas:"face who state assign" "face lang state assign"; }
  ${WS} .conv-top > .catchup.bare:has(> .cu-who) { grid-template-columns:auto minmax(0, 1fr) auto; grid-template-areas:"who state assign" "lang state assign"; }
  ${WS} .conv-top > .catchup > .cu-who { grid-area:assign; justify-content:end; }
}
/* A narrow head (Copilot open beside it): the state takes its own row under the name, so nothing is cut. */
@container (inline-size < 900px) {
  ${WS} .conv-top > .catchup:has(> .cu-who) { grid-template-columns:auto minmax(0, 1fr) auto; grid-template-areas:"face who assign" "face lang assign" "face state state"; }
  ${WS} .conv-top > .catchup.bare:has(> .cu-who) { grid-template-columns:minmax(0, 1fr) auto; grid-template-areas:"who assign" "lang assign" "state state"; }
  ${WS} .conv-top > .catchup:has(> .cu-who) > .cu-line { padding-inline:0; margin-block-start:var(--space-4); }
}
/* The owner, 2026-12-09 ("the 'you're handling this' at the top is not aligned with everything and 'gone quiet' just sits in
   the middle"): the face, the name, who holds it and the head's buttons share ONE line, and where things stand
   starts beside or under the name, never centred. */
@media (min-width:721px) {
  ${WS} .conv-top > .catchup:has(> .cu-who) > .cu-line, ${WS} .conv-top > .catchup:has(> .cu-who) > .cu-line > .cu-state { justify-content:flex-start; }
  ${WS} .conv-top:has(> .catchup > .cu-who) .conversation-actions { align-self:start; }
  @container (inline-size < 900px) { ${WS} .conv-top > .catchup:has(> .cu-who) > .face-link { align-self:start; } }
}
/* Jury fix F7 (2026-12-07) — a phone's head in two rows, not five (it stood 269 px tall over a 390 px screen):
   the way back, Done and snooze, Copilot and More in the first; the face, the name, where things stand and
   who holds it in the second. The way back gives way first: its word ends in an ellipsis where a language's words
   are long. Below 360 px, or when the conversation is set aside (its words are long), Done keeps a row of its own. */
@media (max-width:720px) {
  ${WS} .conv-top { padding-block-end:var(--space-8); }
  ${WS} .conv-top .dhead { display:grid; grid-template-columns:minmax(0, 1fr) auto auto auto; grid-template-areas:"back aside cp more" "live live live live";
    align-items:center; column-gap:var(--space-4); row-gap:0; margin-block-end:var(--space-8); }
  ${WS} .conv-top .dhead > .back { grid-area:back; display:block; justify-self:start; max-inline-size:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; line-height:44px; margin:0; }
  ${WS} .conv-top .dhead > .back > .go { vertical-align:middle; }
  ${WS} .conv-top .dhead > .live { grid-area:live; }
  ${WS} .conv-top .conversation-actions > .conv-setaside { grid-area:aside; margin:0; }
  ${WS} .conv-top .conversation-actions > .cp-open { grid-area:cp; }
  ${WS} .conv-top .conversation-actions > .conv-more { grid-area:more; }
  ${WS} .conv-top .conv-setaside .btn.conv-done { padding-inline:var(--space-12) var(--space-8); }
  ${WS} .conv-top:has(.conv-setaside.is-aside) .dhead { grid-template-columns:minmax(0, 1fr) auto auto; grid-template-areas:"back cp more" "aside aside aside" "live live live"; }
  ${WS} .conv-top:has(.conv-setaside.is-aside) .conversation-actions > .conv-setaside { justify-self:start; max-inline-size:100%; }
  ${WS} .conv-top > .catchup { display:grid; grid-template-columns:auto minmax(0, 1fr) auto; grid-template-areas:"face who assign" "face lang assign" "face state assign";
    align-items:center; column-gap:var(--space-12); row-gap:var(--space-4); }
  ${WS} .conv-top > .catchup.bare { grid-template-columns:minmax(0, 1fr) auto; grid-template-areas:"who assign" "lang assign" "state assign"; }
  ${WS} .conv-top > .catchup > .face-link { grid-area:face; align-self:center; }
  ${WS} .conv-top > .catchup > h1.who { grid-area:who; min-inline-size:0; line-height:1.3; }
  ${WS} .conv-top > .catchup > .cu-lang { grid-area:lang; grid-column:auto; margin-block-start:var(--space-4); }
  ${WS} .conv-top > .catchup > .cu-line { grid-area:state; justify-self:start; inline-size:auto; max-inline-size:100%; min-inline-size:0; margin:var(--space-4) 0 0; padding:0; text-align:start; }
  ${WS} .conv-top > .catchup .cu-state { justify-content:flex-start; flex-wrap:nowrap; margin:0; white-space:nowrap; }
  ${WS} .conv-top > .catchup > .cu-who { grid-area:assign; justify-content:end; margin:0; }
  ${WS} .conv-assign :is(select, .btn) { min-block-size:44px; }
  /* The snooze menu hangs from the head's row, as wide as it, like More's: hung from the clock it was 36 px wide. */
  ${WS} .conv-top .conv-setaside, ${WS} .conv-top .conv-snooze { position:static; }
}
@media (max-width:359px) {
  ${WS} .conv-top > .catchup { grid-template-areas:"face who assign" "face lang lang" "face state state"; }
  ${WS} .conv-top > .catchup.bare { grid-template-areas:"who assign" "lang lang" "state state"; }
  ${WS} .conv-top .dhead { grid-template-columns:minmax(0, 1fr) auto auto; grid-template-areas:"back cp more" "aside aside aside" "live live live"; }
  ${WS} .conv-top .conversation-actions > .conv-setaside { justify-self:start; }
}
/* A narrow head (Copilot open beside it): who holds it is said whole; who spoke last is the thread's own last bubble. */
@container (inline-size < 760px) { ${WS} .conv-top > .catchup .cu-state:has(> .pill) > .cu-story { display:none; } }

/* 3 · A bubble carries its time; who spoke stands beside their run's last bubble. */
${WS} .timeline .msg { display:grid; column-gap:var(--space-8); align-items:end; max-inline-size:min(80%, 620px); }
${WS} .timeline .msg.inbound { grid-template-columns:24px minmax(0, auto); justify-content:start; }
${WS} .timeline .msg.outbound { grid-template-columns:minmax(0, auto) 24px; justify-content:end; }
${WS} .msg > .msg-face { grid-row:1 / span 4; align-self:end; inline-size:24px; block-size:24px; }
${WS} .msg.inbound > .msg-face { grid-column:1; }
${WS} .msg.outbound > .msg-face { grid-column:2; }
${WS} .msg.inbound > :not(.msg-face, .msg-by) { grid-column:2; }
${WS} .msg.outbound > :not(.msg-face, .msg-by) { grid-column:1; }
${WS} .msg > .bubble { justify-self:stretch; min-inline-size:0; }
${WS} .msg-face .face { inline-size:24px; block-size:24px; }
${WS} .msg-face.is-as .face { background:var(--color-voice-assistant); color:var(--color-cue); }
${WS} .msg-face.is-me .face { background:var(--color-ink); color:var(--color-surface); }
${WS} .msg-face .fi { inline-size:14px; block-size:14px; }
/* The owner, 2026-12-01: beside what Nomi sent stands Nomi's own seal, whole and square, on no ground: "just the
   square seal next to it". */
${WS} .msg-face.is-as .msg-seal, ${WS} .msg-face.is-as .msg-seal > .cm-pic { display:block; inline-size:24px; block-size:24px; }
${WS} .msg-face .ok-dot { inline-size:8px; block-size:8px; }
${WS} .msg:not(.mid):not(:has(> .note)) > .bubble { padding-block-end:calc(var(--space-4) + 22px); }
${WS} .msg:not(.mid):not(:has(> .note)) > .ts { position:relative; inset-block-start:calc(-1 * var(--space-8)); margin-block-start:calc(-1 * var(--space-24)); padding-inline:var(--space-12); block-size:16px; line-height:16px; white-space:nowrap; pointer-events:none; text-align:end; }
${WS} .msg.outbound:has(> .bubble:not(.by-as, .sent-photo)) > .ts { color:color-mix(in srgb, var(--color-surface) 76%, transparent); }
${WS} .rcpt.is-seen { color:var(--color-cue); font-weight:600; }
${WS} .msg.outbound:has(> .bubble:not(.by-as, .sent-photo)) .rcpt.is-seen { color:var(--color-rail-bottom); }

/* 4 · An order named in a message. */
.ref-chip { display:inline-flex; align-items:center; gap:var(--space-4); vertical-align:baseline; padding:0 var(--space-8); border-radius:var(--radius-control);
  background:var(--color-surface); color:var(--color-cue); font-weight:600; font-variant-numeric:tabular-nums; line-height:1.5; text-decoration:none; white-space:nowrap;
  box-shadow:inset 0 0 0 1px var(--color-rail-bottom); }
.ref-chip .rc-logo { flex:none; }
a.ref-chip:hover { background:var(--color-rail-top); }
a.ref-chip:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }

/* 5 · Copilot's answer in parts; what to ask next in one box. */
.copilot-panel .cp-answer { margin-block:var(--space-16) var(--space-8); padding:0; background:none; box-shadow:none; }
.copilot-panel .cp-answer > h3.cp-attribution { margin:0 0 var(--space-8); font-size:var(--font-size-base); font-weight:600; color:var(--color-ink); }
.copilot-panel .cp-answer > p, .copilot-panel .cp-answer > p:last-child { margin:0 0 var(--space-8); font-size:var(--font-size-small); line-height:1.55; }
.copilot-panel .cp-sources { margin-block:var(--space-8); padding:var(--space-4) var(--space-12); border-radius:var(--radius-panel); background:var(--color-paper); }
.copilot-panel .cp-sources > h3 { margin:var(--space-8) 0 0; font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
.copilot-panel .cp-sources .cp-fact:last-child { border-block-end:0; }
.copilot-panel .cp-fact > summary { display:grid; grid-template-columns:minmax(0, 1fr); gap:0; min-block-size:0; padding-block:var(--space-8); color:var(--color-ink-secondary); font-size:var(--font-size-caption); line-height:1.45; list-style:none; }
.copilot-panel .cp-fact > summary > bdi { color:var(--color-ink); font-size:var(--font-size-small); }
.copilot-panel .cp-fact > summary::-webkit-details-marker { display:none; }
.copilot-panel .cp-fact > summary::before { content:none; }
.copilot-panel .cp-fact > summary:hover, .copilot-panel .cp-fact[open] > summary { color:var(--color-cue); }
.copilot-panel .cp-fact > :not(summary) { font-size:var(--font-size-caption); }
.copilot-panel .cp-suggestion > h3 { margin:var(--space-16) 0 var(--space-8); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
/* H1 (jury fix) — a workspace answer's lines, where they come from, "Add to reply"; H3 — what it cost. */
.copilot-panel .cp-lines { margin:0 0 var(--space-8); padding-inline-start:var(--space-16); font-size:var(--font-size-small); line-height:1.5; }
.copilot-panel .cp-from { margin-block:var(--space-8); padding:var(--space-4) var(--space-12); border-radius:var(--radius-panel); background:var(--color-paper); }
.copilot-panel .cp-from > h3 { margin:var(--space-8) 0 var(--space-4); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
.copilot-panel .cp-from ul { margin:0 0 var(--space-8); padding:0; list-style:none; font-size:var(--font-size-caption); }
.copilot-panel .cp-insert { margin-block:var(--space-8); }
.cp-cost { margin-block:var(--space-8) 0; font-size:var(--font-size-caption); }
.copilot-panel .cp-suggestion blockquote { margin-block:0 var(--space-8); font-size:var(--font-size-small); line-height:1.5; }
.copilot-panel .cp-follow { padding:var(--space-4); border-radius:var(--radius-panel); background:var(--color-surface);
  box-shadow:0 0 0 1px var(--color-rail-bottom), 0 10px 24px -16px var(--color-rail-shadow); }
.copilot-panel .cp-follow > h3 { margin:0; padding:var(--space-8) var(--space-12) var(--space-4); font-size:var(--font-size-small); font-weight:500; color:var(--color-ink-secondary); }
.copilot-panel .cp-follow .cp-prompts { flex-direction:column; flex-wrap:nowrap; align-items:stretch; gap:var(--space-4); margin:0; }
.copilot-panel .cp-follow .cp-prompts .btn.cp-prompt { inline-size:100%; min-block-size:40px; justify-content:flex-start; gap:var(--space-12); padding:var(--space-4) var(--space-8);
  border:0; border-radius:var(--radius-card); background:transparent; box-shadow:none; font-size:var(--font-size-small); font-weight:500; text-align:start; }
.copilot-panel .cp-follow .cp-prompts .btn.cp-prompt:not(:disabled):hover { background:var(--color-rail-top); box-shadow:none; }
.cp-n { flex:none; display:grid; place-items:center; inline-size:24px; block-size:24px; border-radius:var(--radius-control); background:var(--color-surface); color:var(--color-ink-secondary);
  font-size:var(--font-size-caption); font-weight:600; font-variant-numeric:tabular-nums; box-shadow:${LIFT}; }
.copilot-panel .cp-follow .cp-prompt:not(:disabled):hover .cp-n { color:var(--color-cue); }
.copilot-panel .cp-ask .cp-question { margin:var(--space-12) 0 0; }
/* The owner, 2026-12-01: once something is asked the starting cards go ("that's how it works in all of the others"),
   and the box keeps one place and one height whatever is in it. */
[data-copilot-slot][aria-busy="true"] .cp-follow { display:none; }
/* The owner, 2026-12-01 (after Intercom's box): one line, with Ask at its end; it grows upward with what is
   typed and no further than a few lines. Where a browser cannot size a field by its words, it is two lines. */
.owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare) { min-block-size:44px; max-block-size:200px; padding:var(--space-12) var(--space-12); padding-inline-end:calc(var(--space-48) + var(--space-24));
  line-height:20px; overflow-y:auto; field-sizing:content; contain:inline-size; }
.owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare)::placeholder { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.owner-shell .cp-composer .btn.cp-send { inset-block-end:var(--space-4); inset-inline-end:var(--space-4); min-block-size:36px; }
/* The pane's width is the pane's, never its widest word's. */
.conversation-tools .copilot-panel { box-sizing:border-box; inline-size:100%; min-inline-size:0; margin-inline:0; }
${WS} > .conversation-tools { overflow-x:clip; }
@supports not (field-sizing:content) { .owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare) { min-block-size:64px; } }

/* 6 · The owner's reply box: one card, its bar at the foot. */
${WS} .replyform > .reply-to { margin:0; font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
@media (max-width:720px) { ${WS} .replyform > .reply-to { display:none; } }
@media (min-width:721px) {
  ${WS} .replyform { display:grid; grid-template-columns:minmax(0, 1fr) auto; align-items:center; gap:var(--space-8) var(--space-12); padding:var(--space-12) var(--space-12) var(--space-8) var(--space-16);
    border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:0 0 0 1px var(--color-control-line); }
  ${WS} .replyform > :is(.reply-to, p) { grid-column:1 / -1; }
  ${WS} .replyform > .answer { display:contents; }
  .owner-shell .layout .conversation-workspace .replyform .answer > textarea { grid-column:1 / -1; grid-row:3; inline-size:100%; max-inline-size:none; min-block-size:56px; margin:0; padding:var(--space-4) 0;
    border:0; border-radius:0; background:transparent; box-shadow:none; outline:0; resize:none; }
  ${WS} .replyform > .reply-tools { grid-column:1; grid-row:4; min-inline-size:0; gap:var(--space-8); }
  ${WS} .replyform > .reply-tools .btn, ${WS} .replyform > .reply-tools select { min-block-size:32px; padding-block:0; border-radius:var(--radius-chip); font-size:var(--font-size-caption); }
  ${WS} .replyform > .reply-tools .saved-pick { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); }
  ${WS} .replyform > .reply-tools .caption { font-size:var(--font-size-caption); }
  ${WS} .replyform .answer > .btn { grid-column:2; grid-row:4; min-block-size:36px; padding-inline:var(--space-16); border-radius:var(--radius-chip); }
}

/* 7 · The owner, 2026-12-01. The thread's scroll bar stands at the window's own edge, thinner, so it covers nothing
   (it stood inside the column's padding, over the faces). Every scroller of the page wears the same bar. */
${WS} :is(.listpane, .conv-thread, .conv-acts, .conversation-tools), ${WS} > :is(.listpane, .conversation-tools) { scrollbar-width:thin; scrollbar-color:var(--color-ink-secondary) transparent; }
@media (min-width:1100px) and (min-height:640px) {
  ${WS} .conv-thread, ${WS} .conv-acts { margin-inline-end:calc(-1 * var(--space-24)); padding-inline-end:var(--space-16); scrollbar-gutter:stable; }
}

/* A blocked action stays readable without the active fill. */
.owner-shell .layout main #approve button:disabled[aria-describedby="send-off"],
.owner-shell .layout main #reply-form button:disabled[aria-describedby="reply-off"] {
  background:var(--color-sand); color:var(--color-ink-secondary); border-color:var(--color-border); box-shadow:none; cursor:not-allowed; opacity:1;
}
.owner-shell #approve button.needs:disabled::before, .owner-shell #approve button.needs:disabled::after { display:none; }
/* Keep the menu named at every width. */
${WS} .conv-top .conversation-actions .conv-more > summary { justify-content:center; min-block-size:36px; padding-inline:var(--space-8); }
${WS} .conv-top .conversation-actions .conv-more > summary::before { display:none; }
${WS} .conv-top .conversation-actions .conv-more-name { font-size:var(--font-size-small); }
${WS} .replyform .answer > #reply-off { grid-column:1 / -1; margin:0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
@media (min-width:721px) {
  ${WS} .replyform .answer > #reply-off { grid-row:2; }
}
@media (min-width:1100px) {
  ${WS} .conv-top .cp-open-name { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
}
${WS} .conv-top .conversation-actions > .cp-open { order:5; position:relative; justify-content:center; inline-size:36px; block-size:36px; min-block-size:36px; padding:0; gap:0;
  border-radius:var(--radius-control); background:transparent; box-shadow:none; color:var(--color-ink-secondary); }
${WS} .conv-top .conversation-actions > .cp-open:hover { background:var(--color-rail-top); color:var(--color-ink); transform:none; }
${WS} .cp-door { position:relative; box-sizing:border-box; display:block; inline-size:18px; block-size:14px; border:1.5px solid currentColor; border-radius:calc(var(--radius-control) / 2);
  background:linear-gradient(to left, transparent 5px, currentColor 5px, currentColor 6.5px, transparent 6.5px); }
[dir="rtl"] ${WS} .cp-door { background:linear-gradient(to right, transparent 5px, currentColor 5px, currentColor 6.5px, transparent 6.5px); }
${WS} .cp-door > .cp-orb { position:absolute; inset-block-start:-5px; inset-inline-end:-5px; inline-size:9px; block-size:9px; box-shadow:0 0 0 2px var(--color-surface); }
${WS} .conv-top .conversation-actions > .cp-open:hover .cp-door { background:linear-gradient(to left, var(--color-cue) 5px, transparent 5px); border-color:var(--color-cue); }
[dir="rtl"] ${WS} .conv-top .conversation-actions > .cp-open:hover .cp-door { background:linear-gradient(to right, var(--color-cue) 5px, transparent 5px); }
@media (max-width:1099px) { ${WS} .conv-top .conversation-actions > .cp-open { order:2; inline-size:44px; block-size:44px; } ${WS} .conv-top .conv-more > summary { min-block-size:44px; } }

/* Copilot closes by leaving: it keeps its own width and slides off the window's edge while the conversation grows
   into its place, so nothing in it is redrawn narrower on the way ("it's just shrinking … in a smooth way. Nothing gets
   mixed up together"). The pane is always in the row here; shut, it is past the edge, unseen and out of reach. */
@media (min-width:1300px) and (min-height:640px) {
  .owner-shell .layout:has(.conversation-workspace > .conversation-tools) > .content { background:transparent; }
  ${WS}:has(> .conversation-tools) { min-block-size:0; background:transparent; grid-template-columns:300px minmax(0, 1fr) auto; }
  ${WS}:has(> .conversation-tools) > .conv { border-start-end-radius:var(--radius-panel); border-end-end-radius:var(--radius-panel); overflow:clip; }
  ${WS} > .conversation-tools, [dir="rtl"] ${WS} > .conversation-tools { display:flex; flex-direction:column; box-sizing:border-box; inline-size:340px; margin-inline-start:var(--space-8); border:0; border-radius:var(--radius-panel);
    background:transparent; box-shadow:none; }
  ${WS} > .conversation-tools .copilot-panel .cp-ask { background:transparent; }
  ${WS} > .conversation-tools .copilot-panel .cp-sources { background:var(--color-surface); }
  ${WS}:not([data-tool-open]) > .conversation-tools { margin-inline-end:calc(-340px - var(--space-8)); opacity:0; visibility:hidden; }
}
/* The owner, 2026-12-15: Copilot's box says its whole question ("Ask about this customer", and the longer French and
   Spanish) where the screen has room for it; below 1440 the conversation's head keeps the room instead. */
@media (min-width:1440px) and (min-height:640px) {
  ${WS}[data-tool-open] { grid-template-columns:300px minmax(0, 1fr) calc(376px + var(--space-8)); }
  ${WS} > .conversation-tools, [dir="rtl"] ${WS} > .conversation-tools { inline-size:376px; }
  ${WS}:not([data-tool-open]) > .conversation-tools { margin-inline-end:calc(-376px - var(--space-8)); }
}

/* 8 · Set aside, and the team's notes (0245; the owner, 2026-12-01). Snooze and Done stand in the head as words; a note
   is a slip of paper between the messages, ruled with dashes: it was never sent. */
${WS} .conv-setaside { display:inline-flex; align-items:stretch; block-size:36px; margin:0; border:1px solid var(--color-control-line); border-radius:var(--radius-chip); background:var(--color-surface); }
${WS} .conv-setaside > form { display:flex; margin:0; }
${WS} .conv-setaside .btn.conv-done { min-block-size:0; padding-inline:var(--space-16) var(--space-12); border:0; background:transparent; box-shadow:none;
  font-size:var(--font-size-small); font-weight:600; color:var(--color-ink); white-space:nowrap; }
${WS} .conv-setaside .btn.conv-done:hover { background:transparent; box-shadow:none; color:var(--color-cue); transform:none; }
${WS} .conv-snooze { position:relative; display:block; block-size:34px; }
${WS} .conv-snooze > summary { display:inline-flex; align-items:center; justify-content:center; box-sizing:border-box; inline-size:36px; block-size:34px; min-block-size:0; margin:0; padding:0; padding-inline-end:var(--space-4); border-inline-start:1px solid var(--color-control-line);
  color:var(--color-ink-secondary); cursor:pointer; list-style:none; }
${WS} .conv-snooze > summary::-webkit-details-marker, ${WS} .conv-snooze > summary::before { display:none; }
${WS} .conv-snooze[open] > summary, ${WS} .conv-snooze > summary:hover { color:var(--color-cue); }
/* A clock, drawn: a ring and two hands. */
${WS} .conv-clock { box-sizing:border-box; inline-size:16px; block-size:16px; border:1.5px solid currentColor; border-radius:var(--radius-chip);
  background:linear-gradient(currentColor, currentColor) 5.75px 2px / 1.5px 5px no-repeat, linear-gradient(currentColor, currentColor) 5.75px 5.75px / 4.5px 1.5px no-repeat; }
${WS} .conv-snooze > .conv-more-menu { display:flex; flex-direction:column; gap:var(--space-4); margin:0; }
${WS} .conv-menu-h { margin:0; padding:var(--space-4) var(--space-12); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
${WS} .conv-setaside.is-aside { align-items:center; padding-inline-start:var(--space-12); }
${WS} .conv-setaside.is-aside .btn.conv-done { padding-inline:var(--space-12); color:var(--color-cue); }
/* The head's end reads as two things: what to do with the conversation, then a tight row of three small doors. */
@media (min-width:1100px) {
  ${WS} .conv-top .conversation-actions { gap:var(--space-4); flex-wrap:nowrap; }
  ${WS} .conv-top .conversation-actions > .conv-setaside { margin-inline-end:var(--space-12); }
}
${WS} .conv-aside { font-size:var(--font-size-small); color:var(--color-ink-secondary); white-space:nowrap; }
/* Set aside, who holds it is the lesser fact: in a narrow head the words about the shelf stand alone. */
@container (inline-size < 900px) { ${WS} .conv-top:has(.conv-setaside.is-aside) > .catchup .cu-line { display:none; } }
@media (max-width:1099px) { ${WS} .conv-top .conversation-actions > .conv-setaside { order:4; } }
${WS} .thread-note { inline-size:fit-content; max-inline-size:min(80%, 620px); margin:var(--space-8) auto; padding:var(--space-8) var(--space-12);
  border:1px dashed var(--color-border); border-radius:var(--radius-card); background:var(--color-sand); }
${WS} .thread-note .tn-by { margin:0 0 var(--space-4); font-size:var(--font-size-caption); font-weight:600; color:var(--color-ink-secondary); }
${WS} .thread-note .tn-text { font-size:var(--font-size-small); line-height:1.45; white-space:pre-wrap; overflow-wrap:anywhere; }
/* Rule 155: the team's note is kept in the head's More menu, under its own small heading. */
${WS} .conv-more-menu > .conv-note { display:flex; flex-direction:column; align-items:flex-end; gap:var(--space-8); margin:0; }
${WS} .conv-more-menu > .conv-note > .conv-menu-h { align-self:stretch; }
${WS} .conv-note textarea { inline-size:100%; box-sizing:border-box; }

/* The owner, 2026-12-01: "this orbit, I'm not comfortable with it. Just delete it from the Copilot." Copilot is its name
   alone: no orb beside the title, an answer's heading, or on the button that opens it. */
.owner-shell .cp-orb { display:none; }

/* Rule 155: the button that gives it back now is small, at the end of the box's first line, before its menu; the tick for after this reply is in the menu. */
${WS} .replyform > .btn.reply-resume { grid-column:1 / -1; grid-row:1; justify-self:end; align-self:center; margin:0; margin-inline-end:calc(36px + var(--space-8)); min-block-size:28px; padding:0 var(--space-12);
  font-size:var(--font-size-caption); background:var(--color-surface); color:var(--color-ink); border:1px solid var(--color-border); border-radius:var(--radius-chip); }
${WS} .replyform > .btn.reply-resume:hover { background:var(--color-sand); }
${WS} .replyform:has(> .reply-resume) > .reply-to { grid-row:1; align-self:center; }
@media (min-width:721px) { ${WS} .card.takeover.owner:has(.reply-resume) > .reply-more { inset-block-start:var(--space-8); } }
/* A phone, with no box and no band (rule 155): the page still fills the screen, and the bar with Hand to me stands at its foot. */
@media (max-width:720px) {
  ${WS} > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) { display:flex; flex-direction:column; min-block-size:100dvh; }
  ${WS} > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) > .conv-thread { flex:1 1 auto; }
  ${WS} > .conv:has(> .conv-acts:not([data-band]) > .takeover.dock) > .conv-acts { padding-block-end:var(--space-16); }
}
/* A phone: the box's first line holds no words, so the button starts it, as tall as a thumb needs. */
@media (max-width:720px) { ${WS} .replyform > .btn.reply-resume { align-self:flex-start; margin-inline-end:0; min-block-size:36px; font-size:var(--font-size-small); } }
${WS} .rm-menu > .handback { display:flex; align-items:center; gap:var(--space-8); min-block-size:var(--control-touch); margin:0; color:var(--color-ink-secondary); }
${WS} .rm-menu > .handback input { inline-size:18px; block-size:18px; margin:0; accent-color:var(--color-accent); }
@media (min-width:721px) { ${WS} .conv-acts .card.takeover.owner > .replyform:not(:focus-within) { box-shadow:0 0 0 1px var(--color-border); } }

/* 9 · The head, redrawn (the owner, 2026-12-11: "it looks so outdated, and at the same time it just feels empty … useful,
   and looks good"). The face wears its channel's mark; under the name, ONE row of small facts, each with its own mark:
   where things stand (a dot in its colour), where the customer is, how long their channel still takes a reply, the
   language they write in. The tools stand at the row's end, Done in the ink. */
${WS} .catchup > .face-link { align-self:start; }
/* On the face's lower corner (the owner, 2026-12-11: icons "breaking"): the face stands at the top of its two rows, so the mark
   does too, moved (not pushed) down by the face less the mark, plus a little over its edge. */
${WS} .catchup > .cu-ch { grid-area:face; align-self:start; justify-self:end; position:relative; inset-block-start:26px; inset-inline-end:-4px; z-index:1; display:grid; place-items:center; box-sizing:border-box;
  inline-size:18px; block-size:18px; border-radius:var(--radius-chip); background:var(--color-surface);
  box-shadow:0 0 0 2px var(--color-surface); color:var(--color-ink-secondary); pointer-events:none; }
${WS} .catchup > .cu-ch .cu-ch-i { display:block; inline-size:12px; block-size:12px; }
${WS} .catchup:has(> .cu-ch) .ok-dot { inset-block-end:auto; inset-block-start:-1px; }
${WS} .catchup > .cu-line { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-start; gap:var(--space-4) var(--space-8); color:var(--color-ink-secondary); font-size:var(--font-size-caption); line-height:1.4; }
${WS} .catchup > .cu-line > .cu-state { display:inline-flex; align-items:center; justify-content:flex-start; flex:0 1 auto; inline-size:auto; gap:var(--space-8); min-inline-size:0; margin:0; font-size:var(--font-size-caption); }
${WS} .catchup > .cu-line > .cu-state::before { content:""; flex:none; inline-size:8px; block-size:8px; border-radius:var(--radius-chip); background:var(--color-control-line); }
${WS} .catchup > .cu-line > .cu-state:has(> .pill)::before { display:none; }
${WS} .catchup > .cu-line:is([data-play="quoted"]) > .cu-state::before { background:var(--color-quiet); }
${WS} .catchup > .cu-line:is([data-play="ordered"], [data-play="talking"]) > .cu-state::before { background:var(--color-ink); }
${WS} .catchup > .cu-line > .cu-state .cu-story { min-inline-size:0; overflow:hidden; text-overflow:ellipsis; color:var(--color-ink-secondary); }
${WS} .catchup > .cu-line > .cu-state .cu-story b { font-weight:600; color:var(--color-ink); }
${WS} .catchup > .cu-line > :is(.cu-fact, .cu-lang) { display:inline-flex; align-items:center; gap:var(--space-4); min-block-size:0; margin:0; padding:var(--space-4) var(--space-8); border-radius:var(--radius-chip); background:var(--color-sand); line-height:1.2;
  color:var(--color-ink-secondary); font-size:var(--font-size-caption); font-weight:400; white-space:nowrap; }
${WS} .catchup > .cu-line > :is(.cu-fact, .cu-lang) .mi { flex:none; inline-size:14px; block-size:14px; color:var(--color-ink-secondary); }
${WS} .catchup > .cu-line > .cu-fact.soon, ${WS} .catchup > .cu-line > .cu-fact.soon .mi { color:var(--color-ink); font-weight:600; }
@media (min-width:721px) {
  ${WS} .conv-top { align-items:center; }
  ${WS} .conv-top > .catchup, ${WS} .conv-top > .catchup:has(> .cu-who) { grid-template-columns:auto minmax(0, 1fr) auto; grid-template-areas:"face who assign" "face state assign"; column-gap:var(--space-12); row-gap:var(--space-4); }
  ${WS} .conv-top > .catchup.bare, ${WS} .conv-top > .catchup.bare:has(> .cu-who) { grid-template-columns:minmax(0, 1fr) auto; grid-template-areas:"who assign" "state assign"; }
  ${WS} .conv-top > .catchup .face-l { inline-size:40px; block-size:40px; font-size:var(--font-size-base); font-weight:600; }
  ${WS} .conv-top > .catchup > h1.who, ${WS} .conv-top > .catchup:not(:has(> .cu-lang)) > h1.who { grid-area:who; align-self:end; font-size:var(--font-size-title); font-weight:600; line-height:1.2; letter-spacing:-0.01em; }
  ${WS} .conv-top > .catchup:not(:has(> .cu-line)) > h1.who { grid-row:1 / span 2; align-self:center; }
  ${WS} .conv-top > .catchup > .cu-line, ${WS} .conv-top > .catchup:has(> .cu-who) > .cu-line { grid-area:state; align-self:start; justify-self:stretch; margin:0; padding:0; }
  ${WS} .conv-top > .catchup > .cu-line > .cu-state { white-space:nowrap; }
}
/* The owner's second reference (2026-12-11): Snooze, a soft sand button with its word; Done, the one dark button;
   More, a soft square. Two buttons, not one split pill. */
${WS} .conv-top .conv-setaside:not(.is-aside) { gap:var(--space-8); border:0; background:transparent; }
${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze { block-size:36px; }
${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze > summary { inline-size:auto; block-size:36px; gap:var(--space-4); padding-inline:var(--space-12) var(--space-16); border:0; border-radius:var(--radius-chip);
  background:var(--color-sand); color:var(--color-ink); font-size:var(--font-size-small); font-weight:600; white-space:nowrap; }
${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze > summary:hover, ${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze[open] > summary { background:var(--color-control-line); color:var(--color-ink); }
${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze > summary .mi, ${WS} .conv-top .conv-setaside:not(.is-aside) .btn.conv-done .mi { inline-size:18px; block-size:18px; margin:0; }
${WS} .conv-top .conv-setaside:not(.is-aside) .btn.conv-done .mi { color:var(--color-surface); stroke:currentColor; }
${WS} .conv-top .conv-setaside:not(.is-aside) .btn.conv-done { display:inline-flex; align-items:center; gap:var(--space-4); block-size:36px; padding-inline:var(--space-12) var(--space-16); border-radius:var(--radius-chip);
  background:var(--color-ink); color:var(--color-surface); }
${WS} .conv-top .conv-setaside:not(.is-aside) .btn.conv-done:hover { background:var(--color-ink); color:var(--color-surface); box-shadow:var(--shadow-lift1); }
${WS} .conv-top .conv-more > summary { border:0; border-radius:var(--radius-chip); background:var(--color-sand); }
${WS} .conv-top .conv-more > summary:hover, ${WS} .conv-top .conv-more[open] > summary { background:var(--color-control-line); }
@media (max-width:720px) { ${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze > summary { inline-size:44px; block-size:44px; padding:0; }
  ${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze-w { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
  ${WS} .conv-top .conv-setaside:not(.is-aside) .conv-snooze, ${WS} .conv-top .conv-setaside:not(.is-aside) .btn.conv-done { block-size:44px; } }

/* 10 · The top of the list beside a conversation (the owner, 2026-12-11: "it can be way better … clean"). One line: the
   Inbox's name, and the search behind its mark. Under it, one line: which customers (a pill), and in what order. */
.owner-shell .listpane.il-compact-list > .lp-top { display:flex; flex-wrap:wrap; align-items:center; gap:0 var(--space-8); margin:0 var(--space-12) var(--space-4); }
.owner-shell .listpane.il-compact-list > .lp-top > .lp-h { flex:1 1 auto; min-block-size:40px; margin:0; font-size:var(--font-size-title); font-weight:600; letter-spacing:-0.01em; }
.owner-shell .listpane.il-compact-list > .lp-top > .lp-h a { color:var(--color-ink); text-decoration:none; }
.owner-shell .listpane.il-compact-list .lp-find { display:contents; }
.owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark { list-style:none; display:grid; place-items:center; inline-size:36px; block-size:36px; border-radius:var(--radius-chip); color:var(--color-ink-secondary); cursor:pointer; }
.owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark::-webkit-details-marker { display:none; }
.owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark::before, .owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark::after { content:none; display:none; }
.owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark { min-block-size:0; padding:0; }
.owner-shell .listpane.il-compact-list > .lp-bar .il-view-form select { field-sizing:content; min-inline-size:0; max-inline-size:100%; padding-inline:var(--space-12) var(--space-32); }
.owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark:hover, .owner-shell .listpane.il-compact-list .lp-find[open] > .lp-find-mark { background:var(--color-sand); color:var(--color-ink); }
.owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark .mi { inline-size:20px; block-size:20px; }
.owner-shell .listpane.il-compact-list .lp-find > .search { flex:1 1 100%; margin:var(--space-4) 0 var(--space-8); }
.owner-shell .listpane.il-compact-list > .lp-bar { display:flex; align-items:center; justify-content:space-between; gap:var(--space-8); margin:0 var(--space-12) var(--space-8); }
.owner-shell .listpane.il-compact-list > .lp-bar > .il-views { flex:0 1 auto; min-inline-size:0; }
.owner-shell .listpane.il-compact-list > .lp-bar .il-view-form { margin:0; }
.owner-shell .listpane.il-compact-list > .lp-bar .il-view-form select { inline-size:auto; max-inline-size:100%; min-block-size:36px; padding-block:0; border:1px solid var(--color-border); border-radius:var(--radius-chip);
  background-color:var(--color-surface); color:var(--color-ink); font-size:var(--font-size-small); font-weight:600; }
.owner-shell .listpane.il-compact-list > .lp-bar > .lp-order { display:inline-grid; flex:none; place-items:center; inline-size:36px; min-block-size:36px; padding:0; border:1px solid var(--color-border);
  border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink); font-size:var(--font-size-small); text-decoration:none; white-space:nowrap; }
.owner-shell .listpane.il-compact-list > .lp-bar > .lp-order:hover { background:var(--color-sand); }
.owner-shell .listpane.il-compact-list > .lp-bar > .lp-order .mi { inline-size:18px; block-size:18px; margin:0; color:var(--color-ink-secondary); }
/* Who has each conversation, as small tags under it (the owner, 2026-12-11): calm, one line, the face beside a name. */
/* The row's grid has no place named for them: they start under the name and take a line of their own, short of the door. */
.owner-shell .si-row > .si-who > .si-tags { grid-column:name-start / -2; }
.owner-shell .il-compact-list .si-row > .si-who > .si-tags { grid-column:name-start / -1; }
.owner-shell .si-tags { display:flex; flex-wrap:wrap; gap:var(--space-4); margin-block-start:var(--space-4); min-inline-size:0; }
.owner-shell .si-tags > .si-tag { display:inline-flex; align-items:center; gap:var(--space-4); min-inline-size:0; max-inline-size:100%; box-sizing:border-box;
  block-size:24px; padding-inline:var(--space-8); border-radius:var(--radius-chip); font-size:var(--font-size-caption); font-weight:500; line-height:1;
  color:var(--color-ink); background:var(--color-sand); white-space:nowrap; }
.owner-shell .si-tags > .si-tag > bdi { overflow:hidden; text-overflow:ellipsis; }
.owner-shell .si-tags > .si-tag .mi { inline-size:14px; block-size:14px; margin:0; flex:none; color:currentColor; }
.owner-shell .si-tags > .si-tag.is-nomi { color:var(--color-ink); background:color-mix(in srgb, var(--color-cue) 10%, var(--color-surface)); }
.owner-shell .si-tags > .si-tag.is-nomi { padding-inline-start:var(--space-4); }
.owner-shell .si-tags > .si-tag.is-call { color:var(--color-ink); background:color-mix(in srgb, var(--color-ok) 12%, var(--color-surface)); padding-inline-start:var(--space-4); }
.owner-shell .si-tags > .si-tag.is-call .mi { inline-size:16px; block-size:16px; }
.owner-shell .si-tags > .si-tag.is-open { color:var(--color-ink-secondary); background:transparent; box-shadow:inset 0 0 0 1px var(--color-border); }
.owner-shell .si-tags > .si-tag.is-person { padding-inline-start:var(--space-4); }
.owner-shell .si-tags > .si-tag.is-person > .face { inline-size:18px; block-size:18px; flex:none; font-size:calc(var(--font-size-caption) * 0.7); line-height:18px; }
@media (max-width:720px) { .owner-shell .listpane.il-compact-list .lp-find > .lp-find-mark { inline-size:44px; block-size:44px; } .owner-shell .listpane.il-compact-list > .lp-bar > .lp-order, .owner-shell .listpane.il-compact-list > .lp-bar .il-view-form select { min-block-size:44px; } }

@media (prefers-reduced-motion: no-preference) {
  /* Rule 155: the box arrives when a person has just taken the conversation (the page says so in a notice). */
  ${WS} .conv-acts[data-arrives] .card.takeover.owner { animation:nomi-rise var(--motion-normal) var(--motion-ease) both; }
  .owner-shell .conversation-tools .ct-head > a.back:hover { transform:none; }
  @media (min-width:1300px) and (min-height:640px) {
    .owner-shell [data-tool-moves] .conversation-tools { transition:margin-inline-end var(--motion-normal) var(--motion-ease), opacity var(--motion-normal) var(--motion-ease); }
    .owner-shell [data-tool-moves]:not([data-tool-open]) .conversation-tools { transition:margin-inline-end var(--motion-normal) var(--motion-ease), opacity var(--motion-normal) var(--motion-ease), visibility var(--motion-normal) step-end; }
  }
}

@media (max-width:720px) {
  .owner-shell main .conversation-workspace[data-tool-open]:has(> #conversation-tools) > .conv { display:none; }
  .owner-shell main .conversation-workspace[data-tool-open] > .conversation-tools {
    box-sizing:border-box; block-size:100dvh; min-block-size:0; overflow-y:auto; overscroll-behavior-y:contain;
    padding-block-end:max(var(--space-16), env(safe-area-inset-bottom));
  }
}

${WS} .who-door .cu-details { display:inline-block; font-size:var(--font-size-caption); font-weight:500; color:var(--color-accent); margin-inline-start:var(--space-8); }
${WS} .conv-more-menu .conv-notcustomer { border-block-start:1px solid var(--color-border); padding-block-start:var(--space-12); }
@media (max-width:1099px) {
  .owner-shell .layout main .conversation-workspace .conv-top .conversation-actions > .cp-open { inline-size:auto; padding-inline:var(--space-4); font-size:var(--font-size-small); }
  ${WS} .conv-top .conversation-actions > .cp-open .cp-door { display:none; }
}

.owner-shell .layout .conversation-workspace .conv-top > .catchup > .cu-line[data-play="needs"] .cu-state > .cu-story,
.owner-shell .layout .conversation-workspace .conv-top > .catchup > .cu-line[data-play="expired"] .cu-state > .cu-story { display:inline; }
@media (max-width:720px) {
  .owner-shell .layout .conversation-workspace .conv-top > .catchup > .cu-line:has(.cu-window) { flex-wrap:wrap; white-space:normal; }
  .owner-shell .layout .conversation-workspace .conv-top > .catchup > .cu-line > .cu-fact.cu-window { display:inline-flex; max-inline-size:100%; white-space:normal; }
}

@media (max-width:720px) {
  .owner-shell .layout main .conversation-workspace .conv-top > .catchup { grid-column:1 / -1; grid-row:2; padding-inline-start:var(--space-8); }
  .owner-shell .layout main .conversation-workspace .conv-top > .catchup > h1.who { white-space:normal; overflow-wrap:anywhere; }
  .owner-shell .layout main .conversation-workspace .conv-top > .dhead > .live { grid-row:3; }
  .owner-shell .layout main .conversation-workspace .conv-top .conversation-actions .conv-more > summary { inline-size:auto; padding-inline:var(--space-8); }
  .owner-shell .layout main .conversation-workspace .conv-top > .catchup > .cu-line,
  .owner-shell .layout main .conversation-workspace .conv-top > .catchup > .cu-line > .cu-state { max-inline-size:100%; flex-wrap:wrap; white-space:normal; }
  .owner-shell .layout main .conversation-workspace .conv-top > .catchup > .cu-line .cu-story { white-space:normal; }
}
`;
