/**
 * Rule 170 (the owner, 2026-12-12): no word is cut. Each pin below is a place where a word was cut, found by
 * tools/clip-scan.mjs on every page in five languages at 1440 and 390 wide.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FIT_CSS } from '../../src/api/web/fitStyle.js';

const layout = readFileSync('src/api/web/layout.ts', 'utf8');

describe('rule 170 · no word is cut', () => {
  it('the sheet is the last one in the split sheet, so no area sheet sizes these parts after it', () => {
    expect(layout).toMatch(/const SPLIT_SHEET = sheet\('split', [^;]*\+ FIT_CSS\);/);
  });

  it('a filter list is as wide as its longest choice: the row wraps, its fields never shrink below their words', () => {
    expect(FIT_CSS).toContain('.fbar .fbar-f:not(.fbar-q) { flex:0 1 auto; min-inline-size:auto; }');
    expect(FIT_CSS).toContain('.fbar .fbar-f > select { inline-size:auto; max-inline-size:none; }');
    // Customers and Orders: not six equal columns that cut "All channels" to "All channe".
    expect(FIT_CSS).toContain('.owner-shell main form.ca-filters .fbar-fields { display:flex; flex-wrap:wrap; }');
    expect(FIT_CSS).toContain('.owner-shell main form.ca-filters .fbar-fields select { field-sizing:content; min-inline-size:8rem; }');
  });

  it('the calendar filter and a team member\'s role keep their lists whole', () => {
    expect(FIT_CSS).toContain('.owner-shell main form.cal-filter .fld { inline-size:auto; min-inline-size:11rem; }');
    expect(FIT_CSS).toContain('.tm-role > select { min-inline-size:max-content; }');
  });

  it('words wrap before they are cut; a switch\'s word never breaks', () => {
    expect(FIT_CSS).toMatch(/\.fc-l \{ white-space:normal;/);
    expect(FIT_CSS).toMatch(/\.fc-mn \{ white-space:normal;/);
    expect(FIT_CSS).toContain('.set-switch .set-state { white-space:nowrap; }');
  });

  it('what already fits keeps its look: on a phone the filters stay two to a row and quiet hours side by side', () => {
    const phone = FIT_CSS.replace(/@media \(min-width:721px\) \{[\s\S]*?\n\}\n/g, '');
    expect(phone).not.toMatch(/\.fbar|ca-filters/);
    // Quiet hours stay side by side; their arrow sits nearer the edge, so "No quiet hours" fits whole in English.
    expect(FIT_CSS).toContain('.owner-shell main .quiet-one > select:not(.bare):not([multiple]) { padding-inline-end:calc(var(--space-8) + 16px + var(--space-4));');
  });

  it('the channel board shows only which places are connected: no reason line under the word', () => {
    expect(FIT_CSS).not.toContain('sb-why');
  });

  it('where nothing else fits, the end shows "…" instead of half a letter', () => {
    expect(FIT_CSS).toContain('.owner-shell select:not([multiple]) { text-overflow:ellipsis; }');
    expect(FIT_CSS).toContain('.owner-shell input { text-overflow:ellipsis; }');
  });
});
