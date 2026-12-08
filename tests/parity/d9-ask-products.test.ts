import { describe, expect, it } from 'vitest';
import { productsNamedIn } from '../../src/pipeline/askAsCustomer.js';
import { renderAskBox } from '../../src/api/web/askAsCustomer.js';

// Live D9 check (2026-12-08): "Which one do you mean — black or natural?" showed "no product" under where the answer came from.
const found = [
  { productId: 'p-natural', name: 'Canvas tote bag 12oz natural' },
  { productId: 'p-black', name: 'Canvas tote bag 12oz black' },
  { productId: 'p-black', name: 'Canvas tote bag 12oz black' },
  { productId: 'p-mug', name: 'Enamel mug' },
];

describe('D9 · where the answer came from names the products a which-one reply names', () => {
  it('lists every product the reply names, once each, in the reply\'s order', () => {
    expect(productsNamedIn('Which one do you mean — Canvas tote bag 12oz black or Canvas tote bag 12oz natural?', found))
      .toEqual([{ id: 'p-black', name: 'Canvas tote bag 12oz black' }, { id: 'p-natural', name: 'Canvas tote bag 12oz natural' }]);
  });
  it('names nothing the reply does not say', () => {
    expect(productsNamedIn('Hello! I don\'t have our shipping coverage confirmed.', found)).toEqual([]);
  });
  it('the box links each of them', () => {
    const html = renderAskBox('en', { ok: true, question: 'How much is the tote?', reply: 'Which one?', path: 'model', handed: false, toYou: [], facts: [],
      products: [{ id: 'p-black', name: 'Canvas tote bag 12oz black' }, { id: 'p-natural', name: 'Canvas tote bag 12oz natural' }] });
    expect(html).toContain('/app/assistant/knowledge/products/p-black');
    expect(html).toContain('/app/assistant/knowledge/products/p-natural');
    expect(html).not.toContain('No taught fact and no product');
  });
});
