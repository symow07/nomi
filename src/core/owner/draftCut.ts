/**
 * Jury fix D5 (DESK-29, AGENT-6) — taking a claim or a figure out of a draft, from the draft card.
 *
 * The card says each thing it cannot vouch for in a whole sentence, and offers to remove it. Removing takes out the
 * clause that carries it ("…FOB Ningbo, lead time 25 days, CE certified." loses ", CE certified"), or the whole
 * sentence when the sentence is one clause. Nothing here sends: the route keeps what is left as the owner's edit, or
 * sends it only when the owner pressed "Remove … and send" and every cut was clean.
 *
 * Clean: what was taken out holds no figure and no currency sign beyond the phrase itself. "$1.45/pc FOB Ningbo" is
 * not a clean cut of "FOB": the price would go with it. Then only the phrase is taken out, and the reply is never sent
 * in the same press: the owner reads it first.
 */

import { detectClaims, type DetectedClaim } from '../safety/claims.js';

/** A sentence ends at . ! ? before a space or the end (never "1.45"), at 。！？, or at a line break. */
const SENTENCE_END = /[.!?](?=\s|$)|[。！？]|\n/gu;
/** A clause ends at a comma or semicolon before a space (never "1,000"), or at a CJK or Arabic comma. */
const CLAUSE_SEP = /[,;](?=\s)\s*|[，；、،؛]\s*/gu;

export type Cut = {
  /** The draft with the clause (or sentence, or phrase) taken out, its spacing tidied. */
  readonly text: string;
  /** What was taken out, as it stood. */
  readonly removed: string;
  /** Nothing but the phrase went: no figure, no currency sign with it. */
  readonly clean: boolean;
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where the phrase stands (case aside), or null. */
function find(text: string, phrase: string): { at: number; len: number } | null {
  if (!phrase.trim()) return null;
  // A figure is found whole: "2" is not the 2 of "12 days", nor of "2.5".
  const before = /^\p{Nd}/u.test(phrase) ? '(?<![\\p{Nd}.,])' : '';
  const after = /\p{Nd}$/u.test(phrase) ? '(?![\\p{Nd}]|[.,]\\p{Nd})' : '';
  const m = new RegExp(before + escapeRe(phrase) + after, 'iu').exec(text);
  return m ? { at: m.index, len: m[0].length } : null;
}

type Span = { start: number; end: number; termEnd: number };

function sentenceAround(text: string, at: number, len: number): Span {
  let start = 0;
  let end = text.length;
  let termEnd = text.length;
  for (const m of text.matchAll(SENTENCE_END)) {
    const mEnd = m.index + m[0].length;
    if (mEnd <= at) { start = mEnd; continue; }
    if (m.index >= at + len) { end = m.index; termEnd = mEnd; break; }
  }
  return { start, end, termEnd };
}

type Clause = { start: number; end: number; sepBefore: number | null; sepAfterEnd: number | null };

function clausesOf(body: string): Clause[] {
  const out: Clause[] = [];
  let start = 0;
  let sepBefore: number | null = null;
  for (const m of body.matchAll(CLAUSE_SEP)) {
    out.push({ start, end: m.index, sepBefore, sepAfterEnd: m.index + m[0].length });
    sepBefore = m.index;
    start = m.index + m[0].length;
  }
  out.push({ start, end: body.length, sepBefore, sepAfterEnd: null });
  return out;
}

const tidy = (s: string): string => s
  .replace(/[ \t]{2,}/g, ' ')
  .replace(/[ \t]+([.,;!?。，；！？])/gu, '$1')
  .replace(/^[ \t]+|[ \t]+$/gm, '')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

const upperFirst = (s: string): string => s.replace(/^(\s*)(\p{Ll})/u, (_, sp: string, c: string) => sp + c.toUpperCase());

const carriesFigure = (removed: string, phrase: string): boolean =>
  /[\p{Nd}\p{Sc}]/u.test(removed.replace(new RegExp(escapeRe(phrase), 'giu'), ' '));

/** The clause that carries the phrase, as the card quotes it; the sentence when it is one clause. Null: not there. */
export function clauseOf(text: string, phrase: string): string | null {
  const f = find(text, phrase);
  if (!f) return null;
  const s = sentenceAround(text, f.at, f.len);
  const body = text.slice(s.start, s.end);
  const rel = f.at - s.start;
  const c = clausesOf(body).find((x) => rel >= x.start && rel + f.len <= x.end);
  return (c ? body.slice(c.start, c.end) : body).trim();
}

/**
 * Take the phrase's clause out of the draft. Null: the phrase is not in it. When the clause carries a figure or a
 * price beyond the phrase, only the phrase goes, and the cut is not clean.
 */
export function cutPhrase(text: string, phrase: string): Cut | null {
  const f = find(text, phrase);
  if (!f) return null;
  const s = sentenceAround(text, f.at, f.len);
  const body = text.slice(s.start, s.end);
  const rel = f.at - s.start;
  const clauses = clausesOf(body);
  const k = clauses.findIndex((x) => rel >= x.start && rel + f.len <= x.end);

  let from: number;
  let to: number;
  if (clauses.length > 1 && k >= 0) {
    const c = clauses[k]!;
    // The separator before it goes with it; the first clause takes the separator after it instead.
    [from, to] = c.sepBefore !== null ? [s.start + c.sepBefore, s.start + c.end] : [s.start + c.start, s.start + (c.sepAfterEnd ?? c.end)];
  } else {
    [from, to] = [s.start, s.termEnd];
  }
  const removed = text.slice(from, to);
  if (carriesFigure(removed, text.slice(f.at, f.at + f.len))) {
    return { text: tidy(text.slice(0, f.at) + text.slice(f.at + f.len)), removed: text.slice(f.at, f.at + f.len), clean: false };
  }
  const before = text.slice(0, from);
  let after = text.slice(to);
  // The sentence's first clause went: the next one now opens the sentence.
  if (clauses.length > 1 && k === 0 && /^\s*\p{Lu}/u.test(body)) after = upperFirst(after);
  return { text: tidy(before + after), removed, clean: true };
}

/** The claims a draft makes that the business has not allowed (`kind:key` in `allowed`), each once, in the order written. */
export function openClaims(text: string, allowed: readonly string[]): DetectedClaim[] {
  const seen = new Set<string>();
  return detectClaims(text).filter((c) => {
    const id = `${c.kind}:${c.claimKey}`;
    if (allowed.includes(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * "Remove 'CE certified' and send" — every open claim taken out, one after another. Null when one of them cannot be
 * taken out cleanly, or nothing would be left: then nothing is sent, and the owner edits the reply.
 */
export function cutClaims(text: string, claims: readonly DetectedClaim[]): string | null {
  let out = text;
  for (const c of claims) {
    const cut = cutPhrase(out, c.matchedText);
    if (cut === null) continue;   // already gone with an earlier clause
    if (!cut.clean) return null;
    out = cut.text;
  }
  return out.trim() ? out : null;
}
