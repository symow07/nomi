/** Jury fix B5 (STRAT-11, for thread D's D12) — PRACTICE CASES FROM THE WORKSPACE'S KIND. */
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
