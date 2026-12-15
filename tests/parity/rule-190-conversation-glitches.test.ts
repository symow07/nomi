/**
 * Rule 190 (the owner, 2026-12-15, on a screen recording and two pictures of the conversation page): a menu opened from
 * the head is never crossed by the messages under it, Copilot's fold-away control stays on the head's line when the
 * pane opens, Copilot's box shows no white or grey outside its ring and says its whole question where there is room,
 * and a pressed button never grows dots after its word.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (f: string): string => readFileSync(`src/api/web/${f}`, 'utf8');
const desk = read('conversationDeskStyle.ts');
const lift = read('liftStyle.ts');
const layout = read('layout.ts');
const polish = read('polishStyle.ts');

describe('rule 190 · the conversation page holds still', () => {
  it('the head is lifted over the thread and the reply bar, and its menus over the rest of the head', () => {
    // A details menu fades through its own layer (layout.ts ::details-content); only the head's own place in the
    // stacking order keeps the thread's bubbles (and the phone's fixed reply bar, z-index 3) from painting across it.
    expect(desk).toContain('${WS} .conv-top { position:relative; z-index:4; }');
    expect(desk).toContain('${WS} .conv-top > .dhead, ${WS} .conv-top .conversation-actions { z-index:2; }');
  });

  it("Copilot's fold-away control and title share the middle line of the head's 44 px buttons", () => {
    expect(desk).toMatch(/\.ct-head > a\.back \{ inline-size:36px; block-size:36px; min-block-size:36px; inset-block-start:var\(--space-4\);/);
    expect(desk).toContain('${WS} .conversation-tools .copilot-panel > .cp-head { min-block-size:44px; }');
  });

  it("Copilot's box has its ring's corners and no fill of its own outside the white", () => {
    const ring = polish.match(/\.cp-orbit > span \{[^}]*\}/)?.[0] ?? '';
    expect(ring).toContain('border-radius:var(--radius-panel)');
    expect(lift).toContain('.owner-shell .layout .content main .cp-composer textarea:not(.bare):is(*, :hover, :focus) { border-color:transparent; border-radius:var(--radius-panel); background-color:transparent; }');
  });

  it('from 1440 wide the pane is wide enough for "Ask about this customer" (and the French and Spanish)', () => {
    const wide = desk.match(/@media \(min-width:1440px\) and \(min-height:640px\) \{[^@]*\}\n\}/)?.[0] ?? '';
    expect(wide).toContain('grid-template-columns:300px minmax(0, 1fr) calc(376px + var(--space-8))');
    expect(wide).toContain('inline-size:376px;');
    expect(wide).toContain('margin-inline-end:calc(-376px - var(--space-8))');
  });

  it('a button on its way keeps its word alone: no dots, no breathing', () => {
    expect(layout).not.toMatch(/\.btn\[aria-busy="true"\]::after/);
    expect(layout).toContain('.btn[aria-busy="true"] { cursor:progress; }');
  });
});
