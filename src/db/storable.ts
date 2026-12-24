/** WHAT POSTGRES CANNOT HOLD IS TAKEN OUT BEFORE IT IS SENT (2026-12-16, the V1 review). */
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
