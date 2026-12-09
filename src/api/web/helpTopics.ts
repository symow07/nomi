import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { SetupStep } from '../../db/setup.js';

/**
 * Block 6.1 — WHICH GUIDES A PAGE SHOWS. The "?" on every owner page opens two or three short guides for that page
 * (helpPanel.ts); this file is the map, and the guides' own sources.
 *
 * A guide is written in English from the product as built (src/core/owner/i18n/help.ts). It names where it came
 * from: a docs/product/kb article it was rewritten from, or the page it describes. `KB_SOURCES` accounts for every docs/product/kb
 * article: the guides it became, or why it was left out. tests/parity/help-panel.test.ts holds both to the folder.
 */
export type GuideId =
  | 'setup' | 'profile' | 'channels' | 'whatsapp' | 'approve' | 'inbox' | 'products' | 'away' | 'alone' | 'name'
  | 'disclosure' | 'data' | 'practice' | 'knowledge' | 'customers' | 'calendar' | 'books' | 'team' | 'billing'
  | 'booksStart' | 'booksAccounts' | 'booksInvoices' | 'shopify';

export type Guide = {
  readonly id: GuideId;
  /** The page that does what the guide describes. */
  readonly door: string;
  /** The setup step whose recorded video shows it, where one exists (guide.ts, rule 81). */
  readonly video?: SetupStep;
  /** How many lines it has (`help.g.<id>.<n>`). */
  readonly lines: 2 | 3;
  /**
   * Where it came from: the docs/product/kb article it was rewritten from (a draft, owner review), or `page` — written from
   * the page it describes. Each was checked against the code and the positioning and says only what is built.
   */
  readonly source: string;
};

export const GUIDES: Readonly<Record<GuideId, Guide>> = {
  setup: { id: 'setup', door: '/app/assistant/go-live', lines: 3, source: 'docs/product/kb/01-first-ten-minutes.md' },
  profile: { id: 'profile', door: '/app/settings/business/profile', video: 'profile', lines: 3, source: 'page' },
  channels: { id: 'channels', door: '/app/settings/channels', video: 'channels', lines: 3, source: 'docs/product/kb/02-connect-whatsapp.md' },
  whatsapp: { id: 'whatsapp', door: '/app/settings/channels/whatsapp', lines: 3, source: 'docs/product/kb/02-connect-whatsapp.md' },
  approve: { id: 'approve', door: '/app/inbox', video: 'first_success', lines: 3, source: 'docs/product/kb/03-approve-edit-skip.md' },
  inbox: { id: 'inbox', door: '/app/inbox', lines: 3, source: 'page' },
  products: { id: 'products', door: '/app/products/add', video: 'products', lines: 3, source: 'docs/product/kb/04-catalog-import.md' },
  away: { id: 'away', door: '/app', lines: 3, source: 'docs/product/kb/05-night-shift.md' },
  alone: { id: 'alone', door: '/app/assistant/permissions', lines: 3, source: 'docs/product/kb/06-promotion-revoke.md' },
  name: { id: 'name', door: '/app/assistant/name', video: 'name', lines: 2, source: 'page' },
  disclosure: { id: 'disclosure', door: '/app/assistant/name', lines: 3, source: 'docs/product/kb/10-buyer-privacy.md' },
  data: { id: 'data', door: '/app/settings/business/data', lines: 3, source: 'docs/product/kb/09-data-export.md' },
  practice: { id: 'practice', door: '/app/assistant/practice', video: 'first_success', lines: 3, source: 'docs/product/kb/01-first-ten-minutes.md' },
  knowledge: { id: 'knowledge', door: '/app/assistant/knowledge', lines: 3, source: 'page' },
  customers: { id: 'customers', door: '/app/customers', lines: 2, source: 'page' },
  calendar: { id: 'calendar', door: '/app/calendar', lines: 2, source: 'page' },
  books: { id: 'books', door: '/app/books', lines: 2, source: 'page' },
  team: { id: 'team', door: '/app/settings/team', lines: 2, source: 'page' },
  billing: { id: 'billing', door: '/app/settings/billing', lines: 2, source: 'page' },
  // Jury fix (S4): the help panel on the Shopify page is about Shopify.
  shopify: { id: 'shopify', door: '/app/settings/business/shopify', lines: 2, source: 'page' },
  // The settings overhaul (rule 104): the long form of what three books pages now say in one line each, word for word
  // as those pages said it, in every language it was written in (settingsBooks.ts).
  booksStart: { id: 'booksStart', door: '/app/settings/books/starting-balances', lines: 3, source: 'page' },
  booksAccounts: { id: 'booksAccounts', door: '/app/settings/books/accounts', lines: 2, source: 'page' },
  booksInvoices: { id: 'booksInvoices', door: '/app/settings/books/invoices-out', lines: 3, source: 'page' },
};

