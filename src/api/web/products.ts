import { parseOptions, formatOptions, optionsOf, type ProductOption } from '../../core/commerce/options.js';
import { PHOTO_READS_A_DAY } from '../../db/allowance.js';
import { sql } from 'kysely';
import { literalLike } from '../../db/customerPaging.js';
import { type Money, type Currency, parseCurrency, moneyFromRow } from '../../core/types/money.js';
import { type Decimal, compareDecimal, decimal, roundDecimal, signOf } from '../../core/types/decimal.js';
import { readTypedAmount } from '../../core/commerce/amount.js';
import { currencyOf } from '../../db/currency.js';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { importSteps } from './importSteps.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { parsePriceLines, type ExtractedProduct } from '../../core/onboard/catalogImport.js';
import { diffAgainstCatalogue, type CatalogueEntry } from '../../core/onboard/catalogDiff.js';
import { rowsFromParsed, asExtracted, liveRows, type ImportRow } from '../../core/onboard/importReview.js';
import { defaultUnitFor, sellsByQuantity } from '../../core/owner/sellingStyle.js';
import { renderStoreForms, filePick, type StoreFormRefusal, type ShopifyFormProps } from './storeImport.js';
import { savePriceRulesTx, renderPricesToMe, PRICES_PATH } from './priceRules.js';
export { renderPricesToMe };
import { mayLoad } from './thirdParty.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, tn, assistantName } from './say.js';
import { labelled, formatList } from '../../core/owner/i18n/format.js';
import { unitCounted } from '../../core/owner/i18n/units.js';
import { generatedSku, ownSku } from '../../core/owner/sku.js';
import { cleanName, parseCustomerNames, MAX_ALIAS_LENGTH } from '../../core/onboard/aliases.js';
import { removePriceTier } from '../../db/priceTiers.js';
import { namesWanted, type ScriptLanguage } from '../../core/onboard/scriptNames.js';
import { languageCalled } from './namesWanted.js';
import { scriptNeeds } from '../../db/setup.js';
import { addAliases, renameAlias, removeAlias } from '../../db/productAliases.js';
import { productPhotoToken, PRODUCT_PHOTO_MAX_BYTES } from '../../db/productPhotos.js';
import { OPTION_JS, esc, back, deeper, conversationUrl } from './layout.js';
import { stateBlock, stateNext } from './stateBlock.js';
import { filterBar } from './filterBar.js';
import { flashBanner, type Flash, type FlashPart } from './flash.js';
import { OWNER_VIEW, type Viewer } from '../../core/conversation/people.js';
import * as show from './values.js';
import { GO } from './icons.js';
import { productReturnHref } from './productNavigation.js';
import { loadProductClaims, renderProductClaims, type ProductClaimsView } from './productClaims.js';

/** Phase 4 — prices and products are the owner's (CC-07). A sales assistant
 *  reads them; in place of each form that would only refuse, this line. */
const ownerDecides = (locale: Locale): string =>
  `<p class="muted">${esc(t(locale, 'staff.ownerDecides'))}</p>`;

/**
 * M9.5 + ADR-0008 — Product Knowledge Center. A VIEW over the EXISTING catalog
 * plus a teach flow that reuses the M6 parser. The read model is language-NEUTRAL
 * (raw name + name_zh, unit codes, reject codes); the renderer localizes. Product
 * NAMES are data, not chrome: zh prefers name_zh, en/ar use the neutral latin name
 * (there is no Arabic product name — never invented).
 *
 * Trust rule (engine-enforced): a product without a confirmed price is inserted
 * is_active=false — it shows "Needs a price" and CANNOT affect a quote.
 */

const displayName = (locale: Locale, name: string, nameZh: string | null): string =>
  locale === 'zh' ? (nameZh ?? name) : name;
/** RT — the unit codes a price can be per, each in the reader's language; the owner's own word as she typed it. */
const UNIT_CODES = new Set(['item', 'pcs', 'pair', 'set', 'pack', 'box', 'carton', 'dozen', 'bottle', 'kg', 'g', 'm', 'l', 'ml']);
export const unitLabel = (locale: Locale, unit: string): string =>
  UNIT_CODES.has(unit) ? t(locale, `product.unit.${unit}` as MessageKey) : unit;
/** The unit beside a count of `n`: "1 item", "2 items" — one and many where the reader's language tells them apart (i18n/units.ts). */
export const unitFor = (locale: Locale, unit: string, n: number): string => unitCounted(locale, unit, unitLabel(locale, unit), n);
/**
 * The warmth run, phase 9 (w4-products-knowledge-07) — the units a price can be
 * per, as a choice: "item" and "pcs" are one unit under two codes (a shop's word
 * and a factory's), so only one of them is offered — the one in use, else the
 * business's own (`defaultUnitFor`). The owner's own word comes first when it is
 * none of the codes. The product page and the import review offer the same list.
 */
export function unitChoices(current: string, ownDefault: string): readonly string[] {
  const twin: Readonly<Record<string, string>> = { item: 'pcs', pcs: 'item' };
  const drop = twin[current] ?? twin[ownDefault] ?? 'item';
  return [...(UNIT_CODES.has(current) ? [] : [current]), ...[...UNIT_CODES].filter((c) => c !== drop)];
}
/**
 * Phase 9 (V1-317) — the unit ONE of something is counted in, for a price per
 * unit: "$1.05/pc", never "$1.05/pcs". Only `pcs` has a plural label; every
 * other code is already said in the singular.
 */
const unitOne = (locale: Locale, unit: string): string =>
  unit === 'pcs' ? t(locale, 'product.unit.pcs.one') : unitLabel(locale, unit);
/**
 * Phase 9 (V1-299) — ONE way to write a product's price, on the list, the
 * product's page and its recent quotes: the price of one unit. The list said
 * "500 pcs: $1.05" (which reads as five hundred for $1.05), the page "500+ pcs
 * $1.05" and the quotes "$1.05/pcs".
 */
export const perUnit = (locale: Locale, price: Money, unit: string): string =>
  t(locale, 'product.price.perUnit', { price: show.money(locale, price), unit: unitOne(locale, unit) });
/**
 * Jury fix G2 (DESIGN-9) — a shop's or a brand's price is the price: "$36.00", never "$36.00/item" or "$1.95/pc".
 * Only a business that sells by quantity, or a product priced in a unit of its own ("kg", "pair"), says what it is per.
 */
export const shownPrice = (locale: Locale, price: Money, unit: string, kind: string | null | undefined): string =>
  !sellsByQuantity(kind) && (unit === 'item' || unit === 'pcs') ? show.money(locale, price) : perUnit(locale, price, unit);
/** Jury fix G2 — where each state is fixed: the product page's own field, or its price limits. */
export const fixHref = (id: string, status: ProductStatus): string => {
  const pid = encodeURIComponent(id);
  return status === 'needs_limits' ? `${PRICES_PATH}?product=${pid}#p-${pid}`
    : `/app/products/${pid}#${status === 'not_findable' ? 'f-names' : status === 'not_offered' ? 'f-offer' : 'f-price'}`;
};

/**
 * The warmth run, phase 9 (w4-products-knowledge-16) — no product of hers is at
 * this address: said as that, never "it may have been removed" (a product is
 * never erased; the page says so), with the way back to where it was looked for.
 */
export const renderProductMissing = (locale: Locale, to: { readonly href: string; readonly label: string } | null = null): string =>
  `<section class="state" data-state="unavailable"><h1 class="page state-h">${esc(t(locale, 'product.notFound'))}</h1><p class="state-p">${esc(t(locale, 'product.notFound.body'))}</p><p class="state-next">${
    deeper(to?.href ?? '/app/products', to?.label ?? t(locale, 'product.detail.back'))}</p></section>`;

/** Phase 9 (missed-03) — an address cut short is a product that is not here, never a broken page. */
const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID_SHAPE.test(s);

/** One figure (or a figure and its word), isolated so a right-to-left line cannot reorder it. */
const iso = (x: string): string => `<bdi>${esc(x)}</bdi>`;

/** CC-31 — her own article number beside a name, muted; nothing for one the import made up. */
const skuMark = (sku: string): string => {
  const own = ownSku(sku);
  return own ? ` <span class="muted"><bdi>${esc(own)}</bdi></span>` : '';
};

export type ProductListItem = {
  readonly id: string;
  readonly name: string;
  readonly nameZh: string | null;
  readonly sku: string;
  /** 0081 — null: no minimum. */
  readonly moq: number | null;
  readonly unit: string;
  readonly entryQty: number | null;
  readonly entryPrice: Money | null;
  readonly learned: boolean;
  /** D1 — WHAT is missing, so the badge can say it instead of "Needs a price" beside a price. */
  readonly status: ProductStatus;
  readonly imageMatchable: boolean;
  /** Only a locally stored photo that Nomi actually serves. */
  readonly photoToken?: string | null;
  /** Deactivated products stay in the list but are not something you sell. */
  readonly isActive: boolean;
  /**
   * 2026-10-14 — languages the owner chose or buyers wrote in (`scriptNeeds`), with their own script, that none of
   * its names is written in (active products only): the step waits on these.
   */
  readonly namesWanted?: readonly ScriptLanguage[];
  /** …and the profile's other script languages none of its names is in: a suggestion, said once on the list. */
  readonly namesSuggested?: readonly ScriptLanguage[];
};

/**
 * D1 — four states, because "not learned" was three different things and the
 * badge named only one of them:
 *   needs_price    no price at all
 *   needs_limits   priced, but no price limits cover it — her next step is one page away
 *   not_offered    priced and covered, and switched off (by her, or a floor above its price)
 *   learned        she sells it
 */
export type ProductStatus = 'learned' | 'needs_price' | 'needs_limits' | 'not_offered' | 'not_findable';

/**
 * T3 — "Ready" (no mark) only for a product customers can reach: offered, priced,
 * AND found by some name (`src/core/onboard/aliases.ts`). Offered and priced but
 * found by no name is its own state, said on the page.
 */
export const productStatus = (p: {
  readonly isActive: boolean; readonly hasPrice: boolean; readonly hasLimits: boolean; readonly findable: boolean;
}): ProductStatus =>
  !p.hasPrice ? 'needs_price'
  : p.isActive ? (p.findable ? 'learned' : 'not_findable')
  : p.hasLimits ? 'not_offered' : 'needs_limits';

/** RT — the business's kind, for what its product pages state (`sellsByQuantity`). */
export async function businessKind(db: Db, businessIdRaw: string): Promise<string | null> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return null;
  return withTenantTx(db, bid.value, (tx) => kindOf(tx, bid.value));
}

export async function loadProductList(db: Db, businessIdRaw: string): Promise<readonly ProductListItem[]> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return [];
  return withTenantTx(db, bid.value, (tx) => productListItems(tx, bid.value));
}

async function productListItems(tx: Tx, businessId: BusinessId, limit = 200, offset = 0, q = ''): Promise<readonly ProductListItem[]> {
  const needs = await scriptNeeds(tx, businessId); return (await sql<{
    id: string; name: string; name_zh: string | null; sku: string; moq: number | null; unit: string;
    is_active: boolean; price: string | null; currency: string;
    entry_qty: number | null; entry_price: string | null; extras: number; has_limits: boolean; has_alias: boolean;
    aliases: string[]; photo_token: string | null; has_meaning: boolean;
  }>`
    select (select i.token from product_images i where i.product_id = p.id and i.token is not null limit 1) as photo_token,
           p.id, p.name, p.name_zh, p.sku, p.moq, p.unit, p.is_active, p.price_usd_per_unit as price,
           (select coalesce(array_agg(a.alias), '{}') from product_aliases a where a.product_id = p.id) as aliases,
           p.currency, t.min_qty as entry_qty, t.unit_price_usd as entry_price,
           exists (select 1 from pricing_policy pp where pp.business_id = p.business_id
                    and (pp.product_id = p.id or pp.product_id is null)) as has_limits,
           (select count(*) from product_aliases a where a.product_id = p.id)
             + (select count(*) from product_images i where i.product_id = p.id) as extras,
           exists (select 1 from product_aliases a where a.product_id = p.id) as has_alias,
           p.meaning is not null as has_meaning
      from products p
      left join lateral (select min_qty, unit_price_usd from price_tiers pt
                          where pt.product_id = p.id order by min_qty asc limit 1) t on true
     where p.business_id = ${businessId}::uuid and ${productSearch(q)}
     -- The warmth run, phase 9 (w4-products-knowledge-05) — the newest change first,
     -- and a tie (an import writes many products in one instant) broken the same way every visit.
     order by p.is_active desc, p.updated_at desc, p.name, p.id
     limit ${limit} offset ${offset}
  `.execute(tx)).rows.map((r): ProductListItem => {
    const entryPrice = r.entry_price ?? r.price;
    return {
      id: r.id, name: r.name, nameZh: r.name_zh, sku: r.sku, moq: r.moq, unit: r.unit,
      entryQty: r.entry_qty ?? (entryPrice !== null ? r.moq ?? 1 : null),
      // G18 — her product's own currency, not an assumed dollar.
      entryPrice: entryPrice === null ? null : moneyFromRow(entryPrice, r.currency),
      learned: r.is_active && entryPrice !== null,
      status: productStatus({ isActive: r.is_active, hasPrice: entryPrice !== null, hasLimits: r.has_limits, findable: r.has_alias || r.has_meaning }),
      imageMatchable: r.is_active && Number(r.extras) > 0,
      isActive: r.is_active, photoToken: r.photo_token,
      // B2 (0268) — a product with its meaning made is found in every language by what it is: no name is missing.
      namesWanted: r.is_active && !r.has_meaning ? namesWanted(needs.required, [r.name, r.name_zh, ...r.aliases]) : [],
      namesSuggested: r.is_active && !r.has_meaning ? namesWanted(needs.suggested, [r.name, r.name_zh, ...r.aliases]) : [],
    };
  });
}

