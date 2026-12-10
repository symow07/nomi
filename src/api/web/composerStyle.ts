/**
 * THE TYPING BOX'S TOOLS (0247; composer.ts draws them, composerScript.ts makes them work). Linked after the
 * conversation's desk, so it is the last word on the reply card's rows.
 *
 * A row of quiet marks: no box, no edge, the secondary ink until the pointer or the keyboard is on one. What the
 * browser cannot do is not drawn: the emoji waits for the script (`tk-on`), the microphone for a browser
 * that records (`tk-records`), dictation for one that listens (`tk-listens`). The paperclip is a plain file field and
 * needs none of them; its tray shows itself once a file is chosen.
 *
 * Nothing here moves.
 */
const WS = '.owner-shell .conversation-workspace';
const BOX = '.owner-shell :is(.layout, dialog.sheet) .cp-composer';
/** The reply card while something waits in its tray: a recording, a note, a chosen file. */
const SHOWN = `${WS} .replyform:has(.tk-trays > .tk-rec:not([hidden]), .tk-trays > .tk-note:not([hidden]), #tk-file:valid)`;
/** The phone's reply band (conversationStyle.ts: the box and Send, fixed over the tab bar). */
const BAND = '.conversation-workspace .conv-acts[data-band="reply"] .replyform .answer';


