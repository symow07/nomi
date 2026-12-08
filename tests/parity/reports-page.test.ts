import { describe, it, expect } from 'vitest';
import { renderReport, duration } from '../../src/api/web/reports.js';
import { parsePeriod } from '../../src/db/reports.js';
import { moneyOf } from '../../src/core/types/money.js';
import { withAssistantName, t } from '../../src/api/web/say.js';
import { shell } from '../../src/api/web/layout.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { REPORTS_EN, REPORTS_ZH, REPORTS_AR, REPORTS_ES, REPORTS_FR } from '../../src/core/owner/i18n/reports.js';
import { HOLD_REASONS } from '../../src/core/conversation/hold.js';
import { linkedCss } from './linked-css.js';
import { unisolatedFigures, withoutIsolates } from './isolates.js';
import { buttonsAndDoors } from './buttons-and-doors.js';
import { FIXTURE_REPORT, EMPTY_REPORT, REPORT_OPTIONS, withOrderTotals } from './reports-fixture.js';
import type { Report } from '../../src/db/reports.js';
import type { ReportPageOptions } from '../../src/api/web/reports.js';

/**
 * Jury fixes K1–K4 (IA-14, AGENT-18, AGENT-M10, DESIGN-26, DESK-26, DESK-M9) — the ONE Reports page. It replaces the
 * Sales results, "This month", "How it is going" and the Monthly report pages; what their tests held is held here.
 */
const draw = (r: Report = FIXTURE_REPORT, locale: Locale = 'en', o: Partial<ReportPageOptions> = {}) =>
  withAssistantName('Lily', () => renderReport(r, locale, { ...REPORT_OPTIONS, ...o }));
const closed = (html: string) => html.replace(/(<details class="mr-def"><summary>[\s\S]*?<\/summary>)<p>[\s\S]*?<\/p>/g, '$1');
const plain = (html: string) => withoutIsolates(closed(html)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const section = (html: string, id: string) => html.match(new RegExp(`<section[^>]*id="${id}"[^>]*>([\\s\\S]*?)</section>`))?.[1] ?? '';
const L = (locale: Locale, k: string, p?: Record<string, string | number>) =>
  withAssistantName('Lily', () => t(locale, k as MessageKey, p)).replace(/[\u2066-\u2069]/g, '');

describe('K1 · one Reports page, one period, four sections', () => {
  it('reads the period from the address: period, else the old range, else this month; anything else is refused', () => {
    expect(parsePeriod({})).toBe('month');
    expect(parsePeriod({ period: 'today' })).toBe('today');
    expect(parsePeriod({ range: 'week' })).toBe('week');
    expect(parsePeriod({ period: '2026-10' })).toBe('2026-10');
    expect(parsePeriod({ period: '../etc' })).toBe('bad');
    expect(parsePeriod({ period: '2026-13' })).toBe('bad');
  });

  for (const locale of LOCALES) {
    it(`${locale}: one h1 ("Reports", the sidebar's word), the four sections, no raw keys`, () => {
      const html = draw(undefined, locale);
      expect(html.match(/<h1\b/g)).toHaveLength(1);
      expect(plain(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)![1]!)).toBe(L(locale, 'nav.reports'));
      for (const id of ['overview', 'assistant', 'desk', 'sales']) expect(section(html, id), id).not.toBe('');
      const words = plain(html);
      expect(words).not.toMatch(/(?:reports|monthReport|monthMail|takeover|analytics)\.[a-z]/);
      expect(words).not.toMatch(/\{(?:name|n|month|minutes|hours|value|time|hour|alone|wrote)\}/);
      expect(buttonsAndDoors(html)).toEqual([]);
    });
  }

  it('the period tabs: Today, This week, This month, and a GET picker for an earlier month, with no script', () => {
    const html = draw(withPeriod('month'));
    expect(html).toContain('class="tab on" aria-current="page" href="/app/results"');
    expect(html).toContain('href="/app/results?period=today"');
    expect(html).toContain('href="/app/results?period=week"');
    const past = draw();
    const picker = past.match(/<form method="get" action="\/app\/results"[\s\S]*?<\/form>/)?.[0] ?? '';
    expect(picker).toMatch(/<select id="reports-month" name="period">/);
    expect(picker).toMatch(/value="2026-10" selected/);
    expect(picker).not.toContain('value="2026-11"');   // the current month is "This month"
    expect(past).not.toMatch(/<script|onchange=|onsubmit=/i);
  });

  it('says what each figure is compared with, by the period', () => {
    expect(plain(draw())).toContain('The whole month, each figure beside September 2026.');
    expect(plain(draw(withPeriod('today')))).toContain('beside yesterday by this time');
    expect(plain(draw(withPeriod('week')))).toContain('beside last week by this time');
  });

  it('Getting started and the Monthly report are not views of Reports any more', () => {
    const html = draw();
    expect(html).not.toContain('view=setup');
    expect(html).not.toContain('/app/results/month?');
    expect(plain(html)).not.toContain(L('en', 'area1.results.setup'));
  });

  it('a figure is said once: orders in Sales, not again at a glance', () => {
    expect(plain(section(draw(), 'overview'))).not.toContain('Orders confirmed');
    expect(plain(section(draw(), 'sales'))).toContain('Orders confirmed 7');
  });

  it('an empty period is one line, with the setup door only while setup is not done and the period runs', () => {
    const empty = draw(EMPTY_REPORT);
    expect(plain(empty)).toContain('Nothing in this period yet.');
    expect(section(empty, 'overview')).toBe('');
    expect(empty).not.toContain('<svg class="ap-chart"');
    expect(draw({ ...EMPTY_REPORT, frame: { ...EMPTY_REPORT.frame, running: true, period: 'month' } }, 'en', { setupDone: false }))
      .toContain('href="/app/assistant/go-live"');
    expect(draw(EMPTY_REPORT, 'en', { setupDone: false })).not.toContain('href="/app/assistant/go-live"');
  });
});

