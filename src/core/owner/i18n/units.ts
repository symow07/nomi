import type { Locale } from './locale.js';

/**
 * A UNIT, COUNTED (2026-11-30 — the order card said "2 item").
 *
 * A product's unit is stored as a code (`item`, `pair`, `box` …) and its label is the word for ONE of it, which is
 * right in a price ("$12 per item") and wrong beside a count of several. English, Spanish and French tell one from
 * many, so each has the word for many here; Chinese and Arabic write the same word after any figure (the Arabic
 * counted noun's own grammar is left to the native read, `docs/product/NATIVE-REVIEW-UI.md`). A unit that is the owner's own
 * word, or already an abbreviation (`pcs`, `kg`, `ml`), is written as it stands.
 */
const MANY: Readonly<Partial<Record<Locale, Readonly<Record<string, string>>>>> = {
  en: { item: 'items', pair: 'pairs', set: 'sets', pack: 'packs', box: 'boxes', carton: 'cartons', bottle: 'bottles', m: 'metres', l: 'litres' },
  es: { item: 'unidades', pair: 'pares', set: 'juegos', pack: 'paquetes', box: 'cajas', carton: 'cartones', dozen: 'docenas', bottle: 'botellas', m: 'metros', l: 'litros' },
  fr: { item: 'pièces', pair: 'paires', set: 'jeux', pack: 'paquets', box: 'boîtes', carton: 'cartons', dozen: 'douzaines', bottle: 'bouteilles', m: 'mètres', l: 'litres' },
};
const TAG: Readonly<Partial<Record<Locale, string>>> = { en: 'en', es: 'es', fr: 'fr' };

/** The word for `n` of a unit: `one` (the unit's own label) where the locale counts `n` as one, else its word for many. */
export function unitCounted(locale: Locale, code: string, one: string, n: number): string {
  // The unit may be the owner's own word, any word at all: looked up as an OWN key, never one the object inherits.
  const table = MANY[locale];
  if (table === undefined || !Object.hasOwn(table, code)) return one;
  const many = table[code]!;
  return new Intl.PluralRules(TAG[locale]).select(n) === 'one' ? one : many;
}
