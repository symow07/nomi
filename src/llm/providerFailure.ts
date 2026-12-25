/** Retry transient failures. A billing refusal needs operator action and immediate handoff.
 * Classify only known provider error shapes to avoid treating an ordinary rate limit as exhausted credit. */

export type ProviderFailure =
  /** The provider refuses for money. `words` are its own (cut, for the operator only). */
  | { readonly kind: 'billing'; readonly status: number | null; readonly words: string }
  /** No answer in time, or the connection was cut: worth the queue's retry. */
  | { readonly kind: 'timeout' }
  /** 529, 503, or Anthropic's `overloaded_error`. */
  | { readonly kind: 'overloaded'; readonly status: number | null }
  /** A rate limit that clears by itself (a spend cap is billing, above). */
  | { readonly kind: 'rate_limited'; readonly status: number }
  /** 401 / 403: the key is wrong or revoked — the operator's, but not money. */
  | { readonly kind: 'auth'; readonly status: number }
  /** Any other 5xx. */
  | { readonly kind: 'server'; readonly status: number }
  /** Anything else: an invalid request, an unknown shape, a plain exception. */
  | { readonly kind: 'other'; readonly status: number | null };

/** The provider's own words are kept this long at most, for the operator's alert. */
export const PROVIDER_WORDS_MAX = 200;

type Obj = { readonly [k: string]: unknown };
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null;
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The error object inside a body: Anthropic's `{type:'error', error:{…}}` and DeepSeek's `{error:{…}}` alike. */
function errorOf(body: unknown): Obj | null {
  if (!isObj(body)) return null;
  const e = body['error'];
  return isObj(e) ? e : null;
}

/** Every string the provider said about it: the message, its type and code, the details' code. */
function wordsOf(body: unknown, fallback = ''): { readonly message: string; readonly type: string; readonly code: string; readonly detailCode: string } {
  const e = errorOf(body);
  const details = e && isObj(e['details']) ? e['details'] : null;
  return {
    message: str(e?.['message']) || (typeof body === 'string' ? body : '') || fallback,
    type: str(e?.['type']),
    code: str(e?.['code']),
    detailCode: str(details?.['error_code']),
  };
}

const INSUFFICIENT_BALANCE = /insufficient[ _-]?balance/i;
const CREDIT_TOO_LOW = /credit balance is too low/i;
const SPEND_LIMIT_SET = /^you have reached your specified (workspace )?api usage limits/i;

/** One line, no control characters, cut: what the operator reads in an alert. */
export function providerWords(s: string): string {
  // eslint-disable-next-line no-control-regex
  const one = s.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return one.length > PROVIDER_WORDS_MAX ? `${one.slice(0, PROVIDER_WORDS_MAX - 1)}…` : one;
}

/** A response the provider sent: its status and its parsed body (or text). */
export function classifyProviderResponse(status: number, body: unknown): ProviderFailure | null {
  if (status >= 200 && status < 300) return null;
  const w = wordsOf(body);
  const said = providerWords(w.message || w.code || w.type || `HTTP ${status}`);
  const billing =
    status === 402
    || w.type === 'billing_error'
    || INSUFFICIENT_BALANCE.test(w.message) || INSUFFICIENT_BALANCE.test(w.code)
    || CREDIT_TOO_LOW.test(w.message)
    || (status === 400 && SPEND_LIMIT_SET.test(w.message.trim()))
    || w.detailCode === 'enforced_spend_limit_reached'
    || w.code === 'insufficient_quota' || w.type === 'insufficient_quota';
  if (billing) return { kind: 'billing', status, words: said };
  if (status === 529 || status === 503 || w.type === 'overloaded_error') return { kind: 'overloaded', status };
  if (status === 429) return { kind: 'rate_limited', status };
  if (status === 401 || status === 403) return { kind: 'auth', status };
  if (status === 408 || status === 504 || w.type === 'timeout_error') return { kind: 'timeout' };
  if (status >= 500) return { kind: 'server', status };
  return { kind: 'other', status };
}

/** What a timeout looks like once thrown: the SDK's own, an abort, or the platform's. */
function isTimeoutLike(e: Obj): boolean {
  const name = str(e['name']) || str((e as { constructor?: { name?: unknown } }).constructor?.name);
  const message = str(e['message']);
  return name === 'APIConnectionTimeoutError' || name === 'AbortError' || name === 'TimeoutError'
    || /timed? ?out/i.test(message);
}

/** A thrown error, whatever threw it: the SDK's APIError (status, parsed body, message), a connection error, or
 * anything else. */
/**
 * WHAT THE PROVIDER SAID WHEN IT REFUSED OUR REQUEST. The fallback answered every check with a bare
 * HTTP 400 from 2026-10-27 on, and the log kept only "http_400": nobody could tell which field it refused. Its own
 * words, cut, one line, for the operator's log only. A provider's error message names the field, never the key.
 */
export function providerSaid(e: unknown): string {
  if (!isObj(e)) return '';
  const { message, type } = wordsOf(e['error'], str(e['message']));
  return providerWords([type, message].filter(Boolean).join(': '));
}

export function classifyProviderFailure(e: unknown): ProviderFailure {
  if (!isObj(e)) return { kind: 'other', status: null };
  const status = typeof e['status'] === 'number' ? e['status'] : null;
  if (status !== null) {
    // The SDK keeps the parsed body as `error`; a body that was not JSON is its message.
    const body = errorOf(e['error']) ? e['error'] : str(e['message']);
    return classifyProviderResponse(status, body) ?? { kind: 'other', status };
  }
  if (isTimeoutLike(e)) return { kind: 'timeout' };
  const cause = e['cause'];
  if (isObj(cause) && isTimeoutLike(cause)) return { kind: 'timeout' };
  // A connection error carries no status; its words may still be a billing refusal (a proxy's).
  const message = str(e['message']);
  if (INSUFFICIENT_BALANCE.test(message) || CREDIT_TOO_LOW.test(message)) {
    return { kind: 'billing', status: null, words: providerWords(message) };
  }
  return { kind: 'other', status: null };
}