/** Literal substring search across the complete catalogue, including stopped products and their names. */
const productSearch = (q: string) => !q ? sql`true` : sql`(
  p.name ilike ${literalLike(q)} or p.name_zh ilike ${literalLike(q)} or p.sku ilike ${literalLike(q)}
  or exists (select 1 from product_aliases a where a.product_id = p.id and a.alias ilike ${literalLike(q)}))`;
export type ProductPage = {
  readonly items: readonly ProductListItem[]; readonly q: string; readonly total: number;
  readonly page: number; readonly pageSize: number; readonly next: string | null; readonly prev: string | null;
};
export type ProductPageOptions = { readonly q?: string; readonly page?: number; readonly pageSize?: number };

/** Bounded numbered pages retain the established catalogue ordering. Page numbers outside this
 * filtered catalogue are clamped, so changed filters and stale bookmarks always reach actual rows. */
export async function loadProductPage(db: Db, businessIdRaw: string, opts: ProductPageOptions = {}): Promise<ProductPage> {
  const q = (opts.q ?? '').trim().slice(0, 200);
  const pageSize = Number.isSafeInteger(opts.pageSize) ? Math.max(1, Math.min(100, opts.pageSize!)) : 50;
  const requested = Number.isSafeInteger(opts.page) ? Math.max(1, opts.page!) : 1;
  const empty: ProductPage = {items:[],q,total:0,page:1,pageSize,next:null,prev:null};
  const bid = parseBusinessId(businessIdRaw); if (!bid.ok) return empty;
  return withTenantTx(db, bid.value, async (tx) => {
    const total = (await sql<{n:number}>`select count(*)::int as n from products p
      where p.business_id = ${bid.value}::uuid and ${productSearch(q)}`.execute(tx)).rows[0]?.n ?? 0;
    const page = Math.min(requested, Math.max(1, Math.ceil(total / pageSize)));
    const items = await productListItems(tx, bid.value, pageSize, (page - 1) * pageSize, q);
    const href = (n:number):string => {
      const query = new URLSearchParams(); if(q)query.set('q',q); if(n>1)query.set('page',String(n));
      return '/app/products'+(query.size ? '?'+query : '');
    };
    return {items,q,total,page,pageSize,prev:page>1?href(page-1):null,next:page*pageSize<total?href(page+1):null};
  });
}

export type ProductDetail = {
  readonly id: string;
  /** 2026-10-14 — languages the owner chose or buyers wrote in that none of its names is written in (active only). */
  readonly namesWanted?: readonly ScriptLanguage[];
  /** …and the profile's other script languages none of its names is in: a suggestion. */
  readonly namesSuggested?: readonly ScriptLanguage[];
  readonly name: string;
  readonly nameZh: string | null;
  readonly sku: string;
  readonly category: string | null;
  readonly unit: string;
  /** 0081 — null: no minimum. */
  readonly moq: number | null;
  readonly leadTimeDays: number | null;
  readonly customizable: boolean;
  /** RT — the business's kind: a shop's page shows a minimum only where one is set. Absent: bulk. */
  readonly businessKind?: string | null;
  readonly learned: boolean;
  readonly status: ProductStatus;
  readonly imageMatchable: boolean;
  /** M29 — whether she offers it to buyers. Archive-never-erase: false, not gone. */
  readonly isActive: boolean;
  readonly tiers: readonly { minQty: number; maxQty: number | null; unitPrice: Money }[];
  readonly aliases: readonly string[];
  readonly images: readonly string[];
  /** Phase 2d (0152) — the photo Nomi serves for it (one the owner can send in a chat), or none. */
  readonly photo?: { readonly token: string } | null;
  /** Phase 9 (V1-306) — each with when it was worked out, for whom, and the conversation it came from. */
  readonly recentQuotes: readonly {
    quantity: number; unitPrice: Money; total: Money;
    at?: Date; customer?: string | null; conversationId?: string | null;
  }[];
  /** CUR — the workspace's one currency: a price typed on this page is in it. */
  readonly currency: Currency;
  /** K3 — the line of her list it was added from, and the photo, when it came from one. */
  readonly source?: { readonly line: string; readonly importId: string | null; readonly photo: number | null } | null;
  /** VAR (0111) — its options: sizes, colours, shades… with no price or stock of their own. */
  readonly options?: readonly ProductOption[];
  /** F26 (Block 4) — the lowest price it is sold at: its own, or the answer for everything (own: false); none stated. */
  readonly floor?: { readonly price: Money; readonly own: boolean } | null;
  /** Jury fix D7c (0252) — what is true of it: the claims it is asked about, those ticked on it, those on for all. */
  readonly claims?: ProductClaimsView;
};

export async function loadProductDetail(db: Db, businessIdRaw: string, productId: string): Promise<ProductDetail | null> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok || !isUuid(productId)) return null;
  return withTenantTx(db, bid.value, async (tx) => {
    const needs = await scriptNeeds(tx, bid.value);
    const p = (await sql<{
      id: string; name: string; name_zh: string | null; sku: string; category: string | null;
      unit: string; moq: number | null; lead_time_days: number | null; customizable: boolean;
      is_active: boolean; price: string | null; currency: string; has_limits: boolean;
      source_line: string | null; source_import_id: string | null; photo: number | null; kind: string | null;
      options: unknown; every_alias: string[]; has_meaning: boolean;
    }>`select id, name, name_zh, sku, category, unit, moq, lead_time_days, customizable, is_active, options,
              (select coalesce(array_agg(a.alias), '{}') from product_aliases a where a.product_id = products.id) as every_alias,
              products.meaning is not null as has_meaning,
              price_usd_per_unit as price, currency, source_line, source_import_id,
              (select b.kind from businesses b where b.id = products.business_id) as kind,
              (select ph.position from catalog_import_photos ph where ph.id = products.source_photo_id) as photo,
              exists (select 1 from pricing_policy pp where pp.business_id = products.business_id
                       and (pp.product_id = products.id or pp.product_id is null)) as has_limits
         from products where id = ${productId} limit 1`.execute(tx)).rows[0];
    if (!p) return null;

    const tiers = (await sql<{ min_qty: number; max_qty: number | null; unit_price_usd: string; currency: string }>`
      select min_qty, max_qty, unit_price_usd, currency from price_tiers where product_id = ${productId} order by min_qty asc`
      .execute(tx)).rows
      .map((tr) => ({ minQty: tr.min_qty, maxQty: tr.max_qty, unitPrice: moneyFromRow(tr.unit_price_usd, tr.currency) }))
      .filter((tr): tr is { minQty: number; maxQty: number | null; unitPrice: Money } => tr.unitPrice !== null);
    const aliases = (await sql<{ alias: string }>`
      select distinct alias from product_aliases where product_id = ${productId} order by alias limit 40`
      .execute(tx)).rows.map((a) => a.alias);
    const images = (await sql<{ url: string }>`
      select url from product_images where product_id = ${productId} order by is_primary desc, sort_order asc limit 8`
      .execute(tx)).rows.map((i) => i.url);
    const recentQuotes = (await sql<{
      quantity: number; unit_price_usd: string; total_usd: string; currency: string;
      created_at: Date; conversation_id: string | null; customer: string | null;
    }>`
      select q.quantity, q.unit_price_usd, q.total_usd, q.currency, q.created_at, q.conversation_id,
             cl.display_name as customer
        from quotes q
        left join conversations cv on cv.id = q.conversation_id
        left join clients cl on cl.id = cv.client_id
       where q.product_id = ${productId} order by q.created_at desc limit 5`
      .execute(tx)).rows
      .map((q) => ({
        quantity: q.quantity,
        unitPrice: moneyFromRow(q.unit_price_usd, q.currency),
        total: moneyFromRow(q.total_usd, q.currency),
        at: q.created_at, customer: q.customer, conversationId: q.conversation_id,
      }))
      .filter((q): q is { quantity: number; unitPrice: Money; total: Money; at: Date; customer: string | null; conversationId: string | null } =>
        q.unitPrice !== null && q.total !== null);

    const learned = p.is_active && (tiers.length > 0 || p.price !== null);
    return {
      id: p.id, name: p.name, nameZh: p.name_zh, sku: p.sku,
      category: p.category, unit: p.unit, moq: p.moq, leadTimeDays: p.lead_time_days, businessKind: p.kind,
      customizable: p.customizable, learned, isActive: p.is_active,
      status: productStatus({ isActive: p.is_active, hasPrice: tiers.length > 0 || p.price !== null, hasLimits: p.has_limits, findable: aliases.length > 0 || p.has_meaning }),
      imageMatchable: p.is_active && aliases.length + images.length > 0,
      // B2 (0268) — found by its meaning in every language: no name is missing.
      namesWanted: p.is_active && !p.has_meaning ? namesWanted(needs.required, [p.name, p.name_zh, ...p.every_alias]) : [],
      namesSuggested: p.is_active && !p.has_meaning ? namesWanted(needs.suggested, [p.name, p.name_zh, ...p.every_alias]) : [],
      tiers, aliases, images, recentQuotes,
      photo: await productPhotoToken(tx, productId).then((token) => (token ? { token } : null)),
      currency: await currencyOf(tx, bid.value),
      source: p.source_line === null ? null : { line: p.source_line, importId: p.source_import_id, photo: p.photo },
      options: optionsOf(p.options),
      floor: await floorOf(tx, bid.value, productId),
      claims: await loadProductClaims(tx, bid.value, productId),
    };
  });
}

/** F26 — its own floor, else the business-wide one, read in the caller's tenant transaction. */
async function floorOf(tx: Tx, bid: BusinessId, productId: string): Promise<{ price: Money; own: boolean } | null> {
  const r = (await sql<{ floor: string; currency: string; own: boolean }>`
    select floor_price_usd as floor, currency, product_id is not null as own from pricing_policy
     where business_id = ${bid} and (product_id = ${productId} or product_id is null)
       and floor_price_usd is not null
     order by product_id nulls last limit 1`.execute(tx)).rows[0];
  const price = r ? moneyFromRow(r.floor, r.currency) : null;
  return r && price ? { price, own: r.own } : null;
}

/** ── Teach flow: paste → parse (reuse M6) → review → confirm → available ─── */

/**
 * G16 — her catalogue, as the comparison with a page needs to see it.
 *
 * The floor is the product's own, the one `updateProduct` refuses below — the
 * review holds back exactly the change the save would refuse, by the same rule.
 */
export async function catalogueForTx(tx: Tx, bid: BusinessId): Promise<readonly CatalogueEntry[]> {
  const rows = (await sql<{
    id: string; sku: string; name: string; name_zh: string | null;
    price: string | null; currency: string; moq: number | null; floor: string | null;
  }>`
    select p.id, p.sku, p.name, p.name_zh, p.price_usd_per_unit as price, p.currency, p.moq,
           pp.floor_price_usd as floor
      from products p
      left join pricing_policy pp on pp.business_id = p.business_id and pp.product_id = p.id
     where p.business_id = ${bid}
  `.execute(tx)).rows;
  return rows.map((r) => ({
    id: r.id, sku: r.sku, name: r.name, nameZh: r.name_zh,
    price: r.price === null ? null : decimal(r.price),
    currency: parseCurrency(r.currency), moq: r.moq,
    floor: r.floor === null ? null : decimal(r.floor),
  }));
}

/**
 * M22 (F-02) — `alreadyHere` is reported rather than swallowed. `on conflict do
 * nothing` used to make a re-import look like it did nothing at all: "0 learned"
 * with no explanation, which is the false-success class in reverse. Now that the
 * owner's OWN sku is used, a re-import collides on purpose and she is told so.
 *
 * G16 — and a line that CHANGES a product she has is no longer one of them.
 */
