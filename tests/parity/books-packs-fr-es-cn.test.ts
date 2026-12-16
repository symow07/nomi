import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  COUNTRY_PACKS, defaultSalesTaxCode, defaultTaxBasis, euVatNumberOf, invoiceMentions, pricesHoldTax, registryNameOf,
  taxBasisChosen, usccOf,
} from '../../src/core/books/countryPacks.js';
import { BOOKS_RETENTION } from '../../src/core/legal/booksRetention.js';
import { holdsMoney } from '../../src/core/books/moneyAccounts.js';
import { checkRegistry } from '../../src/core/books/registry.js';
import { renderBooksCountry } from '../../src/api/web/booksCountry.js';
import { REQUIRED_SCHEMA_VERSION } from '../../src/db/schemaVersion.js';
import type { CountryBooksView } from '../../src/db/booksCountry.js';
import { unisolatedFigures } from './isolates.js';

/**
 * Rule 200 (0289) — the France, Spain and China packs' pure parts, held to the migration that holds their charts;
 * the identifiers each asks for; the law's words an invoice prints; the page with what Nomi does not do there.
 * Over Postgres, through the route: tests/integration/books-packs-fr-es-cn.test.ts.
 */
const m0289 = readFileSync(join(__dirname, '..', '..', 'migrations/0289_books_packs_fr_es_cn.sql'), 'utf8');
const rows = (template: string) => [...m0289.matchAll(new RegExp(`\\('${template}', '([^']+)', '((?:[^']|'')*)', '(\\w+)', (null|'[^']+'), (true|false)\\)`, 'g'))]
  .map((m) => ({ code: m[1]!, name: m[2]!.replace(/''/g, "'"), kind: m[3]!, parent: m[4] === 'null' ? null : m[4]!.slice(1, -1), holdsMoney: m[5] === 'true' }));
const journals = (template: string) => [...m0289.matchAll(new RegExp(`\\('${template}', '([A-Z0-9]+)', '[^']+', '(\\w+)'\\)`, 'g'))].map((m) => [m[1], m[2]]);

