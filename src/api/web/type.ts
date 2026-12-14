import { readFileSync } from 'node:fs';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { LOCALE_LABEL } from '../../core/owner/i18n/locale.js';
import { DESIGN_TOKENS } from '../../core/owner/tokens.js';

/**
 * THE TYPE, SERVED BY THE PRODUCT ITSELF (the design pass, 2026-09-29).
 *
 * Rule 184 (2026-12-14): Inter for Latin, Vazirmatn for Arabic and Noto Sans SC for Chinese, with Noto after them
 * for any character they do not draw.
 *
 * Before that: Noto, one family drawn across scripts: Sans for what the product says, Serif
 * for what a person said, in Latin, Chinese and Arabic. The files are vendored
 * in `assets/fonts/` by `tools/fonts.mjs`, each named by its content, so the
 * route can let a browser keep it for good. Never from Google: its font
 * servers are blocked or unreliable in mainland China, and every page would
 * hand the owner's address to a processor /privacy does not name.
 *
 * Each face draws only its own characters (`unicode-range`, cut by the tool to
 * what the file really holds), so a page fetches the files for the characters
 * on it and nothing else.
 *
 * THE TYPE PASS (2026-10-04). The three Sans faces are variable: one file per
 * slice draws every weight from light 300 to bold 700, declared as that range.
 * The Serif voice stays at 400.
 *
 * TWO SHEETS, CHOSEN BY THE PAGE'S CHARACTERS. The Chinese faces' rules alone
 * are most of the weight (about 185 KB of rules), so only a page that needs
 * them carries them: a Chinese page, and any page whose words hold a Chinese
 * character the first sheet does not draw — a customer's name, a business
 * called 义乌宏发 on an English page. Before, those were drawn by the device's
 * own font, the one silent fallback left in the app (TYPE-ICONS-TRUTH §1.3).
 * The first sheet also draws the language switch's own names (中文 is in its
 * Chinese slices), so a door page in English needs nothing more.
 *
 * A PUBLIC PAGE carries its rules inside itself (`facesFor`): exactly the faces
 * its characters need, so a stranger's first page is set in the product's type
 * too, with nothing to fetch before it can be read.
 *
 * `dist/` mirrors `src/`, so `../../../assets/` is the repository root from
 * both `src/api/web/` and `dist/api/web/`.
 */

const DIR = new URL('../../../assets/fonts/', import.meta.url);

type Face = {
  readonly family: string;
  /** A number for a file drawn at one weight; [first, last] for a variable file. */
  readonly weight: number | readonly [number, number];
  readonly set: 'base' | 'zh' | 'split' | 'site';
  readonly file: string; readonly unicodeRange: string;
};

const FACES: readonly Face[] = (JSON.parse(readFileSync(new URL('faces.json', DIR), 'utf8')) as { faces: Face[] }).faces;
const NAMED = new Set(FACES.map((f) => f.file));

/** `U+0041-005A,U+00E9` → its spans of code points. */
const spans = (range: string): (readonly [number, number])[] => range.split(',').map((part) => {
  const [a, b] = part.replace(/^U\+/, '').split('-');
  return [parseInt(a!, 16), parseInt(b ?? a!, 16)] as const;
});
const SPANS = new Map(FACES.map((f) => [f, spans(f.unicodeRange)] as const));
const draws = (f: Face, cp: number): boolean => SPANS.get(f)!.some(([a, b]) => cp >= a && cp <= b);

const weightOf = (f: Face): string => (typeof f.weight === 'number' ? String(f.weight) : f.weight.join(' '));
const face = (f: Face): string =>
  `@font-face { font-family:"${f.family}"; font-style:normal; font-weight:${weightOf(f)}; font-display:swap; `
  + `src:url(/assets/${f.file}) format("woff2"); unicode-range:${f.unicodeRange}; }`;

/** The characters of the language switch's own names: every page may show them. */
const SWITCH = new Set([...Object.values(LOCALE_LABEL).join('')].map((c) => c.codePointAt(0)!));
/** The Chinese Sans slices that draw the switch's names (中, 文). */
const SWITCH_HAN = FACES.filter((f) => f.set === 'zh' && f.family === 'Noto Sans SC' && [...SWITCH].some((cp) => cp > 0x2e7f && draws(f, cp)));
const BASE = [...FACES.filter((f) => f.set === 'base'), ...SWITCH_HAN];

/** The Latin and Arabic faces, and the switch's Chinese: every page's. */
export const TYPE_CSS = BASE.map(face).join('\n');
/** …and every Chinese face with them: a page with Chinese words. */
export const TYPE_ZH_CSS = FACES.filter((f) => f.set !== 'split' && f.set !== 'site').map(face).join('\n');
/**
 * Homepage V9 (2026-12-03): the public site's own faces. Newsreader (set 'site') is cut to the Latin characters the
 * site uses, with its italic fixed at one weight for the closing line, under the short name NR. The sans is Inter's
 * own Latin slices (rule 184, 2026-12-14), the same files as the app, so a visitor who signs in fetches no other
 * sans. It is declared under the short name IN. No other page carries these rules.
 */
