import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { seedRunTenant, RUN_BIZ } from './tenant.js';

/**
 * 2026-12-17 — the owner: "the conversation doesn't reload automatically you need to refresh the page every time to
 * see the new sent message either from nomi or the client". An open conversation and the Inbox now draw what changed
 * in place (liveScript.ts item 10): no reload, no line to press, Copilot's pane left exactly as it was. Nomi's own
 * reply is news too (live.ts `conversationMark`), not only the customer's message.
 *
 * In a real browser over the run's seeded workspace; the messages are written the way the worker writes them, as
 * rows, while the page is open.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;
const WAIT = 15_000;

d('new messages appear without a reload (2026-12-17)', () => {
  let app: FastifyInstance;
  let base = '';
  let cookie = '';
  let admin: import('pg').Client;
  let conv = '';
  const written: string[] = [];

  const write = async (direction: 'inbound' | 'outbound', text: string): Promise<void> => {
    const r = await admin.query(
      'insert into messages (conversation_id, direction, text_content) values ($1, $2, $3) returning id', [conv, direction, text]);
    written.push((r.rows[0] as { id: string }).id);
  };

  beforeAll(async () => {
    await seedRunTenant();
    const pg = (await import('pg')).default;
    admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] });
    await admin.connect();
    conv = ((await admin.query(
      `select c.id from conversations c where c.business_id = $1
         and exists (select 1 from messages m where m.conversation_id = c.id)
       order by c.id limit 1`, [RUN_BIZ])).rows[0] as { id: string }).id;
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db: createDb(DATABASE_URL!), businessId: RUN_BIZ, accessCode: 'live-swap-code',
      sessionSecret: 'a-test-session-secret-of-sufficient-length', employeeName: 'Nomi', avatar: '', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const login = await app.inject({ method: 'POST', url: '/login', payload: 'code=live-swap-code', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
    base = await app.listen({ host: '127.0.0.1', port: 0 });
  }, 120_000);

  afterAll(async () => {
    if (written.length) await admin.query('delete from messages where id = any($1::uuid[])', [written]);
    await app?.close();
    await admin?.end();
  });

  /** The part of the page holds these words, within the wait. */
  const shows = (page: import('playwright').Page, part: string, words: string) => page.waitForFunction(
    `(document.querySelector(${JSON.stringify(part)})?.textContent ?? '').includes(${JSON.stringify(words)})`, undefined, { timeout: WAIT });

  const browse = async <R>(fn: (page: import('playwright').Page) => Promise<R>): Promise<R> => {
    const { chromium } = await import('playwright');
    const browser = await chromium.launch();
    try {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const [name, ...rest] = cookie.split('=');
      await ctx.addCookies([{ name: name!, value: rest.join('='), url: base }]);
      return await fn(await ctx.newPage());
    } finally { await browser.close(); }
  };

  it('an open conversation shows Nomi\'s reply, then the customer\'s message, in place: no reload, Copilot untouched', async () => {
    await browse(async (page) => {
      expect((await page.goto(`${base}/app/inbox/${conv}`))?.status()).toBe(200);
      expect(await page.getAttribute('[data-live]', 'data-live-swap')).toBe('.listpane,.catchup,.conv-thread,.conv-acts');
      const first = await page.getAttribute('[data-live]', 'data-live');
      // Marks that a reload would wipe: on the window, and on Copilot's pane (never swapped).
      await page.evaluate(`window.__stayed = 1; document.querySelector('[data-conversation-tools]').__same = 1`);

      const reply = `Nomi answered ${Date.now()}`;
      await write('outbound', reply);
      await shows(page, '.conv-thread', reply);

      const asked = `Customer wrote ${Date.now()}`;
      await write('inbound', asked);
      await shows(page, '.conv-thread', asked);
      await shows(page, '.listpane', asked.slice(0, 12));

      const kept = await page.evaluate(`({ stayed: window.__stayed === 1,
        same: document.querySelector('[data-conversation-tools]').__same === 1,
        line: document.querySelector('[data-live]').children.length })`) as { stayed: boolean; same: boolean; line: number };
      expect(kept).toEqual({ stayed: true, same: true, line: 0 });
      // The page's mark moved on with it, so the same message is not drawn again and again.
      expect(await page.getAttribute('[data-live]', 'data-live')).not.toBe(first);
    });
  }, 90_000);

  it('a part being typed in waits until the reader is done, then catches up', async () => {
    await browse(async (page) => {
      await page.goto(`${base}/app/inbox/${conv}`);
      // The list's search box: opened, focused and holding words, as a reader who is looking for someone.
      await page.evaluate(`(() => { const f = document.querySelector('.lp-find'); f.open = true;
        const q = f.querySelector('input[type=search], input[name=q]'); q.value = 'still typing'; q.focus(); })()`);
      const asked = `While searching ${Date.now()}`;
      await write('inbound', asked);
      await shows(page, '.conv-thread', asked);
      expect(await page.evaluate(`document.querySelector('.lp-find input[name=q]').value`)).toBe('still typing');
      expect(await page.evaluate(`document.activeElement === document.querySelector('.lp-find input[name=q]')`)).toBe(true);
      // Done typing: the list catches up on the next ask.
      await page.evaluate(`(() => { const q = document.querySelector('.lp-find input[name=q]'); q.value = q.defaultValue; q.blur();
        document.querySelector('.lp-find').open = false; })()`);
      await shows(page, '.listpane', asked.slice(0, 12));
    });
  }, 90_000);

  it('the Inbox list draws a new message into its rows in place', async () => {
    await browse(async (page) => {
      expect((await page.goto(`${base}/app/inbox?filter=all`))?.status()).toBe(200);
      expect(await page.getAttribute('[data-live]', 'data-live-swap')).toBe('.il-menu,.il-main');
      await page.evaluate(`window.__stayed = 1`);
      const asked = `Inbox row ${Date.now()}`;
      await write('inbound', asked);
      await shows(page, '.il-main', asked.slice(0, 12));
      expect(await page.evaluate(`window.__stayed === 1 && document.querySelector('[data-live]').children.length === 0`)).toBe(true);
    });
  }, 90_000);
});
