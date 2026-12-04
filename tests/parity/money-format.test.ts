import { describe, it, expect } from 'vitest';
import { money, exactMoney } from '../../src/api/web/values.js';
import { withCountry } from '../../src/api/web/zone.js';
import { formatMoney } from '../../src/core/owner/i18n/format.js';
import { formatMoney as formatTradeMoney } from '../../src/core/owner/format.js';
import { signBeforeFigure, moneyOf } from '../../src/core/types/money.js';

/**
 * A negative amount (2026-12-04): the minus stands before the sign, "-$1,200.00", never "$-1,200.00". Where the
 * reader's language writes the sign after the figure, Intl's own order stands ("-1 200,00 €").
 */
const strip = (s: string) => s.replace(/[\u2066-\u2069\u200e\u200f\u061c]/g, '');
const usd = moneyOf('-1200.00', 'USD');

describe('money · a negative amount', () => {
  it('the minus goes before a sign written first', () => {
    expect(signBeforeFigure('$', '-1,200.00')).toBe('-$1,200.00');
    expect(signBeforeFigure('$', '\u22121,200.00')).toBe('\u2212$1,200.00');
    expect(signBeforeFigure('AED ', '-3.00')).toBe('-AED 3.00');
    expect(signBeforeFigure('$', '1,200.00')).toBe('$1,200.00');
  });

  it('every writer: the shared ones, the page\'s, the exact one', () => {
    expect(formatMoney(usd)).toBe('-$1,200.00');
    expect(formatTradeMoney(usd)).toBe('-$1,200.00');
    expect(strip(money('en', usd))).toBe('-$1,200.00');
    expect(strip(exactMoney('en', moneyOf('-1.2345', 'USD')))).toBe('-$1.2345');
    expect(strip(money('en', moneyOf('1200', 'USD')))).toBe('$1,200.00');
  });

  it('in the workspace\'s country, each language\'s own place for the minus', () => {
    expect(strip(withCountry('US', () => money('en', usd)))).toBe('-$1,200.00');
    expect(strip(withCountry('MX', () => money('es', usd)))).toBe('-$1,200.00');
    expect(strip(withCountry('GB', () => money('en', moneyOf('-1200', 'GBP'))))).toBe('-£1,200.00');
    expect(strip(withCountry('FR', () => money('fr', moneyOf('-1200', 'EUR'))))).toMatch(/^-1\s200,00\s€$/);
    expect(strip(withCountry('CN', () => money('zh', usd)))).toBe('-$1,200.00');
  });

  it('Arabic keeps Intl\'s order and never puts the minus after the sign', () => {
    expect(strip(money('ar', usd))).not.toMatch(/\$\s*-/);
    expect(strip(money('ar', usd))).toContain('-1,200.00');
  });
});
