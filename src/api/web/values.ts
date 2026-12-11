import type { Locale } from '../../core/owner/i18n/locale.js';
import type { Money } from '../../core/types/money.js';
import * as f from '../../core/owner/i18n/format.js';
import { currencySymbol, signBeforeFigure } from '../../core/types/money.js';
import { formatDecimal, formatDecimalToParts, roundDecimal, type Decimal } from '../../core/types/decimal.js';
import { workspaceZone, workspaceCountry, countryUnknown } from './zone.js';
import { RFC4180, type CsvDialect } from '../../core/owner/csv.js';
import { numberFormat } from '../../core/owner/intl.js';

/**
 * RIGHT TO LEFT, BY DESIGN (the design pass §9, 2026-09-30).
 *
 * One function per kind of value the owner's pages show — money, a quantity
 * and its unit, a count, a date, a time, a phone number, an order number —
 * each written the way the locale writes it and, on a page that runs right to
 * left, handed back inside an ISOLATE, so the words around it cannot reorder
 * it. The calendar's "1.95$" was exactly an un-isolated value: in Arabic the
 * locale's own form is "1.95 US$" (after a right-to-left mark), read as one unit.
 *
 * The isolate is U+2068 FIRST STRONG ISOLATE … U+2069 POP DIRECTIONAL ISOLATE:
 * what `<bdi>` does, as two characters. Unlike an element it can stand inside a
 * sentence the catalogue writes, an `<option>`, an attribute or the page title,
 * and it passes through `esc` untouched — so one function serves every place a
 * value goes. Left-to-right pages need none and get none.
 *
 * Arabic keeps Western digits (`ar-u-nu-latn`), as it always has; the native
 * reader confirms that, with the month names.
 *
 * Pages take their values from here, never from the formatters in
 * `core/owner/i18n/format.ts` directly (`tests/parity/rtl-values.test.ts`
 * holds that). Messages to the owner outside a page — e-mail, WhatsApp — keep
 * the plain formatters.
 */

const FSI = '\u2068';
const PDI = '\u2069';

/** Is this page drawn right to left? */
export const rtl = (locale: Locale): boolean => locale === 'ar';

/** Any value, isolated where the page runs right to left. Already isolated: as it is. */
export const isolate = (locale: Locale, s: string): string =>
  !rtl(locale) || s === '' || (s.startsWith(FSI) && s.endsWith(PDI)) ? s : `${FSI}${s}${PDI}`;

/**
 * UI correction, Block 5 (check 6) — every `<option>`'s words in finished HTML, isolated where the page runs right to
 * left. An option cannot hold a `<bdi>`, so its text is wrapped in the isolate marks instead ("1000 · Checking" read as
 * one value). An option with no `value` sends its text, so its plain text is written into `value` first: the marks are
 * only ever shown, never sent. Empty options and ones already isolated are left alone.
 */
const OPTION = /<option\b([^>]*)>([^<]*)<\/option>/g;
export function isolateOptions(locale: Locale, html: string): string {
  if (!rtl(locale) || !html.includes('<option')) return html;
  return html.replace(OPTION, (whole, attrs: string, text: string) => {
    if (text.trim() === '') return whole;
    const value = /\svalue=/.test(attrs) ? '' : ` value="${text.replace(/[\t\n\f\r ]+/g, ' ').trim()}"`;
    return `<option${attrs}${value}>${isolate(locale, text)}</option>`;
  });
}

/**
 * A run of figures as one reads it: digits with the separators inside them
 * ("1,000–4,999", "1/5", "09:30"), a currency sign on either side, a trailing
 * "+" or a percent sign. Arabic-Indic digits count too.
 */
const FIGURE_RUN = /(?:\p{Sc}\s?)?[0-9\u0660-\u0669\u06F0-\u06F9](?:[0-9\u0660-\u0669\u06F0-\u06F9.,:/\u066B\u066C\u2013-]*[0-9\u0660-\u0669\u06F0-\u06F9])?(?:\+|%|\u066A|\s?\p{Sc})?|\p{Sc}/gu;

/**
 * Every figure run in a finished sentence isolated, leaving what is already
 * isolated alone — the catalogue's own numbers ("within 30 days", "{done}/{total}")
 * as much as the values put into it. Right-to-left pages only.
 */
