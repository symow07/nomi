import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildBasket, basketFigures, basketContext, linesHeard } from '../../src/core/commerce/basket.js';
import { holdReasonOf } from '../../src/core/conversation/hold.js';
import { guardNumerals } from '../../src/core/safety/numerals.js';
import { usd, moneyOf } from '../../src/core/types/money.js';
import { ANALYSIS_SCHEMA } from '../../src/llm/outputSchemas.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import type { Quote } from '../../src/core/types/commerce.js';
import type { ConversationState } from '../../src/core/types/conversation.js';

/**
 * Jury fix B8 (AGENT-30, AGENT-M12) — several products priced as one order: each line by the one quote engine, the
 * total their sum, every figure sourced for the numeral guard, and the reply held for the owner.
 */
const quote = (productId: string, qty: number, unit: string, total: string, currency: 'USD' | 'EUR' = 'USD'): Quote => ({
  productId, quantity: { value: qty }, unitPrice: moneyOf(unit, currency), discountPct: 0, total: moneyOf(total, currency),
  moq: null, leadTimeDays: null, leadTimeBlocked: null, requiresHuman: false, contradicts: null, appliedRules: [],
} as unknown as Quote);

describe('B8 · a basket', () => {
  const b = buildBasket([{ name: 'Rose lipstick', quote: quote('p1', 2, '12.50', '25') }, { name: 'Blush', quote: quote('p2', 1, '18', '18') }])!;
  it('two products: their lines and the sum, exactly', () => {
    expect(b.total).toEqual(usd('43'));
    expect(b.lines.map((l) => [l.name, l.quantity, l.unitPrice.amount, l.lineTotal.amount])).toEqual([['Rose lipstick', 2, '12.5', '25'], ['Blush', 1, '18', '18']]);
    expect(basketContext(b)).toEqual({ lines: [
      { product: 'Rose lipstick', quantity: 2, unit_price: '12.5', line_total: '25' }, { product: 'Blush', quantity: 1, unit_price: '18', line_total: '18' }],
    total: '43', currency: 'USD' });
  });
  it('one product, the same product twice, or two currencies: no basket', () => {
    expect(buildBasket([{ name: 'A', quote: quote('p1', 1, '1', '1') }])).toBeNull();
    expect(buildBasket([{ name: 'A', quote: quote('p1', 1, '1', '1') }, { name: 'A', quote: quote('p1', 2, '1', '2') }])).toBeNull();
    expect(buildBasket([{ name: 'A', quote: quote('p1', 1, '1', '1') }, { name: 'B', quote: quote('p2', 1, '1', '1', 'EUR') }])).toBeNull();
  });
  it('a product heard twice is one line of both quantities, never the first alone', () => {
    const l = (productId: string, quantity: number | null) => ({ productId, quantity });
    expect(linesHeard([l('p1', 2), l('p2', 1), l('p1', 1)])).toEqual([l('p1', 3), l('p2', 1)]);
    expect(linesHeard([l('p1', null), l('p1', 2), l('p2', null), l('p2', null)])).toEqual([l('p1', 2), l('p2', null)]);
    expect(linesHeard([l('p1', 2), l('p1', null)])).toEqual([l('p1', 2)]);
    expect(linesHeard([])).toEqual([]);
  });
  it('the reply may say every line and the total, and nothing else', () => {
    const state = { quantity: null } as unknown as ConversationState;
    const allow = basketFigures(b);
    const ok = guardNumerals({ reply: '2 Rose lipsticks at $12.50 ($25) and 1 Blush at $18: $43 in all.', quote: null, state, clientText: '2 lipsticks in rose and 1 blush', allow });
    expect(ok.ok).toBe(true);
    const off = guardNumerals({ reply: '2 Rose lipsticks and 1 Blush: $40 in all.', quote: null, state, clientText: '2 lipsticks in rose and 1 blush', allow });
    expect(off.ok).toBe(false);
  });
  it('the reply waits for the owner, with its own reason in every language', () => {
    expect(holdReasonOf({ provenance: 'typed', quote: null, turnText: 'x', severalProducts: true })).toBe('several_products');
    for (const l of LOCALES) expect(messages[l]['inbox.draft.held.several_products'], l).toBeTruthy();
  });
  it('the analyser is asked for order_lines; the writer reads the basket section only when there is one', () => {
    expect(JSON.stringify(ANALYSIS_SCHEMA)).toContain('order_lines');
    expect(readFileSync('prompts/analysis.txt', 'utf8')).toContain('order_lines:');
    expect(readFileSync('prompts/response-basket.txt', 'utf8')).toContain('CONTEXT.basket');
    expect(readFileSync('prompts/response.txt', 'utf8')).not.toContain('basket');
  });
});

describe('B8 · the parts of a message that names several things', () => {
  it('splits at commas and "and" in each language; one part is nothing more to look up', async () => {
    const { orderParts } = await import('../../src/core/commerce/basket.js');
    expect(orderParts('How much for 2 rose lipsticks and 1 blush?')).toEqual(['How much for 2 rose lipsticks', '1 blush?']);
    expect(orderParts('2 rouges à lèvres et 1 blush')).toEqual(['2 rouges à lèvres', '1 blush']);
    expect(orderParts('口红2支，腮红1个')).toEqual(['口红2支', '腮红1个']);
    expect(orderParts('How much is the rose lipstick?')).toEqual([]);
    expect(orderParts('Brand new')).toEqual([]);
  });
});
