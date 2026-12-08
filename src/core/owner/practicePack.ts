/**
 * Jury fix B5 (STRAT-11, for thread D's D12) — PRACTICE CASES FROM THE WORKSPACE'S KIND.
 *
 * D12's "Try this" asks about the seller's own product with the checks every business shares. These are the questions
 * a customer of THIS kind of business asks first, and the ones where a wrong answer costs most:
 *   · cosmetics — a shade (an option the catalogue may not hold: it goes to the owner, rule 69) and sensitive skin
 *     (a claim: only the claims the owner allowed may be said, rule 68 and D7c);
 *   · clothing — a size (no invented fit advice) and a return when it does not fit (only what Promises allows, D16);
 *   · services and agencies — a booking (no invented free slot) and how long it takes (no invented duration).
 * Chosen from what the owner answered in How you sell (`businesses.product_category`) and the business's kind. A
 * business that is none of these gets none: D12's five are its practice. At most four, so the card stays short.
 */
export const PACK_CASES = ['shade', 'sensitive_skin', 'size', 'return_fit', 'booking', 'how_long'] as const;
export type PackCase = (typeof PACK_CASES)[number];
export const isPackCase = (v: string): v is PackCase => (PACK_CASES as readonly string[]).includes(v);

const SERVICE_KINDS: ReadonlySet<string> = new Set(['services', 'agency']);

/** `category` as stored (`businesses.product_category`): anything but the two named reads as none. */
export function packFor(category: string | null, kind: string | null): readonly PackCase[] {
  const cases: PackCase[] = [];
  if (category === 'cosmetics') cases.push('shade', 'sensitive_skin');
  if (category === 'apparel') cases.push('size', 'return_fit');
  if (kind !== null && SERVICE_KINDS.has(kind)) cases.push('booking', 'how_long');
  return cases.slice(0, 4);
}

/** The cases that name a product: a service's booking and duration are about the business, not one thing it sells. */
export const packNamesProduct = (c: PackCase): boolean => c !== 'booking' && c !== 'how_long';
