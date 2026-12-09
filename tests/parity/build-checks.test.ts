import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { settingsApp, drawSettingsPage } from './settings-harness.js';
import { AREAS } from '../../src/api/web/sections.js';
import { NAV, CONTEXTUAL_ROUTES } from '../../src/api/web/layout.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { unisolatedFigures } from './isolates.js';
import { ENGLISH_ON_PURPOSE, BRANDS } from './english-on-purpose.js';
import type { Locale } from '../../src/core/owner/i18n/locale.js';

/**
 * JURY FIXES, A3 — THE BUILD CHECKS (master prompt §5 A3). Every owner page the real app draws, in all five languages,
 * over a workspace with nothing in it (`settings-harness.ts`; no Postgres), read for the faults the jury found:
 *
 *   places     copy names a place that is not drawn ("My business", "Who works here", "Getting ready"…) — on the pages, in
 *              the catalogue every e-mail and WhatsApp alert is written from, and on /privacy and /terms;
 *   redirects  an in-app link whose address redirects;
 *   titles     a sidebar label that differs from the h1 of the page it opens;
 *   english    a zh / ar / es / fr page that shows an English string;
 *   bidi       a figure on an Arabic page outside an isolate;
 *   facts      one fact with two edit forms (§3.4);
 *   words      a seller page using a word from the banned list (§2) outside "Advanced" / "For your accountant".
 *
 * (The length checks, §3.5 and §3.6, need a real browser: tests/integration/settings-length.test.ts.)
 *
 * SWITCHED ON AREA BY AREA. Every check runs on every area every time. A failure fails the build only in an area
 * where that check is switched ON (`ON` below): an area goes on as soon as its owner has fixed its failures, and
 * stays on, so nothing new slips in. Failures in the other areas are written to `build-checks-report.json` (in the
 * scratch folder `REPORT_DIR`, when given) and summed in the output, for docs/history/JURY-FIXES.md and their owners.
 */
type Area = 'home' | 'inbox' | 'customers' | 'products' | 'assistant' | 'books' | 'reports' | 'ask' | 'settings' | 'other';
type Check = 'places' | 'redirects' | 'titles' | 'english' | 'bidi' | 'facts' | 'words';

/** Where each check fails the build today. An area joins when its owner has cleared it; it never leaves. */
export const ON: Readonly<Record<Check, readonly Area[]>> = {
  places: ['inbox', 'customers', 'products', 'assistant', 'books', 'reports', 'ask', 'settings'],
  redirects: ['inbox', 'customers', 'products', 'ask', 'other'],
  titles: ['inbox', 'ask', 'settings', 'other'],
  // Jury fix F4 (2026-12-07): every area, once its English was translated (rule 122) and the two runs below allowed.
  english: ['home', 'inbox', 'customers', 'products', 'assistant', 'books', 'reports', 'ask', 'settings', 'other'],
  bidi: ['home', 'inbox', 'customers', 'products', 'assistant', 'books', 'reports', 'ask', 'settings', 'other'],
  facts: ['home', 'inbox', 'customers', 'assistant', 'books', 'reports', 'ask', 'other'],
  words: ['home', 'inbox', 'customers', 'reports', 'ask', 'other'],
};

/** Places the product once had and no longer draws, in the words copy used for them (English; IA-1, DESIGN-4). */
export const RETIRED_PLACES: readonly string[] = ['My business', 'Who works here', 'the advisor’s page', "the advisor's page", 'Setup ›', 'Getting ready'];

/**
 * Words a seller would not understand (§2). Matched as whole words, case-insensitive. A page may still use one behind
 * "Advanced" or "For your accountant" (a fold whose summary says so).
 */
export const BANNED_WORDS: readonly string[] = ['token', 'API', 'DNS', 'DKIM', 'SPF', 'DMARC', 'webhook', 'posting', 'journal', 'trigram', 'fixture', 'installation', 'sweep'];

/** One fact, one edit form (§3.4): the field names that edit each fact. */
export const FACT_FIELDS: Readonly<Record<string, RegExp>> = {
  hours: /^(hours|opens?|closes?|day_\w+|mon|tue|wed|thu|fri|sat|sun)(_|$)/,
  timeZone: /^(time_?zone|tz|zone)$/,
  assistantName: /^(assistant_?name|display_?name)$/,
  currency: /^(currency|selling_currency)$/,
  country: /^(country|business_country)$/,
  forbiddenWords: /^(forbidden|word|words_to_avoid)$/,
  certifications: /^(certification|certifications|cert)$/,
  whatYouSell: /^(sells|what_you_sell|category|categories)$/,
  language: /^(locale|language|owner_language)$/,
};

