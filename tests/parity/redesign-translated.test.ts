import { webAppSource } from '../web-app-source.js';
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { messages, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { REDESIGN_ZH } from '../../src/core/owner/i18n/redesignZh.js';
import { REDESIGN_AR } from '../../src/core/owner/i18n/redesignAr.js';
import { REDESIGN_ES } from '../../src/core/owner/i18n/redesignEs.js';
import { REDESIGN_FR } from '../../src/core/owner/i18n/redesignFr.js';

/**
 * Rule 121 (2026-12-04) — "English text still showing on non-English pages" (the owner's list, 2026-11-26). The
 * redesign's words were English in every locale; they are translated, and a page no longer marks its own language's
 * words as English. And a member of the team or an accountant sent away from a page is told why.
 */
const TABLES = { zh: REDESIGN_ZH, ar: REDESIGN_AR, es: REDESIGN_ES, fr: REDESIGN_FR } as const;
const holes = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();
const en = messages.en as Record<string, string>;

describe('rule 122 · the redesign speaks each owner\'s language', () => {
  it('every translated key is an English key, with the same placeholders and no markup', () => {
    const wrong: string[] = [];
    for (const [l, table] of Object.entries(TABLES))
      for (const [k, v] of Object.entries(table)) {
        if (en[k] === undefined) wrong.push(`${l}/${k}: no such English key`);
        else if (holes(v).join() !== holes(en[k]!).join()) wrong.push(`${l}/${k}: placeholders ${holes(v).join()} ≠ ${holes(en[k]!).join()}`);
        if (/[<`]/.test(v)) wrong.push(`${l}/${k}: markup`);
      }
    expect(wrong, wrong.join('\n')).toEqual([]);
  });

  it('the translation wins over the English fallback in each catalogue', () => {
    for (const [l, table] of Object.entries(TABLES))
      for (const [k, v] of Object.entries(table)) expect((messages[l as keyof typeof TABLES] as Record<string, string>)[k], `${l}/${k}`).toBe(v);
  });

  // That nearly every key is translated is held by catalog-language.test.ts (ENGLISH_BY_DESIGN names what stays English).

  it('no owner page hard-codes lang="en" around catalogue words', () => {
    const dir = join(process.cwd(), 'src/api/web');
    // Each of these decides per key (or per sentence) whether the words are still English; the sample CSV is data.
    const decides = /\? ?`<bdi lang="en" dir="ltr"|banner\.endsWith\(words\)|messageLocale|labelLang|fallbackHtml|saidInEnglish|englishFallback|english \?|ENGLISH\.some|catalogue\(locale,key\)===catalogue\('en',key\)|name,phone,language,notes|name,phone,email,instagram,country,labels,language,notes|Style\.ts$/;
    const found: string[] = [];
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.ts'))) {
      if (/Style\.ts$/.test(f)) continue;
      readFileSync(join(dir, f), 'utf8').split('\n').forEach((line, i) => {
        if (line.includes('lang="en"') && !decides.test(line) && !/^\s*(\*|\/\/)/.test(line)) found.push(`${f}:${i + 1}`);
      });
    }
    expect(found, found.join('\n')).toEqual([]);
  });
});

describe('rule 122 · a person sent away from a page is told why', () => {
  const NOTICES = ['staff.pageIsOwners', 'books.flash.accountantPage'] as const satisfies readonly MessageKey[];
  it('both notices exist in every language in its own words', () => {
    for (const l of ['en', 'zh', 'ar', 'es', 'fr'] as const)
      for (const k of NOTICES) expect(messages[l][k], `${l}/${k}`).not.toBe(l === 'en' ? '' : messages.en[k]);
  });

  it('the owner-only gate says whose a page is when it was only opened, and the accountant\'s gate says why', () => {
    const app = webAppSource();
    expect(app).toContain("req.method === 'GET' || req.method === 'HEAD' ? 'staff.pageIsOwners' : 'staff.notAllowed'");
    expect(app).toContain("if (req.method === 'GET') return flashTo(reply, '/app/books', 'books.flash.accountantPage');");
    // Today draws the notice a refusal sent there, rather than dropping it.
    expect(app).toMatch(/bodyHtml: flashBanner\(takeFlash\(req, reply\)\) \+ renderSplitToday\(/);
  });
});
