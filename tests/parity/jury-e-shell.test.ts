/**
 * JURY FIXES, THREAD E (navigation, search and help), 2026-12-07 — the shell's part, rendered.
 *
 *   E1 · every rail icon named (icons only again since 2026-12-08: the word is the hover label and the screen reader's); Copilot's icon is not the assistant's bubble; every
 *        sidebar is headed with its area's name.
 *   E3 · one Stop control (Go live's); the Assistant overview — where the phone bar's Assistant tab lands — reaches it
 *        in one tap, and Reply permissions links to it instead of holding a second one.
 *   E4 · the phone bar is Today, Inbox, Assistant, Products and More (Q2); More ends with the person's own entry.
 *   E5–E7 · Search, Alerts and Help at the rail's foot; the 404 says "Back to Today" and offers search.
 *   E14 · the sidebar's customer search opens Customers, not the Inbox.
 */
import { describe, expect, it } from 'vitest';
import { NAV, NAV_ICON, navGlyph, shell, notFoundInside } from '../../src/api/web/layout.js';
import { SECTIONS_CSS } from '../../src/api/web/sectionsStyle.js';
import { renderHelpHome } from '../../src/api/web/helpPanel.js';
import { renderSearch, searchHelp, likeOf, snippet } from '../../src/api/web/globalSearch.js';
import { renderAlerts } from '../../src/api/web/alertsList.js';
import { withWorkspace, t, type RequestScope } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { copilotMark } from '../../src/core/owner/brand.js';

const OWNER: RequestScope = { name: 'Lily', several: false, outreach: true, setup: null, books: true, viewerRole: 'owner', ads: true, business: 'Atlas Studio' };
const page = (path: string, scope: Partial<RequestScope> = {}, locale: (typeof LOCALES)[number] = 'en') =>
  withWorkspace({ ...OWNER, ...scope }, () => shell({ title: 'x', active: 'x', locale, path, bodyHtml: '<h1 class="page">x</h1>' }));
const rail = (html: string) => html.slice(html.indexOf('<nav class="side">'), html.indexOf('<details class="nav-more">'));
const more = (html: string) => html.slice(html.indexOf('<details class="nav-more">'), html.indexOf('</details>', html.indexOf('<details class="nav-more">')));

describe('E1 · the rail names its entries (icons only again, the owner 2026-12-08)', () => {
  it('every entry carries its word, in every language, for a screen reader and the hover label; the rail shows icons only', () => {
    for (const l of LOCALES) {
      const r = rail(page('/app', {}, l));
      for (const id of ['home', 'inbox', 'customers', 'products', 'books', 'reports', 'search', 'alerts', 'help', 'ask', 'settings']) {
        expect(r, `${l} ${id}`).toMatch(new RegExp(`data-nav="${id}"[^>]*>[\\s\\S]*?<span class="nl-text">[^<]+</span>`));
      }
    }
    // The owner, 2026-12-08: no words under the rail's icons, the 2 Dec size (72 px rail, 48 px tiles).
    expect(SECTIONS_CSS).toMatch(/\.nl-text \{[^}]*visibility:hidden/);
    expect(SECTIONS_CSS).toMatch(/navlink:is\(:hover, :focus-visible\) \.nl-text/);
    // The rail after Intercom's (the owner, 2026-12-11): 56 px wide, a 36 px tile, a 20 px solid icon.
    expect(SECTIONS_CSS).toContain('.owner-shell .layout { grid-template-columns:56px minmax(0, 1fr); }');
    expect(SECTIONS_CSS).toMatch(/nav\.side :is\(a,button\)\.navlink \{[^}]*inline-size:36px;\s*min-block-size:36px;/);
    expect(SECTIONS_CSS).toContain('.owner-shell nav.side .ni { inline-size:20px; block-size:20px; margin:0; color:var(--color-ink); }');
    expect(SECTIONS_CSS).not.toContain('84px');
  });
  it('Copilot and the assistant cannot be confused: two different drawings', () => {
    // The owner, 2026-12-09: Copilot is its own character (no longer the sparkle); the assistant keeps its bubble.
    expect(NAV_ICON['ask']).toBeUndefined();
    expect(navGlyph('ask')).toBe(copilotMark(28, 'ni cm'));
    expect(NAV_ICON['assistant']).toBe('chat-round');
    const r = rail(page('/app'));
    expect(r).toMatch(/data-nav="ask"[^>]*><span class="ni cm cm-pic cm-28" data-mark="copilot"/);
    expect(r).not.toContain('stars-minimalistic');
  });
  it('the sidebar is headed with its area\'s name', () => {
    expect(page('/app/products')).toContain('<aside class="sect" aria-label="In this area"><p class="sect-title">Products</p>');
    expect(page('/app/settings/business/hours')).toContain('<p class="sect-title">Settings</p>');
  });
});

