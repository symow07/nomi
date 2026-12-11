/**
 * Intl formatters, made once per locale and options (2026-12-11).
 *
 * `new Intl.DateTimeFormat(...)` builds its tables from scratch on every call: about a tenth of a page's server time
 * went into making the same formatter again for every row of a list. Formatters hold no state, so one per locale
 * and options serves every call, and what each call returns is unchanged.
 */
const DATES = new Map<string, Intl.DateTimeFormat>();
const NUMBERS = new Map<string, Intl.NumberFormat>();

export function dateFormat(locales?: string | readonly string[], options?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = JSON.stringify([locales ?? null, options ?? null]);
  let f = DATES.get(key);
  if (f === undefined) {
    f = new Intl.DateTimeFormat(locales as string | string[] | undefined, options);
    DATES.set(key, f);
  }
  return f;
}

export function numberFormat(locales?: string | readonly string[], options?: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify([locales ?? null, options ?? null]);
  let f = NUMBERS.get(key);
  if (f === undefined) {
    f = new Intl.NumberFormat(locales as string | string[] | undefined, options);
    NUMBERS.set(key, f);
  }
  return f;
}
