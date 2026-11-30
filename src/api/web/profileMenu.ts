import type { Locale } from '../../core/owner/i18n/locale.js';
import { esc } from './layout.js';
import { face } from './faces.js';
import { solarSvg } from './icons.js';
import { t, businessName, viewerRole } from './say.js';

/**
 * THE PROFILE BUBBLE (the owner, 2026-11-30: "when you click the profile picture you get redirected to settings instead
 * of a profile bubble showing"). The face at the rail's foot is a button; it opens a small card beside the rail — who
 * is signed in and in which workspace, their own two settings pages, and Log out. It is a native popover: it closes on a
 * click outside it or on Escape, and needs no script. A browser without popovers still reaches the same pages through
 * Settings.
 */
export function profileMenu(locale: Locale, person: { readonly id: string; readonly name: string }): string {
  const business = businessName();
  const alerts = viewerRole() !== 'accountant';
  const row = (href: string, shape: 'key' | 'bell', label: string): string =>
    `<a class="mp-row" href="${href}">${solarSvg('mp-ic', shape, 20)}<span>${esc(label)}</span></a>`;
  return `<div class="me-menu"><button class="sp-me" type="button" data-profile-menu popovertarget="me-pop" aria-haspopup="true" aria-label="${esc(person.name)}">${face({ clientId: person.id, name: person.name }, 'xs')}<span dir="auto">${esc(person.name)}</span></button>
    <div class="me-pop" id="me-pop" popover>
      <div class="mp-who">${face({ clientId: person.id, name: person.name }, 'm')}<p><b dir="auto">${esc(person.name)}</b>${business ? `<bdi>${esc(business)}</bdi>` : ''}</p></div>
      <nav class="mp-rows" aria-label="${esc(person.name)}">${row('/app/settings/personal/account', 'key', t(locale, 'settingsArea.account'))}${alerts ? row('/app/settings/personal/notifications', 'bell', t(locale, 'alerts.title')) : ''}</nav>
      <form method="post" action="/logout" class="mp-out"><button class="mp-row" type="submit">${solarSvg('mp-ic', 'logout', 20)}<span>${esc(t(locale, 'header.logout'))}</span></button></form>
    </div></div>`;
}
