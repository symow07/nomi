import { describe, expect, it } from 'vitest';
import { CONVERSATION_DESK_CSS } from '../../src/api/web/conversationDeskStyle.js';
import { CONVERSATION_CSS } from '../../src/api/web/conversationStyle.js';

/**
 * JURY FIXES, THREAD F, F7 (2026-12-07) — a phone's conversation head in two rows. It stood 269 px over a 390 px
 * screen (the way back and three doors; Done and snooze; the face and the name; the state; who holds it, each a row).
 * Measured after, at 360 and 390 px in en, ar, fr, es and zh: 135 px. Below 360 px, and when the conversation is set
 * aside, Done keeps a row of its own; the way back's word is what gives way where a language's words are long.
 */
const block = (css: string, query: string): string => {
  const at = css.indexOf(query);
  expect(at, query).toBeGreaterThanOrEqual(0);
  let depth = 0, i = css.indexOf('{', at);
  const start = i + 1;
  for (; i < css.length; i++) { if (css[i] === '{') depth++; else if (css[i] === '}' && --depth === 0) break; }
  return css.slice(start, i);
};
const F7 = CONVERSATION_DESK_CSS.indexOf('Jury fix F7');
const phone = block(CONVERSATION_DESK_CSS.slice(F7), '@media (max-width:720px) {');
const small = block(CONVERSATION_DESK_CSS.slice(F7), '@media (max-width:359px) {');

describe('F7 · the phone conversation head in two rows', () => {
  it('the first row is the way back, Done and snooze, Copilot, More and "?", in that order', () => {
    expect(phone).toContain('grid-template-areas:"back aside cp more help" "live live live live live"');
    expect(phone).toMatch(/\.conversation-actions > \.conv-setaside \{ grid-area:aside;/);
    expect(phone).toMatch(/\.conversation-actions > \.help-door \{ grid-area:help; \}/);
  });
  it('the way back gives way first: one line, ending in an ellipsis', () => {
    expect(phone).toContain('grid-template-columns:minmax(0, 1fr) auto auto auto auto');
    expect(phone).toMatch(/\.dhead > \.back \{[^}]*text-overflow:ellipsis;[^}]*white-space:nowrap;/);
  });
  it('the second row is the face, the name with the state under it, and who holds it at the end', () => {
    expect(phone).toContain('grid-template-areas:"face who assign" "face lang assign" "face state assign"');
    expect(phone).toMatch(/> \.cu-who \{ grid-area:assign;/);
  });
  it('a long set-aside line, or a screen under 360 px, gives Done its own row', () => {
    expect(phone).toMatch(/:has\(\.conv-setaside\.is-aside\) \.dhead \{[^}]*"back cp more help" "aside aside aside aside"/);
    expect(small).toContain('"back cp more help" "aside aside aside aside"');
    expect(small).toContain('"face state state"');
  });
  it('the snooze menu hangs from the row, as wide as it, not from the clock', () => {
    expect(phone).toMatch(/\.conv-top \.conv-snooze \{ position:static; \}/);
  });
  it('every control in the head keeps a 44 px target', () => {
    expect(phone).toContain('line-height:44px');
    expect(phone).toContain('.conv-assign :is(select, .btn) { min-block-size:44px; }');
  });
  it('the More and snooze menus read down their start edge, over the owner\'s centred button rule', () => {
    expect(CONVERSATION_CSS).toContain('.owner-shell .conv-more-menu .btn { justify-content:flex-start; text-align:start; }');
  });
});
