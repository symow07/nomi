import { describe, expect, it } from 'vitest';
import { GLASS_CSS } from '../../src/api/web/glassStyle.js';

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
  it('turns the glass solid when less transparency is asked for', () => {
    expect(GLASS_CSS).toContain('(prefers-reduced-transparency:reduce)');
  });
});
