import { ASSISTANT_PAGE_NOW } from './settingsNavigation.js';
import { currencyOf } from '../../db/currency.js';
import { sql } from 'kysely';
import { type Money, type Currency, isBelow, moneyFromRow } from '../../core/types/money.js';
import { readTypedAmount } from '../../core/commerce/amount.js';
import { compareDecimal, decimal, divDecimal, mulDecimal, subDecimal, roundDecimal, signOf } from '../../core/types/decimal.js';
import type { Db, Tx } from '../../db/client.js';
import { withTenantTx } from '../../db/client.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, assistantName } from './say.js';

import { esc, back, deeper, MINIMUM_JS } from './layout.js';
import { flashBanner, type Flash } from './flash.js';
import { productName } from './inbox.js';
import { ownSku } from '../../core/owner/sku.js';
import {
  validatePriceRules, priceRuleChanges,
  type PriceRules, type PriceRuleError, type PriceRuleField,
} from '../../core/commerce/priceRules.js';
import * as show from './values.js';
import { GO } from './icons.js';
import { profileOf, type SellingProfile } from '../../core/owner/sellingStyle.js';
import { derivedFloor, readDiscount } from '../../core/onboard/importReview.js';

/** Jury fix D13 (E2) — the one Prices page, in the Assistant area. `/app/products/price-limits` moved here. */
export const PRICES_PATH = '/app/assistant/prices';

/**
 * M29 — reading and writing the owner's price rules.
 *
 * ONE STORE, the one the quote engine already reads: `pricing_policy`, keyed
 * `unique (business_id, product_id)` with NULL product_id as the business
 * default. No new table, no second source, and `repos.pricingPolicy` — which
 * `turn.ts` calls per product on every quote — picks these up unchanged.
 *
 * ABSENCE IS THE ANSWER "not yet". Nothing here writes a row the owner did not
 * ask for, and `confirmImport` no longer writes one at all.
 */

export type ProductRules = {
  readonly productId: string;
  readonly sku: string;
  readonly name: string;
  readonly nameZh: string | null;
  /** The entry price the owner listed, when she has one. */
  readonly listPrice: Money | null;
  /** Her answers for THIS product, or null when she has not given any. */
  readonly own: PriceRules | null;
  /** Whether the business-wide default would apply in their absence. */
  readonly inheritsDefault: boolean;
  readonly isActive: boolean;
  /** F28 (Block 4) — the photo Nomi serves for it, for the row's thumbnail; none. */
  readonly photoToken?: string | null;
};

export type PriceRulesView = {
  /** Her business-wide answers, or null. */
  readonly businessDefault: PriceRules | null;
  readonly products: readonly ProductRules[];
  /** Products with a price but no rules — the ones she cannot sell yet. */
  readonly unanswered: number;
  /**
   * G22 — WHEN SHE MAY COME DOWN, and by how much.
   *
   * Her limits above say what she will never go below and how much may ever
   * come off. Neither of them produces a discount: a discount only exists when
   * a `negotiation_rules` row says one does, and until now nothing in the
   * product wrote that table. So "above 5% off she asks you first" was a
   * promise about an event that could not occur, on the page where she checks
   * what her employee may do. These are the rows that make it reachable.
   */
  readonly volume: readonly VolumeDiscount[];
  /** CUR — the workspace's one currency: the floors are in it, and its code is on the box. */
  readonly currency: Currency;
  /**
   * D13 (0254) — a shop's answer for everything: the most that may come off, as a percentage alone (0 = never
   * discount). null when the business-wide row has a floor (a wholesaler's three answers) or there is no row.
   */
  readonly shopPct?: number | null;
  /** D13 — shops and brands see the one switch; wholesale kinds the three-number table (`profileOf`). */
  readonly profile?: SellingProfile;
  /** K5 — every price question goes to the owner. */
  readonly pricesToOwner?: boolean;
  /** How you sell, question 1 — ask how many before a price (wholesale kinds only). */
  readonly quantityFirst?: boolean;
};

/** "From 10,000 pieces, 8% off" — one row of `negotiation_rules`, in her words. */
export type VolumeDiscount = {
  readonly id: string;
  /** null = every product she sells. */
  readonly productId: string | null;
  readonly productLabel: string | null;
  readonly minQty: number;
  readonly discountPct: number;
  /** Past her ask-me line for that product, so the reply waits for her (G7a). */
  readonly asksFirst: boolean;
};

// M43a — the currency comes from the ROW, and a policy this build cannot price
// reads as no policy rather than as a dollar floor.
const toRules = (
  r: { floor: string | null; max: string; ask: string; currency?: string } | undefined,
): PriceRules | null => {
  if (!r || r.floor === null) return null;
  const floor = moneyFromRow(r.floor, r.currency ?? 'USD');
  return floor === null ? null : { floor, maxDiscountPct: Number(r.max), askAbovePct: Number(r.ask) };
};

