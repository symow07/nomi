import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc, wordsHtml } from './layout.js';
import { BACK, GO, solarSvg } from './icons.js';
import { allChannelsSvg, brandSvg, type BrandLogo } from './brandLogos.js';
import { t, tn, booksShown, viewerRole, outreachShown, adsShown, paymentLinksShown, needsYouCount, sideCounts, teamHolds, webChatConnectable } from './say.js';
import { count, railFigure } from './values.js';
import { settingsHref } from './settingsNavigation.js';

/**
 * THE NAVIGATION BLOCK (2026-11-25, the owner's decision) — two layers everywhere, as Intercom has them: the rail
 * names the areas, and inside each area a section sidebar lists ALL of it, in named groups, so no feature hides in a
 * tab, in Settings or behind one link. This file is that map: each area's groups and items, who sees each one, and
 * which addresses light it. The URLs of pages did not move; an item names the pages it owns.
 *
 * The owner's choices, recorded: Reports is its own area and the books' reports appear there too; payment links sit
 * under Products.
 *
 * THE SETTINGS OVERHAUL (2026-11-27, the owner's decision; rule 104) reverses one choice of the 25th: EVERY setting
 * lives in the Settings area, in five groups — Workspace, Connections, Assistant, Books, You — 23 pages in all. The
 * Assistant and Books areas keep their work pages and ONE "Settings" shortcut each; Products keeps a shortcut to
 * Shopify. A shortcut (`shortcut`) is a second door: it lights nothing in the area that lists it, because the page it
 * opens belongs to Settings. Web chat, Telegram and TikTok are menu items only where this installation can connect
 * them (the owner's condition 3); elsewhere each is a row on Channels.
 */
export type AreaId = 'home' | 'inbox' | 'customers' | 'products' | 'books' | 'reports' | 'ask' | 'settings';

type Item = {
  readonly label: MessageKey;
  readonly href: string;
  /** Other addresses this item owns (an older address, a page reached only from it). */
  readonly also?: readonly string[];
  /** Lit only on its own address, never on the pages under it. */
  readonly exact?: boolean;
  readonly show?: () => boolean;
  /** A second door to a page that belongs to another area (rule 104): listed here, never "here". */
  readonly shortcut?: boolean;
};
type Group = {
  readonly label?: MessageKey; readonly items: readonly Item[]; readonly show?: () => boolean;
  /** The group's anchor on the Settings menu page. */
  readonly id?: string;
  /** Drawn with no heading of its own (a lone shortcut at the foot of an area). */
  readonly bare?: boolean;
};

const owner = (): boolean => viewerRole() === 'owner';
const notAccountant = (): boolean => viewerRole() !== 'accountant';

const ASSISTANT_SETTINGS = '/app/assistant/permissions';
const BOOKS_SETTINGS = '/app/settings/books';