const SITE_SANS = FACES.filter((f) => f.family === 'Inter' && /^inter-latin(-ext)?-opsz-/.test(f.file));
export const SITE_FACES_CSS = [
  ...FACES.filter((f) => f.set === 'site').map((f) =>
    `@font-face{font-family:NR;font-style:${f.family.endsWith('Italic') ? 'italic' : 'normal'};`
    + `font-weight:${weightOf(f)};font-display:swap;src:url(/assets/${f.file}) format("woff2");unicode-range:${f.unicodeRange}}`),
  ...SITE_SANS.map((f) => `@font-face{font-family:IN;font-style:normal;font-weight:${weightOf(f)};font-display:swap;`
    + `src:url(/assets/${f.file}) format("woff2");unicode-range:${f.unicodeRange}}`),
].join('\n');
/* The UI correction (2026-11-13): the Split sheet's two serif faces (`tools/fonts-split.mjs`, set 'split') are served to no page
   any more — the working app is one sans. Their files stay vendored and listed; no sheet declares them. */

/** Every code point a Chinese face draws that the first sheet does not. */
const ZH_ONLY = (() => {
  const base = new Set<number>();
  for (const f of BASE) for (const [a, b] of SPANS.get(f)!) for (let c = a; c <= b; c++) base.add(c);
  const only = new Set<number>();
  for (const f of FACES) if (f.set === 'zh') for (const [a, b] of SPANS.get(f)!) for (let c = a; c <= b; c++) if (!base.has(c)) only.add(c);
  return only;
})();

/**
 * Which of the two a page links: a Chinese page the second, and any other page
 * the second only when its words hold a character only a Chinese face draws.
 */
export const typeSetFor = (locale: Locale, html = ''): 'base' | 'zh' => {
  if (locale === 'zh') return 'zh';
  for (const ch of html) {
    const cp = ch.codePointAt(0)!;
    if (cp > 0x2e7f && ZH_ONLY.has(cp)) return 'zh';
  }
  return 'base';
};

/**
 * A public page's own faces: for each of its characters, the face the browser
 * will draw it with — the first family in the page's order (`DESIGN_TOKENS.font`)
 * that has it — and the voice's too when the page sets anything in it. The
 * page stays complete without them — every order ends in the device's fonts,
 * and `swap` draws the words at once — so they are an enhancement, never a
 * thing to wait for.
 */
export function facesFor(text: string, voice: boolean, locale: Locale): string {
  const index = drawnBy();
  const orders = [familiesOf(DESIGN_TOKENS.font.family[locale === 'zh' || locale === 'ar' ? locale : 'en'])];
  if (voice) orders.push(familiesOf(DESIGN_TOKENS.font.voice[locale === 'zh' || locale === 'ar' ? locale : 'en']));
  const used = new Set<Face>();
  const seen = new Set<number>();
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (seen.has(cp)) continue;
    seen.add(cp);
    const drawing = index.get(cp) ?? [];
    for (const order of orders) {
      for (const family of order) {
        const f = drawing.find((x) => x.family === family);
        if (f) { used.add(f); break; }
      }
    }
  }
  return FACES.filter((f) => used.has(f)).map(face).join('\n');
}

/** `"Noto Sans", "Noto Sans SC", system-ui` → the quoted families, in order. */
const familiesOf = (stack: string): string[] => [...stack.matchAll(/"([^"]+)"/g)].map((m) => m[1]!);

/** Code point → the faces that draw it; made once, on the first public page. */
let INDEX: Map<number, Face[]> | null = null;
function drawnBy(): Map<number, Face[]> {
  if (INDEX) return INDEX;
  const made = new Map<number, Face[]>();
  for (const f of FACES) for (const [a, b] of SPANS.get(f)!) for (let c = a; c <= b; c++) {
    const at = made.get(c);
    if (at) at.push(f); else made.set(c, [f]);
  }
  INDEX = made;
  return made;
}

const read = new Map<string, Buffer>();

/**
 * The font file an address under `/assets/` names, or null. Only a name the
 * manifest lists is ever read — never a path built from the request.
 */
export function fontAt(file: string): Buffer | null {
  if (!NAMED.has(file)) return null;
  let bytes = read.get(file);
  if (!bytes) {
    bytes = readFileSync(new URL(file, DIR));
    read.set(file, bytes);
  }
  return bytes;
}

/**
 * Today as Nomi's face (rule 166; the owner's mockups, 2026-12-11) — the display serif for Today's title, headings and
 * big figures: the vendored variable Newsreader (set 'split'), Latin only, under the name "Face Serif". A character it
 * does not draw falls to the app's sans, so Arabic and Chinese words stay in the sans.
 */
export const FACES_DISPLAY_CSS = FACES.filter((f) => f.set === 'split' && f.family.startsWith('Newsreader')).map((f) =>
  `@font-face{font-family:"Face Serif";font-style:normal;font-weight:${weightOf(f)};font-display:swap;src:url(/assets/${f.file}) format("woff2");unicode-range:${f.unicodeRange}}`).join('\n');
