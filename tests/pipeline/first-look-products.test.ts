import { describe, it, expect } from 'vitest';
import { productsOf } from '../../src/pipeline/firstLook.js';

describe('the free first look reads only priced product lines (live check, 2026-12-08)', () => {
  it('drops customer questions pasted into the products box, even one with a number', () => {
    const pasted = 'Hi, how much is the canvas tote?\n\nDo you ship to Canada? How long does it take?\n\nCan I get a discount if I buy 20?';
    expect(productsOf(pasted, 'USD')).toEqual([]);
  });
  it('keeps a product with its price and drops one without', () => {
    const got = productsOf('Canvas tote $18\nLinen pouch', 'USD');
    expect(got.map((p) => p.name)).toEqual(['Canvas tote']);
  });
});
