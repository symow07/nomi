/**
 * COUNTRY PACKS FOR THE BOOKS (Block 2 PR 1; 0225; the owner's decision of 2026-11-06 that all three are built).
 *
 * One page under Books settings asks the country once; choosing it loads the pack: a chart of accounts template
 * (0190's CGNC for Morocco; Nomi's own plain charts for the United Kingdom and the United States), the tax codes the
 * country's invoices carry, the identifier its books carry, and how long its records are kept. What is here is the
 * definition — pure, so a test reads it as the page does; `src/db/booksCountry.ts` writes it.
 *
 *   · Morocco — the CGNC chart (`cgnc-normal`); TVA collected on 4455 (Etat, T.V.A. facturée) at 20, 14, 10 and 7 %,
 *     the same four deductible on 34552 (T.V.A. récupérable sur les charges), and an exempt code; the ICE, IF and RC
 *     on the profile (0206); months by default (D10, Avis 24's periods); ten years (0172).
 *   · United Kingdom — `uk-plain`; VAT collected on 2100 (VAT control) at 20 and 5 %, a zero rate (collected, 0 — not
 *     exempt: a zero-rated sale is still a VAT sale), and an exempt code; the same three rates on purchases (0266),
 *     deductible on the same 2100; the seller's VAT number (0266); the Companies House number by R3's rule
 *     (src/core/books/registry.ts); six years (0218).
 *   · United States — `us-plain`; no VAT; sales tax as a rate per state the owner types (`ST_<STATE>`, collected on
 *     2100, Sales tax payable); the EIN; seven years (0225, Nomi's own choice).
 *
 * France, Spain and China are not built (RESEARCHED, docs/product/PHASE-5.md §1b): the page names the three it keeps books
 * for. Nothing here files anything with any authority.
 */
export type BooksCountry = 'MA' | 'GB' | 'US';
/**
 * Jury fix I1 (0266, BOOKS-4) — when tax is due: on the invoice (the accrual or "débits" basis) or when the money comes in
 * (the cash or "encaissement" basis). Morocco's default is cash (CGI art. 95); the UK and US packs count on the invoice.
 */
