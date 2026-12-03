import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { tenantRepos } from '../../db/repos.js';
import { CATEGORY_CLAIMS, CERTIFICATION_KEYS, isProductCategory } from '../../core/safety/claims.js';
import { asksForCertifications } from '../../core/owner/sellingStyle.js';
import { claimName } from '../../core/owner/i18n/messages.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { OWNER_VIEW, type Viewer } from '../../core/conversation/people.js';
import { t, assistantName } from './say.js';
import { esc, deeper } from './layout.js';

/**
 * Jury fix D7c (SELLER-M7, 0252) — WHAT IS TRUE OF EACH PRODUCT. A claim the guard holds back ("vegan", "100% cotton",
 * "CE marked") is ticked on the product it is true of, and the assistant may then say it of that product and of no
 * other (`catalog.claimsPolicy(productId)`). What the business switched on for every product (How you sell → What you
 * sell) stays on for every product, and the page says so.
 *
 * Which claims a product is asked about follows what the business sells: a beauty brand's list, a clothing shop's,
 * and a factory's certifications (D7a: never anyone else's). A claim already ticked stays on the list, whatever
 * changed since, so it can be taken off.
 */
export type ClaimRef = { readonly kind: 'certification' | 'product_attribute'; readonly key: string };
const ref = (c: ClaimRef): string => `${c.kind}:${c.key}`;

export type ProductClaimsView = {
  /** The claims this product is asked about, in order. */
  readonly offered: readonly ClaimRef[];
  /** `kind:key` of each claim ticked on this product. */
  readonly own: ReadonlySet<string>;
  /** `kind:key` of each claim allowed for every product. */
  readonly everywhere: ReadonlySet<string>;
};

export function offeredClaims(kind: string | null, category: string | null, own: readonly ClaimRef[]): ClaimRef[] {
  const out: ClaimRef[] = [
    ...(category !== null && isProductCategory(category) ? CATEGORY_CLAIMS[category] : [])
      .map((key): ClaimRef => ({ kind: 'product_attribute', key })),
    ...(asksForCertifications(kind) ? CERTIFICATION_KEYS.map((key): ClaimRef => ({ kind: 'certification', key })) : []),
  ];
  const seen = new Set(out.map(ref));
  for (const c of own) if (!seen.has(ref(c))) { out.push(c); seen.add(ref(c)); }
  return out;
}

export async function loadProductClaims(tx: Tx, bid: BusinessId, productId: string): Promise<ProductClaimsView> {
  const b = (await sql<{ kind: string | null; product_category: string | null }>`
    select kind, product_category from businesses where id = ${bid}`.execute(tx)).rows[0];
  const own = (await sql<{ kind: ClaimRef['kind']; claim_key: string }>`
    select kind, claim_key from product_claims where product_id = ${productId}::uuid and allowed order by created_at, claim_key`.execute(tx))
    .rows.map((r): ClaimRef => ({ kind: r.kind, key: r.claim_key }));
  const everywhere = (await tenantRepos(tx, bid).catalog.claimsPolicy()).filter((c) => c.allowed).map((c) => `${c.kind}:${c.claimKey}`);
  return {
    offered: offeredClaims(b?.kind ?? null, b?.product_category ?? null, own),
    own: new Set(own.map(ref)),
    everywhere: new Set(everywhere),
  };
}

export const WHAT_YOU_SELL = '/app/settings/business/selling/product-claims';

export function renderProductClaims(v: ProductClaimsView | undefined, productId: string, locale: Locale,
  viewer: Viewer = OWNER_VIEW, fromField = ''): string {
  if (!v || v.offered.length === 0) return '';
  const name = assistantName(locale);
  const label = (c: ClaimRef): string => claimName(locale, c.key);
  const everywhere = v.offered.filter((c) => v.everywhere.has(ref(c)));
  const own = v.offered.filter((c) => !v.everywhere.has(ref(c)));
  const everywhereLine = everywhere.length
    ? `<p class="caption muted">${esc(t(locale, 'd7c.everywhere'))} ${everywhere.map((c) => `<bdi>${esc(label(c))}</bdi>`).join(', ')}</p>
       ${viewer.isOwner ? deeper(WHAT_YOU_SELL, t(locale, 'd7c.everywhereDoor')) : ''}` : '';
  const body = viewer.isOwner
    ? own.length ? `<form method="post" action="/app/products/${encodeURIComponent(productId)}/claims" class="pform">${fromField}
        <fieldset class="pd-claims"><legend class="sr">${esc(t(locale, 'd7c.title'))}</legend>
        ${own.map((c) => `<label class="pcheck"><input type="checkbox" name="claim:${esc(ref(c))}"${v.own.has(ref(c)) ? ' checked' : ''} />
          <span>${esc(label(c))}</span></label>`).join('')}
        </fieldset><button class="btn send" type="submit">${esc(t(locale, 'd7c.save'))}</button></form>` : ''
    : (() => {
        const ticked = own.filter((c) => v.own.has(ref(c)));
        return ticked.length
          ? `<div class="chips">${ticked.map((c) => `<span class="chip">${esc(label(c))}</span>`).join('')}</div>`
          : `<p class="muted">${esc(t(locale, 'd7c.none'))}</p>`;
      })();
  return `<section class="block pd-section" id="claims" aria-labelledby="pd-claims"><h2 id="pd-claims">${esc(t(locale, 'd7c.title'))}</h2>
    ${viewer.isOwner && own.length ? `<p class="muted">${esc(t(locale, 'd7c.help', { name }))}</p>` : ''}${body}${everywhereLine}</section>`;
}

/**
 * The owner's ticks, saved: only claims this product is asked about are read; one ticked is kept (or added), one not
 * ticked is turned off. A claim on for every product is not this page's to change.
 */
export async function saveProductClaims(db: Db, businessIdRaw: string, productId: string, ticked: readonly string[]): Promise<'saved' | 'gone'> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(productId)) return 'gone';
  return withTenantTx(db, bid.value, async (tx) => {
    const here = (await sql<{ id: string }>`select id::text as id from products where id = ${productId}::uuid`.execute(tx)).rows[0];
    if (!here) return 'gone';
    const v = await loadProductClaims(tx, bid.value, productId);
    const want = new Set(ticked);
    for (const c of v.offered) {
      if (v.everywhere.has(ref(c))) continue;
      // Kept, never deleted (G20): an untick turns the row off.
      if (want.has(ref(c)) !== v.own.has(ref(c))) {
        await sql`insert into product_claims (product_id, kind, claim_key, allowed) values (${productId}::uuid, ${c.kind}, ${c.key}, ${want.has(ref(c))})
          on conflict (product_id, kind, claim_key) do update set allowed = excluded.allowed, updated_at = now()`.execute(tx);
      }
    }
    return 'saved';
  });
}
