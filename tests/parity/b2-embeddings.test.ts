import { describe, it, expect } from 'vitest';
import { embeddingsFrom, openAiEmbeddings, unit, MEANING_DIMENSIONS, MEANING_MODEL } from '../../src/llm/embed.js';
import { metered, takeNotes } from '../../src/llm/meter.js';

/**
 * Jury fix B2 (0268) — the meanings' adapter: what it asks, what it keeps, and when it is there at all (the owner's
 * Q-B2: only the provider already answering, when that is OpenAI itself).
 */

const vec = (seed: number) => Array.from({ length: MEANING_DIMENSIONS }, (_, i) => ((i * 7 + seed) % 11) - 5);

const okFetch = (seen: { url?: string; body?: Record<string, unknown>; auth?: string }) => (async (url: string, init: RequestInit) => {
  seen.url = url;
  seen.body = JSON.parse(String(init.body)) as Record<string, unknown>;
  seen.auth = (init.headers as Record<string, string>)['Authorization'] ?? '';
  const input = seen.body['input'] as string[];
  return new Response(JSON.stringify({
    // Out of order on purpose: the index decides.
    data: input.map((_, i) => ({ index: i, embedding: vec(i) })).reverse(),
    usage: { prompt_tokens: 42 },
  }), { status: 200 });
}) as unknown as typeof fetch;

describe('B2 · the meanings adapter', () => {
  it('asks the fixed model at 1024, keeps the order, makes each unit length, and notes the call as "search"', async () => {
    const seen: { url?: string; body?: Record<string, unknown>; auth?: string } = {};
    const p = openAiEmbeddings({ apiKey: 'sk-test-0123456789abcdef', fetchImpl: okFetch(seen) });
    const { m, notes } = await metered(async () => ({ m: await p.embedMany(['lipstick', 'rouge à lèvres']), notes: takeNotes() }));
    expect(seen.url).toBe('https://api.openai.com/v1/embeddings');
    expect(seen.body).toMatchObject({ model: MEANING_MODEL, dimensions: 1024, input: ['lipstick', 'rouge à lèvres'] });
    expect(seen.auth).toBe('Bearer sk-test-0123456789abcdef');
    expect(m!.vectors).toHaveLength(2);
    expect(m!.vectors[1]).toEqual(unit(vec(1)));
    for (const v of m!.vectors) expect(Math.abs(Math.hypot(...v) - 1)).toBeLessThan(1e-9);
    expect(m!.inputTokens).toBe(42);
    expect(notes).toEqual([{ kind: 'search', model: MEANING_MODEL, calls: 1, inputTokens: 42, cachedInputTokens: 0, outputTokens: 0 }]);
  });

  it('a refusal, a failure or a wrong-sized answer is null (names alone), and is not noted as paid', async () => {
    const refusing = openAiEmbeddings({ apiKey: 'sk-test-0123456789abcdef', fetchImpl: (async () => new Response('{"error":"quota"}', { status: 429 })) as unknown as typeof fetch });
    const throwing = openAiEmbeddings({ apiKey: 'sk-test-0123456789abcdef', fetchImpl: (async () => { throw new TypeError('network'); }) as unknown as typeof fetch });
    const short = openAiEmbeddings({ apiKey: 'sk-test-0123456789abcdef', fetchImpl: (async () => new Response(JSON.stringify({ data: [{ index: 0, embedding: [1, 2, 3] }] }), { status: 200 })) as unknown as typeof fetch });
    const r = await metered(async () => ({
      a: await refusing.embedMany(['x']), b: await throwing.embedMany(['x']), c: await short.embedMany(['x']), notes: takeNotes(),
    }));
    expect([r.a, r.b, r.c]).toEqual([null, null, null]);
    expect(r.notes).toEqual([]);
  });

  it('is there only when the provider answering is OpenAI itself, and can be switched off', () => {
    const key = 'sk-test-0123456789abcdef';
    expect(embeddingsFrom({ LLM_BASE_URL: 'https://api.openai.com/v1', LLM_API_KEY: key, LLM_MODEL: 'gpt-6-luna' })).not.toBeNull();
    expect(embeddingsFrom({ LLM_BASE_URL: 'https://api.openai.com/v1', LLM_API_KEY: key, SEARCH_BY_MEANING: 'off' })).toBeNull();
    expect(embeddingsFrom({ LLM_BASE_URL: 'https://api.deepseek.com', LLM_API_KEY: key })).toBeNull();
    expect(embeddingsFrom({ ANTHROPIC_API_KEY: key })).toBeNull();
    expect(embeddingsFrom({ LLM_BASE_URL: 'https://api.openai.com/v1', LLM_API_KEY: 'CHANGE_ME_CHANGE_ME' })).toBeNull();
  });
});
