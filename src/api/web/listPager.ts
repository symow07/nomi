import type { Locale } from '../../core/owner/i18n/locale.js';
import { esc, back, deeper } from './layout.js';
import { t } from './say.js';
import * as show from './values.js';

/**
 * Jury fix G7 (DESIGN-16: "Inbox and Customers disagree on dates and pagination for the same people") — the one pager
 * of a list: the way back, where the page stands ("51–56 of 130"), the way on. Inbox, Customers and Orders draw it;
 * a list that fits on one page has none.
 */
export function listPager(locale: Locale, o: {
  readonly cls: string; readonly label: string; readonly from: number; readonly to: number; readonly total: number;
  readonly prevHref: string | null; readonly nextHref: string | null;
}): string {
  if (!o.prevHref && !o.nextHref) return '';
  return `<nav class="pager list-pager ${o.cls}" aria-label="${esc(o.label)}">${o.prevHref ? back(esc(o.prevHref), t(locale, 'buyers.page.prev')) : '<span></span>'}`
    + `<span class="lp-at">${esc(t(locale, 'buyers.page.position', { from: show.quantity(locale, o.from), to: show.quantity(locale, o.to), total: show.quantity(locale, o.total) }))}</span>`
    + `${o.nextHref ? deeper(esc(o.nextHref), t(locale, 'buyers.page.next')) : '<span></span>'}</nav>`;
}

/**
 * Jury fix G7 — the one date of a list's row: "14:02" today, "Yesterday", "Sep 28", and the year once it is far enough
 * back to need one. Inbox, Customers and Orders say a row's time this way.
 */
export const listDate = (locale: Locale, d: Date, now: Date): string =>
  now.getTime() - d.getTime() > 330 * 86_400_000 ? show.dateYear(locale, d) : show.shortWhen(locale, d, now);
