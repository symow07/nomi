import { type Money, currencySymbol, signBeforeFigure } from '../types/money.js';
import { formatDecimal } from '../types/decimal.js';
import { numberFormat } from './intl.js';

/** Trade money, grouped normally. M43a — the symbol comes from the currency. */
export const formatMoney = (m: Money): string =>
  signBeforeFigure(currencySymbol(m.currency), formatDecimal(numberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), m.amount));