export function isolateFigures(locale: Locale, s: string): string {
  if (!rtl(locale) || !hasFigure(s)) return s;
  let out = '';
  let plain = '';
  let depth = 0;
  const flush = () => { out += plain.replace(FIGURE_RUN, (run) => `${FSI}${run}${PDI}`); plain = ''; };
  for (const ch of s) {
    if (ch === '\u2066' || ch === '\u2067' || ch === FSI) { if (depth === 0) flush(); depth++; out += ch; continue; }
    if (ch === PDI && depth > 0) { depth--; out += ch; continue; }
    if (depth > 0) out += ch; else plain += ch;
  }
  flush();
  return out;
}

/** Does this text carry a figure or a currency sign — something the words around it could reorder? */
export const hasFigure = (s: string): boolean => /[0-9\u0660-\u0669\u06F0-\u06F9]|\p{Sc}/u.test(s);

const AR = 'ar-u-nu-latn';

/**
 * The locale's own form of an amount, right to left: "1.95 US$". The sign is
 * a left-to-right word of its own (U+2066 … U+2069): left to the page's
 * direction, the "$" of "US$" came loose and the browser drew "$US 1.95"
 * (seen in the screenshots, 2026-09-30).
 */
const arabicMoney = (m: Money, fraction: number): string =>
  formatDecimalToParts(
    numberFormat(AR, { style: 'currency', currency: m.currency, minimumFractionDigits: fraction, maximumFractionDigits: fraction }),
    roundDecimal(m.amount, fraction))
    .map((p) => (p.type === 'currency' ? `\u2066${p.value}${PDI}` : p.value)).join('');

/**
 * Phase 9 (V1-009, V1-404) — an amount written the way the READER's language
 * writes it IN THE WORKSPACE'S COUNTRY: Spanish in Mexico "$1.05", in Spain
 * "1,05 $"; French "1 234,05 $"; English and Chinese as before almost
 * everywhere. The figure's separators and where the sign stands come from the
 * language and the country (`Intl`); the sign itself stays the product's own
 * ($ is $, ￥ is ￥ — `currencySymbol`), never translated. Owner pages only:
 * outside a workspace (a public page, a test drawing a fragment) or for a
 * workspace with no country on record, an amount is written as it always was.
 * Nothing sent to a customer is written here — the send path has its own.
 */
const LANG: Readonly<Record<Exclude<Locale, 'ar'>, string>> = { en: 'en', zh: 'zh', es: 'es', fr: 'fr' };
/**
 * The reader's language in the workspace's country, as Intl names it ("es-MX").
 * The warmth run, phase 9 (w4-products-knowledge-08) — a workspace with no
 * country on record reads Spanish and French figures in the language's own
 * way ("2000", "10.000", "2 000", "1,05 $"): "2,000" is two to a French reader,
 * and the same page's own counts were already written so. English and Chinese
 * there, and every page outside a workspace, write a figure as they always did.
 */
const regionOf = (locale: Exclude<Locale, 'ar'>): string | null => {
  const country = workspaceCountry();
  if (country && /^[A-Z]{2}$/.test(country)) return `${LANG[locale]}-${country}`;
  return (locale === 'es' || locale === 'fr') && countryUnknown() ? LANG[locale] : null;
};
const localMoney = (locale: Exclude<Locale, 'ar'>, m: Money, fraction: number): string | null => {
  const region = regionOf(locale);
  if (!region) return null;
  let parts: Intl.NumberFormatPart[];
  try {
    parts = formatDecimalToParts(numberFormat(region, {
      style: 'currency', currency: m.currency, minimumFractionDigits: fraction, maximumFractionDigits: fraction,
    }), roundDecimal(m.amount, fraction));
  } catch { return null; }
  const at = parts.findIndex((p) => p.type === 'currency');
  const figure = parts.filter((p) => ['minusSign', 'integer', 'group', 'decimal', 'fraction'].includes(p.type)).map((p) => p.value).join('');
  const first = parts.findIndex((p) => p.type === 'integer');
  const sign = currencySymbol(m.currency);
  return at !== -1 && at > first ? `${figure}\u00a0${sign.trim()}` : signBeforeFigure(sign, figure);
};

/** Money: "$1.95" in English and Chinese, "1,95 $" in Spanish in Spain, "1.95 US$" (the locale's own form) in Arabic. */
export const money = (locale: Locale, m: Money): string =>
  isolate(locale, locale === 'ar' ? arabicMoney(m, 2) : localMoney(locale, m, 2) ?? f.formatMoney(m));

/** The places a stored figure carries after its point, trailing zeros not counted. */
const placesOf = (d: string): number => (d.split('.')[1] ?? '').replace(/0+$/, '').length;

