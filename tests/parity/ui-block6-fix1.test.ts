// UI Block 6 · fix round 1 (the tester's four points on e8cdcf55).
// 1. F33: on a phone a selling question and its Next fit above the tab bar — the step row stays one row, the spacing
//    is tighter and the told box is shorter at rest (taller on focus). Measured by the fit probe at 390x844, five languages.
// 2. F32: the Follow-ups fold's summary line is in the page's language: every string on it has a key in all five catalogues.
// 3. F39: the Results scope sentence, every assistantArea.* key and the pager's "of" are translated.
// 4. The live-refresh pin's comment states the limit it asserts.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { messages, t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { followUpSection as renderFollowUpRule } from './employee-screens.js';
import { renderReport } from '../../src/api/web/reports.js';
import { FIXTURE_REPORT, REPORT_OPTIONS } from './reports-fixture.js';
import { renderAssistantActivity } from '../../src/api/web/assistantActivity.js';
import type { AssistantActivityRow } from '../../src/db/assistantActivity.js';
import type { AssistantPage } from '../../src/db/assistantKnowledge.js';
import { withAssistantName } from '../../src/api/web/say.js';
import { withoutIsolates } from './isolates.js';

const src = (f: string) => readFileSync(new URL(f, import.meta.url), 'utf8');
const OTHER = LOCALES.filter((l) => l !== 'en');
const translated = (k: MessageKey) => {
  for (const l of OTHER) expect(messages[l][k], `${l} ${k}`).not.toBe(messages.en[k]);
};

describe('UI Block 6 fix 1 · F33 — a selling question and its Next fit a phone', () => {
  it('the step row stays one row; spacing and the told box at rest are tightened, on a phone only', () => {
    const layout = src('../../src/api/web/layout.ts');
    // The navigation block (2026-11-25): Settings' page chooser above the step is gone (the shell's chooser is the one),
    // so its tightening went with it.
    expect(layout).not.toContain('sa-page-chooser');
    const at = layout.indexOf('  @media (max-width:600px) {\n    .hs-step { margin-bottom:0;');
    expect(at).toBeGreaterThan(0);
    const block = layout.slice(at, layout.indexOf('\n  }\n', at));
    for (const rule of [
      '.hs-step { margin-bottom:0; flex-wrap:nowrap; }',
      '.hs-step > .back { flex:none; }',
      '.hs-step > .hs-where { min-inline-size:0; justify-content:flex-end; text-align:end; }',
      '.hs-step ~ h1.page { margin-bottom:var(--space-12); }',
      '.hs-step ~ .pform { margin-top:0; gap:var(--space-8); }',
      '.hs-step ~ .pform .choices { row-gap:0; }',
      '.hs-step ~ .pform textarea[name="told"] { block-size:5rem; }',
      '.hs-step ~ .pform textarea[name="told"]:focus { block-size:8.5rem; }',
    ]) expect(block, rule).toContain(rule);
    // nothing is hidden by it
    expect(block).not.toMatch(/display:\s*none|visibility:\s*hidden|clip/);
  });
});

describe('UI Block 6 fix 1 · F32 — the Follow-ups summary in the page\'s language', () => {
  const keys: MessageKey[] = ['followUp.title', 'followUp.on', 'followUp.off', 'followUp.day', 'followUp.days'];
  it('every string on the summary line has a key in all five catalogues, the French its own', () => {
    for (const k of keys) { for (const l of LOCALES) expect(t(l, k), `${l} ${k}`).not.toBe(''); translated(k); }
  });
  it('on a non-English page the summary carries no English and no lang="en" mark', () => {
    for (const l of OTHER) {
      for (const rule of [{ enabled: false, delayDays: 2, wording: '' }, { enabled: true, delayDays: 1, wording: 'Hi' }]) {
        // Rule 104 — the rule is a section of Reply permissions, nothing folded: what the summary said is the section's
        // heading, and (to staff, who are given no fields) its state and its days in words.
        const html = withoutIsolates(renderFollowUpRule(l, rule, false));
        // Jury fix D6 — the rule is a page of its own: what the summary said is that page's title.
        const heading = html.slice(html.indexOf('<h1 class="page">'), html.indexOf('</h1>'));
        expect(heading, l).not.toContain('lang="en"');
        expect(heading, l).toContain(t(l, 'perm.d6.followUps'));
        const values = [...html.matchAll(/<span class="fr-value">([\s\S]*?)<\/span>/g)].map((m) => m[1]!);
        expect(values, l).toHaveLength(2);
        for (const v of values) {
          expect(v, l).not.toContain('lang="en"');
          for (const word of ['Off', 'On', 'days', '1 day']) expect(v, `${l} ${word}`).not.toContain(word);
        }
        expect(values[0], l).toBe(t(l, rule.enabled ? 'followUp.on' : 'followUp.off'));
      }
    }
  });
  it('the days list is in the page\'s language too, not marked English', () => {
    const html = renderFollowUpRule('ar', { enabled: false, delayDays: 2, wording: '' }, true);
    expect(html).not.toMatch(/<option[^>]*lang="en"/);
  });
});

const ROWS: AssistantActivityRow[] = [
  { id: 'check:4', kind: 'spotcheck_pass', capability: null, at: new Date('2026-11-23T08:12:00Z'), why: null, language: null, conversationId: '00000000-0000-4000-8000-000000000001' },
];
const PAGE: AssistantPage<AssistantActivityRow> = { rows: ROWS, total: 61, page: 2, pageSize: 50, from: 51, to: 51, next: null, prev: 1 };

