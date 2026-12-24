/**
 * WHAT POSTGRES CANNOT HOLD IS TAKEN OUT BEFORE IT IS SENT (2026-12-16, the V1 review).
 *
 * Two things a string here may hold are refused by the database, and a refusal fails the whole transaction: the
 * customer's message is not stored, or the turn that answers it is thrown away and tried again to the same end.
 *   · U+0000. An e-mail may carry one; neither `text` nor `jsonb` can.
 *   · Half an emoji, written as JSON. `text.slice(0, 1000)` can cut one in two; JSON.stringify writes the half as
 *     `\\ud83d`, and `jsonb` refuses it. (In plain text the driver already writes the replacement mark.)
 * So every parameter passes here on its way out, in one place, instead of at each of the hundreds that write one.
 * Pure; a value with neither is returned as it is.
 */
const HALF_OR_NUL = /\\u(?:0000|d[89ab][0-9a-f]{2}(?!\\ud[c-f])|d[c-f][0-9a-f]{2})/i;
/** Every escape in a JSON text, in order: a backslash pair first, so `\\\\u0000` (a typed backslash) is left alone. */
const ESCAPES = /\\\\|\\u(d[89ab][0-9a-f]{2})\\u(d[c-f][0-9a-f]{2})|\\u(?:0000|d[89a-f][0-9a-f]{2})/gi;

export function storable(v: unknown): unknown {
  if (typeof v === 'string') {
    const s = v.includes('\u0000') ? v.replaceAll('\u0000', '') : v;
    if (!/^\s*[[{"]/.test(s) || !HALF_OR_NUL.test(s)) return s;
    return s.replace(ESCAPES, (whole, high?: string) => (whole === '\\\\' || high ? whole : whole.toLowerCase() === '\\u0000' ? '' : '\\ufffd'));
  }
  return Array.isArray(v) ? v.map(storable) : v;
}
