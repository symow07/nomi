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

  it('pack, box and bottle have their word in every language the confirmation speaks', () => {
    const say = (unit: string, language: 'fr' | 'es' | 'pt' | 'ar' | 'zh') =>
      orderConfirmedReply({ orderReference: 'ORD-1', productName: 'Lip tint', quantity: 2, unit, language });
    for (const language of ['fr', 'es', 'pt', 'ar', 'zh'] as const) {
      // The code itself, as a word after the figure, is what must not be left (French "paires" and "cartons" begin with theirs).
      for (const unit of ['pack', 'box', 'bottle', 'item', 'pair', 'set', 'carton']) expect(say(unit, language), `${language} ${unit}`).not.toMatch(new RegExp(`2 ?${unit}\\.`));
    }
    expect(say('box', 'fr')).toContain('2 boîtes');
    expect(say('bottle', 'zh')).toContain('2瓶');
  });

  it('a unit that is the owner\'s own word is never read as something the table inherits', () => {
    for (const unit of ['constructor', 'toString', 'valueOf', '__proto__']) {
      expect(unitFor('en', unit, 2)).toBe(unit);
      expect(orderConfirmedReply({ orderReference: 'ORD-1', productName: 'P', quantity: 2, unit })).toContain(`2 ${unit} of P`);
      expect(orderConfirmedReply({ orderReference: 'ORD-1', productName: 'P', quantity: 2, unit, language: 'fr' })).toContain(`2 ${unit}`);
    }
  });
});
