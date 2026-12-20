import { describe, it, expect } from 'vitest';
import { reviewPage } from './reviewPage.js';
import { validateExtracted, parsePriceLines } from '../../src/core/onboard/catalogImport.js';
import { usd } from '../../src/core/types/money.js';
import {
  renderProductList, renderProductDetail, renderAddForm,
  type ProductListItem, type ProductDetail,
} from '../../src/api/web/products.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';
import { SHOPIFY_SCREEN_LABELS, withoutShopifyScreenLabels } from './shopify-screen-labels.js';
// UI Block 9 (F09, long lists): on a desk the product list's price and minimum are columns under one header, so each
// sits in its own span (and the minimum's key in one that the header replaces there); the row's words are unchanged.
// columnless() reads the row's words as one run again — the pin below is on the words, as it was.
const columnless = (s: string): string => s.replace(/<span class="prod-(?:price|sep|moq|k)">/g, '').replace(/<\/span>/g, '');

const items: ProductListItem[] = [
  { id: 'p1', name: 'Canvas bag', nameZh: '帆布袋', sku: 'ZX-100', moq: 1000, unit: 'pcs', entryQty: 5000, entryPrice: usd('0.92'), learned: true, status: 'learned', imageMatchable: true, isActive: true },
  { id: 'p2', name: 'New sample', nameZh: '新样品', sku: 'NEW-1', moq: 100, unit: 'pcs', entryQty: null, entryPrice: null, learned: false, status: 'needs_price', imageMatchable: false, isActive: true },
];

const detail: ProductDetail = {
  currency: 'USD',
  id: 'p1', name: 'Canvas Tote Bag', nameZh: '帆布袋', sku: 'ZX-100', category: 'bags',
  unit: 'pcs', moq: 1000, leadTimeDays: 15, customizable: false, learned: true, status: 'learned', isActive: true, imageMatchable: true,
  tiers: [{ minQty: 500, maxQty: 2000, unitPrice: usd('1.05') }, { minQty: 2000, maxQty: null, unitPrice: usd('0.92') }],
  aliases: ['canvas bag', 'tote bag', '帆布包'],
  images: [],
  recentQuotes: [{ quantity: 5000, unitPrice: usd('0.92'), total: usd('4600') }],
};

describe('M9.5 · product list (localized)', () => {
  it('zh: prefers name_zh; shows sku, price, MOQ, status, image-match', () => {
    const html = renderProductList(items, 'zh');
    expect(html).toContain('产品目录'); expect(html).toContain('帆布袋'); expect(html).toContain('ZX-100');
    expect(html).toContain('$0.92');
    // CC-13 — the Chinese colon, full width and with no space after it; a figure and 个 together,
    // each figure isolated (the Arabic line reordered a bare price).
    expect(columnless(html)).toContain('最低起订：<bdi>1000个</bdi>');
    // Phase 9 (V1-299) — the price of one unit; where it starts above the minimum, from how many.
    expect(html).toContain('5000个起：<bdi>$0.92/个</bdi>');
    expect(html).not.toContain('已学习 ✓'); expect(html).not.toContain('可以被图片识别');   // V1 review fix 3: an absent mark means fine
    expect(html).toContain('href="/app/products/p1"');
    expect(html).toContain('需要价格'); expect(html).toContain('价格待补');
  });

  it('en: uses the neutral latin name; localized chrome', () => {
    const html = renderProductList(items, 'en');
    expect(html).toContain('Products'); expect(html).toContain('Canvas bag');
    // CC-13 — a figure and its unit are two words (a no-break space between); the gap between
    // the two facts is the product's own " · ", not a full-width space.
    expect(columnless(html)).toContain('Min. order: <bdi>1,000\u00a0pcs</bdi>');
    expect(columnless(html)).toContain('From 5,000\u00a0pcs: <bdi>$0.92/pc</bdi> · Min. order');
    // V1 review fix 3: an absent mark means fine — nothing says "Learned" or "Recognizable".
    expect(html).not.toContain('Learned ✓'); expect(html).not.toContain('Recognizable by photo');
    expect(html.split('Not recognizable by photo yet').length - 1).toBe(items.filter((i) => !i.imageMatchable).length);
    expect(html).toContain('Needs a price'); expect(html).toContain('Price to add');
    expect(html).not.toContain('帆布袋');   // zh name not shown in en list
  });

  it('empty catalog teaches the next action per locale, never "no data"', () => {
    // Phase 9 (missed-01) — the door names the page it opens ("Upload your catalog" named a third thing).
    for (const l of LOCALES) {
      const html = renderProductList([], l);
      // UI Block 9 (F47, tester round) — the empty list is the state block now: its next step is the state's own link
      // (stateNext, no arrow), so the pin reads the door's address and words, not the arrow after them.
      expect(html, l).toContain(`href="/app/products/add">${t(l, 'product.teach')}</a>`);
      expect(html, l).toContain('data-state="empty"');
      expect(html, l).toContain(`<h1 class="page">${t(l, 'nav.products')}</h1>`);
    }
    expect(renderProductList([], 'en')).not.toMatch(/upload|catalog/i);
    expect(renderProductList([], 'en').toLowerCase()).not.toContain('no data');
  });
});

