import { DISCLOSURE_LOCALES, DISCLOSURE_NATIVE_REVIEW } from '../../core/conversation/disclosure.js';
import type { SitePricing } from '../../db/billing.js';
import { numberFormat } from '../../core/owner/intl.js';

/**
 * The site's facts, shared by every page (Home in `site.ts`, the others in `pages.ts`): the example sale, the price as
 * the operator's plan row says it, the languages a reply may go out in alone, and how a workspace starts.
 */

/** The example sale, the same on every object of the page and in the demo shop (`tools/site-demo.ts`). */
export const SITE_SALE = { asked: 50, lowest: 56, offered: 63, list: 70, qty: 2, total: 126 } as const;

/** A whole price without its cents ("$49"), a price with cents as it is ("$49.50"). */
export function sitePrice(amountMinor: number, currency: string): string {
  const cur = currency.toUpperCase();
  const digits = numberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits ?? 2;
  const value = amountMinor / 10 ** digits;
  return numberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: Number.isInteger(value) ? 0 : digits })
    .format(value);
}

const LANGUAGE_NAME: Record<(typeof DISCLOSURE_LOCALES)[number], string> = {
  en: 'English', zh: 'Chinese', ar: 'Arabic', es: 'Spanish', fr: 'French', pt: 'Portuguese',
};
/** The languages a reply may go out in without the owner's tap: those whose disclosure a native reader signed off. */
export const languagesAlone = (): string[] => DISCLOSURE_LOCALES.filter((l) => DISCLOSURE_NATIVE_REVIEW[l]).map((l) => LANGUAGE_NAME[l]);
export const listed = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** How a workspace starts, as it is today: the steps are the app's, in its order, and the line about the trial. */
export function startOf(v: { readonly signUp?: string | null; readonly pricing?: SitePricing | null }): { readonly steps: readonly string[]; readonly line: string } {
  const days = v.pricing?.trialDays ?? null;
  const card = v.pricing?.cardFirst === true;
  return {
    steps: [
      ...(v.signUp ? [] : ['Request an invitation here. We answer within one working day.']),
      'Create your account and accept the terms.',
      ...(card ? ['Save a card.'] : []),
      'Connect your first channel.',
    ],
    line: days
      ? `The ${days} days start when your first channel can reach your customers, and nothing is charged before they end.`
      : 'Nothing is charged before your first channel can reach your customers.',
  };
}

