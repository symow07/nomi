/**
 * THE CONVERSATION, REDRAWN (the owner, 2026-11-29: "this is the main page … it's crowded, it's not fun, it doesn't
 * look professional"). Linked last, after the controls pass, so it is the page's final word on its look; the layout
 * (which column is where, the phone's band) stays with conversationStyle.ts.
 *
 *   1. The list beside a conversation: no rules between rows; the pointer's row a soft sand, the open one a white tile
 *      with a short brand bar at its start. The name is never underlined under the pointer.
 *   2. The head: who (face and name open their card), one Copilot door, More.
 *   3. Three voices, told apart by their fill: the customer's words on sand, the assistant's on a blush of the brand, a
 *      person's own reply on ink.
 *   4. What happens next: no box round it. While the assistant holds the conversation, one quiet bar with a live dot;
 *      a notice is a soft strip with its dot, its words and why, never a frame.
 *   5. The Copilot pane: its own small orb (not the seal), the three asks as chips, one composer, the answer on a card.
 *
 * Motion lives in the no-preference block at the end, on the shell's own durations and curve.
 */
import { COPILOT_PICTURE_WEBP } from '../../core/owner/copilotPicture.js';

const LIST = '.listpane.il-compact-list';
const WS = '.conversation-workspace';
/** The lift this page draws with: a hairline and a soft blush shadow (the owner theme's own lift is none). */
const LIFT = '0 0 0 1px var(--color-border), 0 6px 20px -10px var(--color-rail-shadow)';

