import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { filterBar } from '../../src/api/web/filterBar.js';

/**
 * Jury fixes, A5 — FILTERS APPLY ON CHANGE (DESIGN-27; `docs/architecture/UI-PATTERNS.md` §1). Picking a value in a filter shows the
 * result at once: the form carries `data-apply`, its Apply button `data-apply-btn`, and the shared script submits the
 * form on change and puts the button out of sight. With no script the button is drawn and works as before.
 */
const web = new URL('../../src/api/web/', import.meta.url);
const sources = readdirSync(web).filter((f) => f.endsWith('.ts')).map((f) => ({ f, s: readFileSync(new URL(f, web), 'utf8') }));

/** Apply buttons that are not a filter, each with why. */
const NOT_A_FILTER: Record<string, string> = {
  // Ticking an account in or out of the overview's scope is a choice of several boxes made together, inside a fold.
  'booksOverview.ts': 'the scope is several boxes chosen together',
  // Already only drawn without a script: the select applies itself.
  'splitInbox.ts': 'inside <noscript>',
};

describe('A5 · filters apply on change', () => {
  it('every Apply button is a filter button the script hides, or is named here with its reason', () => {
    const bare = sources.flatMap(({ f, s }) => s.split('\n')
      .filter((line) => /<button[^>]*>\$\{[^}]*'verb\.apply'/.test(line) && !line.includes('data-apply-btn'))
      .map(() => f)).filter((f) => !NOT_A_FILTER[f]);
    expect(bare).toEqual([]);
  });

  it('a filter bar with choices applies on change; a search box alone still waits for Enter', () => {
    const withChoices = filterBar({ locale: 'en', action: '/x', name: 'Find', search: { label: 'Search', control: '<input type="search" name="q">' },
      fields: [{ label: 'State', control: '<select name="s"><option>All</option></select>' }], submit: 'Apply' });
    expect(withChoices).toMatch(/<form[^>]*data-apply[ >]/);
    expect(withChoices).toMatch(/<button[^>]*data-apply-btn[^>]*>Apply<\/button>/);
    const alone = filterBar({ locale: 'en', action: '/x', name: 'Find', search: { label: 'Search', control: '<input type="search" name="q">' }, submit: 'Search' });
    expect(alone).not.toContain('data-apply');
  });

  it('the shared script submits on change, never on a typed search, and hides the button only when it runs', () => {
    const script = sources.find(({ f }) => f === 'liveScript.ts')!.s;
    expect(script).toContain('function applyOnChange()');
    expect(script).toContain('applyOnChange();');
    expect(script).toMatch(/\^\(search\|text\)\$/);
    expect(script).toContain("querySelectorAll('[data-apply-btn]')");
    expect(script).toContain("hasAttribute('data-apply')");
    // No page keeps an inline handler of its own for this.
    expect(sources.filter(({ s }) => s.includes('onchange="(this.form')).map(({ f }) => f)).toEqual([]);
  });
});
