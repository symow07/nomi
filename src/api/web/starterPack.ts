import { sql } from 'kysely';
import type { Tx } from '../../db/client.js';
import type { BusinessId } from '../../core/types/ids.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { profileOf } from '../../core/owner/sellingStyle.js';
import { t } from './say.js';
import { esc, deeper } from './layout.js';

/**
 * Jury fix D7b (STRAT-M9) — STARTER PACKS BY KIND. A beauty brand, a clothing shop and a service business each get the
 * questions their customers usually ask, on Knowledge's "Needs an answer": each opens the teach form with the question
 * already written, and goes from the list once a fact with that question is taught. A beauty brand and a clothing shop
 * are also pointed at the claims true of what they sell (rule 68's list: vegan, cruelty-free, halal…; 100% cotton…).
 *
 * The pack is read from what the owner said: the product category (How you sell, rule 68) for a shop, the kind of
 * business for a service business. Anyone else gets none: no pack is better than the wrong one.
 */
export type StarterPack = 'beauty' | 'clothing' | 'services';

export const STARTER_QUESTIONS: Readonly<Record<StarterPack, readonly string[]>> = {
  beauty: ['shades', 'shadeChoice', 'ingredients', 'sensitive', 'opened'],
  clothing: ['size', 'fit', 'exchange', 'material', 'care'],
  services: ['price', 'duration', 'book', 'area', 'needs'],
};

export function starterPackFor(kind: string | null, category: string | null): StarterPack | null {
  if (profileOf(kind) === 'services') return 'services';
  if (category === 'cosmetics') return 'beauty';
  if (category === 'apparel') return 'clothing';
  return null;
}

export type StarterView = { readonly pack: StarterPack | null; readonly taught: ReadonlySet<string> };

const fold = (s: string): string => s.trim().toLocaleLowerCase().replace(/[\s?？؟.!。]+$/u, '');

/** What the pack needs: the kind, the category, and the labels of the business's facts in force (folded). */
export async function loadStarter(tx: Tx, bid: BusinessId): Promise<StarterView> {
  const b = (await sql<{ kind: string | null; product_category: string | null }>`
    select kind, product_category from businesses where id = ${bid}`.execute(tx)).rows[0];
  const labels = (await sql<{ label: string }>`
    select label from product_knowledge where business_id = ${bid} and status = 'active' and product_id is null`.execute(tx)).rows;
  return { pack: starterPackFor(b?.kind ?? null, b?.product_category ?? null), taught: new Set(labels.map((r) => fold(r.label))) };
}

export function renderStarterPack(v: StarterView, locale: Locale): string {
  if (!v.pack) return '';
  const pack = v.pack;
  const open = STARTER_QUESTIONS[pack]
    .map((q) => t(locale, `d7.q.${pack}.${q}` as MessageKey))
    .filter((q) => !v.taught.has(fold(q)));
  const claims = pack === 'services' ? '' : deeper('/app/settings/business/selling/product-claims', t(locale, pack === 'beauty' ? 'd7.pack.claims' : 'd7.pack.claimsClothing'));
  if (open.length === 0 && !claims) return '';
  return `<section class="ak-starter" id="starter"><h2>${esc(t(locale, `d7.pack.${pack}` as MessageKey))}</h2>
    ${open.length ? `<p class="muted">${esc(t(locale, 'd7.pack.help'))}</p><ul class="ak-starter-qs">${open.map((q) =>
      `<li><a href="/app/assistant/knowledge?${esc(new URLSearchParams({ view: 'facts', teach: q }).toString())}#teach">${esc(q)}</a></li>`).join('')}</ul>` : ''}
    ${claims}</section>`;
}
