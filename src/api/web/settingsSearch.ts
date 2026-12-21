import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc } from './layout.js';
import { t } from './say.js';
import { GO } from './icons.js';
import { isSectionPage, settingsRowsShown } from './sections.js';
import { ASSISTANT_PAGE_NOW } from './settingsNavigation.js';

/**
 * Jury fix S2 (2026-12-04; docs/history/JURY-FIXES.md) — Settings search. ONE field at the top of `/app/settings` finds every
 * page, field and option by its label or by another word for it ("opening times" finds Hours, "logo" finds Business
 * profile), in the page's language and in English, and each result goes straight to the field (`#` the field's id).
 * It is a plain GET form read on the server: no script, so it works the same everywhere. A result is offered only when
 * its page's row is in this viewer's menu (a team member never finds the plan; Books' pages only where Books is on).
 */
type Entry = {
  /** The synonyms' key: `ss.syn.<id>`. */
  readonly id: string;
  /** The Settings menu row the place belongs to (what decides whether this viewer may be pointed there). */
  readonly row: string;
  readonly href: string;
  readonly label: MessageKey;
  /** The page's name, shown under a field's label; absent for a page itself. */
  readonly page?: MessageKey;
};

const P = '/app/settings/business/profile', H = '/app/settings/business/hours', C = '/app/settings/business/currency';
const CH = '/app/settings/channels', TM = '/app/settings/team', D = '/app/settings/business/data';
const AC = '/app/settings/personal/account', N = '/app/settings/personal/notifications', BK = '/app/settings/books';
const ASET = '/app/assistant/permissions';
// Rule 158: each of the assistant's places belongs to its own row of the menu's Assistant groups.