export const CONVERSATION_LOOK_CSS = `
/* 1 · The list. */
${LIST} .sp-rows > li + li { margin-block-start:var(--space-4); }
${LIST} .sp-row, ${LIST} .sp-rows li:first-child .sp-row { border-block:0; }
.owner-shell ${LIST} .si-row { position:relative; margin-inline:var(--space-8); border:0; border-radius:var(--radius-card); background:transparent; }
.owner-shell ${LIST} .si-row .si-door::after { border-radius:var(--radius-card); }
.owner-shell ${LIST} .si-row:hover .sp-rname, .owner-shell ${LIST} .si-row:hover .si-door { text-decoration:none; }
.owner-shell .content ${LIST} .sp-rows > li > .si-row:hover { background:var(--color-sand); }
.owner-shell .content ${LIST} .sp-rows > li > .si-row.is-selected, .owner-shell .content ${LIST} .sp-rows > li > .si-row.is-selected:hover {
  background:var(--color-surface); box-shadow:${LIFT}; }
${LIST} .si-row.is-selected::before { content:""; position:absolute; inset-inline-start:0; inset-block:var(--space-16); inline-size:3px;
  border-radius:var(--radius-chip); background:var(--color-cue); }
${LIST} .si-row.is-selected .sp-rname { color:var(--color-ink); font-weight:600; }
${LIST} .si-row .si-door:focus-visible { outline:0; box-shadow:none !important; }
${LIST} .si-row .si-door:focus-visible::after { box-shadow:none !important; }
${LIST} .si-row:has(.si-door:focus-visible) { outline:2px solid transparent; outline-offset:-2px; box-shadow:inset 0 0 10px 1px var(--color-focus-edge) !important; }
${LIST} .sp-rday { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }

/* 2 · The head. */
${WS} .conv-top { border-block-end:0; padding-block-end:var(--space-8); }
${WS} .catchup h1.who .who-door { color:inherit; text-decoration:none; border-radius:var(--radius-control); }
${WS} .catchup h1.who { font-size:var(--font-size-title); }
${WS} .catchup .cu-line { color:var(--color-ink-secondary); font-size:var(--font-size-caption); }
.cp-open { display:inline-flex; align-items:center; gap:var(--space-8); min-block-size:36px; padding-inline:var(--space-12) var(--space-16);
  border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink); text-decoration:none; font-size:var(--font-size-small); font-weight:500;
  box-shadow:${LIFT}; }
.cp-open:hover { background:var(--color-rail-top); }
.cp-open:focus-visible { outline:2px solid transparent; outline-offset:2px; box-shadow:0 0 12px 1px var(--color-focus-edge) !important; }

/* The orb: Copilot's mark, lit from its upper corner. */
.cp-orb { position:relative; display:inline-block; flex:none; inline-size:18px; block-size:18px; border-radius:var(--radius-chip);
  background:radial-gradient(circle at 32% 28%, var(--color-surface) 0, var(--color-rail-bottom) 34%, var(--color-cue) 100%); }
.cp-orb::after { content:""; position:absolute; inset:3px 5px auto auto; inline-size:4px; block-size:4px; border-radius:var(--radius-chip); background:var(--color-surface); opacity:0.7; }
.cp-orb.is-small { inline-size:14px; block-size:14px; }
/* Copilot's character (the owner, 2026-12-10: his own picture, in a thin round circle): in the rail, beside its name in each head, on Today's ask box and on the card's door. The ring is the ink of the icons beside it. */
.cm-pic { display:inline-block; flex:none; vertical-align:middle; box-sizing:border-box; border-radius:var(--radius-chip);
  border:1px solid var(--color-ink); background:var(--color-surface) url(data:image/webp;base64,${COPILOT_PICTURE_WEBP}) center / cover no-repeat; }
.cm-pic.cm-14 { inline-size:14px; block-size:14px; }
.cm-pic.cm-16 { inline-size:16px; block-size:16px; }
.cm-pic.cm-18 { inline-size:18px; block-size:18px; }
.cm-pic.cm-20 { inline-size:20px; block-size:20px; }
.cm-pic.cm-22 { inline-size:22px; block-size:22px; }
.cm-pic.cm-24 { inline-size:24px; block-size:24px; }
.cm-pic.cm-28 { inline-size:28px; block-size:28px; }
.cm-pic.cm-32 { inline-size:32px; block-size:32px; }
.owner-shell nav.side .navlink .ni.cm-pic { inline-size:24px; block-size:24px; margin:calc((20px - 24px) / 2); }
.cp-orb.is-small::after { inset:2px 4px auto auto; inline-size:3px; block-size:3px; }

/* 3 · Three voices. */
${WS} .conv-thread .timeline { gap:var(--space-8); padding-block:var(--space-8); }
${WS} .tday { margin-block:var(--space-16) var(--space-8); padding:2px var(--space-12); border-radius:var(--radius-chip); background:var(--color-paper);
  font-size:var(--font-size-caption); color:var(--color-ink-secondary); letter-spacing:0.02em; }
${WS} .msg { max-inline-size:min(72%, 560px); }
${WS} .bubble { padding:var(--space-8) var(--space-12); border:0; border-radius:var(--radius-panel); line-height:1.45; font-size:var(--font-size-small); }
${WS} .msg.inbound .bubble { background:var(--color-sand); color:var(--color-ink); border:0; border-end-start-radius:var(--radius-control); border-start-start-radius:var(--radius-panel); }
${WS} .msg.outbound .bubble { background:var(--color-ink); color:var(--color-surface); border:0; border-end-end-radius:var(--radius-control); border-start-end-radius:var(--radius-panel); }
${WS} .msg.outbound .bubble.by-as { background:var(--color-voice-assistant); color:var(--color-ink); }
${WS} .msg.outbound .bubble:not(.by-as) :is(.msg-toggle, .msg-close, a) { color:inherit; }
${WS} .msg.mid.inbound .bubble { border-end-start-radius:var(--radius-control); }
${WS} .msg.mid.outbound .bubble { border-end-end-radius:var(--radius-control); }
${WS} .msg-by { display:flex; align-items:center; gap:var(--space-4); margin-block-end:var(--space-4); }
/* The owner, 2026-11-29: the colour says who wrote it (magenta the assistant, ink a person); the name is read aloud only. */
${WS} .msg-by { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; margin:0; }
${WS} .msg-by .pill, ${WS} .msg-by > * { padding:0; background:none; font-size:var(--font-size-caption); font-weight:500; color:var(--color-ink-secondary); }
${WS} .msg.outbound .msg-by { justify-content:flex-end; }
${WS} .msg .ts { margin-block-start:var(--space-4); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
${WS} .msg.outbound > .ts { text-align:end; }
${WS} .bubble.sent-photo { padding:var(--space-4); background:var(--color-sand); }
${WS} .bubble.sent-photo img { display:block; max-inline-size:100%; border-radius:var(--radius-card); }

/* 4 · What happens next, with no box round it. */
@media (min-width:1100px) {
  ${WS} .conv-acts:not(:empty) { border:0; background:transparent; margin-block-end:var(--space-8); padding-block:var(--space-8) var(--space-8); }
}
/* A column whose parts never shrink: squeezed to the region's height, the draft's acts wrapped into a second column, off
   screen (the tester, 2026-11-29). The region scrolls instead, as it did as a block. */
${WS} .conv-acts { display:flex; flex-direction:column; }
${WS} .conv-acts > * { flex-shrink:0; }
/* The draft's form is a column: wrapping lets a browser measure it short and send its acts into a second column. */
.owner-shell ${WS} .conv-acts form.approve { flex-wrap:nowrap; }
${WS} .conv-acts > .card { margin-block:var(--space-8); }
${WS} .conv-acts > .card.takeover.dock { order:1; }
${WS} .conv-acts > .card.refused, ${WS} .conv-acts > .card.takeover:not(.dock) { padding:var(--space-12) var(--space-16); border:0; border-radius:var(--radius-panel);
  background:var(--color-paper); box-shadow:none; }
${WS} .conv-acts > .card.refused .stateline { display:flex; align-items:center; gap:var(--space-8); margin:0; font-size:var(--font-size-small); }
${WS} .conv-acts > .card.refused .rf { display:grid; gap:var(--space-4); margin-block-start:var(--space-4); padding-inline-start:var(--space-16); font-size:var(--font-size-caption); line-height:1.45; }
${WS} .conv-acts > .card.refused .rf > * { margin:0; }
/* Rule 179 — the brief for whoever answers: a few quiet lines under why it came to a person. */
${WS} .card.takeover .brief { margin-block:var(--space-8) 0; font-size:var(--font-size-small); }
${WS} .card.takeover .brief-h { margin:0 0 var(--space-4); font-weight:600; }
${WS} .card.takeover .brief ul { list-style:none; margin:0; padding:0; display:grid; gap:var(--space-4); }
${WS} .card.takeover .brief q { quotes:'“' '”'; overflow-wrap:anywhere; }
/* The owner, 2026-12-11 ("calm and fancy"): one soft bar. Nomi's seal in a blush disc, the words over the last action,
   and "Hand to me" a quiet outlined button that fills with ink under the pointer. */
${WS} .conv-acts > .card.takeover.dock { display:flex; flex-direction:row; flex-wrap:nowrap; align-items:center; gap:var(--space-12); padding:var(--space-8) var(--space-8) var(--space-8) var(--space-8);
  border:0; border-radius:var(--radius-chip); background:linear-gradient(180deg, var(--color-surface), var(--color-rail-top)); box-shadow:0 0 0 1px var(--color-rail-bottom), 0 10px 28px -18px var(--color-rail-shadow); }
${WS} .dock .dock-seal { position:relative; flex:none; display:grid; place-items:center; inline-size:36px; block-size:36px; border-radius:var(--radius-chip); background:var(--color-voice-assistant); }
${WS} .dock .dock-seal > svg { display:block; inline-size:18px; block-size:18px; }
${WS} .dock .dock-seal::after { content:""; position:absolute; inset:0; border-radius:var(--radius-chip); box-shadow:0 0 0 0 var(--color-rail-bottom); opacity:0; }
${WS} .dock .dock-words { flex:1 1 auto; min-inline-size:0; display:grid; gap:0; }
${WS} .dock .dock-state { margin:0; line-height:1.25; }
${WS} .dock .dock-state .pill { white-space:normal; overflow-wrap:anywhere; margin:0; padding:0; background:none; color:var(--color-ink); font-size:var(--font-size-small); font-weight:500; letter-spacing:-0.005em; }
${WS} .dock .lastact { margin:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:var(--font-size-caption); line-height:1.3; color:var(--color-ink-secondary); }
${WS} .dock > form { margin:0; margin-inline-start:auto; flex:none; }
${WS} .dock > form .btn { min-block-size:36px; padding-inline:var(--space-16); border-radius:var(--radius-chip); background:var(--color-surface); color:var(--color-ink); border:1px solid var(--color-border); font-weight:500; }
.owner-shell ${WS} .dock > form .btn:not(:disabled):not(.is-disabled):hover { background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); }
/* An ink button stays ink under the pointer (the shell's hover is sand, which left white words on it); a blush ring says it. */
.owner-shell .cp-composer .btn.cp-send:not(:disabled):not(.is-disabled):hover {
  background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); box-shadow:0 0 0 3px var(--color-rail-bottom); }
.as-dot { display:inline-block; inline-size:8px; block-size:8px; border-radius:var(--radius-chip); background:var(--color-voice-assistant); box-shadow:inset 0 0 0 2px var(--color-rail-bottom); }
@media (max-width:720px) {
  ${WS} .conv-acts > .card.takeover.dock { gap:var(--space-8); padding:var(--space-4); }
  /* Rule 176: quiet, the words take their own row over the two buttons. */
  ${WS} .conv-acts > .card.takeover.dock.is-quiet { flex-wrap:wrap; border-radius:var(--radius-panel); padding:var(--space-8); }
  ${WS} .dock.is-quiet .dock-words { flex:1 1 calc(100% - 48px); }
  ${WS} .dock.is-quiet > form { flex:1 1 0; margin-inline-start:0; }
  ${WS} .dock.is-quiet > form .btn { inline-size:100%; }
  ${WS} .dock .dock-seal { inline-size:32px; block-size:32px; }
  ${WS} .dock .dock-state .pill { font-size:var(--font-size-caption); }
  ${WS} .dock .lastact { display:none; }
  ${WS} .dock > form .btn { padding-inline:var(--space-12); white-space:nowrap; }
}
${WS} .conv-acts .draft textarea, ${WS} .conv-acts .replyform textarea { border-radius:var(--radius-panel); }

/* 5 · The Copilot pane. */
${WS} > .conversation-tools { background:radial-gradient(120% 50% at 100% 0, var(--color-rail-top), transparent 70%), var(--color-surface); padding:var(--space-16) var(--space-20); }
[dir="rtl"] ${WS} > .conversation-tools { background:radial-gradient(120% 50% at 0 0, var(--color-rail-top), transparent 70%), var(--color-surface); }
.conversation-tools .ct-head { margin-block-end:var(--space-8); }
.conversation-tools .ct-title { display:flex; align-items:center; gap:var(--space-8); margin:0; min-block-size:44px; font-size:var(--font-size-title); font-weight:600; }
.conversation-tools:has([data-copilot-panel]) .ct-title { display:none; }
.conversation-tools .ct-head > a.back { border-block-end:0; border-radius:var(--radius-chip); }
.conversation-tools .ct-head > a.back:hover { background:var(--color-sand); }
@media (min-width:1300px) {
  ${WS} .conversation-tools .ct-head { position:relative; display:block; padding-inline-end:0; min-block-size:44px; }
  ${/* The owner, 2026-11-29: the "?" left the pane, so its close sits in the pane's own corner, on the title's line. */ ''}${WS} .conversation-tools .ct-head > a.back { position:absolute; inset-block-start:calc(-1 * var(--space-4)); inset-inline-end:calc(-1 * var(--space-8)); z-index:1; }
  ${WS} .conversation-tools .copilot-panel .cp-head { padding-inline-end:calc(44px + var(--space-8)); }
  /* The owner, 2026-11-29: with the pane open its door leaves the head, so More keeps to the column's edge. */
  .owner-shell ${WS}[data-tool-open="ask"] .conversation-actions > [data-open-tool="ask"] { display:none; }
  ${WS} .conversation-tools .ct-head:has(~ [data-tool-content] [data-copilot-panel]) { min-block-size:0; margin:0; }
}
.cp-waiting { display:flex; gap:var(--space-4); padding-block:var(--space-24); }
.conversation-tools:has(.ct-recovery:not([hidden])) .cp-waiting { display:none; }
.cp-waiting i { inline-size:6px; block-size:6px; border-radius:var(--radius-chip); background:var(--color-rail-bottom); }
.copilot-panel { max-inline-size:68ch; }
.copilot-panel .cp-head h2 { display:flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-title); font-weight:600; }
.copilot-panel .cp-head h2 .cp-orb { inline-size:22px; block-size:22px; }
.copilot-panel .cp-head p { margin-block:var(--space-4) var(--space-16); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.copilot-panel .cp-prompts { flex-direction:row; flex-wrap:wrap; gap:var(--space-8); margin-block:0 var(--space-16); }
.copilot-panel .cp-prompts .btn.cp-prompt { inline-size:auto; min-block-size:32px; padding:var(--space-4) var(--space-12); border-radius:var(--radius-chip);
  background:var(--color-surface); color:var(--color-ink); border:1px solid var(--color-border); font-size:var(--font-size-caption); font-weight:500; }
.copilot-panel .cp-prompts .btn.cp-prompt:not(:disabled):hover { background:var(--color-rail-top); border-color:var(--color-rail-bottom); }
.copilot-panel .cp-question { margin-block:0 var(--space-16); }
.cp-composer { position:relative; }
.owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare) { display:block; inline-size:100%; box-sizing:border-box; min-block-size:88px; margin:0; padding:var(--space-12) var(--space-12) 48px;
  border:1px solid transparent; border-radius:var(--radius-panel); font-size:var(--font-size-small);
  /* The owner, 2026-11-29 (after Intercom's Copilot box): the edge is the brand at the foot, fading up the sides to the
     plain hairline by the middle; a soft glow of the same under it. Two backgrounds: the paper inside, the gradient edge. */
  background:linear-gradient(var(--color-surface), var(--color-surface)) padding-box,
    linear-gradient(to top, var(--color-cue), color-mix(in srgb, var(--color-cue) 55%, var(--color-rail-bottom)) 22%, var(--color-rail-bottom) 45%, var(--color-border) 70%) border-box;
  box-shadow:inset 0 -18px 26px -22px color-mix(in srgb, var(--color-cue) 30%, transparent), 0 12px 28px -16px color-mix(in srgb, var(--color-cue) 55%, transparent); }
.owner-shell :is(.layout, dialog.sheet) .cp-composer textarea:not(.bare):focus { outline:0;
  background:linear-gradient(var(--color-surface), var(--color-surface)) padding-box,
    linear-gradient(to top, var(--color-cue), var(--color-rail-bottom) 45%, var(--color-control-line) 80%) border-box;
  box-shadow:inset 0 -18px 26px -22px color-mix(in srgb, var(--color-cue) 30%, transparent), 0 12px 28px -14px color-mix(in srgb, var(--color-cue) 65%, transparent); }
.cp-composer .btn.cp-send { position:absolute; inset-block-end:var(--space-8); inset-inline-end:var(--space-8); min-block-size:32px; padding-inline:var(--space-16);
  border-radius:var(--radius-chip); background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); font-size:var(--font-size-caption); }
.copilot-panel .cp-allowance { margin:var(--space-8) 0 0; }
.copilot-panel .cp-answer { margin-block:var(--space-16); padding:var(--space-16); border-radius:var(--radius-panel); background:var(--color-surface); box-shadow:${LIFT}; }
.copilot-panel .cp-attribution { display:flex; align-items:center; gap:var(--space-8); margin:0 0 var(--space-8); font-size:var(--font-size-caption); font-weight:600; }
.copilot-panel .cp-answer > p:last-child { margin:0; font-size:var(--font-size-small); line-height:1.5; }
.copilot-panel .cp-suggestion blockquote { background:var(--color-voice-assistant); border-radius:var(--radius-panel); }
.copilot-panel .cp-history { border:0; margin-block-start:var(--space-16); padding:0; }
/* The box at the foot of the pane (the owner, 2026-11-29: "the typing box should be at the bottom"): the pane is a column,
   the box keeps to its end, and stays in view while a long answer scrolls under it. */
.owner-shell ${WS}[data-tool-open] > .conversation-tools { display:flex; flex-direction:column; }
${WS} > .conversation-tools > [data-tool-content], ${WS} [data-copilot-slot] { display:flex; flex-direction:column; flex:1 1 auto; min-block-size:0; }
.copilot-panel { display:flex; flex-direction:column; flex:1 1 auto; }
.copilot-panel .cp-ask { position:sticky; inset-block-end:0; z-index:1; margin-block-start:auto; padding-block:var(--space-32) var(--space-16);
  background:linear-gradient(to bottom, color-mix(in srgb, var(--color-surface) 0%, transparent), var(--color-surface) 40%); }
.copilot-panel .cp-ask .cp-question { margin:var(--space-32) 0 0; }
/* …and a glow of the brand rising softly from under it (the owner, 2026-11-29: "more natural"; no hard edge, no sparks). The
   glow fades to nothing inside its own box (closest-side), so no line shows where it meets the page. */
.cp-question { position:relative; isolation:isolate; }
.cp-question::before { content:""; position:absolute; inset:-24px -12px -16px; z-index:-1; pointer-events:none;
  background:radial-gradient(closest-side at 50% 82%, color-mix(in srgb, var(--color-cue) 14%, transparent), transparent); }

/* The customer's page: what the panel beside a conversation used to hold, under that conversation. */
.customer-record .ca-facts { margin-block-start:var(--space-24); max-inline-size:60ch; }

/* The Copilot page: the pane is a slice of it, so it wears the same title, composer and answer. */
.ask-page h1.ask-title { display:flex; align-items:center; gap:var(--space-12); }
.ask-page h1.ask-title .cp-orb { inline-size:28px; block-size:28px; }
.ask-page h1.ask-title .cp-orb::after { inset:5px 7px auto auto; inline-size:6px; block-size:6px; }
.ask-page .ask-form { display:block; }
.ask-page .ask-line .bubble.adv { background:var(--color-surface); box-shadow:${LIFT}; border-radius:var(--radius-panel); }
.ask-page .ask-line .bubble.adv > .cp-orb { display:block; margin-block-end:var(--space-12); }
.ask-page .ask-line .msg.outbound .bubble { background:var(--color-ink); color:var(--color-surface); border:0; border-radius:var(--radius-panel); border-end-end-radius:var(--radius-control); }

@media (prefers-reduced-motion: no-preference) {
  .cp-open, .copilot-panel .cp-prompts .btn.cp-prompt { transition:background-color var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease), transform var(--motion-fast) var(--motion-ease); }
  .cp-open:hover, .copilot-panel .cp-prompts .btn.cp-prompt:hover { transform:translateY(calc(-1 * var(--travel-nudge))); }
  .cp-open:hover .cp-orb { animation:cp-orb-glint var(--motion-max) var(--motion-ease); }
  .dock-seal::after { animation:dock-breathe calc(var(--motion-max) * 14) var(--motion-ease) infinite; }
  .dock > form .btn { transition:background-color var(--motion-fast) var(--motion-ease), color var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease); }
  .cp-waiting i { animation:nomi-breathe var(--motion-max) var(--motion-ease) infinite alternate; }
  .cp-waiting i + i { animation-delay:var(--motion-fast); }
  .cp-waiting i + i + i { animation-delay:var(--motion-normal); }
  .copilot-panel { animation:nomi-rise var(--motion-normal) var(--motion-ease) both; }
  .copilot-panel .cp-answer { animation:nomi-rise var(--motion-normal) var(--motion-ease) both; animation-delay:var(--motion-step); }
  .cp-composer textarea { transition:box-shadow var(--motion-fast) var(--motion-ease), border-color var(--motion-fast) var(--motion-ease); }
  .card.takeover.dock { transition:box-shadow var(--motion-fast) var(--motion-ease); }
  .cp-question::before { animation:cp-glow calc(var(--motion-max) * 16) var(--motion-ease) infinite alternate; }
}
@keyframes dock-breathe { 0% { opacity:0; box-shadow:0 0 0 0 var(--color-rail-bottom); } 30% { opacity:1; } 70%, 100% { opacity:0; box-shadow:0 0 0 7px var(--color-rail-bottom); } }
@keyframes cp-glow { from { opacity:0.7; } to { opacity:1; } }
@keyframes cp-orb-glint { 50% { transform:scale(1.12) rotate(12deg); } }
`;
