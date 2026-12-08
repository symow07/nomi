/**
 * Jury fix E13 — near-empty pages fold into their parent page: Labels and "Possible same person" into Customers,
 * sample requests into Orders, the reply checks into the Assistant overview. They leave the sidebar; the parent page
 * keeps one line of doors to them, each with its count when it holds something. A door whose page holds nothing and
 * offers nothing to start is not drawn (`keep` false).
 */
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc } from './layout.js';
import { GO } from './icons.js';
import { t } from './say.js';
import * as show from './values.js';

export type Fold = { readonly href: string; readonly label: MessageKey; readonly count: number; readonly keep?: boolean };

export const foldDoors = (locale: Locale, folds: readonly Fold[]): string => {
  const shown = folds.filter((f) => f.count > 0 || f.keep === true);
  return shown.length ? `<p class="folds">${shown.map((f) =>
    `<a href="${esc(f.href)}"><span>${esc(t(locale, f.label))}</span>${f.count > 0 ? `<span class="pill muted">${esc(show.isolate(locale, String(f.count)))}</span>` : ''}${GO}</a>`).join('')}</p>` : '';
};
