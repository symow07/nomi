import { describe, it, expect } from 'vitest';
import { namesWanted, scriptLanguagesOf, scriptPattern, writtenIn, SCRIPT_LANGUAGES, type ScriptLanguage } from '../../src/core/onboard/scriptNames.js';
import { renderProductList, renderProductDetail, type ProductListItem, type ProductDetail } from '../../src/api/web/products.js';
import { languageCalled } from '../../src/api/web/namesWanted.js';
import { withWorkspace, type RequestScope } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';
import { formatList } from '../../src/core/owner/i18n/format.js';
import { usd } from '../../src/core/types/money.js';

describe('a name in each script the buyers write', () => {
  it('tells the scripts apart, and a Latin name is no script\'s', () => {
    expect(writtenIn('zh', '无纺布购物袋')).toBe(true);
    expect(writtenIn('zh', 'Non-woven bag')).toBe(false);
    expect(writtenIn('ar', 'حقيبة قماشية')).toBe(true);
    expect(writtenIn('ar', '无纺布购物袋')).toBe(false);
    expect(writtenIn('ru', 'холщовая сумка')).toBe(true);
    expect(writtenIn('ru', 'bolsa de tela')).toBe(false);
  });
  it('a name may mix scripts: «PP无纺布袋» is a Chinese name', () => {
    expect(writtenIn('zh', 'PP无纺布袋 40g')).toBe(true);
  });
  it('only the served languages with a script of their own are asked for, in a fixed order', () => {
    expect(scriptLanguagesOf(['en', 'zh', 'ar'])).toEqual(['zh', 'ar']);
    expect(scriptLanguagesOf(['ar', 'es', 'fr', 'ru'])).toEqual(['ar', 'ru']);
    expect(scriptLanguagesOf(['en', 'es', 'fr', 'pt', 'de', 'tr'])).toEqual([]);
  });
  it('what is wanted: the served script languages none of the names is in', () => {
    expect(namesWanted(['en', 'zh', 'ar'], ['Canvas tote', null])).toEqual(['zh', 'ar']);
    expect(namesWanted(['en', 'zh', 'ar'], ['Canvas tote', '帆布袋'])).toEqual(['ar']);
    expect(namesWanted(['en', 'zh', 'ar'], ['Canvas tote', '帆布袋', 'حقيبة قماشية'])).toEqual([]);
    expect(namesWanted(['en'], ['Canvas tote'])).toEqual([]);
  });
  it('one pattern, read the same by the database and the page: a bracket of code-point ranges', () => {
    for (const l of SCRIPT_LANGUAGES) expect(scriptPattern(l)).toMatch(/^\[(.-.)+\]$/u);
  });
});
const scope = (over: Partial<RequestScope>): RequestScope => ({
  name: 'Lily', several: false, outreach: false, setup: null,
  business: 'Westlake', needsYou: 0, zone: 'Asia/Shanghai', country: 'CN', ...over,
});