describe('K3 · the approved line chart, and the span before beside every figure', () => {
  it('draws the trend and the backlog as line charts whose legends say each line in words, with the span before', () => {
    const html = draw();
    expect(html.match(/<svg class="ap-chart"/g)?.length).toBe(3);   // customers who wrote, waiting, by hour
    expect(plain(section(html, 'overview'))).toMatch(/October 2026 43 .*September 2026 30/);
    expect(html).toContain('<div class="ap-plot" dir="ltr">');
  });

  it('a chart of fewer than two points is not drawn', () => {
    const one: Report = { ...FIXTURE_REPORT, trend: { now: [3], then: [1] }, backlog: { now: [2], then: [] },
      frame: { ...FIXTURE_REPORT.frame, steps: FIXTURE_REPORT.frame.steps.slice(0, 1) } };
    expect(draw(one).match(/<svg class="ap-chart"/g)?.length).toBe(1);   // only the hours
  });

  it('every counted figure carries "Before" with the figure of the span before', () => {
    const html = draw();
    const rows = [...html.matchAll(/<div class="result-row(?! mr-subrow)[^"]*">([\s\S]*?)<\/div>/g)].map((m) => m[1]!);
    const counted = rows.filter((r) => !r.includes('mr-amounts') || r.includes('Before'));
    expect(plain(html)).toContain('Customers who wrote 43 Before: 30');
    expect(plain(html)).toContain('Answered by Lily alone 21 of 43 Before: 11 of 30');
    expect(plain(html)).toContain('Prices given 12 Before: 8');
    expect(counted.length).toBeGreaterThan(10);
  });

  it('no percentages, rates, scores, or technical words, in any language', () => {
    for (const l of LOCALES) {
      const html = withoutIsolates(draw(undefined, l)).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/href="[^"]*"/g, '').toLowerCase();
      expect(html, l).not.toContain('%');
      for (const w of ['\\bai\\b', '\\bllm\\b', '\\bmodel\\b', '\\btoken\\b', '\\bapi\\b', '\\bconversion\\b', '\\bscore\\b'])
        expect(new RegExp(w).test(html), `${l}:${w}`).toBe(false);
      for (const zh of ['转化率', '置信度', '模型', '人工智能']) expect(html.includes(zh), `${l}:${zh}`).toBe(false);
    }
  });

  it('Arabic: every figure isolated, the time axis left to right', () => {
    const ar = draw(undefined, 'ar');
    expect(unisolatedFigures(ar)).toEqual([]);
    expect(ar).toContain('<p class="ap-axis" dir="ltr">');
  });
});

