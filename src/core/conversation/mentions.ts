/**
 * Rule 177 — WHO A NOTE OR A TEAM MESSAGE NAMES. "@" and a teammate's name, as they are called on the team: their
 * whole name or its first word, any case, any width (NFKC). The longest name that fits wins, so "@Ana Lima" is Ana
 * Lima and not Ana when both are on the team; a first word two people share names neither (ask for the whole name).
 * The writer never names themselves. Pure: the caller brings the people, and gets back who was named and where.
 */
export type MentionPerson = { readonly id: string; readonly name: string };
export type MentionHit = { readonly id: string; readonly start: number; readonly end: number };

const fold = (s: string): string => s.normalize('NFKC').toLocaleLowerCase();
/** Lower case letter by letter, keeping every position where it was (a letter whose lower case is longer stays). */
const foldInPlace = (s: string): string => Array.from(s, (c) => { const l = c.toLowerCase(); return l.length === c.length ? l : c; }).join('');
const LETTER = /[\p{L}\p{N}_]/u;

/** Each name a person answers to: the whole name, and its first word when no one else's starts the same. */
function callNames(people: readonly MentionPerson[]): readonly { readonly id: string; readonly key: string }[] {
  const firsts = new Map<string, number>();
  for (const p of people) {
    const first = fold(p.name.trim().split(/\s+/)[0] ?? '');
    if (first) firsts.set(first, (firsts.get(first) ?? 0) + 1);
  }
  const out: { id: string; key: string }[] = [];
  for (const p of people) {
    const whole = fold(p.name.trim().replace(/\s+/g, ' '));
    if (!whole) continue;
    out.push({ id: p.id, key: whole });
    const first = whole.split(' ')[0]!;
    if (first !== whole && firsts.get(first) === 1) out.push({ id: p.id, key: first });
  }
  return out.sort((a, b) => b.key.length - a.key.length);
}

/**
 * Every "@name" in the text that is someone on the team, in order; the writer is left out. Positions are in the text
 * as given once NFKC-normalised (`text.normalize('NFKC')`), which is how notes and messages are kept.
 */
export function findMentions(text: string, people: readonly MentionPerson[], writerId: string | null = null): readonly MentionHit[] {
  const names = callNames(people);
  const folded = foldInPlace(text.normalize('NFKC'));
  const hits: MentionHit[] = [];
  for (let i = folded.indexOf('@'); i !== -1; i = folded.indexOf('@', i + 1)) {
    if (i > 0 && LETTER.test(folded[i - 1]!)) continue;   // an e-mail address, not a mention
    const rest = folded.slice(i + 1);
    const hit = names.find((n) => rest.startsWith(n.key) && !LETTER.test(rest[n.key.length] ?? ' '));
    if (!hit || hit.id === writerId) continue;
    hits.push({ id: hit.id, start: i, end: i + 1 + hit.key.length });
    i += hit.key.length;
  }
  return hits;
}

/** Who was named, each once, in the order first named. */
export const mentionedIds = (hits: readonly MentionHit[]): readonly string[] => [...new Set(hits.map((h) => h.id))];
