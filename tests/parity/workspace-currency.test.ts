import { describe, it, expect } from 'vitest';
import type { Locale } from '../../src/core/owner/i18n/locale.js';
import { readFileSync } from 'node:fs';
import { currencyOfCountry, currencyForSignup, asksCurrency, currencyLabel, currencyInLine } from '../../src/core/owner/currencies.js';
import { readTypedAmount } from '../../src/core/commerce/amount.js';
import { parsePriceLines, validateExtracted } from '../../src/core/onboard/catalogImport.js';
import { validatePriceRules } from '../../src/core/commerce/priceRules.js';
import { validateSamplePolicy } from '../../src/core/commerce/samples.js';
import { validateSignup } from '../../src/core/owner/signup.js';
import { signupPage } from '../../src/api/web/layout.js';
import { renderCurrency, renderProfile, type RateView } from '../../src/api/web/settings.js';
// Rule 104 — the rate is a section of the Currency page (it was a page of its own); the page is what is drawn here.
const renderRate = (v: RateView, locale: Locale, _flash: null): string => renderCurrency(v, null, locale, null);
import { renderAddForm } from '../../src/api/web/products.js';
import { CURRENCIES, type Currency } from '../../src/core/types/money.js';
import { OWNER_VIEW, type Viewer } from '../../src/core/conversation/people.js';
import { PASSWORD_MIN, PASSWORD_MAX } from '../../src/security/password.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { moneyOf } from '../../src/core/types/money.js';
import { decimal } from '../../src/core/types/decimal.js';

/**
 * CUR, part two (the owner's decision, 2026-09-30: "one currency per
 * workspace, chosen during setup; USD/CNY for everyone is a leftover") — the
 * workspace's currency is chosen at sign-up and every price the owner types,
 * pastes or photographs is in it. What is pinned:
 *   · a country whose own money is on the list sells in it without being
 *     asked; any other is asked, and only the list answers;
 *   · a figure the owner types is read the way the currency writes it
 *     ("15.000" is fifteen thousand rupiah; "12,50" is 12.50 in every currency,
 *     since no thousands group is two digits long — the warmth run, V1-334);
 *   · the price list is read in the workspace's currency — its own marks are
 *     its price, anyone else's a refusal — and dollars read exactly as before;
 *   · floors and samples are in the workspace's currency;
 *   · the rate page converts only where there is something to convert;
 *   · the currency can change only until the first price is set, and only
 *     the owner changes it.
 */

const opts = { mode: 'open' as const, passwordMin: PASSWORD_MIN, passwordMax: PASSWORD_MAX };
const good = {
  factory: 'Oud House', name: 'Rana', email: 'rana@oud.example', password: 'correct horse battery', invite: '',
  kind: 'retail', sells: 'Perfume oils', country: 'AE', website: '', teamSize: '2-5', channels: ['instagram'], terms: 'on', adult: 'on',
};
const one = (line: string, c: Currency) => parsePriceLines(line, c)[0]!;

describe('CUR · the currency sign-up gives', () => {
  it('a country whose own money is on the list sells in it', () => {
    for (const [country, c] of [['US', 'USD'], ['CN', 'CNY'], ['AE', 'AED'], ['SA', 'SAR'], ['BR', 'BRL'], ['MX', 'MXN'], ['IN', 'INR'], ['ID', 'IDR'], ['EC', 'USD']] as const) {
      expect(currencyOfCountry(country), country).toBe(c);
      expect(asksCurrency(country), country).toBe(false);
    }
    const v = validateSignup(good, opts);
    expect(v.ok && v.value.profile.currency).toBe('AED');
    // A pick cannot move it elsewhere.
    expect(currencyForSignup('AE', 'USD')).toBe('AED');
  });

  it('any other country is asked, and only the list answers', () => {
    expect(currencyOfCountry('CH')).toBeNull();   // A1.3 — Morocco has its own now; the franc is not on the list
    expect(asksCurrency('CH')).toBe(true);
    expect(asksCurrency('')).toBe(false);
    expect(validateSignup({ ...good, country: 'CH' }, opts)).toMatchObject({ ok: false, problems: { currency: 'currency_missing' } });
    expect(validateSignup({ ...good, country: 'CH', currency: 'CHF' }, opts)).toMatchObject({ ok: false, problems: { currency: 'currency_missing' } });
    const v = validateSignup({ ...good, country: 'CH', currency: 'usd' }, opts);
    expect(v.ok && v.value.profile.currency).toBe('USD');
  });

  it('the form asks only where it must, and offers the list', () => {
    const ma = signupPage({ locale: 'en', path: '/signup', mode: 'open', passwordMin: PASSWORD_MIN, values: { country: 'CH' } });
    expect(ma).toContain('<div class="su-follow on" id="su-currency-box">');
    expect(ma).toContain('<select id="su-currency" name="currency">');
    for (const c of CURRENCIES) expect(ma).toContain(`value="${c}"`);
    expect(ma).not.toContain('value="CHF"');
    const ae = signupPage({ locale: 'en', path: '/signup', mode: 'open', passwordMin: PASSWORD_MIN, values: { country: 'AE' } });
    // Drawn on every page, shown only where asked (FOLLOW_CSS): the UAE's box is not the server's.
    expect(ae).toContain('<div class="su-follow" id="su-currency-box">');
  });

  it('a currency reads as its name in the owner\'s language, then its code', () => {
    expect(currencyLabel('en', 'AED')).toMatch(/dirham.*\(AED\)$/i);
    expect(currencyLabel('zh', 'CNY')).toMatch(/\(CNY\)$/);
  });
});

