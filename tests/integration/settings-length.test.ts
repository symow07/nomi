import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { settingsApp, SETTINGS_MENU_PAGES, SETTINGS_SUB_PAGES } from '../parity/settings-harness.js';
import { makeSessionCodec } from '../../src/api/web/session.js';

/**
 * JURY FIXES, A3 — THE LENGTH CHECKS, in a real browser (master prompt §3.5 and §3.6; the other build checks are
 * tests/parity/build-checks.test.ts). Every page of the Settings menu, as the real app draws it over a workspace with
 * nothing in it, on a phone (390 × 844):
 *
 *   length   the page is no longer than three phone screens;
 *   save     no field of a form with a Save sits more than one phone screen above that Save;
 *   mixed    no switch that acts at once is drawn between a Save form's first field and its Save (S5, SELLER-7).
 *
 * Switched on as the other build checks are: `ON` lists where a failure fails the build (an area joins when its owner
 * has cleared it, and never leaves); every other failure is reported in the output, and to `REPORT_DIR` when given.
 */
const CHROMIUM = await import('playwright').then(({ chromium }) => existsSync(chromium.executablePath())).catch(() => false);
const SECRET = 'x'.repeat(64);
const SCREEN = { width: 390, height: 844 } as const;
type Check = 'length' | 'save' | 'mixed';
/**
 * S5 (2026-12-04) — the pages that are not menu entries are walked too. Each place on the Channels board and the
 * parts split off a page are thread S's ('sub', switched on); the assistant's own pages are thread D's
 * ('assistant-sub', switched on by thread D on 2026-12-04).
 */
const ASSISTANT_SUB = new Set(['/app/settings/assistant', '/app/settings/assistant/name', '/app/settings/assistant/promises', '/app/settings/business/selling']);
const SUB_PAGES = SETTINGS_SUB_PAGES.map((href) => ({ href, group: ASSISTANT_SUB.has(href) ? 'assistant-sub' : 'sub' }));
/** The Settings menu's groups where each check fails the build today (thread S and thread I clear theirs). */
export const ON: Readonly<Record<Check, readonly string[]>> = {
  // Thread S switched its groups on with S4 and S5 (2026-12-04): business, reach, team, plan.
  // Thread D switched its own pages on (2026-12-04): How you sell and the promises page fit a phone.
  length: ['connections', 'books', 'you', 'business', 'reach', 'team', 'plan', 'sub', 'assistant-sub'],
  save: ['connections', 'assistant', 'books', 'you', 'business', 'reach', 'team', 'plan', 'sub', 'assistant-sub'],
  // Every group is switched on, for every check.
  mixed: ['connections', 'assistant', 'books', 'you', 'business', 'reach', 'team', 'plan', 'sub', 'assistant-sub'],
};

describe('A3 · settings pages fit a phone, and every field is near its Save', () => {
  let app: FastifyInstance;
  let base = '';
  beforeAll(async () => { app = settingsApp(); base = await app.listen({ host: '127.0.0.1', port: 0 }); });
  afterAll(async () => { await app.close(); });

  it.skipIf(!CHROMIUM)('three phone screens at most; one phone screen at most between a field and its Save', async () => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    const failures: { check: Check; group: string; page: string; what: string }[] = [];
    // Every page's height, printed: CI's browser draws some pages a little taller than a local one does.
    const heights: string[] = [];
    try {
      const context = await browser.newContext({ viewport: SCREEN, reducedMotion: 'reduce' });
      const session = makeSessionCodec(SECRET).sign({ businessId: 'de300000-0000-4000-8000-0000000000b1', exp: Date.now() + 3_600_000 });
      await context.addCookies([{ name: 'yf_session', value: session, url: base }, { name: 'yf_locale', value: 'en', url: base }]);
      const page = await context.newPage();
      for (const item of [...SETTINGS_MENU_PAGES, ...SUB_PAGES]) {
        const res = await page.goto(`${base}${item.href}`);
        if (!res || res.status() !== 200) continue;
        // Read in the page (a string, so this file needs no browser types).
        const m = await page.evaluate(`({
          height: document.documentElement.scrollHeight,
          far: [...document.querySelectorAll('form[data-save]')].flatMap((form) => {
            const save = form.querySelector('.set-save');
            if (!save) return [];
            const at = save.getBoundingClientRect().top;
            return [...form.querySelectorAll('input:not([type=hidden]), select, textarea')]
              .map((c) => ({ name: c.name || c.id, gap: at - c.getBoundingClientRect().top }));
          }).filter((c) => c.gap > window.innerHeight),
          mixed: [...document.querySelectorAll('form[data-save]')].flatMap((form) => {
            const save = form.querySelector('.set-save');
            const first = form.querySelector('input:not([type=hidden]), select, textarea');
            if (!save || !first) return [];
            const top = first.getBoundingClientRect().top, bottom = save.getBoundingClientRect().top;
            return [...document.querySelectorAll('[role=switch]')].filter((sw) => !form.contains(sw))
              .filter((sw) => { const y = sw.getBoundingClientRect().top; return y > top && y < bottom; })
              .map((sw) => sw.getAttribute('aria-label') || sw.textContent.trim());
          }),
        })`) as { height: number; far: { name: string; gap: number }[]; mixed: string[] };
        const screens = m.height / SCREEN.height;
        heights.push(`${item.href} ${m.height}px (${screens.toFixed(2)})`);
        if (screens > 3) failures.push({ check: 'length', group: item.group, page: item.href, what: `${screens.toFixed(1)} phone screens` });
        for (const n of m.mixed) failures.push({ check: 'mixed', group: item.group, page: item.href, what: `the switch "${n}" sits inside a form that waits for Save` });
        for (const c of m.far) failures.push({ check: 'save', group: item.group, page: item.href, what: `"${c.name}" is ${(c.gap / SCREEN.height).toFixed(1)} screens above its Save` });
      }
    } finally { await browser.close(); }
    // eslint-disable-next-line no-console
    console.log(`A3 length checks (reported, not failed, where not switched on):\n  ${failures.map((f) => `${f.check} ${f.page}: ${f.what}`).join('\n  ')}`);
    // eslint-disable-next-line no-console
    console.log(`A3 heights:\n  ${heights.join('\n  ')}`);
    const dir = process.env['REPORT_DIR'];
    if (dir) writeFileSync(join(dir, 'settings-length-report.json'), JSON.stringify(failures, null, 1));
    expect(failures.filter((f) => ON[f.check].includes(f.group)).map((f) => `${f.page}: ${f.what}`)).toEqual([]);
  }, 300_000);
});