export const guideTitle = (id: GuideId): MessageKey => `help.g.${id}.title` as MessageKey;
export const guideDoor = (id: GuideId): MessageKey => `help.g.${id}.door` as MessageKey;
export const guideLines = (id: GuideId): MessageKey[] =>
  Array.from({ length: GUIDES[id].lines }, (_, i) => `help.g.${id}.${i + 1}` as MessageKey);

/** Every docs/product/kb article: the guides it became, or why it was left out (listed for the owner). */
export const KB_SOURCES: Readonly<Record<string, readonly GuideId[] | { readonly dropped: string }>> = {
  '01-first-ten-minutes.md': ['setup', 'practice'],
  '02-connect-whatsapp.md': ['channels', 'whatsapp'],
  '03-approve-edit-skip.md': ['approve'],
  '04-catalog-import.md': ['products'],
  '05-night-shift.md': ['away'],
  '06-promotion-revoke.md': ['alone'],
  '07-mistakes-repair.md': { dropped: 'describes a repair flow (auto-replies stopped, a correction draft, a training record) that is not built' },
  '08-pricing-billing.md': { dropped: 'about Nomi\'s own prices, which are not published; the Billing guide is written from the page instead' },
  '09-data-export.md': ['data'],
  '10-buyer-privacy.md': ['disclosure'],
};

/**
 * The page → guides map: the longest matching prefix wins; `/app` matches only itself. Two or three each, the
 * page's own first.
 */
const BY_PREFIX: readonly (readonly [string, readonly GuideId[]])[] = [
  ['/app', ['setup', 'approve', 'away']],
  ['/app/inbox', ['approve', 'inbox', 'disclosure']],
  ['/app/conversations', ['approve', 'inbox', 'disclosure']],
  ['/app/customers', ['customers', 'approve', 'data']],
  ['/app/orders', ['customers', 'away']],
  ['/app/products', ['products', 'knowledge']],
  ['/app/business/prices', ['products', 'alone']],
  ['/app/assistant', ['knowledge', 'practice', 'alone']],
  ['/app/assistant/practice', ['practice', 'approve', 'alone']],
  ['/app/assistant/knowledge', ['knowledge', 'practice']],
  ['/app/advisor', ['setup', 'knowledge']],
  ['/app/knowledge', ['knowledge', 'practice']],
  ['/app/sandbox', ['practice', 'approve']],
  ['/app/calendar', ['calendar', 'away']],
  ['/app/results', ['away', 'alone']],
  ['/app/analytics', ['away', 'alone']],
  ['/app/assistant/go-live', ['setup', 'channels', 'practice']],
  ['/app/guide', ['setup', 'channels', 'practice']],
  ['/app/onboarding', ['setup', 'channels', 'practice']],
  ['/app/ready', ['setup', 'practice', 'alone']],
  ['/app/help', ['setup', 'channels']],
  ['/app/books', ['books', 'data']],
  ['/app/settings', ['profile', 'channels', 'alone']],
  ['/app/settings/business', ['profile', 'products', 'data']],
  ['/app/settings/business/data', ['data', 'customers']],
  ['/app/settings/business/shopify', ['shopify', 'customers']],
  ['/app/settings/data', ['data', 'customers']],
  ['/app/settings/channels', ['channels', 'whatsapp']],
  ['/app/settings/channels/whatsapp', ['whatsapp', 'channels']],
  ['/app/channels', ['channels', 'whatsapp']],
  ['/app/connect', ['channels', 'whatsapp']],
  ['/app/assistant/permissions', ['alone', 'name', 'disclosure']],
  ['/app/assistant/name', ['name', 'disclosure']],
  ['/app/settings/team', ['team', 'approve']],
  ['/app/settings/people', ['team', 'approve']],
  ['/app/settings/billing', ['billing', 'data']],
  ['/app/settings/books', ['books', 'data']],
  ['/app/settings/books/starting-balances', ['booksStart', 'books']],
  ['/app/settings/books/accounts', ['booksAccounts', 'books']],
  ['/app/settings/books/invoices-out', ['booksInvoices', 'books']],
  ['/app/settings/personal', ['team', 'data']],
];

