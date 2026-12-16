/**
 * The navigation block (2026-11-25, the owner's decision) — two layers everywhere, as Intercom has them: the rail names
 * the areas; inside each area a section sidebar lists ALL of it. This file holds the map (sections.ts) to what the owner
 * approved: one home per feature, the four moves, who sees what, and where the sidebar is drawn.
 *
 * THE SETTINGS OVERHAUL (2026-11-27, the owner's decision; rule 104) rewrote the tests here that pinned three menus of
 * settings (Settings, Assistant › Go live, Books › Setup): every setting is in the ONE Settings area now, in five
 * groups and 23 pages; the Assistant and Books areas keep one "Settings" shortcut each, and Products one to Shopify.
 * What each rewritten test guarded is kept: an item lights the area its page belongs to, an address has one home, and
 * nobody is shown a door they may not open.
 */
import { describe, expect, it } from 'vitest';
import { AREAS, currentItem, sectionSidebar, sectionChooser, hasSections, isSectionPage, type AreaId } from '../../src/api/web/sections.js';
import { SECTIONS_CSS } from '../../src/api/web/sectionsStyle.js';
import { NAV, hubFor, shell } from '../../src/api/web/layout.js';
import { withWorkspace, t, type RequestScope } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { NAVIGATION_EN } from '../../src/core/owner/i18n/navigation.js';
import { SETTINGS_OVERHAUL_EN } from '../../src/core/owner/i18n/settingsOverhaul.js';

const OWNER: RequestScope = { name: 'Lily', several: false, outreach: true, setup: null, books: true, viewerRole: 'owner', ads: true, business: 'Atlas Studio' };
const as = <T>(facts: Partial<RequestScope>, fn: () => T): T => withWorkspace({ ...OWNER, ...facts }, fn);
const hrefs = (html: string): string[] => [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]!);
const page = (path: string, facts: Partial<RequestScope> = {}, body = '<h1 class="page">x</h1>') =>
  as(facts, () => shell({ title: 'x', active: 'x', locale: 'en', path, bodyHtml: body }));