describe('A1 · a figure the owner types is read ONE way, in every currency, or refused (the owner, 2026-10-22)', () => {
  it('no meaning is taken from the separator: one mark before exactly three digits is ambiguous, whatever the currency', () => {
    for (const c of ['1.250', '1,250', '15.000', '150,000', '7.150']) expect(readTypedAmount(c), c).toBe('ambiguous');
  });
  it('every other form reads one way only', () => {
    expect(readTypedAmount('1.25')).toBe('1.25');
    expect(readTypedAmount('1,25')).toBe('1.25');              // no thousands group is two digits long
    expect(readTypedAmount('12,50')).toBe('12.5');
    expect(readTypedAmount('2,5')).toBe('2.5');
    expect(readTypedAmount('0.4500')).toBe('0.45');            // nor four
    expect(readTypedAmount('0.450')).toBe('0.45');             // nobody groups a thousand behind a zero
    expect(readTypedAmount('1 250')).toBe('1250');             // a space is never a decimal mark
    expect(readTypedAmount('1 250,50')).toBe('1250.5');
    expect(readTypedAmount('1\u202f250')).toBe('1250');
    expect(readTypedAmount('1.500.000')).toBe('1500000');      // a decimal mark appears once
    expect(readTypedAmount('1,50,000')).toBe('150000');        // the rupee's lakhs
    expect(readTypedAmount('1.250,50')).toBe('1250.5');        // both marks: the last is the decimal
    expect(readTypedAmount('1,250.50')).toBe('1250.5');
    expect(readTypedAmount('1250')).toBe('1250');
    expect(readTypedAmount('-5')).toBe('-5');
  });
  it('and what is not one figure is not a number', () => {
    for (const c of ['1,2,3', '1.2.3', '1 25', '12 50', '1.250.5', '1,25.0', 'abc', '', '1e3', '+5', '.5', '5.'])
      expect(readTypedAmount(c), c).toBeNull();
  });
});


