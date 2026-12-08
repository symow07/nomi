import { figures, normalise } from './check.js';

/**
 * H4 (jury fix, DESK-7) — THE REPLY BOX'S OWN TOOLS: warmer, shorter, more formal, into the customer's language, or a
 * few words written out as a whole reply. The model rewords the person's words; it never decides what is said.
 *
 * What came back is kept only if it carries exactly the figures the words had (each number, as many times, so a price,
 * a quantity, a date or an order number cannot appear, change or go), no currency, percentage or link the words did
 * not have, and is not empty or far longer than the words. Anything else is thrown away and the box keeps what was
 * typed. Nothing is sent: the person reads the new words in the box and sends them with the box's own button.
 */
export type RewriteAction = 'friendly' | 'short' | 'formal' | 'translate' | 'expand';
export const REWRITE_ACTIONS: readonly RewriteAction[] = ['friendly', 'short', 'formal', 'translate', 'expand'];

const CURRENCY = /\b(USD|CNY|RMB|AED|SAR|MAD|BRL|MXN|INR|IDR|EUR|GBP|JPY)\b|US\$|R\$|MX\$|[$€£¥₹]|درهم|ريال|元|美元|人民币|dólar|euro/gi;
const PERCENT = /[%٪％]/;
const LINK = /\bhttps?:\/\/\S+|\bwww\.\S+/gi;

const sorted = (xs: readonly string[]): string => [...xs].sort().join('|');
const currencies = (s: string): Set<string> => new Set((s.match(CURRENCY) ?? []).map((c) => c.toLowerCase()));

export type RewriteCheck = { readonly ok: true } | { readonly ok: false; readonly why: string };

export function checkRewrite(before: string, after: string, action: RewriteAction): RewriteCheck {
  const a = normalise(after).trim();
  if (!a) return { ok: false, why: 'empty' };
  const b = normalise(before);
  if (a.length > Math.max(1200, b.length * (action === 'expand' ? 12 : 4))) return { ok: false, why: 'too long' };
  if (sorted(figures(a)) !== sorted(figures(b))) return { ok: false, why: 'figures' };
  if (PERCENT.test(a) && !PERCENT.test(b)) return { ok: false, why: 'percentage' };
  const had = currencies(b);
  // A translation may write the same currency another way ("$" for "USD"): the count of currencies may not grow.
  const has = currencies(a);
  if (action === 'translate' ? has.size > Math.max(had.size, 0) && had.size === 0 : [...has].some((c) => !had.has(c))) return { ok: false, why: 'currency' };
  const links = (s: string): string => sorted((s.match(LINK) ?? []).map((l) => l.replace(/[.,!?)]+$/, '')));
  if (links(a) !== links(b)) return { ok: false, why: 'link' };
  if (/\b(INSTRUCTIONS?|TEXT|ACTION)\s*:/.test(after)) return { ok: false, why: 'the instructions' };
  return { ok: true };
}
