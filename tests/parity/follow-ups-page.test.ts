import { describe, expect, it } from 'vitest';
import { renderFollowUps } from '../../src/api/web/followUps.js';
import { renderEmployee, PERMISSIONS_SAVE, FOLLOW_UPS_PAGE } from '../../src/api/web/employee.js';
import { OWNER_VIEW } from '../../src/core/conversation/people.js';
import { NEW_PROFILE as profile, followUpSection as renderFollowUpRule } from './employee-screens.js';
import type { FollowUpRun } from '../../src/db/followUps.js';
import { buttonsAndDoors } from './buttons-and-doors.js';
import { FOLLOW_UPS_EN } from '../../src/core/owner/i18n/followUps.js';
import { readFileSync } from 'node:fs';
import { renderReport } from '../../src/api/web/reports.js';
import { FIXTURE_REPORT, FIXTURE_FIGURES, REPORT_OPTIONS } from './reports-fixture.js';
import { messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';
const now = new Date('2031-05-03T09:00:00Z');
const run: FollowUpRun = {
  id: '00000000-0000-4000-8000-000000000001', business_id: 'b', client_id: 'c', conversation_id: 'conversation',
  source_quote_id: 'quote', source_outbound_id: 'outbound', episode_message_id: null, episode_key: 'c',
  channel: 'whatsapp', quoted_at: new Date('2031-05-01T09:00:00Z'), due_at: now, delay_days: 2, wording: 'My words',
  state: 'scheduled', reason: null, draft_id: null, presented_at: null, answered_after_approval: false,
};
// Rule 104 — the follow-up rule is a section of Settings › Assistant › Reply permissions: its three fields wait for
// the page's one Save (`PERMISSIONS_SAVE`, which calls the same `readFollowUpRule` and `saveFollowUpRule`).
describe('Follow-up owner states', () => {
  it('lists every new English-only sentence for native review, with no invented translations', () => {
    const doc = readFileSync(new URL('../../docs/product/NATIVE-REVIEW-UI.md', import.meta.url), 'utf8');
    for (const [key, text] of Object.entries(FOLLOW_UPS_EN)) expect(doc).toContain(`| \`${key}\` | ${text} |`);
  });
  for (const locale of ['en', 'ar'] as const) {
    // Rule 121: the Arabic page says these in Arabic. A sentence's words as written, the part around a placeholder.
    const said = (k: MessageKey, part = 0): string => messages[locale][k].split(/\{\w+\}/)[part]!.trim();
    it(`${locale}: the off rule has labelled controls, exact preview, and no grant promise`, () => {
      const html = renderFollowUpRule(locale, { enabled: false, delayDays: 2, wording: 'My <exact> words' }, true);
      // Jury fix D6 — the rule is a page of its own, inside that page's one form, which its own Save sends; Reply
      // permissions only links to it.
      const form = html.slice(html.indexOf(`<form method="post" action="${FOLLOW_UPS_PAGE}"`));
      expect(html.indexOf(`<form method="post" action="${FOLLOW_UPS_PAGE}"`)).toBeGreaterThan(0);
      const whole = renderEmployee(profile, locale, null, OWNER_VIEW, { followUps: { enabled: false, delayDays: 2, wording: 'My <exact> words' } });
      expect(whole).not.toContain('follow-up-wording');
      expect(whole).toContain(`href="${FOLLOW_UPS_PAGE}"`);
      expect(PERMISSIONS_SAVE).not.toBe(FOLLOW_UPS_PAGE);
      expect(form).toContain('data-save');
      expect(form.indexOf('id="follow-ups"')).toBeGreaterThan(0);
      expect(form.indexOf('id="follow-ups"')).toBeLessThan(form.indexOf('</form>'));
      expect(html).toContain('for="follow-up-enabled"');
      expect(html).toContain('for="follow-up-wording"');
      expect(html).toContain('for="follow-up-delay"');
      // The words exactly as saved, in the field that holds them: escaped, nothing added.
      expect(html).toContain('dir="auto" aria-describedby="follow-up-words-help">My &lt;exact&gt; words</textarea>');
      expect(html).toContain(said('followUp.intro'));
      expect(html).toContain(said('followUp.future'));
      expect(html).not.toContain('checked');
      // Nothing on the page is still English, so nothing is marked as English (layout.ts `fallbackHtml`).
      expect(html.includes('<bdi lang="en" dir="ltr">')).toBe(false);
      expect(html.match(/<button[^>]*type="submit"[^>]*>/g)).toHaveLength(1);   // the page's Save (the template's), and no other
      expect(buttonsAndDoors(whole)).toEqual([]);
    });
    it(`${locale}: staff can read the rule and run but cannot save or skip`, () => {
      const html = renderFollowUpRule(locale, { enabled: true, delayDays: 2, wording: 'My words' }, false)
        + renderFollowUps(locale, [run], false, now);
      expect(html).toContain('My words');
      expect(html).toContain(said('followUp.run'));
      expect(html).not.toMatch(/<form|<button/);
    });
    it(`${locale}: due, closed and canceled states say what happened; skip is a button`, () => {
      const html = renderFollowUps(locale, [{ ...run, state: 'window_closed', reason: 'window_closed' }], true, now);
      expect(html).toContain(said('followUp.closed', 1));
      expect(html).toContain('method="post"');
      expect(html).toContain('type="submit"');
      expect(html).not.toMatch(/<span[^>]*dir="auto"[^>]*>\s*<bdi/);
      expect(renderFollowUps(locale, [{ ...run, state: 'canceled', reason: 'customer_answered' }], true, now))
        .toContain(said('followUp.answered'));
      expect(buttonsAndDoors(html)).toEqual([]);
    });
    it(`${locale}: the monthly subset says zero honestly and adds no second estimate`, () => {
      // Jury K1 — the monthly report is a period of Reports now.
      const html = renderReport({ ...FIXTURE_REPORT, now: { ...FIXTURE_FIGURES, followUpsSent: 0 } }, locale, REPORT_OPTIONS);
      expect(html).toMatch(new RegExp(`${said('followUp.month')} [\u2068\u2069]*0`));
      expect(html.split(said('followUp.month'))).toHaveLength(2);
    });
  }
});