export async function loadPriceRules(db: Db, businessIdRaw: string): Promise<PriceRulesView> {
  const empty: PriceRulesView = { businessDefault: null, products: [], unanswered: 0, volume: [], currency: 'USD' };
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return empty;

  return withTenantTx(db, bid.value, async (tx) => {
    const rows = (await sql<{
      product_id: string | null; sku: string | null; name: string | null; name_zh: string | null;
      list_price: string | null; list_currency: string | null; is_active: boolean | null;
      floor: string | null; max: string | null; ask: string | null; currency: string | null; photo_token: string | null;
    }>`
      -- Every product, plus the business-wide row (product_id is null), in one
      -- read. A LEFT JOIN so a product with no rules comes back as a product
      -- with no rules, rather than not coming back.
      select p.id as product_id, p.sku, p.name, p.name_zh,
             p.price_usd_per_unit as list_price, p.currency as list_currency, p.is_active,
             pp.floor_price_usd as floor, pp.max_discount_pct as max,
             pp.human_required_above_pct as ask, pp.currency,
             (select i.token from product_images i where i.product_id = p.id and i.token is not null limit 1) as photo_token
        from products p
        left join pricing_policy pp
          on pp.business_id = ${bid.value} and pp.product_id = p.id
       where p.business_id = ${bid.value}
       union all
      select null, null, null, null, null, null, null,
             floor_price_usd, max_discount_pct, human_required_above_pct, currency, null
        from pricing_policy
       where business_id = ${bid.value} and product_id is null
      -- The warmth run, phase 9 (w4-products-knowledge-05) — one order, every
      -- visit: by name, then by id (imported products share a name rarely, an
      -- updated_at often). It had none, so each visit drew its own.
       order by name nulls first, product_id
    `.execute(tx)).rows;

    const businessRow = rows.find((r) => r.product_id === null);
    // D13 (0254) — a business-wide row with no floor is a shop's rule: a percentage alone.
    const shopPct = businessRow && businessRow.floor === null && businessRow.max !== null ? Number(businessRow.max) : null;
    const businessDefault = businessRow?.floor
      ? toRules({ floor: businessRow.floor, max: businessRow.max!, ask: businessRow.ask!, currency: businessRow.currency ?? 'USD' })
      : null;

    const products = rows
      .filter((r) => r.product_id !== null)
      .map((r): ProductRules => ({
        productId: r.product_id!,
        sku: r.sku ?? '',
        name: r.name ?? '',
        nameZh: r.name_zh,
        // G18 — the row's own currency, for the price as well as the floor.
        // `toRules` has read it since M43a; the query never selected it, so
        // every floor was read back as dollars whatever it was stored as.
        listPrice: r.list_price === null ? null : moneyFromRow(r.list_price, r.list_currency ?? 'USD'),
        own: r.floor ? toRules({ floor: r.floor, max: r.max!, ask: r.ask!, currency: r.currency ?? 'USD' }) : null,
        inheritsDefault: r.floor === null && (businessDefault !== null || shopPct !== null),
        isActive: r.is_active ?? false,
        photoToken: r.photo_token,
      }));

    // G22 — her volume discounts. Only `discount_pct` rows: the table can also
    // carry lead-time and free-shipping actions, and a page that showed those
    // as discounts would be describing something else.
    const volumeRows = (await sql<{
      id: string; product_id: string | null; min_qty: number | null; pct: number | null;
    }>`
      select id::text as id,
             nullif(condition->>'productId', '')::uuid::text as product_id,
             (condition->>'qtyGte')::int as min_qty,
             (action->>'value')::numeric as pct
        from negotiation_rules
       where business_id = ${bid.value} and is_active
         and action->>'kind' = 'discount_pct'
       order by (condition->>'qtyGte')::int nulls first, priority
    `.execute(tx)).rows;

    const askFor = (productId: string | null): number | null => {
      const own = productId ? products.find((p) => p.productId === productId)?.own ?? null : null;
      return (own ?? businessDefault)?.askAbovePct ?? null;
    };
    const volume = volumeRows
      .filter((r) => r.min_qty !== null && r.pct !== null)
      .map((r): VolumeDiscount => {
        const p = r.product_id ? products.find((x) => x.productId === r.product_id) : undefined;
        const ask = askFor(r.product_id);
        return {
          id: r.id,
          productId: r.product_id,
          productLabel: p ? (p.name || p.sku) : null,
          minQty: Number(r.min_qty),
          discountPct: Number(r.pct),
          asksFirst: ask !== null && Number(r.pct) > ask,
        };
      });

    return {
      businessDefault,
      products,
      // What she cannot sell yet: a price, but no rule of her own and no default
      // to fall back on. This is a real count of rows, not a score.
      unanswered: products.filter((p) => p.listPrice !== null && p.own === null && !p.inheritsDefault).length,
      volume,
      currency: await currencyOf(tx, bid.value),
      shopPct,
      ...await (async () => {
        const b = (await sql<{ kind: string | null; prices_to_owner: boolean | null; quantity_first: boolean | null }>`
          select kind, prices_to_owner, quantity_first from businesses where id = ${bid.value}`.execute(tx)).rows[0];
        return { profile: profileOf(b?.kind), pricesToOwner: b?.prices_to_owner ?? false, quantityFirst: b?.quantity_first ?? false };
      })(),
    };
  });
}

export type SaveRulesResult =
  | { readonly ok: true; readonly changed: readonly PriceRuleField[]; readonly activated: boolean;
      /** D1 — how many products her answer FOR EVERYTHING made sellable. 0 for a single product's answer. */
      readonly activatedCount: number }
  | { readonly ok: false; readonly errors: Partial<Record<PriceRuleField, PriceRuleError>> };

/**
 * Record the owner's answers for one product, or as her business default
 * (`productId: null`).
 *
 * Three things happen together, in one transaction:
 *   1. the rules are written (upsert — she is allowed to change her mind),
 *   2. the change is audited old → new, so a price rule reads as a change,
 *   3. a product that now has BOTH a price and a floor becomes sellable.
 *
 * (3) is the other half of making the importer honest: import leaves a priced
 * product pending precisely because no human has stated a floor, so stating one
 * is what completes it. Nothing else in the product flips `is_active` on.
 */
export async function savePriceRules(
  db: Db, businessIdRaw: string, actor: string,
  input: {
    readonly productId: string | null;
    readonly floor: string | null | undefined;
    readonly maxDiscountPct: string | null | undefined;
    readonly askAbovePct: string | null | undefined;
  },
): Promise<SaveRulesResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, errors: { floor: 'missing' } };
  return withTenantTx(db, bid.value, (tx) => savePriceRulesTx(tx, bid.value, actor, input));
}

/**
 * The same, inside a caller's transaction — K2's import writes each new
 * product's floor in the transaction that adds the product, each through this
 * one save, so each carries its own `price_rules_set` audit row.
 */
