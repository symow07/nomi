import type { Locale } from '../../core/owner/i18n/locale.js';
import { esc } from './layout.js';
import { face } from './faces.js';
import { solarSvg } from './icons.js';
import { t, businessName, viewerRole } from './say.js';
import { pageFrom } from './helpTopics.js';

/**
 * THE PROFILE BUBBLE (the owner, 2026-11-30: "when you click the profile picture you get redirected to settings instead
 * of a profile bubble showing"). The face at the rail's foot is a button; it opens a small card beside the rail — who
 * is signed in and in which workspace, their own two settings pages, and Log out. It is a native popover: it closes on a
 * click outside it or on Escape, and needs no script. A browser without popovers still reaches the same pages through
 * Settings.
 */
export function profileMenu(locale: Locale, person: { readonly id: string; readonly name: string }, path: string | null = null): string {
  const business = businessName();
  const alerts = viewerRole() !== 'accountant';
  const owner = viewerRole() === 'owner';
  const row = (href: string, shape: 'key' | 'bell' | 'shop' | 'users-group-two-rounded' | 'card' | 'settings' | 'question-circle' | 'download-minimalistic', label: string, extra = '', attrs = ''): string =>
    `<a class="mp-row${extra}" href="${href}"${attrs}>${solarSvg('mp-ic', shape, 20)}<span>${esc(label)}</span></a>`;
  // Rule 196 (the owner, 2026-12-15): this row is the only way to Help on a desk; no page draws a "?" of its own. It
  // opens the help of the page it is pressed on, in the shell's sheet (`data-card`), as the "?" did; the help home is
  // one link inside it. On the help pages themselves, and where no page is known, it is the help home.
  const from = pageFrom(path);
  const help = from && from !== '/app/help' && !from.startsWith('/app/help/')
    ? row(`/app/help/page?from=${esc(from)}`, 'question-circle', t(locale, 'nav.help'), '', ' data-card')
    : row('/app/help', 'question-circle', t(locale, 'nav.help'));
  // Jury fix E12: two blocks — the person's own pages, then the workspace's (Billing among them, for the owner).
  const workspace = alerts
    ? `<nav class="mp-rows" aria-label="${esc(business || t(locale, 'settings.group.business'))}"><p class="mp-head">${esc(business || t(locale, 'settings.group.business'))}</p>`
      + `${row('/app/settings/business/profile', 'shop', t(locale, 'settingsArea.profile'))}`
      + `${owner ? row('/app/settings/team', 'users-group-two-rounded', t(locale, 'settingsArea.team')) + row('/app/settings/billing', 'card', t(locale, 'settingsArea.billing')) : ''}</nav>`
    : '';
  return `<div class="me-menu"><button class="sp-me" type="button" data-profile-menu popovertarget="me-pop" aria-haspopup="true" aria-label="${esc(person.name)}">${face({ clientId: person.id, name: person.name }, 'xs')}<span dir="auto">${esc(person.name)}</span></button>
    <div class="me-pop" id="me-pop" popover>
      <div class="mp-who">${face({ clientId: person.id, name: person.name }, 'm')}<p><b dir="auto">${esc(person.name)}</b>${business ? `<bdi>${esc(business)}</bdi>` : ''}</p></div>
      <nav class="mp-rows mp-settings" aria-label="${esc(t(locale, 'nav.settings'))}">${row('/app/settings', 'settings', t(locale, 'nav.settings'))}${help}${/* Rule 191: gone once Nomi is open as the installed app (installPage.ts). */ ''}${row('/app/install', 'download-minimalistic', t(locale, 'install.menu'), ' mp-install')}</nav>
      <nav class="mp-rows" aria-label="${esc(person.name)}"><p class="mp-head">${esc(t(locale, 'nav.you'))}</p>${row('/app/settings/personal/account', 'key', t(locale, 'settingsArea.account'))}${alerts ? row('/app/settings/personal/notifications', 'bell', t(locale, 'alerts.title')) : ''}</nav>
      ${workspace}
      <form method="post" action="/logout" class="mp-out"><button class="mp-row" type="submit">${solarSvg('mp-ic', 'logout', 20)}<span>${esc(t(locale, 'header.logout'))}</span></button></form>
    </div></div>`;
}