describe('M9.5 · product detail (localized)', () => {
  it('en: title=latin name, alt=chinese name, tiers, aliases, quotes', () => {
    const html = renderProductDetail(detail, 'en');
    expect(html).toContain('Canvas Tote Bag');
    expect(html).toContain('帆布袋');            // shown as the alternate name
    expect(html).toContain('Pricing');
    expect(html).toContain('$1.05'); expect(html).toContain('$0.92');
    expect(html).toContain('What customers call it');
    for (const a of detail.aliases) expect(html).toContain(a);
    expect(html).toContain('Recent quotes');
    expect(html).toContain('total $4,600.00');
  });

  it('zh: title=chinese name; ar: Arabic chrome', () => {
    expect(renderProductDetail(detail, 'zh')).toContain(t('zh', 'product.detail.aliasesTitle'));
    const ar = renderProductDetail(detail, 'ar');
    expect(ar).toContain('الأسعار'); expect(ar).toContain('ما يسمّيه العملاء');
  });

  it('escapes buyer-facing aliases (untrusted content)', () => {
    const html = renderProductDetail({ ...detail, aliases: ['<script>alert(1)</script>'] }, 'en');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('M9.5 · teach flow (parser reuse + trust rule)', () => {
  it('review reuses the M6 parser (product names are data, any UI locale)', () => {
    const v = validateExtracted(parsePriceLines('帆布袋 1.05美元 500个起\n保温杯 $2.60 MOQ 1000\n随便聊两句', 'USD'));
    expect(v.accepted.length).toBeGreaterThanOrEqual(2);
    expect(v.accepted[0]!.name).toContain('帆布袋');
    expect(v.accepted[0]!.price).toEqual(usd('1.05'));
  });

  it('a price-less line is said to have no price yet in the review, never auto-priced', () => {
    const en = reviewPage('新款化妆包', 'en');
    expect(en).toContain(t('en', 'import.row.noPrice'));
    expect(en).toContain('name="price:l1" value=""');
    expect(en).toContain('action="/app/products/import/');
    expect(reviewPage('新款化妆包', 'zh')).toContain(t('zh', 'import.row.noPrice'));
  });

  it('rejected reasons localize from the reason code', () => {
    const text = 'x\n帆布袋 $1\n帆布袋 $1'; // too-short name + duplicate
    expect(reviewPage(text, 'en')).toMatch(/name unclear|duplicate/i);
    expect(reviewPage(text, 'zh')).toMatch(/名字没认出来|重复了/);
  });

  it('add form promises nothing is enabled before confirmation — per locale', () => {
    // Phase 9 (V1-333) — said in the owner's words: offered to customers, not "enabled".
    expect(renderAddForm('zh')).toContain('确认之前，什么都不会提供给客户');
    const en = renderAddForm('en');
    expect(en).toContain(t('en', 'product.teach'));
    expect(en).toContain('Nothing is offered to customers until you confirm');
    expect(en).not.toMatch(/enabled/i);
  });
});

describe('M9.5 · owner language + mobile (every locale)', () => {
  it('no technical / AI vocabulary', () => {
    for (const l of LOCALES) {
      let html = renderProductList(items, l) + renderProductDetail(detail, l) + renderAddForm(l);
      // Match the named message, removing only its approved visible quotation.
      // Other words in that same message still reach the vocabulary scan.
      for (const key of Object.keys(SHOPIFY_SCREEN_LABELS)) {
        const copy = t(l, key as MessageKey);
        html = html.replaceAll(esc(copy), esc(withoutShopifyScreenLabels(key, copy)));
      }
      // Input names and CSS classes are not words the owner reads.
      const all = html.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]*>/g, ' ').toLowerCase();
      for (const banned of ['ai', 'llm', 'model', 'api', 'token', 'database', 'webhook', '模型', '人工智能', 'retrieval', 'embedding']) {
        const hit = /^[a-z ]+$/.test(banned) ? new RegExp(`\\b${banned}\\b`).test(all) : all.includes(banned);
        expect(hit, `${l}:"${banned}"`).toBe(false);
      }
    }
  });
  it('no tables', () => { expect(renderProductList(items, 'en')).not.toContain('<table'); });
});

/**
 * D1 — "Needs a price" beside a price. Every imported product said that, and
 * what it actually needed was one page away and unnamed. The badge now says
 * which of three different things is missing.
 */
describe('D1 · the badge says WHAT is missing', () => {
  it('five states from four facts, and a priced product never reads "needs a price"', async () => {
    const { productStatus } = await import('../../src/api/web/products.js');
    const f = { findable: true };
    expect(productStatus({ isActive: false, hasPrice: false, hasLimits: false, ...f })).toBe('needs_price');
    expect(productStatus({ isActive: true, hasPrice: false, hasLimits: true, ...f }), 'no price is never learned').toBe('needs_price');
    expect(productStatus({ isActive: false, hasPrice: true, hasLimits: false, ...f })).toBe('needs_limits');
    expect(productStatus({ isActive: false, hasPrice: true, hasLimits: true, ...f })).toBe('not_offered');
    expect(productStatus({ isActive: true, hasPrice: true, hasLimits: true, ...f })).toBe('learned');
    // T3 — offered and priced, but found by no name: never "ready".
    expect(productStatus({ isActive: true, hasPrice: true, hasLimits: true, findable: false })).toBe('not_findable');
  });

  it('the list names the next step once, with a way there, and shows what the import said', () => {
    const waiting: ProductListItem[] = [
      { ...items[0]!, id: 'w1', learned: false, status: 'needs_limits', isActive: false },
      { ...items[0]!, id: 'w2', learned: false, status: 'needs_limits', isActive: false },
      { ...items[0]!, id: 'o1', learned: false, status: 'not_offered', isActive: false },
    ];
    const html = renderProductList(waiting, 'en', { text: 'Added 3 products.', bad: false });
    expect(html).toContain('Added 3 products.');
    expect(html).toContain(t('en', 'product.list.needLimits', { n: 2 }));
    expect(renderProductList([waiting.find((item) => item.id === 'w1')!], 'en')).toContain('One product has a price');
    expect(html).toContain('href="/app/assistant/prices"');
    expect(html.split(t('en', 'product.status.needsLimits')).length - 1).toBe(2);
    expect(html).toContain(t('en', 'product.status.notOffered'));
    expect(html).not.toContain(t('en', 'product.status.needsConfirm'));
    expect(renderProductList(items, 'en'), 'nothing waiting, nothing said').not.toContain(t('en', 'product.list.needLimits.link'));
  });
});