export async function savePriceRulesTx(
  tx: Tx, business: BusinessId, actor: string,
  input: {
    readonly productId: string | null;
    readonly floor: string | null | undefined;
    readonly maxDiscountPct: string | null | undefined;
    readonly askAbovePct: string | null | undefined;
  },
): Promise<SaveRulesResult> {
  const bid = { value: business } as const;
  {
    // The list price is needed to reject a floor above it, so read it first.
    // An id that is not one finds no product (it answered 500 on the cast: the audit's fix round 3).
    const product = input.productId && PRODUCT_ID.test(input.productId)
      ? (await sql<{ price: string | null; currency: string; is_active: boolean }>`
          select price_usd_per_unit as price, currency, is_active from products
           where business_id = ${bid.value} and id = ${input.productId} limit 1
        `.execute(tx)).rows[0]
      : undefined;
    if (input.productId && !product) return { ok: false, errors: { floor: 'missing' } };

    const listPrice = product?.price != null ? moneyFromRow(product.price, product.currency) : null;
    const v = validatePriceRules({
      floor: input.floor, maxDiscountPct: input.maxDiscountPct, askAbovePct: input.askAbovePct,
      ...(input.productId ? { listPrice } : {}),
      // CUR — the floor is in the workspace's currency, read its way.
      currency: await currencyOf(tx, bid.value),
    });
    if (!v.ok) return v;

    const before = (await sql<{ floor: string | null; max: string; ask: string; currency: string }>`
      select floor_price_usd as floor, max_discount_pct as max, human_required_above_pct as ask, currency
        from pricing_policy
       where business_id = ${bid.value}
         and product_id is not distinct from ${input.productId}
    `.execute(tx)).rows[0];

    await sql`
      insert into pricing_policy
        (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct)
      values (${bid.value}, ${input.productId}, ${v.value.floor.amount}, ${v.value.floor.currency},
              ${v.value.maxDiscountPct}, ${v.value.askAbovePct})
      -- 0254 — the business-wide row (no product) is one row: its own index, since two NULLs never conflict.
      ${input.productId ? sql`on conflict (business_id, product_id)` : sql`on conflict (business_id) where product_id is null`} do update
        set floor_price_usd = excluded.floor_price_usd,
            currency = excluded.currency,
            max_discount_pct = excluded.max_discount_pct,
            human_required_above_pct = excluded.human_required_above_pct
    `.execute(tx);

    // D13 (0254) — a shop's rule before this one had no floor: it is not three answers to compare against.
    const changes = priceRuleChanges(before?.floor ? toRules(before) : null, v.value);

    // A priced product with a stated floor is sellable. This is the ONLY place
    // that turns one on, and it is an owner action, never an inference.
    let activated = false;
    let activatedCount = 0;
    if (input.productId && listPrice !== null && product && !product.is_active) {
      await sql`update products set is_active = true, updated_at = now()
                 where business_id = ${bid.value} and id = ${input.productId}`.execute(tx);
      activated = true;
    }
    /**
     * D1 — HER ANSWER FOR EVERYTHING COVERS EVERYTHING IT CAN.
     *
     * The page says "answer once and it covers every product", and the quote
     * already fell back to this row — but only a single product's answer ever
     * switched a product on. So an owner who answered once had a catalogue the
     * checklist still called empty, with every product reading "Needs a price"
     * beside its price, and the only way forward was a tick box one page deep,
     * one product at a time.
     *
     * It switches on exactly the products she has NOT decided about: priced, in
     * the same currency, not below her floor, with no answer of their own, and
     * untouched since they were imported (`updated_at = created_at`). A product
     * she switched off herself has been touched, and stays off.
     */
    if (!input.productId) {
      const on = await sql`
        update products p set is_active = true, updated_at = now()
         where p.business_id = ${bid.value} and not p.is_active
           and p.price_usd_per_unit is not null and p.updated_at = p.created_at
           and p.currency = ${v.value.floor.currency} and p.price_usd_per_unit >= ${v.value.floor.amount}
           and not exists (select 1 from pricing_policy own
                            where own.business_id = p.business_id and own.product_id = p.id)`.execute(tx);
      activatedCount = Number(on.numAffectedRows ?? 0);
      activated = activatedCount > 0;
    }

    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, null, 'price_rules_set', ${actor},
              ${JSON.stringify({
                productId: input.productId, scope: input.productId ? 'product' : 'business_default',
                changes, activated, activatedCount,
              })}::jsonb)
    `.execute(tx);

    return { ok: true, changed: Object.keys(changes) as PriceRuleField[], activated, activatedCount };
  }
}

export type ShopRuleResult =
  | { readonly ok: true; readonly pct: number; readonly changed: boolean; readonly activatedCount: number; readonly aligned: number }
  | { readonly ok: false; readonly error: 'pct_out_of_range' };

/**
 * Jury fix D13 (SELLER-35, AGENT-27) — a shop's one answer: "never discount" (0) or "allow up to N% off".
 *
 * Written as the business-wide row with no floor (0254): N% off the listed price is the least the shop accepts,
 * product by product, so a money floor would be a second way of saying the same thing (the jury's "two floors and two
 * percentages for one idea"). The most that may come off and the line above which the owner is asked are the same
 * N: inside it nothing waits, and the quote engine clamps anything beyond it to N.
 *
 * Like the answer for everything (D1), it switches on the priced products she has not decided about. `alignIds`
 * are products with an answer of their own that she chose to bring under this rule: each is written as K2's store
 * import writes one (floor = the listed price less N%, max = ask = N), through the one audited save.
 */
export async function saveShopRule(
  db: Db, businessIdRaw: string, actor: string,
  input: { readonly mode: string | undefined; readonly pct: string | undefined; readonly alignIds?: readonly string[] },
): Promise<ShopRuleResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, error: 'pct_out_of_range' };
  let pct = 0;
  if (input.mode === 'upTo') {
    const read = readDiscount(input.pct ?? '');
    if (read === null || read === 'invalid' || read <= 0) return { ok: false, error: 'pct_out_of_range' };
    pct = read;
  }
  return withTenantTx(db, bid.value, async (tx) => {
    const currency = await currencyOf(tx, bid.value);
    const before = (await sql<{ floor: string | null; max: string }>`
      select floor_price_usd as floor, max_discount_pct as max from pricing_policy
       where business_id = ${bid.value} and product_id is null`.execute(tx)).rows[0];
    await sql`
      insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct)
      values (${bid.value}, null, null, ${currency}, ${pct}, ${pct})
      on conflict (business_id) where product_id is null do update
        set floor_price_usd = null, currency = excluded.currency,
            max_discount_pct = excluded.max_discount_pct, human_required_above_pct = excluded.human_required_above_pct
    `.execute(tx);
    const changed = !before || before.floor !== null || Number(before.max) !== pct;
    // D1, for a shop — every priced product she has not decided about, in the workspace's currency.
    const on = await sql`
      update products p set is_active = true, updated_at = now()
       where p.business_id = ${bid.value} and not p.is_active
         and p.price_usd_per_unit is not null and p.updated_at = p.created_at and p.currency = ${currency}
         and not exists (select 1 from pricing_policy own where own.business_id = p.business_id and own.product_id = p.id)`.execute(tx);
    const activatedCount = Number(on.numAffectedRows ?? 0);
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, null, 'price_rules_set', ${actor},
              ${JSON.stringify({
                productId: null, scope: 'business_default', kind: 'shop_rule',
                changes: changed ? { maxDiscountPct: { from: before ? Number(before.max) : null, to: pct } } : {},
                activated: activatedCount > 0, activatedCount,
              })}::jsonb)`.execute(tx);
    let aligned = 0;
    for (const id of input.alignIds ?? []) {
      if (!PRODUCT_ID.test(id)) continue;
      const p = (await sql<{ price: string | null; currency: string }>`
        select price_usd_per_unit as price, currency from products
         where business_id = ${bid.value} and id = ${id} and price_usd_per_unit is not null`.execute(tx)).rows[0];
      if (!p || p.currency !== currency) continue;
      const r = await savePriceRulesTx(tx, bid.value, actor, {
        productId: id, floor: String(derivedFloor(decimal(p.price!), pct)), maxDiscountPct: String(pct), askAbovePct: String(pct),
      });
      if (r.ok) aligned++;
    }
    return { ok: true, pct, changed, activatedCount, aligned };
  });
}

/**
 * Shops enter one minimum in money. Preserve any stricter approval limit and use the same audited save
 * as imports. Older percentage-only forms are still accepted.
 */
export async function saveShopProductRule(
  db: Db, businessIdRaw: string, actor: string, input: { readonly productId: string; readonly pct: string | undefined; readonly minimum?: string | undefined; readonly allowIncrease?: boolean },
): Promise<SaveRulesResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok || !PRODUCT_ID.test(input.productId)) return { ok: false, errors: { maxDiscountPct: 'missing' } };
  // Older forms submit a percentage. Money edits preserve a stricter cap unless explicitly allowed.
  if (input.minimum !== undefined) {
    if (typeof input.minimum !== 'string' || input.minimum.length > 24) return { ok:false, errors:{floor:'not_a_number'} };
    const typed = input.minimum;
    const floor = readTypedAmount(typed);
    if (!floor || floor === 'ambiguous' || signOf(floor) <= 0 || compareDecimal(roundDecimal(floor, 4), floor) !== 0) {
      return { ok: false, errors: { floor: 'not_a_number' } };
    }
    return withTenantTx(db, bid.value, async tx => {
      const row = (await sql<{ price: string | null; previous: string | null; max: string | null; ask: string | null }>`
        select p.price_usd_per_unit as price, pp.floor_price_usd as previous,
          pp.max_discount_pct as max, pp.human_required_above_pct as ask
        from products p left join pricing_policy pp on pp.product_id=p.id and pp.business_id=p.business_id
        where p.business_id=${bid.value} and p.id=${input.productId} for update of p`.execute(tx)).rows[0];
      if (!row?.price || compareDecimal(floor, decimal(row.price)) > 0) return { ok: false, errors: { floor: 'floor_above_list' } } as const;
      const list = decimal(row.price);
      const unchanged = row.previous && compareDecimal(decimal(row.previous), floor) === 0;
      const pct = divDecimal(mulDecimal(subDecimal(list, floor), decimal('100')), list, 2);
      // A lower floor is not permission to relax a separate discount limit.
      const prior = row.max ? decimal(row.max) : null;
      const max = prior && (unchanged || (!input.allowIncrease && compareDecimal(prior, pct) < 0)) ? prior : pct;
      // Keep an independently configured approval threshold when changing the floor.
      const ask = row.ask && row.max && (unchanged || compareDecimal(decimal(row.ask), decimal(row.max)) < 0)
        && compareDecimal(decimal(row.ask), max) < 0 ? decimal(row.ask) : max;
      return savePriceRulesTx(tx, bid.value, actor, { productId: input.productId, floor: typed, maxDiscountPct: max, askAbovePct: ask });
    });
  }
  const read = readDiscount(input.pct ?? '');
  if (read === null) return { ok: false, errors: { maxDiscountPct: 'missing' } };
  if (read === 'invalid') return { ok: false, errors: { maxDiscountPct: 'pct_out_of_range' } };
  return withTenantTx(db, bid.value, async (tx) => {
    const p = (await sql<{ price: string | null }>`
      select price_usd_per_unit as price from products where business_id = ${bid.value} and id = ${input.productId}`.execute(tx)).rows[0];
    if (!p || p.price === null) return { ok: false, errors: { maxDiscountPct: 'missing' } } as const;
    return savePriceRulesTx(tx, bid.value, actor, {
      productId: input.productId, floor: String(derivedFloor(decimal(p.price), read)),
      maxDiscountPct: String(read), askAbovePct: String(read),
    });
  });
}

