import { KNOW_HOW_VAULT, type KnowHowEntry } from './knowHowVault.js';
import { FIXED_LANGUAGES, wordsAloneLanguage, type FixedLanguage } from './gateLanguage.js';

/**
 * Rule 159 (0274) — FINDING THE VAULT'S KNOW-HOW FOR A MESSAGE, WITH NO MODEL.
 *
 * The vault (knowHowVault.ts) is searched by words alone, so it works the same with every provider down:
 *
 *   · `knowHowFor` — the entries whose customer phrases are in the message: given to the writer as guidance
 *     (CONTEXT.know_how), never as a fact. The longest phrase first; two at most.
 *   · `knowHowSay` — with every provider down, a message that is NOTHING BUT one of the moments that need no fact
 *     ("hi", "thanks!", "are you there?", "I'll think about it") is answered with the vault's own words for it, in the
 *     customer's language. A message with anything more (a figure, a question about a product, any other word) is not:
 *     those need facts, and the turn fails over as it always did (rule 19).
 *   · `offlineLanguage` — the language with no model: the small words when they leave no doubt (`wordsAloneLanguage`),
 *     else a greeting or thanks that only one language says ("bonjour", "obrigado").
 *
 * Pure.
 */

/** One form for comparing: no accents or Arabic marks, lower case, one Arabic letter for its variants, words only. */
export function fold(text: string): string {
  return (text ?? '').normalize('NFKD').replace(/\p{M}+/gu, '').toLowerCase()
    .replace(/ـ/gu, '')                      // tatweel
    .replace(/[أإآٱ]/gu, 'ا').replace(/ة/gu, 'ه').replace(/ى/gu, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

/** Han, kana and Hangul: written without spaces, so a phrase is found as characters, not as words. */
const DENSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

export interface KnowHowHit {
  readonly entry: KnowHowEntry;
  readonly language: FixedLanguage;
  /** The phrase, folded. */
  readonly cue: string;
  /** How much of the message it is: its letters (a longer phrase is a surer find). */
  readonly size: number;
}

const has = (folded: string, cue: string): boolean =>
  DENSE.test(cue) ? folded.replace(/ /g, '').includes(cue.replace(/ /g, '')) : ` ${folded} `.includes(` ${cue} `);

const languagesFor = (language: string | null | undefined): readonly FixedLanguage[] => {
  const head = (language ?? '').slice(0, 2).toLowerCase();
  return (FIXED_LANGUAGES as readonly string[]).includes(head) ? [head as FixedLanguage] : FIXED_LANGUAGES;
};

/** Every phrase of the vault in the message, in the customer's language (in every language when it is unknown). */
export function knowHowHits(text: string, language: string | null | undefined, vault: readonly KnowHowEntry[] = KNOW_HOW_VAULT): KnowHowHit[] {
  const folded = fold(text);
  if (!folded) return [];
  const out: KnowHowHit[] = [];
  for (const entry of vault) {
    for (const lang of languagesFor(language)) {
      for (const raw of entry.cues[lang] ?? []) {
        const cue = fold(raw);
        if (cue && has(folded, cue)) out.push({ entry, language: lang, cue, size: cue.replace(/ /g, '').length });
      }
    }
  }
  return out;
}

/** The vault's guidance for this message: the entries it most clearly is, longest phrase first, `max` at most. */
export function knowHowFor(text: string, language: string | null | undefined, max = 2, vault: readonly KnowHowEntry[] = KNOW_HOW_VAULT): KnowHowEntry[] {
  const best = new Map<string, number>();
  for (const h of knowHowHits(text, language, vault)) best.set(h.entry.id, Math.max(best.get(h.entry.id) ?? 0, h.size));
  return vault.filter((e) => best.has(e.id))
    .sort((a, b) => best.get(b.id)! - best.get(a.id)!)
    .slice(0, max);
}

/** Words around a moment that add nothing to it ("ok thanks so much", "hi dear"). */
const FILLER: Readonly<Record<FixedLanguage, readonly string[]>> = {
  en: ['please', 'pls', 'plz', 'ok', 'okay', 'so', 'dear', 'friend', 'guys', 'sir', 'madam', 'maam', 'oh', 'ah', 'wow', 'lol', 'again', 'really', 'very', 'much', 'all', 'and', 'you', 'too', 'a', 'lot'],
  fr: ['svp', 'stp', 'ok', 'bien', 'tres', 'encore', 'madame', 'monsieur', 'vraiment', 'et', 'a', 'vous', 'oh', 'ah'],
  es: ['por', 'favor', 'ok', 'muy', 'senora', 'senor', 'amigo', 'amiga', 'y', 'oh', 'ah', 'bueno', 'vale'],
  pt: ['por', 'favor', 'ok', 'muito', 'amigo', 'amiga', 'e', 'oh', 'ah', 'entao', 'ta'],
  ar: ['يا', 'اخي', 'اختي', 'و', 'اوكي', 'تمام'],
  zh: ['啊', '呀', '哦', '呢', '吧', '的', '了', '哈', '嗯', '哈哈', '好'],
};

/** The words of a message, folded; Chinese as its characters. */
const tokensOf = (folded: string): string[] => folded.split(' ').flatMap((w) => (DENSE.test(w) ? [...w] : [w])).filter(Boolean);

/**
 * WITH EVERY PROVIDER DOWN: the vault's own words for a message that is nothing but a moment needing no fact, in the
 * customer's language, or null. Null whenever the message holds a figure, a question the moment does not ask, or any
 * word that is neither the moment's phrase nor a filler.
 */
export function knowHowSay(text: string, language: string | null | undefined, vault: readonly KnowHowEntry[] = KNOW_HOW_VAULT): { readonly entry: KnowHowEntry; readonly text: string } | null {
  const head = (language ?? '').slice(0, 2).toLowerCase();
  if (!(FIXED_LANGUAGES as readonly string[]).includes(head)) return null;
  const lang = head as FixedLanguage;
  if (/\p{N}/u.test(text ?? '')) return null;
  const folded = fold(text);
  if (!folded) return null;
  const hits = knowHowHits(text, lang, vault).filter((h) => (h.entry.say?.[lang]?.length ?? 0) > 0);
  if (hits.length === 0) return null;
  // Every word is the moment's (or another moment's: "hi, thanks!") or a filler.
  const covered = new Set<string>(FILLER[lang]);
  for (const h of hits) for (const t of tokensOf(h.cue)) covered.add(t);
  if (!tokensOf(folded).every((t) => covered.has(t))) return null;
  // The vault's order says which moment answers a message that is several ("hi, thanks!" is a thank-you).
  const entry = vault.find((e) => hits.some((h) => h.entry.id === e.id))!;
  if (/[?？؟]/u.test(text) && entry.asks !== true) return null;
  const ways = entry.say![lang]!;
  let n = 0;
  for (const ch of folded) n = (n + ch.codePointAt(0)!) % 9973;
  return { entry, text: ways[n % ways.length]! };
}

/**
 * The customer's language with no model: the small words when they leave no doubt, else a moment's phrase that only
 * one language says and that is the whole message ("bonjour", "obrigada", "gracias"). Null when neither tells.
 */
export function offlineLanguage(text: string, vault: readonly KnowHowEntry[] = KNOW_HOW_VAULT): string | null {
  const words = wordsAloneLanguage(text);
  if (words !== null) return words;
  const sayable = vault.filter((e) => e.say !== undefined);
  const langs = FIXED_LANGUAGES.filter((l) => knowHowSay(text, l, sayable) !== null);
  return langs.length === 1 ? langs[0]! : null;
}
