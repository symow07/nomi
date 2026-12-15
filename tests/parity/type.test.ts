import { describe, it, expect } from 'vitest';
import { readdir, readFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import Fastify from 'fastify';
import { DESIGN_TOKENS } from '../../src/core/owner/tokens.js';
import { cssVariables } from '../../src/core/owner/css.js';
import { shell, loginPage, stylesheetAt, publicDocument } from '../../src/api/web/layout.js';
import { renderPrivacy } from '../../src/api/web/legal.js';
import { renderUnsubscribed } from '../../src/api/web/unsubscribe.js';
import { DEFAULT_PROCESSOR, HOSTING } from '../../src/core/legal/processors.js';
import { FACES_DISPLAY_CSS, SITE_FACES_CSS } from '../../src/api/web/type.js';
import { registerWebApp } from '../../src/api/web/app.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { sheetLinks } from './linked-css.js';
// @ts-expect-error — a tool's own module, plain JavaScript
import { woff2Characters, parseUnicodeRange, isIgnorable } from '../../tools/lib/woff2.mjs';

/**
 * THE TYPE (the design pass, decided 2026-09-29; the plan's §7; the type pass,
 * 2026-10-04).
 *
 *   · one font order per language, each led by its own Noto face, and every
 *     order naming all three scripts — no word falls to the device;
 *   · the faces are the product's own files, never Google's;
 *   · the Sans is variable: five weights, light 300 to bold 700, from one file
 *     per slice; no file is kept that no page can draw with;
 *   · every face promises only the characters its file draws;
 *   · a page fetches only the faces its characters need, and links the Chinese
 *     faces' rules only when its characters need them;
 *   · a public page carries its own faces' rules, so a stranger's first page is
 *     set in the product's type too, and still needs nothing fetched to read.
 */

const FONTS = new URL('../../assets/fonts/', import.meta.url);
type Face = { family: string; weight: number | [number, number]; set: 'base' | 'zh' | 'split' | 'site'; file: string; unicodeRange: string };
const manifest = async () => JSON.parse(await readFile(new URL('faces.json', FONTS), 'utf8')) as { faces: Face[]; versions: Record<string, string> };
const first = (stack: string) => /^"([^"]+)"/.exec(stack)?.[1];
const page = (locale: 'en' | 'zh' | 'ar' | 'es', body = '') => shell({ title: 'T', active: 'home', locale, path: '/app', bodyHtml: body });
const typeHref = (html: string) => sheetLinks(html).find((h) => /\/assets\/type(zh)?\./.test(h))!;
const typeSheet = (html: string) => stylesheetAt(typeHref(html).slice('/assets/'.length))!.css;
const SANS = ['Inter', 'Noto Sans', 'Noto Sans SC', 'Vazirmatn', 'Noto Sans Arabic'];

describe('one font order per language', () => {
  it('each language leads with its own face, for the product and for speech — and names the other two scripts after it', () => {
    const { family, voice } = DESIGN_TOKENS.font;
    // Rule 184 (2026-12-14): Inter leads Latin, Vazirmatn Arabic, Noto Sans SC Chinese.
    expect([first(family.en), first(family.zh), first(family.ar)]).toEqual(['Inter', 'Noto Sans SC', 'Vazirmatn']);
    // Speech is in the same sans since the app became one (2026-11-13); its serif files left on 2026-12-16.
    expect(voice).toEqual(family);
    for (const stack of Object.values(family)) {
      expect(stack).not.toMatch(/apple-system|PingFang|Songti|ui-serif/);
    }
    // The type pass: العربية on a Chinese page was Geeza Pro, 陈莉 on an Arabic page PingFang.
    for (const stack of Object.values(family)) for (const f of SANS) expect(stack, f).toContain(`"${f}"`);
  });

  it('the page wears its language\'s order, line heights and tracking: Latin in :root, Chinese and Arabic keyed on <html lang>', () => {
    const css = cssVariables();
    const f = DESIGN_TOKENS.font;
    expect(css).toContain(`--font-family: ${f.family.en};`);
    expect(css).toContain(`--font-display: ${f.display.en};`);
    expect(css).toContain(`--line-height-tight: ${f.lineHeightTight.en};`);
    expect(css).toContain(`--tracking-tight: ${f.trackingTight.en};`);
    expect(css).toContain(`--tracking-body: ${f.trackingBody.en};`);
    for (const l of ['zh', 'ar'] as const) {
      expect(css).toContain(`html[lang="${l}"] { --line-height: ${f.lineHeight[l]}; --font-family: ${f.family[l]}; --font-voice: ${f.voice[l]}; `
        // Rule 166: Today's face serif, its language's sans after it for any character it does not draw.
        + `--font-display: ${f.display[l]}; `
        + `--line-height-tight: ${f.lineHeightTight[l]}; --tracking-tight: ${f.trackingTight[l]}; --tracking-body: ${f.trackingBody[l]}; }`);
      // Chinese and Arabic take no tracking: it opens gaps in joined letters and between characters
      expect(f.trackingTight[l]).toBe('0');
      expect(f.trackingBody[l]).toBe('0');
    }
  });
});