/** ── Renderer (pure, mobile-first, localized, escaped) ────────────────────── */

/**
 * The three questions, as questions. Not a form with field labels — an owner
 * who has never priced for a machine can answer "what is the least you would
 * ever accept for one of these?" and cannot answer "floor_price_usd".
 *
 * No "policy", no "threshold", no "authority" anywhere in the copy. And no
 * score: the page shows how many products still need answering, which is a
 * count of rows she can verify by looking at them.
 */
/**
 * G22 — she says when she will come down, and by how much.
 *
 * WHY THIS EXISTS. `computeQuote` derives a discount from `negotiation_rules`
 * and from nowhere else. No owner surface has ever written that table, so
 * `discountPct` was always 0, her "never more than 8% off" was a ceiling on
 * nothing, and "above 5% off she asks you first" — which G7a made a real hold —
 * described an event the product could not produce. Found by the pre-pilot
 * walkthrough, which had to insert the row by hand to rehearse it.
 *
 * WHAT IT REFUSES. A discount above the most she said may ever come off is not
 * clamped quietly (which is what the engine would do) — it is refused, naming
 * her own number, because a rule she wrote and the engine silently narrowed is
 * a rule she believes she has and does not. A discount with no limits under it
 * at all is refused too: the floor is what makes a discount safe, and M29's
 * whole argument is that absence of a rule is never a default.
 */
const PRODUCT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type VolumeField = 'minQty' | 'discountPct';
export type VolumeError = 'missing' | 'not_a_number' | 'not_positive' | 'above_max' | 'no_limits';
export type VolumeResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly errors: Partial<Record<VolumeField, VolumeError>> };

export async function saveVolumeDiscount(
  db: Db, businessIdRaw: string, actor: string,
  input: { readonly productId: string | null; readonly minQty: string | null; readonly discountPct: string | null },
): Promise<VolumeResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, errors: { minQty: 'missing' } };

  return withTenantTx(db, bid.value, async (tx) => {
    const errors: Partial<Record<VolumeField, VolumeError>> = {};
    const qty = Number((input.minQty ?? '').trim());
    const pct = Number((input.discountPct ?? '').trim());
    if (!(input.minQty ?? '').trim()) errors.minQty = 'missing';
    else if (!Number.isFinite(qty)) errors.minQty = 'not_a_number';
    else if (!Number.isInteger(qty) || qty <= 0) errors.minQty = 'not_positive';
    if (!(input.discountPct ?? '').trim()) errors.discountPct = 'missing';
    else if (!Number.isFinite(pct)) errors.discountPct = 'not_a_number';
    else if (pct <= 0 || pct > 100) errors.discountPct = 'not_positive';
    if (Object.keys(errors).length) return { ok: false, errors };
    // The authorization audit (fix round 3) — a rule names a product of THIS workspace or none: the id from the form
    // was written into the rule as sent (another workspace's product, or words). Refused as the limits' form refuses
    // a product it does not find; nothing is written.
    if (input.productId !== null) {
      const own = PRODUCT_ID.test(input.productId)
        && (await sql`select 1 from products where business_id = ${bid.value} and id = ${input.productId}::uuid`.execute(tx)).rows.length > 0;
      if (!own) return { ok: false, errors: { minQty: 'missing' } };
    }

    // The ceiling that applies: this product's own, else the business default.
    const ceiling = (await sql<{ max: string }>`
      select max_discount_pct as max from pricing_policy
       where business_id = ${bid.value}
         and product_id is not distinct from ${input.productId}
       union all
      select max_discount_pct from pricing_policy
       where business_id = ${bid.value} and product_id is null
       limit 1
    `.execute(tx)).rows[0];
    if (!ceiling) return { ok: false, errors: { discountPct: 'no_limits' } };
    if (pct > Number(ceiling.max)) return { ok: false, errors: { discountPct: 'above_max' } };

    await sql`
      insert into negotiation_rules (business_id, priority, condition, action, is_active)
      values (${bid.value}, 100,
              ${JSON.stringify({ qtyGte: qty, ...(input.productId ? { productId: input.productId } : {}) })}::jsonb,
              ${JSON.stringify({ kind: 'discount_pct', value: pct })}::jsonb, true)
    `.execute(tx);

    // The same verb her other price rules use: this IS a price rule she set,
    // and a second audit vocabulary for it would be a second way to read the
    // same history.
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, null, 'price_rules_set', ${actor},
              ${JSON.stringify({ kind: 'volume_discount', productId: input.productId, minQty: qty, discountPct: pct })}::jsonb)
    `.execute(tx);
    return { ok: true };
  });
}

/** Archive, never erase: she stops offering it, and the history stays. */
export async function archiveVolumeDiscount(
  db: Db, businessIdRaw: string, actor: string, id: string,
): Promise<{ readonly ok: boolean }> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false };
  return withTenantTx(db, bid.value, async (tx) => {
    const done = await sql<{ id: string }>`
      update negotiation_rules set is_active = false
       where business_id = ${bid.value} and id = ${id}::uuid and is_active
       returning id::text as id
    `.execute(tx);
    if (!done.rows[0]) return { ok: false };
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, null, 'price_rules_set', ${actor},
              ${JSON.stringify({ kind: 'volume_discount_archived', ruleId: id })}::jsonb)
    `.execute(tx);
    return { ok: true };
  });
}

