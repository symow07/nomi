import { describe, expect, it } from 'vitest';
import { clauseOf, cutPhrase } from '../../src/core/owner/draftCut.js';

// Jury fix D5 (DESK-29, AGENT-6) — taking a claim or a figure out of a draft.
const draft = 'Hi Anna! It is $1.45/pc FOB Ningbo, lead time 25 days, CE certified. Want a sample?';

describe('D5 — the clause that carries a claim, taken out', () => {
  it('the last clause goes with the comma before it; the sentence keeps its full stop', () => {
    const c = cutPhrase(draft, 'CE certified')!;
    expect(c.text).toBe('Hi Anna! It is $1.45/pc FOB Ningbo, lead time 25 days. Want a sample?');
    expect(c.clean).toBe(true);
  });
  it('a clause that also carries the price is not a clean cut: only the phrase goes', () => {
    const c = cutPhrase(draft, 'FOB')!;
    expect(c.clean).toBe(false);
    expect(c.text).toBe('Hi Anna! It is $1.45/pc Ningbo, lead time 25 days, CE certified. Want a sample?');
  });
  it('a one-clause sentence goes whole', () => {
    const c = cutPhrase('Thanks for asking. All our bags are BPA-free. Anything else?', 'BPA-free')!;
    expect(c.text).toBe('Thanks for asking. Anything else?');
    expect(c.clean).toBe(true);
  });
  it('the first clause goes with the comma after it, and the next one opens the sentence', () => {
    const c = cutPhrase('CE certified, these ship in a week.', 'CE certified')!;
    expect(c.text).toBe('These ship in a week.');
  });
  it('a decimal point and a thousands comma do not end a sentence or a clause', () => {
    expect(clauseOf('It costs $1,450.50 FOB Ningbo, lead time 25 days.', 'lead time')).toBe('lead time 25 days');
    expect(clauseOf('It costs $1,450.50 FOB Ningbo, lead time 25 days.', 'FOB')).toBe('It costs $1,450.50 FOB Ningbo');
  });
  it('Chinese commas and full stops', () => {
    const c = cutPhrase('单价1.45美元，交期25天，CE认证。需要样品吗？', 'CE认证')!;
    expect(c.text).toBe('单价1.45美元，交期25天。需要样品吗？');
  });
  it('a figure: its clause goes', () => {
    expect(cutPhrase(draft, '25')!.text).toBe('Hi Anna! It is $1.45/pc FOB Ningbo, CE certified. Want a sample?');
  });
  it('a figure is found whole, never inside a larger one', () => {
    expect(clauseOf('4 pieces, ships in 12 days, plus 2 extras.', '2')).toBe('plus 2 extras');
    expect(cutPhrase('Ships in 12 days.', '2')).toBeNull();
  });
  it('a phrase that is not there: null', () => {
    expect(cutPhrase(draft, 'ISO 9001')).toBeNull();
    expect(clauseOf(draft, '')).toBeNull();
  });
});
