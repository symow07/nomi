import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { seedRunTenant, RUN_BIZ } from './tenant.js';

/**
 * JURY FIXES, A7 (DESIGN-18) — Today's columns line up. Beside two panels (Sales and Books) the page has one left edge
 * and one right edge: the notices, the waiting list and the decision start where Sales starts and end where Books ends.
 * Before the fix they stopped at 840 px, so at 1440 and 1920 the waiting list ended well short of the Books panel.
 * Drawn in a real browser over the run's seeded workspace (it has customers waiting), with the books on.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;

d("Today's columns line up (A7)", () => {
  let app: FastifyInstance;
  let cookie = '';
  let admin: import('pg').Client;
  let booksBefore: boolean | null = null;
  beforeAll(async () => {
    await seedRunTenant();
    const pg = (await import('pg')).default;
    admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] });
    await admin.connect();
    booksBefore = ((await admin.query('select books_area from businesses where id = $1', [RUN_BIZ])).rows[0] as { books_area: boolean }).books_area;
    await admin.query('update businesses set books_area = true where id = $1', [RUN_BIZ]);
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db: createDb(DATABASE_URL!), businessId: RUN_BIZ, accessCode: 'today-align-code',
      sessionSecret: 'a-test-session-secret-of-sufficient-length', employeeName: 'Lily', avatar: '', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const login = await app.inject({ method: 'POST', url: '/login', payload: 'code=today-align-code', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 120_000);
  afterAll(async () => {
    await app?.close();
    if (booksBefore !== null) await admin.query('update businesses set books_area = $2 where id = $1', [RUN_BIZ, booksBefore]);
    await admin?.end();
  });

  it('the band above the two columns starts where the first starts and ends where the second ends, at 1440 and 1920', async () => {
    const base = await app.listen({ host: '127.0.0.1', port: 0 });
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    const problems: string[] = [];
    try {
      for (const width of [1440, 1920]) for (const locale of ['en', 'fr', 'ar']) {
        const ctx = await browser.newContext({ viewport: { width, height: 900 } });
        const [name, ...rest] = cookie.split('=');
        await ctx.addCookies([{ name: name!, value: rest.join('='), url: base }, { name: 'yf_locale', value: locale, url: base }]);
        const page = await ctx.newPage();
        expect((await page.goto(`${base}/app`))?.status()).toBe(200);
        type Box = { cls: string; l: number; r: number; w: number };
        const m = await page.evaluate(`(() => {
          const box = (e) => { const r = e.getBoundingClientRect(); return { cls: e.className.split(' ')[0], l: Math.round(r.left), r: Math.round(r.right), w: r.width }; };
          return {
            // Rule 147 — the two columns under the band are the page's edges: the band and the lead line keep to them.
            panels: [...document.querySelectorAll('.dy-grid > :is(.dy-main, .dy-side)')].map(box),
            blocks: [...document.querySelectorAll('.dy-band')].map(box).filter((b) => b.w > 0),
          };
        })()`) as { panels: Box[]; blocks: Box[] };
        expect(m.panels.length, `${width} px ${locale}: two panels drawn`).toBe(2);
        expect(m.blocks.length, `${width} px ${locale}: something waits above the panels`).toBeGreaterThan(0);
        const left = Math.min(...m.panels.map((p) => p.l)); const right = Math.max(...m.panels.map((p) => p.r));
        for (const b of m.blocks) if (Math.abs(b.l - left) > 1 || Math.abs(b.r - right) > 1)
          problems.push(`${width} px ${locale}: ${b.cls} spans ${b.l}-${b.r}, the panels ${left}-${right}`);
        await ctx.close();
      }
    } finally { await browser.close(); }
    expect(problems).toEqual([]);
  }, 120_000);
});
