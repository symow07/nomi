/**
 * RT — HOW A BUSINESS SELLS, by its kind (the owner's correction of
 * 2026-10-01: price-after-quantity, the "pcs" unit and the import minimum are
 * one piece of work, conditional on the kind of business).
 *
 *   · Shops and brands (retail, brand, online shop — the plan's retail kinds)
 *     give a unit price without asking how many first, count in whatever unit
 *     fits the goods ("each" by default), and import a list with no minimum.
 *   · Factories, exporters and wholesalers keep quantity first, "pcs" and
 *     minimums: for them it is correct.
 *
 * The kind sets the default; the owner may say otherwise (RT's setting on "How
 * you sell"). One definition: Practice's checklist, the import, the reply and
 * the ramp all read it from here. Pure.
 */

/** A shop or a brand: a customer asks "how much?" before "how many?" (the retail profile, below). */
export const isRetailKind = (kind: string | null | undefined): boolean => profileOf(kind) === 'retail';

/**
 * RT — a business that sells by quantity (bulk) states the minimum on every
 * product, "no minimum" included, and the quantity each price starts at. A
 * shop, a brand or an agency shows a minimum only where one is set, and a
 * single price as the price: "$12.00", not "1 item: $12.00 · Min. order: No
 * minimum".
 */
export const sellsByQuantity = (kind: string | null | undefined): boolean => profileOf(kind) === 'bulk';

/**
 * Audit B14 — the export trade's screens: payment and delivery terms (an Incoterm on a proforma), sample prices, and
 * the proforma's "this order has no delivery term" line. They are a business's that sells by quantity — a factory,
 * an exporter, a wholesaler, or a workspace with no kind (Westlake's). A shop, a brand or an agency never sees them:
 * the doors are not drawn and the addresses answer as an unknown one.
 */
export const tradesForExport = (kind: string | null | undefined): boolean => sellsByQuantity(kind);

/** The unit a new product counts in, until the owner says otherwise. */
export const defaultUnitFor = (kind: string | null | undefined): string => (isRetailKind(kind) ? 'item' : 'pcs');

/**
 * RT (0095) — THE THREE WAYS OF SELLING, and the answer each gives until the
 * owner gives her own:
 *
 *   bulk      manufacturer, trading (exporters), wholesale
 *   services  agency, services
 *   retail    everyone else — brand, online shop, retail shop, startup,
 *             something else — and so every shop the plan calls retail
 *
 * A workspace made before 0093 has no kind: it keeps the bulk defaults, which
 * is how the product behaved for everyone until now.
 */
export type SellingProfile = 'bulk' | 'retail' | 'services';

const BULK_KINDS: ReadonlySet<string> = new Set(['manufacturer', 'trading', 'wholesale']);
const SERVICE_KINDS: ReadonlySet<string> = new Set(['agency', 'services']);

export function profileOf(kind: string | null | undefined): SellingProfile {
  if (!kind || BULK_KINDS.has(kind)) return 'bulk';
  return SERVICE_KINDS.has(kind) ? 'services' : 'retail';
}

export type SellingAnswers = {
  /** Ask how many before giving a price. */
  readonly quantityFirst: boolean;
};

export const SELLING_DEFAULTS: Readonly<Record<SellingProfile, SellingAnswers>> = {
  bulk: { quantityFirst: true },
  retail: { quantityFirst: false },
  services: { quantityFirst: false },
};

/** The owner's own answers, where she gave them (null: she did not). */
export type SellingOverrides = { readonly [K in keyof SellingAnswers]: boolean | null };

/** What is in force: her answer, else her kind's. */
export function sellingAnswers(kind: string | null | undefined, own: Partial<SellingOverrides> = {}): SellingAnswers {
  const d = SELLING_DEFAULTS[profileOf(kind)];
  return { quantityFirst: own.quantityFirst ?? d.quantityFirst };
}

/**
 * Jury fix D7 (SELLER-9) — factory certifications (CE, ISO 9001, BSCI…) are a factory's: asked of a manufacturer, and
 * of a workspace with no kind (made before 0093, which keeps the old defaults). For a shop, a brand, a wholesaler or
 * an agency they are not a step, are not shown unless one is already on, and never hold going live.
 */
export const asksForCertifications = (kind: string | null | undefined): boolean => (kind ?? 'manufacturer') === 'manufacturer';
