/**
 * The page-by-page critique of 2026-12-09, bundle 1 (rule 149): the pages stop contradicting each other and themselves.
 * Source-level pins: each of these went wrong once without any test noticing.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALIGN_CSS } from '../../src/api/web/alignStyle.js';
import { SENDING_PAGES } from '../../src/api/web/sendingStatus.js';
import { t } from '../../src/api/web/say.js';

const src = (p: string): string => readFileSync(p, 'utf8');

describe('UI critique bundle 1 · one truth per fact', () => {
  it('an empty action column is hidden only in a table that has one: no other table loses its last heading', () => {
    expect(ALIGN_CSS).toContain('table:has(td.bk-act):not(:has(td.bk-act > *)) :is(th:last-child, td.bk-act)');
    expect(ALIGN_CSS).not.toMatch(/main table:not\(:has\(td\.bk-act > \*\)\) :is\(th:last-child/);
  });

  it('Alerts and the Assistant overview count who needs the owner with the one number the rail and Today use', () => {
    for (const p of ['src/api/web/alertsList.ts', 'src/api/web/assistantOverview.ts']) expect(src(p), p).toContain('needsYouCount()');
  });

  it('Going live carries the sending mark beside its answer, and is given the state to draw it from', () => {
    expect(src('src/api/web/factory.ts')).toContain("'factory.ready.answer.live', { name }))} ${sendingMarkHere(locale)}");
    expect(SENDING_PAGES.test('/app/assistant/go-live')).toBe(true);
    expect(SENDING_PAGES.test('/app/assistant/go-live?x=1')).toBe(true);
    expect(SENDING_PAGES.test('/app/assistant')).toBe(false);
  });

  it('Prices ticks no answer the owner has not given', () => {
    const s = src('src/api/web/priceRules.ts');
    expect(s).toContain('required');
    expect(s).toContain('rulePct === null');
  });

  it('"Country and tax" is done only once the accounts are there', () => {
    expect(src('src/api/web/booksSetup.ts')).toContain('s.chart === undefined || s.chart > 0');
  });

  it('a follow-up is said to follow a price, not a quote, in every language', () => {
    for (const l of ['en', 'zh', 'ar', 'es', 'fr'] as const) {
      for (const k of ['followUp.title', 'followUp.intro', 'followUp.enabled', 'followUp.clock', 'followUp.source'] as const) {
        expect(t(l, k), `${l} ${k}`).not.toMatch(/quote|报价|presupuesto|devis|عرض السعر/);
      }
    }
  });
});