export const AREAS: Readonly<Record<AreaId, readonly Group[]>> = {
  home: [{ items: [
    { label: 'split.title', href: '/app', exact: true },
    { label: 'nav.calendar', href: '/app/calendar' },
  ] }],
  inbox: [
    { label: 'side.views', items: [
      { label: 'inbox.filter.pending', href: '/app/inbox?filter=pending' },
      { label: 'inbox.view.quiet', href: '/app/inbox?filter=quiet' },
      { label: 'inbox.view.assistant', href: '/app/inbox?filter=assistant' },
      // Jury fix DESK-43: the Inbox's own five views, in its order; "With your team" where its tab is, when someone holds one.
      { label: 'inbox.view.team', href: '/app/inbox?filter=team', show: () => teamHolds() > 0 },
      { label: 'inbox.view.all', href: '/app/inbox?filter=all' },
    ] },
    { label: 'side.tools', items: [
      { label: 'igComments.title', href: '/app/channels/instagram/comments' },
      { label: 'savedReplies.title', href: '/app/inbox/replies', also: ['/app/replies'] },
    ] },
  ],
  // Jury fix E12: one group (a heading over a list this short says nothing). E13: Labels, "Possible same person" and
  // sample requests fold into Customers and Orders, a door each with its count; their pages light their parent here.
  customers: [
    { items: [
      { label: 'customers.all', href: '/app/customers', also: ['/app/conversations', '/app/customers/labels', '/app/labels', '/app/customers/same-person'] },
      { label: 'customers.orders', href: '/app/customers/orders', also: ['/app/orders', '/app/customers/samples'] },
      { label: 'customers.followups', href: '/app/customers/outreach', also: ['/app/contacts', '/app/prospects', '/app/sequences'], show: outreachShown },
      { label: 'customers.feedback', href: '/app/customers/feedback', also: ['/app/surveys'] },
      { label: 'side.import', href: '/app/customers/import', show: owner },
    ] },
  ],
  products: [
    { label: 'side.catalogue', items: [
      { label: 'products.all', href: '/app/products' },
      { label: 'products.add', href: '/app/products/add', also: ['/app/products/import'], show: owner },
    ] },
    { label: 'side.sell', items: [
      { label: 'waCatalog.title', href: '/app/products/whatsapp' },
      // Rule 104: Shopify is a connection, so its page is Settings › Apps and connections; this is the shortcut left here.
      { label: 'shopifyOrders.nav', href: '/app/settings/business/shopify', show: owner, shortcut: true },
      // Jury fix E8: payment links are getting paid, so their place is Books › Get paid; Products keeps a door to them.
      // Where Books is off, this is their one place.
      { label: 'paymentLinks.title', href: '/app/payments/stripe', show: () => owner() && paymentLinksShown(), shortcut: true },
    ] },
  ],
  // Rule 158 (the owner, 2026-12-10): the assistant has no area of its own. Its setup is the Settings window's
  // "Assistant" groups (below), its day-to-day work is on Today, and the rail keeps Copilot as the one AI entry.
  books: [
    { items: [
      { label: 'booksArea.overview', href: '/app/books', exact: true },
      { label: 'booksArea.getPaid', href: '/app/books/invoices' },
      // Jury fix E10: the credit notes have their own entry; E9: orders into the books is a Books page.
      { label: 'books.cn.list', href: '/app/books/credit-notes' },
      { label: 'books.orders.title', href: '/app/books/orders', show: owner },
      // Jury fix I2 (rule 142): the books' customers and suppliers, one list each.
      { label: 'booksParty.title', href: '/app/books/customers', also: ['/app/books/suppliers'] },
      // Jury fix E8: payment links are getting paid.
      { label: 'paymentLinks.title', href: '/app/payments/stripe', show: () => owner() && paymentLinksShown() },
      { label: 'booksArea.spending', href: '/app/books/spending', also: ['/app/books/papers'] },
      { label: 'booksArea.bank', href: '/app/books/bank' },
      { label: 'booksArea.reports', href: '/app/books/reports', also: ['/app/books/fec'] },
      // Jury fix E9: the workbook, out and read in, is Books' work, not a setting.
      { label: 'books.workbook.title', href: '/app/books/workbook' },
      { label: 'booksArea.yearEnd', href: '/app/books/year-end', also: ['/app/books/closing'] },
    ] },
    // Rule 104: the "Advanced" page was two links; they are items now. The pages live under /app/books/advanced.
    { label: 'side.forAccountant', items: [
      { label: 'books.entries.title', href: '/app/books/advanced/entries', also: ['/app/books/entries', '/app/books/advanced'] },
      { label: 'books.trial.title', href: '/app/books/advanced/trial-balance', also: ['/app/books/trial-balance'] },
    ] },
    // Jury fix E12: "Settings" is said once, by the rail; this door says whose settings it opens.
    { bare: true, show: owner, items: [{ label: 'booksArea.settings', href: `${BOOKS_SETTINGS}/country`, shortcut: true }] },
  ],
  reports: [
    // Jury fix K1 (2026-12-07): ONE Reports page, one period; its sections are places on it. "Getting started" left
    // Reports (it is Today's), and the Monthly report is a period of this page (its e-mail switch is on Notifications).
    { items: [
      { label: 'nav.reports', href: '/app/results', also: ['/app/analytics', '/app/results/month', `${ASSISTANT_SETTINGS}/month`, '/app/onboarding/activity'] },
      { label: 'support.h', href: '/app/results#support' },
      { label: 'area1.results.assistant', href: '/app/results#assistant' },
      { label: 'reports.section.desk', href: '/app/results#desk' },
      { label: 'area1.results.sales', href: '/app/results#sales' },
      { label: 'adSpend.title', href: '/app/results#ad-spend', show: adsShown },
    ] },
    // The owner's choice: the books' reports appear here too. They open in Books, where they live.
    { label: 'side.reportsBooks', show: () => owner() && booksShown(), items: [
      { label: 'side.booksReports', href: '/app/books/reports' },
    ] },
  ],
  ask: [],
  settings: [
    // Jury fixes, thread S (2026-12-01; docs/history/JURY-FIXES.md "Settings map") — the groups are named by the seller's jobs.
    // Twelve entries with Books off (its switch), seventeen with it on (two under "For your accountant"). A page's menu label and its title are ONE key wherever the page
    // already had a title in every language (tests/parity/settings-safety-lines.test.ts holds them equal).
    { id: 'business', label: 'settings.group.business', show: notAccountant, items: [
      { label: 'settingsArea.profile', href: '/app/settings/business/profile' },
      { label: 'settingsArea.hours', href: '/app/settings/business/hours' },
      { label: 'settingsArea.currency', href: '/app/settings/business/currency' },
    ] },
    // Rule 158 (the owner, 2026-12-10): everything that sets the assistant up is here, in three groups — going live
    // and what it may do, what it is taught, and trying it. Every page keeps its /app/assistant address.
    { id: 'assistant', label: 'nav.assistant', show: notAccountant, items: [
      { label: 'settingsArea.ready', href: '/app/assistant/go-live', also: [`${ASSISTANT_SETTINGS}/ready`, '/app/get-started', '/app/guide', '/app/onboarding'] },
      { label: 'settingsArea.permissions', href: ASSISTANT_SETTINGS, also: [`${ASSISTANT_SETTINGS}/alone`] },
      { label: 'settingsArea.identity', href: '/app/assistant/name' },
      { label: 'assistantArea.activity', href: '/app/assistant/activity', also: [`${ASSISTANT_SETTINGS}/history`] },
      // Rule 203 — the questions customers are asked about how it went (their switches left Customers › Feedback).
      { label: 'settings.feedback.title', href: '/app/assistant/feedback' },
    ] },
    { id: 'teach', label: 'side.teach', show: notAccountant, items: [
      { label: 'assistantArea.knowledge', href: '/app/assistant/knowledge', also: ['/app/knowledge'] },
      // Rule 160 — the selling know-how and the answers learned, read only.
      { label: 'kh.title', href: '/app/assistant/knows' },
      // Jury fix J4 — the free first look: the owner's own customer messages, drafted, nothing kept.
      { label: 'j4.title', href: '/app/assistant/first-look' },
      { label: 'settingsArea.selling', href: '/app/assistant/selling', also: ['/app/settings/business/terms', '/app/settings/business/samples'] },
      { label: 'settingsArea.promises', href: '/app/assistant/promises', also: ['/app/assistant/words'] },
      // Jury fix D13 (E2) — the one Prices page: floors, discounts, "prices go to me", "ask how many first".
      { label: 'prices.d13.title', href: '/app/assistant/prices', also: ['/app/products/price-limits', '/app/business/prices'], show: owner },
      { label: 'procedures.title', href: '/app/assistant/knowledge/procedures' },
      // Jury fix D9 — the topics that always come to the owner.
      { label: 'd9.topics.title', href: '/app/assistant/knowledge/to-you' },
      // Jury fix D14 — "Did my change break anything?" is teaching's own check.
      { label: 'cases.title', href: '/app/assistant/knowledge/checks' },
    ] },
    { id: 'try', label: 'side.tryIt', show: notAccountant, items: [
      { label: 'sandbox.title', href: '/app/assistant/practice', also: ['/app/sandbox'] },
      // Jury fix D9: the "ask it as a customer" box, a place on Knowledge.
      { label: 'd9.ask.title', href: '/app/assistant/knowledge#ask-q' },
    ] },
    // One entry: each place on the board (switchboard.ts) opens its own page, a sub-page of Channels.
    { id: 'reach', label: 'settings.group.reach', show: notAccountant, items: [
      { label: 'side.channelsAll', href: '/app/settings/channels' },
      // Rule 203 (the owner, 2026-12-16: what was added lately must be found in Settings, not behind another page) —
      // the website chat (its look, install and helpdesk) and Shopify each have a row of their own, where this
      // workspace can use them. The board still opens both.
      { label: 'ws.title', href: '/app/settings/channels/chat', show: webChatConnectable },
      { label: 'side.shopify', href: '/app/settings/business/shopify', show: owner },
      // Jury fix E8: everything that is not a channel — payment links, the books' connections, ad spend (and Shopify again).
      { label: 'side.apps', href: '/app/settings/apps', also: ['/app/settings/ad-spend'] },
    ] },
    // Jury fix E12: a group of one is merged — Team sits with the plan and the data, the workspace's own.
    { id: 'plan', label: 'settings.group.plan', show: owner, items: [
      { label: 'settingsArea.team', href: '/app/settings/team' },
      { label: 'settingsArea.billing', href: '/app/settings/billing' },
      // Rule 203 — the workspace's own OpenAI or Anthropic account, a place on Plan and billing.
      { label: 'ownKey.title', href: '/app/settings/billing#own-key' },
      { label: 'settingsArea.data', href: '/app/settings/business/data', also: [`${ASSISTANT_SETTINGS}/history-policy`, '/app/settings/personal/advisor-history'] },
    ] },
    { id: 'books', label: 'settingsArea.books', show: () => owner() && booksShown(), items: [
      { label: 'books.country.nav', href: `${BOOKS_SETTINGS}/country`, also: [`${BOOKS_SETTINGS}/tax`, `${BOOKS_SETTINGS}/switch`] },
      { label: 'booksArea.opening', href: `${BOOKS_SETTINGS}/starting-balances` },
      { label: 'side.booksInvoices', href: `${BOOKS_SETTINGS}/invoices-out` },
      { label: 'booksArea.connections', href: `${BOOKS_SETTINGS}/connections` },
    ] },
    // Jury fix I11 (SELLER-15, BOOKS-21; rule 144) — the accounting pages behind "For your accountant": the accounts
    // the books post to and the custom fields are an accountant's words, kept out of the owner's everyday group.
    { id: 'books-accountant', label: 'side.forAccountant', show: () => owner() && booksShown(), items: [
      { label: 'booksArea.accounts', href: `${BOOKS_SETTINGS}/accounts` },
      { label: 'books.fields.title', href: `${BOOKS_SETTINGS}/fields` },
    ] },
    // Jury fix I5 (rule 144): with Books off, the owner's Books group holds its switch alone, so an owner who signed up
    // alone can find Books and turn it on. On, the menu keeps its seventeen (§3 target 9) and the switch is a door at
    // the foot of Country and tax.
    { id: 'books-off', label: 'settingsArea.books', show: () => owner() && !booksShown(), items: [
      { label: 'booksOn.nav', href: `${BOOKS_SETTINGS}/switch` },
    ] },
    { id: 'you', label: 'side.you', items: [
      { label: 'settingsArea.account', href: '/app/settings/personal/account', also: ['/app/settings/personal/language'] },
      { label: 'alerts.title', href: '/app/settings/personal/notifications', show: notAccountant },
      // Rule 203 — how to put Nomi on a phone's home screen or a computer (rule 191), beside the profile pop-up's row.
      { label: 'install.title', href: '/app/install' },
    ] },
  ],
};

