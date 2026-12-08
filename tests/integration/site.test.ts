import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify, { type FastifyInstance } from 'fastify';
import { seedRunTenant, RUN_BIZ } from './tenant.js';

/**
 * Phase 5 — nomidoes.com is served by this app, chosen by the Host header.
 *
 * Built the way production mounts it (`registerWebApp` with `siteHosts`,
 * `publicBaseUrl` and the legal contact), then asked as a browser would ask
 * each host. What must hold: the site host shows the site and hands every
 * app address to the app host; every other host is exactly as it was; the
 * preview at `/site` works anywhere and is never indexed.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const BASE = 'https://app.example.test';
const SITE = 'www.example.test';
const CONTACT = 'hello@example.test';

async function build(extra: Record<string, unknown>): Promise<FastifyInstance> {
  const { registerWebApp } = await import('../../src/api/web/app.js');
  const { createDb } = await import('../../src/db/client.js');
  const app = Fastify({ logger: false });
  registerWebApp(app, {
    db: createDb(DATABASE_URL!),
    businessId: RUN_BIZ,
    accessCode: 'not-the-code-under-test',
    sessionSecret: 'a-test-session-secret-of-sufficient-length',
    provider: 'disabled', secureCookie: false, messagingEnabled: false,
    kickOutbound: async () => {}, kickDrive: async () => {},
    resolveDns: async () => ({ spf: [], dkim: [], dmarc: [] }),
    legalContact: CONTACT,
    ...extra,
  } as unknown as Parameters<typeof registerWebApp>[1]);
  await app.ready();
  return app;
}

d('Phase 5 · the site host', () => {
  let app: FastifyInstance;
  let bare: FastifyInstance;

  beforeAll(async () => {
    await seedRunTenant();
    app = await build({ publicBaseUrl: BASE, siteHosts: ['example.test', SITE, 'app.example.test'] });
    bare = await build({ publicBaseUrl: null, siteHosts: [SITE] });
  }, 60_000);

  afterAll(async () => { await app?.close(); await bare?.close(); });

  const get = (a: FastifyInstance, url: string, host: string, headers: Record<string, string> = {}) =>
    a.inject({ method: 'GET', url, headers: { host, accept: 'text/html', ...headers } });

  it('serves the site on / — indexable, marked, with the contact and a sign-in on the app host', async () => {
    for (const host of [SITE, 'example.test', 'WWW.Example.Test:443']) {
      const res = await get(app, '/', host);
      expect(res.statusCode, host).toBe(200);
      expect(res.headers['content-type']).toContain('text/html');
      expect(res.body).toContain('data-surface="site"');
      expect(res.body).not.toContain('noindex');
      expect(res.body).toContain(`mailto:${CONTACT}`);
      expect(res.body).toContain(`href="${BASE}/login"`);
      expect(res.body).toContain('Every message');
    }
  });

  it('sends every app address to the same path on PUBLIC_BASE_URL, 301', async () => {
    for (const url of ['/app', '/app/inbox?filter=all', '/login', '/signup?invite=x', '/verify']) {
      const res = await get(app, url, SITE);
      expect(res.statusCode, url).toBe(301);
      expect(res.headers['location'], url).toBe(`${BASE}${url}`);
    }
  });

  it('a form posted to the site host keeps its method (308), and no cookie is set there', async () => {
    const res = await app.inject({ method: 'POST', url: '/login', headers: { host: SITE },
      payload: 'code=x', });
    expect(res.statusCode).toBe(308);
    expect(res.headers['location']).toBe(`${BASE}/login`);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('an address that only looks like the app is not redirected', async () => {
    const res = await get(app, '/apple', SITE);
    expect(res.statusCode).toBe(404);
  });

  it('keeps the legal pages and the language switch on the site host', async () => {
    for (const url of ['/privacy', '/terms', '/data-deletion']) {
      const res = await get(app, url, SITE);
      expect(res.statusCode, url).toBe(200);
      expect(res.body, url).toContain(CONTACT);
    }
    const sw = await get(app, '/locale?set=zh&next=/', SITE);
    expect(sw.statusCode).toBe(302);
    expect(sw.headers['location']).toBe('/');
    expect(String(sw.headers['set-cookie'])).toContain('zh');
  });

  it('every other host is unchanged: / is the door, /app is the app', async () => {
    const root = await get(app, '/', 'app.example.test');
    expect(root.statusCode).toBe(302);
    expect(root.headers['location']).toBe('/login');
    const login = await get(app, '/login', 'app.example.test');
    expect(login.statusCode).toBe(200);
    expect(login.body).not.toContain('data-surface="site"');
    const other = await get(app, '/app', 'localhost:8787');
    expect(other.statusCode).toBe(302);
    expect(other.headers['location']).toBe('/login');
  });

  it('the app host is never the site, even when SITE_HOSTS names it', async () => {
    // app.example.test is in siteHosts above; it is PUBLIC_BASE_URL's host, so
    // treating it as the site would redirect /app to itself forever.
    const res = await get(app, '/app', 'app.example.test');
    expect(res.statusCode).toBe(302);
    expect(res.headers['location']).toBe('/login');
  });

  it('/site previews the page on the app host, noindex, sign-in on the same host', async () => {
    const res = await get(app, '/site', 'app.example.test');
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('data-surface="site"');
    expect(res.body).toMatch(/<meta name="robots" content="noindex/);
    expect(res.body).toContain('href="/login"');
    // V9: English only, so no language switch on the page.
    expect(res.body).not.toContain('/locale?set=');
  });

  it('the pages (2026-12-04): /inbox … on the site host, indexable; /site/inbox … anywhere, noindex; never on the app host', async () => {
    const { SITE_SLUGS } = await import('../../src/api/site/shell.js');
    for (const slug of SITE_SLUGS) {
      const onSite = await get(app, `/${slug}`, SITE);
      expect(onSite.statusCode, slug).toBe(200);
      expect(onSite.body, slug).toContain('data-surface="site"');
      expect(onSite.body, slug).not.toContain('name="robots"');
      expect(onSite.body, slug).toContain(`href="/${slug}"`);
      const preview = await get(app, `/site/${slug}`, 'app.example.test');
      expect(preview.statusCode, slug).toBe(200);
      expect(preview.body, slug).toMatch(/<meta name="robots" content="noindex/);
      expect(preview.body, slug).toContain(`href="/site/${slug}"`);
      // On the app host the page's address is not the site's: /inbox is no page there.
      expect((await get(app, `/${slug}`, 'localhost:8787')).statusCode, slug).toBe(404);
    }
    // The one script the pages link is served, named by its content.
    const src = /<script src="(\/assets\/site\.[a-z0-9]+\.js)" defer>/.exec((await get(app, '/inbox', SITE)).body)?.[1];
    expect(src).toBeTruthy();
    const js = await get(app, src!, SITE);
    expect(js.statusCode).toBe(200);
    expect(js.headers['content-type']).toMatch(/javascript/);
  });

  it('V9: the page is English whatever the visitor\'s language', async () => {
    for (const lang of ['en', 'zh', 'ar'] as const) {
      const res = await get(app, '/', SITE, { cookie: `yf_locale=${lang}` });
      expect(res.body, lang).toContain('<html lang="en" dir="ltr">');
      const viaHeader = await get(app, '/site', SITE, { 'accept-language': `${lang};q=1` });
      expect(viaHeader.body, lang).toContain('<html lang="en" dir="ltr">');
    }
  });

  it('with no PUBLIC_BASE_URL there is nowhere to send them: served in place, as before', async () => {
    const res = await get(bare, '/login', SITE);
    expect(res.statusCode).toBe(200);
    const app2 = await get(bare, '/app', SITE);
    expect(app2.statusCode).toBe(302);
    expect(app2.headers['location']).toBe('/login');
    const root = await get(bare, '/', SITE);
    expect(root.statusCode).toBe(200);
    expect(root.body).toContain('data-surface="site"');
    expect(root.body).toContain('href="/login"');
  });
});
