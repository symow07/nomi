import { describe, it, expect } from 'vitest';
import { unitCounted } from '../../src/core/owner/i18n/units.js';
import { unitFor, unitLabel } from '../../src/api/web/products.js';
import { orderConfirmedReply } from '../../src/core/conversation/templates.js';

/**
 * 2026-11-30 — "2 item". A product's unit is a code whose label is the word for ONE; beside a count of several the
 * languages that tell one from many (English, Spanish, French) take their word for many. The owner's pages go through
 * `unitFor`; the customer's fixed sentences through the templates' own table.
 */
describe('a unit beside a count', () => {
  it('English, Spanish and French count it; Chinese and Arabic write the one word', () => {
    expect([0, 1, 2, 12].map((n) => unitFor('en', 'item', n))).toEqual(['items', 'item', 'items', 'items']);
    expect([1, 2].map((n) => unitFor('en', 'box', n))).toEqual(['box', 'boxes']);
    expect([1, 2].map((n) => unitFor('es', 'item', n))).toEqual(['unidad', 'unidades']);
    // French counts nought as one.
    expect([0, 1, 2].map((n) => unitFor('fr', 'bottle', n))).toEqual(['bouteille', 'bouteille', 'bouteilles']);
    for (const locale of ['zh', 'ar'] as const) expect(unitFor(locale, 'item', 5)).toBe(unitLabel(locale, 'item'));
  });

  it('leaves an abbreviation and the owner\'s own word as written', () => {
    for (const unit of ['pcs', 'kg', 'ml', 'dozen', 'rolls of 50']) expect(unitFor('en', unit, 3)).toBe(unitLabel('en', unit));
    expect(unitCounted('en', 'tin', 'tin', 3)).toBe('tin');
  });

  it('the confirmation a customer is sent counts it too, in each language that does', () => {
    const say = (quantity: number, unit: string, language?: 'en' | 'fr' | 'es' | 'zh') =>
      orderConfirmedReply({ orderReference: 'ORD-1', productName: 'Lip tint', quantity, unit, ...(language ? { language } : {}) });
    expect(say(2, 'item')).toContain('2 items of Lip tint');
    expect(say(1, 'item')).toContain('1 item of Lip tint');
    expect(say(3, 'box')).toContain('3 boxes of Lip tint');
    expect(say(40, 'pcs')).toContain('40 pcs of Lip tint');
    expect(say(40, 'boxes')).toContain('40 boxes of Lip tint');
    expect(say(2, 'pair', 'fr')).toContain('2 paires');
    expect(say(1, 'set', 'es')).toContain('1 juego');
    expect(say(2, 'carton', 'zh')).toContain('2箱');
  });
});
