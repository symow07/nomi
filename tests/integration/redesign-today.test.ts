import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import Fastify from 'fastify';
import { seedRunTenant, RUN_BIZ } from './tenant.js';

const DATABASE_URL = process.env['DATABASE_URL'];
const suite = DATABASE_URL ? describe : describe.skip;

suite('Today navigation migration (requires DATABASE_URL)', () => {
  let app: ReturnType<typeof Fastify>;
  let db: import('../../src/db/client.js').Db;
  let cookie = '';

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: RUN_BIZ, accessCode: 'redesign-owner',
      sessionSecret: 'redesign-route-test-secret-long-enough',
      employeeName: 'Lily', avatar: '', secureCookie: false,
      provider: 'disabled', messagingEnabled: false,
      resolveDns: async () => ({ spf: [], dkim: [], dmarc: [] }),
      kickOutbound: async () => {}, kickDrive: async () => {},
    });
    const login = await app.inject({ method: 'POST', url: '/login',
      payload: 'code=redesign-owner', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    cookie = String(login.headers['set-cookie']).split(';')[0]!;
  });

  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('renders the new Today without an environment preview flag', async () => {
    const page = await app.inject({ url: '/app', headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('id="sp-sales"');
  });

  it('keeps a results bookmark and its selected period', async () => {
    const old = await app.inject({ url: '/app/analytics?range=month', headers: { cookie } });
    expect(old.statusCode).toBe(302);
    expect(old.headers.location).toBe('/app/results?range=month');
    // Jury K1 — the one Reports page sends the old range on to its period.
    const next = await app.inject({ url: old.headers.location!, headers: { cookie } });
    expect([next.statusCode, next.headers.location]).toEqual([302, '/app/results']);
    const week = await app.inject({ url: '/app/results?range=week', headers: { cookie } });
    expect(week.headers.location).toBe('/app/results?period=week');
    const page = await app.inject({ url: week.headers.location!, headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('class="tab on" aria-current="page" href="/app/results?period=week"');
  });

  it('combines guide and readiness without losing the owner confirmations', async () => {
    const page = await app.inject({ url: '/app/assistant/go-live', headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect((page.body.match(/<h1\b/g) ?? [])).toHaveLength(1);
    // Jury fixes D1/D2/D3 — the one list (its one count) on Going live; the name opens its own page, the owner's
    // confirmations stay forms on the list.
    expect(page.body.match(/data-readiness-count/g)).toHaveLength(1);
    expect(page.body).toContain('href="/app/assistant/name"');
    expect(page.body).toContain('action="/app/onboarding/attest"');
    expect(page.body).not.toContain('<video');
  });

  it('redirects the old setup pages and keeps unauthenticated access private', async () => {
    for (const url of ['/app/guide', '/app/onboarding']) {
      const old = await app.inject({ url, headers: { cookie } });
      expect(old.statusCode).toBe(302);
      expect(old.headers.location).toBe('/app/assistant/go-live');
      const anonymous = await app.inject({ url });
      expect(anonymous.headers.location).toBe('/login');
    }
  });

  it('gives every new primary destination a real authenticated page', async () => {
    // Rule 158: the Assistant is no destination of its own; its address leads to Settings.
    expect((await app.inject({ url: '/app/assistant', headers: { cookie } })).headers.location).toBe('/app/settings#assistant');
    for (const [url, title] of [['/app/customers', 'Customers']]) {
      const page = await app.inject({ url: url!, headers: { cookie } });
      expect(page.statusCode).toBe(200);
      expect(page.body).toContain(title);
      const anonymous = await app.inject({ url: url! });
      expect(anonymous.headers.location).toBe('/login');
    }
  });

  it('keeps the Books-off refusal inside the signed-in shell', async () => {
    const page = await app.inject({ url: '/app/books', headers: { cookie, accept: 'text/html' } });
    expect(page.statusCode).toBe(404);
    expect(page.body).toContain('owner-shell');
    expect(page.body).not.toContain('data-nav="books"');
  });

  it('moves the assistant\'s month and "How it is going" to Reports without dropping queries (jury K1)', async () => {
    for (const [oldPath, hash] of [['/app/assistant/permissions/month', '#assistant'], ['/app/onboarding/activity', '']]) {
      const old = await app.inject({ url: `${oldPath}?period=week`, headers: { cookie } });
      expect(old.statusCode).toBe(302);
      const target = new URL(old.headers.location!, 'http://localhost');
      expect(target.pathname).toBe('/app/results');
      expect(target.hash).toBe(hash);
      expect(target.searchParams.get('period')).toBe('week');
      const page = await app.inject({ url: target.pathname + target.search, headers: { cookie } });
      expect(page.statusCode).toBe(200);
      expect((page.body.match(/<h1\b/g) ?? [])).toHaveLength(1);
    }
  });
});