/** The rail's label for each area that has a sidebar: the sidebar's heading. */
const AREA_TITLE: Readonly<Record<AreaId, MessageKey>> = {
  home: 'split.title', inbox: 'nav.inbox', customers: 'nav.customers', products: 'nav.products',
  books: 'nav.books', reports: 'nav.reports', ask: 'assistantArea.ask', settings: 'nav.settings',
};

const visible = (area: AreaId): readonly Group[] =>
  AREAS[area].filter((g) => g.show?.() ?? true)
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show?.() ?? true) }))
    .filter((g) => g.items.length > 0);

const base = (href: string): string => (href.split(/[?#]/)[0] ?? href).replace(/\/+$/, '') || '/app';
const params = (href: string): URLSearchParams => new URLSearchParams(/\?([^#]*)/.exec(href)?.[1] ?? '');

/**
 * The item a page belongs to: the longest address that owns it. An item that names a query (a Reports view) wins over
 * its bare address when the page carries that query. An anchor (Ad spend) is never "here": it is a place on a page.
 */
export function currentItem(area: AreaId, path: string): Item | null {
  const url = base(settingsHref(path));
  const query = params(path);
  let best: { score: number; item: Item } | null = null;
  for (const g of AREAS[area]) for (const item of g.items) {
    // A shortcut's page belongs to another area. An item this viewer is not shown (a channel that cannot be connected
    // here) is not "here" either: its page lights the item that owns the address instead (Channels).
    if (item.href.includes('#') || item.shortcut || item.show?.() === false) continue;
    const want = params(item.href);
    if ([...want].some(([k, v]) => query.get(k) !== v)) continue;
    const bonus = [...want].length ? 1000 : 0;
    for (const [n, route] of [base(item.href), ...(item.also ?? [])].entries()) {
      const hit = url === route || (!item.exact && url.startsWith(`${route}/`));
      // The longest address wins; between two as long, the item whose own address it is, over one that merely owns it.
      const score = route.length * 2 + (n === 0 ? 1 : 0) + bonus;
      if (hit && (best === null || score > best.score)) best = { score, item };
    }
  }
  return best?.item ?? null;
}

/**
 * Pages that draw their own second column, which IS the area's sidebar there: the Inbox list and a conversation
 * (their views carry live counts). The shell draws none beside them.
 */
const ownColumn = (area: AreaId, path: string): boolean => {
  const url = base(path);
  return area === 'inbox' && (url === '/app/inbox' || (/^\/app\/inbox\/[^/]+$/.test(url) && url !== '/app/inbox/replies'));
};

type Shape = Parameters<typeof solarSvg>[1];
/**
 * The sidebar's look (2026-11-26, the owner's reference): every item carries its own line icon. One shape per meaning,
 * the same shapes the rest of the app already uses for that thing (a channel, billing, the calendar).
 */
const ITEM_ICON: Readonly<Record<string, Shape>> = {
  '/app': 'home-2', '/app/calendar': 'calendar', '/app/assistant/go-live': 'checklist',
  '/app/inbox?filter=pending': 'bell', '/app/inbox?filter=quiet': 'history', '/app/inbox?filter=assistant': 'chat-round-dots', '/app/inbox?filter=team': 'users-group-two-rounded',
  '/app/inbox?filter=all': 'inbox', '/app/channels/instagram/comments': 'chat-square', '/app/inbox/replies': 'copy',
  '/app/customers': 'users-group-rounded', '/app/customers/orders': 'delivery', '/app/customers/samples': 'gift',
  '/app/customers/outreach': 'restart', '/app/customers/labels': 'tag', '/app/customers/feedback': 'quote',
  '/app/customers/import': 'download-minimalistic', '/app/customers/same-person': 'user-id',
  '/app/products': 'box', '/app/products/add': 'download-minimalistic', '/app/assistant/prices': 'banknote',
  '/app/products/whatsapp': 'chat-round-line', '/app/settings/business/shopify': 'shop', '/app/payments/stripe': 'card',
  '/app/assistant': 'widget-2', '/app/assistant/knowledge': 'notebook-minimalistic', '/app/assistant/knowledge/procedures': 'checklist', '/app/assistant/knowledge/checks': 'restart', '/app/assistant/knowledge/to-you': 'dialog', '/app/assistant/knows': 'stars-minimalistic', '/app/assistant/first-look': 'dialog',
  '/app/assistant/practice': 'play-circle', '/app/assistant/review': 'check-circle', [ASSISTANT_SETTINGS]: 'tuning-2',
  [`${ASSISTANT_SETTINGS}/name`]: 'user-id', [`${ASSISTANT_SETTINGS}/promises`]: 'shield-check', [`${ASSISTANT_SETTINGS}/ready`]: 'power',
  '/app/assistant/activity': 'flag',
  '/app/books': 'widget-2', '/app/books/invoices': 'hand-money', '/app/books/customers': 'users-group-two-rounded', '/app/books/spending': 'banknote', '/app/books/bank': 'transfer-horizontal',
  '/app/books/reports': 'chart-2', '/app/books/year-end': 'calendar-mark',
  '/app/books/advanced/entries': 'list', '/app/books/advanced/trial-balance': 'checklist', [`${BOOKS_SETTINGS}/country`]: 'global', [`${BOOKS_SETTINGS}/starting-balances`]: 'flag',
  [`${BOOKS_SETTINGS}/accounts`]: 'folder', [`${BOOKS_SETTINGS}/invoices-out`]: 'letter',
  [`${BOOKS_SETTINGS}/connections`]: 'transfer-horizontal', [`${BOOKS_SETTINGS}/fields`]: 'tuning-2',
  '/app/results': 'chart-2', '/app/results#support': 'dialog', '/app/results#assistant': 'check-circle', '/app/results#desk': 'inbox',
  '/app/results#sales': 'hand-money', '/app/results#ad-spend': 'banknote',
  '/app/settings/business/profile': 'shop', '/app/assistant/selling': 'hand-money', '/app/settings/business/hours': 'calendar-mark',
  '/app/settings/business/currency': 'transfer-horizontal',
  '/app/settings/channels': 'dialog', '/app/settings/channels/whatsapp': 'chat-round-line', '/app/settings/channels/meta': 'chat-square',
  '/app/settings/channels/email': 'letter', '/app/settings/channels/chat': 'chat-round-dots', '/app/settings/channels/telegram': 'send-square',
  '/app/settings/channels/tiktok': 'music-note', '/app/settings/channels/tiktok-shop': 'shop', '/app/settings/team': 'users-group-two-rounded', '/app/settings/billing': 'card',
  '/app/settings/business/data': 'folder', '/app/settings/personal/account': 'user', '/app/settings/personal/notifications': 'bell',
  '/app/settings/billing#own-key': 'key', '/app/install': 'download-minimalistic', '/app/assistant/feedback': 'quote',
};
/** The books' reports, listed under Reports too: the same chart as under Books would read as a second copy. */
const iconOf = (area: AreaId, item: Item): Shape =>
  area === 'reports' && item.href === '/app/books/reports' ? 'notebook-minimalistic'
    // A "Settings" shortcut wears the rail's gear, whichever settings page it opens.
    : item.shortcut && item.href.startsWith('/app/settings/') && item.href !== '/app/settings/business/shopify' ? 'settings' : ITEM_ICON[item.href] ?? 'list';

/** A channel's item carries the channel's own logo (the owner, 2026-11-26); everything else its Solar icon. */
const ITEM_LOGO: Readonly<Record<string, BrandLogo>> = {
  '/app/settings/channels/whatsapp': 'whatsapp', '/app/settings/channels/meta': 'instagram',
  '/app/settings/channels/telegram': 'telegram', '/app/settings/channels/tiktok': 'tiktok', '/app/settings/channels/tiktok-shop': 'tiktok', '/app/products/whatsapp': 'whatsapp',
  '/app/settings/business/shopify': 'shopify',
};
const itemIcon = (area: AreaId, item: Item, key = ''): string => {
  const logo = ITEM_LOGO[item.href];
  if (item.href === '/app/settings/channels') return allChannelsSvg('sect-ic sect-logo', 20, key);
  return logo ? brandSvg('sect-ic sect-logo', logo, 20, key) : solarSvg('sect-ic', iconOf(area, item), 20);
};

/**
 * Jury fix IA-M7 — a count beside a sidebar item where work waits on its page: the Inbox's "Needs you" (the rail's own
 * count) and Books' overdue invoices, unmatched bank lines and receipts to check (`sideCounts`, read on Books' pages).
 * Nothing waiting draws nothing; the number is also in the link's name for a screen reader.
 */
/** Rule 203 — an item named by a brand alone (Shopify) reads the same in every language: set apart left to right, so
 * an Arabic page keeps its order around it. Any other label is the catalogue's words, as `wordsHtml` gives them. */
const labelHtml = (locale: Locale, key: MessageKey): string => {
  const words = t(locale, key);
  return locale !== 'en' && /^[A-Za-z][A-Za-z0-9 .&-]*$/.test(words) ? `<bdi dir="ltr">${esc(words)}</bdi>` : wordsHtml(locale, key);
};
const countOf = (item: Item): number => item.href === '/app/inbox?filter=pending' ? needsYouCount() ?? 0 : sideCounts()[item.href] ?? 0;
const link = (locale: Locale, area: AreaId, item: Item, here: Item | null): string => {
  const n = countOf(item);
  const badge = n > 0 ? `<span class="sect-count" aria-hidden="true">${esc(railFigure(locale, n))}</span>` : '';
  const aria = n > 0 ? ` aria-label="${esc(t(locale, item.label))}, ${esc(tn(locale, 'side.waiting', n))}"` : '';
  return `<a href="${esc(item.href)}"${item === here ? ' aria-current="page"' : ''}${aria}>${itemIcon(area, item)}<span>${labelHtml(locale, item.label)}</span>${badge}</a>`;
};

/**
 * The search at the top of the sidebar: customers, by name, e-mail or phone — the Inbox's own search. The text pass
 * (2026-11-26): it is drawn where a customer is what one looks for (Today's pages, the Inbox's tools). On Products,
 * Books, Reports, the assistant's pages and Settings it searched for something the page is not about, and the
 * Customers list has its own search on the page.
 */
const SEARCH_AREAS: ReadonlySet<AreaId> = new Set<AreaId>(['home', 'inbox']);
const search = (locale: Locale, area: AreaId): string => SEARCH_AREAS.has(area) && notAccountant()
  // Jury fix E14 (Q7): a search for a customer opens Customers, the list of people; the Inbox lists conversations.
  ? `<form class="sect-search" method="get" action="/app/customers" role="search">`
    + `<label>${solarSvg('sect-ic', 'magnifier', 20)}<span class="sr">${esc(t(locale, 'buyers.search.label'))}</span>`
    + `<input class="bare" type="search" name="q" placeholder="${esc(t(locale, 'buyers.search.placeholder'))}" /></label></form>`
  : '';

/** A compact table of contents, separate from the full list of destinations.
 * Reuse the same visibility filters for both so no restricted group can leak. */
const DIRECTORY_NAMES: Readonly<Record<string, readonly MessageKey[]>> = {
  plan: ['settingsArea.team', 'settingsArea.billing'],
  reach: ['side.channelsAll', 'side.apps'],
  you: ['settingsArea.account', 'alerts.title'],
  teach: ['assistantArea.knowledge', 'prices.d13.title'],
  try: ['sandbox.title'],
};

function directoryNames(g: Group): readonly MessageKey[] {
  const names = DIRECTORY_NAMES[g.id ?? '']?.filter(key => g.items.some(i => i.label === key));
  return names?.length ? names : [g.label ?? 'nav.settings'];
}

function directoryTitle(locale: Locale, g: Group): string {
  return directoryNames(g).map(key => labelHtml(locale, key)).join(' · ');
}

function directory(locale: Locale, brief: boolean): string {
  const icons: Record<string, Parameters<typeof solarSvg>[1]> = {
    business: 'shop', assistant: 'tuning-2', teach: 'notebook-minimalistic', try: 'chat-round-dots',
    reach: 'chat-round', plan: 'users-group-rounded', books: 'banknote', 'books-off': 'banknote',
    'books-accountant': 'file-text', you: 'user',
  };
  return visible('settings').map(g => {
    if (!g.id || !g.label) return '';
    const title = directoryTitle(locale, g);
    const names = directoryNames(g);
    const examples = brief ? '' : g.items.filter(i => !names.includes(i.label))
      .slice(0, 3).map(i => labelHtml(locale, i.label)).join(' · ');
    return `<a class="sa-jump" href="#${esc(g.id)}">${solarSvg('sect-ic', icons[g.id] ?? 'settings', 20)}`
      + `<span>${title}${!examples ? '' : `<small>${examples}</small>`}</span>${brief ? '' : GO}</a>`;
  }).join('');
}

function settingsFind(locale: Locale): string {
  return `<form class="sect-search sa-find" method="get" action="/app/settings" role="search"><label>${solarSvg('sect-ic','magnifier',20)}`
    + `<span class="sr">${esc(t(locale,'ss.label'))}</span><input class="bare" type="search" name="q" maxlength="80" dir="auto" enterkeyhint="search" placeholder="${esc(t(locale,'ss.label'))}" /></label></form>`;
}

export function settingsDirectory(locale: Locale): string {
  return `<aside class="sect sa-directory" aria-label="${esc(t(locale,'side.label'))}"><p class="sect-title">${wordsHtml(locale,'nav.settings')}</p>`
    + `${settingsFind(locale)}<nav aria-label="${esc(t(locale,'nav.settings'))}"><a class="sa-jump" aria-current="page" href="/app/settings">${solarSvg('sect-ic','widget-2',20)}${wordsHtml(locale,'analytics.section.summary')}</a>${directory(locale,true)}</nav></aside>`;
}

/** True when this page has a section sidebar to draw. */
export const hasSections = (area: AreaId, path: string): boolean =>
  !ownColumn(area, path) && !(area === 'settings' && base(path) === '/app/settings') && visible(area).length > 0;

/**
 * The section sidebar, desktop: the business's name, the area's name, then each group under its own small heading.
 * One "you are here" style, the rail's own.
 */
export function sectionSidebar(locale: Locale, area: AreaId, path: string): string {
  if (!hasSections(area, path)) return '';
  const here = currentItem(area, path);
  // Jury fix E1: every sidebar is headed by its area's name, once, at its top; a group with no name of its own (an
  // area's first, its overview) has no second heading under it.
  const groups = visible(area).map((g) =>
    `<div class="sect-group">${g.bare || !g.label ? '' : `<p class="sect-head">${wordsHtml(locale, g.label)}</p>`}${g.items.map((i) => link(locale, area, i, here)).join('')}</div>`).join('');
  return `<aside class="sect" aria-label="${esc(t(locale, 'side.label'))}"><p class="sect-title">${wordsHtml(locale, AREA_TITLE[area])}</p>${search(locale, area)}`
    + `<nav aria-label="${esc(t(locale, AREA_TITLE[area]))}">${groups}</nav>${area === 'settings' ? settingsFind(locale) + `<a class="sa-jump" href="/app/settings">${solarSvg('sect-ic','widget-2',20)}${wordsHtml(locale,'analytics.section.summary')}</a>` : ''}</aside>`;
}

/**
 * The same list on a phone, where there is no room for a second column: a chooser at the top of the page, named by
 * the page you are on. Where that name is the page's own title, the chooser IS the title (audit F04, kept).
 */
export function sectionChooser(locale: Locale, area: AreaId, path: string, bodyHtml: string): string {
  if (!hasSections(area, path)) return '';
  const here = currentItem(area, path);
  const name = t(locale, here?.label ?? AREA_TITLE[area]);
  const h1 = /<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(bodyHtml)?.[1]?.replace(/<[^>]+>/g, '').trim();
  // Jury fix F2 — one phone header: the chooser is the page's title wherever the h1 says the page's name or the area's
  // (Products' "Products" over "All products" was the same title drawn twice).
  const titled = h1 !== undefined && (h1 === esc(name) || h1 === esc(t(locale, AREA_TITLE[area]))) ? ' data-titled' : '';
  const groups = visible(area).map((g) =>
    `${g.label ? `<p class="sect-head">${wordsHtml(locale, g.label)}</p>` : ''}${g.items.map((i) => link(locale, area, i, here)).join('')}`).join('');
  // Jury fix F2 — on a phone the Settings chooser opens on the Settings search, as the menu page does (S2).
  const find = area === 'settings'
    ? `<form class="sect-search ac-find" method="get" action="/app/settings" role="search"><label>${solarSvg('sect-ic', 'magnifier', 20)}`
      + `<span class="sr">${esc(t(locale, 'ss.label'))}</span><input class="bare" type="search" name="q" maxlength="80" dir="auto" enterkeyhint="search" placeholder="${esc(t(locale, 'ss.label'))}" /></label></form>`
    : '';
  // Preview destinations from the very same role-filtered menu, only at the section entrance.
  const customerTools = area === 'customers' && base(path) === '/app/customers';
  const examples = customerTools ? ['customers.orders', 'customers.feedback', 'side.import']
    : area === 'products' && base(path) === '/app/products'
    ? ['waCatalog.title', 'shopifyOrders.nav', 'paymentLinks.title']
    : area === 'books' && base(path) === '/app/books'
      ? ['booksArea.getPaid', 'booksArea.spending', 'booksArea.bank'] : [];
  const sample = examples.length ? visible(area).flatMap(g => g.items)
    .filter(i => examples.includes(i.label)).map(i => labelHtml(locale, i.label)).join(' · ') : '';
  const browse = customerTools ? `<span class="shop-browse">${wordsHtml(locale, 'customerTasks.menu')}</span>`
    : area === 'books' || area === 'products'
    ? `<span class="shop-browse">${esc(t(locale, area === 'books' ? 'shop.bookMenu' : 'shop.productMenu'))}</span>` : '';
  const fromSetup = area === 'settings' && /<a [^>]*\bdata-setup-return[ >]/.test(bodyHtml);
  const back = fromSetup
    ? `<a class="sa-back" href="/app/assistant/go-live#step-profile">${BACK}${wordsHtml(locale,'launch.back')}</a>`
    : area === 'settings' ? `<a class="sa-back" href="/app/settings">${BACK}${wordsHtml(locale,'nav.settings')}</a>` : '';
  return `<nav class="area-nav" aria-label="${esc(t(locale, 'nav.sections'))}">${back}<details class="area-chooser"${titled}><summary><span class="ac-name"><span class="ac-area">${wordsHtml(locale, AREA_TITLE[area])}</span>${here ? `<span class="ac-page">${labelHtml(locale, here.label)}</span>` : ''}</span>${customerTools ? `<span class="customer-tools-link">${browse}${GO}</span>` : browse + GO}${sample ? `<small class="shop-sample">${sample}</small>` : ''}</summary><div>${find}${groups}</div></details></nav>`;
}

/** Is this address one of the area's own entries (so it needs no "‹ back" link: the sidebar is the way)? */
export const isSectionPage = (area: AreaId, path: string): boolean => {
  const item = currentItem(area, path);
  // Its own address only: a page an item merely owns (a sub-page, an older address) keeps the way back it is given.
  return item !== null && base(item.href) === base(settingsHref(path));
};

/** A row's state on the Settings menu (jury fixes, S1): the seller is needed, it is done, or it is switched off. */
export type SettingsMark = 'needs' | 'done' | 'off';
export type SettingsRowState = { readonly mark?: SettingsMark | undefined; readonly desc?: string | undefined };
const MARK_WORD: Readonly<Record<SettingsMark, MessageKey>> = { needs: 'panel.act.waiting', done: 'setup.state.done', off: 'settings.mark.off' };
const MARK_TONE: Readonly<Record<SettingsMark, string>> = { needs: ' warn', done: ' ok', off: '' };

/**
 * Rule 104 (the owner's condition 1) and the jury fixes (S1, 2026-12-01) — the Settings menu as a PAGE: the groups and
 * their pages, for this viewer, each a link with ONE line saying what it holds and a mark saying how it stands. It is
 * the full directory at every width. Unfinished items have a shortcut in their usual group as well as a task.
 */
export function settingsMenu(locale: Locale, states: Readonly<Record<string, SettingsRowState>> = {}): string {
  const groups = visible('settings');
  const pending = groups.flatMap(g => g.items.filter(i => states[i.href]?.mark === 'needs'));
  const row = (i: Item, inTasks: boolean): string => {
    const index = pending.indexOf(i);
    const shortcut = !inTasks && index >= 0;
    const target = 'sa-task-' + index;
    const href = shortcut ? '#' + target : i.href;
    const anchor = index < 0 ? '' : shortcut ? ' data-task' : ` id="${target}"`;
    const st = states[i.href] ?? {};
    const mark = st.mark ? `<span class="sr-value sa-mark${MARK_TONE[st.mark]}"><bdi>${esc(t(locale, MARK_WORD[st.mark]))}</bdi></span>` : '';
    return `<li><a href="${esc(href)}"${anchor}><span class="sa-menu-name">${itemIcon('settings', i, shortcut ? '-shortcut' : '-menu')}<span class="sa-menu-words"><span>${labelHtml(locale, i.label)}</span>`
      + `${st.desc ? `<span class="sa-menu-desc">${esc(st.desc)}</span>` : ''}</span></span><span class="sa-menu-end">${mark}${GO}</span></a></li>`;
  };
  const section = (id: string | undefined, headingHtml: string | null, items: readonly Item[]): string => items.length === 0 ? ''
    : `<section class="sa-menu"${id ? ` id="${esc(id)}"` : ''}>${headingHtml ? `<h2 class="sa-menu-h">${headingHtml}</h2>` : ''}`
      + `<ul class="sa-index-list">${items.map(i => row(i, id === 'needs-you')).join('')}</ul></section>`;
  const tasks = pending.length ? `<details class="sa-tasks" open><summary><span class="sa-total"><bdi>${esc(count(locale,pending.length))}</bdi></span>`
    + `<span>${wordsHtml(locale,'panel.act.waiting')}</span>${solarSvg('sa-down','alt-arrow-down',18)}</summary>`
    + section('needs-you', null, pending) + '</details>' : '';
  const links = `<nav class="sa-grid" aria-label="${esc(t(locale,'nav.sections'))}">${directory(locale,false)}</nav>`;
  return tasks + links + groups.map(g => section(g.id, g.bare ? null : directoryTitle(locale, g), g.items)).join('');
}

/** Jury fix S2 (2026-12-04): the Settings menu's rows this viewer sees, which is what Settings search may point into. */
export const settingsRowsShown = (): ReadonlySet<string> =>
  new Set(visible('settings').flatMap((g) => g.items.map((i) => i.href)));
