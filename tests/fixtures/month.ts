import { estimateOf, type MonthReport } from '../../src/core/report/month.js';
import { moneyOf } from '../../src/core/types/money.js';

const FIXTURE_REPLIES = { alone: 61, drafted: 37, asWritten: 29, edited: 8, notSent: 5 } as const;

/** A finished month, every field filled, for the page's and the e-mail's tests and for designing against. */
export const FIXTURE_MONTH_REPORT: MonthReport = {
  month: '2026-10',
  zone: 'Europe/London',
  from: new Date('2026-09-30T23:00:00.000Z'),
  to: new Date('2026-11-01T00:00:00.000Z'),
  running: false,
  customersAnswered: 42,
  followUpsSent: 0,
  replies: FIXTURE_REPLIES,
  firstReply: { medianSeconds: 94, measured: 40, waiting: 3 },
  orders: { confirmed: 7, totals: [moneyOf('1840.00', 'USD')] },
  invoicesPaid: { count: 5, totals: [moneyOf('1210.50', 'USD')], booksStarted: true },
  handedToYou: [
    { reason: 'human_requested', n: 4 },
    { reason: 'price_to_owner', n: 2 },
    { reason: 'stock_asked', n: 1 },
  ],
  estimate: estimateOf(3, FIXTURE_REPLIES),
  mailOff: false,
};
