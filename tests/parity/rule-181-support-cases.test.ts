import { describe, it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { renderReport } from '../../src/api/web/reports.js';
import { FIXTURE_REPORT, REPORT_OPTIONS } from './reports-fixture.js';
import { caseStateOf, topicOf, SOLVED_AFTER_DAYS, SUPPORT_TOPICS } from '../../src/core/report/support.js';
import type { SupportReport } from '../../src/db/supportReport.js';
import { usd } from '../../src/core/types/money.js';
import { messages } from '../../src/core/owner/i18n/messages.js';

/** Rule 181 — every conversation a customer wrote in is a case; Reports counts how cases ended, as "X of Y". */
const NOW = new Date('2026-12-14T12:00:00Z');
const ago = (hours: number) => new Date(NOW.getTime() - hours * 3_600_000);

const SUPPORT: SupportReport = {
  channel: null, channels: ['instagram', 'web_chat'],
  now: { cases: 12, solvedAlone: 8, handed: 2, unanswered: 1, open: 1 },
  before: { cases: 9, solvedAlone: 5, handed: 3, unanswered: 0, open: 1 },
  firstAnswer: { assistant: { n: 10, medianSeconds: 20 }, team: { n: 2, medianSeconds: 5400 } },
  topics: [{ topic: 'problem', n: 5 }, { topic: 'choosing', n: 4 }],
  orders: { n: 3, totals: [usd('180')] },
};

describe('rule 181 · case states', () => {
  it('done after the last word is solved; a person waited on, or their word newest, needs you', () => {
    expect(caseStateOf({ lastIn: ago(5), lastOut: ago(4), doneAt: ago(1), needsPerson: true }, NOW)).toBe('solved');
    expect(caseStateOf({ lastIn: ago(5), lastOut: ago(4), doneAt: null, needsPerson: true }, NOW)).toBe('you');
    expect(caseStateOf({ lastIn: ago(2), lastOut: ago(4), doneAt: ago(3), needsPerson: false }, NOW)).toBe('you');
    expect(caseStateOf({ lastIn: ago(2), lastOut: null, doneAt: null, needsPerson: false }, NOW)).toBe('you');
  });

  it('our word newest: waiting for the customer, then solved after the quiet days', () => {
    expect(caseStateOf({ lastIn: ago(5), lastOut: ago(4), doneAt: null, needsPerson: false }, NOW)).toBe('customer');
    expect(caseStateOf({ lastIn: ago(100), lastOut: ago(SOLVED_AFTER_DAYS * 24), doneAt: null, needsPerson: false }, NOW)).toBe('solved');
  });

  it('topics: the analyser\'s intents, anything else is "something else"', () => {
    expect(topicOf('complaint')).toBe('problem');
    expect(topicOf('product_search')).toBe('choosing');
    expect(topicOf('unclear')).toBe('other');
    expect(topicOf(null)).toBe('other');
    for (const t of SUPPORT_TOPICS) expect(messages.en[`support.topic.${t}` as keyof typeof messages.en]).toBeTruthy();
  });
});

describe('rule 181 · the Support part of Reports', () => {
  const html = renderReport(FIXTURE_REPORT, 'en', { ...REPORT_OPTIONS, support: SUPPORT });

  it('is drawn after the overview, before the assistant\'s work', () => {
    expect(html).toContain('id="support"');
    expect(html.indexOf('id="overview"')).toBeLessThan(html.indexOf('id="support"'));
    expect(html.indexOf('id="support"')).toBeLessThan(html.indexOf('id="assistant"'));
  });

  it('says the solved share as "X of Y", never a rate, beside the period before', () => {
    const part = html.slice(html.indexOf('id="support"'), html.indexOf('id="assistant"'));
    expect(part).toContain('8 of 12');
    expect(part).toContain('5 of 9');
    expect(part).not.toMatch(/\d\s?%/);
    for (const k of ['support.n.handed', 'support.n.unanswered', 'support.n.open', 'support.topics', 'support.orders'] as const) {
      expect(part).toContain(messages.en[k]);
    }
    expect(part).toContain('A problem with an order');
  });

  it('chooses a channel by link, keeping the period, and only with more than one channel', () => {
    expect(html).toContain('href="/app/results?period=2026-10&amp;channel=web_chat#support"');
    expect(html).toContain('aria-current="true" href="/app/results?period=2026-10#support"');
    const one = renderReport(FIXTURE_REPORT, 'en', { ...REPORT_OPTIONS, support: { ...SUPPORT, channels: ['web_chat'] } });
    expect(one).not.toContain('mr-channels');
  });

  it('a period with no case says so', () => {
    const none = renderReport(FIXTURE_REPORT, 'en', { ...REPORT_OPTIONS, support: { ...SUPPORT, now: { cases: 0, solvedAlone: 0, handed: 0, unanswered: 0, open: 0 } } });
    expect(none).toContain(messages.en['support.none']);
  });

  it('the Inbox has the view "Waiting for the customer"; the route reads the channel', async () => {
    const inbox = await readFile(new URL('../../src/api/web/splitInbox.ts', import.meta.url), 'utf8');
    expect(inbox).toContain("customer: 'inbox.view.customer'");
    const routes = await readFile(new URL('../../src/api/web/routesCustomers.ts', import.meta.url), 'utf8');
    expect(routes).toContain('loadSupportReport(tx, bid.value, report.frame, channel, now)');
  });
});