export type ImportResult = {
  /** Rows created. None is sellable: an import cannot know a floor. */
  readonly added: number;
  /** Of those, how many carry a price and so need only the price rules. */
  readonly withPrice: number;
  /** G16 — products whose price or MOQ she ticked to change, changed. */
  readonly updated: number;
  /**
   * Already in her catalogue and left as they are: the page agreed with it, she
   * left the change unticked, or it is one to change on the product's own page.
   * Reported, never swallowed (F-02).
   */
  readonly alreadyHere: number;
  /**
   * G16 — a change she ticked that her floor refused at the moment of saving,
   * because she raised it between the review and the confirm. Never counted as
   * done, and never as "left as it is".
   */
  readonly refused: number;
  /** D1 — of the rows created, how many her answer for everything already made sellable. */
  readonly ready: number;
};

/** G16 — who confirmed, and which of the changes the review offered she kept ticked. */
export type ImportApproval = {
  /** The signed-in person, for the audit trail (G9b). */
  readonly actor: string;
  /** Product ids. A change whose product is not here is left as it is. */
  readonly apply: ReadonlySet<string>;
};

export async function confirmImport(
  db: Db, businessIdRaw: string, rawText: string, approval?: ImportApproval,
): Promise<ImportResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { added: 0, withPrice: 0, updated: 0, alreadyHere: 0, refused: 0, ready: 0 };
  return withTenantTx(db, bid.value, async (tx) => {
    // CUR — the same lines, read in the same currency the review read them in.
    const currency = await currencyOf(tx, bid.value);
    const rows = rowsFromParsed(parsePriceLines(rawText, currency),
      { photo: null, startAt: 1, defaultUnit: defaultUnitFor(await kindOf(tx, bid.value)), page: false });
    return (await writeImportRows(tx, bid.value, rows, currency, approval ?? { actor: 'owner', apply: new Set() },
      { importId: null, photoIds: new Map() }, null)).result;
  });
}

/** The business's kind (RT: it decides the unit a new product counts in). */
async function kindOf(tx: Tx, bid: BusinessId): Promise<string | null> {
  return (await sql<{ kind: string | null }>`select kind from businesses where id = ${bid}`.execute(tx)).rows[0]?.kind ?? null;
}

/**
 * K1 — THE ONE WRITER. The rows as they stand when the owner confirms — her
 * names, units, minimums and removals — become products, or change the ones
 * she has; nothing is re-read from text on the way.
 *
 * Inside the caller's transaction. `floors` (K2) is the lowest price for each
 * new priced row whose floor she ticked, keyed by row: each is written through
 * the one price-rules save, so each carries its own `price_rules_set` audit row
 * and switches its product on. Without one, a product arrives off — unless her
 * answer for everything already covers it (D1).
 */