/**
 * F19 (UI correction, Block 5) — an amount at the places it was stored: a unit price "$1.2345", "$18.40", never
 * rounded to the cent (money() is); and the exact product of a line, up to eight places. At least two places.
 */
export const exactMoney = (locale: Locale, m: Money, most = 4): string => {
  const stored = placesOf(m.amount);
  const places = stored < 2 ? 2 : stored > most ? most : stored;
  if (locale === 'ar') return isolate(locale, arabicMoney(m, places));
  return isolate(locale, localMoney(locale, m, places) ?? signBeforeFigure(currencySymbol(m.currency), formatDecimal(numberFormat('en-US', { minimumFractionDigits: places, maximumFractionDigits: places }), m.amount)));
};

/** F19 — an invoice line's quantity exactly as stored, grouped ("1,500", "1.2345"): never 万-shortened or rounded. */
export const exactQuantity = (locale: Locale, d: Decimal): string => {
  const places = Math.min(4, placesOf(d));
  const region = locale === 'es' || locale === 'fr' ? regionOf(locale) : null;
  let nf: Intl.NumberFormat;
  try { nf = numberFormat(region ?? 'en-US', { minimumFractionDigits: places, maximumFractionDigits: places }); }
  catch { nf = numberFormat('en-US', { minimumFractionDigits: places, maximumFractionDigits: places }); }
  return isolate(locale, formatDecimal(nf, d));
};

/**
 * Phase 9 (V1-169, V1-229, V1-300, V1-307) — a quantity by the same rule as an
 * amount: the reader's language in the workspace's country. Spanish in Spain
 * "5000" and "12.000", in Mexico "5,000"; French "5 000". English keeps
 * "5,000" everywhere, as its amounts do (Intl would write "5.000" for English
 * in Spain); Chinese keeps its 万 and Arabic its confirmed form; with no
 * country on record, as before. The
 * send path writes its own figures (`core/owner/i18n/format.ts`) and is not
 * changed here.
 */
const localQty = (locale: Locale, n: number): string | null => {
  if (locale !== 'es' && locale !== 'fr') return null;
  const region = regionOf(locale);
  if (!region) return null;
  try { return numberFormat(region).format(n); } catch { return null; }
};

/**
 * Phase 9 (V1-383) — the export's fields and decimals by the same rule: where
 * the reader's language writes a decimal comma in the workspace's country
 * (Spanish in Spain, French), ";" between fields and "1,05"; elsewhere — and
 * in Mexico, and in English — RFC 4180's "," and "1.05".
 */
export const csvDialectFor = (locale: Locale): CsvDialect => {
  if (locale !== 'es' && locale !== 'fr') return RFC4180;
  const region = regionOf(locale);
  if (!region) return RFC4180;
  let decimal: string | undefined;
  try { decimal = numberFormat(region).formatToParts(1.5).find((p) => p.type === 'decimal')?.value; } catch { return RFC4180; }
  return decimal === ',' ? { sep: ';', decimal: ',' } : RFC4180;
};

/** A quantity alone: "5,000", "1.2万", "5,000"; "5000" in Spanish in Spain. */
export const quantity = (locale: Locale, n: number): string => isolate(locale, localQty(locale, n) ?? f.formatQty(locale, n));

/** A quantity and what it counts, as one: "5,000 pcs", "5000个", "5,000 قطعة"; "5000 uds." in Spain. */
export const quantityOf = (locale: Locale, n: number, unit: string): string => {
  const local = localQty(locale, n);
  return isolate(locale, local === null ? f.formatQtyUnit(locale, n, unit) : f.withUnit(locale, local, unit));
};

/** A figure already written (a range, "5,000+") and its unit, as one. */
export const figureOf = (locale: Locale, figure: string, unit: string): string => isolate(locale, f.withUnit(locale, figure, unit));

/** K2 — a percentage: "10%", "12.5%" — the same figure in every locale, isolated. */
export const percent = (locale: Locale, n: number): string =>
  isolate(locale, `${numberFormat(rtl(locale) ? AR : locale, { maximumFractionDigits: 2 }).format(n)}%`);

/** A count on its own: "12". */
export const count = (locale: Locale, n: number): string =>
  isolate(locale, numberFormat(rtl(locale) ? AR : locale).format(n));

/** A date: "Tue, Sep 29", "9月29日周二", "الثلاثاء، 29 سبتمبر". */
export const date = (locale: Locale, d: Date): string => isolate(locale, f.formatDate(locale, d, workspaceZone()));
/** Phase 9 (V1-193) — a date with its year. */
export const dateYear = (locale: Locale, d: Date): string => isolate(locale, f.formatDateYear(locale, d, workspaceZone()));

