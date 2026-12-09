import { describe, it, expect } from 'vitest';
import { sectionSidebar } from '../../src/api/web/sections.js';
import { shell, NAV, CONTEXTUAL_ROUTES_BY_HUB, CONTEXTUAL_ROUTES, hubFor, isOutreachRoute, OUTREACH_PREFIXES } from '../../src/api/web/layout.js';
import { withWorkspace, withAssistantName, outreachShown, setupState, type RequestScope } from '../../src/api/web/say.js';
import { renderSetup, renderSettingsHome } from '../../src/api/web/settings.js';
import { renderOperationsHome } from '../../src/api/web/operations.js';
import { NOTHING_TODAY } from '../../src/api/web/today.js';
import { renderSplitInbox as renderInboxList } from '../../src/api/web/splitInbox.js';
import { renderAccounts } from '../../src/api/web/connect.js';
import { renderReach } from '../../src/api/web/channels.js';
import { STEP_LINK } from '../../src/api/web/onboarding.js';
import { setupFrom, SETUP_STEPS, NOTHING_DONE } from '../../src/db/setup.js';
import { t, messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * D — the drawer split (docs/architecture/IA-PROPOSAL.md §D, decided 2026-09-21).
 *
 * Five entries. What you SELL under My business, how the assistant BEHAVES
 * under its own entry, how the installation is WIRED under Setup. While setup
 * is unfinished, Setup carries a count and Today carries a card. The outreach
 * area exists only where it is switched on — no route, no link, no switch.
 * URLs did not move.
 */

const facts = (over: Partial<RequestScope> = {}): RequestScope => ({
  name: null, several: false, outreach: false,
  setup: setupFrom({ profile: true, products: true, name: false, channels: true, first_success: false }),
  ...over,
});
const COMPLETE = setupFrom({ profile: true, products: true, name: true, channels: true, first_success: true });

const page = (path: string, scope: RequestScope | null = null) => {
  const draw = () => shell({ title: 'T', active: 'home', locale: 'en', path, avatar: '·', bodyHtml: '' });
  return scope ? withWorkspace(scope, draw) : draw();
};
const navOf = (html: string) => html.split('<nav class="side"')[1]?.split('</nav>')[0] ?? '';

describe('D · five entries', () => {
  // THE WARMTH RUN (2026-10-03), phase 1 — the owner's rail is exactly Today;
  // Customers (Inbox, Calendar); the assistant; Settings. My business and
  // Setup are Settings' two rows (its screen, `renderSettingsHome`).
  // THE ADVISOR RUN (2026-10-06) — the assistant's slot is the advisor's; the assistant is Settings' first row.
  it('Home, Inbox, Calendar, the advisor, Settings — in that order, and no conditional sixth', () => {
    // The navigation block (2026-11-25, the owner's decision): Reports is its own area and Ask Nomi has its own slot.
    expect(NAV.map((n) => n.href)).toEqual(['/app', '/app/inbox', '/app/customers', '/app/assistant', '/app/products', '/app/books', '/app/results', '/app/search', '/app/alerts', '/app/help', '/app/assistant/ask', '/app/settings']);
    expect(NAV.map((n) => n.id)).toEqual(['home', 'inbox', 'customers', 'assistant', 'products', 'books', 'reports', 'search', 'alerts', 'help', 'ask', 'settings']);
  });

  it('Settings and Setup are named in every language, in owner words', () => {
    expect(t('en', 'nav.settings')).toBe('Settings');
    expect(t('en', 'nav.setup')).toBe('Setup');
    for (const l of LOCALES) {
      expect(messages[l]['nav.settings'].length).toBeGreaterThan(0);
      expect(messages[l]['nav.setup'].length).toBeGreaterThan(0);
      expect(messages[l]['nav.setup'], l).not.toBe(messages[l]['nav.settings']);
    }
  });

  it('the map gives Products its own area and keeps business, assistant and setup contexts', () => {
    const under = (hub: string) => CONTEXTUAL_ROUTES_BY_HUB.find((g) => g.hub === hub)?.routes ?? [];
    // The settings overhaul (2026-11-27, rule 104): ONE Settings area. Its menu page is the hub of every settings page:
    // the workspace's, the connections (Shopify among them), the assistant's, the books' and your own. Payment links
    // stay under Products; Going live stays under Assistant. Web chat, Telegram and TikTok are listed only where they
    // can be connected, so the map does not name them.
    // The jury fixes (S1, Q8): the channel pages are sub-pages of Channels; the assistant's own settings are its area's.
    expect(under('/app/settings')).toEqual([
      ...['profile','hours','currency','data'].map(s=>'/app/settings/business/'+s), '/app/settings/team', '/app/settings/billing',
      '/app/settings/channels', '/app/settings/apps',
      ...['country','starting-balances','accounts','invoices-out','connections','fields'].map(s=>'/app/settings/books/'+s),
      '/app/settings/personal/account', '/app/settings/personal/notifications',
    ]);
    expect(under('/app/settings/channels')).toEqual([...['whatsapp','meta','email'].map(s=>'/app/settings/channels/'+s), '/app/settings/business/shopify']);
    for (const gone of ['/app/settings/business', '/app/settings/personal', '/app/assistant/permissions', '/app/books']) expect(under(gone), gone).toEqual([]);
    expect(under('/app/products')).toContain('/app/payments/stripe');
    expect(under('/app/products')).not.toContain('/app/settings/business/shopify');
    expect(under('/app/assistant')).toContain('/app/assistant/go-live');
    expect(under('/app/assistant')).toContain('/app/assistant/permissions');
    expect(under('/app/assistant')).toContain('/app/assistant/knowledge');
    expect(under('/app/products')).toContain('/app/products/add');
    // and Settings itself is a nav entry now, not somebody's contextual route
    expect(CONTEXTUAL_ROUTES).not.toContain('/app/settings');
  });

  it('every page lights the entry it now sits under — URLs did not move, doors did', () => {
    // The warmth run: what you sell sits under My business, which sits under Settings.
    expect(hubFor('/app/settings/business', 'x')).toBe('settings');
    expect(hubFor('/app/settings/business/terms', 'x')).toBe('assistant');
    expect(hubFor('/app/settings/business/currency', 'x')).toBe('settings');
    expect(hubFor('/app/products/abc', 'x')).toBe('products');
    expect(hubFor('/app/settings', 'x')).toBe('settings');
    expect(hubFor('/app/calendar', 'x')).toBe('home');
    // The settings overhaul (2026-11-27, rule 104) — every setting lights Settings, the assistant's and the books' too
    // (the navigation block had put them under Assistant and Books). What is not a setting stays where it was: Going
    // live under Assistant, the monthly report under Reports.
    // The jury fixes (Q8, 2026-12-01) reverse it for the assistant's own settings: they live in its area again.
    expect(hubFor('/app/assistant/permissions', 'x')).toBe('assistant');
    expect(hubFor('/app/assistant/permissions#reply-types', 'x')).toBe('assistant');
    expect(hubFor('/app/assistant/knowledge', 'x')).toBe('assistant');
    expect(hubFor('/app/assistant/words', 'x')).toBe('assistant');
    expect(hubFor('/app/assistant/go-live', 'x')).toBe('assistant');
    expect(hubFor('/app/assistant/permissions/month', 'x')).toBe('reports');
    expect(hubFor('/app/settings/books/tax', 'x')).toBe('settings');
    expect(hubFor('/app/settings/books', 'x')).toBe('settings');
    expect(hubFor('/app/books/advanced/entries', 'x')).toBe('books');
    expect(hubFor('/app/settings/business/shopify', 'x')).toBe('settings');
    expect(hubFor('/app/payments/stripe', 'x')).toBe('books'); // jury fix E8: Books › Get paid
    expect(hubFor('/app/assistant/practice', 'x')).toBe('assistant');
    expect(hubFor('/app/advisor', 'x')).toBe('ask'); // the navigation block: Ask Nomi has its own slot
    expect(hubFor('/app/settings', 'x')).toBe('settings');
    expect(hubFor('/app/settings/team', 'x')).toBe('settings');
    expect(hubFor('/app/settings/business/data', 'x')).toBe('settings');
    expect(hubFor('/app/settings/channels/whatsapp', 'x')).toBe('settings');
    expect(hubFor('/app/settings/channels/whatsapp/connect', 'x')).toBe('settings');
    // Jury fix D3 — Getting started is Go live now, in the assistant's area; its old addresses light it there.
    expect(hubFor('/app/onboarding', 'x')).toBe('assistant');
    // the outreach chain still resolves, for a workspace that has it — under
    // Buyers since A (contacts hung off Customers, which merged into Buyers)
    expect(hubFor('/app/sequences/abc', 'x')).toBe('customers');
  });
});

// THE WARMTH RUN (2026-10-03) — the rail counts nothing but customers waiting:
// "No badges … that do not correspond to a customer genuinely waiting." Where
// setting up stands is said on Settings' Setup row and on Today's card.
describe('D · the Setup count left the rail', () => {
  it('no count on Settings while setup is unfinished; Settings\' Setup row says where it stands', () => {
    const nav = navOf(page('/app', facts()));
    expect(nav).not.toContain('3/5');
    expect(nav).not.toContain(t('en', 'nav.setup.progress', { done: 3, total: 5 }));
    const home = withWorkspace(facts(), () => renderSettingsHome('en', null));
    expect(home).toContain(t('en', 'nav.setup.progress', { done: 3, total: 5 }));
    expect(withWorkspace(facts({ setup: COMPLETE }), () => renderSettingsHome('en', null))).toContain(t('en', 'setup.state.done'));
  });

  it('is absent outside a workspace — a public page, a bare render', () => {
    expect(navOf(page('/app'))).not.toContain('navcount');
    expect(setupState()).toBeNull();
  });
});

describe('D · the Today card', () => {
  const snapshot: Parameters<typeof renderOperationsHome>[0] = {
    range: 'today',
    attention: { pendingApprovals: 0, handoffs: 0, ownerHandling: 0, blockedMessages: 0 },
    activity: { handled: 0, draftsCreated: 0, corrections: 0 },
    knowledge: { openGaps: 0, recentCorrections: 0, recentlyTaught: 0 },
    channel: { status: 'connected', provider: 'active', live: true }, budget: null,
    hasAttention: false,
  };

  const QUIET = NOTHING_TODAY(new Date('2026-09-29T08:00:00Z'));

  it('names the next step and opens its door while setup is unfinished', () => {
    const html = withWorkspace(facts(), () => renderOperationsHome(snapshot, 'en', QUIET));
    // CHANGED at the Phase 3 stop-gate (the owner, 2026-10-13): on a quiet day a workspace still setting up is led by
    // the next step itself — where setup stands, its name, and "Do it now" as the page's one filled button — in place of
    // the line at the foot. The line stays for a day with someone waiting (w5-today-setup).
    expect(html).not.toContain(t('en', 'nav.setup.progress', { done: 3, total: 5 }));   // D1: the count is Getting started's
    expect(html).toContain(`href="/app/assistant/go-live">${t('en', 'goLive.seeList')}`);
    expect(html).not.toContain('today-foot setup');
    // the next step here is the name — confirmed on Getting ready
    expect(html).toContain(`<a class="btn send" data-first-step href="${STEP_LINK.name}">${t('en', 'guide.do')}</a>`);
    expect(html).toContain(t('en', 'factory.next.name'));
  });

  it('is gone when setup is complete, and absent outside a workspace', () => {
    expect(withWorkspace(facts({ setup: COMPLETE }), () => renderOperationsHome(snapshot, 'en', QUIET))).not.toContain('today-foot setup');
    expect(renderOperationsHome(snapshot, 'en', QUIET)).not.toContain('today-foot setup');
  });

  it('the five steps are the ones the badge counts, the name among them, and each has a door', () => {
    expect(SETUP_STEPS).toEqual(['profile', 'products', 'name', 'channels', 'first_success']);
    for (const s of SETUP_STEPS) {
      expect(STEP_LINK[s]).toMatch(/^\/app/);
      for (const l of LOCALES) expect(messages[l][`factory.next.${s}` as MessageKey], `${l} ${s}`).toBeTruthy();
    }
    expect(NOTHING_DONE.next).toBe('profile');
    expect(setupFrom({ profile: true, products: true, name: false, channels: true, first_success: true }).next).toBe('name');
  });
});

describe('D · the doors moved, the pages did not', () => {
  it('phase 7 · Setup holds getting started, going live, alerts, the language, people, sign-in, billing, data — and none of the business', () => {
    const html = withWorkspace(facts(), () => renderSetup({ people: 3 }, 'en', null));
    for (const href of ['/app/get-started', '/app/assistant/name', '/app/settings/personal/notifications', '/app/settings/personal/account#language',
      '/app/settings/team', '/app/settings/personal/account', '/app/settings/billing', '/app/settings/business/data'])
      expect(html).toContain(`href="${href}"`);
    // the business has ONE home, My business — channels included
    for (const href of ['/app/channels', '/app/settings/channels', '/app/settings/business/profile', '/app/settings/business', '/app/assistant/selling',
      '/app/settings/business/terms', '/app/settings/business/samples', '/app/settings/business/hours', '/app/settings/business/currency', '/app/assistant/words'])
      expect(html).not.toContain(`href="${href}"`);
    expect(html).toContain(`<h1 class="page">${t('en', 'nav.setup')}</h1>`);
  });

  it('phase 3 · each row says what the setting is, what it is set to now, and opens it; the profile\'s form is not on Setup', () => {
    const html = withWorkspace(facts(), () => renderSetup({ people: 1 }, 'en', null));
    const rows = Object.fromEntries([...html.matchAll(/<a class="srow sr-menu[^"]*" href="([^"]+)">[\s\S]*?<\/a>/g)].map((m) => [m[1], m[0]]));
    // The guided path (/app/guide) is Setup's first row, and carries where setup stands.
    expect(Object.keys(rows)[0]).toBe('/app/get-started');
    expect(rows['/app/get-started']).toContain(t('en', 'nav.setup.progress', { done: 3, total: 5 }));
    // phase 7 — a menu: no line under a row that its value already says
    expect(html).not.toContain('class="sr-desc"');
    expect(rows['/app/assistant/name']).toBeDefined();
    expect(rows['/app/settings/personal/account#language']).toContain('<bdi>English</bdi>');
    expect(rows['/app/settings/team']).toContain('1 person');
    expect(html).not.toContain('method="post" action="/app/settings"');   // the form lives on its own page
    expect(withWorkspace(facts({ setup: COMPLETE }), () => renderSetup({ people: 4 }, 'en', null)))
      .toContain(`<span class="sr-value ok"><bdi>${t('en', 'setup.state.done')}</bdi></span>`);
  });

  it('phase 7 · two groups, one card of rows each; the switch a tap down; the owner\'s pages only the owner\'s', () => {
    const v = { people: 2, alerts: { available: true, phones: 0 }, signIn: { email: 'owner@example.test' },
      billing: { configured: false, exempt: false, status: 'none' }, dataWaiting: 1 };
    const html = withWorkspace(facts(), () => renderSetup(v, 'en', null));
    // Phase 9 (V1-153) — the first card is the screen's own (no third name for setting up above it); the account's keeps its heading.
    const groups = [...html.matchAll(/<h2 class="sgroup-h" id="sg-([a-z]+)">([^<]+)<\/h2>/g)].map((m) => m[1]);
    expect(groups).toEqual(['account']);
    expect(html).not.toContain(t('en', 'setup.group.start'));
    expect(html.match(/<ul class="scard">/g)).toHaveLength(2);
    expect(html).toContain(`<span class="sr-value"><bdi>${t('en', 'setup.value.off')}</bdi></span>`);
    expect(html).toContain('<span class="sr-value"><bdi>owner@example.test</bdi></span>');
    expect(html).toContain(`<span class="sr-value"><bdi>${t('en', 'setup.value.notSetUp')}</bdi></span>`);
    expect(html).toContain('1 request waiting');
    expect(html).not.toContain('role="search"');
    expect(html).not.toContain('class="langsw"');
    // a sales assistant: who works here is read, not opened; billing and the data are the owner's
    const staff = withWorkspace(facts(), () => renderSetup({ ...v, billing: null, dataWaiting: null, viewer: { isOwner: false } }, 'en', null));
    expect(staff).not.toContain('href="/app/settings/team"');
    expect(staff).toMatch(/<div class="srow sr-menu">[^]*?<span class="sr-label">Who works here<\/span>[^]*?2 people/);
    for (const href of ['/app/settings/billing', '/app/settings/business/data']) expect(staff).not.toContain(`href="${href}"`);
    expect(staff).toContain('href="/app/settings/personal/account"');
  });
});

describe('D · the outreach area exists only where it is switched on', () => {
  it('its addresses are known by prefix, query strings and sub-pages included', () => {
    expect(OUTREACH_PREFIXES).toEqual(['/app/contacts', '/app/prospects', '/app/sequences', '/app/channels/outreach', '/app/customers/outreach']);
    for (const u of ['/app/contacts', '/app/contacts/write', '/app/contacts?flash=1', '/app/prospects', '/app/sequences/abc/steps', '/app/channels/outreach', '/app/channels/outreach/cap', '/app/customers/outreach', '/app/customers/outreach?flash=1', '/app/customers/outreach/sequences/abc'])
      expect(isOutreachRoute(u), u).toBe(true);
    for (const u of ['/app', '/app/channels', '/app/contactsx', '/app/customers/outreachx', '/app/inbox/abc', '/app/settings'])
      expect(isOutreachRoute(u), u).toBe(false);
    // the groups that need it say so in the map
    for (const g of CONTEXTUAL_ROUTES_BY_HUB)
      expect(g.outreach === true, g.hub).toBe(g.routes.some(isOutreachRoute) || g.hub === '/app/contacts');
  });

  it('outside a scope, and with the area off, nothing is shown; inside, with it on, it is', () => {
    expect(outreachShown()).toBe(false);
    expect(withWorkspace(facts({ outreach: false }), outreachShown)).toBe(false);
    expect(withWorkspace(facts({ outreach: true }), outreachShown)).toBe(true);
    // narrowing to one conversation's assistant keeps the request's facts
    expect(withWorkspace(facts({ outreach: true }), () => withAssistantName('Noor', outreachShown))).toBe(true);
  });

  // A — the contacts door moved with the list it hangs off: Customers is Buyers now.
  const list: Parameters<typeof renderInboxList>[0] = { filter: 'all', waitingCount: 0, blockedCount: 0, conversations: [] };
  const accounts: Parameters<typeof renderAccounts>[0] = {
    mail: null, connectable: { google: true, microsoft: false }, sendingDomain: 'example.com', smtpFrom: null,
    apollo: { kind: 'none' },
  };

  it('the door to contacts, the Apollo card and the writing-first switch appear only with the area on', () => {
    const off = facts({ outreach: false }); const on = facts({ outreach: true });
    expect(withWorkspace(off, () => renderInboxList(list, 'en', new Date()))).not.toContain('href="/app/customers/outreach"');
    // The navigation block (2026-11-25): follow-ups have one home, Customers' sidebar, not the Inbox's tools.
    expect(withWorkspace(on, () => renderInboxList(list, 'en', new Date()))).not.toContain('href="/app/customers/outreach"');
    expect(withWorkspace(off, () => sectionSidebar('en', 'customers', '/app/customers'))).not.toContain('href="/app/customers/outreach"');
    expect(withWorkspace(on, () => sectionSidebar('en', 'customers', '/app/customers'))).toContain('href="/app/customers/outreach"');

    // Phase 9 (V1-434) — Apollo is not one of the owner's accounts: its key is set on Prospects, in the area itself.
    expect(withWorkspace(off, () => renderAccounts(accounts, 'en'))).not.toContain('/app/prospects');
    expect(withWorkspace(on, () => renderAccounts(accounts, 'en'))).not.toContain('Apollo');

    const reach = (s: RequestScope) => withWorkspace(s, () => renderReach('en', new Set(['domain_verified', 'template_approved'] as never[]), new Map([['email', false]] as never)));
    expect(reach(off)).not.toContain('action="/app/channels/outreach"');
    expect(reach(off)).not.toContain('action="/app/channels/outreach/cap"');
    expect(reach(on)).toContain('action="/app/channels/outreach"');
  });
});