describe('the faces are the product\'s own', () => {
  it('each sheet declares the faces its page leads with: each from 300 to 700', () => {
    for (const [locale, families] of [
      ['en', ['Inter', 'Vazirmatn', 'Noto Sans', 'Noto Sans Arabic']],
      ['ar', ['Inter', 'Vazirmatn', 'Noto Sans', 'Noto Sans Arabic']],
      ['zh', ['Noto Sans SC', 'Inter', 'Vazirmatn', 'Noto Sans', 'Noto Sans Arabic']],
    ] as const) {
      const css = typeSheet(page(locale));
      for (const f of families) {
        expect(css, `${locale} ${f}`).toMatch(new RegExp(`font-family:"${f}"; font-style:normal; font-weight:300 700;`));
      }
      expect(css).toContain('font-display:swap');
      expect(css).not.toMatch(/font-weight:(600|500|700);/);
    }
  });

  it('a page links the Chinese faces only when its characters need them — a Chinese page, or a Chinese name on any other', () => {
    expect(typeHref(page('zh'))).toMatch(/\/typezh\./);
    expect(typeHref(page('en'))).toMatch(/\/type\./);
    expect(typeHref(page('ar', '<p>مرحبا Hello</p>'))).toMatch(/\/type\./);
    // the type pass: a customer or a business called 义乌宏发 on an English page is drawn by Noto, not the device
    expect(typeHref(page('en', '<p>义乌宏发日用品厂</p>'))).toMatch(/\/typezh\./);
    expect(typeHref(page('es', '<p>陈莉</p>'))).toMatch(/\/typezh\./);
    // the language switch's own names are in the first sheet: 中文 alone needs nothing more
    expect(typeHref(page('en', '<p>中文 · العربية</p>'))).toMatch(/\/type\./);
    expect(typeSheet(page('en'))).not.toMatch(/Noto Serif|Naskh/);
    expect(typeSheet(page('en')).length).toBeLessThan(20_000);
    // the door links the same sheets as the shell, by the same rule
    expect(typeHref(loginPage({ locale: 'zh', path: '/login' }))).toBe(typeHref(page('zh')));
    expect(typeHref(loginPage({ locale: 'en', path: '/login' }))).toBe(typeHref(page('en')));
  });

  it('the Sans is variable 300–700; every face is a file that is really there, named by its content', async () => {
    const { faces, versions } = await manifest();
    expect(faces.length).toBeGreaterThan(100);
    for (const f of faces) {
      if (f.set === 'split') expect(Array.isArray(f.weight), f.file).toBe(true);   // Today's display serif
      else if (f.set === 'site') expect(f.family, f.file).toMatch(/ Site( Italic)?$/);   // the public site's own three (V9)
      else { expect(SANS, f.file).toContain(f.family); expect(f.weight, f.file).toEqual([300, 700]); }
      expect(f.file).toMatch(/^[a-z0-9-]+\.[0-9a-f]{16}\.woff2$/);
      expect(existsSync(new URL(f.file, FONTS)), f.file).toBe(true);
    }
    expect(Object.keys(versions).sort()).toEqual(['variable/inter', 'variable/newsreader', 'variable/noto-sans', 'variable/noto-sans-arabic', 'variable/noto-sans-sc', 'variable/vazirmatn']);
    // …and nothing in the folder that the manifest does not name, but the manifest and the licence
    const listed = new Set([...faces.map((f) => f.file), 'faces.json', 'OFL.txt']);
    expect((await readdir(FONTS)).filter((n) => !listed.has(n))).toEqual([]);
    const ofl = await readFile(new URL('OFL.txt', FONTS), 'utf8');
    expect(ofl).toMatch(/SIL Open Font License, Version 1\.1/);
    for (const pkg of ['@fontsource-variable/noto-sans ', '@fontsource-variable/noto-sans-sc ', '@fontsource-variable/noto-sans-arabic ',
      '@fontsource-variable/inter ', '@fontsource-variable/vazirmatn ']) expect(ofl, pkg).toContain(`── ${pkg}`);
    // Rule 184: the site's Hanken Grotesk is gone; the site's sans is Inter, the app's own files.
    expect(ofl).not.toContain('── Hanken Grotesk');
    expect(faces.some((f) => f.family.startsWith('Hanken'))).toBe(false);
  });

  it('every face promises only the characters its file draws (the symbols slice claimed ○ ✓ ✦ and drew none) — or ones that need no glyph', async () => {
    const { faces } = await manifest();
    const promisedNotDrawn: string[] = [];
    for (const f of faces) {
      const drawn: Set<number> = woff2Characters(readFileSync(new URL(f.file, FONTS)));
      for (const [a, b] of parseUnicodeRange(f.unicodeRange) as [number, number][]) {
        for (let c = a; c <= b; c++) if (!drawn.has(c) && !isIgnorable(c)) { promisedNotDrawn.push(`${f.file} U+${c.toString(16)}`); break; }
      }
    }
    expect(promisedNotDrawn).toEqual([]);
    // the direction marks and isolates every Arabic figure is wrapped in stay with the faces that named them
    const arabicLatin = faces.find((f) => f.file.startsWith('noto-sans-arabic-latin-wght-'))!;
    for (const c of [0x200f, 0x2066, 0x2068, 0x2069]) {
      expect((parseUnicodeRange(arabicLatin.unicodeRange) as [number, number][]).some(([a, b]) => c >= a && c <= b), `U+${c.toString(16)}`).toBe(true);
    }
    for (const mark of [0x25cb, 0x2713, 0x2715, 0x2726]) {
      expect(faces.filter((f) => (parseUnicodeRange(f.unicodeRange) as [number, number][]).some(([a, b]) => mark >= a && mark <= b))
        .map((f) => f.family), `U+${mark.toString(16)}`).toEqual(mark === 0x25cb || mark === 0x2713 ? ['Noto Sans SC'] : []);
    }
  });

  // The owner, 2026-12-16: "there are dozens of fonts. Remove the fonts that are not being used anymore." A browser takes
  // each character from the first family of the order that draws it, so a file that is first for none is never fetched.
  it('no font file is kept that no page can draw with', async () => {
    const { faces } = await manifest();
    const { family, voice, display } = DESIGN_TOKENS.font;
    const fetched = new Set(faces.filter((f) => f.set === 'split' || f.set === 'site').map((f) => f.file));   // declared by name: below
    for (const stack of [family, voice, display].flatMap((o) => Object.values(o))) {
      const taken = new Set<number>();
      for (const [, name] of stack.matchAll(/"([^"]+)"/g)) {
        const chars: number[] = [];
        for (const f of faces.filter((x) => x.family === name)) {
          for (const [a, b] of parseUnicodeRange(f.unicodeRange) as [number, number][]) for (let c = a; c <= b; c++) {
            if (!taken.has(c)) { fetched.add(f.file); chars.push(c); }
          }
        }
        for (const c of chars) taken.add(c);
      }
    }
    expect(faces.filter((f) => !fetched.has(f.file)).map((f) => f.file)).toEqual([]);
    // …and each serif file is declared by Today's sheet or the public site's.
    for (const f of faces.filter((x) => x.set === 'split' || x.set === 'site')) expect(FACES_DISPLAY_CSS + SITE_FACES_CSS, f.file).toContain(f.file);
  });

  it('nothing is fetched from Google — not a font, not a stylesheet', async () => {
    const hits: string[] = [];
    const walk = async (dir: URL): Promise<void> => {
      for (const e of await readdir(dir, { withFileTypes: true })) {
        if (e.isDirectory()) await walk(new URL(`${e.name}/`, dir));
        else if (e.name.endsWith('.ts') && /fonts\.googleapis|fonts\.gstatic/.test(await readFile(new URL(e.name, dir), 'utf8'))) hits.push(e.name);
      }
    };
    await walk(new URL('../../src/', import.meta.url));
    expect(hits).toEqual([]);
  });
});

