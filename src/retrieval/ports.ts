import type { ProductId } from '../core/types/ids.js';

/**
 * Retrieval port. Implementation lands in Week 2; the contract is fixed now
 * because the prompt builder depends on it.
 *
 * THE RULE THIS EXISTS TO ENFORCE (ADR-0001 §5.3): the model never sees the
 * whole catalog. It sees the top ~20 candidates for THIS message. The n8n
 * design inlined the entire catalog into every prompt, which hard-caps a
 * tenant at roughly 100 SKUs — and ingestion (Milestone 2) is precisely the
 * feature that breaks it.
 *
 * Hybrid = names first (trigram and 0156's character pairs: typos, aliases),
 * then products near in meaning that no name found (0268, jury fix B2: "rouge
 * à lèvres" finds "Lipstick"). Meanings are plain arrays compared in SQL, the
 * same in CI, on a laptop and in production.
 */

export type RetrievedProduct = {
  readonly productId: ProductId;
  readonly sku: string;
  readonly name: string;
  readonly category: string | null;
  /** 0081 — null = no minimum. */
  readonly moq: number | null;
  /** fused RRF score, 0..1 normalised — NOT a price. Prices come from CatalogRepo. */
  readonly relevance: number;
  readonly matchedVia: 'trigram' | 'semantic' | 'both';
};

export interface Retriever {
  /** Top-k candidates for a free-text query. Tenant-scoped via RLS. */
  byText(query: string, k?: number): Promise<RetrievedProduct[]>;

  /** Vision pipeline: description produced by the image model. */
  byImageDescription(description: string, k?: number): Promise<RetrievedProduct[]>;

  /** Discovery: "products for my gift shop" — semantic-only, wider net. */
  explore(useCase: string, k?: number): Promise<RetrievedProduct[]>;

  /**
   * B2 (0268) — the meaning of a text, made once per text (the same one the product search used): the taught facts
   * are searched with it too. Null: no provider, no answer, or nothing in the workspace to compare it with.
   */
  meaningOf?(text: string): Promise<readonly number[] | null>;

  /** B2 — what the meanings asked so far cost: calls and input tokens, for the turn's ledger (rule 29). */
  spent?(): { readonly calls: number; readonly inputTokens: number };
}

/** Ingestion side: called by the catalog pipeline after upsert. */
export interface EmbeddingIndexer {
  reindexProduct(productId: ProductId): Promise<void>;
  reindexAll(): Promise<{ indexed: number }>;
}
