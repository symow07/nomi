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
 *   · France (rule 200, 0289) — `fr-pcg`, the Plan comptable général's own numbers (ANC, as in force from 2025: 656/756
 *     for exchange differences on trade debts); TVA collected on 44571 at 20, 10, 5.5 and 2.1 %, the same four
 *     deductible on 44566; exempt codes that print the words the law asks for (franchise en base, art. 293 B du CGI;
 *     intra-EU goods, art. 262 ter I; reverse charge, "Autoliquidation"); the SIREN and the TVA number; due on the
 *     invoice by default (goods), or on payment (services) by the owner's choice; ten years (Code de commerce L123-22).
 *   · Spain (rule 200, 0289) — `es-pgc-pymes`, the PGC de PYMES' own numbers (RD 1515/2007); IVA repercutido on 477 at
 *     21, 10 and 4 %, soportado on 472; IVA with the recargo de equivalencia (5.2, 1.4, 0.5 % on top) in one code each, for a
 *     retailer in that scheme, on 477; exempt and inversión del sujeto pasivo; the NIF and the VAT number (ES and the NIF); on the
 *     invoice (devengo) by default, or on payment (régimen especial del criterio de caja) by the owner's choice; ten
 *     years (the table's, 0218).
 *   · China (rule 200, 0289) — `cn-small`, the 小企业会计准则 (2011) chart's own numbers, with 应交增值税 split under
 *     2221 into output (销项), input (进项) and the small-scale levy (简易计税); VAT under the VAT Law in force from
 *     2026-01-01 at 13, 9, 6 and 0 % and the small-scale 1 % (to 2027-12-31) and 3 %; the 统一社会信用代码 (GB 32100-2015,
 *     its check character published there, so checked); on the invoice; thirty years (会计档案管理办法, 2015, art. 14).
 *
 * WHAT NO PACK DOES (said on the page, `books.pack.limits.<country>`): Nomi files nothing with any authority; it is no
 * French plateforme agréée and sends no e-invoice or e-report; it is no certified French cash-receipts software; it is
 * no Spanish VERI*FACTU or SII system; it issues no Chinese fapiao. The books are kept; the legal invoice, where a law
 * says it must come from such a system, is made there.
 */
export type BooksCountry = 'MA' | 'GB' | 'US' | 'FR' | 'ES' | 'CN';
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
/** Rule 200 — where the owner chooses when tax is due: Morocco (encaissement / débits), France (services on payment,
 * goods on the invoice, an option for débits) and Spain (devengo, or the régimen especial del criterio de caja). */
export const taxBasisChosen = (country: string | null): boolean => country === 'MA' || country === 'FR' || country === 'ES';
/**
 * Rule 200 — the seller's own EU VAT number, France or Spain: the country's two letters and its digits, spaces and
 * dots forgiven. France: FR, a two-character key, the nine-digit SIREN (the key is never computed). Spain: ES and the
 * nine-character NIF. Tied to the identifier where both are given: a French number ends with the SIREN, a Spanish one
 * is ES and the NIF (R3's rule, `checkRegistry`).
 */
export const euVatNumberOf = (country: 'FR' | 'ES', raw: string): string | null => {
  const s = raw.replace(/[\s.-]/g, '').toUpperCase();
  const v = s.startsWith(country) ? s : `${country}${s}`;
  return (country === 'FR' ? /^FR[0-9A-HJ-NP-Z]{2}\d{9}$/ : /^ES[0-9A-Z]{9}$/).test(v) ? v : null;
};

/**
 * Rule 200 — China's 统一社会信用代码 (unified social credit code), GB 32100-2015: eighteen characters from the
 * standard's thirty-one (digits and capitals without I, O, Z, S, V), the last a check character the standard itself
 * defines (weights 3^i mod 31; 31 − sum mod 31). Published, so checked: a typo is refused, not warned.
 */
const USCC_CHARS = '0123456789ABCDEFGHJKLMNPQRTUWXY';
const USCC_WEIGHTS = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28] as const;
export const usccOf = (raw: string): string | null => {
  const s = raw.replace(/[\s-]/g, '').toUpperCase();
  if (s.length !== 18 || [...s].some((c) => !USCC_CHARS.includes(c))) return null;
  const sum = USCC_WEIGHTS.reduce((t, w, i) => t + USCC_CHARS.indexOf(s[i]!) * w, 0);
  const c = (31 - (sum % 31)) % 31;
  return USCC_CHARS[c] === s[17] ? s : null;
};