describe('the three charts in 0289', () => {
  for (const [country, template] of [['FR', 'fr-pcg'], ['ES', 'es-pgc-pymes'], ['CN', 'cn-small']] as const) {
    it(`${country}: ${template} holds every account the pack names, each once, every kind, its bank and cash alone holding money, seven journals`, () => {
      const pack = COUNTRY_PACKS[country];
      const r = rows(template);
      expect(pack.chart).toBe(template);
      expect(r.length).toBeGreaterThanOrEqual(36);
      expect(new Set(r.map((a) => a.code)).size).toBe(r.length);
      expect(new Set(r.map((a) => a.kind))).toEqual(new Set(['asset', 'liability', 'equity', 'income', 'expense']));
      const has = (code: string) => r.some((a) => a.code === code);
      for (const code of [pack.drafts.receivable, pack.drafts.sales, pack.drafts.fxLoss, pack.drafts.fxGain]) expect(has(code), code).toBe(true);
      for (const c of pack.taxCodes) if (c.account) expect(has(c.account), c.code).toBe(true);
      // a parent is in the chart and comes before its children
      for (const a of r.filter((x) => x.parent)) expect(r.findIndex((x) => x.code === a.parent)).toBeLessThan(r.indexOf(a));
      // the marked accounts are the bank and the till, and the code's own rule reads each of them by its name too
      const money = r.filter((a) => a.holdsMoney);
      expect(money).toHaveLength(2);
      for (const a of money) expect(holdsMoney(a.code, a.name), a.name).toBe(true);
      expect(r.filter((a) => !a.holdsMoney && a.kind === 'asset' && holdsMoney(a.code, a.name))).toEqual([]);
      expect(journals(template).map(([, k]) => k).sort()).toEqual(['bank', 'cash', 'closing', 'general', 'opening', 'purchases', 'sales']);
      expect(journals(template).some(([c]) => c === pack.drafts.salesJournal)).toBe(true);
    });
  }

  it('the charts are the countries\' own numbers: the PCG\'s 411/401/44571/44566/707 and 656/756 (ANC 2022-06), the PGC\'s 430/400/477/472/700, 小企业会计准则\'s 1122/2202/5001/5603', () => {
    expect(m0289).toContain("('fr-pcg', '44571', 'TVA collectée', 'liability', null, false)");
    expect(m0289).toContain("('fr-pcg', '656', 'Pertes de change sur créances et dettes commerciales', 'expense', null, false)");
    expect(m0289).toContain("('fr-pcg', '756', 'Gains de change sur créances et dettes commerciales', 'income', null, false)");
    expect(m0289).toContain("('es-pgc-pymes', '477', 'Hacienda Pública, IVA repercutido', 'liability', null, false)");
    expect(m0289).toContain("('es-pgc-pymes', '472', 'Hacienda Pública, IVA soportado', 'asset', null, false)");
    expect(m0289).toContain("('cn-small', '222101', '应交增值税（销项税额）', 'liability', '2221', false)");
    expect(m0289).toContain("('cn-small', '5603', '财务费用', 'expense', null, false)");
  });

  it('China keeps thirty years, and the packs say what the table says; the build needs 0289', () => {
    for (const c of ['FR', 'ES', 'CN'] as const) expect(BOOKS_RETENTION.find((r) => r.country === c)?.years, c).toBe(COUNTRY_PACKS[c].retentionYears);
    expect(COUNTRY_PACKS.CN.retentionYears).toBe(30);
    expect(m0289).toMatch(/\('CN', 30, '会计档案管理办法/);
    expect(REQUIRED_SCHEMA_VERSION).toBeGreaterThanOrEqual(289);
    expect(m0289).toContain("insert into _migrations (version, name) values (289, 'books_packs_fr_es_cn')");
  });
});

describe('the tax codes', () => {
  const by = (c: 'FR' | 'ES' | 'CN', kind: string) => COUNTRY_PACKS[c].taxCodes.filter((t) => t.kind === kind).map((t) => [t.code, t.rate, t.account]);
  it('France: TVA 20, 10, 5.5, 2.1 collected on 44571 and deductible on 44566; four exempt codes whose labels are the law\'s words', () => {
    expect(by('FR', 'collected')).toEqual([['TVA20', '20', '44571'], ['TVA10', '10', '44571'], ['TVA5_5', '5.5', '44571'], ['TVA2_1', '2.1', '44571']]);
    expect(by('FR', 'deductible')).toEqual([['TVA20_D', '20', '44566'], ['TVA10_D', '10', '44566'], ['TVA5_5_D', '5.5', '44566'], ['TVA2_1_D', '2.1', '44566']]);
    expect(COUNTRY_PACKS.FR.taxCodes.find((t) => t.code === 'FRANCHISE')?.label).toBe('TVA non applicable, art. 293 B du CGI');
  });
  it('Spain: IVA 21, 10, 4 on 477 and 472; the recargo de equivalencia collected on 477; exento and inversión del sujeto pasivo', () => {
    expect(by('ES', 'collected')).toEqual([['IVA21', '21', '477'], ['IVA10', '10', '477'], ['IVA4', '4', '477'], ['IVA21_RE', '26.2', '477'], ['IVA10_RE', '11.4', '477'], ['IVA4_RE', '4.5', '477']]);
    expect(by('ES', 'deductible')).toEqual([['IVA21_D', '21', '472'], ['IVA10_D', '10', '472'], ['IVA4_D', '4', '472']]);
    expect(by('ES', 'exempt').map(([c]) => c)).toEqual(['EXENTO', 'ISP']);
  });
  it('China: 13, 9, 6 output and input; a zero rate that is collected; the small-scale 1 % and 3 % on their own account; an exempt code', () => {
    expect(by('CN', 'collected')).toEqual([['VAT13', '13', '222101'], ['VAT9', '9', '222101'], ['VAT6', '6', '222101'], ['VAT0', '0', '222101'],
      ['SS1', '1', '222103'], ['SS3', '3', '222103']]);
    expect(by('CN', 'deductible')).toEqual([['VAT13_D', '13', '222102'], ['VAT9_D', '9', '222102'], ['VAT6_D', '6', '222102']]);
    expect(by('CN', 'exempt').map(([c]) => c)).toEqual(['MIANSHUI']);
    // the temporary 1 % closes when its announcement ends; no other code carries an end
    expect(COUNTRY_PACKS.CN.taxCodes.filter((c) => c.validTo).map((c) => [c.code, c.validTo])).toEqual([['SS1', '2028-01-01']]);
  });
  it('the order\'s draft: France TVA20, Spain IVA21, China none (small-scale or general, the owner picks); prices hold the tax; who chooses when it is due', () => {
    expect([defaultSalesTaxCode('FR'), defaultSalesTaxCode('ES'), defaultSalesTaxCode('CN')]).toEqual(['TVA20', 'IVA21', null]);
    for (const c of ['FR', 'ES', 'CN']) { expect(pricesHoldTax(c)).toBe(true); expect(defaultTaxBasis(c)).toBe('invoice'); }
    expect(['MA', 'GB', 'US', 'FR', 'ES', 'CN'].filter(taxBasisChosen)).toEqual(['MA', 'FR', 'ES']);
  });
});

describe('the identifiers', () => {
  it('a SIREN is nine digits; a French TVA number is FR, two characters and nine digits, and must end with the SIREN', () => {
    const siren = (raw: string) => { const r = checkRegistry({ country: 'FR', registry: raw, siret: '', registro: '', taxNumber: '' }); return r.ok ? r.value.registry : null; };
    expect(siren('732 829 320')).toBe('732829320');
    expect(siren('73282932')).toBeNull();
    expect(euVatNumberOf('FR', 'fr 44 732 829 320')).toBe('FR44732829320');
    expect(euVatNumberOf('FR', '44732829320')).toBe('FR44732829320');
    expect(euVatNumberOf('FR', 'FR4473282932')).toBeNull();
    expect(checkRegistry({ country: 'FR', registry: '732829320', siret: '', registro: '', taxNumber: 'FR44732829320' }).ok).toBe(true);
    expect(checkRegistry({ country: 'FR', registry: '552100554', siret: '', registro: '', taxNumber: 'FR44732829320' }).ok).toBe(false);
  });
  it('a Spanish VAT number is ES and the NIF, nothing else', () => {
    expect(euVatNumberOf('ES', 'B12345674')).toBe('ESB12345674');
    expect(euVatNumberOf('ES', 'ES B1234567')).toBeNull();
    expect(checkRegistry({ country: 'ES', registry: 'B12345674', siret: '', registro: '', taxNumber: 'ESB12345674' }).ok).toBe(true);
    expect(checkRegistry({ country: 'ES', registry: 'B12345674', siret: '', registro: '', taxNumber: 'ESA12345674' }).ok).toBe(false);
  });
  it('a unified social credit code is eighteen characters with GB 32100-2015\'s check character: real ones pass, one changed character fails', () => {
    for (const c of ['91350100M000100Y43', '91110000600037341L', '91440300708461136T']) expect(usccOf(c), c).toBe(c);
    expect(usccOf('9144 0300 7084 6113 6t')).toBe('91440300708461136T');
    for (const bad of ['91440300708461136U', '91440300708461136', 'I1440300708461136T', '']) expect(usccOf(bad), bad).toBeNull();
  });
  it('the invoice names the registry number as its country does', () => {
    expect(['FR', 'ES', 'CN', 'GB', null].map(registryNameOf)).toEqual(['SIREN', 'NIF', 'Unified social credit code', 'Company number', 'Company number']);
  });
});

describe('the law\'s words on the invoice', () => {
  it('France prints the exemption a line uses; Spain its exención or inversión; China says it is not a fapiao; the others nothing', () => {
    expect(invoiceMentions('FR', ['TVA20', 'FRANCHISE', null])).toEqual(['TVA non applicable, art. 293 B du CGI']);
    expect(invoiceMentions('FR', ['INTRACOM', 'AUTOLIQ'])).toEqual(['Exonération de TVA, art. 262 ter I du CGI', 'Autoliquidation']);
    expect(invoiceMentions('FR', ['TVA20'])).toEqual([]);
    expect(invoiceMentions('ES', ['ISP'])).toEqual(['Inversión del sujeto pasivo']);
    expect(invoiceMentions('CN', ['SS1'])).toEqual(['This document is not a fapiao.']);
    expect(invoiceMentions('GB', ['EXEMPT'])).toEqual([]);
    expect(invoiceMentions(null, ['FRANCHISE'])).toEqual([]);
  });
});

describe('the page, for each new country', () => {
  const view = (o: Partial<CountryBooksView>): CountryBooksView => ({
    country: null, currency: 'EUR', start: null, firstYear: null, companyNumber: null, ein: null, vatNumber: null, taxBasis: 'invoice', taxBasisChosen: false, moroccanIds: false, posted: 0, accounts: 0, taxCodes: [], ...o,
  });
  const draw = (v: CountryBooksView, locale: 'en' | 'fr' | 'es' | 'zh' | 'ar' = 'en') => renderBooksCountry(locale, v, null, [], '2026-12-16');

  it('France: SIREN and TVA number, when TVA is due, and what Nomi is not (plateforme agréée, certified till, FEC)', () => {
    const fr = draw(view({ country: 'FR' }));
    expect(fr).toContain('name="company_number"');
    expect(fr).toContain('name="vat_number"');
    expect(fr).toContain('name="tax_basis"');
    expect(fr).toContain('Services: when you are paid');
    expect(fr).toContain('id="limits"');
    expect(fr).toContain('Nomi is not a plateforme agréée');
    expect(fr).toContain('1 September 2027');
    expect(fr).toContain('art. 286 I 3° bis');
    expect(fr).toContain('10 years after the end');
    expect(fr).not.toContain('name="ein"');
  });
  it('Spain: NIF and VAT number, the criterio de caja, and VERI*FACTU\'s dates', () => {
    const es = draw(view({ country: 'ES' }));
    expect(es).toContain('name="company_number"');
    expect(es).toContain('name="vat_number"');
    expect(es).toContain('criterio de caja');
    expect(es).toContain('Nomi is not a VERI*FACTU invoicing system');
    expect(es).toContain('1 January 2027');
    expect(es).toContain('1 July 2027');
  });
  it('China: the credit code alone, no choice of when tax is due, no fapiao, thirty years', () => {
    const cn = draw(view({ country: 'CN', currency: 'CNY' }), 'zh');
    expect(cn).toContain('统一社会信用代码');
    expect(cn).toContain('name="company_number"');
    expect(cn).not.toContain('name="vat_number"');
    expect(cn).not.toContain('name="tax_basis"');
    expect(cn).toContain('Nomi 不开具发票');
    expect(draw(view({ country: 'CN' }))).toContain('30 years after the end');
  });
  it('no raw key in any language, and every figure isolated in Arabic', () => {
    for (const c of ['FR', 'ES', 'CN']) for (const l of ['en', 'fr', 'es', 'zh', 'ar'] as const) {
      const html = draw(view({ country: c }), l);
      expect(html, `${c} ${l}`).not.toMatch(/booksPack\.|books\.country\.tax\./);
    }
    for (const c of ['FR', 'ES', 'CN']) expect(unisolatedFigures(draw(view({ country: c }), 'ar'))).toEqual([]);
  });
});
