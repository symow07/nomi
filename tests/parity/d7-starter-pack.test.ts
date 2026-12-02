import { describe, it, expect } from 'vitest';
import { starterPackFor, renderStarterPack, STARTER_QUESTIONS } from '../../src/api/web/starterPack.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';
import type { MessageKey } from '../../src/core/owner/i18n/messages.js';

// Jury fix D7b (STRAT-M9) — starter packs by kind, on Knowledge's "Needs an answer".
describe('D7b — the pack is read from what the owner said', () => {
  it('a beauty brand, a clothing shop, a service business; anyone else none', () => {
    expect(starterPackFor('brand', 'cosmetics')).toBe('beauty');
    expect(starterPackFor('online_shop', 'apparel')).toBe('clothing');
    expect(starterPackFor('agency', null)).toBe('services');
    expect(starterPackFor('services', 'cosmetics')).toBe('services');
    expect(starterPackFor('brand', 'other')).toBeNull();
    expect(starterPackFor('manufacturer', null)).toBeNull();
  });
});

describe('D7b — each question opens the teach form, already written, and leaves once taught', () => {
  for (const l of LOCALES) {
    it(l, () => {
      const html = renderStarterPack({ pack: 'beauty', taught: new Set() }, l);
      expect(html).toContain(`<h2>${esc(t(l, 'd7.pack.beauty'))}</h2>`);
      for (const q of STARTER_QUESTIONS.beauty) {
        const said = t(l, `d7.q.beauty.${q}` as MessageKey);
        expect(html, `${l} ${q}`).toContain(`>${esc(said)}</a></li>`);
        expect(html).toContain(esc(new URLSearchParams({ view: 'facts', teach: said }).toString()));
      }
      expect(html).toContain('href="/app/settings/business/selling/product-claims"');
      const first = t(l, 'd7.q.beauty.shades');
      const taught = renderStarterPack({ pack: 'beauty', taught: new Set([first.toLocaleLowerCase().replace(/[\s?？؟.!。]+$/u, '')]) }, l);
      expect(taught).not.toContain(`>${esc(first)}</a>`);
      expect(renderStarterPack({ pack: null, taught: new Set() }, l)).toBe('');
      // A service business is not pointed at product claims.
      expect(renderStarterPack({ pack: 'services', taught: new Set() }, l)).not.toContain('product-claims');
    });
  }
});
