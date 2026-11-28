import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { type Money } from '../../core/types/money.js';
import * as show from './values.js';
import { t, tn } from './say.js';

/** RT — the unit codes a price can be per, each in the reader's language; the owner's own word as she typed it. */
export const UNIT_CODES: ReadonlySet<string> = new Set(['item', 'pcs', 'pair', 'set', 'pack', 'box', 'carton', 'dozen', 'bottle', 'kg', 'g', 'm', 'l', 'ml']);

export const unitLabel = (locale: Locale, unit: string): string =>
  UNIT_CODES.has(unit) ? t(locale, `product.unit.${unit}` as MessageKey) : unit;

/**
 * Phase 9 (V1-317) — the unit ONE of something is counted in, for a price per
 * unit: "$1.05/pc", never "$1.05/pcs". Only `pcs` has a plural label; every
 * other code is already said in the singular.
 */
export const unitOne = (locale: Locale, unit: string): string =>
  unit === 'pcs' ? t(locale, 'product.unit.pcs.one') : unitLabel(locale, unit);

/**
 * The public-site pass (2026-11-28) — a quantity in the product's OWN unit. A
 * clothing brand's quote read "2 pcs · $58.00/pc" because every quote box
 * assumed a factory's pieces; a shop's "item" is counted "1 item", "2 items".
 * No unit known (a conversation with no product) keeps the old "pcs".
 */
export function quantityIn(locale: Locale, qty: number, unit: string | null | undefined): string {
  const u = unit || 'pcs';
  if (u === 'item') return tn(locale, 'product.qty.items', qty);
  return show.quantityOf(locale, qty, unitLabel(locale, u));
}

/** A price per ONE of the product's unit, as the quote box always wrote it: "$58.00/item", "$1.45/pc". */
export const perOneOf = (locale: Locale, m: Money, unit: string | null | undefined): string =>
  `${show.money(locale, m)}/${unitOne(locale, unit || 'pcs')}`;