export async function writeImportRows(
  tx: Tx, bid: BusinessId, rows: readonly ImportRow[], currency: Currency, approval: ImportApproval,
  source: { readonly importId: string | null; readonly photoIds: ReadonlyMap<number, string> },
  floors: { readonly byRow: ReadonlyMap<string, Decimal>; readonly discountPct: number } | null,
): Promise<{ readonly result: ImportResult & { readonly floors: number }; readonly rows: readonly ImportRow[] }> {
  let added = 0, withPrice = 0, updated = 0, alreadyHere = 0, refused = 0, ready = 0, floorsSet = 0;
  const live = liveRows(rows);
  const byLine = new Map<ExtractedProduct, ImportRow>();
  const lines = live.map((r) => { const e = asExtracted(r, currency); byLine.set(e, r); return e; });
  const productOf = new Map<string, string>();
  // The SAME diff the review showed, from the same rows — recomputed here rather
  // than trusted from the form, so a posted product id can only choose among
  // changes this business's own catalogue produced.
  const diff = diffAgainstCatalogue(lines, await catalogueForTx(tx, bid));
  // D1 — has she already answered FOR EVERYTHING? Then a priced line her floor
  // does not exceed arrives sellable: M29's rule is that a human states the
  // floor, and she has. Without that answer nothing changes — still off.
  const general = (await sql<{ floor: string | null; currency: string }>`
    select floor_price_usd as floor, currency from pricing_policy
     where business_id = ${bid} and product_id is null limit 1`.execute(tx)).rows[0];
  const coveredByGeneral = (price: Money | null): boolean =>
    price !== null && general !== undefined && price.currency === general.currency
      // D13 (0254) — a shop's answer is a percentage alone: every priced line in its currency is covered.
      && (general.floor === null || compareDecimal(price.amount, decimal(general.floor)) >= 0);
  for (let i = 0; i < diff.added.length; i++) {
    const p = diff.added[i]!;
    const row = byLine.get(p)!;
    // Her article number is who this product IS — to her, her customers and her
    // stock. A generated id in its place means she cannot find her own goods and
    // every re-import silently duplicates her catalogue. One is generated ONLY
    // when the line carried no number at all.
    const sku = p.sku ?? generatedSku(Date.now(), i);
    // M29 — TRUST RULE, applied to BOTH halves of a sellable product. A price
    // with no owner-stated floor is not a product she can quote: nothing
    // imported is sellable on arrival unless she answered for it (D1, K2).
    const ins = await sql<{ id: string }>`
      insert into products (business_id, sku, name, name_zh, unit, moq, price_usd_per_unit, currency, is_active,
                            source_line, source_import_id, source_photo_id)
      values (${bid}, ${sku}, ${p.name}, ${p.nameZh}, ${p.unit}, ${p.moq},
              ${p.price?.amount ?? null}, ${p.price?.currency ?? currency}, ${coveredByGeneral(p.price)},
              ${row.line}, ${source.importId}, ${row.photo === null ? null : source.photoIds.get(row.photo) ?? null})
      on conflict (business_id, sku) do nothing returning id`.execute(tx);
    const id = ins.rows[0]?.id;
    if (!id) { alreadyHere++; continue; }        // written by someone else since the review
    added++;
    productOf.set(row.key, id);
    // T3 — the names it is found by: its own, and the ones she said customers use.
    const findable = (await addAliases(tx, id, [p.name, p.nameZh, ...row.names])) > 0;
    if (p.price !== null) {
      withPrice++;
      await sql`insert into price_tiers (product_id, min_qty, unit_price_usd, currency)
                values (${id}, 1, ${p.price.amount}, ${p.price.currency}) on conflict do nothing`.execute(tx);
      // NO pricing_policy row unless she answered: absence is the only honest
      // representation of "not asked yet" (M29).
    }
    // K8 — a store's options (sizes, colours, shades) are what the product is
    // offered in: its knowledge, never a price. Figures in it ("EU 38") are
    // sourced for this product, as product knowledge always is.
    if (row.options) {
      const label = row.options.split(' · ').map((part) => part.split(':')[0]!.trim()).filter(Boolean).join(', ').slice(0, 80) || 'Options';
      await sql`insert into product_knowledge (business_id, product_id, kind, label, content, source_language, source, status)
                values (${bid}, ${id}::uuid, 'specification', ${label}, ${row.options}, 'und', 'owner_confirmed', 'active')`.execute(tx);
      // VAR (0111) — and the product's own options, whole, which the reply is
      // given every time (the knowledge row is only found when retrieval finds
      // it). Text the options cannot read stays knowledge only.
      const parsed = parseOptions(row.options);
      if (parsed.ok && parsed.options.length > 0) {
        await sql`update products set options = ${JSON.stringify(parsed.options)}::jsonb where id = ${id}::uuid`.execute(tx);
      }
    }
    // K3 — where it came from, on the audit trail: the line, the import, the photo.
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid}, null, 'product_imported', ${approval.actor}, ${JSON.stringify({
        productId: id, importId: source.importId, line: row.line, photo: row.photo,
        name: p.name, price: p.price?.amount ?? null, currency: p.price?.currency ?? currency, unit: p.unit, moq: p.moq,
        names: row.names, edited: row.edited,
      })}::jsonb)`.execute(tx);
    // K2 — her discount, as this product's lowest price, the one she ticked.
    const floor = floors?.byRow.get(row.key);
    let sellable = coveredByGeneral(p.price);
    if (floors && floor !== undefined && p.price !== null) {
      const pct = String(floors.discountPct);
      const r = await savePriceRulesTx(tx, bid, approval.actor, { productId: id, floor: String(floor), maxDiscountPct: pct, askAbovePct: pct });
      if (r.ok) { floorsSet++; sellable = true; }
    }
    if (sellable && findable) ready++;
  }
  // G16 — a changed line goes through the ONE audited edit, the same as her
  // typing the new price on the product's page: her floor still applies, and
  // the trail says "0.45 → 0.38" and which line of the page said so.
  for (const c of diff.changed) {
    if (!approval.apply.has(c.product.id)) { alreadyHere++; continue; }
    const r = await updateProductTx(tx, bid, c.product.id, approval.actor, {
      price: c.price ? String(c.price.to) : null,
      moq: c.moq ? String(c.moq.to) : null,
    }, { via: 'import', line: c.line.sourceLine ?? c.line.name });
    if (!r.ok) refused++;
    else if (r.changed.length > 0) { updated++; productOf.set(byLine.get(c.line)!.key, c.product.id); }
    else alreadyHere++;
  }
  alreadyHere += diff.unchanged.length;
  // A change she ticked that her floor now forbids — raised between the review
  // and this confirm — is a refusal she must hear about, not one more product
  // "left as it is". The recomputed diff is what catches it.
  for (const h of diff.held) {
    if (h.reason === 'below_floor' && h.product && approval.apply.has(h.product.id)) refused++;
    else alreadyHere++;
  }
  return {
    result: { added, withPrice, updated, alreadyHere, refused, ready, floors: floorsSet },
    rows: rows.map((r) => (productOf.has(r.key) ? { ...r, productId: productOf.get(r.key)! } : r)),
  };
}

/** Localized confirm flash — called by the route (has locale). */
export const importFlash = (
  r: { added: number; withPrice: number; updated?: number; alreadyHere?: number; refused?: number; ready?: number },
): readonly FlashPart[] => {
  // M29 — this used to say "Learned N products", which was the false-success
  // class: an imported product is not learned, because the floor that decides
  // what she may never go below has not been stated by anyone. It says what
  // was added and what is still needed before she can quote any of it.
  //
  // A1 — it returns the SENTENCES IT WANTS SAID, not the said sentences: the
  // notice now travels as keys and is written out by the page that shows it,
  // in the language being read rather than the one that posted the form.
  // `{name}` needs no passing — `t` fills it from the locale it is given.
  const parts: FlashPart[] = [];
  // G16 — "Added 0 products" is not news when the page changed prices instead.
  if (r.added > 0 || !(r.updated || r.alreadyHere || r.refused)) {
    parts.push((r.ready ?? 0) > 0 && r.ready === r.withPrice
      // D1 — every priced one is already covered by her answer for everything.
      ? { key: 'product.flash.addedReady', params: { added: r.added, ready: r.ready ?? 0 } }
      : r.withPrice > 0
      ? { key: 'product.flash.addedNeedRules', params: { added: r.added, withPrice: r.withPrice } }
      : { key: 'product.flash.addedNeedPrice', params: { added: r.added } });
  }
  if (r.updated) parts.push({ key: 'product.flash.updated', params: { n: r.updated } });
  // A re-import that changed nothing must say so, not report a silent zero.
  if (r.alreadyHere) parts.push({ key: 'product.flash.alreadyHere', params: { n: r.alreadyHere } });
  // A change she ticked and did not get is said, never folded into "done".
  if (r.refused) parts.push({ key: 'product.flash.refused', params: { n: r.refused } });
  return parts;
};

/** ── Renderers (pure, mobile-first, localized, escaped) ───────────────────── */

const STATUS_KEY = {
  needs_price: 'product.status.needsConfirm', needs_limits: 'product.status.needsLimits', not_offered: 'product.status.notOffered',
  not_findable: 'product.status.notFindable',
} as const;
const statusPill = (locale: Locale, status: ProductStatus): string =>
  // An absent mark means fine: only what is NOT in order gets a pill.
  status === 'learned' ? '' : `<span class="pill warn">${esc(t(locale, STATUS_KEY[status]))}</span>`;

function optionBuilder(locale: Locale): string {
  return `<div data-ap-src="${OPTION_JS}" data-options="${esc(t(locale, 'shop.simple'))}" data-required="${esc(t(locale, 'shop.required'))}" hidden>
    <span class="caption muted">${esc(t(locale, 'shop.optionHelp'))}</span>
    <label class="pq"><span>${esc(t(locale,'shop.option'))}</span><input dir="auto" /></label>
    <div data-choices><label class="pq"><span>${esc(t(locale,'shop.choice'))}</span><input dir="auto" /></label></div>
    <div class="shop-buttons"><button type="button" class="btn" data-more>${esc(t(locale,'shop.more'))}</button>
    <button type="button" class="btn" data-add>${esc(t(locale,'shop.apply'))}</button></div>
    </div>`;
}

export function renderProductList(
  items: readonly ProductListItem[], locale: Locale, flash: Flash | null = null, viewer: Viewer = OWNER_VIEW,
  kind: string | null = null,
  opts: { readonly page?: ProductPage; readonly returnHref?: string } = {},
): string {
  const page = opts.page;
  const productCount = page?.total ?? 0;
  const shownTo = page ? Math.min(productCount, page.page * page.pageSize) : 0;
  const query = new URLSearchParams();
  if (page?.q) query.set('q', page.q);
  if (page && page.page > 1) query.set('page', String(page.page));
  const source = productReturnHref(opts.returnHref ?? ('/app/products' + (query.size ? `?${query}` : ''))).split('#')[0]!;
  const search = page ? `${filterBar({ locale, action: '/app/products', cls: 'pa-search', name: t(locale, 'products.search'), search: { label: t(locale, 'products.search'), control: `<input type="search" name="q" value="${esc(page.q)}" enterkeyhint="search" placeholder="${esc(t(locale, 'products.search'))}">` }, submit: t(locale, 'verb.search'), clear: page.q && items.length ? { href: '/app/products', label: t(locale, 'products.clear') } : null })}` : '';
  const byQuantity = sellsByQuantity(kind);
  const name = assistantName(locale);
  const waiting = items.filter((p) => p.status === 'needs_limits').length;
  // On PR 344 (the owner) — a language only on the profile's default list is a suggestion: said once, quietly.
  const suggested = [...new Set(items.flatMap((p) => p.namesSuggested ?? []))];
  // Audit batch 5 (2026-10-31) — a name missing in a served script is said ONCE, above the list, with the languages;
  // each such row carries one small mark. It was a line per language on every row (24 lines for 12 products).
  const wanted = [...new Set(items.flatMap((p) => p.namesWanted ?? []))];
  // Phase 9 (V1-301, V1-304) — the way to add says "add", under the title and
  // in the list's own column: it was a far-right text link ("Teach your
  // assistant your products ›"), and on a Spanish phone dropped 50 px below the
  // title. It goes somewhere, so it is a door (buttons do things, doors go
  // places: tests/parity/buttons-and-doors.test.ts).
  // Jury fix G1 (IA-27, DESIGN-9) — the list's own act first: "Add product", beside the title (the owner's; staff do not add).
  const add = viewer.isOwner ? `<a class="btn send" data-list-add href="/app/products/add">${esc(t(locale, 'juryG.products.add'))}</a>` : '';
  const head = `<section class="products-page"><div class="shop-actions"><div class="phead"><h1 class="page">${esc(t(locale, 'nav.products'))}</h1>${add}</div>${viewer.isOwner ? `<a class="shop-link" href="/app/products/add#pa-choose">${esc(t(locale,'shop.import'))}</a>` : ''}</div>
    ${flashBanner(flash)}${search}
    ${waiting > 0 ? `<div class="block measure-prose"><p class="fwarn">${esc(t(locale, waiting === 1 ? 'product.list.needLimits.one' : 'product.list.needLimits', { n: waiting, name }))}
      ${viewer.isOwner ? `<a class="blink" href="${PRICES_PATH}">${esc(t(locale, 'product.list.needLimits.link'))}</a>` : ''}</p></div>` : ''}
    ${wanted.length ? `<div class="block measure-prose"><p class="fwarn">${esc(t(locale, 'product.list.namesWanted', {
      mark: t(locale, 'product.list.noNameMark'), languages: formatList(locale, wanted.map((l) => languageCalled(locale, l))) }))}</p></div>` : ''}
    ${suggested.length ? `<div class="block measure-prose"><p class="caption muted">${esc(t(locale, 'product.list.namesSuggested', {
      languages: formatList(locale, suggested.map((l) => languageCalled(locale, l))) }))}</p></div>` : ''}`;
  if (items.length === 0) {
    if (page?.q) return `${head}${stateBlock('nomatch', { heading: t(locale, 'products.noMatch'), body: t(locale, 'products.noMatchHelp'), nextHtml: stateNext('/app/products', t(locale, 'products.clear')) })}</section>`;
    // Phase 9 (missed-01) — the door names the page it opens.
    return `${head}${stateBlock('empty', { emoji: 'empty.products', heading: t(locale, 'product.list.empty.title'), body: t(locale, 'product.list.empty.body', { name }),
      nextHtml: viewer.isOwner ? stateNext('/app/products/add', t(locale, 'product.teach')) : `<span class="muted">${esc(t(locale, 'staff.ownerDecides'))}</span>` })}</section>`;
  }
  const cards = items.map((p) => {
    // CC-13 — each locale's own colon and gap ("最低起订：500个"); each figure isolated:
    // after an Arabic word a bare "$2.10" is drawn "2.10$".
    // Phase 9 (V1-299) — the price of one unit, as everywhere: "$1.05/pc · Min. order: 500 pcs".
    // A quantity is named before it only where the price starts above the minimum.
    const starts = p.entryQty !== null && p.entryQty > Math.max(1, p.moq ?? 1);
    const price = p.entryPrice !== null && p.entryQty !== null
      ? (starts ? labelled(locale, esc(t(locale, 'product.list.from', { qty: show.quantityOf(locale, p.entryQty, unitFor(locale, p.unit, p.entryQty)) })), iso(perUnit(locale, p.entryPrice, p.unit)))
        : iso(shownPrice(locale, p.entryPrice, p.unit, kind)))
      : esc(t(locale, 'product.list.priceTbd'));
    // UI Block 9 (F09): the key is its own span, so on a desk the column's header names it once (the span is kept for a
    // screen reader); on a phone the row reads as before: "Min. order: 500 pcs".
    const moq = !byQuantity && p.moq === null ? null : `<span class="prod-k">${labelled(locale, esc(t(locale, 'product.list.moq')), '')}</span>${
      p.moq === null ? esc(t(locale, 'product.noMinimum')) : iso(show.quantityOf(locale, p.moq, unitFor(locale, p.unit, p.moq)))}`;
    // Phase 9 (V1-302) — a row that opens says so, with the chevron every door has.
    const href = `/app/products/${encodeURIComponent(p.id)}${page || opts.returnHref ? `?from=${encodeURIComponent(source + '#p-' + p.id)}` : ''}`;
    const thumb = p.photoToken ? `<img class="pa-thumb" src="/media/${esc(encodeURIComponent(p.photoToken))}" alt="" loading="lazy" width="56" height="56">` : `<span class="pa-thumb pa-initial" aria-hidden="true">${esc([...displayName(locale, p.name, p.nameZh).trim()][0] ?? '')}</span>`;
    // Jury fix G2 (DESIGN-9) — the row opens the product (its name is the link, stretched over the row); a product that
    // is not ready says what to do, and that words opens the place it is done. Staff read the same words, unlinked.
    const fix = p.status === 'learned' ? ''
      : viewer.isOwner ? ` <a class="pill warn p-fix" href="${esc(fixHref(p.id, p.status))}">${esc(t(locale, STATUS_KEY[p.status]))}</a>`
      : ` <span class="pill warn">${esc(t(locale, STATUS_KEY[p.status]))}</span>`;
    return `
    <div class="prod" id="p-${esc(p.id)}">${thumb}<span class="prod-m">
      <span class="prod-h"><a class="prod-open" href="${esc(href)}"><b><bdi>${esc(displayName(locale, p.name, p.nameZh))}</bdi></b></a>${skuMark(p.sku)}${fix}</span>
      <span class="prod-b muted"><span class="prod-price">${price}</span>${moq === null ? '' : `<span class="prod-sep">${locale === 'zh' ? '　' : ' · '}</span><span class="prod-moq">${moq}</span>`}</span>
      ${(p.namesWanted ?? []).length ? `<span class="p-tag">${esc(t(locale, 'product.list.noNameMark'))}</span>` : ''}
      ${p.imageMatchable ? '' : `<span class="p-tag">${esc(t(locale, 'product.list.noImageMatch'))}</span>`}
    </span>${GO}</div>`;
  }).join('');
  // The text audit (2026-11-26) — the list ends with its rows. The way to add, the price limits and what the
  // assistant knows are in the section menu beside the list; the copy is with the other copies, under Your data.
  const pagerAt = (where: 'above' | 'below') => page && (page.prev || page.next) ? `<nav class="pa-pager pa-pager-${where}" aria-label="${esc(t(locale, where === 'above' ? 'assistantArea.pagesAbove' : 'assistantArea.pagesBelow'))}">${page.prev ? `<a href="${esc(productReturnHref(page.prev))}">${esc(t(locale, 'products.previous'))}</a>` : '<span></span>'}<span>${esc(t(locale, 'products.range', { from: show.count(locale, productCount ? (page.page - 1) * page.pageSize + 1 : 0), to: show.count(locale, shownTo), total: show.count(locale, productCount) }))}</span>${page.next ? `<a href="${esc(productReturnHref(page.next))}">${esc(t(locale, 'products.next'))}</a>` : '<span></span>'}</nav>` : '';
  // UI Block 9 (F09): the columns are named once above the rows; the pager is drawn above them too.
  const hasMoq = byQuantity || items.some((p) => p.moq !== null);
  const listHead = `<div class="pa-head${hasMoq ? '' : ' pa-head-nomoq'}" aria-hidden="true"><span></span><span>${esc(t(locale, 'knowledgeList.product'))}</span><span class="num">${esc(t(locale, 'import.columns.price'))}</span>${hasMoq ? `<span class="num">${esc(t(locale, 'product.list.moq'))}</span>` : '<span></span>'}<span></span></div>`;
  return `${head}${pagerAt('above')}${listHead}<div class="rows pa-products">${cards}</div>${pagerAt('below')}</section>`;
}

export function renderProductDetail(
  d: ProductDetail, locale: Locale, flash: Flash | null = null,
  errors: Partial<Record<ProductEditField, ProductEditError>> = {},
  draft: Record<string, string | undefined> = {},
  viewer: Viewer = OWNER_VIEW,
  now: Date = new Date(),
  opts: { readonly returnHref?: string } = {},
): string {
  const returnHref = productReturnHref(opts.returnHref);
  const fromField = opts.returnHref ? `<input type="hidden" name="from" value="${esc(returnHref)}">` : '';
  const optionalOpen = sellsByQuantity(d.businessKind) || d.moq !== null || d.leadTimeDays !== null || d.tiers.length > 1
    || !!errors.moq || !!errors.leadTime || !!errors.tiers || draft['moq'] !== undefined || draft['leadTime'] !== undefined;
  const activeNow = draft['isActive'] !== undefined ? draft['isActive'] === 'on' : d.isActive;
  const u = unitLabel(locale, d.unit);
  const title = displayName(locale, d.name, d.nameZh);
  const alt = locale === 'zh' ? (d.name !== title ? d.name : null) : (d.nameZh && d.nameZh !== title ? d.nameZh : null);

  // M29 — the edit form. Everything an owner can change about a product she
  // already has; the price limits are their own page because they are three
  // questions about the business, not fields on a row.
  const name = assistantName(locale);
  const ferr = (f: ProductEditField): string =>
    // CC-20 — a refusal is announced as one, like every other field error.
    errors[f] ? `<p class="perr" role="alert">${esc(t(locale, `product.edit.error.${errors[f]}` as MessageKey, { name }))}</p>` : '';
  const val = (f: string, fallback: string): string =>
    esc(draft[f] !== undefined ? draft[f]! : fallback);
  // Phase 9 (missed-02) — "500 and up" in each language's own words: in Arabic
  // a bare "500+" is drawn "+500", which reads as "plus 500".
  const tierLabel = (tr: { minQty: number; maxQty: number | null }): string => tr.maxQty
    ? show.figureOf(locale, `${show.quantity(locale, tr.minQty)}–${show.quantity(locale, tr.maxQty)}`, u)
    : t(locale, 'product.detail.tierFrom', { n: show.quantity(locale, tr.minQty), unit: u });
  // Phase 9 (V1-305) — the box is the price of the FIRST quantity price, and
  // says so. The warmth run, phase 9 (V1-305) — and each larger order's price
  // has a box of its own, named by the quantity it starts at: changed there,
  // or emptied to stop offering it. Nothing else wrote them but an import.
  const entry = d.tiers[0];
  const priceLabel = entry && entry.minQty > 1
    ? t(locale, 'product.edit.priceFrom', { qty: show.quantityOf(locale, entry.minQty, unitFor(locale, d.unit, entry.minQty)), currency: d.currency })
    : t(locale, 'product.edit.price', { currency: d.currency });
  const others = d.tiers.slice(1);
  const tierBoxes = others.length
    ? `<fieldset class="tiers"><legend>${esc(t(locale, 'product.edit.tiers'))}</legend>
        ${others.map((tr) => `<label class="pq"><span>${esc(t(locale, 'product.edit.priceFrom', { qty: show.quantityOf(locale, tr.minQty, unitFor(locale, d.unit, tr.minQty)), currency: d.currency }))}</span>
          <input name="tier:${tr.minQty}" inputmode="decimal" value="${val(`tier:${tr.minQty}`, String(tr.unitPrice.amount))}" /></label>`).join('')}
        ${ferr('tiers')}<span class="caption muted">${esc(t(locale, 'product.edit.tiers.hint'))}</span></fieldset>` : '';
  // Phase 9 (V1-309) — the unit is chosen from the reader's own words ("个",
  // "قطعة", "uds."), the owner's own word kept when it is not one of them.
  const unitNow = draft['unit'] ?? d.unit;
  const units = unitChoices(unitNow, defaultUnitFor(d.businessKind ?? null));
  const unitSelect = `<select name="unit">${units.map((c) =>
    `<option value="${esc(c)}"${c === unitNow ? ' selected' : ''}>${esc(unitLabel(locale, c))}</option>`).join('')}</select>`;
  // Phase 9 (V1-312) — a name in Chinese only where there is one, or the page is in Chinese.
  const zhField = locale === 'zh' || d.nameZh !== null || (draft['nameZh'] ?? '') !== '';
  // Jury fix G2 (DESIGN-10) — the product is ONE form with ONE Save: its name, the names customers use, its options,
  // its price and whether it is offered. Everything a group used to hold is here, open; what only a business that sells
  // by quantity needs (larger orders' prices, a minimum, days to prepare) is one fold, open for such a business.
  // The route reads every field it is sent (no `group`): a field the page did not draw stays as it is.
  const pid = encodeURIComponent(d.id);
  const byQuantity = sellsByQuantity(d.businessKind);
  // A shop's unit is "item" until the owner chose another: the choice is drawn only where it says something.
  const unitField = byQuantity || unitNow !== 'item'
    ? `<label class="pq"><span>${esc(t(locale, 'product.edit.unit'))}</span>${unitSelect}${ferr('unit')}</label>`
    : `<input type="hidden" name="unit" value="${esc(unitNow)}" />`;
  const productForm = !viewer.isOwner ? '' : `<form method="post" action="/app/products/${pid}/edit" class="pform product-edit" id="product-form">
      ${fromField}<fieldset class="pa-fields"><legend class="sr">${esc(t(locale, 'products.identity'))}</legend>
      <label class="pq"><span>${esc(t(locale, 'product.edit.name'))}</span>
        <input name="name" dir="auto" value="${val('name', d.name)}" />${ferr('name')}</label>
      ${zhField ? `<label class="pq"><span>${esc(t(locale, 'product.edit.nameZh'))}</span>
        <input name="nameZh" lang="zh" value="${val('nameZh', d.nameZh ?? '')}" />${ferr('nameZh')}</label>` : ''}
      <label class="pq" id="f-names"><span>${esc(t(locale, 'product.edit.customerNames'))}</span>
        <textarea name="customerNames" rows="3" dir="auto">${val('customerNames', '')}</textarea>${ferr('customerNames')}
        <span class="caption muted">${esc(t(locale, 'product.edit.customerNames.hint'))}</span></label>
      ${optionBuilder(locale)}
      <label class="pq"><span>${esc(t(locale, 'product.edit.options'))}</span>
        <textarea name="options" rows="3" dir="auto" placeholder="${esc(t(locale, 'product.edit.options.placeholder'))}">${val('options', formatOptions(d.options ?? [], '\n'))}</textarea>${ferr('options')}
        <span class="caption muted">${esc(t(locale, 'product.edit.options.hint'))}</span></label>
      <a class="shop-link" href="/app/products/add" target="_blank" rel="noopener">${esc(t(locale, 'shop.separate'))}</a>
      </fieldset>
      <fieldset class="pa-fields" id="prices-form"><legend>${esc(t(locale, 'juryG.product.priceSection'))}</legend>
      <label class="pq" id="f-price"><span>${esc(priceLabel)}</span>
        <input name="price" inputmode="decimal"
               value="${val('price', entry ? String(entry.unitPrice.amount) : '')}" />${ferr('price')}</label>
      ${unitField}
      ${byQuantity || d.moq !== null || d.leadTimeDays !== null || others.length ? `<details class="product-optional"${optionalOpen ? ' open' : ''}><summary>${esc(t(locale, 'products.optional'))}</summary><p class="caption muted">${esc(t(locale, 'products.optionalHelp'))}</p>
      ${tierBoxes}
      <label class="pq"><span>${esc(t(locale, 'product.list.moq'))}</span>
        <input name="moq" inputmode="numeric" placeholder="${esc(t(locale, 'product.noMinimum'))}"
               value="${val('moq', d.moq === null ? '' : String(d.moq))}" />${ferr('moq')}
        <span class="caption muted">${esc(t(locale, 'product.edit.moq.hint'))}</span></label>
      <label class="pq"><span>${esc(t(locale, 'product.edit.leadTime'))}</span>
        <input name="leadTime" inputmode="numeric" value="${val('leadTime', d.leadTimeDays === null ? '' : String(d.leadTimeDays))}" />${ferr('leadTime')}
        <span class="caption muted">${esc(t(locale, 'product.edit.leadTime.hint', { name }))}</span></label>
      </details>` : ''}
      <label class="pcheck" id="f-offer"><input type="checkbox" name="isActive" ${activeNow ? 'checked' : ''} />
        <span>${esc(t(locale, 'product.edit.active'))}</span></label>
      <span class="caption muted">${esc(t(locale, 'product.edit.active.hint'))}</span>
      </fieldset><button class="btn send" type="submit">${esc(t(locale, 'shop.save'))}</button>
    </form>`;

  // Phase 9 (V1-314) — the prices are read, not pressed: hairline rows, not boxes.
  // 0224 (Block 1 #6) — every band after the first can be taken off by the owner; it asks first, and says what happens.
  const firstQty = d.tiers[0]?.minQty ?? null;
  const takeOff = (tr: (typeof d.tiers)[number]): string => viewer.isOwner && firstQty !== null && tr.minQty > firstQty
    ? ` <form method="post" action="/app/products/${esc(pid)}/tiers/remove" class="inline tier-remove">${fromField}<input type="hidden" name="minQty" value="${tr.minQty}" />
        <button class="btn ghost danger" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'product.tier.remove.confirm', { qty: show.quantityOf(locale, tr.minQty, unitFor(locale, d.unit, tr.minQty)) }))}">${esc(t(locale, 'product.tier.remove.button'))}</button></form>`
    : '';
  // Jury fix G2 — with the form open, the one price is in its box; the list of prices is drawn for a product with
  // several (each larger order's can be taken off), and for staff, who read them and change none.
  const tierRows = d.tiers.length > 1 || (!viewer.isOwner && d.tiers.length)
    ? `<ul class="rows pd-tiers">${d.tiers.map((tr) =>
        `<li class="row"><span>${esc(tierLabel(tr))}</span><b>${iso(perUnit(locale, tr.unitPrice, d.unit))}</b>${takeOff(tr)}</li>`).join('')}</ul>`
    : viewer.isOwner ? '' : `<p class="muted">${esc(t(locale, 'product.detail.noPrice'))}</p>`;

  // Phase 9 (V1-313) — the names already on record stand above the box that adds more.
  // Phase 9 (V1-313) — and one of the names customers use can be taken off
  // (0122): never the product's own names, which every edit writes back. It
  // asks first: a name taken off is no longer matched from the next message.
  const own = new Set([d.name, d.nameZh].filter((x): x is string => !!x).map((x) => x.toLocaleLowerCase()));
  const removable = d.aliases.filter((a) => !own.has(a.toLocaleLowerCase()));
  // Jury fix G2 (DESIGN-10) — a name customers use is taken off where it is shown: each chip has its own small form
  // (it asks first); the product's own names have none.
  const removableSet = new Set(removable);
  const chip = (a: string): string => viewer.isOwner && removableSet.has(a)
    ? `<form method="post" action="/app/products/${esc(pid)}/names/remove" class="chip chip-off">${fromField}<input type="hidden" name="alias" value="${esc(a)}" /><span dir="auto">${esc(a)}</span><button class="btn ghost" type="submit" aria-label="${esc(t(locale, 'juryG.product.nameOff', { alias: a }))}" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'product.alias.remove.confirm', { name }))}">×</button></form>`
    : `<span class="chip" dir="auto">${esc(a)}</span>`;
  // 2026-10-14 (the owner) — a name in each language the owner chose or a buyer wrote in, or those buyers cannot find it.
  const noName = (d.namesWanted ?? []).map((l) => `<p class="fwarn">${esc(t(locale, 'product.detail.noName', { language: languageCalled(locale, l) }))}</p>`).join('')
    // On PR 344 — a language only on the default list: a suggestion, not a warning.
    + (d.namesSuggested ?? []).map((l) => `<p class="caption muted">${esc(t(locale, 'product.detail.nameSuggested', { language: languageCalled(locale, l) }))}</p>`).join('');
  const aliases = d.aliases.length
    ? `<div class="pd-group" id="names"><h3>${esc(t(locale, 'product.detail.aliasesTitle'))}</h3>${noName}<div class="chips">${d.aliases.map(chip).join('')}</div>
        <p class="muted">${esc(t(locale, 'product.detail.aliasesNote', { name }))}</p></div>`
    // T3 — found by no name: said, with what makes it findable.
    : `<div class="pd-group" id="names"><h3>${esc(t(locale, 'product.detail.aliasesTitle'))}</h3>
        <p class="fwarn">${esc(t(locale, 'product.detail.notFindable'))}</p>${noName}</div>`;

  // D7 (2026-10-07) — only a photo Nomi serves is drawn: an address from the root
  // (`/…`, never `//host`). `product_images.url` is drawn as stored, and an address on
  // another host would make the owner's browser fetch from that host — telling it who
  // is looking at which product, when — which the third-party gate forbids
  // (thirdParty.ts `mayLoad`). Such a photo is left out, quietly, rather than shown as
  // a broken box or a link: nothing in this app writes a photo's address today (the
  // rows that exist came from the system before it), and the block goes when none is
  // left to show.
  const shown = [...new Set([...(d.photo ? [`/media/${encodeURIComponent(d.photo.token)}`] : []), ...d.images.filter((url) => mayLoad(url, '/app/products/:id'))])];
  // Phase 2d (0152) — the owner keeps the product's photo here, to send in a chat: one, replaced or removed here.
  // Staff see the photos and no form (Phase 4: the catalogue is the owner's).
  // F26 — the first photo stands beside the name; Save and Remove are two groups apart, never side by side.
  // Jury fix G2 (DESIGN-10) — the photo box IS the upload: the file box covers it, so a photo is chosen by a tap on the
  // box or dropped on it, and Upload keeps it. Remove sits apart, and asks first. Staff see the photo and no form.
  const photoBox = shown[0] ? `<img src="${esc(shown[0])}" alt="${esc(title)}" />` : '';
  const photoHead = viewer.isOwner
    ? `<form method="post" action="/app/products/${pid}/photo" enctype="multipart/form-data" class="pd-photo-form" id="photo">${fromField}
        <label class="pd-photo pd-drop">${photoBox}<span class="pd-drop-w${shown[0] ? ' sr' : ''}">${esc(t(locale, shown[0] ? 'juryG.product.photoChange' : 'juryG.add.one.photoPick'))}</span>
          <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required /></label>
        <button class="btn" type="submit" title="${esc(t(locale, 'product.photo.why', { mb: show.count(locale, PRODUCT_PHOTO_MAX_BYTES / 1024 / 1024) }))}">${esc(t(locale, 'juryG.product.photoUpload'))}</button>
      </form>${d.photo ? `<form method="post" action="/app/products/${pid}/photo/remove" class="inline pd-apart">${fromField}
        <button class="btn ghost danger" type="submit" onclick="return confirm(this.dataset.confirm)"
          data-confirm="${esc(t(locale, 'product.photo.removeConfirm'))}">${esc(t(locale, 'verb.remove'))}</button></form>` : ''}`
    : `<div class="pd-photo">${photoBox || `<span class="caption muted">${esc(t(locale, 'product.photo.none'))}</span>`}</div>`;
  const more = shown.slice(1);
  const images = more.length
    ? `<div class="pd-group"><h3>${esc(t(locale, 'product.detail.imagesTitle'))}</h3><div class="imgs">${more.map((url) => `<img src="${esc(url)}" alt="${esc(title)}" loading="lazy" />`).join('')}</div></div>`
    : '';

  // Phase 9 (V1-306) — each quote says when, for whom, and opens the conversation it was worked out in.
  const quotes = d.recentQuotes.length
    ? `<ul class="rows">${d.recentQuotes.map((q) => {
        const facts = [
          ...(q.at ? [show.day(locale, q.at, now)] : []),
          ...(q.customer ? [q.customer] : []),
          show.quantityOf(locale, q.quantity, unitFor(locale, d.unit, q.quantity)), perUnit(locale, q.unitPrice, d.unit),
          `${t(locale, 'product.detail.total')} ${show.money(locale, q.total)}`,
        // w4-products-knowledge-10 — each fact whole on its line ("$1.05/个" never split at its slash); lines break between facts.
        ].map((x) => `<bdi class="q-fact">${esc(x)}</bdi>`).join(' · ');
        return `<li class="row">${q.conversationId
          ? `<a class="deeper" href="${conversationUrl(q.conversationId)}"><span>${facts}</span>${GO}</a>`
          : `<span class="muted">${facts}</span>`}</li>`;
      }).join('')}</ul>`
    : `<p class="muted">${esc(t(locale, 'product.history.none'))}</p>`;

  // Phase 9 (V1-308) — only what the owner set and the assistant uses: the
  // category ("bags", a raw value from the demo's seed) and "Customizable: No"
  // (a default nobody stated) are no longer shown — no page writes either, and
  // nothing a customer is told reads them.
  // V1-311 — each fact is called what its field is called.
  const fact = (label: string, value: string): string => `<div><span class="muted">${esc(label)}</span> ${value}</div>`;
  const orderFacts = [
    d.moq === null && !sellsByQuantity(d.businessKind) ? '' : fact(t(locale, 'product.list.moq'), esc(d.moq === null ? t(locale, 'product.noMinimum') : show.quantityOf(locale, d.moq, unitFor(locale, d.unit, d.moq)))),
    d.leadTimeDays !== null ? fact(t(locale, 'product.detail.leadTime'), esc(tn(locale, 'product.detail.leadTimeDays', d.leadTimeDays))) : '',
  ].filter(Boolean).join('');
  const optionLines = formatOptions(d.options ?? [], '\n').split('\n').filter(Boolean);
  const detailFacts = [
    // Jury fix G2 — the owner reads and changes the options in the form; staff read them here.
    optionLines.length && !viewer.isOwner ? fact(t(locale, 'product.edit.options'), optionLines.map((l) => `<bdi>${esc(l)}</bdi>`).join('<br />')) : '',
    d.source ? fact(t(locale, 'product.detail.fromList'), `<bdi>${esc(d.source.line)}</bdi>${viewer.isOwner && d.source.importId && d.source.photo !== null
      ? ` <a href="/app/products/import/${encodeURIComponent(d.source.importId)}/photo/${d.source.photo}">${esc(t(locale, 'product.detail.fromPhoto', { n: d.source.photo }))}</a>` : ''}`) : '',
  ].filter(Boolean).join('');

  // F26 — what is compared at a glance: the price, and (for the owner, whose limits they are) the lowest price.
  // Block 4 fix1: they come straight after the name (the other name, code, status and photo note follow), so they
  // are on the first screen at 200 % in every language, a two-line name included.
  const first = d.tiers[0];
  const floorFigure = !viewer.isOwner ? '' : `<div><dt>${esc(t(locale, 'discover.floor'))}</dt><dd>${d.floor
    ? `<b>${iso(shownPrice(locale, d.floor.price, d.unit, d.businessKind))}</b>${d.floor.own ? '' : `<span class="caption muted">${esc(t(locale, 'prices.inherited.title'))}</span>`}`
    : `<span class="muted">${esc(t(locale, 'product.head.floorNone'))}</span>`}</dd>
      ${d.status === 'needs_limits' ? '' : `<dd><a class="shop-link" href="${esc(`${PRICES_PATH}?product=${pid}#p-${pid}`)}">${esc(t(locale, 'discover.edit'))}</a></dd>`}</div>`;
  const head = `<header class="pd-head">
    ${back(esc(returnHref), t(locale, 'product.detail.back'))}
    <h1 class="page"><bdi>${esc(title)}</bdi></h1>
    <div class="pd-photo-slot">${photoHead}</div>
    <div class="pd-id">
      <dl class="pd-figures">
        <div><dt>${esc(t(locale, 'data.export.col.price'))}</dt><dd>${first
          // Jury fix G2 — a shop's one price is the price; the quantity it starts at is said only where it says something.
          ? `<b>${iso(shownPrice(locale, first.unitPrice, d.unit, d.businessKind))}</b>${first.minQty > 1 || d.tiers.length > 1 || sellsByQuantity(d.businessKind) ? `<span class="caption muted">${esc(tierLabel(first))}</span>` : ''}`
          : `<span class="muted">${esc(t(locale, 'product.detail.noPrice'))}</span>`}</dd></div>
        ${floorFigure}
      </dl>
      ${alt || ownSku(d.sku) || d.status !== 'learned' ? `<p class="subline">${alt ? `<span class="muted" dir="auto">${esc(alt)}</span>` : ''}${skuMark(d.sku)} ${d.status === 'learned' ? '' : viewer.isOwner ? `<a class="pill warn p-fix" href="${esc(fixHref(d.id, d.status))}">${esc(t(locale, STATUS_KEY[d.status]))}</a>${d.status === 'needs_limits' ? `<span class="shop-limit">${esc(t(locale, 'product.list.needLimits.one', { name: assistantName(locale) }))} ${deeper(fixHref(d.id, d.status), t(locale,'shop.minimum'))}</span>` : ''}` : statusPill(locale, d.status)}</p>` : ''}
      ${d.imageMatchable ? `<p class="caption muted">${esc(t(locale, 'product.detail.imageMatchBig', { name }))}</p>` : ''}
    </div>
  </header>`;

  // Phase 9 (V1-315, V1-376) — the product's other pages, one door each.
  const limitsDoor = viewer.isOwner && d.status !== 'needs_limits' ? `<div class="doors">${deeper(`${PRICES_PATH}?product=${pid}#p-${pid}`, t(locale, 'discover.edit'))}<p class="caption muted">${esc(t(locale,'discover.explain',{name:assistantName(locale)}))}</p></div>` : '';
  const knowledgeDoor = `<div class="doors">${deeper(`/app/assistant/knowledge/products/${pid}`, t(locale, 'product.detail.knowledgeDoor', { name }))}</div>`;
  const ownerNote = viewer.isOwner ? '' : ownerDecides(locale);

  // Phase 9 (V1-310, V1-320) — the product's name is the page's title, the same
  // size as every other page's, and the tab's; the back link stands above it.
  // V1-319, new-04 — being found by photo is a quiet note, never louder than the name.
  // F26 — a header (photo, name, price, lowest price), then Details, Pricing and History.
  return `<article class="product-detail">
    ${flashBanner(flash)}
    ${head}
    <section class="block pd-section" id="details" aria-labelledby="pd-details"><h2 id="pd-details">${esc(t(locale, 'product.detail.infoTitle'))}</h2>
      ${detailFacts ? `<div class="info">${detailFacts}</div>` : ''}${aliases}${images}${productForm}${ownerNote}</section>
    <section class="block pd-section" id="prices" aria-labelledby="pd-prices"><h2 id="pd-prices">${esc(t(locale, 'product.detail.priceTitle'))}</h2>
      ${tierRows}${orderFacts ? `<div class="info">${orderFacts}</div>` : ''}${limitsDoor}</section>
    ${renderProductClaims(d.claims, d.id, locale, viewer, fromField)}
    <section class="block pd-section" id="history" aria-labelledby="pd-history"><h2 id="pd-history">${esc(t(locale, 'product.detail.recentQuotesTitle'))}</h2>
      ${quotes}${knowledgeDoor}</section></article>`;
}

