/** A phone's conversation: the screen's column, the tab bar's set height, and the band's parts (see the sheet's own note). */
const PAGE = '.owner-shell .layout:has(.conversation-workspace)';
const BAR = 'calc(69px + env(safe-area-inset-bottom))';
/** The screen's column while the named band is on it: the conversation shown (no tool pane over it) and that band drawn. */
const shown = (band: string, more = ''): string =>
  `.owner-shell .layout:has(.conversation-workspace:not([data-tool-open]) .conv-acts[data-band="${band}"]${more}):not(:has(#customer:target))`;
const ACTS = '.conversation-workspace .conv-acts';
const APPROVE = `${ACTS}[data-band="approve"] form.approve`;
const QUIET = `${ACTS}[data-band="approve"] #approve .acts-more .btn`;
const REPLY = `${ACTS}[data-band="reply"] .replyform .answer`;
const ORDER = `${ACTS}[data-band="order"] #order .answer`;
const TAKE = `${ACTS}[data-band="take"] .takeover > form.answer`;
const WARNINGS = `${ACTS}[data-band="approve"] .approval-warnings`;
const KEPT_WARNINGS = `${ACTS}[data-band="approve"]:has(form.approve > p) .approval-warnings`;
/** Jury fix D5 — what the card cannot vouch for, with its answers: the band's upper part, as the warnings were. */
const FIXES = `${ACTS}[data-band="approve"] .fixes`;
const KEPT_FIXES = `${ACTS}[data-band="approve"]:has(form.approve > p) .fixes`;
/** Why a reply waits (its first state line): on a phone it stands on the band, above the warnings, so it is read on arrival. */
const STATE = `${ACTS}[data-band="approve"] .draft-dock > .stateline:first-of-type`;
const STATE_ROOM = '56px';
const ORDER_FACTS = `${ACTS}[data-band="order"] .order-facts`;
const APPROVAL_HEIGHT = { phone: 'clamp(232px, 40dvh, 340px)', kept: 'clamp(288px, 46dvh, 380px)', wide: 'clamp(168px, 40dvh, 300px)', wideKept: 'clamp(224px, 46dvh, 340px)' };
const BAND = [APPROVE, REPLY, ORDER, TAKE];
const ANSWERS = [`${APPROVE} .acts .btn`, QUIET, `${REPLY} > .btn`, `${ORDER} .btn`, `${TAKE} .btn`];
/** One band's height, written twice from one figure: the room the region gives up while it is drawn, and its own. */
const sized = (name: string, sel: string, size: string, more = ''): string =>
  `${shown(name, more)} > .content { margin-block-end:${size}; }\n  ${sel} { block-size:${size}; }`;

/** Context touches the action band; the scroll region gives up their sum, with no script or overlay. */
const contextSized = (name: string, sel: string, context: string, actions: string, more = '', requires = ''): string =>
  `${shown(name, more)}${requires ? `:has(${requires})` : ''} > .content { margin-block-end:calc(${actions} + ${context}); }\n  ${sel} { block-size:${context}; inset-block-end:calc(${BAR} + ${actions}); }`;

/** The state row's four places: with or without the owner's kept words, with or without warnings under it. */
const stateSized = (plain: string, kept: string, warnings: string, fixes: string): string => {
  const has = ' .draft-dock > .stateline:first-of-type';
  const one = (more: string, requires: string, under: string, sel: string): string =>
    `${shown('approve', has + more)}${requires} > .content { margin-block-end:calc(${under} + ${STATE_ROOM}); }\n  ${sel} { inset-block-end:calc(${BAR} + ${under}); }`;
  const acts = `${ACTS}[data-band="approve"]`;
  const row = ' .draft-dock > .stateline:first-of-type';
  return [
    one('', '', plain, `${acts}${row}`),
    one('', ':has(form.approve > p)', kept, `${acts}:has(form.approve > p)${row}`),
    one('', ':has(.approval-warnings)', `${plain} + ${warnings}`, `${acts}:has(.approval-warnings)${row}`),
    one('', ':has(form.approve > p):has(.approval-warnings)', `${kept} + ${warnings}`, `${acts}:has(form.approve > p):has(.approval-warnings)${row}`),
    one('', ':has(.fixes)', `${plain} + ${fixes}`, `${acts}:has(.fixes)${row}`),
    one('', ':has(form.approve > p):has(.fixes)', `${kept} + ${fixes}`, `${acts}:has(form.approve > p):has(.fixes)${row}`),
  ].join('\n  ');
};

