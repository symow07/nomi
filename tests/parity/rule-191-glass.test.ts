import { describe, expect, it } from 'vitest';
import { GLASS_CSS } from '../../src/api/web/glassStyle.js';
import { TABS_SCRIPT } from '../../src/api/web/tabsScript.js';

// Rule 191, glass on a phone: the bar floats as frosted glass above the home indicator, nothing is drawn under the
// clock, and a conversation's head holds at the top.
describe('rule 191 · glass on a phone', () => {
  it('frosts the tab bar and floats it clear of the home indicator', () => {
    expect(GLASS_CSS).toMatch(/nav\.side\.side \{[^}]*backdrop-filter:blur/);
    expect(GLASS_CSS).toMatch(/nav\.side\.side \{[^}]*inset-block-end:max\(var\(--space-8\), calc\(env\(safe-area-inset-bottom\)/);
  });
  it('starts the page below the status bar, under a strip of glass', () => {
    expect(GLASS_CSS).toContain('.owner-shell .layout { box-sizing:border-box; padding-block-start:env(safe-area-inset-top); }');
    expect(GLASS_CSS).toMatch(/\.owner-shell::before \{[^}]*position:fixed[^}]*block-size:env\(safe-area-inset-top\)/);
  });
  it("holds a conversation's head at the top", () => {
    expect(GLASS_CSS).toMatch(/\.conv-top \{ position:sticky; inset-block-start:0;/);
  });
  it('slides one highlight to the tab pressed, made by the tab script', () => {
    expect(TABS_SCRIPT).toContain("pill.className = 'tab-pill';");
    expect(TABS_SCRIPT).toContain("nav.addEventListener('pointerdown'");
    // Right to left, the highlight is measured from the right edge it hangs from.
    expect(TABS_SCRIPT).toContain("direction === 'rtl' ? r.right - base.right : r.left - base.left");
    expect(GLASS_CSS).toMatch(/\.tab-pill:not\(\[data-still\]\) \{ transition:transform var\(--motion-max\) var\(--motion-spring\)/);
  });
  it('opens More as a solid card', () => {
    expect(GLASS_CSS).toMatch(/\.nav-more-menu \{[^}]*background:var\(--color-surface\)/);
  });
  it("draws a conversation's head in one row: back, the face, the name, the tools", () => {
    expect(GLASS_CSS).toMatch(/\.conv-top \{ position:sticky;[^}]*grid-template-columns:auto minmax\(0, 1fr\) auto/);
    expect(GLASS_CSS).toMatch(/> h1\.who \{ grid-column:2; grid-row:1;[^}]*text-overflow:ellipsis/);
    // Who else has it open is still shown.
    expect(GLASS_CSS).toContain(':not(.face-link, h1.who, .cu-line, .cu-ch, .cu-who) { display:none; }');
  });
  it('scrolls a conversation as one page, so its head and foot bar hold on a phone', () => {
    expect(GLASS_CSS).toContain('.owner-shell .layout:has(.conversation-workspace) { display:block; block-size:auto; }');
    expect(GLASS_CSS).toContain('.owner-shell .layout:has(.conversation-workspace) > .content { overflow:visible;');
    expect(GLASS_CSS).toMatch(/\.conv-top \{ inset-block-start:env\(safe-area-inset-top\); \}/);
    expect(GLASS_CSS).toMatch(/:has\(> \.takeover\.dock\) \{ position:sticky; inset-block-end:0;[^}]*backdrop-filter/);
  });
  it("opens the head's menus at full width at once, with no slide that measures them narrow", () => {
    expect(GLASS_CSS).toContain(':is(.conv-more, .conv-snooze)::details-content { transform:none; }');
    // Above the foot bar, and scrolls inside itself when taller than the screen.
    expect(GLASS_CSS).toMatch(/\.conv-top \{ position:sticky; inset-block-start:0; z-index:3;/);
    expect(GLASS_CSS).toContain('.conv-more-menu { max-block-size:70dvh; overflow-y:auto; }');
  });
  it("draws Done as one more plain icon in the phone head, level with the others", () => {
    expect(GLASS_CSS).toMatch(/\.conv-setaside:not\(\.is-aside\) \.btn\.conv-done:hover \{\s*background:transparent;[^}]*color:var\(--color-ink\)/);
    expect(GLASS_CSS).toContain('.conv-setaside:not(.is-aside) :is(.conv-snooze, .btn.conv-done) { block-size:40px; }');
  });
  it("keeps Nomi's seal and Hand to me inside the foot bar's rim", () => {
    expect(GLASS_CSS).toContain('.card.takeover.dock:not(.is-quiet) { padding:var(--space-8); padding-inline-start:var(--space-12);');
  });
  it('turns the glass solid when less transparency is asked for', () => {
    expect(GLASS_CSS).toContain('(prefers-reduced-transparency:reduce)');
    // The conversation's foot bar is solid too.
    expect(GLASS_CSS).toMatch(/prefers-reduced-transparency:reduce\) \{[^}]*:has\(> \.takeover\.dock\) \{ background:var\(--color-surface\)/);
  });
});
