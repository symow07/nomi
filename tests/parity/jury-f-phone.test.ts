import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sectionChooser } from '../../src/api/web/sections.js';
import { SPLIT_CSS } from '../../src/api/web/splitStyle.js';
import { CONVERSATION_CSS } from '../../src/api/web/conversationStyle.js';

/**
 * JURY FIXES, THREAD F (2026-12-07) — the phone shell and the shared language work.
 *   F1  a phone's conversation is full screen: no tab bar (conversation-phone.test.ts holds the band on the edge);
 *   F2  one phone header: every chooser is drawn the same way and is the page's title wherever the heading says the
 *       page's or the area's name; the Settings chooser is a left-aligned list that opens on the Settings search;
 *   F3  Today's money line in Arabic: each label and its figure one isolate, so the pairs keep their order.
 * F4's checks are the A3 "english" check (build-checks.test.ts, every area) and its walk over real rows
 * (tests/integration/surface-walk.test.ts).
 */
const phoneBlock = (css: string): string => {
  const at = css.indexOf('@media (max-width:720px) {');
  expect(at).toBeGreaterThanOrEqual(0);
  let depth = 0, i = css.indexOf('{', at);
  const start = i + 1;
  for (; i < css.length; i++) { if (css[i] === '{') depth++; else if (css[i] === '}' && --depth === 0) break; }
  return css.slice(start, i);
};

describe('F2 · one phone header', () => {
  it('the chooser is the title where the heading says the area\'s name (Products over "All products")', () => {
    const html = sectionChooser('en', 'products', '/app/products', '<main><h1 class="page">Products</h1></main>');
    expect(html).toContain('<details class="area-chooser" data-titled>');
    const fr = sectionChooser('fr', 'customers', '/app/customers', '<main><h1 class="page">Tous les clients</h1></main>');
    expect(fr).toContain('data-titled');
    // a heading that says more than the page's name keeps its place under the chooser
    expect(sectionChooser('en', 'assistant', '/app/assistant', '<main><h1 class="page">Lily</h1></main>')).not.toContain('data-titled');
  });
  it('every chooser on a phone: the page\'s name at the title size, the area small over it, the arrow beside it', () => {
    const phone = SPLIT_CSS.slice(SPLIT_CSS.indexOf('Jury fix F2'));
    expect(phone).toContain('.area-chooser > summary .ac-page { font-size:var(--font-size-overview-phone); font-weight:600;');
    expect(phone).toContain('.content:has(> .area-nav > .area-chooser:not([data-titled])) > main h1.page { font-size:var(--font-size-title); }');
    expect(phone).toContain('.area-nav .area-chooser > div > a { justify-content:flex-start;');
  });
  it('the Settings chooser opens on the Settings search; no other area\'s does', () => {
    const s = sectionChooser('ar', 'settings', '/app/settings/business/hours', '<main><h1 class="page">x</h1></main>');
    expect(s).toMatch(/<summary>[\s\S]*?<\/summary><div><form class="sect-search ac-find" method="get" action="\/app\/settings" role="search">/);
    expect(s).toContain('name="q"');
    expect(sectionChooser('en', 'customers', '/app/customers', '')).not.toContain('ac-find');
  });
});

describe('F1 · a phone conversation is full screen', () => {
  it('the tab bar is not drawn on a conversation; the page\'s own way back stays', () => {
    expect(phoneBlock(CONVERSATION_CSS)).toContain('.owner-shell .layout:has(.conversation-workspace) > nav.side { display:none; }');
  });
});

describe('F3 · Arabic money pairs', () => {
  it('Today\'s income and expenses are each one isolate', () => {
    const src = readFileSync(new URL('../../src/api/web/splitToday.ts', import.meta.url), 'utf8');
    expect(src).toContain(`<p class="sp-inout"><bdi>\${esc(t(locale, 'area1.money.income'`);
    expect(src).toContain(`<p class="sp-inout"><bdi>\${esc(t(locale, 'area1.money.expenses'`);
  });
});
