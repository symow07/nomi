import { FIXTURE_MONTH_REPORT } from '../../src/core/report/month.js';
import type { Figures, Report } from '../../src/db/reports.js';
import { moneyOf, type Money } from '../../src/core/types/money.js';

/**
 * Jury fixes K1–K4 — one Reports page drawn from a finished month (October 2026, London: it crosses a clock change),
 * every section filled, for the page's tests. The month before it is counted too, smaller, so every "Before" differs.
 */
const { month: _m, zone: _z, from: _f, to: _t, running: _r, estimate: _e, mailOff: _o, ...base } = FIXTURE_MONTH_REPORT;
void _m; void _z; void _f; void _t; void _r; void _e; void _o;

export const FIXTURE_FIGURES: Figures = {
  ...base, wrote: 43, alone: 21, talked: 46, newCustomers: 19, pricesGiven: 12,
  held: [{ reason: 'discount_needs_owner', n: 3 }, { reason: 'order_waits_for_owner', n: 1 }],
  resolution: { n: 9, medianSeconds: 5400 },
};

const BEFORE: Figures = {
  ...FIXTURE_FIGURES, wrote: 30, alone: 11, talked: 33, newCustomers: 14, pricesGiven: 8, customersAnswered: 28,
  replies: { alone: 40, drafted: 30, asWritten: 24, edited: 6, notSent: 4 },
  firstReply: { medianSeconds: 180, measured: 28, waiting: 2 },
  orders: { confirmed: 5, totals: [moneyOf('1200.00', 'USD')] }, held: [{ reason: 'discount_needs_owner', n: 1 }],
  handedToYou: [{ reason: 'human_requested', n: 2 }], resolution: { n: 6, medianSeconds: 7200 },
};

const days = (from: string, n: number): Date[] => Array.from({ length: n }, (_, i) => new Date(Date.parse(from) + i * 86_400_000));

export const FIXTURE_REPORT: Report = {
  frame: {
    period: '2026-10', zone: 'Europe/London',
    from: new Date('2026-09-30T23:00:00.000Z'), to: new Date('2026-11-01T00:00:00.000Z'),
    before: { from: new Date('2026-08-31T23:00:00.000Z'), to: new Date('2026-09-30T23:00:00.000Z') },
    running: false, unit: 'day', steps: days('2026-09-30T23:00:00.000Z', 31), beforeSteps: days('2026-08-31T23:00:00.000Z', 30),
    months: ['2026-11', '2026-10', '2026-09'], current: '2026-11', startedAt: new Date('2026-09-14T09:00:00.000Z'),
  },
  now: FIXTURE_FIGURES, before: BEFORE,
  trend: { now: Array.from({ length: 31 }, (_, i) => i % 5), then: Array.from({ length: 30 }, (_, i) => i % 3) },
  backlog: { now: Array.from({ length: 31 }, (_, i) => i % 4), then: Array.from({ length: 30 }, (_, i) => i % 2) },
  assistant: {
    channels: [{ channel: 'whatsapp', n: 50 }, { channel: 'instagram', n: 11 }],
    languages: [{ language: 'en', n: 44 }, { language: 'ar', n: 12 }, { language: null, n: 5 }],
    gaps: [{ question: 'Do you ship to Canada?', reason: 'no_product_match', productId: null, count: 3, lastAt: new Date('2026-10-20T10:00:00Z') }],
  },
  desk: {
    byWho: [{ who: { kind: 'assistant' }, n: 30, medianSeconds: 40 }, { who: { kind: 'person', name: 'Samira' }, n: 9, medianSeconds: 1800 },
      { who: { kind: 'app' }, n: 1, medianSeconds: 600 }],
    byChannel: [{ channel: 'whatsapp', n: 31, medianSeconds: 60 }, { channel: 'instagram', n: 12, medianSeconds: 240 }],
    byHour: Array.from({ length: 24 }, (_, h) => ({ n: h >= 9 && h <= 21 ? h % 4 + 1 : 0, medianSeconds: h >= 9 && h <= 21 ? 60 * h : null })),
    resolutionByChannel: [{ channel: 'whatsapp', n: 7, medianSeconds: 5000 }, { channel: 'instagram', n: 2, medianSeconds: 9000 }],
    satisfaction: { now: { asked: 12, answered: 7, average: 4.3 }, then: { asked: 9, answered: 4, average: 3.8 } },
  },
  estimate: { minutesPerReply: 3, replies: 90, minutes: 270 },
};

/** The same report with nothing in it. */
export const EMPTY_REPORT: Report = (() => {
  const none: Figures = {
    customersAnswered: 0, followUpsSent: 0, replies: { alone: 0, drafted: 0, asWritten: 0, edited: 0, notSent: 0 },
    firstReply: { medianSeconds: null, measured: 0, waiting: 0 }, orders: { confirmed: 0, totals: [] },
    invoicesPaid: { count: 0, totals: [], booksStarted: false }, handedToYou: [],
    wrote: 0, alone: 0, talked: 0, newCustomers: 0, pricesGiven: 0, held: [], resolution: { n: 0, medianSeconds: null },
  };
  return { ...FIXTURE_REPORT, now: none, before: none, assistant: { channels: [], languages: [], gaps: [] },
    desk: { byWho: [], byChannel: [], byHour: Array.from({ length: 24 }, () => ({ n: 0, medianSeconds: null })), resolutionByChannel: [],
      satisfaction: { now: { asked: 0, answered: 0, average: null }, then: { asked: 0, answered: 0, average: null } } }, estimate: null };
})();

/** A report whose orders are in two currencies. */
export const withOrderTotals = (totals: readonly Money[]): Report =>
  ({ ...FIXTURE_REPORT, now: { ...FIXTURE_FIGURES, orders: { confirmed: totals.length ? 7 : 0, totals } } });

export const REPORT_OPTIONS = { owner: true, flash: null, setupDone: true, adSpend: '' } as const;
