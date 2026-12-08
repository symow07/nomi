import { describe, it, expect } from 'vitest';
import { packFor, PACK_CASES, packNamesProduct } from '../../src/core/owner/practicePack.js';
import { packSays, renderTryThis } from '../../src/api/web/sandbox.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import type { MessageKey } from '../../src/core/owner/i18n/messages.js';

/** Jury fix B5 — Practice's cases for the workspace's own kind of business (STRAT-11, for D12). */
describe('B5 · practice cases by kind', () => {
  it('a cosmetics brand gets shade and sensitive skin; clothing size and returns; a service a booking and a duration', () => {
    expect(packFor('cosmetics', 'brand')).toEqual(['shade', 'sensitive_skin']);
    expect(packFor('apparel', 'online_shop')).toEqual(['size', 'return_fit']);
    expect(packFor(null, 'services')).toEqual(['booking', 'how_long']);
    expect(packFor('other', 'agency')).toEqual(['booking', 'how_long']);
    // A salon that sells its own creams: both, and never more than four.
    expect(packFor('cosmetics', 'services')).toEqual(['shade', 'sensitive_skin', 'booking', 'how_long']);
  });

  it('a business that is none of these gets none: D12\'s five are its practice', () => {
    expect(packFor(null, null)).toEqual([]);
    expect(packFor('other', 'manufacturer')).toEqual([]);
    expect(packFor('nonsense', 'retail')).toEqual([]);
  });

  it('every case has its label and its customer line in every locale; a product case names the seller\'s own product', () => {
    for (const locale of LOCALES) {
      for (const c of PACK_CASES) {
        for (const k of [`practice.b5.try.${c}`, `practice.b5.say.${c}`]) {
          expect(t(locale, k as MessageKey), `${locale} ${k}`).not.toBe(k);
        }
        const line = packSays(locale, c, 'Rose lip oil');
        expect(line.includes('Rose lip oil'), `${locale} ${c}`).toBe(packNamesProduct(c));
        expect(line).not.toMatch(/\{product\}/);
      }
    }
  });

  it('the card lists the pack under its own heading, each a button posting pack.<case>, ticked once asked', () => {
    const html = renderTryThis({ items: ['found_by_name', 'retail_price', 'discount_held', 'bot_answered', 'person_handoff', 'handed_over'],
      seen: new Set(), left: 10, limit: 50, pack: [{ c: 'size', asked: true }, { c: 'return_fit', asked: false }] }, 'en');
    expect(html).toContain('For your kind of business');
    expect(html).toContain('value="pack.size"');
    expect(html).toContain('value="pack.return_fit"');
    expect(html.match(/Asked/g)).toHaveLength(1);
    // None left today: the pack's buttons are off too.
    const none = renderTryThis({ items: ['retail_price'], seen: new Set(), left: 0, limit: 50, pack: [{ c: 'shade', asked: false }] }, 'en');
    expect(none.match(/disabled/g)?.length).toBe(2);
  });
});