describe('E4 · the phone bar (Q2)', () => {
  // Rule 158 (2026-12-10): the Assistant entry is gone; Customers takes its place in the bar.
  it('Today, Inbox, Customers and Products stay in the bar; the rest is under More, which ends with You', () => {
    const html = page('/app');
    const inBar = [...rail(html).matchAll(/<a href="([^"]+)" class="navlink(?: active)?"/g)].map((m) => m[1]);
    expect(inBar).toEqual(['/app', '/app/inbox', '/app/customers', '/app/products']);
    const m = more(html);
    expect(m).not.toContain('href="/app/customers"');
    for (const href of ['/app/books', '/app/results', '/app/search', '/app/alerts', '/app/assistant/ask', '/app/settings']) expect(m, href).toContain(`href="${href}"`);
    // Rule 196: More's Help opens the help of the page it is on.
    expect(m).toContain('href="/app/help/page?from=/app" data-card');
    expect(m.trim().endsWith('</a></div>')).toBe(true);
    const last = m.slice(m.lastIndexOf('<a '));
    expect(last).toContain('href="/app/settings/personal/account" class="nav-you"');
    expect(last).toContain('You');
    expect(NAV.map((n) => n.id).indexOf('assistant')).toBeLessThan(NAV.map((n) => n.id).indexOf('products'));
  });
  it('Books is behind More, never in the bar', () => {
    expect(rail(page('/app/books'))).toMatch(/<a href="\/app\/books" class="navlink nav-desktop active"/);
  });
});

describe('E5–E7 · Search, Alerts and Help', () => {
  it('sit at the rail\'s foot, before Copilot and Settings, and light where they are', () => {
    const r = rail(page('/app/search'));
    const foot = r.slice(r.indexOf('<div class="navfoot">'));
    expect([...foot.matchAll(/data-nav="([a-z]+)"/g)].map((m) => m[1])).toEqual(['search', 'alerts', 'help', 'ask', 'settings']);
    expect(r).toMatch(/data-nav="search" aria-current="page"/);
    expect(rail(page('/app/alerts'))).toMatch(/data-nav="alerts" aria-current="page"/);
    expect(rail(page('/app/help'))).toMatch(/data-nav="help" aria-current="page"/);
  });
  it('the search page: a field, then a line, before anything is asked', () => {
    for (const l of LOCALES) {
      const html = renderSearch(l, '', null);
      expect(html).toContain('action="/app/search"');
      expect(html).toContain(t(l, 'search.empty'));
    }
    expect(renderSearch('en', 'zzz', { customers: [], conversations: [], products: [], orders: [], invoices: [] })).toContain('Nothing in your workspace matches “zzz”.');
  });
  it('search finds settings and help by their words; a typed % or _ is literal', () => {
    const html = renderSearch('en', 'hours', { customers: [], conversations: [], products: [], orders: [], invoices: [] });
    expect(html).toContain('href="/app/settings/business/hours"');
    expect(searchHelp('en', 'whatsapp')).toContain('whatsapp');
    expect(likeOf('50%_off\\')).toBe('%50\\%\\_off\\\\%');
    expect(snippet('a '.repeat(80) + 'lip oil', 'lip oil').startsWith('…')).toBe(true);
  });
  it('the help home: every guide, a search, What\'s new, and Copilot for what no guide answers', () => {
    const home = renderHelpHome('en', { q: '', asks: true });
    expect(home).toContain('action="/app/help"');
    expect(home).toContain('What’s new');
    expect(home).toContain('href="/app/assistant/ask"');
    expect(renderHelpHome('en', { q: 'qqqqzz', asks: true })).toContain('No guide is about “qqqqzz”.');
    expect(renderHelpHome('en', { q: 'qqqqzz', asks: false })).not.toContain('/app/assistant/ask');
  });
  it('the alerts list says nothing waits when nothing does, and links to Notifications', () => {
    const html = renderAlerts('en', { replies: 0, window: 0, failed: 0 }, { settings: true });
    expect(html).toContain('Nothing needs you right now.');
    expect(html).toContain('href="/app/settings/personal/notifications"');
    expect(renderAlerts('en', { replies: 2, window: 0, failed: 1 }, { settings: true })).toContain('href="/app/inbox?filter=blocked"');
  });
  it('a mistyped address: "Back to Today", and the search', () => {
    for (const l of LOCALES) {
      const html = notFoundInside(l);
      expect(html).toContain(t(l, 'error.today'));
      expect(html).toContain('action="/app/search"');
    }
  });
});

describe('E14 · a customer search opens Customers', () => {
  it('the sidebar\'s search sends to the list of people', () => {
    expect(page('/app')).toContain('<form class="sect-search" method="get" action="/app/customers" role="search">');
    expect(page('/app')).not.toContain('action="/app/inbox" role="search"');
  });
});
