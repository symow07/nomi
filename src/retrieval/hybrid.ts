import { sql } from 'kysely';
import type { Tx } from '../db/client.js';
import type { BusinessId, ProductId } from '../core/types/ids.js';
import type { RetrievedProduct, Retriever } from './ports.js';
import { installedEmbeddings, MEANING_FLOOR, type EmbeddingProvider } from '../llm/embed.js';

/**
 * Hybrid retriever over retrieve_products() (0268, 0270): the names first (0156's alias_match), then the products near in
 * meaning that no name found (jury fix B2).
 *
 * The message's meaning is asked of the provider at most once per text per retriever, and only when the workspace has
 * something to compare it with (a product or a taught fact whose meaning is made): a workspace that has none pays for
 * nothing. With no provider, or when it does not answer, the search runs on names alone — as before 0268, never an
 * error. What the meanings cost is kept (`spent`) for the turn to put on the ledger (rule 29).
 */

export type { EmbeddingProvider } from '../llm/embed.js';

type Row = {
  product_id: string;
  sku: string;
  name: string;
  category: string | null;
  moq: number | null;
  relevance: number;
  matched_via: string;
};

export function hybridRetriever(
  tx: Tx,
  businessId: BusinessId,
  embeddings: EmbeddingProvider = installedEmbeddings(),
): Retriever {
  const cache = new Map<string, Promise<readonly number[] | null>>();
  const spent = { calls: 0, inputTokens: 0 };
  let anything: Promise<boolean> | null = null;

  const hasMeanings = (): Promise<boolean> => (anything ??= sql<{ y: boolean }>`
    select exists (select 1 from products where business_id = ${businessId}::uuid and is_active and meaning is not null)
        or exists (select 1 from product_knowledge where business_id = ${businessId}::uuid and status = 'active' and meaning is not null) as y`
    .execute(tx).then((r) => r.rows[0]?.y === true));

  const meaningOf = (text: string): Promise<readonly number[] | null> => {
    const key = text.trim();
    if (!key) return Promise.resolve(null);
    let p = cache.get(key);
    if (!p) {
      p = (async () => {
        if (!(await hasMeanings())) return null;
        const m = await embeddings.embedMany([key]);
        if (!m) return null;
        spent.calls += 1;
        spent.inputTokens += m.inputTokens;
        return m.vectors[0] ?? null;
      })();
      cache.set(key, p);
    }
    return p;
  };

  async function query(text: string, k: number): Promise<RetrievedProduct[]> {
    const meaning = await meaningOf(text);
    const res = await sql<Row>`
      select * from retrieve_products(
        ${businessId}::uuid,
        ${text},
        ${meaning ? [...meaning] : null}::real[],
        ${k},
        ${MEANING_FLOOR}::real
      )`.execute(tx);

    return res.rows.map((r) => ({
      productId: r.product_id as ProductId,
      sku: r.sku,
      name: r.name,
      category: r.category,
      moq: r.moq,
      relevance: Number(r.relevance),
      matchedVia: (r.matched_via === 'both' ? 'both'
        : r.matched_via === 'semantic' ? 'semantic' : 'trigram'),
    }));
  }

  return {
    byText: (text, k = 20) => query(text, k),
    byImageDescription: (description, k = 20) => query(description, k),
    explore: (useCase, k = 30) => query(useCase, k),
    meaningOf,
    spent: () => ({ ...spent }),
  };
}
