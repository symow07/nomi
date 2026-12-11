import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderFollowUpsPage } from '../../src/api/web/employee.js';
import { renderInsights, type InsightsData } from '../../src/api/web/insights.js';
import { DEFAULT_FOLLOW_UP_RULE } from '../../src/core/conversation/followUps.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * Jury fix D18 (IA-23, AGENT-35, STRAT-34) — follow-ups in one place. Gone quiet (the Inbox view, thread C's) lists
 * the people to follow up and links to the follow-up rule on its own page (D6); the rule's page links back; Today's
 * follow-up line and Customers › Follow-ups lead to Gone quiet.
 */

const QUIET = '/app/inbox?filter=quiet';
const src = (f: string) => readFileSync(new URL(`../../src/api/web/${f}`, import.meta.url), 'utf8');

describe('D18 · follow-ups in one place', () => {
  it('the rule page leads to the people it is for, in every locale', () => {
    for (const l of LOCALES) {
      const html = renderFollowUpsPage(l, null, DEFAULT_FOLLOW_UP_RULE);
      expect(html, l).toContain(`href="${QUIET}"`);
    }
    expect(renderFollowUpsPage('en', null, DEFAULT_FOLLOW_UP_RULE)).toContain('See who has gone quiet');
  });

  it("Today's follow-up line leads to Gone quiet, and the face still opens the customer's card", () => {
    const data: InsightsData = {
      insights: [{ key: 'insight.quotedNoReply', params: { buyer: 'Nadia' },
        action: { kind: 'see_quiet', href: QUIET, buyer: 'Nadia' }, who: { clientId: 'c-1', name: 'Nadia', photo: null } }],
      monthChange: null,
    };
    const html = renderInsights(data, 'en', { bare: true });
    expect(html).toContain('Nadia has not answered since they were given a price.');
    expect(html).toContain(`href="${QUIET}"`);
    expect(html).toContain('See who has gone quiet');
    // The line is built with that door: no line about a quiet customer opens one conversation instead.
    expect(src('insights.ts')).toContain("action: { kind: 'see_quiet', href: '/app/inbox?filter=quiet', buyer }");
  });

  it('Gone quiet names the rule and links to its page; Customers › Follow-ups leads to Gone quiet', () => {
    expect(src('splitInbox.ts')).toMatch(/data\.filter === 'quiet' \? `<p class="si-found si-rule">/);
    expect(src('splitInbox.ts')).toContain("const FOLLOW_UPS_HREF = '/app/assistant/permissions/follow-ups';");
    expect(src('employee.ts')).toContain('export const FOLLOW_UPS_PAGE = `${ASSISTANT_HOME}/follow-ups`;');
    // Rule 168 (2026-12-11): Follow-ups' strip of doors holds Gone quiet as one of its four.
    expect(src('contacts.ts')).toContain("lane('/app/inbox?filter=quiet', t(locale, 'fu.quiet')");
  });
});
