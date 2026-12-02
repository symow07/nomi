import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderContactImportUpload, renderContactImportColumns, renderContactImportCheck, renderContactImportDone } from '../../src/api/web/contactImport.js';
import { renderStoreForms } from '../../src/api/web/storeImport.js';
import { renderGuide } from '../../src/api/web/guide.js';
import { shell } from '../../src/api/web/layout.js';
import { FIXTURE_CONTACT_IMPORT_COLUMNS as columns, FIXTURE_CONTACT_IMPORT_PREVIEW as preview, FIXTURE_CONTACT_IMPORT_CONFIRM as done, FIXTURE_SHOPIFY_REFUSALS, FIXTURE_SETUP_MILESTONES_PENDING as milestones, FIXTURE_SETUP_NOW as now } from '../fixtures/setupMinutes.js';
import { unisolatedEnglish } from './english-isolates.js';
import { linkedCss } from './linked-css.js';

const pages = {
  upload: () => renderContactImportUpload('ar'),
  columns: () => renderContactImportColumns(columns, 'ar'),
  check: () => renderContactImportCheck(preview, 'ar'),
  done: () => renderContactImportDone(done, 'ar'),
  shopify: () => renderStoreForms('ar', 'USD', null, { form: FIXTURE_SHOPIFY_REFUSALS.token_401 }),
  guide: () => renderGuide({ steps: [], next: 'products' }, 'ar', 'ياسمين', undefined, { milestones, now, canManage: true }),
  completed: () => renderGuide({ steps: [], next: null }, 'ar', 'ياسمين'),
};
describe('F3 · English fallback sweep of Arabic setup pages', () => {
  for (const [name, render] of Object.entries(pages)) it(name, () => {
    expect(unisolatedEnglish(shell({ locale: 'ar', title: 'Nomi', active: 'home', path: '/app/assistant/go-live', bodyHtml: render() }))).toEqual([]);
  });
  it('Go live (jury fix D3, which absorbed Getting started) heads itself in the reader\'s language', () => {
    const factory = readFileSync(new URL('../../src/api/web/factory.ts', import.meta.url), 'utf8');
    expect(factory).toContain(`<h1 class="page">\${esc(t(locale, 'business.row.live'))}</h1>`);
  });
  it('keeps a wrapping English help door and summary at the Arabic page edge', () => {
    const css = linkedCss(shell({ locale: 'ar', title: 'Nomi', active: 'products', path: '/app/products/add', bodyHtml: pages.shopify() }));
    expect(css).toMatch(/\[dir="rtl"\] \.store-token \.deeper>bdi\[lang="en"\][^{]*\{[^}]*text-align:end/);
    expect(css).toMatch(/\.gs-help>summary>bdi\[lang="en"\][^{]*\{[^}]*text-align:match-parent/);
  });
});
