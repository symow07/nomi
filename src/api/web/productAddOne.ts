import { sql } from 'kysely';
import { withTenantTx, type Db } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { readTypedAmount } from '../../core/commerce/amount.js';
import { roundDecimal, signOf, type Decimal } from '../../core/types/decimal.js';
import { currencyOf } from '../../db/currency.js';
import { defaultUnitFor } from '../../core/owner/sellingStyle.js';
import { parseOptions } from '../../core/commerce/options.js';
import { saveProductPhoto } from '../../db/productPhotos.js';
import { writeImportRows, updateProductTx, type ImportResult, type OneProductDraft } from './products.js';
import type { ImportRow } from '../../core/onboard/importReview.js';

/**
 * Jury fix G1 (IA-27, IA-M6, DESIGN-11, DESIGN-M4) — ONE product, typed in by the owner: a name, a price, a photo, its
 * options and the names customers use.
 *
 * It goes through THE ONE WRITER (`writeImportRows`), as a list of one line: the trust rule is the import's (a product
 * with a price but no lowest price arrives switched off, unless her answer for everything covers it), so is the audit
 * row, and so is "a product with this name is already here". Its options and customer names then go through the one
 * audited edit (`updateProductTx`), and its photo through the product photo save, all in the same transaction: a
 * refusal of any of them adds nothing.
 */
export type OneProductInput = {
  readonly name: string; readonly price: string; readonly options: string; readonly customerNames: string;
  readonly photo: Uint8Array | null;
};
export type OneProductOutcome =
  | { readonly ok: true; readonly id: string; readonly result: ImportResult; readonly photo: 'saved' | 'none' | 'refused' }
  | { readonly ok: false; readonly error: NonNullable<OneProductDraft['error']> }
  | { readonly ok: false; readonly exists: string | null }
  | { readonly ok: false; readonly options: true };

export const MAX_PRODUCT_NAME = 200;

/** Pure: what the form says, read, or the field it refuses. */
export function readOneProduct(input: Pick<OneProductInput, 'name' | 'price'>):
  { readonly ok: true; readonly name: string; readonly price: Decimal | null } | { readonly ok: false; readonly error: 'name' | 'price' } {
  const name = input.name.replace(/\s+/g, ' ').trim();
  if (!name || name.length > MAX_PRODUCT_NAME) return { ok: false, error: 'name' };
  const raw = input.price.trim();
  if (!raw) return { ok: true, name, price: null };
  const n = readTypedAmount(raw);
  if (n === null || n === 'ambiguous' || signOf(n) <= 0) return { ok: false, error: 'price' };
  return { ok: true, name, price: roundDecimal(n, 4) };
}

class Refused extends Error { constructor(readonly outcome: OneProductOutcome) { super('refused'); } }

export async function addOneProduct(db: Db, businessIdRaw: string, actor: string, input: OneProductInput): Promise<OneProductOutcome> {
  const read = readOneProduct(input);
  if (!read.ok) return read;
  if (input.options.trim() && !parseOptions(input.options).ok) return { ok: false, options: true };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, error: 'name' };
  try {
    return await withTenantTx(db, bid.value, async (tx): Promise<OneProductOutcome> => {
      const currency = await currencyOf(tx, bid.value);
      const kind = (await sql<{ kind: string | null }>`select kind from businesses where id = ${bid.value}`.execute(tx)).rows[0]?.kind ?? null;
      const row: ImportRow = {
        key: 'one', line: read.name, photo: null, sku: null, name: read.name, nameZh: null,
        price: read.price, unit: defaultUnitFor(kind), moq: null, names: [], refused: null,
        removed: false, ticked: true, challenge: null, reopened: false, edited: false,
      };
      const out = await writeImportRows(tx, bid.value, [row], currency, { actor, apply: new Set() }, { importId: null, photoIds: new Map() }, null);
      const id = out.rows[0]?.productId;
      if (out.result.added !== 1 || !id) {
        const same = (await sql<{ id: string }>`select id from products where business_id = ${bid.value} and lower(name) = lower(${read.name}) limit 1`.execute(tx)).rows[0]?.id ?? null;
        throw new Refused({ ok: false, exists: same });
      }
      // Typed in by hand, not read from a list: the product page has no "from your list" line to show for it.
      await sql`update products set source_line = null where id = ${id}::uuid and business_id = ${bid.value}`.execute(tx);
      if (input.options.trim() || input.customerNames.trim()) {
        const r = await updateProductTx(tx, bid.value, id, actor, {
          ...(input.options.trim() ? { options: input.options } : {}),
          ...(input.customerNames.trim() ? { customerNames: input.customerNames } : {}),
        });
        if (!r.ok) throw new Refused({ ok: false, options: true });
      }
      let photo: 'saved' | 'none' | 'refused' = 'none';
      if (input.photo && input.photo.length > 0) {
        photo = (await saveProductPhoto(tx, bid.value, id, input.photo)).outcome === 'saved' ? 'saved' : 'refused';
      }
      return { ok: true, id, result: out.result, photo };
    });
  } catch (e) {
    if (e instanceof Refused) return e.outcome;
    throw e;
  }
}
