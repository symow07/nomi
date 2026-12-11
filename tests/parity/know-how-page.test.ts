import { describe, expect, it } from 'vitest';
import { renderKnowsPage, knowsView, KNOWS_PATH } from '../../src/api/web/knowHowPage.js';
import { learnedFilter, type VaultRow, type LearnedRow } from '../../src/db/knowHow.js';
import { KNOW_HOW_VAULT } from '../../src/core/conversation/knowHowVault.js';
import { KNOW_HOW_SOURCES } from '../../src/core/conversation/knowHowSources.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { unisolatedFigures } from './isolates.js';

// Rule 160 — "What Nomi knows": the vault (rule 159) and the learned answers (rule 153), read only.
const entries: VaultRow[] = KNOW_HOW_VAULT.map((e) => ({ id: e.id, topic: e.topic, stage: e.stage, title: e.title, principle: e.principle,
  do: e.do, dont: e.dont, cues: e.cues, say: e.say ?? null, sources: e.sources, guided: e.id === 'price-is-too-high' ? 7 : 0, said: 0 }));
const sources = KNOW_HOW_SOURCES.map((s) => ({ id: s.id, kind: s.kind, title: s.title, author: s.author, year: s.year, url: s.url ?? null }));
const row = (o: Partial<LearnedRow>): LearnedRow => ({ id: 'r1', question: 'Do you ship to Canada?', answer: 'Yes, in 5 to 8 days.', language: 'en',
  source: 'sent_alone', whyNot: [], retiredBy: null, uses: 2, createdAt: new Date('2026-12-09T10:00:00Z'), ...o });

describe('rule 160 · What Nomi knows', () => {
  it('reads its view and filter from the address, safely', () => {
    expect(knowsView('learned')).toBe('learned');
    expect(knowsView('x')).toBe('vault');
    expect(learnedFilter('kept')).toBe('kept');
    expect(learnedFilter('<script>')).toBe('active');
  });

  it('shows every entry under its moment, its counts, and every work cited', () => {
    const html = renderKnowsPage('en', { view: 'vault', entries, sources });
    for (const e of KNOW_HOW_VAULT) expect(html).toContain(`id="kh-${e.id}"`);
    for (const s of KNOW_HOW_SOURCES) expect(html).toContain(`id="src-${s.id}"`);
    expect(html).toContain('Replies guided: 7');
    expect((html.match(/class="kh-mark"/g) ?? []).length).toBe(KNOW_HOW_VAULT.filter((e) => e.say).length);
    expect(html).not.toMatch(/<form\b/); // read only
  });

  it('marks the English know-how as English on every other language\'s page (rule 122), and fills the name', () => {
    for (const l of LOCALES) {
      const html = renderKnowsPage(l, { view: 'vault', entries, sources });
      expect(html, l).not.toContain('{name}');
      if (l !== 'en') expect(html, l).toContain(`<bdi lang="en" dir="ltr">${KNOW_HOW_VAULT[0]!.title.replace(/"/g, '&quot;')}</bdi>`);
    }
  });

  it('lists learned answers with the question they answered, and says why a kept one is not said again', () => {
    const counts = { active: 1, awaiting: 0, kept: 2 };
    const active = renderKnowsPage('en', { view: 'learned', filter: 'active', rows: [row({})], counts });
    expect(active).toContain('Do you ship to Canada?');
    expect(active).toContain('Said again: 2');
    expect(active).toContain(`href="${KNOWS_PATH}?view=learned&amp;show=kept"`);
    const kept = renderKnowsPage('en', { view: 'learned', filter: 'kept', counts,
      rows: [row({ id: 'a', whyNot: ['order'], source: 'sent_alone' }), row({ id: 'b', source: 'model_refused', whyNot: ['some_guard'] })] });
    expect(kept).toContain('About one customer’s order');
    expect(kept).toContain('A safety check stopped it');
    expect(renderKnowsPage('en', { view: 'learned', filter: 'awaiting', rows: [], counts })).toContain('No draft is waiting.');
  });

  it('right to left: every figure on the Arabic page is isolated', () => {
    const counts = { active: 1, awaiting: 0, kept: 1 };
    expect(unisolatedFigures(renderKnowsPage('ar', { view: 'vault', entries, sources }))).toEqual([]);
    expect(unisolatedFigures(renderKnowsPage('ar', { view: 'learned', filter: 'active', rows: [row({ language: 'ar', question: 'هل يصل خلال 3 أيام؟' })], counts }))).toEqual([]);
  });

  it('escapes what customers wrote', () => {
    const html = renderKnowsPage('en', { view: 'learned', filter: 'active', rows: [row({ question: '<img src=x>' })], counts: { active: 1, awaiting: 0, kept: 0 } });
    expect(html).not.toContain('<img src=x>');
  });
});