/** The guides for a page, by its path (a query or fragment is ignored). Never empty. */
export function helpFor(path: string): readonly GuideId[] {
  const url = ((path.split(/[?#]/)[0] ?? path).replace(/\/+$/, '')) || '/app';
  let best: readonly [string, readonly GuideId[]] = BY_PREFIX[0]!;
  for (const entry of BY_PREFIX) {
    const [prefix] = entry;
    const hit = prefix === '/app' ? url === '/app' : url === prefix || url.startsWith(`${prefix}/`);
    if (hit && prefix.length > best[0].length) best = entry;
  }
  return best[1];
}

/**
 * The settings overhaul (rule 104) — WHAT A SETTINGS PAGE SAID AT LENGTH. A settings page keeps one line beside each
 * control; an explanation longer than that stands here, in the page's own help, first, in the words the page had (the
 * catalogue's own keys, so in every language they were written in). Nothing in a note is a safety line: those stay on
 * the page (tests/parity/settings-safety-lines.test.ts).
 */
export type PageNote = { readonly title: MessageKey; readonly lines: readonly MessageKey[] };
export const PAGE_NOTES: Readonly<Record<string, readonly PageNote[]>> = {
  // Reply permissions: the page "How sending without you works", whole.
  '/app/assistant/permissions': [
    { title: 'her.alone.title', lines: ['autonomy.intro', 'autonomy.needsName', 'autonomy.disclosure'] },
  ],
};
/** The notes of a page, by its path (a query or fragment is ignored); none for most pages. */
export const notesFor = (path: string): readonly PageNote[] =>
  PAGE_NOTES[((path.split(/[?#]/)[0] ?? path).replace(/\/+$/, '')) || '/app'] ?? [];

/**
 * Jury fix E6, part 2 (2026-12-08) — ONE SHORT ARTICLE PER PAGE (DESIGN-39: the "?" explained other pages). The
 * panel opens with the article written for the page it came from (`pageHelp.<id>.1`, `.2`; src/core/owner/i18n/
 * pageHelp.ts), before the guides. The first pattern that matches the page's path wins; a page with none shows its
 * guides only — never another page's article.
 */
export type PageArticle = { readonly id: string; readonly lines: 1 | 2 };
const A = (id: string, lines: 1 | 2 = 2): PageArticle => ({ id, lines });
export const PAGE_ARTICLES: readonly (readonly [RegExp, PageArticle])[] = [
  [/^\/app$/, A('today')],
  [/^\/app\/(inbox|conversations)$/, A('inbox')],
  [/^\/app\/inbox\/replies(\/[^/]+)?$/, A('replies')],
  [/^\/app\/(inbox|conversations)\/[^/]+(\/copilot)?$/, A('conversation')],
  [/^\/app\/channels\/instagram\/comments$/, A('igComments', 1)],
  [/^\/app\/customers$/, A('customers')],
  [/^\/app\/customers\/orders$/, A('orders')],
  [/^\/app\/customers\/outreach(\/.*)?$/, A('followUps')],
  [/^\/app\/customers\/feedback$/, A('feedback', 1)],
  [/^\/app\/customers\/(?!(add|fields|labels|same-person|samples|import|export\.csv)$)[^/]+(\/details)?$/, A('customer')],
  [/^\/app\/products$/, A('products')],
  [/^\/app\/products\/add$/, A('productAdd')],
  [/^\/app\/products\/whatsapp$/, A('waCatalog')],
  [/^\/app\/calendar$/, A('calendar')],
  [/^\/app\/results$/, A('results')],
  [/^\/app\/assistant$/, A('assistant')],
  [/^\/app\/assistant\/knowledge$/, A('knowledge')],
  [/^\/app\/assistant\/practice$/, A('practice')],
  [/^\/app\/assistant\/go-live$/, A('goLive')],
  [/^\/app\/books$/, A('books')],
  [/^\/app\/books\/invoices$/, A('invoices')],
  [/^\/app\/books\/spending$/, A('spending')],
  [/^\/app\/books\/bank$/, A('bank')],
  [/^\/app\/books\/reports$/, A('booksReports', 1)],
  [/^\/app\/books\/year-end$/, A('yearEnd', 1)],
  [/^\/app\/books\/orders$/, A('booksOrders')],
  [/^\/app\/search$/, A('search')],
  [/^\/app\/alerts$/, A('alerts')],
];
/** The article written for a page, by its path (a query or fragment is ignored), or null. */
export function articleFor(path: string): PageArticle | null {
  const url = ((path.split(/[?#]/)[0] ?? path).replace(/\/+$/, '')) || '/app';
  return PAGE_ARTICLES.find(([re]) => re.test(url))?.[1] ?? null;
}
export const articleLines = (a: PageArticle): MessageKey[] =>
  Array.from({ length: a.lines }, (_, i) => `pageHelp.${a.id}.${i + 1}` as MessageKey);

/**
 * Jury fix E6 — THE BOOKS GUIDES SAY THE WORKSPACE'S OWN RULES. Two guides were written for Morocco (CNC Avis n° 24,
 * the CGNC chart) and were shown to every country. Outside Morocco these lines give way to their neutral form
 * (`<key>any`, or `titleAny`); in Morocco, and only there, the Moroccan text stands.
 */
const MOROCCAN_ONLY: Readonly<Partial<Record<string, MessageKey>>> = {
  'help.g.booksStart.title': 'help.g.booksStart.titleAny' as MessageKey,
  'help.g.booksStart.2': 'help.g.booksStart.2any' as MessageKey,
  'help.g.booksAccounts.1': 'help.g.booksAccounts.1any' as MessageKey,
  'help.g.booksAccounts.2': 'help.g.booksAccounts.2any' as MessageKey,
};
/** A guide line as this workspace reads it: the neutral form outside Morocco (`country`: the workspace's ISO code). */
export const forCountry = (key: MessageKey, country: string | null): MessageKey =>
  country === 'MA' ? key : (MOROCCAN_ONLY[key] ?? key);

/** The longest page address the help panel takes. */
export const FROM_MAX = 200;

/**
 * The page a help request came from, or null. Only a same-origin owner path: it starts with `/app`, is made of
 * plain path characters (no scheme, no `//`, no backslash, no percent-encoding, no dot segment), and is at most
 * `FROM_MAX` long. A query or fragment is dropped. Anything else gives the general guides, and is never used as a
 * link or a redirect.
 */
export function pageFrom(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > FROM_MAX) return null;
  const path = raw.split(/[?#]/)[0] ?? '';
  if (!/^\/app(?:\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9]+)?)*\/?$/.test(path)) return null;
  return path.replace(/\/+$/, '') || '/app';
}