export const SEARCH_ENTRIES: readonly Entry[] = [
  { id: 'profile', row: P, href: P, label: 'settingsArea.profile' },
  { id: 'description', row: P, href: `${P}#pf-description`, label: 'settings.field.whatYouSell', page: 'settingsArea.profile' },
  { id: 'country', row: P, href: `${P}#bk-country`, label: 'signup.country', page: 'settingsArea.profile' },
  { id: 'town', row: P, href: `${P}#pf-location`, label: 'profile.where', page: 'settingsArea.profile' },
  { id: 'languages', row: P, href: `${P}#about`, label: 'settings.field.languages', page: 'settingsArea.profile' },
  { id: 'name', row: P, href: `${P}/details#pf-name`, label: 'settings.field.name', page: 'profile.details' },
  { id: 'kind', row: P, href: `${P}/details#bk-kind`, label: 'signup.kind', page: 'profile.details' },
  { id: 'website', row: P, href: `${P}/details#bk-website`, label: 'signup.website', page: 'profile.details' },
  { id: 'ids', row: P, href: `${P}/details#identifiers`, label: 'settings.ids.title', page: 'profile.details' },
  { id: 'email', row: P, href: `${P}/contact#pf-contact_email`, label: 'settings.field.contactEmail', page: 'profile.contact' },
  { id: 'phone', row: P, href: `${P}/contact#pf-contact_phone`, label: 'settings.field.contactPhone', page: 'profile.contact' },
  { id: 'postal', row: P, href: `${P}/contact#pf-postal`, label: 'settings.field.postalAddress', page: 'profile.contact' },
  { id: 'hours', row: H, href: H, label: 'settingsArea.hours' },
  { id: 'week', row: H, href: `${H}#hours`, label: 'hours.week', page: 'settingsArea.hours' },
  { id: 'zone', row: H, href: `${H}#pf-zone`, label: 'settings.zone.label', page: 'settingsArea.hours' },
  { id: 'holiday', row: H, href: `${H}/holiday`, label: 'hours.holiday.add', page: 'settingsArea.hours' },
  { id: 'currency', row: C, href: `${C}#pf-currency`, label: 'settings.currency.label', page: 'settingsArea.currency' },
  { id: 'rate', row: C, href: `${C}#rate`, label: 'currency.rate', page: 'settingsArea.currency' },
  { id: 'channels', row: CH, href: CH, label: 'side.channelsAll' },
  { id: 'whatsapp', row: CH, href: `${CH}/whatsapp`, label: 'side.ch.whatsapp', page: 'side.channelsAll' },
  { id: 'meta', row: CH, href: `${CH}/meta`, label: 'side.ch.meta', page: 'side.channelsAll' },
  { id: 'mail', row: CH, href: `${CH}/email`, label: 'side.ch.email', page: 'side.channelsAll' },
  { id: 'chat', row: `${CH}/chat`, href: `${CH}/chat`, label: 'ws.title' },
  { id: 'telegram', row: CH, href: `${CH}/telegram`, label: 'reach.channel.telegram', page: 'side.channelsAll' },
  { id: 'tiktok', row: CH, href: `${CH}/tiktok`, label: 'business.channel.tiktok', page: 'side.channelsAll' },
  { id: 'tiktok_shop', row: CH, href: `${CH}/tiktok-shop`, label: 'business.channel.tiktok_shop', page: 'side.channelsAll' },
  { id: 'shopify', row: '/app/settings/business/shopify', href: '/app/settings/business/shopify', label: 'side.shopify' },
  { id: 'assistant', row: '/app/assistant/go-live', href: ASSISTANT_PAGE_NOW, label: 'settings.row.assistant' },
  { id: 'identity', row: '/app/assistant/name', href: '/app/assistant/name', label: 'settingsArea.identity', page: 'settings.row.assistant' },
  { id: 'permissions', row: ASET, href: ASET, label: 'settingsArea.permissions', page: 'settings.row.assistant' },
  { id: 'promises', row: '/app/assistant/promises', href: '/app/assistant/promises', label: 'settingsArea.promises', page: 'settings.row.assistant' },
  { id: 'selling', row: '/app/assistant/selling', href: '/app/assistant/selling', label: 'settingsArea.selling', page: 'settings.row.assistant' },
  // Rule 158: every row of the assistant's groups is found by its own name.
  { id: 'golive', row: '/app/assistant/go-live', href: '/app/assistant/go-live', label: 'settingsArea.ready', page: 'settings.row.assistant' },
  { id: 'activity', row: '/app/assistant/activity', href: '/app/assistant/activity', label: 'assistantArea.activity', page: 'settings.row.assistant' },
  { id: 'knowledge', row: '/app/assistant/knowledge', href: '/app/assistant/knowledge', label: 'assistantArea.knowledge', page: 'settings.row.assistant' },
  { id: 'firstlook', row: '/app/assistant/first-look', href: '/app/assistant/first-look', label: 'j4.title', page: 'settings.row.assistant' },
  { id: 'prices', row: '/app/assistant/prices', href: '/app/assistant/prices', label: 'prices.d13.title', page: 'nav.products' },
  { id: 'procedures', row: '/app/assistant/knowledge/procedures', href: '/app/assistant/knowledge/procedures', label: 'procedures.title', page: 'settings.row.assistant' },
  { id: 'knows', row: '/app/assistant/knows', href: '/app/assistant/knows', label: 'kh.title', page: 'settings.row.assistant' },
  { id: 'topics', row: '/app/assistant/knowledge/to-you', href: '/app/assistant/knowledge/to-you', label: 'd9.topics.title', page: 'settings.row.assistant' },
  { id: 'checks', row: '/app/assistant/knowledge/checks', href: '/app/assistant/knowledge/checks', label: 'cases.title', page: 'settings.row.assistant' },
  { id: 'practice', row: '/app/assistant/practice', href: '/app/assistant/practice', label: 'sandbox.title', page: 'settings.row.assistant' },
  { id: 'ask', row: '/app/assistant/knowledge', href: '/app/assistant/knowledge#ask-q', label: 'd9.ask.title', page: 'settings.row.assistant' },
  { id: 'team', row: TM, href: TM, label: 'settingsArea.team' },
  { id: 'invite', row: TM, href: `${TM}/invite`, label: 'team.invite', page: 'settingsArea.team' },
  { id: 'roles', row: TM, href: `${TM}/roles`, label: 'team.roles.lines', page: 'settingsArea.team' },
  { id: 'groups', row: TM, href: `${TM}/groups`, label: 'tgPage.title', page: 'settingsArea.team' },
  { id: 'billing', row: '/app/settings/billing', href: '/app/settings/billing', label: 'settingsArea.billing' },
  // Rule 203: the places that were only reached through another page are found by their own names.
  { id: 'ownKey', row: '/app/settings/billing#own-key', href: '/app/settings/billing#own-key', label: 'ownKey.title', page: 'settingsArea.billing' },
  { id: 'apps', row: '/app/settings/apps', href: '/app/settings/apps', label: 'side.apps' },
  { id: 'ads', row: '/app/settings/apps', href: '/app/settings/ad-spend', label: 'adSpend.title', page: 'side.apps' },
  { id: 'feedback', row: '/app/assistant/feedback', href: '/app/assistant/feedback', label: 'settings.feedback.title' },
  { id: 'install', row: '/app/install', href: '/app/install', label: 'install.title' },
  { id: 'data', row: D, href: D, label: 'settingsArea.data' },
  { id: 'export', row: D, href: `${D}#copy`, label: 'data.export.title', page: 'settingsArea.data' },
  { id: 'history', row: D, href: `${D}#advisor-history`, label: 'advisor.history.title', page: 'settingsArea.data' },
  { id: 'close', row: D, href: `${D}#danger-zone`, label: 'set.danger', page: 'settingsArea.data' },
  { id: 'account', row: AC, href: AC, label: 'settingsArea.account' },
  { id: 'myname', row: AC, href: `${AC}#${'acc'}-name`, label: 'account.name', page: 'settingsArea.account' },
  { id: 'password', row: AC, href: `${AC}#${'acc'}-new`, label: 'account.new', page: 'settingsArea.account' },
  { id: 'language', row: AC, href: `${AC}#${'acc'}-language`, label: 'settings.language.title', page: 'settingsArea.account' },
  { id: 'logout', row: AC, href: `${AC}#logout`, label: 'header.logout', page: 'settingsArea.account' },
  { id: 'alerts', row: N, href: N, label: 'alerts.title' },
  { id: 'morning', row: N, href: `${N}#morning`, label: 'alerts.morning.title', page: 'alerts.title' },
  { id: 'monthly', row: N, href: `${N}#monthly`, label: 'alerts.monthly', page: 'alerts.title' },
  { id: 'phones', row: N, href: `${N}#phones`, label: 'alerts.phone.title', page: 'alerts.title' },
  { id: 'booksCountry', row: `${BK}/country`, href: `${BK}/country`, label: 'books.country.nav' },
  { id: 'opening', row: `${BK}/starting-balances`, href: `${BK}/starting-balances`, label: 'booksArea.opening' },
  { id: 'accounts', row: `${BK}/accounts`, href: `${BK}/accounts`, label: 'booksArea.accounts' },
  { id: 'invoicesOut', row: `${BK}/invoices-out`, href: `${BK}/invoices-out`, label: 'side.booksInvoices' },
  { id: 'booksTools', row: `${BK}/connections`, href: `${BK}/connections`, label: 'booksArea.connections' },
  { id: 'fields', row: `${BK}/fields`, href: `${BK}/fields`, label: 'books.fields.title' },
];