describe('the list and the product\'s page say it of each product', () => {
  const item = (namesWanted: readonly ScriptLanguage[]): ProductListItem => ({
    id: 'p1', name: 'Canvas tote', nameZh: null, sku: 'CT-1', moq: 100, unit: 'pcs',
    entryQty: 100, entryPrice: usd('1.2'), learned: true, status: 'learned', imageMatchable: true, isActive: true, namesWanted,
  });
  it('the list marks a product with no name in a served script, and only that one', () => {
    for (const l of LOCALES) {
      const html = withWorkspace(scope({}), () => renderProductList([item(['zh', 'ar']), { ...item([]), id: 'p2', name: 'Paper bag' }], l));
      const mark = `<span class="p-tag">${esc(t(l, 'product.list.noNameMark'))}</span>`;
      expect(html.split('/app/products/p2')[0], l).toContain(mark);
      expect(html.slice(html.indexOf('/app/products/p2')), l).not.toContain(mark);
    }
  });
  it('audit batch 5 · the missing languages are said once, above the list — never a line per language on every row', () => {
    for (const l of LOCALES) {
      const html = withWorkspace(scope({}), () => renderProductList(
        [item(['zh', 'ar']), { ...item(['ar']), id: 'p2', name: 'Paper bag' }, { ...item(['zh', 'ar']), id: 'p3', name: 'Jute bag' }], l));
      const line = esc(t(l, 'product.list.namesWanted', { mark: t(l, 'product.list.noNameMark'),
        languages: formatList(l, [languageCalled(l, 'zh'), languageCalled(l, 'ar')]) }));
      expect(html.split(line).length - 1, l).toBe(1);
      expect(html.indexOf(line), l).toBeLessThan(html.indexOf('class="prod"'));
      expect(html.split(`<span class="p-tag">${esc(t(l, 'product.list.noNameMark'))}</span>`).length - 1, l).toBe(3);
    }
  });
  it('the product\'s page says it where its names are, before the box that adds one', () => {
    const detail = (namesWanted: ProductDetail['namesWanted'], aliases: string[]): ProductDetail => ({
      id: 'p1', name: 'Canvas tote', nameZh: null, sku: 'CT-1', category: null, unit: 'pcs', moq: 100, leadTimeDays: null,
      customizable: false, learned: true, status: 'learned', imageMatchable: true, isActive: true,
      tiers: [{ minQty: 100, maxQty: null, unitPrice: usd('1.2') }], aliases, images: [], recentQuotes: [],
      photo: null, currency: 'USD', source: null, namesWanted,
    } as unknown as ProductDetail);
    for (const l of LOCALES) {
      for (const aliases of [['canvas tote'], []]) {
        const html = withWorkspace(scope({}), () => renderProductDetail(detail(['zh'], aliases), l));
        const names = html.indexOf('id="names"');
        const said = html.indexOf(esc(t(l, 'product.detail.noName', { language: languageCalled(l, 'zh') })));
        expect(said, `${l} ${aliases.length}`).toBeGreaterThan(names);
        expect(names, l).toBeGreaterThan(-1);
      }
      const fine = withWorkspace(scope({}), () => renderProductDetail(detail([], ['canvas tote', '帆布袋']), l));
      expect(fine, l).not.toContain(esc(t(l, 'product.detail.noName', { language: languageCalled(l, 'zh') })));
    }
  });
  it('ON #344 — a language only on the default list is a suggestion: one quiet line on the list, a caption on the product, no mark, no warning', () => {
    for (const l of LOCALES) {
      const html = withWorkspace(scope({}), () => renderProductList([{ ...item([]), namesSuggested: ['zh', 'ar'] }], l));
      const line = esc(t(l, 'product.list.namesSuggested', { languages: formatList(l, [languageCalled(l, 'zh'), languageCalled(l, 'ar')]) }));
      expect(html.split(line).length - 1, l).toBe(1);
      expect(html, l).toContain(`<p class="caption muted">${line}</p>`);
      expect(html, l).not.toContain(esc(t(l, 'product.list.noNameMark')));
      const detail = withWorkspace(scope({}), () => renderProductDetail({
        id: 'p1', name: 'Canvas tote', nameZh: null, sku: 'CT-1', category: null, unit: 'pcs', moq: 100, leadTimeDays: null,
        customizable: false, learned: true, status: 'learned', imageMatchable: true, isActive: true,
        tiers: [{ minQty: 100, maxQty: null, unitPrice: usd('1.2') }], aliases: ['canvas tote'], images: [], recentQuotes: [],
        photo: null, currency: 'USD', source: null, namesWanted: [], namesSuggested: ['ar'],
      } as unknown as ProductDetail, l));
      expect(detail, l).toContain(`<p class="caption muted">${esc(t(l, 'product.detail.nameSuggested', { language: languageCalled(l, 'ar') }))}</p>`);
      expect(detail, l).not.toContain(esc(t(l, 'product.detail.noName', { language: languageCalled(l, 'ar') })));
    }
  });
  it('nothing suggested: no line', () => {
    const html = withWorkspace(scope({}), () => renderProductList([item([])], 'en'));
    expect(html).not.toContain('Selling to people who write');
  });

  it('the language is named in the owner\'s own language', () => {
    expect(languageCalled('en', 'zh')).toBe('Chinese');
    expect(languageCalled('zh', 'zh')).toBe('中文');
    expect(languageCalled('ar', 'zh')).toBe('الصينية');
    expect(languageCalled('fr', 'ar')).toBe('arabe');
  });
});
