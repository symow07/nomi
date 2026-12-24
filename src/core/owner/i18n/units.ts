import type { Locale } from './locale.js';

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
