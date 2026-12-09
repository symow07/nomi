import { describe, it, expect } from 'vitest';
import { renderCustomerPreview } from '../../src/api/web/customerCard.js';
import { PREVIEW_CSS } from '../../src/api/web/customerPreviewStyle.js';
import type { CustomerPreview } from '../../src/db/customerPreview.js';
import type { CustomerCard } from '../../src/db/customerCard.js';
import type { CustomerValue } from '../../src/db/customerValue.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';
import { moneyOf } from '../../src/core/types/money.js';
import { webAppSource } from '../web-app-source.js';

/**
 * Rule 148 (2026-12-09) — the customer preview, design A. The owner: the card a face opens "doesn't have anything
 * useful, and it looks ugly, misaligned". It now carries their last words, how long they waited, orders, spent, owed,
 * labels and the language they write in, and one row of actions with one primary.
 */
const ID = '5a1e0000-0000-4000-8000-0000000000aa';
const CONV = 'c0de0000-0000-4000-8000-000000000001';
const NOW = new Date('2026-12-09T12:00:00Z');
const VALUE: CustomerValue = { clientId: ID, spent: null, orders: 0, lastOrderAt: null, regular: false, quietSince: null,
  omittedCurrencyOrders: 0, unknownAmountOrders: 0 };
const preview = (over: Partial<CustomerPreview> = {}, card: Partial<CustomerCard> = {}): CustomerPreview => ({
  selection: {
    card: { clientId: ID, name: 'Maya Rahman', country: 'US', photo: null, channels: ['instagram'], lastWrote: new Date('2026-12-09T10:00:00Z'),
      bought: [], askedAbout: [], waiting: true, conversationId: CONV,
      value: { ...VALUE, spent: moneyOf('142', 'USD'), orders: 3, regular: true }, ...card },
    conversationId: CONV, conversations: { rows: [], total: 0, from: 0, to: 0, next: null, prev: null },
  },
  lastSaid: { text: 'Does the lip mask come in Vanilla?', at: new Date('2026-12-09T10:00:00Z') },
  waitingSince: new Date('2026-12-07T10:00:00Z'),
  language: 'en',
  labels: [{ id: 'l1', name: 'Gift sets' }],
  owed: [{ money: moneyOf('38', 'USD'), invoices: 1, one: { id: 'i1', key: 'F-2026-0001' } }],
  ...over,
});

describe('rule 148 · the customer preview', () => {
  it('in every language: the name, their last words, how long they waited, orders, spent, owed, labels and one primary action', () => {
    for (const l of LOCALES) {
      const html = renderCustomerPreview(preview(), l, NOW);
      expect(html, l).toContain('data-card-body');
      expect(html, l).toContain('<h1 class="pv-name" id="pc-name"><bdi>Maya Rahman</bdi></h1>');
      expect(html, l).toContain('Does the lip mask come in Vanilla?');
      expect(html, l).toContain('class="pv-wait"');
      for (const k of ['pcard.orders', 'pcard.spent', 'preview.owed', 'preview.full', 'inbox.filter.pending'] as const) expect(html, l).toContain(esc(t(l, k)));
      expect(html, l).toContain('href="/app/books/invoices/i1"');
      expect(html, l).toContain('<bdi>Gift sets</bdi>');
      expect(html, l).toContain(`href="/app/customers/${ID}#labels"`);
      expect(html.match(/class="pv-go pc-open"/g), l).toHaveLength(1);
      // the stray dot the owner saw: "Needs you" is a chip of its own, never inside the door
      expect(/<a class="pv-go[^>]*>[^<]*·/.test(html), l).toBe(false);
    }
  });

  it('opened over the conversation it would open, the black pill is not drawn and the full record leads', () => {
    const html = renderCustomerPreview(preview(), 'en', NOW, CONV);
    expect(html).not.toContain('pc-open');
    expect(html).toContain('class="pv-acts no-door"');
  });

  it('without Books there is no owed figure; with Books and nothing owed it says so with a dash', () => {
    expect(renderCustomerPreview(preview({ owed: null }), 'en', NOW)).not.toContain(t('en', 'preview.owed'));
    expect(renderCustomerPreview(preview({ owed: null }), 'en', NOW)).toContain('class="pv-figs two"');
    expect(renderCustomerPreview(preview({ owed: [] }), 'en', NOW)).toMatch(/Owed<\/dt><dd>—<\/dd>/);
  });

  it('a customer who never wrote, has no order and waits on nobody: no box of words, no waiting line, no chip but "+ Label"', () => {
    const html = renderCustomerPreview(preview({ lastSaid: null, waitingSince: null, labels: [] },
      { waiting: false, value: VALUE }), 'en', NOW);
    expect(html).toContain(t('en', 'pcard.neverWrote'));
    expect(html).not.toContain('pv-wait');
    expect(html).not.toContain('pc-wait');
    expect(html.match(/class="pv-chip[ "]/g)).toHaveLength(1);
  });

  it('the route serves it, and the sheet\'s close sits inside the card; on a phone it is a bottom sheet', () => {
    expect(webAppSource()).toContain("app.get('/app/customers/:clientId/card'");
    // Owed is Books data: only a viewer Books lets see it gets it (staff do not), as on Today.
    expect(webAppSource()).toContain("books: booksShown() && booksMay(personOf(s), 'see') }))");
    expect(PREVIEW_CSS).toContain('dialog.sheet:has(.pview) .sheet-bar { position:absolute;');
    expect(PREVIEW_CSS).toMatch(/@media \(max-width: 720px\)[\s\S]*dialog\.sheet \.pview \{ max-inline-size:none; border-end-start-radius:0; border-end-end-radius:0;/);
  });
});
