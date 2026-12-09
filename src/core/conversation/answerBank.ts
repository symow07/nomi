/**
 * Rule 153 (0272) — THE ANSWER BANK: what makes a written reply worth keeping, and when a kept one answers again.
 *
 * The owner, 2026-12-09: every reply the model writes is kept, said again when the same question comes back, and
 * still said when every model provider is down. Pure: the rules only. The table and its one reading of "close
 * enough" are in migrations/0272_answer_bank.sql; the turn that uses them is src/pipeline/turn.ts.
 *
 * Everything is kept (the owner, 20:15 UTC: "Nomi learns from everything"); what may be SAID AGAIN is decided twice.
 * Here, by the words: nothing that can carry one customer's details to another (`sayableToOthers`), and the reasons
 * a turn gives (a customer's own order, a procedure step, several products). In the database, by what happened next:
 * only an answer that went out alone and was not corrected within a day, one the owner sent or rewrote, or one the
 * owner typed, is ever said again.
 */

/** The closest words a kept question may have and still answer this one alone (trigram similarity, 0 to 1). */
export const BANK_WORDS_MIN = 0.8;
/** The closest meaning a kept question may have (cosine of the two meanings), with the same words test after it. */
export const BANK_MEANING_MIN = 0.9;
/** A kept answer is said again only within these lengths: a fragment or an essay is not an answer to keep. */
export const BANK_ANSWER_MIN = 2;
export const BANK_ANSWER_MAX = 1200;

/**
 * A question as the bank compares it: one form of each letter, lower case, words only, one space between them.
 * Letters and digits of every script are kept; everything else is a space.
 */
export function questionKey(text: string): string {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 2000);
}

/** Han, kana and Hangul are written without spaces: compared by pairs of characters, as words. */
const DENSE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** The words of a key, with dense runs cut into pairs of characters. */
export function keyWords(key: string): Set<string> {
  const out = new Set<string>();
  for (const w of key.split(' ')) {
    if (!w) continue;
    if (!DENSE.test(w)) { out.add(w); continue; }
    const chars = [...w];
    if (chars.length === 1) out.add(w);
    for (let i = 0; i + 1 < chars.length; i++) out.add(chars[i]! + chars[i + 1]!);
  }
  return out;
}

const numbersIn = (key: string): string => [...key.matchAll(/\p{N}+/gu)].map((m) => m[0]).sort().join(' ');

/**
 * Were the two questions asking the same thing, for this answer? Close words or a close meaning found the kept one;
 * this is the last word, and it is strict on purpose:
 *
 *   · the same numbers in both ("size 38" is not "size 40");
 *   · no word that is in only one of the two questions is in the kept answer: "do you ship to France?" kept with
 *     "Yes, all of France" is never said to "do you ship to Spain?", however close the rest is.
 */
export function askedTheSame(asked: string, kept: string, answer: string): boolean {
  const a = questionKey(asked), k = questionKey(kept);
  if (!a || !k) return false;
  if (numbersIn(a) !== numbersIn(k)) return false;
  const aw = keyWords(a), kw = keyWords(k);
  const said = keyWords(questionKey(answer));
  for (const w of aw) if (!kw.has(w) && said.has(w)) return false;
  for (const w of kw) if (!aw.has(w) && said.has(w)) return false;
  return true;
}

/** Why a kept reply may never be said to another customer. */
export const NOT_REUSABLE = [
  'personal',          // it names its customer, or carries an address, a link or a long number (`sayableToOthers`)
  'order',             // about a customer's own order (a lookup or the order's row)
  'procedure',         // a step of the owner's procedure: said by the procedure, not by the bank
  'several_products',  // several products priced as one order
  'price_refused',     // a price the rules refused to give
  'identity',          // an answer to "what am I talking to?", or one the identity guard stopped
  'language_unknown',  // a language nobody could tell
  'test_conversation', // the owner trying it out
] as const;
export type NotReusable = (typeof NOT_REUSABLE)[number];

/**
 * May these words be said to someone else? Never one with an e-mail address, a link, a run of six digits or more (a
 * phone, an order, a tracking number), the first name of the customer it was written to, or a length no answer has.
 */
export function sayableToOthers(answer: string, customerName: string | null): boolean {
  const t = answer.trim();
  if (t.length < BANK_ANSWER_MIN || t.length > BANK_ANSWER_MAX) return false;
  if (/@/.test(t) || /https?:\/\/|www\./i.test(t)) return false;
  if (/\p{N}{6,}/u.test(t.replace(/[\s.-]/g, ''))) return false;
  const first = (customerName ?? '').trim().split(/\s+/)[0] ?? '';
  if (first.length >= 2 && t.toLowerCase().includes(first.toLowerCase())) return false;
  return true;
}

/**
 * Rule 154 — the assistant has no name of its own to a customer. Names it was given before (the old defaults, the
 * app's own name, and whatever a workspace's assistants are called) mark a kept answer that may never be said again:
 * one written before the rule could still say "I'm Lily".
 */
export const ASSISTANT_NAMES_EVER = ['Lily', '小雅', 'Nomi'] as const;

/** Does this answer say one of these names, as a word of its own (in a script without spaces, anywhere)? */
export function namesAnAssistant(answer: string, names: readonly string[]): boolean {
  const t = answer.normalize('NFKC').toLowerCase();
  for (const raw of [...ASSISTANT_NAMES_EVER, ...names]) {
    const n = raw.normalize('NFKC').trim().toLowerCase();
    if (n.length < 2) continue;
    if (DENSE.test(n) ? t.includes(n) : new RegExp(`(?<![\\p{L}\\p{N}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(t)) return true;
  }
  return false;
}