describe('CUR · the price list is read in the workspace\'s currency', () => {
  it('its own marks are its price, in its own notation', () => {
    // A1 (the owner, 2026-10-22) — the currency no longer settles a separator: "Rp 150.000" is 150 or 150,000, and
    // is refused for the owner to write one way. Two groups, or no mark, read one way.
    expect(one('Kaos polos Rp 150.000', 'IDR')).toMatchObject({ price: null, problem: 'ambiguous_price' });
    expect(one('Kaos polos\t150.000', 'IDR')).toMatchObject({ price: null, problem: 'ambiguous_price' });
    expect(one('Kaos polos Rp 150000', 'IDR').price).toEqual(moneyOf('150000', 'IDR'));
    expect(one('Kaos polos Rp 1.500.000', 'IDR').price).toEqual(moneyOf('1500000', 'IDR'));
    expect(one('Camiseta R$ 49,90', 'BRL').price).toEqual(moneyOf('49.9', 'BRL'));
    expect(one('Playera $199', 'MXN').price).toEqual(moneyOf('199', 'MXN'));
    expect(one('Playera MX$199', 'MXN').price).toEqual(moneyOf('199', 'MXN'));
    expect(one('Oud oil AED 120', 'AED').price).toEqual(moneyOf('120', 'AED'));
    expect(one('عطر 50 درهم', 'AED').price).toEqual(moneyOf('50', 'AED'));
    expect(one('帆布袋 18元', 'CNY').price).toEqual(moneyOf('18', 'CNY'));
    expect(one('Kurta ₹899', 'INR').price).toEqual(moneyOf('899', 'INR'));
    expect(one('Kurta Rs. 1,299', 'INR')).toMatchObject({ price: null, problem: 'ambiguous_price' });
    expect(one('Kurta Rs. 1,299.00', 'INR').price).toEqual(moneyOf('1299', 'INR'));
    expect(one('Sofa Rs. 1,29,999', 'INR').price).toEqual(moneyOf('129999', 'INR'));   // the lakhs read one way
  });

  it('anyone else\'s money is refused, never read as the workspace\'s', () => {
    for (const [line, c] of [['Kaos $15', 'IDR'], ['Camiseta $10', 'BRL'], ['Camiseta US$10', 'BRL'], ['Playera US$10', 'MXN'],
      ['Oud oil $30', 'AED'], ['帆布袋 1.05美元', 'CNY'], ['Oud oil €30', 'AED'], ['Kurta Rp 15.000', 'INR'], ['Serum R$ 49,90', 'USD']] as const) {
      expect(one(line, c), `${line} in ${c}`).toMatchObject({ price: null, problem: 'other_currency' });
    }
  });

  it('dollars read exactly as they did', () => {
    expect(one('Cup $2.60', 'USD').price).toEqual(moneyOf('2.6', 'USD'));
    expect(one('Serum HK$25', 'USD')).toMatchObject({ price: null, problem: 'other_currency' });
    expect(one('Bag $1.250', 'USD')).toMatchObject({ price: null, problem: 'ambiguous_price' });
    expect(one('Bag $1.250,00', 'USD').price).toEqual(moneyOf('1250', 'USD'));   // A1 — both marks: one reading
    expect(one('帆布袋 1.05美元 500个起', 'USD')).toMatchObject({ price: moneyOf('1.05', 'USD'), moq: 500 });
    // "USD 2.60" is the dollar's own mark, before or after.
    expect(one('Cup USD 2.60', 'USD').price).toEqual(moneyOf('2.6', 'USD'));
  });

  it('a large price is a large price in rupiah, a misread in dollars', () => {
    expect(validateExtracted(parsePriceLines('Phone Rp 15.000.000', 'IDR')).accepted).toHaveLength(1);
    expect(validateExtracted(parsePriceLines('Phone $150000', 'USD')).rejected.map((r) => r.reason)).toEqual(['bad_price']);
  });

  it('the examples on the paste page are in the workspace\'s money', () => {
    expect(renderAddForm('en', OWNER_VIEW, 'BRL')).toContain('R$ 179,90');
    expect(renderAddForm('en', OWNER_VIEW, 'BRL')).not.toContain('$34.90');
  });
});

describe('CUR · floors and samples are in the workspace\'s currency', () => {
  it('a floor', () => {
    const r = validatePriceRules({ floor: '0,35', maxDiscountPct: '10', askAbovePct: '7', currency: 'BRL' });
    expect(r.ok && r.value.floor).toEqual(moneyOf('0.35', 'BRL'));
    const a = validatePriceRules({ floor: '4', maxDiscountPct: '10', askAbovePct: '7', currency: 'AED' });
    expect(a.ok && a.value.floor.currency).toBe('AED');
    // Percentages keep their own refusal.
    const bad = validatePriceRules({ floor: '4', maxDiscountPct: '-5', askAbovePct: '7', currency: 'AED' });
    expect(!bad.ok && bad.errors.maxDiscountPct).toBe('pct_out_of_range');
  });
  it('a sample', () => {
    const s = validateSamplePolicy({ price: '15 000', creditedOnFirstOrder: false, currency: 'IDR', now: new Date() });
    expect(s.ok && s.value.price).toEqual(moneyOf('15000', 'IDR'));
    // A1 — "15.000" is refused as ambiguous, rupiah or not (the owner, 2026-10-22).
    expect(validateSamplePolicy({ price: '15.000', creditedOnFirstOrder: false, currency: 'IDR', now: new Date() })).toEqual({ ok: false, error: 'ambiguous' });
    expect(validateSamplePolicy({ price: '-1', creditedOnFirstOrder: false, currency: 'IDR', now: new Date() })).toMatchObject({ ok: false, error: 'negative' });
  });
});

