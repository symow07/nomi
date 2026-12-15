/**
 * Rule 189 (the owner, 2026-12-15) — COPILOT KNOWS THE PAGE IT IS OPENED FROM. "I am in Products and I ask how many
 * products there are: it answers directly, because it already knows the page. I ask which page I am on: it knows."
 *
 * The page is the address Copilot was opened over (`pageFrom`, a same-origin /app path, never a link or a redirect).
 * This module only names it: which page, and, on a page about ONE record (a conversation, a customer, a product, an
 * order), that record's id. Pure: no database. The record's name is read in src/advisor/reads.ts (`hereFocus`), and
 * the page's own facts by the P1 read (`pageNow`), both read-only, like every advisor fact.
 *
 * What the model is told of the page is `HERE_FOR_MODEL`: its kind, in English, and never an id, a name or a figure.
 */

export type HereKind =
  | 'today' | 'inbox' | 'replies' | 'conversation' | 'customers' | 'customer' | 'orders' | 'order' | 'followUps'
  | 'feedback' | 'samples' | 'products' | 'product' | 'calendar' | 'results' | 'alerts' | 'search' | 'help' | 'copilot'
  | 'knowledge' | 'practice' | 'assistant' | 'books' | 'invoices' | 'invoice' | 'spending' | 'bank' | 'booksReports'
  | 'booksOther' | 'settings' | 'team' | 'setup';

/** The page Copilot was opened over; `id`: the one record it is about, or null. */
export type Here = { readonly kind: HereKind; readonly id: string | null };

const UUID = '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}';

/** The first pattern that matches the path wins; a captured group is the record's id. */
const PAGES: readonly (readonly [RegExp, HereKind])[] = [
  [/^\/app$/, 'today'],
  [/^\/app\/(?:inbox|conversations)$/, 'inbox'],
  [/^\/app\/(?:inbox\/)?replies(?:\/[^/]+)?$/, 'replies'],
  [new RegExp(`^/app/(?:inbox|conversations|live/conversation)/(${UUID})(?:/.*)?$`), 'conversation'],
  [/^\/app\/(?:inbox|conversations)(?:\/.*)?$/, 'inbox'],
  [/^\/app\/customers\/orders$/, 'orders'],
  [/^\/app\/books\/orders$/, 'orders'],
  [new RegExp(`^/app/orders/(${UUID})(?:/.*)?$`), 'order'],
  [/^\/app\/customers\/outreach(?:\/.*)?$/, 'followUps'],
  [/^\/app\/sequences\/[^/]+$/, 'followUps'],
  [/^\/app\/customers\/feedback$/, 'feedback'],
  [/^\/app\/customers\/samples$/, 'samples'],
  [new RegExp(`^/app/(?:customers|faces)/(${UUID})(?:/.*)?$`), 'customer'],
  [/^\/app\/customers(?:\/.*)?$/, 'customers'],
  [new RegExp(`^/app/products/(${UUID})(?:/.*)?$`), 'product'],
  [/^\/app\/products(?:\/.*)?$/, 'products'],
  [/^\/app\/calendar$/, 'calendar'],
  [/^\/app\/(?:results|analytics)(?:\/.*)?$/, 'results'],
  [/^\/app\/alerts$/, 'alerts'],
  [/^\/app\/search$/, 'search'],
  [/^\/app\/help(?:\/.*)?$/, 'help'],
  [/^\/app\/(?:assistant\/ask|advisor)(?:\/.*)?$/, 'copilot'],
  [/^\/app\/(?:assistant\/)?knowledge(?:\/.*)?$/, 'knowledge'],
  [/^\/app\/(?:assistant\/practice|sandbox)(?:\/.*)?$/, 'practice'],
  [/^\/app\/(?:assistant|employee|business)(?:\/.*)?$/, 'assistant'],
  [/^\/app\/books$/, 'books'],
  [new RegExp(`^/app/books/invoices/(${UUID})(?:/.*)?$`), 'invoice'],
  [/^\/app\/books\/invoices(?:\/.*)?$/, 'invoices'],
  [/^\/app\/books\/spending(?:\/.*)?$/, 'spending'],
  [/^\/app\/books\/bank(?:\/.*)?$/, 'bank'],
  [/^\/app\/books\/reports(?:\/.*)?$/, 'booksReports'],
  [/^\/app\/books(?:\/.*)?$/, 'booksOther'],
  [/^\/app\/(?:settings|channels)(?:\/.*)?$/, 'settings'],
  [/^\/app\/team(?:\/.*)?$/, 'team'],
  [/^\/app\/(?:get-started|onboarding|ready|guide)(?:\/.*)?$/, 'setup'],
];