describe('the map: every area of the rail has its sidebar, and each feature one home', () => {
  it('the rail is the areas, Reports and Ask Nomi included, in the approved order', () => {
    // Rule 158 (2026-12-10): no Assistant entry and no Assistant area.
    expect(NAV.map((n) => n.id)).toEqual(['home', 'inbox', 'customers', 'products', 'books', 'reports', 'team', 'search', 'alerts', 'help', 'ask', 'settings']);
    // Jury fixes E5–E7: Search, Alerts and Help are pages of their own, with no sidebar.
    // Rule 172: Team is one page with no sidebar, like Search, Alerts and Help.
    for (const n of NAV.filter((x) => !['search', 'alerts', 'help', 'team'].includes(x.id))) expect(Object.keys(AREAS), n.id).toContain(n.id);
    // Ask Nomi is one page: nothing to list beside it.
    expect(AREAS.ask).toEqual([]);
    for (const id of Object.keys(AREAS) as AreaId[]) if (id !== 'ask') expect(AREAS[id].length, id).toBeGreaterThan(0);
  });

  /** A shortcut is a second door to a page that belongs to another area (rule 104): never "here" where it is listed. */
  const SHORTCUTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
    // Jury fix E8: payment links are Books' (Get paid); Products keeps a door to them.
    products: { '/app/settings/business/shopify': 'settings', '/app/payments/stripe': 'books' }, books: { '/app/settings/books/country': 'settings' },
  };

  it('every item lights the area that lists it — except the books\' reports, shown in Reports too, and the three shortcuts into Settings', () => {
    for (const [area, groups] of Object.entries(AREAS) as [AreaId, (typeof AREAS)[AreaId]][]) {
      for (const g of groups) for (const item of g.items) {
        const lit = hubFor(item.href.split(/[#?]/)[0]!, 'none');
        if (area === 'reports' && item.href === '/app/books/reports') expect(lit).toBe('books');
        else if (SHORTCUTS[area]?.[item.href]) { expect(lit, `${area} › ${item.href}`).toBe(SHORTCUTS[area]![item.href]); expect(item.shortcut, item.href).toBe(true); }
        else { expect(lit, `${area} › ${item.href}`).toBe(area); expect(item.shortcut ?? false, item.href).toBe(false); }
      }
    }
  });

  it('no address is listed twice, but for the books\' reports in Reports and the two shortcuts', () => {
    const all = Object.values(AREAS).flatMap((gs) => gs.flatMap((g) => g.items.map((i) => i.href)));
    const twice = all.filter((h, i) => all.indexOf(h) !== i);
    // The jury fixes (S1): the assistant's settings shortcut is listed once now (Assistant), and Settings lists the
    // Assistant area's overview as its "Your assistant" row.
    // Jury fixes E2, E8: payment links (Books, and a door from Products) and the assistant's results (Reports, and a door
    // from its area).
    // Rule 158: the assistant has no area, so neither its door from Settings nor its door to Reports is listed twice.
    // Rule 203: Shopify's page is a row of Settings, and Products keeps its shortcut to it.
    expect(twice.sort()).toEqual(['/app/books/reports', '/app/payments/stripe', '/app/settings/books/country', '/app/settings/business/shopify']);
  });

  it('ONE Settings area, grouped by the seller\'s jobs (jury fixes, S1): ten entries, sixteen with Books', () => {
    const groups = (facts: Partial<RequestScope> = {}) => as(facts, () => sectionSidebar('en', 'settings', '/app/settings/business/profile'));
    expect([...groups().matchAll(/<p class="sect-head">([^<]+)<\/p>/g)].map((m) => m[1]))
      .toEqual(['Your business', 'Assistant', 'Teach', 'Try it', 'Where customers reach you', 'Your plan', 'Books', 'For your accountant', 'You']); // jury fix I11; rule 158
    expect(hrefs(groups())).toEqual([
      '/app/settings/business/profile', '/app/settings/business/hours', '/app/settings/business/currency',
      '/app/assistant/go-live', '/app/assistant/permissions', '/app/assistant/name', '/app/assistant/activity', '/app/assistant/feedback',
      '/app/assistant/knowledge', '/app/assistant/knows', '/app/assistant/first-look', '/app/assistant/selling', '/app/assistant/promises', '/app/assistant/prices',
      '/app/assistant/knowledge/procedures', '/app/assistant/knowledge/to-you', '/app/assistant/knowledge/checks',
      '/app/assistant/practice', '/app/assistant/knowledge#ask-q',
      '/app/settings/channels', '/app/settings/business/shopify', '/app/settings/apps', '/app/settings/team', '/app/settings/billing',
      '/app/settings/billing#own-key', '/app/settings/business/data',
      '/app/settings/books/country', '/app/settings/books/starting-balances', '/app/settings/books/invoices-out',
      '/app/settings/books/connections', '/app/settings/books/accounts', '/app/settings/books/fields',
      '/app/settings/personal/account', '/app/settings/personal/notifications', '/app/install',
    ]);
    const words = (html: string) => [...html.matchAll(/<span>([^<]+)<\/span><\/a>/g)].map((m) => m[1]);
    expect(words(groups())).toEqual(['Business profile', 'Hours and holidays', 'Currency', 'Going live', 'Reply permissions', 'Identity and tone', 'Activity', 'Feedback questions',
      'Knowledge', 'What Lily knows', 'Try it on your own messages', 'How you sell', 'Promises and words', 'Prices', 'Procedures', 'Topics that come to you',
      'Did my change break anything?', 'Practice', 'Ask it as a customer', 'Channels', 'Shopify', 'Apps and connections', 'Team', 'Plan and billing',
      'Your own OpenAI or Anthropic account', 'Your data', 'Country and tax', 'Starting balances', 'Invoices', 'Accounting connections', 'Chart of accounts', 'Custom fields', 'Account', 'Notifications', 'Install Nomi']);
    // What merged into another page is not an item, and its address lights the page that took it in.
    for (const [gone, home] of [['/app/assistant/permissions/history-policy', '/app/settings/business/data'], ['/app/settings/personal/advisor-history', '/app/settings/business/data'],
      ['/app/settings/books/tax', '/app/settings/books/country'], ['/app/settings/personal/language', '/app/settings/personal/account'],
      ['/app/settings/channels/technical', '/app/settings/channels'], ['/app/settings/channels/whatsapp', '/app/settings/channels']] as const) {
      expect(hrefs(groups()), gone).not.toContain(gone);
      expect(currentItem('settings', gone)?.href, gone).toBe(home);
    }
    // The books' checklist is not a settings page; the assistant's pages are, since rule 158.
    expect(currentItem('settings', '/app/settings/books')).toBeNull();
    expect(currentItem('settings', '/app/assistant/name')?.href).toBe('/app/assistant/name');
  });

  // Rule 158 (2026-12-10): the assistant's setup is Settings' own, in three groups; Books keeps ONE "Settings" shortcut.
  it('the assistant\'s setup is three groups of Settings; Books keeps ONE "Settings" shortcut; Products one to Shopify', () => {
    const side = as({}, () => sectionSidebar('en', 'settings', '/app/assistant/go-live'));
    expect(side).toContain('<p class="sect-head">Assistant</p><a href="/app/assistant/go-live" aria-current="page">');
    expect(side).toMatch(/<p class="sect-head">Assistant<\/p>[\s\S]*<p class="sect-head">Teach<\/p>[\s\S]*<p class="sect-head">Try it<\/p>/);
    for (const h of ['/app/assistant/permissions', '/app/assistant/name', '/app/assistant/promises', '/app/assistant/selling',
      '/app/assistant/knowledge', '/app/assistant/prices', '/app/assistant/practice', '/app/assistant/go-live', '/app/assistant/activity']) expect(hrefs(side), h).toContain(h);
    const books = as({}, () => sectionSidebar('en', 'books', '/app/books'));
    expect(hrefs(books).filter((h) => h.startsWith('/app/settings'))).toEqual(['/app/settings/books/country']);
    // "Advanced" was a page of two links: they are items now, under "For your accountant".
    expect(books).toContain('<p class="sect-head">For your accountant</p><a href="/app/books/advanced/entries">');
    expect(hrefs(books)).toEqual(expect.arrayContaining(['/app/books/advanced/entries', '/app/books/advanced/trial-balance']));
    expect(hrefs(books)).not.toContain('/app/books/advanced');
    for (const [path, home] of [['/app/books/advanced', '/app/books/advanced/entries'], ['/app/books/entries', '/app/books/advanced/entries'],
      ['/app/books/advanced/entries/e-1', '/app/books/advanced/entries'], ['/app/books/trial-balance', '/app/books/advanced/trial-balance']] as const)
      expect(currentItem('books', path)?.href, path).toBe(home);
    // Reports is its own area, and the books' reports appear there too.
    const reports = as({}, () => hrefs(sectionSidebar('en', 'reports', '/app/results')));
    // Jury K1 — one Reports page; its sections are anchors of it, the old views and the month page gone.
    for (const h of ['/app/results', '/app/results#assistant', '/app/results#desk', '/app/results#sales', '/app/results#ad-spend', '/app/books/reports']) expect(reports).toContain(h);
    for (const h of ['/app/results?view=assistant', '/app/results/month']) expect(reports).not.toContain(h);
    // Payment links sit under Products, with the shortcut to Shopify's page (Settings › Connections).
    const products = as({ paymentLinks: true }, () => hrefs(sectionSidebar('en', 'products', '/app/products')));
    for (const h of ['/app/payments/stripe', '/app/settings/business/shopify', '/app/products/whatsapp']) expect(products).toContain(h);
    // A shortcut is never "here": on Shopify's page the Settings sidebar is drawn, and lights its own item.
    expect(currentItem('products', '/app/settings/business/shopify')).toBeNull();
    expect(currentItem('settings', '/app/settings/business/shopify')?.href).toBe('/app/settings/business/shopify');
  });

  it('Telegram and TikTok are never menu items (jury fixes, S1): each is a place on the Channels board', () => {
    // Rule 203: the website chat has a row of its own where it can be set up (warmth-settings-business.test.ts).
    const three = ['/app/settings/channels/telegram', '/app/settings/channels/tiktok'];
    const here = { channelsHere: { chat: true, telegram: true, tiktok: true } };
    for (const facts of [{}, here]) {
      const menu = as(facts, () => hrefs(sectionSidebar('en', 'settings', '/app/settings/channels')));
      for (const h of three) expect(menu, h).not.toContain(h);
      as(facts, () => { for (const h of three) expect(currentItem('settings', h)?.href, h).toBe('/app/settings/channels'); });
    }
  });

  it('the features that were hidden are one click from their area', () => {
    const inbox = as({}, () => hrefs(sectionSidebar('en', 'inbox', '/app/inbox/replies')));
    expect(inbox).toContain('/app/channels/instagram/comments');
    // Follow-ups, labels and feedback have one home: Customers, not the Inbox.
    for (const h of ['/app/customers/outreach', '/app/customers/labels', '/app/customers/feedback']) expect(inbox).not.toContain(h);
    const customers = as({}, () => hrefs(sectionSidebar('en', 'customers', '/app/customers')));
    for (const h of ['/app/customers/outreach', '/app/customers/feedback', '/app/customers/orders', '/app/customers/import']) expect(customers).toContain(h);
    // Jury fix E13: Labels folds into Customers, a door on the list's page (jury-e-navigation.test.ts).
    expect(customers).not.toContain('/app/customers/labels');
  });
});

describe('who sees what', () => {
  it('a team member sees no owner-only door', () => {
    const team = (area: AreaId, path: string) => as({ viewerRole: 'team' }, () => hrefs(sectionSidebar('en', area, path)));
    for (const h of ['/app/products/add', '/app/assistant/prices', '/app/payments/stripe', '/app/settings/business/shopify']) expect(team('products', '/app/products')).not.toContain(h);
    expect(team('customers', '/app/customers')).not.toContain('/app/customers/import');
    expect(team('books', '/app/books').filter((h) => h.startsWith('/app/settings/books'))).toEqual([]);
    expect(team('reports', '/app/results')).not.toContain('/app/books/reports');
    const settings = team('settings', '/app/settings/personal/account');
    for (const h of ['/app/settings/team', '/app/settings/billing', '/app/settings/business/data', '/app/settings/business/shopify']) expect(settings).not.toContain(h);
    // The Books group of Settings is the owner's, as Books › Setup was.
    expect(settings.filter((h) => h.startsWith('/app/settings/books'))).toEqual([]);
    // The assistant's settings are a team member's as the owner's (rule 158), but for the owner's Prices.
    for (const h of ['/app/assistant/permissions', '/app/assistant/knowledge', '/app/assistant/go-live']) expect(settings).toContain(h);
    expect(settings).not.toContain('/app/assistant/prices');
  });

  it('an accountant\'s Settings is only their own', () => {
    const acc = as({ viewerRole: 'accountant' }, () => hrefs(sectionSidebar('en', 'settings', '/app/settings/personal/account')));
    // Language is part of Account (rule 104); its address lights Account.
    expect(acc).toEqual(['/app/settings/personal/account', '/app/install']); // rule 203: and Install Nomi
    expect(currentItem('settings', '/app/settings/personal/language')?.href).toBe('/app/settings/personal/account');
    // Rule 158: nor any of the assistant's pages.
  });

  // Jury fix I5 (rule 144): with the books off, the group holds the switch alone, so an owner can turn them on.
  it('the Books group of Settings holds its pages only where the books are on; off, only the switch', () => {
    expect(as({ books: false }, () => hrefs(sectionSidebar('en', 'settings', '/app/settings/team'))).filter((h) => h.startsWith('/app/settings/books'))).toEqual(['/app/settings/books/switch']);
    expect(as({ books: true }, () => hrefs(sectionSidebar('en', 'settings', '/app/settings/team'))).filter((h) => h.startsWith('/app/settings/books'))).toHaveLength(6);
  });

  it('a feature that is off is not listed: follow-ups, the books\' reports, ad spend, the export trade\'s pages', () => {
    expect(as({ outreach: false }, () => hrefs(sectionSidebar('en', 'customers', '/app/customers')))).not.toContain('/app/customers/outreach');
    expect(as({ books: false }, () => hrefs(sectionSidebar('en', 'reports', '/app/results')))).not.toContain('/app/books/reports');
    expect(as({ ads: false }, () => hrefs(sectionSidebar('en', 'reports', '/app/results')))).not.toContain('/app/results#ad-spend');
    // Terms and samples are sections of How you sell now (rule 104): no item for anyone, export trade or not.
    for (const exportTrade of [false, true]) {
      const shop = as({ exportTrade }, () => hrefs(sectionSidebar('en', 'settings', '/app/settings/business/profile')));
      for (const h of ['/app/settings/business/terms', '/app/settings/business/samples']) expect(shop).not.toContain(h);
    }
    expect(as({ exportTrade: false }, () => hrefs(sectionSidebar('en', 'customers', '/app/customers')))).not.toContain('/app/customers/samples');
  });
});

describe('you are here', () => {
  it('the longest address wins; a view named by a query wins where the page carries it; an anchor never', () => {
    expect(currentItem('reports', '/app/results')?.href).toBe('/app/results');
    // Jury K1 — a period in the address still lights Reports; the old month page is one of its addresses.
    expect(currentItem('reports', '/app/results?period=week')?.href).toBe('/app/results');
    expect(currentItem('reports', '/app/results/month')?.href).toBe('/app/results');
    expect(currentItem('settings', '/app/settings/channels/technical')?.href).toBe('/app/settings/channels');
    expect(currentItem('reports', '/app/analytics')?.href).toBe('/app/results');
    expect(currentItem('settings', '/app/assistant/knowledge/procedures')?.href).toBe('/app/assistant/knowledge/procedures');
    expect(currentItem('settings', '/app/assistant/knowledge/abc')?.href).toBe('/app/assistant/knowledge');
    // an exact item is not lit by the pages under it
    expect(currentItem('home', '/app/zzz')).toBeNull();
    expect(currentItem('home', '/app/calendar?day=2026-11-05')?.href).toBe('/app/calendar');
  });

  it('one aria-current in the sidebar and one in the chooser', () => {
    for (const [area, path] of [['settings', '/app/settings/business/hours'], ['settings', '/app/settings/books/tax'], ['settings', '/app/settings/channels/meta'], ['settings', '/app/assistant/go-live'], ['books', '/app/books/advanced/entries'], ['inbox', '/app/inbox/replies']] as const) {
      const side = as({}, () => sectionSidebar('en', area, path));
      const chooser = as({}, () => sectionChooser('en', area, path, ''));
      for (const part of [side, chooser]) expect(part.match(/aria-current="page"/g), `${area} ${path}`).toHaveLength(1);
    }
  });

  it('an entry of the sidebar draws no "‹ back"; a page under one keeps the way back the shell gives it', () => {
    expect(isSectionPage('settings', '/app/settings/business/hours')).toBe(true);
    expect(isSectionPage('settings', '/app/settings/channels/technical')).toBe(false);
    const main = (h: string) => h.slice(h.indexOf('<main'), h.indexOf('</main>'));
    expect(main(page('/app/settings/business/hours'))).not.toContain('class="back"');
    expect(main(page('/app/settings/channels/technical'))).toContain('<a class="back" href="/app/settings/channels">');
  });
});

describe('where it is drawn', () => {
  it('beside the rail, inside the layout, the area\'s name over its first group; the chooser first in the content; the customer search only where a customer is looked for', () => {
    const html = page('/app/settings/business/hours');
    const layout = html.slice(html.indexOf('<div class="layout'));
    expect(layout.indexOf('<nav class="side"')).toBeLessThan(layout.indexOf('<aside class="sect"'));
    expect(layout.indexOf('<aside class="sect"')).toBeLessThan(layout.indexOf('class="content'));
    // The text pass (the owner, 2026-11-26): "Search customers" is not drawn on a page that is not about customers.
    expect(html).not.toContain('class="sect-search"');
    // Jury fix F2: on a phone the Settings chooser opens on the Settings search (not the customer search).
    expect(html).toMatch(/<details class="area-chooser"[^>]*><summary>[\s\S]*?<\/summary><div><form class="sect-search ac-find" method="get" action="\/app\/settings" role="search">/);
    expect(page('/app/calendar')).not.toContain('ac-find');
    // Jury fix E1: the area's name heads the sidebar, once.
    expect(html).toMatch(/<aside class="sect" aria-label="In this area"><p class="sect-title">Settings<\/p><nav aria-label="[^"]+"><div class="sect-group"><p class="sect-head">[^<]+<\/p>/);
    // Jury fix E14 (Q7): the customer search opens Customers.
    expect(page('/app/calendar')).toMatch(/<aside class="sect" aria-label="In this area"><p class="sect-title">[^<]+<\/p><form class="sect-search" method="get" action="\/app\/customers" role="search">/);
    expect(html).toMatch(/class="content[^"]*"[^>]*>\s*<nav class="area-nav"/);
  });

  it('the Inbox list and a conversation draw none: their own column is the sidebar there', () => {
    for (const path of ['/app/inbox', '/app/inbox?filter=pending', '/app/inbox/c-1']) {
      expect(hasSections('inbox', path), path).toBe(false);
      expect(page(path), path).not.toContain('<aside class="sect"');
    }
    expect(hasSections('inbox', '/app/inbox/replies')).toBe(true);
    expect(page('/app/assistant/ask')).not.toContain('<aside class="sect"');
  });

  it('desktop: a narrow rail, then the sidebar from 961 px; between, the chooser; never printed', () => {
    expect(SECTIONS_CSS).toContain('.owner-shell .layout:has(> .sect) { grid-template-columns:56px 264px minmax(0, 1fr); }');
    expect(SECTIONS_CSS).toMatch(/@media \(min-width:961px\) \{\n {2}\.sect \{ display:block;/);
    // Rule 196: no page draws a "?", so the chooser keeps no room for one.
    expect(SECTIONS_CSS).not.toContain('margin-inline-end:calc(44px + var(--space-16) + var(--space-8))');
    expect(SECTIONS_CSS).toContain('@media print { .sect, .owner-shell .content > .area-nav { display:none; } }');
  });
});

describe('its words', () => {
  it('every word of the sidebar is written in all five languages, none falling back to English', () => {
    for (const k of Object.keys(NAVIGATION_EN) as (keyof typeof NAVIGATION_EN)[]) {
      for (const l of LOCALES) expect(messages[l][k], `${l} ${k}`).toBeTruthy();
    }
    for (const l of LOCALES.filter((x) => x !== 'en')) {
      for (const k of ['nav.reports', 'side.label', 'side.goLive', 'side.workspace', 'side.connections', 'side.forAccountant', 'side.you', 'side.booksInvoices'] as const) expect(messages[l][k], `${l} ${k}`).not.toBe(messages.en[k]);
    }
    for (const k of Object.keys(SETTINGS_OVERHAUL_EN) as (keyof typeof SETTINGS_OVERHAUL_EN)[]) for (const l of LOCALES) expect(messages[l][k], `${l} ${k}`).toBeTruthy();
  });

  it('the books\' reports group in Reports says Books as the rail does', () => {
    for (const l of LOCALES) expect(t(l, 'side.reportsBooks'), l).toBe(t(l, 'nav.books'));
  });

  it('owner words only: the sidebar never says AI, robot, system or model', () => {
    for (const l of LOCALES) for (const k of Object.keys(NAVIGATION_EN) as (keyof typeof NAVIGATION_EN)[]) {
      expect(messages[l][k], `${l} ${k}`).not.toMatch(/\bAI\b|机器人|系统|模型|\bbot\b/i);
    }
  });
});
