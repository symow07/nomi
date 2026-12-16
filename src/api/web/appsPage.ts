import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc } from './layout.js';
import { GO } from './icons.js';
import { brandSvg, type BrandLogo } from './brandLogos.js';
import { solarSvg } from './icons.js';
import { t, viewerRole, booksShown, adsShown, paymentLinksShown } from './say.js';

/** The page's address: Settings › Apps and connections. */
export const APPS_PAGE = '/app/settings/apps';

type App = {
  readonly href: string; readonly name: MessageKey; readonly what: MessageKey;
  readonly logo?: BrandLogo; readonly icon?: Parameters<typeof solarSvg>[1]; readonly show: () => boolean;
};

const owner = (): boolean => viewerRole() === 'owner';

/**
 * Jury fix E8 (rule 139) — ONE page for everything that is not a channel: what Nomi reads from or writes to besides the
 * places customers write from. Each row opens the page that already holds it; nothing is set here. A row this
 * workspace cannot use is not listed (E11): payment links only where they run live, the books' connections only with
 * Books on, ad spend only where this installation reads it.
 */
export const APPS: readonly App[] = [
  { href: '/app/settings/business/shopify', name: 'shopifyOrders.nav', what: 'apps.shopify', logo: 'shopify', show: owner },
  { href: '/app/payments/stripe', name: 'paymentLinks.title', what: 'apps.payments', icon: 'card', show: () => owner() && paymentLinksShown() },
  { href: '/app/settings/ad-spend', name: 'adSpend.title', what: 'apps.ads', icon: 'banknote', show: () => owner() && adsShown() },
  { href: '/app/settings/books/connections', name: 'booksArea.connections', what: 'apps.books', icon: 'transfer-horizontal', show: () => owner() && booksShown() },
];

export function renderAppsPage(locale: Locale): string {
  const rows = APPS.filter((a) => a.show()).map((a) => {
    const mark = a.logo ? brandSvg('sect-ic sect-logo', a.logo, 20, '-apps') : solarSvg('sect-ic', a.icon ?? 'list', 20);
    return `<li><a href="${esc(a.href)}"><span class="sa-menu-name">${mark}<span class="sa-menu-words"><span>${esc(t(locale, a.name))}</span>`
      + `<span class="sa-menu-desc">${esc(t(locale, a.what))}</span></span></span><span class="sa-menu-end">${GO}</span></a></li>`;
  }).join('');
  return `<h1 class="page">${esc(t(locale, 'side.apps'))}</h1><p class="lede">${esc(t(locale, 'apps.lede'))}</p>`
    + (rows ? `<section class="sa-menu"><ul class="sa-index-list">${rows}</ul></section>`
      : `<p class="muted" role="status">${esc(t(locale, 'apps.none'))}</p>`);
}