/** Shared Inbox conversation layout. All state colors and type come from the owner theme. */
export const CONVERSATION_CSS = `
.conversation-workspace { --font-voice:var(--font-family);
  --conversation-acts-height:initial; /* Runtime reading geometry; the CSS fallbacks apply until the pane opens. */
  display:block; min-width:0; background:var(--color-surface); }
.conversation-workspace > .conv { min-width:0; padding:var(--space-16); background:var(--color-surface); }
.conversation-workspace > .listpane { display:none; }
/* F44: a conversation is routine work, opened many times a day. Its answers are there when the page is: the card a reply
   waits in does not rise in again on every arrival (the page's own transition carries it), so Send is never hidden for
   its delay. And on a phone an entrance would leave a transform on the card, which carries the band fixed inside it. */
.conversation-workspace #approve, .conversation-workspace #order, .conversation-workspace .conv-acts[data-band] > .card { animation:none; }
.conversation-workspace .catchup { border:0; border-block-end:1px solid var(--color-border); border-radius:0; background:none; padding:0 0 var(--space-16); }
.conversation-workspace .catchup h1.who { font-size:var(--font-size-title); }
/* THE UI CORRECTION (2026-11-13, audit F12) — the compact head. One row: the way back, the live line, the two tools
   and "More"; then who (face, name, channel on one line), the facts and the state. Copilot is a quiet button here:
   the one fill on this page is the act on the reply below. */
.conversation-workspace .conv-top { padding-block-end:var(--space-12); border-block-end:1px solid var(--color-border); }
.conversation-workspace .conv-top .dhead { margin-block-end:var(--space-4); gap:var(--space-8) var(--space-12); }
/* A phone: the way back, Copilot and More share the first row. */
@media (max-width:1099px) {
  .conversation-workspace .conv-top .conversation-actions { display:contents; }
  .conversation-workspace .conv-top .dhead > .back { order:1; margin-inline-end:auto; }
  .conversation-workspace .conv-top .conv-more { order:3; }
  .conversation-workspace .conv-top .dhead > .live { order:4; flex-basis:100%; }
  .conversation-workspace .conv-top .conversation-actions > .cp-open { order:2; margin:0; }
  /* The cleanup (2026-11-26) - the head's first row is the page's first: the workspace's name is not drawn over it,
     and the row keeps clear of the help door, which stands at its end. */
  main:has(.conversation-workspace) > .business-name { display:none; }
  .conversation-workspace .conv-top .dhead { column-gap:var(--space-4); }
  .conversation-workspace .conv-top .conversation-actions > .help-door { order:3; }
}
/* The owner, 2026-11-29: the "?" is the conversation head's last control, in the row (not over the page). */
.owner-shell .conversation-workspace .conversation-actions > .help-door { position:static; flex:none; }
/* A phone (the fix rounds of 2026-11-13; the owner's rule: no control rests under the tab bar, no control covers
   content). Held by CONSTRUCTION, not by measuring a conversation:
   1. On a conversation the tab bar is a ROW of the screen, not a layer over the page. The screen is a column — the
      page's own scroll region, then the bar — so the region ends where the bar begins and nothing can be under the
      bar, in any state, language or size, with script or without.
   2. The answers the page's state asks of the owner stand in a BAND of a set height between the region and the bar,
      in EVERY state (Block 2): a waiting reply's box and its three answers (Send, Hand to me, No reply needed); an
      order's two (Confirm the order, Hand to me); the owner's own reply and its Send; or "Hand to me" alone. The page
      names which (data-band, from what it drew: one at most); each band's height is ONE figure here, written twice —
      as the room the region gives up while that band is drawn, and as the band's own height. So the
      band is over nothing, and its answers are whole at every moment whatever the reply's length, the language or
      what is typed (a box in it takes what the answers leave and scrolls inside itself).
   Nothing is sticky. A screen under 400 px tall has no band: everything is in the region, in the page's order. */
@media (max-width:720px) {
  ${PAGE} { display:flex; flex-direction:column; block-size:100vh; block-size:100dvh; }
  ${PAGE} > nav.side { position:relative; order:2; flex:none; box-sizing:border-box; block-size:${BAR}; }
  ${PAGE} > .content { transition:none; order:1; flex:1 1 0; min-block-size:0; overflow-y:auto; padding-block-end:0; scroll-padding-block-end:var(--space-16); }
  /* A door lands on the newest message near the top of the region here (a quarter down elsewhere): the room under it
     is for what was drafted and why it waits. */
  .conversation-workspace:has(.draft-dock) #latest { scroll-margin-top:var(--space-16); }
}
@media (max-width:720px) and (min-height:400px) {
  ${sized('take', TAKE, '64px')}
  ${sized('reply', REPLY, 'clamp(168px, 30dvh, 260px)')}
  ${sized('approve', APPROVE, APPROVAL_HEIGHT.phone)}
  /* A note in the band (the owner's kept words, why a reply waits) takes its room from the band, not from the box. */
  ${sized('approve', `${APPROVE}:has(> p)`, APPROVAL_HEIGHT.kept, ' form.approve > p')}
  ${sized('order', ORDER, '104px')}
  ${BAND.join(', ')} { position:fixed; z-index:3; inset-inline:0; inset-block-end:${BAR}; box-sizing:border-box; margin:0;
    padding:var(--space-8) var(--space-16); background:var(--color-surface); border-block-start:1px solid var(--color-border); }
  /* A waiting reply: the box, two answers under it, and the third in the band's last row (its own form, set there). */
  ${APPROVE} { padding-block-end:64px; }
  ${APPROVE} textarea, ${REPLY} textarea { flex:1 1 0; block-size:auto; min-block-size:0; max-block-size:none; field-sizing:fixed; resize:none; }
  ${APPROVE} > p { flex:none; margin:0; font-size:var(--font-size-caption); }
  ${APPROVE} .acts { flex:none; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:var(--space-8); }
  ${ANSWERS.join(', ')} { box-sizing:border-box; inline-size:100%; block-size:48px; min-block-size:0; min-inline-size:0; padding:var(--space-4) var(--space-8);
    justify-content:center; text-align:center; white-space:normal; line-height:1.2; overflow:hidden; }
  ${QUIET} { position:fixed; z-index:4; inset-inline-start:var(--space-16); inset-inline-end:auto; inline-size:calc((100vw - 40px) / 2); inset-block-end:calc(77px + env(safe-area-inset-bottom)); }
  /* The owner's own reply: the box, then Send. */
  ${REPLY} { align-items:stretch; }
  ${REPLY} > .btn { flex:none; }
  /* An order's two answers side by side; "Hand to me" alone takes the row. */
  ${ORDER}, ${TAKE} { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:var(--space-8); }
  ${ORDER} > form { display:block; margin:0; }
}
/* Wide enough for a waiting reply's three answers in one row. */
@media (min-width:481px) and (max-width:720px) and (min-height:400px) {
  ${sized('approve', APPROVE, APPROVAL_HEIGHT.wide)}
  ${sized('approve', `${APPROVE}:has(> p)`, APPROVAL_HEIGHT.wideKept, ' form.approve > p')}
  ${APPROVE} { padding-block-end:var(--space-8); }
  ${APPROVE} .acts { padding-inline-end:calc((100vw - 24px) / 3); }
  ${QUIET} { inset-inline:auto var(--space-16); inline-size:calc((100vw - 48px) / 3); }
}
/* B2-V01: the two warning lines and the four order figures stay with the action they qualify, including
   script-off/plain arrivals. These are the original nodes, in their original reading/disclosure order. The
   context is the band's upper part, and the scroll region reserves both parts; no duplicate act or figure. */
.approval-warnings { display:contents; }
.order-extra { margin-block-start:0; }
.order-facts:has(+ .order-extra) > .row:last-child { border-block-end:1px solid var(--color-border); }
@media (max-width:720px) and (min-height:400px) {
  ${contextSized('approve', WARNINGS, '96px', APPROVAL_HEIGHT.phone, ' .approval-warnings')}
  ${contextSized('approve', KEPT_WARNINGS, '96px', APPROVAL_HEIGHT.kept, ' form.approve > p', '.approval-warnings')}
  ${contextSized('order', ORDER_FACTS, '184px', '104px')}
  ${contextSized('approve', FIXES, '136px', APPROVAL_HEIGHT.phone, ' .fixes')}
  ${contextSized('approve', KEPT_FIXES, '136px', APPROVAL_HEIGHT.kept, ' form.approve > p', '.fixes')}
  ${FIXES} { position:fixed; z-index:3; inset-inline:0; box-sizing:border-box; margin:0; overflow-y:auto;
    padding:var(--space-8) var(--space-16); background:var(--color-surface); border-block-start:1px solid var(--color-border); }
  ${FIXES} li > p { font-size:var(--font-size-caption); line-height:1.4; }
  ${WARNINGS}, ${ORDER_FACTS} { position:fixed; z-index:3; inset-inline:0; box-sizing:border-box; max-inline-size:none; margin:0;
    padding:var(--space-8) var(--space-16); background:var(--color-surface); border-block-start:1px solid var(--color-border); }
  ${WARNINGS} { display:flex; flex-direction:column; justify-content:center; gap:var(--space-4); }
  ${WARNINGS} .check { display:block; margin:0; font-size:var(--font-size-caption); line-height:1.4; }
  ${ORDER_FACTS} { display:flex; flex-direction:column; justify-content:center; }
  ${ORDER_FACTS} .row { display:grid; grid-template-columns:auto minmax(0,1fr); gap:var(--space-8); padding-block:var(--space-4); font-size:var(--font-size-small); line-height:1.4; }
  ${ORDER_FACTS} .row > bdi { text-align:end; min-inline-size:0; overflow-wrap:anywhere; }
  ${ORDER_FACTS} > .row:last-child { border-block-end:0; }
}
@media (min-width:481px) and (max-width:720px) and (min-height:400px) {
  ${contextSized('approve', WARNINGS, '64px', APPROVAL_HEIGHT.wide, ' .approval-warnings')}
  ${contextSized('approve', KEPT_WARNINGS, '64px', APPROVAL_HEIGHT.wideKept, ' form.approve > p', '.approval-warnings')}
  ${contextSized('order', ORDER_FACTS, '128px', '104px')}
  ${contextSized('approve', FIXES, '112px', APPROVAL_HEIGHT.wide, ' .fixes')}
  ${contextSized('approve', KEPT_FIXES, '112px', APPROVAL_HEIGHT.wideKept, ' form.approve > p', '.fixes')}
  ${ORDER_FACTS} { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); align-content:center; gap:var(--space-4) var(--space-24); }
}
/* The cleanup (2026-11-26) - why a reply waits is on the band too: one more row of a set height above the warnings (or
   above the answers when there are none), and the region gives up that room as well. A longer sentence scrolls in its
   row. A short screen keeps it in the region, in the page's order. */
@media (max-width:480px) and (min-height:520px) {
  ${stateSized(APPROVAL_HEIGHT.phone, APPROVAL_HEIGHT.kept, '96px', '136px')}
}
@media (min-width:481px) and (max-width:720px) and (min-height:520px) {
  ${stateSized(APPROVAL_HEIGHT.wide, APPROVAL_HEIGHT.wideKept, '64px', '112px')}
}
@media (max-width:720px) and (min-height:520px) {
  ${STATE} { position:fixed; z-index:3; inset-inline:0; box-sizing:border-box; block-size:${STATE_ROOM}; max-inline-size:none; margin:0; overflow-y:auto;
    padding:var(--space-8) var(--space-16); background:var(--color-surface); border-block-start:1px solid var(--color-border);
    font-size:var(--font-size-caption); line-height:1.4; }
}
/* A narrow, very short screen cannot hold warnings, an editable box and three whole answers plus a reading
   region. Keep that complete decision in the existing scroll region, still above the tab bar. */
@media (max-width:480px) and (min-height:400px) and (max-height:519px) {
  ${shown('approve', ' .approval-warnings')} > .content, ${shown('approve', ' form.approve > p')}:has(.approval-warnings) > .content { margin-block-end:0; }
  ${ACTS}[data-band="approve"]:has(.approval-warnings) form.approve, ${WARNINGS}, ${KEPT_WARNINGS},
  ${ACTS}[data-band="approve"]:has(.approval-warnings) #approve .acts-more .btn { position:static; block-size:auto; inline-size:auto; }
  ${ACTS}[data-band="approve"]:has(.approval-warnings) form.approve { padding:0; }
  ${WARNINGS} { padding:0; border:0; }
  ${shown('approve', ' .fixes')} > .content { margin-block-end:0; }
  ${ACTS}[data-band="approve"]:has(.fixes) form.approve, ${FIXES},
  ${ACTS}[data-band="approve"]:has(.fixes) #approve .acts-more .btn { position:static; block-size:auto; inline-size:auto; }
  ${ACTS}[data-band="approve"]:has(.fixes) form.approve { padding:0; }
  ${FIXES} { padding:0; border:0; }
  ${ACTS}[data-band="approve"]:has(.fixes) form.approve textarea { flex:none; min-block-size:96px; resize:none; }
  ${ACTS}[data-band="approve"]:has(.approval-warnings) form.approve textarea { flex:none; min-block-size:96px; resize:none; }
}
.order-action-note { margin:var(--space-4) 0 0; font-size:var(--font-size-caption); line-height:1.3; color:var(--color-ink-secondary); }
/* A desk: the page's help door sits in the corner; the row keeps clear of it. */
@media (min-width:1100px) { .conversation-workspace .conv-top .dhead { padding-inline-end:var(--space-48); } }
.conversation-workspace .conversation-actions { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-12); margin:0; margin-inline-start:auto; }
.conversation-workspace .dhead .live + .conversation-actions { margin-inline-start:0; }
.conversation-workspace .conversation-actions .btn { min-height:44px; padding-block:var(--space-8); }
.conversation-workspace .catchup { grid-template-columns:auto minmax(0,1fr); column-gap:var(--space-12); row-gap:var(--space-4); padding:0; border:0; }
.conversation-workspace .catchup > .face-link { grid-row:1 / span 2; align-self:center; }
.conversation-workspace .catchup .face-l { inline-size:44px; block-size:44px; font-size:var(--font-size-base); }
.conversation-workspace .catchup h1.who { font-size:var(--font-size-base); font-weight:600; line-height:1.3; overflow-wrap:anywhere; }
.conversation-workspace .catchup .cu-where { line-height:1.3; }
.conversation-workspace .catchup .cu-line { grid-column:2; }
.conversation-workspace .conv-top .subline { margin:var(--space-4) 0 0; }
.conv-more { position:relative; }
.conv-more > summary { display:inline-flex; align-items:center; gap:var(--space-4); min-height:44px; padding-inline:var(--space-8); cursor:pointer; list-style:none;
  font-size:var(--font-size-small); color:var(--color-ink-secondary); border-radius:var(--radius-control); }
.conv-more > summary::-webkit-details-marker { display:none; }
.conv-more > summary::before { order:1; }
.conv-more[open] > summary, .conv-more > summary:hover { color:var(--color-ink); background:var(--color-sand); }
.conv-more-menu { position:absolute; inset-inline-end:0; inset-block-start:calc(100% + var(--space-4)); z-index:4; min-inline-size:240px; padding:var(--space-8);
  background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); }
/* A phone (N-3): the menu is as wide as the head's row and opens under "More", wherever in the row "More" came to
   rest — hung from the button's own edge it ran off a 320 px screen by more than half. */
@media (max-width:720px) {
  .conversation-workspace .conv-top .dhead { position:relative; }
  .conversation-workspace .conv-more { position:static; }
  .conversation-workspace .conv-more-menu { inset-inline:0; inset-block-start:auto; min-inline-size:0; margin-block-start:var(--space-4); }
}
.conv-more-menu form.testing { display:flex; flex-direction:column; align-items:stretch; gap:var(--space-4); margin:0; }
.conv-more-menu .btn { justify-content:flex-start; inline-size:100%; color:var(--color-ink); }
/* The thread: the page's own heading is the region's name, so it is kept for a reader and not drawn. */
.conversation-workspace .conv-thread { padding-block:var(--space-8); outline-offset:-2px; }
.conversation-workspace .conv-thread .block > h2 { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap; }
.conversation-workspace .conv-thread .block { margin:0; }
@media (max-width:1099px) { .conversation-workspace .conv-acts > .takeover:first-child { margin-block-start:0; padding-block-start:var(--space-8); } }
.conversation-workspace .conv-acts > .draft:first-child, .conversation-workspace .conv-acts > .flash + .draft { padding-block-start:var(--space-16); }
.conversation-actions .btn, .cp-head h2, .cp-attribution { display:flex; align-items:center; gap:var(--space-8); }
.conversation-workspace .draft { background:transparent; border:0; border-block-start:1px solid var(--color-border); border-radius:0; padding:var(--space-16) 0; }
.conversation-workspace .draft .top .as { display:inline-flex; align-items:center; gap:var(--space-8); }
.conversation-workspace .draft textarea { background:var(--color-surface); color:var(--color-ink); }
.conversation-workspace .draft .btn, .conversation-workspace .replyform .btn { background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); }
.conversation-workspace .draft .acts-more .btn, .conversation-workspace .draft .acts .btn:not(:first-child), .conversation-workspace .draft .fixes .btn, .conversation-workspace .draft .acts .btn[value="send"]:not(.send) { background:transparent; color:var(--color-ink); border-color:var(--color-control-line); }
/* One fill a card: confirming the order is the order card's act (it was drawn as a quiet button beside "Hand to me");
   "Suggest a reply" fills the box and sends nothing, so it is a quiet button beside the reply's own Send. */
.conversation-workspace #order .answer > form:first-child .btn { background:var(--color-ink); color:var(--color-surface); border-color:var(--color-ink); }
.conversation-workspace .replyform .reply-tools .btn { background:transparent; color:var(--color-ink); border:1px solid var(--color-control-line); }
.conversation-workspace .replyform .reply-tools .btn:not(:disabled):hover { background:var(--color-sand); border-color:var(--color-ink); }
.conversation-workspace .draft .acts-more .btn:not(:disabled):hover, .conversation-workspace .draft .acts .btn:not(:first-child):not(:disabled):hover, .conversation-workspace .draft .fixes .btn:hover, .conversation-workspace .draft .acts .btn[value="send"]:not(.send):hover { background:var(--color-sand); border-color:var(--color-ink); }
.conversation-tools { display:none; min-width:0; padding:var(--space-16); background:var(--color-paper); border-inline-start:1px solid var(--color-border); }
.conversation-workspace[data-tool-open] > .conversation-tools, .conversation-workspace:has(#customer:target) > .conversation-tools { display:block; }
.conversation-tools .panel { display:block; position:static; width:auto; height:auto; border:0; padding:0; background:none; box-shadow:none; }
.conversation-tools .panel-close, .conversation-tools .cp-back { display:none; }
.ct-head { margin-block-end:var(--space-16); }
.ct-head > a { display:inline-flex; min-height:44px; align-items:center; }
.ct-status:empty { display:none; }
.ct-recovery { display:flex; flex-wrap:wrap; align-items:center; gap:var(--space-8) var(--space-16); margin-block-end:var(--space-16); }
.ct-recovery[hidden] { display:none; }
.ct-recovery .deeper { margin:0; }
.ct-status, .cp-intro, .cp-allowance, .cp-history { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.copilot-panel { max-width:68ch; margin-inline:auto; overflow-wrap:anywhere; }
.cp-head h2 { font-size:var(--font-size-title); margin:0; }
.cp-head p { margin-block:var(--space-8) var(--space-16); }
.cp-prompts { display:flex; flex-direction:column; align-items:stretch; gap:var(--space-8); margin-block:var(--space-16); }
.cp-prompts form { margin:0; }
/* A suggested question is a control and is drawn as one: the quiet button's edge, its words at the start. */
.cp-prompts .btn.cp-prompt { width:100%; min-block-size:44px; text-align:start; justify-content:start; font-weight:400; background:var(--color-surface); color:var(--color-ink); border:1px solid var(--color-control-line); }
.cp-prompts .btn.cp-prompt:not(:disabled):hover { background:var(--color-sand); border-color:var(--color-ink); }
.cp-head p { font-size:var(--font-size-small); color:var(--color-ink-secondary); }
.cp-intro, .cp-question .cp-allowance { margin:0; font-size:var(--font-size-caption); }
/* The pane's heading takes the focus when it opens so a reader starts there; it is not a control and draws no ring. */
#copilot-title:focus { outline:none; }
.ct-head { position:relative; }
.ct-status { margin:0 0 var(--space-12); }
.cp-question { display:grid; gap:var(--space-8); margin-block:var(--space-16); }
.cp-question textarea { width:100%; min-width:0; resize:none; }
.cp-question button { justify-self:start; }
.cp-answer, .cp-suggestion blockquote { margin-block:var(--space-24); padding:var(--space-16); background:var(--color-assistant-wash); color:var(--color-ink); border:0; border-radius:var(--radius-panel); }
.cp-answer p, .cp-suggestion blockquote { white-space:pre-wrap; }
.cp-attribution { font-size:var(--font-size-small); }
.cp-sources h3, .cp-suggestion h3 { font-size:var(--font-size-base); margin-block:var(--space-24) var(--space-8); }
.reading-proof { grid-column:2 / -1; min-width:0; }
.reading-proof summary { min-height:44px; padding-block:var(--space-8); cursor:pointer; color:var(--color-accent); }
@media (max-width:560px) {
  .conversation-workspace .reasons li > span:nth-child(3) { grid-column:2 / -1; }
}
.cp-fact { border-block-end:1px solid var(--color-border); padding-block:var(--space-8); }
.cp-fact summary { cursor:pointer; min-height:44px; padding-block:var(--space-8); color:var(--color-accent); }
.cp-fact summary bdi { font-variant-numeric:tabular-nums; }
.cp-fact p, .cp-fact ul { margin-block:var(--space-8); }
.cp-suggestion blockquote { margin-inline:0; }
.cp-history { border-block-start:1px solid var(--color-border); margin-block-start:var(--space-24); padding-block-start:var(--space-16); }
/* THE UI CORRECTION (2026-11-13, audit F13) — opening Copilot moves nothing the owner was
   looking at. The list never leaves and the thread's own edge never moves: where the window is wide enough the pane is
   a third column at the far side (the thread gives it the room from its far edge). Where it is not, the pane takes the
   conversation's own place — never drawn over its words or its reply (V1-241) — with the way back first; the
   conversation keeps its place and its scroll under it (hidden, not removed) and is there again, unmoved, on closing.
   On a phone the pane is the whole screen, with the way back first (below). */
@media (min-width:1100px) {
  .conversation-workspace { display:grid; grid-template-columns:300px minmax(0,1fr); min-height:100dvh; align-items:start; }
  .conversation-workspace > .listpane { display:block; width:auto; padding-block:var(--space-16); background:var(--color-paper); border-inline-end:1px solid var(--color-border); position:sticky; top:0; height:100dvh; overflow-y:auto; }
  .conversation-workspace > .listpane, .conversation-workspace > .conv { grid-row:1; }
  .conversation-workspace > .conv { grid-column:2; padding:var(--space-16) var(--space-24) 0; }
  .conversation-tools { grid-row:1; position:sticky; top:0; box-sizing:border-box; max-height:100dvh; overflow-y:auto; overscroll-behavior:contain; }
}
@media (min-width:1100px) and (max-width:1299px) {
  .conversation-workspace[data-tool-open] > .conv, .conversation-workspace:has(#customer:target) > .conv { visibility:hidden; }
  .conversation-workspace > .conversation-tools { grid-column:2; block-size:100dvh; border-inline-start:0; background:var(--color-surface); padding-inline:var(--space-24); }
}
/* B2-V03: the global reduced-motion duration otherwise gives inherited visibility a 1 ms transition on
   every descendant, including the opener. Closing during that transition returns focus briefly, then loses it
   to BODY. This replacement and all its descendants must become visible immediately before focus returns. */
@media (min-width:1100px) and (max-width:1299px) and (prefers-reduced-motion:reduce) {
  .conversation-workspace > .conv, .conversation-workspace > .conv * { transition:none; }
}
@media (min-width:1300px) {
  /* The pane's close replaces its opener; no visible button jumps to the narrower column's far edge.
     Include the label and icon: reduced-motion's global 1 ms duration otherwise leaves those descendants
     visible for successive frames after their button has hidden, including in loading/error states. */
  .conversation-workspace [data-open-tool="ask"], .conversation-workspace [data-open-tool="ask"] * { transition:none; }
  .conversation-workspace[data-tool-open="ask"] [data-open-tool="ask"] { visibility:hidden; }
  .conversation-workspace[data-tool-open] .conv-acts { flex-basis:var(--conversation-acts-height, auto); flex-shrink:0; max-block-size:var(--conversation-acts-height, 62dvh); }

  .conversation-workspace[data-tool-open], .conversation-workspace:has(#customer:target) { grid-template-columns:300px minmax(0,1fr) 340px; }
  .conversation-workspace > .conversation-tools { grid-column:3; }
  /* The cleanup (2026-11-26) - beside the conversation the pane is closed by a mark at the end of its tabs: the
     conversation is on screen, so "Back to conversation" is its name for a reader, not a line of its own. */
  .conversation-workspace .ct-head { display:flex; align-items:stretch; padding-inline-end:calc(44px + var(--space-8)); }
  .conversation-workspace .ct-head > a.back { order:2; flex:none; inline-size:44px; margin:0; justify-content:center; font-size:0; text-decoration:none;
    color:var(--color-ink-secondary); border-block-end:1px solid var(--color-border); }
  .conversation-workspace .ct-head > a.back > * { display:none; }
  .conversation-workspace .ct-head > a.back::after { content:"×"; font-size:var(--font-size-title); line-height:1; }
  .conversation-workspace .ct-head > a.back:hover { color:var(--color-ink); }
}
@media (max-width:1099px) {
  .conversation-workspace[data-tool-open] > .conv, .conversation-workspace:has(#customer:target) > .conv { display:none; }
  .conversation-workspace[data-tool-open] > .conversation-tools, .conversation-workspace:has(#customer:target) > .conversation-tools { min-height:calc(100dvh - 80px); border:0; padding:var(--space-16) var(--space-12) var(--space-48); }
}
/* A desk-sized window: the head stays, the thread scrolls in its own region and opens on its newest message
   (a reversed column rests at its end), and the reply to act on is held under it. A short window, a phone, or a
   page zoomed until it is one, keeps the single page scroll. */
@media (min-width:1100px) and (min-height:640px) {
  .conversation-workspace > .conv { position:sticky; top:0; display:flex; flex-direction:column; block-size:100dvh; }
  .conversation-workspace .conv-top { flex:none; }
  .conversation-workspace .conv-thread { flex:1 1 0; min-block-size:120px; overflow-y:auto; display:flex; flex-direction:column-reverse; overscroll-behavior:contain; }
  .conversation-workspace .conv-thread-in { margin-block-end:auto; }
  .conversation-workspace .conv-acts { flex:0 1 auto; max-block-size:62dvh; overflow-y:auto; border-block-start:1px solid var(--color-border); padding-block-end:var(--space-16); overscroll-behavior:contain; }
  .conversation-workspace .conv-acts:empty { display:none; }
  .conversation-workspace .conv-acts > .draft:first-child { border-block-start:0; }
}
`;