export const BOOKS_COUNTRIES: readonly BooksCountry[] = ['MA', 'GB', 'US', 'FR', 'ES', 'CN'];
export const isBooksCountry = (c: string | null | undefined): c is BooksCountry => (BOOKS_COUNTRIES as readonly string[]).includes(c ?? '');

export type PackTaxCode = {
  readonly code: string;
  readonly label: string;
  /** A percentage, exact, as `tax_codes.rate` keeps it. */
  readonly rate: string;
  readonly kind: 'collected' | 'deductible' | 'exempt';
  /** The account's code in the pack's chart; none for an exempt code. */
  readonly account: string | null;
  /** The first day the code no longer holds (exclusive, as `tax_codes.valid_to`); none while the law sets no end. */
  readonly validTo?: string;
};

export type CountryPack = {
  readonly country: BooksCountry;
  readonly chart: 'cgnc-normal' | 'uk-plain' | 'us-plain' | 'fr-pcg' | 'es-pgc-pymes' | 'cn-small';
  /** The accounts Nomi drafts with when the owner has not chosen (`books_settings`), by code in the pack's chart. */
  readonly drafts: { readonly salesJournal: string; readonly receivable: string; readonly sales: string; readonly fxLoss: string; readonly fxGain: string };
  readonly periodDefault: 'month' | 'quarter';
  readonly taxCodes: readonly PackTaxCode[];
  /** The account a state's sales tax is collected on; the US only. */
  readonly salesTaxAccount: string | null;
  /**
   * Which identifier the pack asks for: Morocco's three live on the profile (0206); the others are kept in
   * `businesses.company_number` (the UK's company number, France's SIREN, Spain's NIF, China's 统一社会信用代码) or
   * `businesses.ein`, and France's and Spain's VAT number in `businesses.vat_number` as the UK's is.
   */
  readonly identifier: 'morocco' | 'company_number' | 'ein' | 'siren' | 'nif' | 'uscc';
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
  FR: {
    country: 'FR', chart: 'fr-pcg', periodDefault: 'month', identifier: 'siren', retentionYears: 10, salesTaxAccount: null,
    // 707 ventes de marchandises (a shop sells goods); 656/756, the PCG's exchange differences on trade debts since 2025
    drafts: { salesJournal: 'VT', receivable: '411', sales: '707', fxLoss: '656', fxGain: '756' },
    taxCodes: [
      ...frTva('20'), ...frTva('10'), ...frTva('5.5'), ...frTva('2.1'),
      { code: 'FRANCHISE', label: 'TVA non applicable, art. 293 B du CGI', rate: '0', kind: 'exempt', account: null },
      { code: 'INTRACOM', label: 'Exonération de TVA, art. 262 ter I du CGI', rate: '0', kind: 'exempt', account: null },
      { code: 'AUTOLIQ', label: 'Autoliquidation', rate: '0', kind: 'exempt', account: null },
      { code: 'EXO', label: 'Exonéré de TVA', rate: '0', kind: 'exempt', account: null },
    ],
  },
  ES: {
    country: 'ES', chart: 'es-pgc-pymes', periodDefault: 'month', identifier: 'nif', retentionYears: 10, salesTaxAccount: null,
    drafts: { salesJournal: 'VE', receivable: '430', sales: '700', fxLoss: '668', fxGain: '768' },
    taxCodes: [
      ...esIva('21'), ...esIva('10'), ...esIva('4'),
      // the recargo de equivalencia: charged by the seller to a retailer in that scheme ON TOP OF the IVA, on the same base
      // (Ley 37/1992, arts. 156 and 161). An invoice line holds one tax code, so each code carries both, both on 477.
      { code: 'IVA21_RE', label: 'IVA 21 % + recargo de equivalencia 5,2 %', rate: '26.2', kind: 'collected', account: '477' },
      { code: 'IVA10_RE', label: 'IVA 10 % + recargo de equivalencia 1,4 %', rate: '11.4', kind: 'collected', account: '477' },
      { code: 'IVA4_RE', label: 'IVA 4 % + recargo de equivalencia 0,5 %', rate: '4.5', kind: 'collected', account: '477' },
      { code: 'EXENTO', label: 'Operación exenta de IVA', rate: '0', kind: 'exempt', account: null },
      { code: 'ISP', label: 'Inversión del sujeto pasivo', rate: '0', kind: 'exempt', account: null },
    ],
  },
  CN: {
    country: 'CN', chart: 'cn-small', periodDefault: 'month', identifier: 'uscc', retentionYears: 30, salesTaxAccount: null,
    // 财务费用 carries exchange losses and gains alike (小企业会计准则, 5603 汇兑损益)
    drafts: { salesJournal: 'XS', receivable: '1122', sales: '5001', fxLoss: '5603', fxGain: '5603' },
    taxCodes: [
      ...cnVat('13'), ...cnVat('9'), ...cnVat('6'),
      { code: 'VAT0', label: '零税率', rate: '0', kind: 'collected', account: '222101' },
      // the 1 % ends on 2027-12-31 (MOF/STA): the code closes on 2028-01-01 and invoices dated later cannot use it
      { code: 'SS1', label: '小规模纳税人 减按1%征收（至2027年12月31日）', rate: '1', kind: 'collected', account: '222103', validTo: '2028-01-01' },
      { code: 'SS3', label: '小规模纳税人 征收率3%', rate: '3', kind: 'collected', account: '222103' },
      { code: 'MIANSHUI', label: '免征增值税', rate: '0', kind: 'exempt', account: null },
    ],
  },
};