/** The page a path is, or null (not an owner page this list knows). Expects `pageFrom`'s output; a query is ignored. */
export function hereOf(path: string | null): Here | null {
  if (!path) return null;
  const url = ((path.split(/[?#]/)[0] ?? path).replace(/\/+$/, '')) || '/app';
  for (const [re, kind] of PAGES) {
    const m = re.exec(url);
    if (m) return { kind, id: m[1] ? m[1].toLowerCase() : null };
  }
  return null;
}

/** What the model is told: the kind of page, in English. Never an id, a name or a figure. */
export const HERE_FOR_MODEL: Readonly<Record<HereKind, string>> = {
  today: 'Today, the home page: what needs the owner now and the day ahead',
  inbox: 'the Inbox: the list of conversations with customers',
  replies: 'the replies drafted by the assistant that wait for the owner\'s review',
  conversation: 'one conversation with one customer (that customer is "this customer")',
  customers: 'Customers: the list of the business\'s customers',
  customer: 'one customer\'s record (that customer is "this customer")',
  orders: 'Orders: the list of orders',
  order: 'one order\'s page (that order is "this order")',
  followUps: 'Follow-ups to customers',
  feedback: 'customers\' feedback',
  samples: 'samples sent to customers',
  products: 'Products: the list of the business\'s products',
  product: 'one product\'s page (that product is "this product")',
  calendar: 'the Calendar',
  results: 'Reports: how the business is doing',
  alerts: 'Alerts',
  search: 'Search',
  help: 'Help',
  copilot: 'Copilot\'s own page',
  knowledge: 'what the assistant knows: the business\'s taught answers',
  practice: 'Practice: trying the assistant as a customer',
  assistant: 'the assistant\'s setup',
  books: 'Books, the accounting overview',
  invoices: 'Books: invoices',
  invoice: 'Books: one invoice',
  spending: 'Books: spending',
  bank: 'Books: the bank',
  booksReports: 'Books: reports',
  booksOther: 'Books',
  settings: 'Settings',
  team: 'the team',
  setup: 'getting started',
};

/**
 * The catalogue entry whose read gives a page's own facts, with the period it is read for; absent: the page's name
 * alone (the advisor reads nothing of Books, Settings or Help). A page about one record names its record by its id.
 */
export const HERE_FACTS: Readonly<Partial<Record<HereKind, { readonly entry: string; readonly period?: 'today' | 'week' | 'month' }>>> = {
  today: { entry: 'B10', period: 'today' },
  inbox: { entry: 'B1' },
  alerts: { entry: 'B1' },
  replies: { entry: 'B2' },
  conversation: { entry: 'A3' },
  customers: { entry: 'A1' },
  customer: { entry: 'A3' },
  orders: { entry: 'D2', period: 'month' },
  order: { entry: 'D11' },
  followUps: { entry: 'C4' },
  samples: { entry: 'E3' },
  products: { entry: 'F1' },
  product: { entry: 'F1' },
  calendar: { entry: 'E1', period: 'week' },
  results: { entry: 'B10', period: 'month' },
};

/** The catalogue entries about ONE customer, ONE product or ONE order: with none named, they are about the one on screen. */
export const ABOUT_CUSTOMER: ReadonlySet<string> = new Set(['A3', 'A4', 'E6']);
export const ABOUT_PRODUCT: ReadonlySet<string> = new Set(['F1', 'H3']);
export const ABOUT_ORDER: ReadonlySet<string> = new Set(['D11']);
