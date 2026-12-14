import { noDashes } from './noDashes.js';

/**
 * PLAIN TEXT, AS A PERSON TYPES IT IN A CHAT (rule 149, the owner, 2026-12-09: "without any underscores that AI keeps
 * typing").
 *
 * A model writes markdown out of habit: `**bold**`, `_italic_`, `# Heading`, `- ` lists, `[text](link)`, backticks.
 * Instagram, Messenger, e-mail and TikTok show those marks as they are, and WhatsApp turns half of them into styling
 * no seller types. So the assistant's words are made plain before anything reads them: the guards, the draft the
 * owner sees, the send.
 *
 * What is kept: every word, every figure, every line break, a numbered line ("1. "), and an underscore or asterisk
 * INSIDE a word or a link (`snake_case`, `a_b@shop.com`, `https://x.com/a_b`), which is not markdown.
 *
 * Made plain where the writer's words are read (`src/llm/anthropic.ts`), so every later reader sees plain words. The
 * owner's own words (a taught answer, a reply typed or edited) are theirs and are never changed. Pure; no I/O.
 */

/** Emphasis around words: `**x**`, `__x__`, `*x*`, `_x_`, `~~x~~` — at a word's edge, never inside one. */
const PAIRED = [
  /\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*/g,
  /(?<![\p{L}\p{N}_])__(?=\S)([^_\n]+?)(?<=\S)__(?![\p{L}\p{N}_])/gu,
  /~~(?=\S)([^~\n]+?)(?<=\S)~~/g,
  /(?<![\p{L}\p{N}*])\*(?=\S)([^*\n]+?)(?<=\S)\*(?![\p{L}\p{N}*])/gu,
  /(?<![\p{L}\p{N}_/@.:])_(?=\S)([^_\n]+?)(?<=\S)_(?![\p{L}\p{N}_])/gu,
] as const;

/** A markdown link: `[words](https://…)` → `words: https://…` (or the address alone when the words are it). */
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g;

/** `code` → code. */
const TICKS = /`([^`\n]+)`/g;

export function plainText(text: string): string {
  let s = text.replace(/\r\n?/g, '\n').replace(/```[a-z]*\n?/gi, '');
  s = s.replace(LINK, (_m, words: string, url: string) => (words.trim() === url ? url : `${words.trim()}: ${url}`));
  s = s.replace(TICKS, '$1');
  // Twice: `***x***` and `**_x_**` are emphasis inside emphasis.
  for (let i = 0; i < 2; i++) for (const re of PAIRED) s = s.replace(re, '$1');
  s = s.split('\n').map((line) => line
    // A heading: `## Sizes` → `Sizes`.
    .replace(/^\s{0,3}#{1,6}\s+/, '')
    // A bullet: `- x`, `* x`, `• x`, `+ x` → `x`. A numbered line stays as it is.
    .replace(/^\s*(?:[-*+•▪●]|–)\s+/, '')
    // A quote mark: `> x` → `x`.
    .replace(/^\s*>\s?/, '')
    // A rule line (`---`, `***`, `___`) says nothing.
    .replace(/^\s*([-*_])(?:\s*\1){2,}\s*$/, '')
    .replace(/[ \t]+$/, ''))
    .join('\n');
  // Marks left alone at a word's edge, with no partner: `**Price:` → `Price:`.
  s = s.replace(/(^|\s)(\*\*|__)(?=\S)/g, '$1').replace(/(?<=\S)(\*\*|__)(?=\s|$|[.,!?;:])/g, '');
  // Rule 180 — no em dash, en dash or "--" either: a seller typing on a phone uses none.
  return noDashes(s).replace(/\n{3,}/g, '\n\n').trim();
}