export type TaxBasis = 'cash' | 'invoice';
export const defaultTaxBasis = (country: string | null): TaxBasis => (country === 'MA' ? 'cash' : 'invoice');
export const isTaxBasis = (v: unknown): v is TaxBasis => v === 'cash' || v === 'invoice';
/** The UK VAT registration number as HMRC writes it: "GB" and 9 or 12 digits (or GD/HA and 3); spaces and case forgiven. */
export const vatNumberOf = (raw: string): string | null => {
  const s = raw.replace(/[\s.-]/g, '').toUpperCase();
  const v = /^\d{9}$|^\d{12}$/.test(s) ? `GB${s}` : s;
  return /^GB(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/.test(v) ? v : null;
};
export const BOOKS_COUNTRIES: readonly BooksCountry[] = ['MA', 'GB', 'US'];
export const isBooksCountry = (c: string | null | undefined): c is BooksCountry => c === 'MA' || c === 'GB' || c === 'US';

export type PackTaxCode = {
  readonly code: string;
  readonly label: string;
  /** A percentage, exact, as `tax_codes.rate` keeps it. */
  readonly rate: string;
  readonly kind: 'collected' | 'deductible' | 'exempt';
  /** The account's code in the pack's chart; none for an exempt code. */
  readonly account: string | null;
};

export type CountryPack = {
  readonly country: BooksCountry;
  readonly chart: 'cgnc-normal' | 'uk-plain' | 'us-plain';
  /** The accounts Nomi drafts with when the owner has not chosen (`books_settings`), by code in the pack's chart. */
  readonly drafts: { readonly salesJournal: string; readonly receivable: string; readonly sales: string; readonly fxLoss: string; readonly fxGain: string };
  readonly periodDefault: 'month' | 'quarter';
  readonly taxCodes: readonly PackTaxCode[];
  /** The account a state's sales tax is collected on; the US only. */
  readonly salesTaxAccount: string | null;
  /** Which identifier the pack asks for: Morocco's three live on the profile (0206). */
  readonly identifier: 'morocco' | 'company_number' | 'ein';
  readonly retentionYears: number;
};

const tva = (rate: string): PackTaxCode[] => [
  { code: `TVA${rate}`, label: `TVA ${rate} % facturée`, rate, kind: 'collected', account: '4455' },
  { code: `TVA${rate}_D`, label: `TVA ${rate} % récupérable sur les charges`, rate, kind: 'deductible', account: '34552' },
];

export const COUNTRY_PACKS: Readonly<Record<BooksCountry, CountryPack>> = {
  MA: {
    country: 'MA', chart: 'cgnc-normal', periodDefault: 'month', identifier: 'morocco', retentionYears: 10, salesTaxAccount: null,
    drafts: { salesJournal: 'VE', receivable: '3421', sales: '7111', fxLoss: '6331', fxGain: '7331' },
    taxCodes: [...tva('20'), ...tva('14'), ...tva('10'), ...tva('7'), { code: 'EXO', label: 'Exonéré de TVA', rate: '0', kind: 'exempt', account: null }],
  },
  GB: {
    country: 'GB', chart: 'uk-plain', periodDefault: 'month', identifier: 'company_number', retentionYears: 6, salesTaxAccount: null,
    drafts: { salesJournal: 'SJ', receivable: '1100', sales: '4000', fxLoss: '7900', fxGain: '4900' },
    taxCodes: [
      { code: 'VAT20', label: 'VAT standard rate 20%', rate: '20', kind: 'collected', account: '2100' },
      { code: 'VAT5', label: 'VAT reduced rate 5%', rate: '5', kind: 'collected', account: '2100' },
      { code: 'VAT0', label: 'VAT zero rate', rate: '0', kind: 'collected', account: '2100' },
      { code: 'EXEMPT', label: 'VAT exempt', rate: '0', kind: 'exempt', account: null },
      // Jury fix I1 (0266, BOOKS-1): VAT on purchases, on the same VAT control account, so a bill's VAT is reclaimed.
      { code: 'VAT20_D', label: 'VAT 20% on purchases', rate: '20', kind: 'deductible', account: '2100' },
      { code: 'VAT5_D', label: 'VAT 5% on purchases', rate: '5', kind: 'deductible', account: '2100' },
      { code: 'VAT0_D', label: 'VAT zero rate on purchases', rate: '0', kind: 'deductible', account: '2100' },
    ],
  },
  US: {
    country: 'US', chart: 'us-plain', periodDefault: 'month', identifier: 'ein', retentionYears: 7, salesTaxAccount: '2100',
    drafts: { salesJournal: 'SJ', receivable: '1100', sales: '4000', fxLoss: '7900', fxGain: '4900' },
    taxCodes: [],
  },
};

/**
 * Jury fix I2 (BOOKS-5) — the sales tax a confirmed order's invoice is drafted with: the standard rate where the
 * country has one (Morocco TVA 20 %, the UK's VAT 20 %). The United States has none of its own — a sale's tax is the
 * state's where it ships — so an order there is drafted with the one state rate the owner keeps, or none.
 */
export const defaultSalesTaxCode = (country: string | null): string | null => (country === 'MA' ? 'TVA20' : country === 'GB' ? 'VAT20' : null);
/** Whether a price agreed with a customer already holds the tax: VAT and TVA are in the price; US sales tax is added at the till. */
export const pricesHoldTax = (country: string | null): boolean => country !== 'US';

/** The EIN as it is kept: nine digits typed any way ("12 3456789", "123456789") become 00-0000000; anything else as typed. */
export const einAsTyped = (raw: string): string => {
  const digits = raw.replace(/[\s-]/g, '');
  return /^\d{9}$/.test(digits) ? `${digits.slice(0, 2)}-${digits.slice(2)}` : raw.trim();
};
export const isEin = (s: string): boolean => /^\d{2}-\d{7}$/.test(s);

/** The fifty states and the District of Columbia, as the USPS abbreviates them. */
export const US_STATES: readonly string[] = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'DC', 'FL', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY',
];
export const usStateOf = (raw: string): string | null => {
  const s = raw.trim().toUpperCase();
  return US_STATES.includes(s) ? s : null;
};
/** One tax code per state: `ST_` and the state. */
export const stateTaxCode = (state: string): string => `ST_${state}`;
export const stateOfTaxCode = (code: string): string | null => (/^ST_([A-Z]{2})$/.exec(code)?.[1] ?? null);
/**
 * Jury fix I1 (BOOKS-3) — a local rate (a county, a city, a district) is one more code on the same account, `LT_`, the
 * state and a number: the owner names the place; Nomi never looks a rate up.
 */
export const localTaxCode = (state: string, n: number): string => `LT_${state}${n}`;
export const stateOfLocalTaxCode = (code: string): string | null => (/^LT_([A-Z]{2})\d{1,3}$/.exec(code)?.[1] ?? null);
/** The states' names, as the USPS lists them (proper nouns, the same in every language the owner reads). */
export const US_STATE_NAMES: Readonly<Record<string, string>> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
  NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
  PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah',
  VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
};

/** A sales-tax rate as typed: a percentage from 0 to 100 with at most four decimals, kept exact ("8.25"). */
export const taxRateOf = (raw: string): string | null => {
  const s = raw.trim().replace(/%$/, '').trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(s)) return null;
  const n = Number(s);
  if (!(n >= 0 && n <= 100)) return null;
  // at most four decimals, so the number's own text is the exact figure ("8.25", "10", "0.5")
  return String(n);
};
