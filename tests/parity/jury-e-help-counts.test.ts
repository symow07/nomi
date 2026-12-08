/**
 * JURY FIXES, THREAD E, PR 3 (2026-12-08) — help written for each page, the books guides by country, and counts in
 * the section sidebars where work waits (rule 140).
 *
 *   E6 · the "?" opens with a short article written for the page it came from, before the guides; a page with none
 *        shows its guides only, never another page's article.
 *   E6 · the books guides name Morocco's rules (CNC Avis n° 24, the CGNC chart) only in a workspace in Morocco.
 *   IA-M7 · a count beside a sidebar item where work waits on its page; nothing waiting draws nothing.
 */
import { describe, expect, it } from 'vitest';
import { PAGE_ARTICLES, articleFor, articleLines, forCountry, guideLines } from '../../src/api/web/helpTopics.js';
import { renderHelp } from '../../src/api/web/helpPanel.js';
import { sectionSidebar } from '../../src/api/web/sections.js';
import { withWorkspace, t, type RequestScope } from '../../src/api/web/say.js';
import { withCountry } from '../../src/api/web/zone.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';

const OWNER: RequestScope = { name: 'Lily', several: false, outreach: true, setup: null, books: true, viewerRole: 'owner', ads: true, business: 'Atlas Studio' };
const asOwner = <T>(scope: Partial<RequestScope>, f: () => T): T => withWorkspace({ ...OWNER, ...scope }, f);
const help = (from: string, locale: (typeof LOCALES)[number] = 'en') => renderHelp(locale, { from, role: 'owner', canAsk: false, canWrite: false });

describe('E6 · one short article per page', () => {
  it('every article has its lines in every language, short', () => {
    for (const [, a] of PAGE_ARTICLES) {
      for (const l of LOCALES) {
        for (const k of ['pageHelp.title' as MessageKey, ...articleLines(a)]) {
          const said = messages[l][k];
          expect(said, `${l} ${k}`).toBeTruthy();
          expect(said!.length, `${l} ${k}`).toBeLessThanOrEqual(240);
        }
      }
    }
  });

  it('each page gets its own article, and a page under it does not inherit it', () => {
    expect(articleFor('/app')?.id).toBe('today');
    expect(articleFor('/app/inbox?filter=pending')?.id).toBe('inbox');
    expect(articleFor('/app/inbox/replies')?.id).toBe('replies');
    expect(articleFor('/app/inbox/0b5e7c1a-2f3d-4e8a-9c6b-1d2e3f4a5b01')?.id).toBe('conversation');
    expect(articleFor('/app/customers/orders')?.id).toBe('orders');
    expect(articleFor('/app/customers/0b5e7c1a-2f3d-4e8a-9c6b-1d2e3f4a5b01')?.id).toBe('customer');
    for (const notOne of ['/app/customers/labels', '/app/customers/same-person', '/app/customers/add', '/app/books/invoices/new', '/app/settings/team', '/app/assistant/name']) {
      expect(articleFor(notOne), notOne).toBeNull();
    }
  });

  it('the panel opens with the page\'s article, before the guides, and a page without one shows the guides only', () => {
    const inbox = help('/app/inbox');
    expect(inbox).toContain('id="page-inbox"');
    expect(inbox.indexOf('id="page-inbox"')).toBeLessThan(inbox.indexOf('class="help-guide" id="guide-'));
    expect(inbox).toContain(t('en', 'pageHelp.inbox.1' as MessageKey));
    expect(help('/app/settings/team')).not.toContain('help-article');
    for (const l of LOCALES) expect(help('/app/books/bank', l), l).toContain(t(l, 'pageHelp.bank.2' as MessageKey));
  });
});

describe('E6 · the books guides say the workspace\'s own rules', () => {
  const moroccan = /Avis|CGNC|Morocco|Marruecos|Maroc|摩洛哥|المغرب/;
  it('outside Morocco, or with no country on record, nothing Moroccan is said', () => {
    for (const country of [null, 'GB', 'US', 'FR']) {
      for (const l of LOCALES) {
        for (const page of ['/app/settings/books/starting-balances', '/app/settings/books/accounts']) {
          const html = withCountry(country, () => help(page, l));
          expect(html, `${country} ${l} ${page}`).not.toMatch(moroccan);
        }
      }
    }
  });

  it('in Morocco the Moroccan text stands, word for word', () => {
    const html = withCountry('MA', () => help('/app/settings/books/starting-balances'));
    for (const k of guideLines('booksStart')) expect(html).toContain(t('en', k).slice(0, 40));
    expect(forCountry('help.g.booksStart.2' as MessageKey, 'MA')).toBe('help.g.booksStart.2');
    expect(forCountry('help.g.booksStart.2' as MessageKey, 'GB')).toBe('help.g.booksStart.2any');
  });
});

describe('IA-M7 · counts in the section sidebars where work waits', () => {
  it('Books counts its overdue invoices, unmatched bank lines and receipts to check', () => {
    const html = asOwner({ sideCounts: { '/app/books/invoices': 3, '/app/books/bank': 12, '/app/books/spending': 0 } },
      () => sectionSidebar('en', 'books', '/app/books'));
    expect(html).toMatch(/href="\/app\/books\/invoices" aria-label="Get paid, 3 waiting">[\s\S]*?<span class="sect-count" aria-hidden="true">3<\/span><\/a>/);
    expect(html).toContain('<span class="sect-count" aria-hidden="true">9+</span>');
    expect(html).not.toMatch(/href="\/app\/books\/spending"[^>]*aria-label/);
  });

  it('the Inbox\'s "Needs you" carries the rail\'s own count', () => {
    const html = asOwner({ needsYou: 2 }, () => sectionSidebar('en', 'inbox', '/app/inbox/replies'));
    expect(html).toMatch(/href="\/app\/inbox\?filter=pending" aria-label="Needs you, 2 waiting">[\s\S]*?class="sect-count"/);
    expect(asOwner({ needsYou: 0 }, () => sectionSidebar('en', 'inbox', '/app/inbox/replies'))).not.toContain('sect-count');
  });

  it('nothing waiting, or no count read, draws nothing', () => {
    expect(asOwner({}, () => sectionSidebar('en', 'books', '/app/books'))).not.toContain('sect-count');
  });
});
