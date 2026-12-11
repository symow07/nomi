import { dateFormat } from './intl.js';
/**
 * Jury fix S4 (2026-12-04) — working hours as a week, day by day. The hours are still ONE line of text
 * (`businesses.working_hours`, what the assistant reads), written in a fixed shape so the page can draw it back as
 * seven rows: "Mon 09:00–18:00, Tue 09:00–18:00, …, Sun closed". A line in any other shape (typed before the week
 * existed) is not read as a week: the page shows it as it was, and the first Save of the week replaces it.
 */
export const WEEK_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type WeekDay = typeof WEEK_DAYS[number];
export type DayHours = { readonly open: boolean; readonly from: string; readonly to: string };
export type Week = Readonly<Record<WeekDay, DayHours>>;

const WORD: Record<WeekDay, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The week a new workspace is shown before anything is saved: weekdays 09:00–18:00, the weekend closed. */
export const DEFAULT_WEEK: Week = Object.fromEntries(WEEK_DAYS.map((d) =>
  [d, { open: d !== 'sat' && d !== 'sun', from: '09:00', to: '18:00' }])) as Week;

export const weekText = (w: Week): string =>
  WEEK_DAYS.map((d) => `${WORD[d]} ${w[d].open ? `${w[d].from}–${w[d].to}` : 'closed'}`).join(', ');

/** The week a stored line holds, or null when it is not in the week's shape. */
export function parseWeek(text: string | null | undefined): Week | null {
  if (!text) return null;
  const parts = text.split(/,\s*/);
  if (parts.length !== 7) return null;
  const out: Partial<Record<WeekDay, DayHours>> = {};
  for (const [i, d] of WEEK_DAYS.entries()) {
    const m = new RegExp(`^${WORD[d]} (?:closed|(\\d\\d:\\d\\d)–(\\d\\d:\\d\\d))$`).exec(parts[i]!.trim());
    if (!m) return null;
    out[d] = m[1] ? { open: true, from: m[1], to: m[2]! } : { open: false, from: '09:00', to: '18:00' };
  }
  return out as Week;
}

/** The week a form sent (`open_mon`, `from_mon`, `to_mon`, …); a day ticked open needs both times. */
export function weekFromForm(b: Readonly<Record<string, string | undefined>>): { readonly ok: true; readonly week: Week } | { readonly ok: false; readonly day: WeekDay } {
  const out: Partial<Record<WeekDay, DayHours>> = {};
  for (const d of WEEK_DAYS) {
    const open = b[`open_${d}`] !== undefined;
    const from = String(b[`from_${d}`] ?? '').trim().slice(0, 5);
    const to = String(b[`to_${d}`] ?? '').trim().slice(0, 5);
    if (open && (!TIME.test(from) || !TIME.test(to))) return { ok: false, day: d };
    out[d] = { open, from: TIME.test(from) ? from : '09:00', to: TIME.test(to) ? to : '18:00' };
  }
  return { ok: true, week: out as Week };
}

/** The day's name in the owner's language (2024-01-01 was a Monday); `short` for a row on a phone. */
export const dayName = (locale: string, d: WeekDay, width: 'long' | 'short' = 'long'): string =>
  dateFormat(locale === 'zh' ? 'zh-Hans' : locale, { weekday: width, timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 1 + WEEK_DAYS.indexOf(d))));
