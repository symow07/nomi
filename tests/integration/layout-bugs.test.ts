import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { settingsApp } from '../parity/settings-harness.js';
import { makeSessionCodec } from '../../src/api/web/session.js';

/**
 * JURY FIXES, A7 — REAL LAYOUT BUGS, measured in a real browser (master prompt §5 A7). Each check names the finding it
 * holds. The look does not change; these are boxes drawn on top of each other or outside their card.
 */
const CHROMIUM = await import('playwright').then(({ chromium }) => existsSync(chromium.executablePath())).catch(() => false);
const SECRET = 'x'.repeat(64);
const WIDTHS = [390, 1280, 1440, 1920] as const;

describe('A7 · layout bugs', () => {
  let app: FastifyInstance;
  let base = '';
  beforeAll(async () => { app = settingsApp(); base = await app.listen({ host: '127.0.0.1', port: 0 }); });
  afterAll(async () => { await app.close(); });

  const open = async (width: number, path: string, locale = 'en') => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const session = makeSessionCodec(SECRET).sign({ businessId: 'de300000-0000-4000-8000-0000000000b1', exp: Date.now() + 3_600_000 });
    await context.addCookies([{ name: 'yf_session', value: session, url: base }, { name: 'yf_locale', value: locale, url: base }]);
    const page = await context.newPage();
    const res = await page.goto(`${base}${path}`);
    return { browser, page, status: res?.status() };
  };

  // BOOKS-23, DESIGN-1: the new entry's line grid followed the screen's width, not its column's, and its fields were
  // drawn over one another at 1440 and 1920.
  it.skipIf(!CHROMIUM)('Books › New entry: no field of a line is drawn over another, at any width', async () => {
    const overlaps: string[] = [];
    for (const width of WIDTHS) {
      const { browser, page, status } = await open(width, '/app/books/advanced/entries/new');
      try {
        expect(status).toBe(200);
        const found = await page.evaluate(`[...document.querySelectorAll('.entry-lines tbody tr')].flatMap((tr, row) => {
          const boxes = [...tr.children].map((td) => td.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
          const out = [];
          for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
            const a = boxes[i], b = boxes[j];
            if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push('line ' + (row + 1) + ': cells ' + (i + 1) + ' and ' + (j + 1));
          }
          // A cell too narrow for what it holds spills over its neighbour: the label runs on, the input overflows.
          [...tr.children].forEach((td, i) => { if (td.scrollWidth > td.getBoundingClientRect().width + 1) out.push('line ' + (row + 1) + ': cell ' + (i + 1) + ' spills (' + td.scrollWidth + ' px in ' + Math.round(td.getBoundingClientRect().width) + ')'); });
          return out;
        })`) as string[];
        overlaps.push(...found.map((f) => `${width} px, ${f}`));
      } finally { await browser.close(); }
    }
    expect(overlaps).toEqual([]);
  }, 120_000);
});