describe('K2 · the assistant\'s report: is it worth paying for?', () => {
  const assistant = () => plain(section(draw(), 'assistant'));
  it('the share answered alone, as "of", and the replies by how they went', () => {
    expect(plain(section(draw(), 'overview'))).toContain('Answered by Lily alone 21 of 43');
    for (const s of ['Replies Lily sent alone 61', 'Drafts you sent as written 29', 'Drafts you edited, then sent 8', 'Drafts not sent 5']) expect(assistant()).toContain(s);
  });

  it('hand-offs by reason, known reasons first; replies the rules held, by reason', () => {
    expect(assistant()).toMatch(/Hand-offs to you 7 .*The customer asked for a person 4/);
    expect(assistant()).toContain('Replies held for you 4 Before: 1');
    expect(assistant()).toContain('A discount past your line 3');
    for (const l of LOCALES) for (const r of HOLD_REASONS) expect(Object.hasOwn(messages[l], `reports.held.${r}`), `${l} ${r}`).toBe(true);
  });

  it('the questions it could not answer, each with its Teach door', () => {
    const html = section(draw(), 'assistant');
    expect(plain(html)).toContain('Do you ship to Canada?');
    expect(html).toContain('href="/app/assistant/knowledge?view=needs-answer&amp;teach=Do%20you%20ship%20to%20Canada%3F#teach"');
    expect(plain(section(draw(EMPTY_REPORT_WITH_ACTIVITY()), 'assistant'))).toContain('Every question was answered from what you taught.');
  });

  it('replies sent per channel and per language, an unknown language said so', () => {
    expect(assistant()).toMatch(/WhatsApp 50 Instagram 11/);
    expect(assistant()).toMatch(/English 44 .*Arabic 12 Language not known 5/);
  });

  it('the time-saved estimate is the owner\'s formula; the minutes form is the owner\'s, posting the period back', () => {
    expect(assistant()).toContain('90 replies × 3 min = 4.5 h');
    const form = draw().match(/<form method="post" action="\/app\/results\/month\/minutes"[\s\S]*?<\/form>/)?.[0] ?? '';
    expect(form).toContain('name="period" value="2026-10"');
    expect(form).toMatch(/<input id="reports-minutes" name="minutes" type="text" value="3" inputmode="numeric"/);
    expect(draw(undefined, 'en', { owner: false })).not.toContain('method="post"');
    expect(draw({ ...FIXTURE_REPORT, estimate: null })).not.toContain('class="mr-formula"');
  });

  it('opens what the assistant did, one by one (K5)', () => {
    expect(section(draw(), 'assistant')).toContain('href="/app/assistant/activity"');
  });
});

describe('K4 · the desk: first reply by who, channel and hour; time to done; the backlog over time', () => {
  const desk = () => plain(section(draw(), 'desk'));
  it('first reply by who answered: the assistant by name, a person by name, the channel\'s own app', () => {
    expect(desk()).toContain('Lily under a minute, 30 customers');
    expect(desk()).toContain('Samira 30 minutes, 9 customers');
    expect(desk()).toContain('Typed in the channel’s own app 10 minutes, 1 customer');
  });

  it('by channel, by hour (busiest and slowest), time to done with the span before, and by channel', () => {
    expect(desk()).toMatch(/WhatsApp 1 minute, 31 customers/);
    expect(desk()).toMatch(/Busiest hour .* · \d+ customers/);
    expect(desk()).toMatch(/Slowest hour to answer 09:00 PM · 21 minutes/);
    expect(desk()).toContain('Median time to done 1 hour, 30 minutes Before: 2 hours');
    expect(desk()).toContain('Measured on 9 conversations.');
    expect(section(draw(), 'desk')).toContain('href="/app/customers/feedback"');
  });

  it('durations as a person says them', () => {
    expect(duration('en', 20)).toBe('under a minute');
    expect(duration('en', 3 * 86400 + 7200)).toBe('3 days, 2 hours');
  });
});