describe('UI Block 6 fix 1 · F39 — the Results scope, the assistant area and the pager translated', () => {
  it('every assistantArea.* key is translated in zh / ar / es / fr', () => {
    const area = (Object.keys(messages.en) as MessageKey[]).filter((k) => k.startsWith('assistantArea.'));
    expect(area.length).toBeGreaterThan(20);   // six descriptions and hints left in the text cleanup (2026-11-26)
    // The conversation redrawn (the owner, 2026-11-29): Copilot is a name, the same in every language.
    for (const k of area) if (k !== 'assistantArea.ask') translated(k);
  });
  it('the report header is its title and its period: no sentence says what the rows under it already name', () => {
    for (const l of ['en', ...OTHER] as const) {
      const html = renderReport(FIXTURE_REPORT, l, REPORT_OPTIONS);
      expect(html, l).not.toContain('results-scope');
      expect(html, l).toContain('class="results-header"');
    }
  });
  it('the pager says its range in the page\'s language: no English "of"', () => {
    for (const l of OTHER) {
      const html = withoutIsolates(withAssistantName('Lily', () => renderAssistantActivity(PAGE, l, 'all')));
      const pager = html.slice(html.indexOf('aa-pager-above'), html.indexOf('</nav>', html.indexOf('aa-pager-above')));
      expect(pager, l).not.toMatch(/\bof\b/);
      expect(pager, l).toContain(t(l, 'assistantArea.previous'));
    }
  });
});

describe('UI Block 6 fix 1 — the live-refresh pin says the limit it asserts', () => {
  // UI Block 7's F34 fix round raised the ceiling to 59,800 (Copy moved into the script), UI Block 9's F07 to 60,400 (the
  // filter bar's phone fold), F10 to 61,500 (a record part's Cancel and Escape); the rule is the same: the
  // comment above the ceiling names the limit it asserts and what was measured, Block 6's 58,800 / 58,766 kept in it.
  // The settings overhaul (rule 104) raised it to 65,200: unsaved changes and the list with search live in the script.
  // Jury fix C8 raised it to 65,700: the iPhone's home-screen card on Today. C9's review to 66,300: who has it open, live.
  // Jury fixes A5 raised it to 66,800: a filter applies when a choice changes. H1 to 67,100: "Add to reply". H5 to
  // 68,500: Copilot's box answers inside its side panel. Rule 148 to 68,600: a face fetches the customer preview.
  // The alignment audit (M1, M2) to 69,500: the desk's help beside the page, an opened reply fold in view.
  // Rule 156 to 70,100: Settings' close goes back where it opened, and a page prepared long ago is read again.
  // Rule 157 to 73,700: only a real change asks before leaving, and in Nomi's own dialog.
  // The owner (2026-12-11) to 75,300: a page's notice goes to the corner with an X.
  // Rule 166 (2026-12-11) to 76,100: Today's deck of cards and its tabs. The owner (2026-12-14) to 77,300: the deck
  // moves as a pile of cards. Then to 77,600: one swipe moves one card; Settings' close from every page in its window.
  // Rule 191 (2026-12-15) to 79,400: Nomi installs from the browser.
  // 2026-12-17 to 84,100: the Inbox and an open conversation draw a new message in place.
  it('the comment above the 84,100 ceiling names 84,100 and what it measured', () => {
    const test = src('./live-refresh.test.ts');
    const at = test.indexOf('toBeLessThan(84_100)');
    expect(at).toBeGreaterThan(0);
    const comment = test.slice(test.lastIndexOf('// Block 2 fix round 2', at), at);
    expect(comment).toContain('84,100');
    expect(comment).toContain('84,004');
    expect(comment).toContain('79,400');
    expect(comment).toContain('79,351');
    expect(comment).toContain('77,600');
    expect(comment).toContain('77,497');
    expect(comment).toContain('77,300');
    expect(comment).toContain('77,284');
    expect(comment).toContain('76,100');
    expect(comment).toContain('76,071');
    expect(comment).toContain('75,300');
    expect(comment).toContain('75,284');
    expect(comment).toContain('73,700');
    expect(comment).toContain('73,675');
    expect(comment).toContain('70,100');
    expect(comment).toContain('70,023');
    expect(comment).toContain('69,500');
    expect(comment).toContain('69,440');
    expect(comment).toContain('68,600');
    expect(comment).toContain('68,532');
    expect(comment).toContain('68,500');
    expect(comment).toContain('68,403');
    expect(comment).toContain('67,100');
    expect(comment).toContain('67,000');
    expect(comment).toContain('66,800');
    expect(comment).toContain('66,741');
    expect(comment).toContain('66,300');
    expect(comment).toContain('66,255');
    expect(comment).toContain('65,700');
    expect(comment).toContain('65,646');
    expect(comment).toContain('65,200');
    expect(comment).toContain('64,636');
    expect(comment).toContain('61,500');
    expect(comment).toContain('61,378');
    expect(comment).toContain('60,400');
    expect(comment).toContain('60,294');
    expect(comment).toContain('59,800');
    expect(comment).toContain('59,767');
    expect(comment).toContain('58,800');
    expect(comment).toContain('58,766');
  });
});
