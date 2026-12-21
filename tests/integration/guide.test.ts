import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { t } from '../../src/core/owner/i18n/messages.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * THE GUIDED PATH, through the real routes: the page shows a new workspace's
 * five steps in order with the next one marked, and Setup and Today lead to it.
 * Its old recordings are served no more; the eight lessons are (rule 81).
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `9d1d0000-0000-4000-8000-${RUN}0001`;
const CODE = `guide-${RUN}`;
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('Guide · the guided path (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let cookie = '';

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Guide ${RUN}`]);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: 'a-test-session-secret-of-sufficient-length', employeeName: 'Lily', avatar: '👩‍💼',
      provider: 'disabled', factsTtlMs: 0, secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {}, enqueueInbound: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('A NEW WORKSPACE sees the five steps, none done, the first one next, each with its door', async () => {
    const r = await app.inject({ method: 'GET', url: '/app/assistant/go-live', headers: { cookie } });
    expect(r.statusCode).toBe(200);
    // Jury fixes D1/D3 — the one list, on Going live: every step the gate reads, the first one next.
    expect(r.body).toContain(`<h1 class="page">${esc(t('en', 'business.row.live'))}</h1>`);
    expect(r.body).toMatch(/class="guide-step next" id="step-profile"/);
    // (w4-today-setup-06) a step to do is a chore: the to-do ○ in the secondary ink, never the waiting signal
    expect(r.body.match(/<span class="pill"><span class="dot todo shape s-chore" aria-hidden="true"><\/span> /g)?.length).toBeGreaterThanOrEqual(5);
    expect(r.body).not.toContain('class="pill warn"');
    for (const href of ['/app/settings/business/profile', '/app/products/add', '/app/assistant/prices', '/app/assistant/knowledge',
      '/app/assistant/name', '/app/settings/channels', '/app/assistant/practice']) expect(r.body).toContain(`href="${href}"`);
  });

  it('old Setup opens Settings, while Today leads to the one list on Going live', async () => {
    const old = await app.inject({method: 'GET', url: '/app/settings/setup', headers: {cookie}});
    expect([old.statusCode,old.headers['location']]).toEqual([302,'/app/settings']);
    expect((await app.inject({ method: 'GET', url: '/app', headers: { cookie } })).body).toContain('href="/app/assistant/go-live"');
    // and the old address of Getting started opens Going live
    const gs = await app.inject({ method: 'GET', url: '/app/get-started', headers: { cookie } });
    expect([gs.statusCode, gs.headers['location']]).toEqual([302, '/app/assistant/go-live']);
  });

  it('keeps a visible route back from setup at phone and desktop widths', async () => {
    const base = await app.listen({ host: '127.0.0.1', port: 0 });
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    try {
      for (const width of [390, 768, 1440]) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
        await context.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
        const [name, ...value] = cookie.split('=');
        await context.addCookies([{ name: name!, value: value.join('='), url: base }]);
        const page = await context.newPage();
        page.setDefaultTimeout(5000);
        await page.goto(base + '/app/assistant/go-live');
        await page.evaluate('document.fonts.ready');
        await page.locator('#step-profile a[data-first-step]').click();
        await page.waitForURL(base + '/app/settings/business/profile?from=setup');
        const back = page.getByRole('link', { name: 'Back to setup' });
        await back.waitFor({ state: 'visible' });
        expect((await back.boundingBox())!.y).toBeLessThan(300);
        expect(await page.locator('#profile-form').innerText()).toContain('Save and continue');
        await back.click();
        await page.waitForURL('**/app/assistant/go-live#step-profile');
        expect(await page.locator('#step-profile').getAttribute('class')).toContain('next');
        await context.close();
      }
    } finally { await browser.close(); }
  }, 45_000);

  it('returns to the updated profile step after correction and keeps direct visits in Settings', async () => {
    const profile = '/app/settings/business/profile';
    const target = '/app/assistant/go-live#step-profile';
    const open = async (url: string) => (await app.inject({ method: 'GET', url, headers: { cookie } })).body;
    const form = await open(profile + '?from=setup');
    expect(form).toContain('href="' + target + '"');
    expect(form).toContain('Save and continue');
    const post = (email: string) => app.inject({ method: 'POST', url: profile, headers: { cookie, ...FORM },
      payload: new URLSearchParams({ part: 'main', from: 'setup', description: 'Summer clothing', location: 'Lisbon', contact_email: email, lang_en: 'on' }).toString() });
    const invalid = await post('bad-address');
    expect(invalid.body).toContain('Summer clothing');
    expect(invalid.body).toContain('Save and continue');
    const saved = await post('shop@example.com');
    expect(saved.headers.location).toBe(target);
    expect(await open('/app/assistant/go-live')).toContain('class="guide-step done" id="step-profile"');
    const direct = await open(profile);
    expect(direct).not.toContain('Save and continue');
    expect(direct).toContain('Summer clothing');
  });

  it('a lesson is served whole or in the part asked for, to anyone; no other name is', async () => {
    const whole = await app.inject({ method: 'GET', url: '/assets/help/team.en.mp4' });
    expect([whole.statusCode, whole.headers['content-type'], whole.headers['accept-ranges']]).toEqual([200, 'video/mp4', 'bytes']);
    const size = whole.rawPayload.length;
    expect(Number(whole.headers['content-length'])).toBe(size);
    const part = await app.inject({ method: 'GET', url: '/assets/help/team.en.mp4', headers: { range: 'bytes=100-199' } });
    expect([part.statusCode, part.headers['content-range'], part.rawPayload.length]).toEqual([206, `bytes 100-199/${size}`, 100]);
    expect(part.rawPayload.equals(whole.rawPayload.subarray(100, 200))).toBe(true);
    expect((await app.inject({ method: 'GET', url: '/assets/help/team.en.mp4', headers: { range: `bytes=${size}-` } })).statusCode).toBe(416);
    expect((await app.inject({ method: 'GET', url: '/assets/help/team.en.jpg' })).headers['content-type']).toBe('image/jpeg');
    for (const f of ['team.fr.mp4', 'team.en.webm', '..%2Fpackage.json', 'voice']) {
      expect((await app.inject({ method: 'GET', url: `/assets/help/${f}` })).statusCode, f).toBe(404);
    }
    const home = await app.inject({ method: 'GET', url: '/app/help', headers: { cookie } });
    expect(home.body).toContain('src="/assets/help/welcome.en.mp4"');
  });

  it('the old recordings are gone: their addresses are not found', async () => {
    for (const f of ['profile.en.webm', 'profile.en.vtt', 'profile.en.jpg', '..%2Fpackage.json']) {
      expect((await app.inject({ method: 'GET', url: `/assets/guide/${f}` })).statusCode, f).toBe(404);
    }
  });
});