export const COMPOSER_CSS = `
.tk { display:flex; align-items:center; gap:0; }
.tk-btn { display:inline-flex; align-items:center; justify-content:center; flex:none; inline-size:32px; block-size:32px; padding:0; border:0;
  border-radius:var(--radius-chip); background:transparent; color:var(--color-ink-secondary); cursor:pointer; }
.tk-btn:hover, .tk-btn[aria-expanded=true], .tk-btn.is-on, .tk-clip:has(+ input:focus-visible) { background:var(--color-sand); color:var(--color-ink); }
.tk-btn:disabled { opacity:.4; cursor:default; }
.tk-btn > .tki { flex:none; inline-size:22px; block-size:22px; }
.tk-btn.is-on { color:var(--color-cue); }
.tk > input[type=file] { position:absolute; inline-size:1px; block-size:1px; min-block-size:0; margin:0; padding:0; border:0; opacity:0; overflow:hidden; clip-path:inset(50%); }
.tk-pop { display:none; }
.tk-on .tk-pop { display:inline-flex; }
.tk-mic, .tk-dictate { display:none; }
.tk-records .tk-mic, .tk-listens .tk-dictate { display:inline-flex; }
.tk-panel { display:none; position:fixed; inset:auto; z-index:40; box-sizing:border-box; margin:0; border:0; color:inherit;
  inline-size:min(320px, calc(100vw - var(--space-48))); max-block-size:280px; overflow:auto; padding:var(--space-8);
  background:var(--color-surface); border-radius:var(--radius-panel); box-shadow:var(--shadow-lift2); }
.tk-panel.is-open { display:block; }
.tk-row { display:flex; flex-wrap:wrap; }
.tk-row + .tk-row { margin-block-start:var(--space-8); padding-block-start:var(--space-8); border-block-start:1px solid var(--color-border); }
.tk-e { inline-size:36px; block-size:36px; padding:0; border:0; border-radius:var(--radius-chip); background:transparent; font-size:var(--font-size-title);
  line-height:1; cursor:pointer; }
.tk-e:hover, .tk-e:focus-visible { background:var(--color-sand); }
.tk-trays { display:none; gap:var(--space-8); min-inline-size:0; }
.tk-trays:has(> .tk-rec:not([hidden])), .tk-trays:has(> .tk-note:not([hidden])), form:has(#tk-file:valid) .tk-trays { display:grid; }
.tk-tray { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8); min-inline-size:0; padding:var(--space-8) var(--space-12);
  border-radius:var(--radius-control); background:var(--color-sand); font-size:var(--font-size-small); }
.tk-tray[hidden], .tk-tray [hidden], .tk-file { display:none; }
form:has(#tk-file:valid) .tk-file { display:flex; }
${WS} .replyform .tk-tray .btn[data-tk-send] { background:var(--color-ink); border-color:var(--color-ink); color:var(--color-surface); }
.tk-tray .btn { min-block-size:32px; padding-block:0; border-radius:var(--radius-chip); font-size:var(--font-size-caption); }
.tk-name { flex:1; min-inline-size:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tk-live { inline-size:8px; block-size:8px; border-radius:var(--radius-chip); background:var(--color-border); }
.tk-rec.is-live > .tk-live { background:var(--color-cue); }
.tk-time { font-variant-numeric:tabular-nums; }
.tk-rec:not(.is-live) > .tk-time { display:none; }
.tk-audio { flex:1; min-inline-size:160px; max-inline-size:320px; block-size:32px; }
.tk-note { margin:0; font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
.tk-note[hidden] { display:none; }

/* The reply card: the marks lead its bar, then what fills the box, then Send; what was chosen or recorded waits
   between the words and the bar, and takes a row only while there is something in it. */
@media (min-width:721px) {
  ${WS} .replyform:has(.tk) { grid-template-columns:auto minmax(0, 1fr) auto; }
  ${WS} .replyform .answer > .tk { grid-column:1; grid-row:4; }
  ${WS} .replyform:has(.tk) > .reply-tools { grid-column:2; }
  ${WS} .replyform:has(.tk) .answer > .btn { grid-column:3; }
  ${WS} .replyform .answer > .tk-trays { grid-column:1 / -1; grid-row:4; }
  ${SHOWN} .answer > .tk, ${SHOWN} > .reply-tools, ${SHOWN} .answer > .btn { grid-row:5; }
}
/* A phone's band: the words, what waits, then the marks and Send on one row. */
@media (max-width:720px) and (min-height:520px) {
  ${BAND}:has(> .tk) { display:grid; grid-template-columns:auto minmax(0, 1fr); grid-template-rows:minmax(0, 1fr); align-items:center; gap:var(--space-8); }
  ${BAND}:has(> .tk) > textarea, ${BAND} > .tk-trays { grid-column:1 / -1; }
  ${BAND}:has(> .tk) > textarea { align-self:stretch; }
  .tk-btn { inline-size:var(--control-touch); block-size:var(--control-touch); }
}

/* What left: a voice message plays in its bubble, a file is a named door. */
${WS} .msg.outbound .bubble.sent-photo { padding-inline:0; padding-block-start:0; background:none; color:var(--color-ink); }
${WS} .bubble.sent-photo img { border-radius:var(--radius-panel); }
${WS} .msg.outbound .bubble.sent-file { padding-inline:var(--space-12); padding-block-start:var(--space-8); background:var(--color-sand); }
${WS} .bubble.sent-file > a { display:inline-flex; align-items:center; gap:var(--space-8); color:inherit; font-weight:600; text-decoration:none; }
${WS} .msg.outbound .bubble.sent-voice { padding-inline:var(--space-4); padding-block-start:var(--space-4); }
${WS} .bubble.sent-voice > audio::-webkit-media-controls-panel { background:var(--color-sand); }
${WS} .bubble.sent-voice > audio { display:block; inline-size:min(280px, 60vw); block-size:36px; }

/* Copilot's box: the marks stand inside it, at its start, centred on the box's one line; the words begin after them. */
.tk-ask { position:absolute; inset-block:0; inset-inline-start:var(--space-8); z-index:2; }
.owner-shell .tk-ask > .tk-btn, .owner-shell .tk-ask > .tk-pop { align-self:center; }

/* The owner, 2026-12-01: a notice on the conversation page pops over the thread's head and leaves (the script takes
   it away; the X is its own). Out of the page's flow, so nothing under it moves when it goes. */
${WS} .conv-toasts { position:relative; z-index:6; block-size:0; }
${WS} .conv-toasts { display:flex; flex-direction:column; align-items:center; gap:var(--space-8); overflow:visible; }
${WS} .pop-note { position:relative; flex:none; box-sizing:border-box; inline-size:min(560px, 100%); margin-block-start:var(--space-8); border-radius:var(--radius-panel);
  background:var(--color-surface); box-shadow:var(--shadow-lift2); }
${WS} .pop-note:first-child { margin-block-start:var(--space-12); }
${WS} .pop-note > .flash, ${WS} .pop-note > .card { margin:0; padding-inline-end:var(--space-48); box-shadow:none; }
.toast-x { display:none; position:absolute; inset-block-start:var(--space-8); inset-inline-end:var(--space-8); }
.toast-x::before, .toast-x::after { content:""; position:absolute; inline-size:14px; block-size:2px; border-radius:var(--radius-chip); background:currentColor; transform:rotate(45deg); }
.toast-x::after { transform:rotate(-45deg); }
${WS} .pop-note > .flash { padding-block:var(--space-12); border:0; background:none; }
${WS} .pop-note > .card { padding-block:var(--space-12); border:0; background:none; }
.tk-on .toast-x { display:inline-flex; }
/* Where the page itself scrolls (a phone, a tablet, a short window: the thread scrolls inside only from 1100 by 640), its head
   scrolls away as the page lands on the newest message: there the notice holds to the top of the screen. */
@media (max-width:1099px), (max-height:639px) { ${WS} .conv-toasts { position:fixed; inset-block-start:calc(env(safe-area-inset-top, 0px) + var(--space-8)); inset-inline:var(--space-16); z-index:60; } }
.tk-on ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--space-40) + var(--space-4)); }
.tk-on.tk-listens ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--space-40) + var(--space-32) + var(--space-4)); }
.cp-composer > .tk-note { margin-block-start:var(--space-8); }

/* The owner, 2026-12-01: the reply area is ONE box. The card around it is gone, the pill is the head's, and all that
   is not typing waits in the box's menu (three dots at its corner), which stands over the page like the emoji. */
${WS} .conv-acts > .card.takeover.calm { position:relative; padding:0; background:none; }
${WS} .takeover.calm > .pill { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
${WS} .takeover.calm .replyform > .reply-tools:empty { display:none; }
/* Jury fix C5: the box that takes the conversation over as it sends, and "Hand back after this reply" under Send. */
.replyform > .handback { grid-column:1 / -1; grid-row:5; display:flex; align-items:center; gap:var(--space-8); margin:var(--space-8) 0 0; color:var(--color-ink-secondary); }
.replyform > .handback input { inline-size:18px; block-size:18px; margin:0; accent-color:var(--color-accent); }
.takeover > .replyform.takes { flex:1 1 100%; align-self:stretch; inline-size:100%; min-inline-size:0; box-sizing:border-box; }
.replyform.takes > .caption.muted { grid-column:1 / -1; grid-row:6; margin:0; }
.reply-more { position:absolute; inset-block-start:var(--space-4); inset-inline-end:var(--space-8); }
.rm-open::before { content:""; inline-size:18px; block-size:6px; background:radial-gradient(circle, currentColor 1.5px, transparent 2px) 0 50% / 6px 6px repeat-x; }
.tk-panel.rm-menu { inline-size:min(320px, calc(100vw - var(--space-16))); }
.rm-menu.is-open { display:grid; gap:var(--space-4); }
${WS} .rm-menu > * { margin:0; }
${WS} .rm-menu > .muted, ${WS} .rm-menu > p { padding:var(--space-4) var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
${WS} .rm-menu > form { display:grid; grid-template-columns:minmax(0, 1fr) auto; align-items:center; gap:var(--space-4) var(--space-8); padding:var(--space-4) var(--space-8); }
${WS} .rm-menu > form > label { grid-column:1 / -1; font-size:var(--font-size-caption); }
${WS} .rm-menu > form > select { min-inline-size:0; inline-size:100%; max-inline-size:none; min-block-size:36px; }
${WS} .rm-menu > form .btn { min-block-size:36px; border-radius:var(--radius-chip); font-size:var(--font-size-small); }
${WS} .rm-menu > form.inline { display:block; padding:0; }
${WS} .rm-menu > form.inline .btn, ${WS} .rm-menu > .rm-door { display:flex; align-items:center; inline-size:100%; min-block-size:40px; padding:0 var(--space-8); border:0; border-radius:var(--radius-chip);
  background:none; box-shadow:none; color:var(--color-ink); font-size:var(--font-size-small); font-weight:400; text-align:start; text-decoration:none; justify-content:flex-start; }
${WS} .rm-menu > form.inline .btn:hover, ${WS} .rm-menu > .rm-door:hover { background:var(--color-sand); }
/* Without the script the menu cannot open: what it holds is drawn under the box, as plain rows. */
/* What sits under the box says its line and no more: no block of its own. */
${WS} .conv-acts > .takeover.calm ~ .ctx { display:flex; flex-direction:row; flex-wrap:wrap; align-items:center; justify-content:flex-start; text-align:start; gap:var(--space-4) var(--space-12); margin-block:0; padding:var(--space-4) var(--space-16); border:0; background:none; font-size:var(--font-size-small); }
${WS} .conv-acts > .takeover.calm ~ .ctx > * { margin:0; }
${WS} .conv-acts > .takeover.calm ~ .ctx .btn { min-block-size:32px; padding-block:0; font-size:var(--font-size-small); box-shadow:none; }
html:not(.tk-on) .reply-more { display:block; position:static; }
html:not(.tk-on) .reply-more > .rm-open { display:none; }
html:not(.tk-on) .reply-more > .rm-menu { display:grid; position:static; gap:var(--space-4); inline-size:auto; margin-block-start:var(--space-8); border:0; box-shadow:none; background:none; }
@media (max-width:720px) { .reply-more { inset-block-start:var(--space-8); inset-inline-end:0; } }
@media (max-width:720px) and (min-height:520px) {
  .tk-on ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--control-touch) + var(--space-12)); }
  .tk-on.tk-listens ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--control-touch) + var(--control-touch) + var(--space-16)); }
}
`;