describe('a public page is set in the product\'s type, and still needs nothing fetched to be read', () => {
  const FACTS = { processor: DEFAULT_PROCESSOR, hosting: HOSTING };
  const faces = (html: string) => [...html.matchAll(/@font-face \{ font-family:"([^"]+)"; [^}]*src:url\(\/assets\/([^)]+)\)/g)].map((m) => ({ family: m[1]!, file: m[2]! }));

  it('the rules for its own faces are in the page — no link, no script — for exactly its characters', () => {
    for (const l of LOCALES) {
      const html = renderPrivacy(l, null, FACTS);
      expect(html, l).not.toContain('<link');
      expect(html, l).not.toContain('<script');
      const fs = faces(html);
      expect(fs.length, l).toBeGreaterThan(0);
      expect(fs.map((f) => f.family), l).toContain(l === 'zh' ? 'Noto Sans SC' : l === 'ar' ? 'Vazirmatn' : 'Inter');
      // The alignment audit (K3, the owner's "do them", 2026-12-09): the legal heading is set like every door page's, in
      // the sans, so the page carries no serif face at all.
      expect(fs.some((f) => /Newsreader|Serif|Naskh/.test(f.family)), l).toBe(false);
      for (const f of fs) expect(existsSync(new URL(f.file, FONTS)), f.file).toBe(true);
    }
    // an English page carries no Chinese slice beyond the two that draw the switch's 中文, and no Arabic beyond its العربية
    const en = faces(renderPrivacy('en', null, FACTS));
    expect(en.filter((f) => f.family === 'Noto Sans SC').length).toBeLessThanOrEqual(2);
    expect(en.filter((f) => /Arabic|Vazirmatn/.test(f.family)).map((f) => f.file.split('.')[0])).toEqual(['vazirmatn-arabic-wght-normal']);
    // a page with no Chinese character, no switch, carries no Chinese face at all
    expect(faces(renderUnsubscribed('en')).filter((f) => f.family === 'Noto Sans SC')).toEqual([]);
  });

  it('a page whose own rules set the voice carries the same faces as any other: no serif is left to fetch', () => {
    const voiced = publicDocument({ locale: 'en', title: 'T', body: '<p class="voice">Hello</p>', extraCss: 'p.voice { font-family:var(--font-voice); }' });
    expect(faces(voiced).map((f) => f.family)).toEqual(['Inter']);
    expect(faces(publicDocument({ locale: 'en', title: 'T', body: '<p>Hello</p>' })).map((f) => f.family)).toEqual(['Inter']);
  });
});

describe('the route serves a face to anyone, kept for good; nothing else', () => {
  it('a listed file with its type; an unlisted or crafted name is 404', async () => {
    const app = Fastify({ logger: false });
    registerWebApp(app, {
      db: {} as never, sessionSecret: 'x'.repeat(64), accessCode: 'let-me-in',
      businessId: 'de300000-0000-4000-8000-0000000000b1', employeeName: 'Lily', avatar: '', provider: 'disabled',
      secureCookie: false, kickOutbound: async () => {}, resolveDns: async () => ({ spf: [], dkim: [], dmarc: [] }),
    });
    const { faces } = await manifest();
    const one = faces.find((f) => f.family === 'Noto Sans' && f.file.startsWith('noto-sans-latin-wght-'))!;
    const res = await app.inject({ method: 'GET', url: `/assets/${one.file}` });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('font/woff2');
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    expect(res.rawPayload.subarray(0, 4).toString('latin1')).toBe('wOF2');
    for (const bad of [
      `/assets/${one.file.replace(/\.[0-9a-f]{16}\./, '.0123456789abcdef.')}`,
      '/assets/faces.json', '/assets/OFL.txt', '/assets/..%2Ffonts%2Ffaces.json',
    ]) {
      expect((await app.inject({ method: 'GET', url: bad })).statusCode, bad).toBe(404);
    }
    await app.close();
  });
});
