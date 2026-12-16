import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { renderSurveys, renderSurveySettings } from '../../src/api/web/surveys.js';

/**
 * Jury fixes, A5 — ON AND OFF, ONE WAY EACH (DESIGN-22; `docs/architecture/UI-PATTERNS.md` §2). The shape says when a change counts:
 * the switch (`rowSwitch`, a button with role="switch") acts at once; a tick box is a field that waits for the page's
 * Save. So the switch's track is never drawn on a tick box, and an on/off that acts at once is never a button labelled
 * "Turn on".
 */
const web = new URL('../../src/api/web/', import.meta.url);
const sources = readdirSync(web).filter((f) => f.endsWith('.ts')).map((f) => ({ f, s: readFileSync(new URL(f, web), 'utf8') }));

describe('A5 · one switch', () => {
  it('only the shared switch draws the switch\'s track', () => {
    const drawn = sources.filter(({ f, s }) => !f.endsWith('Style.ts') && f !== 'settingsPage.ts' && s.includes('set-track')).map(({ f }) => f);
    expect(drawn).toEqual([]);
  });

  it('feedback is turned on and off by the switch; staff read the state', () => {
    const facts = { on: false, asked: 0, answered: 0, average: null, business: 'Shop' } as unknown as Parameters<typeof renderSurveys>[1];
    // Rule 203: the switches live on Settings › Feedback questions; Customers › Feedback shows their state.
    const owner = renderSurveySettings('en', facts, { isOwner: true } as unknown as Parameters<typeof renderSurveySettings>[2]);
    expect(owner).toMatch(/<form method="post" action="\/app\/surveys" class="set-act"><input type="hidden" name="on" value="1" \/><button class="set-switch" type="submit" role="switch" aria-checked="false"/);
    expect(owner).not.toContain('Turn on</button>');
    const staff = renderSurveySettings('en', facts, { isOwner: false } as unknown as Parameters<typeof renderSurveySettings>[2]);
    expect(staff).not.toContain('role="switch"');
    expect(renderSurveys('en', facts, [], { isOwner: true } as unknown as Parameters<typeof renderSurveys>[3], new Date())).not.toContain('role="switch"');
    expect(staff).toContain('class="pill"');
  });
});
