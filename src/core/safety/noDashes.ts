/**
 * NO DASHES IN WHAT A CUSTOMER READS (rule 180; the owner, 2026-12-14: "the -- in the texts, nomi should never use
 * them").
 *
 * A model writes "Thanks — happy to help" and "Sure -- which size?" out of habit; a seller typing on a phone does not.
 * Every reply the assistant gives a customer is made dash-free as the turn's last step (`computeTurn`), whoever wrote
 * it: the writer, a fixed sentence, a taught answer, a kept answer. The fixed sentences are written without one too,
 * so this is a net, not the source.
 *
 * What goes: the em dash (—), the en dash (–), the other long dashes (‒ ― ⸺ ⸻ ﹘ ︱ ︲) and two or more hyphens
 * ("--"). Each becomes the sentence's own mark: a comma between two parts ("Thanks — someone" → "Thanks, someone"),
 * the Chinese comma between Chinese words (谢谢——我们 → 谢谢，我们), the Arabic comma beside Arabic. A dash that starts a
 * line, ends one or stands before a full stop says nothing and is dropped.
 *
 * What stays: a single hyphen ("T-shirt", "-$1,200", "ZX-300", a date "2026-12-14"); a range of figures, whose dash
 * becomes a hyphen and keeps its meaning ("3–5 days" → "3-5 days"); and a web address, letter for letter. Pure; no I/O.
 */

/** Every dash a customer should not see. Two or more hyphens count as one. */
const DASH = '(?:[\\u2012-\\u2015\\u2E3A\\u2E3B\\uFE58\\uFE31\\uFE32]+|-{2,})';

/** A web address or an e-mail address: never changed. */
const KEEP = /(?:https?:\/\/|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+/giu;

const HAN = /[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}]/u;
const ARABIC = /\p{sc=Arabic}/u;

/** A range of figures: "3–5", "10 — 12", "9--5". The dash becomes one hyphen. */
const RANGE = new RegExp(`(\\d)[ \\t\\u00a0]*${DASH}[ \\t\\u00a0]*(?=\\d)`, 'gu');
/** A dash at the start of a line (a list mark or an opening): dropped. */
const LEADING = new RegExp(`^([ \\t]*)${DASH}[ \\t\\u00a0]*`, 'gmu');
/** A dash at the end of a line, or before a mark that ends or breaks a sentence: dropped. */
const TRAILING = new RegExp(`[ \\t\\u00a0]*${DASH}[ \\t\\u00a0]*(?=$|[.!?。！？,，、;；:：…)\\]）」』"”'’])`, 'gmu');
/** Any other dash, with the spaces round it: the sentence's comma. */
const INNER = new RegExp(`[ \\t\\u00a0]*${DASH}[ \\t\\u00a0]*`, 'gu');

function plainPart(s: string): string {
  let out = s.replace(RANGE, '$1-');
  out = out.replace(LEADING, '$1');
  out = out.replace(TRAILING, '');
  out = out.replace(INNER, (m: string, offset: number, whole: string) => {
    const before = whole.slice(0, offset).trimEnd().slice(-1);
    const after = whole.slice(offset + m.length).trimStart().slice(0, 1);
    if (HAN.test(before) || HAN.test(after)) return '，';
    if (ARABIC.test(before) || ARABIC.test(after)) return '، ';
    return ', ';
  });
  // A comma the dash left beside another mark: "Thanks, , " / "Hi,." → one mark.
  return out
    .replace(/([,，、،])\s*([,，、،])/gu, '$1')
    .replace(/[,，、،]\s*([.!?。！？;；:：])/gu, '$1');
}

/** The text with no dash a customer would read; every other character as it was. */
export function noDashes(text: string): string {
  if (!new RegExp(DASH, 'u').test(text)) return text;
  let out = '';
  let last = 0;
  for (const m of text.matchAll(KEEP)) {
    out += plainPart(text.slice(last, m.index));
    out += m[0];
    last = m.index + m[0].length;
  }
  return out + plainPart(text.slice(last));
}

/** True when the text holds a dash a customer should not see (the tests' check). */
export function hasDash(text: string): boolean {
  const outside = text.replace(KEEP, ' ');
  return new RegExp(DASH, 'u').test(outside);
}