/** Rule 200 — the PDF and the page print the code; its label carries the law's own words. */
function frTva(rate: string): PackTaxCode[] {
  const code = `TVA${rate.replace('.', '_')}`;
  const shown = rate.replace('.', ',');
  return [
    { code, label: `TVA collectée ${shown} %`, rate, kind: 'collected', account: '44571' },
    { code: `${code}_D`, label: `TVA déductible ${shown} %`, rate, kind: 'deductible', account: '44566' },
  ];
}
function esIva(rate: string): PackTaxCode[] {
  return [
    { code: `IVA${rate}`, label: `IVA repercutido ${rate} %`, rate, kind: 'collected', account: '477' },
    { code: `IVA${rate}_D`, label: `IVA soportado ${rate} %`, rate, kind: 'deductible', account: '472' },
  ];
}
function cnVat(rate: string): PackTaxCode[] {
  return [
    { code: `VAT${rate}`, label: `增值税 ${rate}%（销项税额）`, rate, kind: 'collected', account: '222101' },
    { code: `VAT${rate}_D`, label: `增值税 ${rate}%（进项税额）`, rate, kind: 'deductible', account: '222102' },
  ];
}

/**
 * Jury fix I2 (BOOKS-5) — the sales tax a confirmed order's invoice is drafted with: the standard rate where the
 * country has one (Morocco TVA 20 %, the UK's VAT 20 %). The United States has none of its own — a sale's tax is the
 * state's where it ships — so an order there is drafted with the one state rate the owner keeps, or none.
 */
export const defaultSalesTaxCode = (country: string | null): string | null =>
  country === 'MA' || country === 'FR' ? 'TVA20' : country === 'GB' ? 'VAT20' : country === 'ES' ? 'IVA21' : null;
// Rule 200: China has no one default — most small sellers are small-scale taxpayers (1 %), the rest general (13 %);
// a wrong guess would put the wrong tax on every order's invoice, so the owner picks the code on the draft.
/**
 * Rule 200 — what the seller's registry number is called on its invoices (the PDF's words are English where its font
 * cannot draw the country's own: China's code is named in English there).
 */
export const registryNameOf = (country: string | null): string =>
  country === 'FR' ? 'SIREN' : country === 'ES' ? 'NIF' : country === 'CN' ? 'Unified social credit code' : 'Company number';
/** The exempt codes whose label is the law's own words, printed on the invoice when a line uses one (rule 200). */
const PRINTED_MENTIONS: Readonly<Partial<Record<BooksCountry, readonly string[]>>> = {
  FR: ['FRANCHISE', 'INTRACOM', 'AUTOLIQ'], ES: ['IVA21_RE', 'IVA10_RE', 'IVA4_RE', 'EXENTO', 'ISP'],
};
/**
 * Rule 200 — the sentences an invoice of this country carries for the codes its lines use: France's « TVA non
 * applicable, art. 293 B du CGI », its intra-EU exemption and « Autoliquidation »; Spain's exención and inversión del
 * sujeto pasivo (RD 1619/2012, art. 6.1 j and m); and, in China, that the paper is not a fapiao.
 */
export function invoiceMentions(country: string | null, codes: readonly (string | null)[]): string[] {
  const pack = isBooksCountry(country) ? COUNTRY_PACKS[country] : null;
  const printed = pack ? PRINTED_MENTIONS[pack.country] ?? [] : [];
  const out = pack ? pack.taxCodes.filter((c) => printed.includes(c.code) && codes.includes(c.code)).map((c) => c.label) : [];
  return country === 'CN' ? [...out, 'This document is not a fapiao.'] : out;
}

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
