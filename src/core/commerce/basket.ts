import type { Quote } from '../types/commerce.js';
import { addMoney, numeralOf, type Money } from '../types/money.js';

/**
 * Jury fix B8 (AGENT-30, AGENT-M12) — SEVERAL PRODUCTS PRICED AS ONE ORDER.
 *
 * "2 lipsticks in rose and 1 blush": the analyser names each product and quantity it heard (`order_lines`), the turn
 * prices each line with the one quote engine (`computeQuote`, every guard and floor as for one product), and the
 * lines and their total go to the writer together. A basket exists only when there are two or more different
 * products, every one of them priced, all in one currency; otherwise the turn goes on as for one product. Its figures
 * are sourced like a quote's (the numeral guard), and the reply waits for the owner (`several_products`, hold.ts):
 * a total nobody typed before is theirs to see first.
 *
 * Pure per ADR-0002.
 */

export type BasketLine = {
  readonly productId: string; readonly name: string; readonly quantity: number;
  readonly unitPrice: Money; readonly lineTotal: Money;
};
export type Basket = { readonly lines: readonly BasketLine[]; readonly total: Money };

export const BASKET_MAX_LINES = 5;

/**
 * The products heard, each once. "2 lipsticks in rose, 1 in nude and a blush" may come back as the lipstick twice: its
 * quantities are added, because dropping the second line priced the order short. A line with no quantity adds none.
 */
export function linesHeard<L extends { readonly productId: string; readonly quantity: number | null }>(heard: readonly L[]): readonly L[] {
  const out = new Map<string, L>();
  for (const l of heard) {
    const had = out.get(l.productId);
    if (!had) { out.set(l.productId, l); continue; }
    const quantity = had.quantity === null ? l.quantity : l.quantity === null ? had.quantity : had.quantity + l.quantity;
    out.set(l.productId, { ...had, quantity });
  }
  return [...out.values()];
}

/** The lines, priced: null unless two or more different products, each priced, in one currency. */
export function buildBasket(priced: readonly { readonly name: string; readonly quote: Quote }[]): Basket | null {
  const seen = new Set<string>();
  const lines: BasketLine[] = [];
  for (const p of priced.slice(0, BASKET_MAX_LINES)) {
    const id = String(p.quote.productId);
    if (seen.has(id)) continue;
    seen.add(id);
    lines.push({ productId: id, name: p.name, quantity: p.quote.quantity.value, unitPrice: p.quote.unitPrice, lineTotal: p.quote.total });
  }
  if (lines.length < 2) return null;
  const currency = lines[0]!.lineTotal.currency;
  if (lines.some((l) => l.lineTotal.currency !== currency || l.unitPrice.currency !== currency)) return null;
  const total = lines.slice(1).reduce((m, l) => addMoney(m, l.lineTotal), lines[0]!.lineTotal);
  return { lines, total };
}

/** Every figure a reply about this basket may say: each quantity, unit price and line total, and the total. */
export const basketFigures = (b: Basket): number[] =>
  [...b.lines.flatMap((l) => [l.quantity, numeralOf(l.unitPrice), numeralOf(l.lineTotal)]), numeralOf(b.total)];

/** What the writer is told: plain strings, the amounts exactly as stored. */
export type BasketContext = {
  readonly lines: readonly { readonly product: string; readonly quantity: number; readonly unit_price: string; readonly line_total: string }[];
  readonly total: string; readonly currency: string;
};
export const basketContext = (b: Basket): BasketContext => ({
  lines: b.lines.map((l) => ({ product: l.name, quantity: l.quantity, unit_price: l.unitPrice.amount, line_total: l.lineTotal.amount })),
  total: b.total.amount, currency: b.total.currency,
});

/**
 * B8 — THE PARTS OF A MESSAGE THAT NAMES SEVERAL THINGS. Product names are matched against the whole message, and a
 * long message that names two products can match neither well enough. Its parts — split at commas, semicolons, line
 * breaks, "&", "+" and the word "and" in the supported languages — are each looked up too, so every product named is
 * among the candidates the analyser chooses from. One part (or none): nothing more to look up.
 */
const PART_BREAK = /\s*(?:[,;，；、\n&+]|\band\b|\by\b|\bet\b|\be\b|\bund\b|和|跟|还有|(?<=\s)و(?=\s))\s*/iu;

export function orderParts(text: string): readonly string[] {
  // Runs of space first made one: the breaks allow space on either side, and a long run was read again from each.
  const parts = text.replace(/\s+/g, (run) => (run.includes('\n') ? '\n' : ' ')).split(PART_BREAK).map((p) => p.trim()).filter((p) => p.length >= 2);
  return parts.length >= 2 ? parts.slice(0, BASKET_MAX_LINES + 1) : [];
}