/**
 * CUR — the three example lines, in the workspace's own currency and the way
 * its people write a figure: "Rp 15.000", not "$1.05" for everyone. Round
 * shop prices in each currency, not conversions of one another.
 */
const EXAMPLE_PRICES: Readonly<Record<Currency, readonly [string, string, string]>> = {
  USD: ['$1.05', '$2.60', '$34.90'],
  CNY: ['￥7.50', '￥18', '￥249'],
  AED: ['AED 4', 'AED 9.50', 'AED 129'],
  SAR: ['SAR 4', 'SAR 9.50', 'SAR 129'],
  BRL: ['R$ 5,50', 'R$ 13,90', 'R$ 179,90'],
  MXN: ['$19', '$45', '$599'],
  INR: ['₹90', '₹220', '₹2,899'],
  IDR: ['Rp 15.000', 'Rp 40.000', 'Rp 499.000'],
  MAD: ['MAD 10', 'MAD 25', 'MAD 349'],
  EUR: ['1,05 €', '2,60 €', '34,90 €'],
  GBP: ['£1.05', '£2.60', '£34.90'],
};

/** Jury fix G1 — the one-product form as it was typed, and the field that was refused. */
export type OneProductDraft = {
  readonly name?: string; readonly price?: string; readonly options?: string; readonly customerNames?: string;
  readonly error?: 'name' | 'price';
};