const LOCALES: readonly Locale[] = ['en', 'zh', 'ar', 'es', 'fr'];
type Page = { readonly href: string; readonly area: Area; readonly html: string };

const words = (html: string): string => html
  .replace(/<head\b[\s\S]*?<\/head>/i, ' ')
  .replace(/<(script|style|template|textarea|svg)\b[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<[^>]+>/g, '\u0001')
  .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const runs = (html: string): string[] => words(html).split('\u0001').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
const mainOnly = (html: string): string => {
  const i = html.indexOf('<main'); const j = html.indexOf('</main>');
  return i < 0 ? html : html.slice(i, j < 0 ? undefined : j);
};
/** The page without the folds that say they are for experts. */
const withoutExpertFolds = (html: string, locale: Locale): string => {
  const say = [messages[locale]['common.advanced' as never], messages[locale]['common.forAccountant' as never], 'Advanced', 'For your accountant']
    .filter((x): x is string => typeof x === 'string');
  return html.replace(/<details\b[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>[\s\S]*?<\/details>/g,
    (all, summary: string) => say.some((w) => summary.includes(w)) ? ' ' : all);
};
const areaOf = (html: string): Area => (/<a [^>]*data-nav="([a-z]+)"[^>]*aria-current="page"/.exec(html)?.[1] ?? 'other') as Area;

const hrefs = (): string[] => {
  const all = new Set<string>([...NAV.map((n) => n.href), ...CONTEXTUAL_ROUTES]);
  for (const groups of Object.values(AREAS)) for (const g of groups) for (const i of g.items) all.add(i.href);
  return [...all].filter((h) => h.startsWith('/app') && !h.includes(':'));
};

describe('A3 · the build checks', () => {
  let app: FastifyInstance;
  const pages = new Map<Locale, Page[]>();
  const failures: { check: Check; area: Area; at: string; what: string }[] = [];
  const fail = (check: Check, area: Area, at: string, what: string) => failures.push({ check, area, at, what });
  const on = (check: Check, area: Area) => ON[check].includes(area);

  beforeAll(async () => {
    app = settingsApp();
    for (const locale of LOCALES) {
      const list: Page[] = [];
      for (const href of hrefs()) {
        const r = await drawSettingsPage(app, href, locale);
        if (r.status !== 200 || !r.html.includes('<main')) continue;
        list.push({ href, area: areaOf(r.html), html: r.html });
      }
      pages.set(locale, list);
    }
  }, 300_000);
  afterAll(async () => {
    await app.close();
    const byCheck: Record<string, Record<string, number>> = {};
    for (const f of failures) ((byCheck[f.check] ??= {})[f.area] = (byCheck[f.check]?.[f.area] ?? 0) + 1);
    // eslint-disable-next-line no-console
    console.log(`A3 build checks — failures by check and area (areas not yet switched on are reported, not failed):\n${JSON.stringify(byCheck, null, 1)}`);
    const dir = process.env['REPORT_DIR'];
    if (dir) writeFileSync(join(dir, 'build-checks-report.json'), JSON.stringify(failures, null, 1));
  });

  const held = (check: Check) => failures.filter((f) => f.check === check && on(check, f.area)).map((f) => `${f.area} ${f.at}: ${f.what}`);

  it('the walk drew the owner pages', () => {
    expect(pages.get('en')!.length).toBeGreaterThan(50);
  });

  it('places: copy names only places that are drawn', async () => {
    for (const p of pages.get('en')!) {
      const text = runs(mainOnly(p.html)).join(' ');
      for (const place of RETIRED_PLACES) if (text.includes(place)) fail('places', p.area, p.href, `names "${place}"`);
    }
    // the catalogue every e-mail and WhatsApp alert is written from, and the legal pages
    for (const [key, value] of Object.entries(messages.en)) {
      for (const place of RETIRED_PLACES) if (typeof value === 'string' && value.includes(place)) fail('places', 'other', `catalogue ${key}`, `names "${place}"`);
    }
    for (const doc of ['/privacy', '/terms']) for (const locale of ['en'] as const) {
      const text = runs((await drawSettingsPage(app, doc, locale)).html).join(' ');
      for (const place of RETIRED_PLACES) if (text.includes(place)) fail('places', 'other', doc, `names "${place}"`);
    }
    expect(held('places')).toEqual([]);
  });

  it('redirects: no in-app link goes through a redirect', async () => {
    const seen = new Map<string, string | null>();
    for (const p of pages.get('en')!) {
      for (const m of p.html.matchAll(/<a\b[^>]*\bhref="(\/app[^"#]*)"/g)) {
        const href = m[1]!.replace(/&amp;/g, '&');
        if (!seen.has(href)) {
          const r = await drawSettingsPage(app, href, 'en');
          seen.set(href, r.status >= 300 && r.status < 400 ? r.location : null);
        }
        const to = seen.get(href);
        if (to) fail('redirects', p.area, p.href, `${href} → ${to}`);
      }
    }
    expect(held('redirects')).toEqual([]);
  }, 300_000);

  it('titles: each sidebar label is the h1 of the page it opens', () => {
    for (const locale of LOCALES) for (const p of pages.get(locale)!) {
      const side = /<aside class="sect"[\s\S]*?<\/aside>/.exec(p.html)?.[0];
      if (!side) continue;
      const here = /<a href="([^"]+)" aria-current="page">[\s\S]*?<span>([\s\S]*?)<\/span><\/a>/.exec(side);
      if (!here || here[1] !== p.href.split('?')[0]) continue;   // the page is not itself a sidebar item
      const label = words(here[2]!).replace(/\u0001/g, '').trim();
      const h1 = words(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(mainOnly(p.html))?.[1] ?? '').replace(/\u0001/g, '').replace(/\s+/g, ' ').trim();
      if (label !== h1) fail('titles', p.area, `${locale} ${p.href}`, `sidebar "${label}", title "${h1}"`);
    }
    expect(held('titles')).toEqual([]);
  });

  it('english: a page in another language shows no English string', () => {
    const english = new Map(pages.get('en')!.map((p) => [p.href, new Set(runs(mainOnly(p.html)))]));
    for (const locale of ['zh', 'ar', 'es', 'fr'] as const) for (const p of pages.get(locale)!) {
      const en = english.get(p.href); if (!en) continue;
      for (const run of new Set(runs(mainOnly(p.html)))) {
        const latin = run.match(/[A-Za-z][A-Za-z'’-]+/g) ?? [];
        if (latin.filter((w) => !BRANDS.test(w)).length < 3 || !en.has(run) || ENGLISH_ON_PURPOSE.some((r) => r.test(run))) continue;
        fail('english', p.area, `${locale} ${p.href}`, `"${run.slice(0, 80)}"`);
      }
    }
    expect(held('english')).toEqual([]);
  });

  it('bidi: every figure on an Arabic page is isolated', () => {
    for (const p of pages.get('ar')!) for (const hit of unisolatedFigures(p.html)) fail('bidi', p.area, `ar ${p.href}`, `«${hit}»`);
    expect(held('bidi')).toEqual([]);
  });

  it('facts: each fact has one edit form', () => {
    const forms = new Map<string, Map<string, Area>>();
    for (const p of pages.get('en')!) {
      for (const f of p.html.matchAll(/<form\b[^>]*method="post"[^>]*action="([^"]+)"[^>]*>([\s\S]*?)<\/form>/g)) {
        const names = [...f[2]!.matchAll(/<(?:input|select|textarea)\b(?![^>]*type="hidden")[^>]*\bname="([^"]+)"/g)].map((m) => m[1]!);
        for (const [fact, re] of Object.entries(FACT_FIELDS)) if (names.some((n) => re.test(n))) {
          const m = forms.get(fact) ?? new Map<string, Area>(); m.set(`${p.href} (${f[1]})`, p.area); forms.set(fact, m);
        }
      }
    }
    for (const [fact, where] of forms) {
      const actions = new Set([...where.keys()].map((k) => /\((.*)\)$/.exec(k)![1]!.split('?')[0]));
      if (actions.size > 1) for (const [at, area] of where) fail('facts', area, at, `"${fact}" is edited in ${actions.size} forms: ${[...actions].join(', ')}`);
    }
    expect(held('facts')).toEqual([]);
  });

  it('words: no seller page uses a banned word outside the experts\' folds', () => {
    for (const locale of ['en', 'es', 'fr'] as const) for (const p of pages.get(locale)!) {
      const text = runs(mainOnly(withoutExpertFolds(p.html, locale))).join(' ');
      for (const w of BANNED_WORDS) {
        const re = new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, w === w.toUpperCase() ? 'u' : 'iu');
        const m = re.exec(text);
        if (m) fail('words', p.area, `${locale} ${p.href}`, `"${w}" in "…${text.slice(Math.max(0, m.index - 30), m.index + 40)}…"`);
      }
    }
    expect(held('words')).toEqual([]);
  });
});