describe('CUR · the rate page converts only where there is something to convert', () => {
  const view = (over: Partial<RateView>): RateView => ({ current: null, previous: [], pair: null, currency: 'AED', ...over });
  it('no pair: one sentence, and no form', () => {
    const html = renderRate(view({}), 'en', null);
    // Phase 9 (V1-531) — the currency by its name, as on Business profile.
    expect(html).toContain(t('en', 'rate.none', { from: currencyInLine('en', 'AED') }));
    expect(html).not.toContain('name="rate"');
  });
  it('a pair: the rate is between those two', () => {
    const html = renderRate(view({ currency: 'USD', pair: { from: 'USD', to: 'INR' },
      current: { from: 'USD', to: 'INR', rate: decimal('83.1'), statedAt: new Date('2026-09-30T00:00:00Z') } }), 'en', null);
    expect(html).toContain('1 USD = 83.1 INR');
    expect(html).toContain('name="rate"');
    expect(html).not.toContain('￥');
  });
});

describe('CUR · the currency changes only until the first price, and only by the owner', () => {
  const profile = {
    name: 'Oud House', description: null, location: null, workingHours: null, languagesServed: ['en'],
    contactEmail: null, contactPhone: null, categories: [],
  } as unknown as Parameters<typeof renderProfile>[0];
  const STAFF: Viewer = { ...OWNER_VIEW, isOwner: false } as Viewer;
  // Rule 104 — the selling currency has ONE home, the Currency page; the profile names it and links there.
  const draw = (fixed: boolean, viewer: Viewer = OWNER_VIEW) =>
    renderCurrency({ current: null, previous: [], pair: null, currency: 'AED' }, { currency: 'AED', fixed }, 'en', null, viewer);
  it('before a price: the owner chooses from the eight', () => {
    const html = draw(false);
    // a row of the Currency page's one form, saved with it
    expect(html).toContain('<form method="post" action="/app/settings/business/currency" class="set-form" data-save id="currency-form">');
    expect(html).toContain('<select id="pf-currency" name="currency">');
    const onProfile = renderProfile(profile, 'en', null);
    expect(onProfile).not.toContain('name="currency"');
    expect(onProfile).not.toContain('href="/app/settings/business/currency"'); // S3: its own menu row, no pointer box
    expect(html).toContain('<option value="AED" selected>');
  });
  it('after a price: it is said, and fixed', () => {
    const html = draw(true);
    expect(html).not.toContain('name="currency"');
    expect(html).toContain(t('en', 'settings.currency.fixed'));
  });
  it('staff see it and who decides', () => {
    const html = draw(false, STAFF);
    expect(html).not.toContain('name="currency"');
    expect(html).toContain(t('en', 'staff.ownerDecides'));
  });
  it('saving it is the owner\'s, and the check and the write share one lock', () => {
    const app = readFileSync(new URL('../../src/api/web/app.ts', import.meta.url), 'utf8');
    expect(app).toMatch(/b\['currency'\] !== '' && personOf\(s\)\.isOwner\) \{\s+const c = await saveCurrency\(/);
    // Rule 104 — the Currency page's Save is the owner's before anything is read or written.
    expect(app).toMatch(/app\.post\(CURRENCY_PAGE, async \(req, reply\) => \{\s+const s = await ownerOnly\(req, reply, 'price_rules', CURRENCY_PAGE\);[\s\S]{0,700}const c = await saveCurrency\(/);
    const settings = readFileSync(new URL('../../src/api/web/settings.ts', import.meta.url), 'utf8');
    expect(settings).toMatch(/for update[\s\S]{0,300}hasPrices\(tx, bid\.value\)[\s\S]{0,200}update businesses set currency/);
  });
});

describe('CUR · the database holds the eight, and room for them', () => {
  const sql = readFileSync(new URL('../../migrations/0092_workspace_currency.sql', import.meta.url), 'utf8');
  it('every currency check names the same eight', () => {
    const list = "'USD', 'CNY', 'AED', 'SAR', 'BRL', 'MXN', 'INR', 'IDR'";
    for (const c of ['businesses_currency_known', 'products_currency_known', 'price_tiers_currency_known', 'pricing_policy_currency_known',
      'quotes_currency_known', 'orders_currency_known', 'sample_policy_currency_known']) {
      expect(sql, c).toMatch(new RegExp(`${c} check \\(currency in \\(${list.replace(/[()]/g, '\\$&')}\\)\\)`));
    }
    // 0092's eight are the list's first eight; 0168 adds MAD, EUR and GBP (tests/parity/a1-currencies.test.ts)
    expect(CURRENCIES.slice(0, 8).map((c) => `'${c}'`).join(', ')).toBe(list);
  });
  it('a price in rupiah fits', () => {
    expect(sql).toContain('alter table price_tiers    alter column unit_price_usd        type numeric(14,4)');
    expect(sql).toContain('alter column total_usd             type numeric(16,2)');
  });
});