/** F27 — the add page's four ways in. */
export type AddMethod = 'paste' | 'photo' | 'store' | 'file';
export const addMethodOf = (raw: unknown): AddMethod | null =>
  raw === 'paste' || raw === 'photo' || raw === 'store' || raw === 'file' ? raw : null;

export function renderAddForm(
  locale: Locale, viewer: Viewer = OWNER_VIEW, currency: Currency = 'USD',
  /** K1 — a list she started and did not finish checking. */
  open: { id: string; createdAt: Date; lines: number } | null = null,
  flash: Flash | null = null,
  /** K5 — the owner chose "prices go to me". */
  pricesToOwner = false,
  /** EXT — the page reader can read a PDF on this installation (its model provider takes documents). */
  pdfReadable = false,
  /** Phase 6 — a form on this page that came to nothing: its sentence goes under it, the page is the same. */
  refused: { readonly photo: string; readonly hand?: string | null } | { readonly store: StoreFormRefusal } | { readonly shopify: ShopifyFormProps } | null = null,
  now: Date = new Date(),
  /** F27 (Block 4) — the way in asked for (`?method=`); a refusal opens its own way whatever was asked. */
  method: AddMethod | null = null,
  /** Jury fix G1 — the one-product form sent back: what was typed, and which field was refused. */
  oneProduct: OneProductDraft | null = null,
): string {
  // Phase 9 (V1-328) — the way back to the list, above the title, as on a product's page.
  const backLink = back('/app/products', t(locale, 'product.detail.back'));
  if (!viewer.isOwner) {
    return `<section class="product-add">${backLink}<h1 class="page">${esc(t(locale, 'product.teach'))}</h1>
    <div class="block">${ownerDecides(locale)}</div></section>`;
  }
  // Phase 9 (new-07) — a photo refusal keeps the answer to "printed or handwritten?".
  const hand = refused && 'photo' in refused ? refused.hand ?? null : null;
  // Phase 9 (missed-06) — nothing is focused on arrival: on a phone that raised
  // the keyboard and pushed the list waiting to be checked out of sight.
  // V1-324 — the first way has a heading like the other four; V1-328 — and is
  // the box's label.
  // F27 (Block 4) — one way in is open at a time: the four ways are one chooser (`details name`), each its own
  // form, all in the page so nothing needs a script; a refusal, or `?method=`, opens its own way.
  const opened: AddMethod | null = refused
    ? ('photo' in refused ? 'photo' : 'store' in refused ? refused.store.form : 'store')
    : method;
  // The way's id sits inside it, first after its title: an older link to `#paste` (no `?method=`) reaches a closed
  // way, and the browser opens a closed group to show what a link points into — script or none.
  const way = (id: AddMethod) => `class="pa-method" name="pa-method" data-way="${id}"${opened === id ? ' open' : ''}`;
  // Jury fix G1 (IA-27, DESIGN-11) — one product is typed in first: a name, a price, a photo (the box is where it is
  // chosen or dropped), its options and the names customers use. The four ways to add many follow, as four cards that
  // are all visible; a card opens its form across the row, one at a time.
  const one = oneProduct ?? {};
  const oneErr = (k: 'name' | 'price'): string => one.error === k ? `<p class="perr" role="alert" id="one-${k}-err">${esc(t(locale, `juryG.add.error.${k}`))}</p>` : '';
  const oneForm = `<section class="block pa-one" aria-labelledby="pa-one-h"><h2 id="pa-one-h">${esc(t(locale, 'juryG.add.one.title'))}</h2>
    <form method="post" action="/app/products/add/one" enctype="multipart/form-data" class="pa-one-form">
      <label class="pd-photo pd-drop pa-one-photo"><span class="pd-drop-w">${esc(t(locale, 'juryG.add.one.photoPick'))}</span>
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" aria-label="${esc(t(locale, 'juryG.add.one.photo'))}" /></label>
      <div class="pa-one-fields">
      <label class="pq"><span>${esc(t(locale, 'juryG.add.one.name'))}</span>
        <input name="name" dir="auto" maxlength="200" value="${esc(one.name ?? '')}"${one.error === 'name' ? ' aria-invalid="true" aria-describedby="one-name-err" autofocus' : ''} />${oneErr('name')}</label>
      <label class="pq"><span>${esc(t(locale, 'juryG.add.one.price', { currency }))}</span>
        <input name="price" inputmode="decimal" value="${esc(one.price ?? '')}"${one.error === 'price' ? ' aria-invalid="true" aria-describedby="one-price-err" autofocus' : ''} />${oneErr('price')}
        <span class="caption muted">${esc(t(locale, 'juryG.add.one.priceHint'))}</span></label>
      ${optionBuilder(locale)}
      <label class="pq"><span>${esc(t(locale, 'product.edit.options'))}</span>
        <textarea name="options" rows="2" dir="auto" placeholder="${esc(t(locale, 'product.edit.options.placeholder'))}">${esc(one.options ?? '')}</textarea>
        <span class="caption muted">${esc(t(locale, 'product.edit.options.hint'))}</span></label>
      <a class="shop-link" href="/app/products/add" target="_blank" rel="noopener">${esc(t(locale, 'shop.separate'))}</a>
      <label class="pq"><span>${esc(t(locale, 'product.edit.customerNames'))}</span>
        <textarea name="customerNames" rows="2" dir="auto">${esc(one.customerNames ?? '')}</textarea>
        <span class="caption muted">${esc(t(locale, 'product.edit.customerNames.hint'))}</span></label>
      <button class="btn send" type="submit">${esc(t(locale, 'juryG.add.one.submit'))}</button>
      </div>
    </form></section>`;
  return `<section class="product-add">${backLink}<h1 class="page">${esc(t(locale, 'product.teach'))}</h1>
    ${flashBanner(flash)}
    <a class="shop-link" href="#pa-choose">${esc(t(locale, 'shop.import'))} · ${esc(t(locale,'shop.ways'))}</a>
    ${oneForm}
    <h2 class="pa-choose-h" id="pa-choose">${esc(t(locale, 'juryG.add.many.title'))}</h2>
    ${importSteps(locale, 'upload', false)}
    ${renderOpenImport(locale, open, now)}
    <div class="pa-methods pa-cards" role="group" aria-labelledby="pa-choose">
    <details ${way('paste')}>
      <summary><h2 id="paste-h">${esc(t(locale, 'product.add.pasteTitle'))}</h2><span class="pa-card-line">${esc(t(locale, 'juryG.add.card.paste'))}</span></summary><span class="pa-at" id="paste"></span>
      <p>${esc(t(locale, 'product.add.intro'))}</p>
      <p class="muted">${esc(t(locale, 'product.add.exampleLabel'))}<br>${[1, 2, 3].map((i) =>
        esc(t(locale, `product.add.example${i}` as MessageKey, { price: EXAMPLE_PRICES[currency][i - 1]! }))).join('<br>')}</p>
      <form method="post" action="/app/products/add/review">
        <textarea name="text" rows="8" required aria-labelledby="paste-h" placeholder="${esc(t(locale, 'product.add.placeholder'))}"></textarea>
        <button class="btn" type="submit">${esc(t(locale, 'product.add.submit'))}</button>
      </form>
      <p class="caption muted">${esc(t(locale, 'product.add.note', { tag: t(locale, 'product.status.needsConfirm') }))}</p>
    </details>
    <details ${way('photo')}>
      <summary><h2>${esc(t(locale, 'product.add.photoTitle'))}</h2><span class="pa-card-line">${esc(t(locale, 'juryG.add.card.photo'))}</span></summary><span class="pa-at" id="photo"></span>
      <p>${esc(t(locale, 'product.add.photoIntro'))}</p>
      <form method="post" action="/app/products/add/photo" enctype="multipart/form-data">
        ${/* w4-products-knowledge-12 — a question asked of the owner reads at the size of every other label on the page. */ ''}<fieldset class="choices hand"><legend>${esc(t(locale, 'import.hand.q'))}</legend>
          <label class="pcheck"><input type="radio" name="hand" value="printed" required${hand === 'printed' ? ' checked' : ''} /> ${esc(t(locale, 'import.hand.printed'))}</label>
          <label class="pcheck"><input type="radio" name="hand" value="handwritten"${hand === 'handwritten' ? ' checked' : ''} /> ${esc(t(locale, 'import.hand.handwritten'))}</label>
        </fieldset>
        ${filePick(locale, `<input class="photo-in" type="file" name="page" accept="image/jpeg,image/png,image/webp${pdfReadable ? ',application/pdf' : ''}" multiple required${
          refused && 'photo' in refused ? ' aria-invalid="true" aria-describedby="photo-err" autofocus' : ''} />`,
          { choose: 'product.add.photoChoose', none: 'product.add.photoNone', some: 'product.add.photoSome' })}
        ${refused && 'photo' in refused ? refused.photo : ''}
        <button class="btn" type="submit">${esc(t(locale, 'product.add.photoButton'))}</button>
      </form>
    </details>
    ${renderStoreForms(locale, currency, refused && 'store' in refused ? refused.store : null, refused && 'shopify' in refused ? refused.shopify : undefined, opened)}
    </div>
    ${renderPricesToMe(locale, pricesToOwner)}</section>`;
}

