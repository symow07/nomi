import type { Locale } from '../../core/owner/i18n/locale.js';
import { t } from './say.js';
import { esc } from './layout.js';
import { pageHead, setNotice } from './settingsPage.js';

/**
 * Jury fix I5 (IA-2, IA-M1; rule 144) — the owner switches Books on and off, from Settings › Books (and a door on
 * Today while it is off). Until now only the operator's tool could (tools/books-area.mjs). Off deletes nothing: the
 * books stay, unseen, and come back when it is turned on again (0176). The page says what Books is in one sentence.
 */
export const BOOKS_SWITCH_PATH = '/app/settings/books/switch';

export function renderBooksSwitchPage(locale: Locale, on: boolean, invoice = false): string {
  const button = (state: 'on' | 'off', label: string, cls: string) =>
    `<form method="post" action="${BOOKS_SWITCH_PATH}"><input type="hidden" name="state" value="${state}" />${invoice && !on ? '<input type="hidden" name="from" value="invoice" />' : ''}<button class="${cls}" type="submit"${state === 'off' ? ` data-confirm="${esc(t(locale, 'booksOn.offWhy'))}"` : ''}>${esc(label)}</button></form>`;
  const rows = setNotice({ text: t(locale, on ? 'booksOn.stateOn' : 'booksOn.stateOff'), id: 'books-state' })
    + (on
      ? `<p class="caption muted">${esc(t(locale, 'booksOn.offWhy'))}</p>${button('off', t(locale, 'booksOn.turnOff'), 'btn')}`
      : button('on', t(locale, 'booksOn.turnOn'), 'btn send'));
  // The settings template: the title is the menu's label word for word, one line under it.
  return pageHead(t(locale, invoice && !on ? 'discover.setup' : 'booksOn.nav'), t(locale, 'booksOn.lede')) + `<div class="set-sec" id="books-switch">${rows}</div>`;
}
