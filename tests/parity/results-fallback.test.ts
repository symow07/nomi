import { describe, it, expect } from 'vitest';
import { renderReport } from '../../src/api/web/reports.js';
import { FIXTURE_REPORT, EMPTY_REPORT, REPORT_OPTIONS } from './reports-fixture.js';
import { renderEmployeeScreen, type EmployeeProfile } from '../../src/api/web/employee.js';
import { shell } from '../../src/api/web/layout.js';
import { withAssistantName } from '../../src/api/web/say.js';
import { unisolatedEnglish } from './english-isolates.js';
import { linkedCss } from './linked-css.js';

const employee: EmployeeProfile = { knows: 0, assistantNamed: true, spotChecks: [], hireDate: null, stage: 'partial', canDo: [], needConfirm: [], capabilities: [], growth: [], promoted: false, conditions: [], products: 0, words: 0, answering: true, chosen: null, pendingName: null };
const pages = () => ({
  // Jury K1 — Results, the Monthly report and their tabs became the one Reports page.
  reports: renderReport(FIXTURE_REPORT, 'ar', REPORT_OPTIONS),
  empty: renderReport(EMPTY_REPORT, 'ar', REPORT_OPTIONS),
  assistant: renderEmployeeScreen('month', employee, 'ar', null),
});
describe('F3 · English fallback stays isolated on Arabic Results pages', () => {
  it('detects bare sentences and wrappers that do not isolate the words', () => {
    expect(unisolatedEnglish('<p>Customer activity.</p>')).toHaveLength(1);
    expect(unisolatedEnglish('<span dir="auto">Customer activity.</span>')).toHaveLength(1);
    expect(unisolatedEnglish('<p><bdi lang="en" dir="ltr">Customer activity.</bdi></p>')).toEqual([]);
  });
  for (const view of ['reports', 'empty', 'assistant'] as const) it(view, () => {
    const html = withAssistantName('ياسمين', () => shell({ locale: 'ar', title: 'Nomi', path: '/app/results', active: 'analytics', bodyHtml: pages()[view] }));
    expect(unisolatedEnglish(html)).toEqual([]);
  });
  it('keeps the fallback text aligned with its parent', () => {
    const css = linkedCss(shell({ locale: 'ar', title: 'Nomi', path: '/app/results', active: 'analytics', bodyHtml: '' }));
    expect(css).toMatch(/bdi\[lang="en"\]\s*\{[^}]*text-align:\s*match-parent/);
  });
});