/** Lower case, no accents, no Arabic vowel marks or tatweel, one alef and one yeh, one space: what a search compares. */
export function foldText(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ًͯ-ٰٟـ]/g, '')
    .replace(/[آأإ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .toLocaleLowerCase('en').replace(/[’'`"“”«»]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const synonyms = (locale: Locale, id: string): string[] =>
  [t(locale, `ss.syn.${id}` as MessageKey), ...(id === 'prices' ? [t(locale,'discover.priceWords')] : [])]
    .flatMap(terms => terms.split(',')).map(foldText).filter(Boolean);

/** The places a query finds, best first: a label that begins with it, then a label holding it, then another word. */
export function searchSettings(locale: Locale, query: string, shown?: ReadonlySet<string>): readonly Entry[] {
  const q = foldText(query);
  if (!q) return [];
  const words = q.split(' ');
  const has = (phrases: readonly string[]): boolean => {
    const all = phrases.join(' | ');
    // The whole query inside one phrase, every word of it somewhere, or a whole phrase inside the query
    // ("opening times for my shop" still finds "opening times").
    return phrases.some((p) => p.includes(q)) || words.every((w) => all.includes(w))
      || phrases.some((p) => p.length >= 3 && ` ${q} `.includes(` ${p} `));
  };
  // Pricing moved to Products. Use its real visibility rule when building the live index.
  const allowed = shown ?? settingsRowsShown();
  const scored = SEARCH_ENTRIES.filter(e => allowed.has(e.row)
    || (!shown && e.id === 'prices' && isSectionPage('products', e.row))).map((e, i) => {
    const labels = [...new Set([foldText(t(locale, e.label)), foldText(t('en', e.label))])];
    const score = labels.some((l) => l.startsWith(q)) ? 3 : has(labels) ? 2
      : has([...synonyms(locale, e.id), ...(locale === 'en' ? [] : synonyms('en', e.id))]) ? 1 : 0;
    const exact = e.id === 'prices' && (synonyms(locale, e.id).includes(q) || synonyms('en', e.id).includes(q));
    return { e, i, score: exact ? 4 : score };
  }).filter((s) => s.score > 0);
  const priceTask = scored.some(s => s.e.id === 'prices') && (synonyms(locale,'prices').includes(q) || synonyms('en','prices').includes(q));
  return scored.filter(s => !priceTask || s.e.id !== 'billing').sort((a, b) => b.score - a.score || a.i - b.i).slice(0, 10).map((s) => s.e);
}

/** The field at the top of the menu page and, when a query was sent, what it found (or a line saying nothing did). */
export function renderSettingsSearch(locale: Locale, query: string): string {
  const q = query.trim().slice(0, 80);
  const form = `<form method="get" action="/app/settings" role="search" class="ss-form">
    <label for="ss-q" class="ss-label">${esc(t(locale, 'ss.label'))}</label>
    <div class="ss-row"><input id="ss-q" name="q" type="search" placeholder="${esc(t(locale, 'ss.label'))}" value="${esc(q)}" maxlength="80" autocomplete="off" dir="auto" enterkeyhint="search" />
    <button class="btn" type="submit">${esc(t(locale, 'ss.go'))}</button></div></form>`;
  if (!q) return form;
  const found = searchSettings(locale, q);
  const clear = `<p><a class="deeper" href="/app/search?q=${esc(encodeURIComponent(q))}">${esc(t(locale,'discover.workspace'))}</a></p><p><a href="/app/settings">${esc(t(locale, 'ss.clear'))}</a></p>`;
  if (found.length === 0) return `${form}<section class="ss-results" aria-live="polite"><p class="muted" role="status">${esc(t(locale, 'ss.none', { q }))}</p>${clear}</section>`;
  const rows = found.map((e) => `<li><a href="${esc(e.href)}"><span class="sa-menu-words"><span>${esc(t(locale, e.label))}</span>${
    e.page ? `<span class="sa-menu-desc">${esc(t(locale, e.page))}</span>` : ''}</span>${GO}</a></li>`).join('');
  return `${form}<section class="ss-results sa-menu" aria-labelledby="ss-found"><h2 class="sa-menu-h" id="ss-found">${esc(t(locale, 'ss.found'))}</h2>`
    + `<ul class="sa-index-list">${rows}</ul>${clear}</section>`;
}
