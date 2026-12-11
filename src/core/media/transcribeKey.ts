/**
 * Rule 166 — which key turns voice messages into text, and at which address.
 *
 * `TRANSCRIBE_API_KEY` (with `TRANSCRIBE_BASE_URL`, OpenAI's API when unset) when the operator set one. Otherwise,
 * when the model that writes the replies is OpenAI's own API (`LLM_BASE_URL` at api.openai.com, with `LLM_API_KEY`),
 * the same key: the voice message goes to the company that already reads every typed one, so no new processor is
 * added — the same reasoning as the meanings for search (`llm/embed.ts`). Any other provider and no key of its own:
 * none, and a voice message is handed to a person, named.
 *
 * Pure: the environment is an argument. The worker builds the transcriber from it, and the privacy page names the
 * transcriber from it, so the two always agree.
 */
export type TranscribeKey = { readonly apiKey: string; readonly baseUrl: string | null };

export function transcribeKeyFrom(env: Readonly<Record<string, string | undefined>>): TranscribeKey | null {
  const own = (env['TRANSCRIBE_API_KEY'] ?? '').trim();
  if (own) return { apiKey: own, baseUrl: (env['TRANSCRIBE_BASE_URL'] ?? '').trim() || null };
  const baseURL = (env['LLM_BASE_URL'] ?? '').trim().replace(/\/+$/, '');
  const apiKey = (env['LLM_API_KEY'] ?? '').trim();
  let host = '';
  try { host = new URL(baseURL).host.toLowerCase(); } catch { return null; }
  if (host !== 'api.openai.com' || apiKey.length < 16 || apiKey.includes('CHANGE_ME')) return null;
  return { apiKey, baseUrl: baseURL };
}
