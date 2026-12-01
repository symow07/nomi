/**
 * THE TYPING BOX'S TOOLS (0246; composer.ts draws them, composerScript.ts makes them work). Linked after the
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
const BOX = '.owner-shell .layout .cp-composer';
/** The reply card while something waits in its tray: a recording, a note, a chosen file. */
const SHOWN = `${WS} .replyform:has(.tk-trays > .tk-rec:not([hidden]), .tk-trays > .tk-note:not([hidden]), #tk-file:valid)`;
/** The phone's reply band (conversationStyle.ts: the box and Send, fixed over the tab bar). */
const BAND = '.conversation-workspace .conv-acts[data-band="reply"] .replyform .answer';


export const COMPOSER_CSS = `
.tk { display:flex; align-items:center; gap:var(--space-4); }
.tk-btn { display:inline-flex; align-items:center; justify-content:center; flex:none; inline-size:36px; block-size:36px; padding:0; border:0;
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
@media (max-width:720px) and (min-height:400px) {
  ${BAND}:has(> .tk) { display:grid; grid-template-columns:auto minmax(0, 1fr); grid-template-rows:minmax(0, 1fr); align-items:center; gap:var(--space-8); }
  ${BAND}:has(> .tk) > textarea, ${BAND} > .tk-trays { grid-column:1 / -1; }
  ${BAND}:has(> .tk) > textarea { align-self:stretch; }
  .tk-btn { inline-size:var(--control-touch); block-size:var(--control-touch); }
}

/* What left: a voice message plays in its bubble, a file is a named door. */
${WS} .bubble.sent-file > a { display:inline-flex; align-items:center; gap:var(--space-8); color:inherit; }
${WS} .bubble.sent-file .mi { color:inherit; }
${WS} .bubble.sent-voice { padding:var(--space-4) var(--space-4) var(--space-24); }
${WS} .bubble.sent-voice > audio { display:block; inline-size:min(280px, 60vw); block-size:36px; }

/* Copilot's box: the marks stand inside it, at its start and its foot; the words begin after them. */
.tk-ask { position:absolute; inset-block-end:var(--space-4); inset-inline-start:var(--space-8); z-index:2; }
.tk-on ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:var(--space-48); }
.tk-on.tk-listens ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--space-48) + var(--space-40)); }
.cp-composer > .tk-note { margin-block-start:var(--space-8); }
@media (max-width:720px) and (min-height:400px) {
  .tk-on ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--control-touch) + var(--space-12)); }
  .tk-on.tk-listens ${BOX}:has(> .tk-ask) textarea:not(.bare) { padding-inline-start:calc(var(--control-touch) + var(--control-touch) + var(--space-16)); }
}
`;
