import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

/**
 * Jury fixes, A5 — ONE PLACE FOR A FORM'S ACT (DESIGN-8, DESIGN-34; `docs/architecture/UI-PATTERNS.md` §11). Settings' Save sits at
 * the form's end on the start side; the other form rows (a card's acts, an edit fold's acts, the save bar) sit there
 * too, so "Save" and "Add to the team" are never on opposite sides of the screen.
 */
const read = (f: string): string => readFileSync(new URL(`../../src/api/web/${f}`, import.meta.url), 'utf8');

describe('A5 · a form\'s act sits in one place', () => {
  it('the settings Save row starts on the start side', () => {
    const rule = /\.set-save\{([^}]*)\}/.exec(read('settingsAreaStyle.ts'))![1];
    expect(rule).toContain('display:flex');
    expect(rule).not.toMatch(/justify-content:(flex-)?end|margin-inline-start:auto/);
  });

  it('a card\'s acts, the save bar and an edit fold\'s acts start there too', () => {
    const layout = read('layout.ts');
    expect(/\n  \.fr-acts \{([^}]*)\}/.exec(layout)![1]).toContain('justify-content:flex-start');
    expect(/\.savebar \{([^}]*)\}/.exec(layout)![1]).toContain('justify-content:flex-start');
    expect(/\.ef-fold \.fr-acts\{([^}]*)\}/.exec(read('editFoldStyle.ts'))![1]).toContain('justify-content:flex-start');
  });
});
