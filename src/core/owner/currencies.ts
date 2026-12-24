import { canonicalCountry } from './business.js';
import type { Locale } from './i18n/locale.js';
import { type Currency, CURRENCIES, parseCurrency } from '../types/money.js';
import { numberFormat } from './intl.js';

const OWN: Readonly<Record<string, Currency>> = {
  US: 'USD', PR: 'USD', GU: 'USD', VI: 'USD', AS: 'USD', MP: 'USD', UM: 'USD', EC: 'USD', SV: 'USD', PA: 'USD',
  TL: 'USD', FM: 'USD', MH: 'USD', PW: 'USD', BQ: 'USD', TC: 'USD', VG: 'USD', IO: 'USD',
  CN: 'CNY', AE: 'AED', SA: 'SAR', BR: 'BRL', MX: 'MXN', IN: 'INR', ID: 'IDR',
  // A1 (0168) — Morocco; the twenty countries of the euro area and the six others whose money it is; the pound's.
  MA: 'MAD',
  AT: 'EUR', BE: 'EUR', HR: 'EUR', CY: 'EUR', EE: 'EUR', FI: 'EUR', FR: 'EUR', DE: 'EUR', GR: 'EUR', IE: 'EUR',
  IT: 'EUR', LV: 'EUR', LT: 'EUR', LU: 'EUR', MT: 'EUR', NL: 'EUR', PT: 'EUR', SK: 'EUR', SI: 'EUR', ES: 'EUR',
  AD: 'EUR', MC: 'EUR', SM: 'EUR', VA: 'EUR', ME: 'EUR', XK: 'EUR',
  GB: 'GBP', GG: 'GBP', JE: 'GBP', IM: 'GBP',
};

/** The currency a country's own shops count in, when it is on the list; null otherwise. */
export const currencyOfCountry = (country: string | null | undefined): Currency | null =>
  country ? OWN[canonicalCountry(country.trim().toUpperCase())] ?? null : null;

/** The currency a sign-up gives a workspace: the country's own, or the one the owner picked from the list when the
 * country's money is not on it; null when the owner must still be asked. */
export function currencyForSignup(country: string, picked: string | null | undefined): Currency | null {
  return currencyOfCountry(country) ?? (picked ? parseCurrency(picked.trim().toUpperCase()) : null);
}

/** Does sign-up ask this country which currency? Only when its own is not on the list. */
export const asksCurrency = (country: string | null | undefined): boolean =>
  !!country?.trim() && currencyOfCountry(country) === null;

const INTL_TAG: Record<Locale, string> = { en: 'en-US', zh: 'zh-CN', ar: 'ar', es: 'es', fr: 'fr' };

/** "UAE dirham (AED)" / "阿联酋迪拉姆 (AED)" / «درهم إماراتي (AED)» — the name in the owner's language, then the code. */
export function currencyLabel(locale: Locale, c: Currency): string {
  let name = '';
  try {
    name = new Intl.DisplayNames([INTL_TAG[locale]], { type: 'currency' }).of(c) ?? '';
  } catch {
    name = '';
  }
  return name && name !== c ? `${name} (${c})` : c;
}

/**
 * The warmth run (w4-settings-b-outreach-11) — the currency inside a sentence:
 * "in US dollars (USD)", «en dólares estadounidenses (USD)», «en dollars des
 * États-Unis (USD)» — the name as a sentence says it (the plural, in its own
 * case), where `currencyLabel` is the name a list shows ("US Dollar (USD)").
 * Chinese and Arabic name it the one way (the Arabic lines say it as a label).
 */
export function currencyInLine(locale: Locale, c: Currency): string {
  if (locale === 'zh' || locale === 'ar') return currencyLabel(locale, c);
  let name = '';
  try {
    name = numberFormat(INTL_TAG[locale], { style: 'currency', currency: c, currencyDisplay: 'name' })
      .formatToParts(2).filter((p) => p.type === 'currency').map((p) => p.value).join('').trim();
  } catch {
    name = '';
  }
  return name && name !== c ? `${name} (${c})` : currencyLabel(locale, c);
}

/** The list, in its own order, for a select. */
export const CURRENCY_CHOICES: readonly Currency[] = CURRENCIES;
