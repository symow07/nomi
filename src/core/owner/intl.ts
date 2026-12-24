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