/** A day in full, for a page's title line. */
export const dayLong = (locale: Locale, d: Date): string => isolate(locale, f.formatDayLong(locale, d, workspaceZone()));

/** A time of day: "14:02". */
/** An hour of any day, as the locale writes a time: a chart's axis (rule 147). No zone: the hour is already the workspace's. */
export const hourOfDay = (locale: Locale, hour: number): string => isolate(locale, f.formatTime(locale, new Date(Date.UTC(2024, 0, 1, hour)), 'UTC'));

export const time = (locale: Locale, d: Date): string => isolate(locale, f.formatTime(locale, d, workspaceZone()));

/** "Today 09:15", "Yesterday 23:40", "Jul 17 09:15". */
export const when = (locale: Locale, d: Date, now: Date): string => isolate(locale, f.formatRelative(locale, d, now, workspaceZone()));

/** Phase 9 (V1-267) — "Today", "Yesterday", "Tue, Sep 29": a day on its own, for a divider or a first contact. */
export const day = (locale: Locale, d: Date, now: Date): string => isolate(locale, f.formatDay(locale, d, now, workspaceZone()));

/** "14:02", "Yesterday", "Sep 28" — a list's corner. */
export const shortWhen = (locale: Locale, d: Date, now: Date): string => isolate(locale, f.formatShortWhen(locale, d, now, workspaceZone()));

/** "16:04", "16:04 tomorrow", a date after that. */
export const until = (locale: Locale, d: Date, now: Date): string => isolate(locale, f.formatUntil(locale, d, now, workspaceZone()));

/** "1 hour, 20 minutes". */
export const timeLeft = (locale: Locale, ms: number): string => isolate(locale, f.formatTimeLeft(locale, ms));

/** "22 hr", "40 min": the conversation head's short count. */
export const timeLeftShort = (locale: Locale, ms: number): string => isolate(locale, f.formatTimeLeftShort(locale, ms));

/** Phase 6 — a video's length, in seconds. */
export const seconds = (locale: Locale, s: number): string => isolate(locale, f.formatSeconds(locale, s));

/** "Oct 2", for a day 'YYYY-MM-DD': where a row of the calendar's owed list sits in its month. */
export const dayMonth = (locale: Locale, ymd: string): string => isolate(locale, f.formatDayMonth(locale, ymd));

/** "Nov 19, 2026", for a day 'YYYY-MM-DD': a figure's period, with its year and without its weekday. */
export const dayMonthYear = (locale: Locale, ymd: string): string => isolate(locale, f.formatDayMonthYear(locale, ymd));

/** "September 2026". */
export const month = (locale: Locale, ymd: string): string => isolate(locale, f.formatMonth(locale, ymd));

/** A phone number, as stored: "+971 50 123 4567" reads left to right on every page. */
export const phone = (locale: Locale, p: string): string => isolate(locale, p);

/**
 * An order's number or reference: "PO-2231", "LND-7". Jury fix G3 (0259) — a running number is shown with a number sign before it; a
 * reference with letters or a year ("2026-0001", "VB-1007") is shown as it was issued.
 */
export const orderNumber = (locale: Locale, ref: string): string => isolate(locale, /^\d+$/.test(ref) ? `#${ref}` : ref);

/** The rail's count, as the owner set it (2026-11-04): the figure, "9+" above nine. */
export const railFigure = (locale: Locale, n: number): string => isolate(locale, n > 9 ? '9+' : String(n));

/**
 * Jury fix C2 (2026-12-01) — how long someone has waited, as short as a row allows: "12 min", "3 hr", "2 days"
 * (the locale's own short units, Intl's words, so no catalogue key per unit; Arabic in full: its short units are one letter). Under a minute reads as one minute.
 */
export const waited = (locale: Locale, since: Date, now: Date): string => {
  const minutes = Math.max(1, Math.floor((now.getTime() - since.getTime()) / 60_000));
  const [n, unit] = minutes < 60 ? [minutes, 'minute'] : minutes < 48 * 60 ? [Math.floor(minutes / 60), 'hour'] : [Math.floor(minutes / 1440), 'day'];
  return isolate(locale, numberFormat(rtl(locale) ? AR : locale, { style: 'unit', unit, unitDisplay: rtl(locale) ? 'long' : 'short' }).format(n));
};