/**
 * The add page's note about a list left open.
 *
 * Phase 9 (missed-08, V1-330, V1-332) — when, as a person says it: "today",
 * "yesterday", else the date, which never breaks across a line.
 */
export function renderOpenImport(locale: Locale, open: { id: string; createdAt: Date; lines: number } | null, now: Date = new Date()): string {
  if (!open) return '';
  const day = (d: Date) => show.date(locale, d);
  const when = day(open.createdAt) === day(now) ? t(locale, 'import.waiting.today')
    : day(open.createdAt) === day(new Date(now.getTime() - 86_400_000)) ? t(locale, 'import.waiting.yesterday')
    : t(locale, 'import.waiting.on', { date: day(open.createdAt).replace(/ /g, '\u00a0') });
  return `<div class="block imp-open"><p>${esc(tn(locale, 'import.waiting', open.lines, { n: show.count(locale, open.lines), when }))}</p>
    <a class="deeper" href="/app/products/import/${encodeURIComponent(open.id)}">${esc(t(locale, 'import.continue'))}${GO}</a></div>`;
}


/**
 * M29 — the owner edits her own product.
 *
 * Until now `confirmImport` was the only writer of `products` outside the demo
 * seeds, and every insert was `on conflict do nothing`. A wrong price could not
 * be corrected: re-importing the same sku collided and was reported as "already
 * here", so the catalogue was write-once by accident rather than by design.
 *
 * ARCHIVE, NEVER ERASE. The app role holds no DELETE anywhere; a product the
 * owner stops selling is `is_active = false`, which the retrieval and quote
 * paths already treat as not-on-offer. Nothing is removed.
 *
 * A PRICE CHANGE READS AS A CHANGE. Every field that moved is audited with its
 * BEFORE and AFTER, so "0.45 → 0.38" is recoverable from the trail rather than
 * being a silent overwrite. The list price and the entry tier move together —
 * they are the same fact stored twice, and letting them drift is how a quote
 * comes out at a price the owner never set.
 */
export type ProductEdit = {
  readonly price?: string | null;
  readonly moq?: string | null;
  readonly unit?: string | null;
  readonly isActive?: boolean;
  /** T3 — the name, the Chinese name, and names customers use to ADD (one per line). Null leaves each as it is. */
  readonly name?: string | null;
  readonly nameZh?: string | null;
  readonly customerNames?: string | null;
  /** RT — the days until it is ready to send; an empty box is "not said". Null leaves it as it is. */
  readonly leadTime?: string | null;
  /** VAR — its options, one a line ("Size: S, M, L"); an empty box is none. Null leaves them as they are. */
  readonly options?: string | null;
  /**
   * The warmth run, phase 9 (V1-305) — the larger orders' prices, by the
   * quantity each starts at ("2000" → "0.90"). The entry price is `price`.
   * Absent, or an empty box, leaves a price as it is: the app role cannot erase
   * a row (0005), so stopping one is not offered here (the fix wave's report proposes the migration).
   */
  readonly tiers?: Readonly<Record<string, string>> | null;
};

export type ProductEditField = 'price' | 'moq' | 'unit' | 'isActive' | 'name' | 'nameZh' | 'customerNames' | 'leadTime' | 'options' | 'tiers';
/**
 * F26 (Block 4) — the product page's two edit groups, each its own form and Save. A form names its group in
 * `group`; the route reads only the fields that group draws, and every other field stays as it is.
 */
export const PRODUCT_EDIT_GROUPS = {
  details: ['name', 'nameZh', 'customerNames', 'options'],
  pricing: ['price', 'unit', 'tiers', 'moq', 'leadTime', 'isActive'],
} as const satisfies Record<string, readonly ProductEditField[]>;
export type ProductEditGroup = keyof typeof PRODUCT_EDIT_GROUPS;
/** A posted group, or null: a form with no group (a page drawn before the groups) is read whole, as it always was. */
export const productEditGroup = (raw: unknown): ProductEditGroup | null =>
  raw === 'details' || raw === 'pricing' ? raw : null;

/**
 * The warmth run, phase 9 (V1-305) — what the boxes for larger orders change.
 * Pure: `current` is every quantity price but the entry one, `typed` the boxes
 * as posted. A box for a quantity the product has no price at is ignored (a
 * page left open while an import changed them), and so is an empty one; the
 * first figure that will not do refuses them all, like every other field.
 */
export function readTierEdits(
  current: readonly { readonly minQty: number; readonly price: Decimal }[],
  typed: Readonly<Record<string, string>>, floor: Decimal | null,
): { readonly ok: true; readonly set: readonly { minQty: number; price: Decimal }[] }
  | { readonly ok: false; readonly error: ProductEditError } {
  const set: { minQty: number; price: Decimal }[] = [];
  for (const tr of current) {
    const raw = typed[String(tr.minQty)];
    if (raw === undefined || raw.trim() === '') continue;
    const n = readTypedAmount(raw);
    if (n === null) return { ok: false, error: 'not_a_number' };
    if (n === 'ambiguous') return { ok: false, error: 'ambiguous' };
    if (signOf(n) <= 0) return { ok: false, error: 'not_positive' };
    if (floor !== null && compareDecimal(n, floor) < 0) return { ok: false, error: 'below_floor' };
    // A1 — four decimals, as `numeric(10,4)` holds it; canonical text, so an unchanged price compares equal.
    const price = roundDecimal(n, 4);
    if (compareDecimal(price, tr.price) !== 0) set.push({ minQty: tr.minQty, price });
  }
  return { ok: true, set };
}
export type ProductEditError = 'not_a_number' | 'ambiguous' | 'not_positive' | 'empty' | 'below_floor' | 'too_long' | 'too_many' | 'too_far'
  | 'no_name' | 'no_values' | 'too_many_options' | 'too_many_values' | 'option_too_long';

/** RT — the longest lead time a product may state: a year. */
export const MAX_LEAD_TIME_DAYS = 365;

export type EditResult =
  | { readonly ok: true; readonly changed: readonly ProductEditField[] }
  | { readonly ok: false; readonly errors: Partial<Record<ProductEditField, ProductEditError>> };

export async function updateProduct(
  db: Db, businessIdRaw: string, productId: string, actor: string, edit: ProductEdit,
): Promise<EditResult> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { ok: false, errors: {} };
  return withTenantTx(db, bid.value, (tx) => updateProductTx(tx, bid.value, productId, actor, edit));
}

/**
 * G16 — where a change came from when it was not typed on the product's page:
 * a line of a price sheet she confirmed, kept verbatim on the audit row so the
 * trail can say which line moved the price.
 */
type EditSource = { readonly via: 'import'; readonly line: string };

