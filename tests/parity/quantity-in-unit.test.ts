import { describe, it, expect } from 'vitest';
import { quantityIn, perOneOf } from '../../src/api/web/units.js';
import { moneyOf } from '../../src/core/types/money.js';
import { t } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * The public-site pass (2026-11-28) — a quote is counted in the product's own unit. A clothing brand's quote box read
 * "2 pcs · $58.00/pc"; a product sold by the item reads "2 items · $58.00/item". "pcs" stays where it is the unit, or
 * where no product is known. And the label example is no longer a trade word ("like wholesale").
 */
const plain = (s: string): string => s.replace(/[⁦-⁩‎‏]/g, '').replace(/[  ]/g, ' ');

describe('a quantity in the product’s own unit', () => {
  it('counts items as items, in English', () => {
    expect(plain(quantityIn('en', 2, 'item'))).toBe('2 items');
    expect(plain(quantityIn('en', 1, 'item'))).toBe('1 item');
    expect(plain(perOneOf('en', moneyOf('58.00', 'USD'), 'item'))).toBe('$58.00/item');
  });
  it('keeps pcs where pcs is the unit, or none is known', () => {
    expect(plain(quantityIn('en', 5000, 'pcs'))).toBe('5,000 pcs');
    expect(plain(quantityIn('en', 5000, null))).toBe('5,000 pcs');
    expect(plain(perOneOf('en', moneyOf('1.45', 'USD'), null))).toBe('$1.45/pc');
  });
  it('never says pcs for an item, in any language', () => {
    for (const l of LOCALES) {
      const pcs = t(l, 'product.unit.pcs');
      expect(plain(quantityIn(l, 3, 'item')), l).not.toContain(pcs === t(l, 'product.unit.item') ? '\u0000' : pcs);
    }
  });
  it('gives the label example without a trade word', () => {
    for (const l of LOCALES) expect(t(l, 'labels.placeholder').toLowerCase(), l).not.toMatch(/wholesale|批发|جملة|mayorista|grossiste/);
  });
});
