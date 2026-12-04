import { describe, it, expect } from 'vitest';
import { normalizePhone, phoneVariants } from '../../src/core/channel/phone.js';

/**
 * The same WhatsApp account, written two ways (2026-12-04): Mexico's old mobile "1" and Brazil's ninth digit. The
 * owner types one form, WhatsApp writes from the other; every comparison asks for both.
 */
const twins = (typed: string) => phoneVariants(normalizePhone(typed)!);

describe('phone twins · Mexico and Brazil', () => {
  it('Mexico: the typed number and the WhatsApp id with its "1" are each other\'s twin', () => {
    expect(twins('+52 55 1234 5678')).toEqual(['525512345678', '5215512345678']);
    expect(twins('5215512345678')).toEqual(['5215512345678', '525512345678']);
  });

  it('Brazil: a mobile with its ninth digit and the eight-digit id it joined WhatsApp with', () => {
    expect(twins('+55 11 98123 4567')).toEqual(['5511981234567', '551181234567']);
    // A mobile given after 2016 that begins 9 1… never had an eight-digit id: no twin.
    expect(twins('+55 11 91234 5678')).toEqual(['5511912345678']);
    expect(twins('551182345678')).toEqual(['551182345678', '5511982345678']);
    expect(twins('+55 21 98765 4321')).toEqual(['5521987654321', '552187654321']);
  });

  it('a Brazilian landline (2–5) has no twin; an area code cannot start or end in 0', () => {
    expect(twins('+55 11 3123 4567')).toEqual(['551131234567']);
    expect(twins('+55 01 91234 5678')).toEqual(['5501912345678']);
    expect(twins('+55 10 91234 5678')).toEqual(['5510912345678']);
  });

  it('every other number is only itself — the UAE, the US, a Mexican number of the wrong length', () => {
    for (const n of ['971500001234', '14155550123', '52551234567', '4915112345678']) expect(phoneVariants(n)).toEqual([n]);
  });

  it('twins are symmetric: each one\'s twin is the other', () => {
    for (const n of ['525512345678', '5215512345678', '5511981234567', '551182345678']) {
      const [, twin] = phoneVariants(n);
      expect(phoneVariants(twin!)).toEqual([twin, n]);
    }
  });
});
