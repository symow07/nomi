import { type Money, type Currency, currencySymbol, numeralOf } from '../types/money.js';
import { parseDecimal, roundDecimal, signOf } from '../types/decimal.js';
import { readTypedAmount } from './amount.js';

/** Only quote the owner's stated sample policy. Zero means free. An absent price or credit
 * policy is unknown, so do not invent a price, refund or shipping commitment. Capture the buyer's
 * address explicitly on the request instead of inferring it from a message. */

/** What she states about samples. Both halves, or she has stated nothing. */
export type SamplePolicy = {
  /** What one sample costs. `amount: 0` means free — a real answer. */
  readonly price: Money;
  /** Does the cost come off the first order? */
  readonly creditedOnFirstOrder: boolean;
  /** When she stated it, so a change is visible as a change. */
  readonly statedAt: Date;
};

export type SampleRefusal = { readonly kind: 'no_sample_policy' };

/** What a reply may say about samples, and which numbers it may contain. */
export function sampleAnswerContext(
  policy: SamplePolicy | null,
): { ok: true; note: string; allow: readonly number[] } | { ok: false; error: SampleRefusal } {
  if (!policy) return { ok: false, error: { kind: 'no_sample_policy' } };

  const free = signOf(policy.price.amount) === 0;
  // one sentence for free, not a branch with two identical arms.
  const note = free
    ? 'Samples are free.'
    : (policy.creditedOnFirstOrder
      ? `A sample costs ${currencySymbol(policy.price.currency)}${policy.price.amount}, and that comes off the first order.`
      : `A sample costs ${currencySymbol(policy.price.currency)}${policy.price.amount}.`);

  // Zero is not offered as a numeral: "0" in a reply is never a price a buyer
  // needs to read, and allowing it widens the guard for nothing.
  return { ok: true, note, allow: free ? [] : [numeralOf(policy.price)] };
}

export type SamplePolicyError = 'price_missing' | 'not_a_number' | 'ambiguous' | 'negative';

/** What she typed. No upper bound. A $200 sample of a machined part is ordinary, and a ceiling here would be this
 * module holding an opinion about her goods. Negative is refused because it is not a price; zero is accepted
 * because it is an answer. */
export function validateSamplePolicy(input: {
  readonly price: string | number | null | undefined;
  readonly creditedOnFirstOrder: boolean;
  readonly currency: Currency;
  readonly now: Date;
}): { ok: true; value: SamplePolicy } | { ok: false; error: SamplePolicyError } {
  if (input.price === null || input.price === undefined) return { ok: false, error: 'price_missing' };
  const raw = typeof input.price === 'number' ? String(input.price) : input.price.trim();
  if (raw === '') return { ok: false, error: 'price_missing' };
  // read one way or refused: "15.000" is ambiguous in every currency (amount.ts).
  const n = typeof input.price === 'number'
    ? (Number.isFinite(input.price) ? parseDecimal(String(input.price)) : null)
    : readTypedAmount(raw);
  if (n === null) return { ok: false, error: 'not_a_number' };
  if (n === 'ambiguous') return { ok: false, error: 'ambiguous' };
  if (signOf(n) < 0) return { ok: false, error: 'negative' };
  return {
    ok: true,
    value: {
      price: { amount: roundDecimal(n, 2), currency: input.currency },
      creditedOnFirstOrder: input.creditedOnFirstOrder,
      statedAt: input.now,
    },
  };
}

/**
 * Did this buyer ask for a sample?
 *
 * DETERMINISTIC, and deliberately so. This decides whether the owner sees a
 * request in her inbox; a model deciding it would mean sample requests appear
 * and disappear between two identical messages. Phrases in the three languages
 * a Yiwu buyer actually writes in, plus the two spellings of the word itself.
 *
 * Matching is substring and case-insensitive, for the same reason the forbidden
 * list matches that way: Chinese does not delimit words with spaces, and a
 * missed request is a buyer left waiting while a false positive is one row the
 * owner glances at and ignores.
 */
const SAMPLE_PHRASES: readonly string[] = [
  // English
  'sample', 'samples', 'swatch',
  // 中文
  '样品', '样板', '打样', '寄样', '样单',
  // العربية
  'عينة', 'عينات', 'نموذج',
];

export function asksForSample(text: string): boolean {
  const t = (text ?? '').toLowerCase();
  return SAMPLE_PHRASES.some((p) => t.includes(p.toLowerCase()));
}
