import type { Money } from '../types/money.js';
import { asciiDigits, currencyBeside, extractNumerals } from './numerals.js';
import { numeralOfDecimal } from '../types/decimal.js';

/**
 * B3 (jury fix, AGENT-11) — A TAUGHT ANSWER NEVER CARRIES A STALE PRICE.
 *
 * A taught answer is sent word for word, and its own figures are sourced by the owner having typed them. That is
 * right for "we deliver in 5 to 7 days" and wrong for "$2.05 a piece": the owner's price list moves, the taught
 * answer does not, and the answer used to keep the old price for ever.
 *
 * So every figure in a taught answer that names a currency (a sign or a code beside it) is a PRICE, and a price must
 * be one the price list holds today: a tier's unit price of an active product, or a figure of this turn's own quote.
 * Anything else is stale (or was never a list price, such as a price after a deal), and the answer becomes a draft
 * for the owner with the reason shown (`taught_price_not_on_list`, hold.ts). Figures that name no currency (days,
 * sizes, percentages) are not prices and are checked as before (`guardNumerals`).
 *
 * Pure per ADR-0002.
 */
export type StaleFigure = { readonly value: number; readonly text: string };

const same = (a: number, b: number): boolean => Math.abs(a - b) < 0.005;

export function stalePrices(content: string, live: readonly Money[]): readonly StaleFigure[] {
  const text = asciiDigits(content);
  const out: StaleFigure[] = [];
  for (const n of extractNumerals(content)) {
    if (!n.at) continue;
    const means = currencyBeside(text, n.at);
    if (means === null) continue;                     // not a price: no currency beside it
    const onList = live.some((m) => means.includes(m.currency) && same(numeralOfDecimal(m.amount), n.value));
    if (!onList) out.push({ value: n.value, text: text.slice(n.at[0], n.at[1]) });
  }
  return out;
}
