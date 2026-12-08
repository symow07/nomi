import { noteCall } from './meter.js';

/**
 * Jury fix B2 (0268) — THE MEANING OF WORDS, from the provider already on /privacy (the owner's Q-B2, 2026-12-08).
 *
 * A product, a taught fact and a customer's message are each given a meaning: 1,024 numbers from OpenAI's
 * `text-embedding-3-large` (0270; 0268 had the small model at 512), made unit length here so that comparing two is one dot product (`meaning_closeness`, 0268).
 * The model and the size are fixed: the SQL names them in `meaning_key()` (0270), so a change is a migration, never an
 * environment variable that would leave every stored meaning silently incomparable.
 *
 * FAILING IS ALLOWED. A meaning is an addition to the search by names, never its replacement: a refused or failed call
 * returns null and the search runs on names alone, as it did before 0268. The key never leaves this closure; a failure
 * is reported by status code only (a provider's error body can echo the words sent).
 */

// 0270 — the large model at 1,024: the small one at 512 failed the live check across languages (2026-12-08). The
// same two are named in SQL by `meaning_key()`; changing either is a migration.
export const MEANING_MODEL = 'text-embedding-3-large';
export const MEANING_DIMENSIONS = 1024;
/**
 * 0270 — how close a meaning must be to be offered: a product as a candidate the analyser may choose, a taught fact
 * as something the writer may read. Passed to retrieve_products / retrieve_knowledge, so it is set from the live
 * check's real numbers (tools/check-meaning-search.mjs) without a migration.
 */
export const MEANING_FLOOR = 0.30;
/** One request's inputs at most (the provider takes more; a smaller batch fails smaller). */
export const MEANING_BATCH = 100;

export type Meanings = { readonly vectors: readonly (readonly number[])[]; readonly inputTokens: number };

export interface EmbeddingProvider {
  /** The meaning of each text, in order; null when the provider did not answer. */
  embedMany(texts: readonly string[]): Promise<Meanings | null>;
}

export const noEmbeddings: EmbeddingProvider = { embedMany: async () => null };

/** Unit length, so the dot product is the cosine. A zero vector stays zero (it is close to nothing). */
export function unit(v: readonly number[]): number[] {
  let s = 0;
  for (const x of v) s += x * x;
  const n = Math.sqrt(s);
  return n > 0 ? v.map((x) => x / n) : v.map(() => 0);
}

export function openAiEmbeddings(cfg: {
  readonly apiKey: string;
  readonly baseUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
}): EmbeddingProvider {
  const doFetch = cfg.fetchImpl ?? fetch;
  const base = (cfg.baseUrl ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
  const timeoutMs = cfg.timeoutMs ?? 10_000;
  return {
    async embedMany(texts) {
      if (texts.length === 0) return { vectors: [], inputTokens: 0 };
      if (texts.length > MEANING_BATCH) throw new Error(`at most ${MEANING_BATCH} texts a call`);
      try {
        const res = await doFetch(`${base}/embeddings`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${cfg.apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: MEANING_MODEL, dimensions: MEANING_DIMENSIONS,
            // An empty string is refused by the provider; a blank text means nothing anyway.
            input: texts.map((t) => (t.trim() ? t.slice(0, 8000) : '-')),
          }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          console.warn(`[meaning] the provider answered ${res.status}; names alone this time`);
          return null;
        }
        const body = (await res.json()) as { data?: { index?: unknown; embedding?: unknown }[]; usage?: { prompt_tokens?: unknown } };
        const data = Array.isArray(body.data) ? body.data : [];
        const vectors: number[][] = new Array(texts.length);
        for (const d of data) {
          const i = typeof d.index === 'number' ? d.index : -1;
          if (i < 0 || i >= texts.length || !Array.isArray(d.embedding) || d.embedding.length !== MEANING_DIMENSIONS
            || !d.embedding.every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
          vectors[i] = unit(d.embedding as number[]);
        }
        if (vectors.some((v) => v === undefined) || data.length !== texts.length) return null;
        const inputTokens = typeof body.usage?.prompt_tokens === 'number' ? body.usage.prompt_tokens : 0;
        // B11 — a meaning made is paid for, and split as its own kind on the operator's cost page.
        noteCall('search', MEANING_MODEL, { inputTokens, outputTokens: 0 });
        return { vectors, inputTokens };
      } catch (e) {
        console.warn(`[meaning] no answer (${e instanceof Error ? e.name : 'error'}); names alone this time`);
        return null;
      }
    },
  };
}

/**
 * The provider, from the environment: the meanings are made by the same provider that answers, and only when that is
 * OpenAI itself (LLM_BASE_URL at api.openai.com, with its key). Any other provider, or `SEARCH_BY_MEANING=off`: none,
 * and the search runs on names, as before 0268. No new processor is ever added by this.
 */
export function embeddingsFrom(env: Record<string, string | undefined>): EmbeddingProvider | null {
  if ((env['SEARCH_BY_MEANING'] ?? '').trim().toLowerCase() === 'off') return null;
  const baseURL = (env['LLM_BASE_URL'] ?? '').trim().replace(/\/+$/, '');
  const apiKey = (env['LLM_API_KEY'] ?? '').trim();
  let host = '';
  try { host = new URL(baseURL).host.toLowerCase(); } catch { return null; }
  if (host !== 'api.openai.com' || apiKey.length < 16 || apiKey.includes('CHANGE_ME')) return null;
  return openAiEmbeddings({ apiKey, baseUrl: baseURL });
}

// The installation's provider, set once at boot (src/main.ts) and read by every retriever. Tests set their own.
let installed: EmbeddingProvider = noEmbeddings;
export function installEmbeddings(p: EmbeddingProvider | null): void { installed = p ?? noEmbeddings; }
export function installedEmbeddings(): EmbeddingProvider { return installed; }
