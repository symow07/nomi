import { expect, it } from 'vitest';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { renderSearch } from '../../src/api/web/globalSearch.js';
import { sectionChooser, sectionSidebar } from '../../src/api/web/sections.js';
import { t, withWorkspace } from '../../src/api/web/say.js';
import { assetAt, OPTION_JS } from '../../src/api/web/layout.js';
import { OPTION_BUILDER } from '../../src/api/web/optionBuilder.js';

const empty = { customers: [], invoices: [], orders: [], conversations: [], products: [] };
it('loads product controls from the registered local module', () => {
  expect(assetAt(OPTION_JS.slice('/assets/'.length))?.body).toBe(OPTION_BUILDER);
});

for (const viewerRole of ['owner', 'lead', 'team', 'accountant'] as const) {
  for (const books of [true, false]) {
    it(`keeps task search and the Books menu consistent for ${viewerRole} with Books ${books}`, () => {
      for (const locale of LOCALES) withWorkspace({
        name: 'Mia', several: false, outreach: false, setup: null, books, viewerRole, ads: false,
        business: 'Rose Beauty', channelsHere: { chat: true, telegram: false, tiktok: false },
      }, () => {
        const allowed = viewerRole === 'owner' && books;
        for (const q of ['get paid', t(locale, 'shop.pay'), t(locale, 'booksArea.getPaid')]) {
          expect(renderSearch(locale, q, empty).includes('href="/app/books/invoices"')).toBe(allowed);
        }
        const reports = renderSearch(locale, t(locale, 'shop.reports'), empty);
        expect(reports.includes('href="/app/books/reports"')).toBe(allowed);
        expect(reports.includes('href="/app/results"')).toBe(viewerRole === 'owner');
        if (!allowed) return;
        for (const area of ['products', 'books'] as const) {
          const path = '/app/' + area;
          const menu = sectionChooser(locale, area, path, '');
          const links = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
          expect(menu).toContain('shop-browse');
          expect(links(menu)).toEqual(links(sectionSidebar(locale, area, path)));
          expect(links(menu).length).toBeGreaterThan(2);
        }
      });
    });
  }
}

it('offers direct actions for familiar words with the same permissions as the destination', () => {
  for (const viewerRole of ['owner','lead','team','accountant'] as const) for (const books of [false,true]) {
    for (const locale of LOCALES) withWorkspace({name:'Mia', several:false, outreach:false, setup:null, viewerRole, books}, () => {
      const owner = viewerRole === 'owner';
      for (const [key, url, allowed] of [
        ['discover.replies','/app/inbox/replies',viewerRole !== 'accountant'],
        ['discover.merge','/app/customers',owner],
        ['discover.importPeople','/app/customers/import',owner],
        ['discover.download','/app/customers#customer-download',owner],
        ['discover.add','/app/products/add',owner],
        ['discover.import','/app/products/add#pa-choose',owner],
        ['discover.expense','/app/books/spending#bill',owner && books],
        ['discover.invoice','/app/books/invoices/new',owner && books],
        ['discover.paylink','/app/payments/stripe',false],
      ] as const) {
        for (const q of t(locale,key).split(',')) expect(renderSearch(locale,q,empty).includes('href="'+url+'"'),q).toBe(allowed);
      }
      const invoiceSearch = renderSearch(locale,'make an invoice',empty);
      expect(invoiceSearch.includes('href="/app/settings/books/switch?from=invoice"')).toBe(owner && !books);
      expect(invoiceSearch.includes('href="/app/books/invoices/new"')).toBe(owner && books);
      const pricing = renderSearch(locale,'price limits',empty);
      expect(pricing.includes('href="/app/assistant/prices"')).toBe(owner);
      if (owner && pricing.includes('href="/app/settings/billing"')) expect(pricing.indexOf('/app/assistant/prices')).toBeLessThan(pricing.indexOf('/app/settings/billing'));
    });
  }
});