describe('Sales, money and the owner', () => {
  it('one amount per currency under one label, never added together; invoices only for the owner', () => {
    const html = draw(withOrderTotals([moneyOf('1240', 'USD'), moneyOf('300', 'AED')]));
    const values = section(html, 'sales').match(/<dt><bdi>Value of confirmed orders<\/bdi><\/dt><dd class="mr-amounts">([\s\S]*?)<\/dd>/)?.[1] ?? '';
    expect(values.match(/<span>/g)).toHaveLength(2);
    expect(plain(values)).toContain('$1,240.00');
    expect(plain(values)).toContain('AED 300.00');
    expect(plain(html)).not.toContain('1,540');
    expect(plain(draw(withOrderTotals([])))).not.toContain('$0.00');
    expect(plain(section(draw(), 'sales'))).toContain('Invoices paid in full 5');
    expect(plain(section(draw(undefined, 'en', { owner: false }), 'sales'))).not.toContain('Invoices');
  });

  it('the ad spend card is drawn in Sales, as its route gives it', () => {
    expect(section(draw(undefined, 'en', { adSpend: '<p id="ad-x">ads</p>' }), 'sales')).toContain('id="ad-x"');
  });

  it('escapes the assistant\'s name and the notice', () => {
    const html = withAssistantName('<img src=x onerror=boom>', () => renderReport(FIXTURE_REPORT, 'en', { ...REPORT_OPTIONS, flash: { text: '<b>No</b>', bad: true } }));
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;b&gt;No&lt;/b&gt;');
    expect(html).toContain('role="alert"');
  });

  it('serves its styles with the shell: one column, period tabs that wrap with 44 px targets', () => {
    const css = linkedCss(shell({ title: 'Reports', active: 'analytics', path: '/app/results', locale: 'ar', bodyHtml: draw(undefined, 'ar') })).replace(/\s+/g, '');
    expect(css).toContain('.reports.results-header>.tabs{flex-wrap:wrap;overflow:visible}');
    expect(css).toMatch(/\.reports\.results-header>\.tabs\.tab\{min-block-size:44px/);
    expect(css).toMatch(/\.month-report\{min-inline-size:0/);
  });
});

describe('the words', () => {
  it('every key in all five catalogues, the French and Spanish their own', () => {
    const en = Object.keys(REPORTS_EN);
    for (const c of [REPORTS_ZH, REPORTS_AR, REPORTS_ES, REPORTS_FR]) expect(Object.keys(c).sort()).toEqual([...en].sort());
    const same = en.filter((k) => REPORTS_FR[k as keyof typeof REPORTS_FR] === REPORTS_EN[k as keyof typeof REPORTS_EN] && !/^\{/.test(REPORTS_EN[k as keyof typeof REPORTS_EN]));
    expect(same).toEqual([]);
  });
});

function withPeriod(period: 'today' | 'week' | 'month'): Report {
  return { ...FIXTURE_REPORT, frame: { ...FIXTURE_REPORT.frame, period, running: true } };
}
function EMPTY_REPORT_WITH_ACTIVITY(): Report {
  return { ...FIXTURE_REPORT, assistant: { ...FIXTURE_REPORT.assistant, gaps: [] } };
}

describe('J7 · who answered what, person by person, is the owner\'s and a team lead\'s', () => {
  it('the owner and a lead read each person; a member of the team reads the line that says whose it is', () => {
    expect(plain(section(draw(FIXTURE_REPORT, 'en', { owner: true }), 'desk'))).toContain('Samira');
    expect(plain(section(draw(FIXTURE_REPORT, 'en', { owner: false, team: true }), 'desk'))).toContain('Samira');
    const member = plain(section(draw(FIXTURE_REPORT, 'en', { owner: false, team: false }), 'desk'));
    expect(member).not.toContain('Samira');
    expect(member).toContain(L('en', 'j7.report.teamOnly'));
  });
});
