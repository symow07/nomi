import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { plainText } from '../../src/core/safety/plainText.js';

/** Rule 149 (the owner, 2026-12-09: "without any underscores that AI keeps typing") — plain chat text. */
describe('rule 149 · the writer\'s words are made plain', () => {
  const cases: [string, string][] = [
    ['**Price:** 12.00 each', 'Price: 12.00 each'],
    ['It comes in _sand_ and *black*.', 'It comes in sand and black.'],
    ['__Ready__ in 5 days', 'Ready in 5 days'],
    ['## Sizes\n- S\n- M\n\n\n1. Pick one', 'Sizes\nS\nM\n\n1. Pick one'],
    ['[our page](https://halden.example/shop) has it', 'our page: https://halden.example/shop has it'],
    ['Use `code` HALDEN10', 'Use code HALDEN10'],
    ['***Sale***', 'Sale'],
    ['من فضلك _اختر_ مقاسًا', 'من فضلك اختر مقاسًا'],
    ['¡Hola! **Precio**: 12,00 €', '¡Hola! Precio: 12,00 €'],
    ['> quoted line\n---\nok', 'quoted line\n\nok'],
  ];
  for (const [from, to] of cases) {
    it(`${JSON.stringify(from)} → ${JSON.stringify(to)}`, () => {
      expect(plainText(from)).toBe(to);
      expect(plainText(plainText(from))).toBe(to);
    });
  }

  for (const kept of ['Mail a_b@shop.example or see https://x.example/a_b_c', 'snake_case stays', 'Ready in 5 days, 2 * 3 = 6', '您好！请问是哪一款？', 'Line one\nLine two']) {
    it(`leaves ${JSON.stringify(kept)} as it is`, () => {
      expect(plainText(kept)).toBe(kept);
    });
  }

  it('is applied where the writer\'s words are read, and where the reply box\'s tools are', () => {
    const src = readFileSync('src/llm/anthropic.ts', 'utf8');
    expect(src).toContain('const reply = read === null ? null : (plainText(read) || null);');
    expect(src).toContain("const out = block?.type === 'text' ? plainText(block.text) : '';");
  });

  it('the writer is told: plain text, complete facts, the business\'s own way of writing, never "Nomi"', () => {
    const prompt = readFileSync('prompts/response.txt', 'utf8');
    expect(prompt).toContain('FORMAT — plain chat text');
    expect(prompt).toContain('COMPLETE:');
    expect(prompt).toContain('HOUSE STYLE');
    expect(prompt).toContain('Never mention Nomi');
    expect(prompt).toContain('never sign a message at all');
  });
});

import { speakerContext } from '../../src/llm/anthropic.js';
describe('rule 149 · how the business writes reaches the writer, for tone only', () => {
  const business = { name: 'Halden Studio', kind: null, country: null, description: null };
  it('house_style is the owner\'s own replies, and absent when there are none', () => {
    expect(speakerContext({ name: 'Lily', role: null, note: null, business, houseStyle: ['hey! yes we do, which colour?'] }))
      .toMatchObject({ house_style: ['hey! yes we do, which colour?'] });
    expect(speakerContext({ name: 'Lily', role: null, note: null, business })).not.toHaveProperty('house_style');
  });
});