/** The one audited edit, inside a caller's transaction (G16: the import's). */
export async function updateProductTx(
  tx: Tx, bid: BusinessId, productId: string, actor: string, edit: ProductEdit, source?: EditSource,
): Promise<EditResult> {
  if (!isUuid(productId)) return { ok: false, errors: {} };
  const cur = (await sql<{
    price: string | null; moq: number | null; unit: string; is_active: boolean; floor: string | null;
    name: string; name_zh: string | null; lead_time_days: number | null; options: unknown;
  }>`
    select p.price_usd_per_unit as price, p.moq, p.unit, p.is_active, p.name, p.name_zh, p.lead_time_days, p.options,
           pp.floor_price_usd as floor
      from products p
      left join pricing_policy pp
        on pp.business_id = ${bid} and pp.product_id = p.id
     where p.business_id = ${bid} and p.id = ${productId} limit 1
  `.execute(tx)).rows[0];
  if (!cur) return { ok: false, errors: {} };

  const errors: Partial<Record<ProductEditField, ProductEditError>> = {};
  // CUR — the price box is in the workspace's one currency, read its way.
  const currency = await currencyOf(tx, bid);
  let price: Decimal | null = cur.price === null ? null : decimal(cur.price);
  let moq: number | null = cur.moq;
  let unit = cur.unit;

  if (edit.price !== undefined && edit.price !== null && edit.price.trim() !== '') {
    const n = readTypedAmount(edit.price);
    if (n === null) errors.price = 'not_a_number';
    else if (n === 'ambiguous') errors.price = 'ambiguous';
    else if (signOf(n) <= 0) errors.price = 'not_positive';
    // A new list price BELOW her own floor would make the product silently
    // unquotable — quote.ts refuses `below_floor` rather than selling at a
    // loss. She is told now, not by a buyer's silence later.
    else if (cur.floor !== null && compareDecimal(n, decimal(cur.floor)) < 0) errors.price = 'below_floor';
    else price = roundDecimal(n, 4);
  }
  // 0081 — an empty box is "no minimum"; absent (null) leaves it as it is.
  if (edit.moq !== undefined && edit.moq !== null) {
    const raw = edit.moq.trim();
    const n = Number(raw);
    if (raw === '') moq = null;
    else if (!Number.isFinite(n)) errors.moq = 'not_a_number';
    else if (!(n > 0) || !Number.isInteger(n)) errors.moq = 'not_positive';
    else moq = n;
  }
  // RT — the lead-time writer. Until now only the demo ever wrote one.
  let leadTime: number | null = cur.lead_time_days;
  if (edit.leadTime !== undefined && edit.leadTime !== null) {
    const raw = edit.leadTime.trim();
    const n = Number(raw);
    if (raw === '') leadTime = null;
    else if (!Number.isFinite(n)) errors.leadTime = 'not_a_number';
    else if (!(n > 0) || !Number.isInteger(n)) errors.leadTime = 'not_positive';
    else if (n > MAX_LEAD_TIME_DAYS) errors.leadTime = 'too_far';
    else leadTime = n;
  }
  if (edit.unit !== undefined && edit.unit !== null) {
    const u = edit.unit.trim();
    if (u === '') errors.unit = 'empty';
    else unit = u;
  }
  // T3 — a name is what customers' words are matched against: one space
  // between words, and short enough to be matched (a longer one could never be).
  let name = cur.name;
  let nameZh = cur.name_zh;
  if (edit.name !== undefined && edit.name !== null) {
    const n = cleanName(edit.name);
    if (n === null) errors.name = 'empty';
    else if (n !== cur.name && n.length > MAX_ALIAS_LENGTH) errors.name = 'too_long';
    else name = n;
  }
  if (edit.nameZh !== undefined && edit.nameZh !== null) {
    const n = cleanName(edit.nameZh);
    if (n !== null && n !== cur.name_zh && n.length > MAX_ALIAS_LENGTH) errors.nameZh = 'too_long';
    else nameZh = n;
  }
  let customerNames: readonly string[] = [];
  if (edit.customerNames !== undefined && edit.customerNames !== null) {
    const c = parseCustomerNames(edit.customerNames);
    if (!c.ok) errors.customerNames = c.error;
    else customerNames = c.names;
  }
  // The warmth run, phase 9 (V1-305) — the larger orders' prices, each above the entry one.
  const curTiers = (await sql<{ min_qty: number; price: string }>`
    select min_qty, unit_price_usd as price from price_tiers where product_id = ${productId} order by min_qty asc`.execute(tx)).rows
    .map((r) => ({ minQty: Number(r.min_qty), price: decimal(r.price) }));
  const tierEdit = edit.tiers ? readTierEdits(curTiers.slice(1), edit.tiers, cur.floor === null ? null : decimal(cur.floor)) : null;
  if (tierEdit && !tierEdit.ok) errors.tiers = tierEdit.error;
  // VAR — its options, read whole; one bad line refuses them all.
  const curOptions = optionsOf(cur.options);
  let options = curOptions;
  if (edit.options !== undefined && edit.options !== null) {
    const o = parseOptions(edit.options);
    if (!o.ok) errors.options = o.error === 'too_long' ? 'option_too_long' : o.error;
    else options = o.options;
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const isActive = edit.isActive ?? cur.is_active;
  const changed: ProductEditField[] = [];
  const detail: Record<string, { from: unknown; to: unknown }> = {};
  const note = (f: ProductEditField, from: unknown, to: unknown) => {
    if (from !== to) { changed.push(f); detail[f] = { from, to }; }
  };
  note('price', cur.price === null ? null : decimal(cur.price), price);
  note('moq', cur.moq, moq);
  note('unit', cur.unit, unit);
  note('isActive', cur.is_active, isActive);
  note('name', cur.name, name);
  note('nameZh', cur.name_zh, nameZh);
  note('leadTime', cur.lead_time_days, leadTime);
  note('options', formatOptions(curOptions), formatOptions(options));
  const tiersMove = tierEdit && tierEdit.ok && tierEdit.set.length > 0 ? tierEdit : null;
  if (tiersMove) {
    changed.push('tiers');
    detail['tiers'] = { from: curTiers.slice(1).filter((x) => tiersMove.set.some((y) => y.minQty === x.minQty)), to: tiersMove.set };
  }

  if (changed.length === 0 && customerNames.length === 0) return { ok: true, changed: [] };

  if (tiersMove) {
    for (const x of tiersMove.set) {
      await sql`update price_tiers set unit_price_usd = ${x.price}, currency = ${currency}
                 where product_id = ${productId} and min_qty = ${x.minQty}`.execute(tx);
    }
  }
  if (changed.some((f) => f !== 'tiers')) {
    await sql`
      update products set price_usd_per_unit = ${price}, moq = ${moq}, unit = ${unit},
                          is_active = ${isActive}, name = ${name}, name_zh = ${nameZh}, lead_time_days = ${leadTime},
                          options = ${JSON.stringify(options)}::jsonb, updated_at = now(),
                          currency = case when ${detail['price'] !== undefined} then ${currency} else currency end
       where business_id = ${bid} and id = ${productId}
    `.execute(tx);
  }

  // T3 — the names it is found by follow the names it has: the old name's row
  // is rewritten to the new one, a product found by no name (imported before
  // T3) gains its own, and the names customers use are added.
  if (detail['name']) await renameAlias(tx, productId, cur.name, name);
  if (detail['nameZh']) await renameAlias(tx, productId, cur.name_zh, nameZh);
  await addAliases(tx, productId, [name, nameZh]);
  if (customerNames.length > 0 && (await addAliases(tx, productId, customerNames)) > 0) {
    changed.push('customerNames');
    detail['customerNames'] = { from: null, to: customerNames };
  }
  if (changed.length === 0) return { ok: true, changed: [] };

  // The entry tier is the same fact as the list price. Letting them drift is
  // how a quote comes out at a number the owner never set. CUR — in the same
  // currency: this insert once left it to the column's default, USD.
  // Phase 9 (V1-305) — the ENTRY tier is the lowest one, which is the price the
  // page shows in this box. It was always the tier "from 1": on a product whose
  // prices start at 500, that added a tier no quote of 500 or more ever reads
  // (the most specific tier wins), so the owner's new price changed nothing.
  if (detail['price'] && price !== null) {
    await sql`
      insert into price_tiers (product_id, min_qty, unit_price_usd, currency)
      values (${productId}, coalesce((select min(min_qty) from price_tiers where product_id = ${productId}), 1), ${price}, ${currency})
      on conflict (product_id, min_qty) do update set unit_price_usd = excluded.unit_price_usd, currency = excluded.currency
    `.execute(tx);
  }

  await sql`
    insert into channel_audit (business_id, channel_id, action, actor, detail)
    values (${bid}, null, 'product_edited', ${actor},
            ${JSON.stringify({ productId, changes: detail, ...(source ? { source } : {}) })}::jsonb)
  `.execute(tx);

  return { ok: true, changed };
}

/**
 * Phase 9 (V1-313) — one name customers use, taken off a product (0122), and
 * written on the audit trail with the word itself, so it can be said again.
 * False when nothing was taken off: the product's own name, a name no longer
 * on record, or another business's product.
 */
/**
 * 0224 (Block 1 #6) — takes one larger-order price off a product of this business, never its first; the figure that
 * went is kept on the audit trail. Through the one function (`remove_price_tier`): the app role deletes nothing directly.
 */
export async function removeProductTier(db: Db, businessIdRaw: string, productId: string, actor: string, minQtyRaw: string): Promise<boolean> {
  const bid = parseBusinessId(businessIdRaw);
  const minQty = /^\d{1,9}$/.test(minQtyRaw.trim()) ? Number(minQtyRaw.trim()) : null;
  if (!bid.ok || !isUuid(productId) || minQty === null || minQty < 2) return false;
  return withTenantTx(db, bid.value, async (tx) => {
    const was = (await sql<{ price: string; currency: string }>`
      select unit_price_usd::text as price, currency from price_tiers where product_id = ${productId}::uuid and min_qty = ${minQty}`.execute(tx)).rows[0] ?? null;
    if (!was || !(await removePriceTier(tx, productId, minQty))) return false;
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, null, 'product_edited', ${actor},
              ${JSON.stringify({ productId, changes: { tiers: { removed: { minQty, price: was.price, currency: was.currency } } } })}::jsonb)
    `.execute(tx);
    return true;
  });
}

export async function removeProductName(db: Db, businessIdRaw: string, productId: string, actor: string, alias: string): Promise<boolean> {
  const bid = parseBusinessId(businessIdRaw);
  const word = alias.trim();
  if (!bid.ok || !isUuid(productId) || word === '' || word.length > MAX_ALIAS_LENGTH) return false;
  return withTenantTx(db, bid.value, async (tx) => {
    if (!(await removeAlias(tx, productId, word))) return false;
    await sql`
      insert into channel_audit (business_id, channel_id, action, actor, detail)
      values (${bid.value}, null, 'product_edited', ${actor},
              ${JSON.stringify({ productId, changes: { customerNames: { removed: word } } })}::jsonb)
    `.execute(tx);
    return true;
  });
}

/* ── M37 · photograph the price list ─────────────────────────────────────── */

/**
 * Every reason a photograph comes to nothing, each named for what it is — the
 * three above from reading it, and three from the upload itself, because each
 * asks her to do something different:
 *
 *   too_large      over the limit          → take it again, smaller
 *   not_a_photo    a PDF, a document       → photograph the page instead
 *   upload_failed  it did not arrive whole → send it again
 *
 * G16 — every upload failure used to read "too large", so a photo that broke
 * on the way told her to shrink a picture that was never too big.
 */
export type PhotoRefusal = 'not_configured' | 'unreadable' | 'no_lines' | 'cut_off' | 'too_large' | 'not_a_photo' | 'upload_failed'
  // K1 — several photos, and the question asked before any is read.
  | 'too_many' | 'handwritten' | 'hand_unanswered'
  // EXT — the reader failed or did not answer in time.
  | 'reader_failed'
  // EXT — a PDF, where the model provider cannot read one (its live check, 2026-10-01).
  | 'pdf_unreadable'
  // G3 — the day's 20 photos, or the day's allowance, are used.
  | 'daily_limit' | 'allowance_used';

/**
 * The page she cannot read.
 *
 * A refusal, rendered whole: no partial list, no "here is what we got". It
 * names the reason in her language and names the next action — take another
 * photo, or paste the text, which is the path that always works.
 */
export function renderPhotoRefusal(reason: PhotoRefusal, locale: Locale, photo?: number, left?: number): string {
  // K1 — with several photos, the one to take again is named.
  const key = photo !== undefined && (reason === 'unreadable' || reason === 'cut_off')
    ? `product.photo.refused.${reason}_n`
    // G3 — how many photos are left today, or that none are.
    : reason === 'daily_limit' && !left ? 'product.photo.refused.daily_limit_none'
    : `product.photo.refused.${reason}`;
  const params = reason === 'daily_limit' ? { n: left ?? 0, max: PHOTO_READS_A_DAY }
    : photo !== undefined ? { n: photo } : undefined;
  // Phase 6 — under the photo form it concerns, on the same page; the way on is
  // a door within it: to the paste box, or back to the photo field.
  const paste = reason === 'not_configured' || reason === 'daily_limit' || reason === 'allowance_used';
  return `<div class="perr-block" id="photo-err">
      <p class="perr" role="alert">${esc(t(locale, key as MessageKey, params))}</p>
      <p class="muted">${esc(t(locale, 'product.photo.allOrNothing'))}</p>
      ${deeper(paste ? '/app/products/add?method=paste#paste' : '/app/products/add?method=photo#photo', t(locale, paste ? 'product.photo.pasteInstead' : 'product.photo.retake'))}
    </div>`;
}