export function renderPriceRules(
  v: PriceRulesView, locale: Locale, flash: Flash | null = null,
  errors: Partial<Record<PriceRuleField, PriceRuleError>> = {},
  draft: { productId?: string | null; values?: Partial<Record<PriceRuleField, string>> } = {},
  volumeErrors: Partial<Record<VolumeField, VolumeError>> = {},
  volumeDraft: Partial<Record<VolumeField | 'productId', string>> = {},
  shopError: { readonly minimum?: string; readonly pct?: string; readonly productId?: string } | null = null,
): string {
  // D13 — shops and brands answer one switch; the three-number table stays for wholesale kinds.
  // A shop's three-number form refused (an old address, or the store import's way) comes back as that form, with what
  // was typed: the shop view has no such form to show the reason on.
  if (v.profile === 'retail' && Object.keys(errors).length === 0) return renderShopPrices(v, locale, flash, draft.productId ?? null, shopError, volumeErrors, volumeDraft);
  const name = assistantName(locale);
  // B21 — a refusal belongs to the ONE form that was sent (the product's, or the answer for everything): it was
  // said under the same field of every form on the page, the form itself could be folded shut, and the page opened
  // at its top with what was typed gone. Now the sent form alone says it, opens, keeps what was typed, and its first
  // refused field is where the page lands (the form posts to its own section: `#everything`, `#p-<id>`, `#volume`).
  const refused = Object.keys(errors).length > 0;
  const sentKey = draft.productId ?? null;
  const firstBad = (['floor', 'maxDiscountPct', 'askAbovePct'] as const).find((f) => errors[f]);
  const err = (f: PriceRuleField): string =>
    // CC-20 — a refusal is announced as one, like every other field error.
    errors[f] ? `<p class="perr" role="alert" id="pr-err-${f}">${esc(t(locale, `prices.error.${errors[f]}` as MessageKey, { name }))}</p>` : '';
  // Phase 9 (new-14) — ONE filled Save on the page: the product opened to
  // change, or else the answer for everything. Every other Save is outlined.
  const opened = draft.productId ? v.products.find((p) => p.productId === draft.productId) ?? null : null;

  const form = (
    productId: string | null, current: PriceRules | null, title: string, sub: string, primary: boolean,
    heading: 'h2' | 'h3' = 'h3', close = '',
  ): string => {
    const sent = refused && productId === sentKey;
    const value = (f: PriceRuleField, stored: string | null): string =>
      esc(sent && draft.values?.[f] !== undefined ? draft.values[f]! : stored ?? '');
    const field = (f: PriceRuleField): string => !sent || !errors[f] ? ''
      : ` aria-invalid="true" aria-describedby="pr-err-${f}"${f === firstBad ? ' autofocus' : ''}`;
    const fe = (f: PriceRuleField): string => (sent ? err(f) : '');
    // Native autofocus is suppressed by URL fragments; successful redirects keep their section anchors.
    return `
    <form method="post" action="/app/business/prices" class="pform"${productId && title ? ` aria-labelledby="pf-${esc(productId)}"` : ''}>
      <input type="hidden" name="productId" value="${esc(productId ?? '')}" />
      ${/* F28 — a product's form sits in its own row under the figures: it carries its product's name, as its heading
         and as the form's own name, so a reader reaching its Save knows which product it saves. */ ''}
      ${title ? `<${heading} class="${heading === 'h2' ? 'pr-h2' : 'sub3'}"${productId ? ` id="pf-${esc(productId)}"` : ''}>${esc(title)}</${heading}>` : ''}
      ${sub ? `<p class="fdesc">${esc(sub)}</p>` : ''}
      <label class="pq"><strong>${esc(t(locale,'discover.floor'))}</strong><span>${esc(t(locale, productId ? 'prices.q.floor' : 'prices.q.floorAll', { name, currency: v.currency }))}</span>
        <input name="floor" inputmode="decimal" required${field('floor')}
               value="${value('floor', current ? String(current.floor.amount) : null)}" />${fe('floor')}</label>
      <label class="pq"><span>${esc(t(locale, 'prices.q.maxDiscount', { name }))}</span>
        <input name="maxDiscountPct" inputmode="decimal" required${field('maxDiscountPct')}
               value="${value('maxDiscountPct', current ? String(current.maxDiscountPct) : null)}" />${fe('maxDiscountPct')}</label>
      <label class="pq"><span>${esc(t(locale, 'prices.q.askAbove', { name }))}</span>
        <input name="askAbovePct" inputmode="decimal" required${field('askAbovePct')}
               value="${value('askAbovePct', current ? String(current.askAbovePct) : null)}" />${fe('askAbovePct')}</label>
      <div class="acts"><button class="btn${primary ? ' send' : ''}" type="submit">${esc(t(locale, 'prices.save'))}</button>${close}</div>
    </form>`;
  };

  // Products she cannot sell yet come first — they are the reason to be here.
  // D1 — a general floor ABOVE a product's own price cannot cover it, so that
  // product still needs an answer of its own and says so.
  const beyondDefault = (p: ProductRules): boolean =>
    p.listPrice !== null && v.businessDefault !== null
    && (p.listPrice.currency !== v.businessDefault.floor.currency || isBelow(p.listPrice, v.businessDefault.floor));
  const needing = v.products.filter((p) => p.listPrice !== null && p.own === null && (!p.inheritsDefault || beyondDefault(p)));
  const answered = v.products.filter((p) => p.own !== null);
  // D8 — and the ones it DOES cover stay listed. They vanished the moment she
  // answered for everything, under a sentence still promising "you can set a
  // different answer for any single product below".
  const covered = v.products.filter((p) => p.listPrice !== null && p.own === null && p.inheritsDefault && !beyondDefault(p));

  const isCovered = (p: ProductRules): boolean => covered.includes(p);
  // Phase 9 — a discount comes only from one she wrote (computeQuote reads
  // nothing else), so her ask line and ceiling are limits on THOSE. A product
  // no written discount reaches says that nothing comes off it.
  const discounted = (p: ProductRules): boolean =>
    v.volume.some((d) => d.productId === null || d.productId === p.productId);
  // F28 (Block 4) — the limits are read as a comparison: one row a product, its figures in columns that line
  // up (price, lowest price, the most that may come off, where you are asked first), the policy said once above.
  // A product being answered, or needing an answer, has its form in a full-width row under its figures.
  const cols = [t(locale, 'data.export.col.product'), t(locale, 'data.export.col.price'), t(locale, 'discover.floor'),
    t(locale, 'data.export.col.maxOff'), t(locale, 'data.export.col.askAbove')];
  const cell = (i: number, html: string, cls = ''): string => `<td data-label="${esc(cols[i]!)}"${cls ? ` class="${cls}"` : ''}>${html}</td>`;
  const productRow = (p: ProductRules): string => {
    const label = productName(locale, { name: p.name, nameZh: p.nameZh }) ?? p.sku;
    const open = draft.productId === p.productId;
    const anchor = `p-${p.productId}`;
    // Phase 9 (missed-13) — opening a product lands on its own form, and the form can be closed again.
    const close = open ? `<a class="deeper" href="${PRICES_PATH}#${esc(anchor)}">${esc(t(locale, 'prices.close'))}</a>` : '';
    const rules = p.own ?? (isCovered(p) ? v.businessDefault : null);
    const formOpen = open || (p.own === null && !isCovered(p));
    const thumb = p.photoToken
      ? `<img class="pa-thumb" src="/media/${esc(encodeURIComponent(p.photoToken))}" alt="" loading="lazy" width="44" height="44">`
      : `<span class="pa-thumb pa-initial" aria-hidden="true">${esc([...label.trim()][0] ?? '')}</span>`;
    // Phase 9 (V1-352) — the product's name is what a row is read by: in ink, at the page's size.
    const act = formOpen ? ''
      // Phase 9 (V1-353) — a door, like every other page's, that lands on the product's own row.
      : `<a class="deeper pr-door" href="${PRICES_PATH}?product=${encodeURIComponent(p.productId)}#${esc(anchor)}">${esc(t(locale, p.own ? 'prices.change' : 'prices.inherited.own'))}${GO}</a>`;
    const nameCell = `<th scope="row" class="pr-name"><div class="pr-who">${thumb}<span class="pr-id"><b><bdi>${esc(label)}</bdi></b>${/* CC-31 — hers only */ ''}${ownSku(p.sku) ? `<span class="muted"><bdi>${esc(ownSku(p.sku)!)}</bdi></span>` : ''}${act}</span></div></th>`;
    const pct = (n: number): string => `<bdi>${esc(show.percent(locale, n))}</bdi>`;
    // Phase 9 — a discount comes only from one she wrote; where none reaches this product, its row says so.
    const noneReaches = rules !== null && v.volume.length > 0 && !discounted(p)
      ? `<span class="caption muted">${esc(t(locale, 'prices.table.noDiscount'))}</span>` : '';
    return `<tr class="pr-row${formOpen ? ' has-form' : ''}" id="${esc(anchor)}">${nameCell}
      ${cell(1, p.listPrice !== null ? `<bdi>${esc(show.money(locale, p.listPrice))}</bdi>` : `<span class="muted">${esc(t(locale, 'product.detail.noPrice'))}</span>`, 'num')}
      ${cell(2, rules ? `<b><bdi>${esc(show.money(locale, rules.floor))}</bdi></b>` : `<span class="pr-missing">${esc(t(locale, 'product.head.floorNone'))}</span>`, 'num')}
      ${cell(3, rules ? `${pct(rules.maxDiscountPct)}${noneReaches}` : '', 'num')}
      ${cell(4, rules ? pct(rules.askAbovePct) : '', 'num')}
      </tr>
      ${formOpen ? `<tr class="pr-form-row"><td colspan="5">${p.own === null && !isCovered(p) ? `<p class="fwarn">${esc(t(locale, 'prices.notStated', { name }))}</p>` : ''}${form(p.productId, p.own, t(locale, 'prices.forProduct', { product: label }), '', open, 'h3', close)}</td></tr>` : ''}`;
  };
  const table = (rows: readonly ProductRules[], caption: string): string => `<table class="pr-table">
      <caption class="sr">${esc(caption)}</caption>
      <thead><tr>${cols.map((c, i) => `<th scope="col"${i > 0 ? ' class="num"' : ''}>${esc(c)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(productRow).join('')}</tbody></table>`;

  // Phase 9 (V1-351) — with every product answered for on its own and no
  // answer for everything, the empty form for everything is folded away, not
  // the first thing on the page; it opens with one tap.
  const allOwn = v.businessDefault === null && needing.length === 0 && covered.length === 0 && answered.length > 0;
  const everything = form(null, v.businessDefault, '', t(locale, 'prices.default.sub', { name }), opened === null, 'h2');

  // Phase 9 (V1-353) — the way back is at the top, as on every other page.
  return `<section class="product-limits">${back(ASSISTANT_PAGE_NOW, t(locale, 'nav.settings'))}
    <h1 class="page">${esc(t(locale, 'prices.d13.title'))}</h1>
    ${flashBanner(flash)}
    <p class="lede">${esc(t(locale, 'prices.lede', { name }))}</p>
    ${quantityFirstLine(v, locale)}

    <section class="fblock pr-block" id="everything">
      <h2>${esc(t(locale, 'prices.default.title'))}</h2>
      ${allOwn ? `<details class="pr-fold"${refused && sentKey === null ? ' open' : ''}><summary>${esc(t(locale, 'prices.default.open'))}</summary>${everything}</details>` : everything}
    </section>

    ${needing.length > 0 ? `<section class="fblock pr-block">
      <h2>${esc(t(locale, 'prices.needing.title', { name }))}</h2>
      <p class="fdesc">${esc(t(locale, needing.length === 1 ? 'product.list.needLimits.one' : 'prices.needing.sub', { n: needing.length, name }))}</p>
      ${table(needing, t(locale, 'prices.needing.title', { name }))}
    </section>` : ''}

    ${answered.length > 0 ? `<section class="fblock pr-block">
      <h2>${esc(t(locale, 'prices.answered.title'))}</h2>
      ${table(answered, t(locale, 'prices.answered.title'))}
    </section>` : ''}

    ${covered.length > 0 ? `<section class="fblock pr-block">
      <h2>${esc(t(locale, 'prices.inherited.title'))}</h2>
      ${table(covered, t(locale, 'prices.inherited.title'))}
    </section>` : ''}

    ${volumeSection(v, locale, volumeErrors, volumeDraft)}
    ${renderPricesToMe(locale, v.pricesToOwner ?? false, true)}
    ${deeper('/app/settings/data/price-rules', t(locale, 'prices.copy'), '', 'download')}
    </section>`;
}

/** D13 (E2) — "ask how many first" is a wholesaler's question; its answer is shown here, changed on its step. */
function quantityFirstLine(v: PriceRulesView, locale: Locale): string {
  const name = assistantName(locale);
  return `<p class="pr-rule" id="quantity-first">${esc(t(locale, v.quantityFirst ? 'prices.d13.qtyFirst.yes' : 'prices.d13.qtyFirst.no', { name }))}
    <a class="deeper" href="/app/assistant/selling/price">${esc(t(locale, 'prices.d13.change'))}</a></p>`;
}

/**
 * K5 — the fallback for an owner with no list (services, agencies, a shop that prices only in private messages):
 * every price question comes to her. Its own form: one press either way. D13 — it lives on the Prices page now
 * (`onPrices` brings the owner back there); Add products keeps its copy for a business with no list.
 *
 * Phase 9 (V1-326) — the button says what pressing it does, and turning it on asks first.
 */
export function renderPricesToMe(locale: Locale, on: boolean, onPrices = false): string {
  const name = assistantName(locale);
  return `<div class="block" id="prices-to-me">
      <h2>${esc(t(locale, 'product.pricesToMe.title'))}</h2>
      <p>${esc(t(locale, on ? 'product.pricesToMe.on' : 'product.pricesToMe.intro', { name }))}</p>
      <form method="post" action="/app/products/prices-to-me">
        <input type="hidden" name="on" value="${on ? '0' : '1'}" />${onPrices ? '<input type="hidden" name="from" value="prices" />' : ''}
        <button class="btn" type="submit"${on ? '' : ` onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'product.pricesToMe.confirmOn', { name }))}"`}>${esc(t(locale, on ? 'product.pricesToMe.turnOff' : 'product.pricesToMe.turnOn', { name }))}</button>
      </form>
    </div>`;
}

/**
 * Jury fix D13 (SELLER-35, IA-7, DESIGN-13, AGENT-27) — the Prices page for shops and brands.
 *
 * One switch, "Never discount" (the default) or "Allow up to N%", and the rule in force said as a sentence above it.
 * The selected product has its own money editor. The overview lists exceptions to the shop rule. Volume discounts appear once a discount is allowed or one exists:
 * a discount comes only from one she wrote (G22), so "up to N%" with none written says so.
 */
function renderShopPrices(
  v: PriceRulesView, locale: Locale, flash: Flash | null, opened: string | null,
  shopError: { readonly minimum?: string; readonly pct?: string; readonly productId?: string } | null,
  volumeErrors: Partial<Record<VolumeField, VolumeError>>, volumeDraft: Partial<Record<VolumeField | 'productId', string>>,
): string {
  const name = assistantName(locale);
  const pct = (n: number): string => show.percent(locale, n);
  // The rule in force: the shop's own percentage, else a wholesaler's three answers written before, else none yet.
  const rulePct = v.shopPct ?? v.businessDefault?.maxDiscountPct ?? null;
  const effective = rulePct ?? 0;
  const sentence = v.shopPct !== null && v.shopPct !== undefined
    ? (v.shopPct === 0 ? t(locale, 'prices.d13.rule.never', { name })
      : t(locale, v.volume.length ? 'prices.d13.rule.upTo' : 'prices.d13.rule.upToNone', { name, pct: pct(v.shopPct) }))
    : v.businessDefault
      ? t(locale, 'prices.d13.rule.three', { name, max: pct(v.businessDefault.maxDiscountPct),
        floor: show.money(locale, v.businessDefault.floor), ask: pct(v.businessDefault.askAbovePct) })
      : t(locale, 'prices.d13.rule.none', { name });
  const upTo = rulePct !== null && rulePct > 0;
  const typedPct = shopError && !shopError.productId ? shopError.pct ?? '' : upTo ? String(rulePct) : '';
  const pctBad = shopError !== null && !shopError.productId;

  const selected = v.products.find(p => p.productId === opened);
  const differ = v.products.filter((p) => p.own !== null
    && !(p.own.maxDiscountPct === effective && p.own.askAbovePct === effective));
  const productSentence = (p: ProductRules): string => p.own!.maxDiscountPct === 0
    ? t(locale, 'prices.d13.differ.never')
    : t(locale, 'prices.d13.differ.upTo', { pct: pct(p.own!.maxDiscountPct), floor: show.money(locale, p.own!.floor) });
  const ruleFields = `<input type="hidden" name="mode" value="${effective > 0 ? 'upTo' : 'never'}" /><input type="hidden" name="pct" value="${esc(String(effective))}" />`;
  const differRow = (p: ProductRules): string => {
    const label = productName(locale, { name: p.name, nameZh: p.nameZh }) ?? p.sku;
    const anchor = `p-${p.productId}`;
    const open = opened === p.productId;
    const bad = shopError?.productId === p.productId;
    // A single group of three decimal digits is ambiguous to the typed-money parser.
    const stored = (p.own?.floor.amount ?? '').replace(/\.\d{3}$/, digits => digits + '0');
    const minimum = bad ? shopError?.minimum ?? '' : stored;
    const parsed = bad ? readTypedAmount(minimum) : null;
    const invalidFormat = !parsed || parsed === 'ambiguous' || compareDecimal(roundDecimal(parsed, 4), parsed) !== 0;
    const moneyForm = p.listPrice ? `<form method="post" action="${PRICES_PATH}/product" class="pform pr-own" data-ap-src="${MINIMUM_JS}">
      <input type="hidden" name="productId" value="${esc(p.productId)}" />
      <label class="pq"><span>${esc(t(locale, 'discover.floor'))} (${esc(p.listPrice.currency)})</span>
        <input name="minimum" data-list-price="${esc(p.listPrice.amount)}" data-current="${esc(stored)}" data-rate="${p.own?.maxDiscountPct ?? ''}" inputmode="decimal" required maxlength="24" value="${esc(minimum)}"${bad ? ' aria-invalid="true" aria-describedby="minimum-error" autofocus' : ''} />
      </label>
      ${bad ? `<p class="perr" role="alert" id="minimum-error">${esc(invalidFormat ? t(locale,'discover.format') : t(locale,'discover.range',{price:show.money(locale,p.listPrice)}))}</p>` : ''}
      <p class="fdesc">${esc(t(locale,'discover.explain',{name}))}</p>
      ${p.own ? `<label><input type="checkbox" name="allowIncrease" value="yes" /> ${esc(t(locale,'discover.raise'))}</label>` : ''}
      <p class="fdesc">${esc(t(locale,'discover.after'))} · <output data-preview-rate>${p.own && !bad ? esc(pct(p.own.maxDiscountPct)) : '—'}</output></p>
      <div class="acts"><button class="btn send" type="submit">${esc(t(locale,'prices.save'))}</button>
        <a class="deeper" href="/app/products/${esc(p.productId)}">${esc(t(locale,'prices.close'))}</a></div>
    </form>` : deeper(`/app/products/${p.productId}`, t(locale,'nav.products'));

    return `<li class="row lines pr-differ" id="${esc(anchor)}">
      <div class="pr-name"><b><bdi>${esc(label)}</bdi></b>${p.listPrice ? ` <span class="muted"><bdi>${esc(show.money(locale, p.listPrice))}</bdi></span>` : ''}</div>
      <p class="fdesc">${open && p.own ? esc(t(locale,'discover.current')) + ' · ' : ''}${p.own ? esc(productSentence(p)) : esc(t(locale,'product.head.floorNone'))}</p>
      ${open ? moneyForm : `<a class="deeper pr-door" href="${PRICES_PATH}?product=${encodeURIComponent(p.productId)}#${esc(anchor)}">${esc(t(locale, 'prices.d13.change'))}${GO}</a>`}
    </li>`;
  };

  if (selected) return `<section class="product-limits shop-prices">
    ${back(`/app/products/${selected.productId}`,t(locale,'nav.products'))}
    <h1 class="page">${esc(t(locale,'discover.floor'))}</h1>${flashBanner(flash)}
    <ul class="rows">${differRow(selected)}</ul>
    <section class="fblock pr-block"><h2>${esc(t(locale,'prices.d13.discounts'))}</h2>
    ${rulePct === null ? '' : `<p class="pr-rule">${esc(sentence)}</p>`}
    ${selected.own && rulePct !== null ? `<form method="post" action="${PRICES_PATH}/product" class="pr-align">
      <input type="hidden" name="pct" value="${esc(String(rulePct))}" /><input type="hidden" name="productId" value="${esc(selected.productId)}" />
      <button class="btn" type="submit">${esc(t(locale,'prices.d13.differ.useRule'))} · ${esc(productName(locale,selected) ?? selected.sku)}</button></form>` : ''}
    ${deeper(PRICES_PATH,t(locale,'prices.d13.title'))}</section></section>`;
  return `<section class="product-limits shop-prices">${back(ASSISTANT_PAGE_NOW, t(locale, 'nav.settings'))}
    <h1 class="page">${esc(t(locale, 'prices.d13.title'))}</h1>
    ${flashBanner(flash)}
    <section class="fblock pr-block" id="everything">
      <h2>${esc(t(locale, 'prices.d13.discounts'))}</h2>
      <p class="pr-rule">${esc(sentence)}</p>
      <form method="post" action="${PRICES_PATH}/shop" class="pform pr-switch">
        <fieldset class="pr-choices"><legend class="sr">${esc(t(locale, 'prices.d13.discounts'))}</legend>
          <label class="pr-choice"><input type="radio" name="mode" value="never" required${upTo || pctBad || rulePct === null ? '' : ' checked'} /> <span>${esc(t(locale, 'prices.d13.never'))}</span></label>
          <label class="pr-choice"><input type="radio" name="mode" value="upTo"${upTo || pctBad ? ' checked' : ''} /> <span>${esc(t(locale, 'prices.d13.upTo'))}</span></label>
          <label class="pq pr-pct"><span>${esc(t(locale, 'prices.d13.pct'))}</span>
            <input name="pct" inputmode="decimal" value="${esc(typedPct)}"${pctBad ? ' aria-invalid="true" aria-describedby="pr-pct-err" autofocus' : ''} />
            ${pctBad ? `<p class="perr" role="alert" id="pr-pct-err">${esc(t(locale, 'prices.d13.error.pct'))}</p>` : ''}</label>
        </fieldset>
        <div class="acts"><button class="btn send" type="submit">${esc(t(locale, 'prices.save'))}</button></div>
      </form>
    </section>
    ${differ.length > 0 ? `<section class="fblock pr-block" id="differ">
      <h2>${esc(t(locale, 'prices.d13.differ.title'))}</h2>
      <p class="fdesc">${esc(t(locale, 'prices.d13.differ.sub'))}</p>
      <ul class="rows">${differ.map(differRow).join('')}</ul>
      <form method="post" action="${PRICES_PATH}/shop">${ruleFields}${differ.map((p) => `<input type="hidden" name="align:${esc(p.productId)}" value="1" />`).join('')}
        <button class="btn" type="submit">${esc(t(locale, 'prices.d13.differ.alignAll'))}</button></form>
    </section>` : ''}
    ${upTo || v.volume.length > 0 ? volumeSection(v, locale, volumeErrors, volumeDraft) : ''}
    ${renderPricesToMe(locale, v.pricesToOwner ?? false, true)}
    ${deeper('/app/settings/data/price-rules', t(locale, 'prices.copy'), '', 'download')}
    </section>`;
}

/**
 * G22 — the section that makes her ceiling mean something.
 *
 * It sits AFTER her limits, on purpose: a discount is a thing she gives inside
 * a floor she has already stated, and the page reads in that order. With no
 * rule written, it says plainly that she never offers one — which is the truth
 * the product has always had and never said.
 */
function volumeSection(
  v: PriceRulesView, locale: Locale, errors: Partial<Record<VolumeField, VolumeError>>,
  typed: Partial<Record<VolumeField | 'productId', string>> = {},
): string {
  const name = assistantName(locale);
  const err = (f: VolumeField): string =>
    errors[f] ? `<p class="perr" role="alert" id="pv-err-${f}">${esc(t(locale, `prices.volume.error.${errors[f]}` as MessageKey, { name }))}</p>` : '';
  // B21 — the refused field is marked and is where the page lands; what was typed stays.
  const firstBad = (['minQty', 'discountPct'] as const).find((f) => errors[f]);
  const field = (f: VolumeField): string => !errors[f] ? ''
    : ` aria-invalid="true" aria-describedby="pv-err-${f}"${f === firstBad ? ' autofocus' : ''}`;
  const kept = (f: VolumeField): string => (firstBad && typed[f] !== undefined ? ` value="${esc(typed[f]!)}"` : '');

  const rows = v.volume.map((d) => `<li class="row lines">
      <div class="pr-name"><bdi>${esc(t(locale, 'prices.volume.row', {
        qty: show.quantity(locale, d.minQty), pct: d.discountPct,
        product: d.productLabel ?? t(locale, 'prices.volume.everyProduct'),
      }))}</bdi></div>
      ${d.asksFirst ? `<p class="fdesc">${esc(t(locale, 'prices.volume.asksFirst', { name }))}</p>` : ''}
      <form method="post" action="/app/business/prices/volume/${esc(d.id)}/archive">
        <button class="btn" type="submit" onclick="return confirm(this.dataset.confirm)"
          data-confirm="${esc(t(locale, 'prices.volume.removeConfirm'))}">${esc(t(locale, 'prices.volume.remove'))}</button>
      </form>
    </li>`).join('');

  return `<section class="fblock pr-block" id="volume">
    <h2>${esc(t(locale, 'prices.volume.title'))}</h2>
    <p class="fdesc">${esc(t(locale, 'prices.volume.sub', { name }))}</p>
    ${v.volume.length
      ? `<ul class="rows">${rows}</ul>`
      // Phase 9 (new-15) — no discount is a valid choice, not a thing waiting for her: no amber mark.
      : `<p class="fempty">${esc(t(locale, 'prices.volume.none', { name }))}</p>`}
    <form method="post" action="/app/business/prices/volume" class="pform">
      <label class="pq"><span>${esc(t(locale, 'prices.volume.q.product'))}</span>
        <select name="productId">
          <option value="">${esc(t(locale, 'prices.volume.everyProduct'))}</option>
          ${v.products.map((p) => `<option value="${esc(p.productId)}"${firstBad && typed.productId === p.productId ? ' selected' : ''}>${
            esc(show.isolate(locale, productName(locale, { name: p.name, nameZh: p.nameZh }) ?? p.sku))}</option>`).join('')}
        </select></label>
      <label class="pq"><span>${esc(t(locale, 'prices.volume.q.minQty'))}</span>
        <input name="minQty" inputmode="numeric" required${field('minQty')}${kept('minQty')} />${err('minQty')}</label>
      <label class="pq"><span>${esc(t(locale, 'prices.volume.q.discount'))}</span>
        <input name="discountPct" inputmode="decimal" required${field('discountPct')}${kept('discountPct')} />${err('discountPct')}</label>
      <button class="btn" type="submit">${esc(t(locale, 'verb.add'))}</button>
    </form>
  </section>`;
}


/**
 * M29 follow-up — how many price rules were never authored by a human?
 *
 * Rows the OLD `confirmImport` wrote carry floor = the list price, no discount
 * authority, no ask-above threshold. Nothing migrates them and nothing should:
 * guessing at what the owner meant is the exact failure M29 removed.
 *
 * THE VALUES CANNOT DISCRIMINATE. `validatePriceRules` accepts floor == list
 * with 0/0 from a real owner — it only rejects a floor ABOVE list — so a
 * fabricated triple is indistinguishable from a conservative real one by
 * inspection. The AUDIT TRAIL can: `savePriceRules` is the only writer left and
 * it always records `price_rules_set`, which the importer never could. So this
 * reads what was recorded rather than inferring from what the row says.
 *
 * Operator-only. The owner cannot fix it and did not cause it, and on a factory
 * provisioned after M29 the answer is zero — the check earns its place by
 * staying silent until an old tenant appears.
 */
export async function countUnauthoredPriceRules(db: Db, businessIdRaw: string): Promise<number> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return 0;
  return withTenantTx(db, bid.value, async (tx) => {
    const r = await sql<{ n: number }>`
      select count(*)::int as n
        from pricing_policy pp
       where pp.business_id = ${bid.value}
         and not exists (
           select 1 from channel_audit ca
            where ca.business_id = ${bid.value}
              and ca.action = 'price_rules_set'
              -- Both sides are null for the business-wide default, and
              -- IS NOT DISTINCT FROM is the only comparison that matches
              -- there; plain equality would silently never match it.
              and (ca.detail ->> 'productId') is not distinct from pp.product_id::text
         )
    `.execute(tx);
    return Number(r.rows[0]?.n ?? 0);
  });
}
