import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';
import type { PageFactsReader } from '../../src/llm/ports.js';
import type { StoreFetcher } from '../../src/net/publicFetch.js';
import { DOCX } from '../fixtures/d11-documents.js';

/**
 * Jury fix D11 (AGENT-12, AGENT-M1) — the whole site and documents as knowledge, through the real routes; the web and
 * the model faked.
 *   · listing a site's pages fetches its home page only and asks no model (free); shipping and returns are ticked;
 *   · reading the ticked pages makes one paid reading per page, each waiting for her ticks, and the list then says so;
 *   · a Word document is opened here and read as pasted text under its name; its lines wait for her ticks;
 *   · a PDF where PDFs cannot be read, or a file that is no document, is refused with its reason and nothing spent.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `d1100000-0000-4000-8000-${RUN}0001`;
const CODE = `d11-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const SITE = `shop-${RUN}.example`;

d('Jury fix D11 · the whole site and documents (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let cookie = '';
  const fetched: string[] = [];
  const asked: string[] = [];
  const pages: Record<string, string> = {
    [`https://${SITE}/`]: `<html><body><a href="/pages/shipping">Shipping</a><a href="/pages/returns">Returns</a><a href="/pages/about">About us</a><a href="/cart">Cart</a><p>Welcome.</p></body></html>`,
    [`https://${SITE}/pages/shipping`]: '<html><body><p>We ship within 2 business days.</p></body></html>',
    [`https://${SITE}/pages/returns`]: '<html><body><p>Returns are free for 30 days.</p></body></html>',
  };
  const fetcher: StoreFetcher = {
    get: async (url) => { fetched.push(url); return { status: 200, contentType: 'text/html; charset=utf-8', body: pages[url] ?? '<p>Nothing.</p>' }; },
  };
  const reader: PageFactsReader = {
    read: async ({ text }) => {
      asked.push(text);
      const facts = text.split('\n').filter((l) => l.endsWith('.')).map((q) => ({ fact: q, quote: q }));
      return { facts, promptVersion: 'test', modelId: 'test', usage: { inputTokens: 7, outputTokens: 3 } };
    },
  };
  const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } });
  const post = (url: string, body: string) => app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload: body });
  const upload = (name: string, bytes: Buffer, type: string) => {
    const b = `----d11${RUN}`;
    const payload = Buffer.concat([
      Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`),
      bytes, Buffer.from(`\r\n--${b}--\r\n`),
    ]);
    return app.inject({ method: 'POST', url: '/app/knowledge/from-file', headers: { cookie, 'content-type': `multipart/form-data; boundary=${b}` }, payload });
  };
  const calls = async () => Number((await admin.query(`select coalesce(sum(llm_calls), 0)::int as n from usage_ledger where business_id = $1`, [BIZ])).rows[0].n);

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Intake ${RUN}`]);
    await admin.query(`insert into tenant_budgets (business_id, daily_llm_calls, daily_tokens, soft_warn_pct, on_exceeded) values ($1, 1000, 1000000, 80, 'pause')`, [BIZ]);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', factsTtlMs: 0,
      secureCookie: false, messagingEnabled: false, storeFetcher: fetcher, pageFactsReader: reader, pdfReadable: false,
      kickOutbound: async () => {}, kickDrive: async () => {}, enqueueInbound: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('the knowledge page offers both new ways in; Word files are offered, PDF is not where it cannot be read', async () => {
    const html = (await get('/app/assistant/knowledge?view=readings')).body;
    expect(html).toContain('Read your whole site');
    expect(html).toContain('action="/app/knowledge/from-file"');
    expect(html).toContain('accept=".docx,.xlsx,.csv,.txt"');
  });

  it("listing the site's pages is free: the home page only, no model asked; shipping and returns are ticked", async () => {
    const before = await calls();
    const res = await get(`/app/assistant/knowledge/site?address=${encodeURIComponent(SITE)}`);
    expect(res.statusCode).toBe(200);
    expect(fetched).toEqual([`https://${SITE}/`]);
    expect([asked.length, await calls()]).toEqual([0, before]);
    expect(res.body).toContain('<h1 class="page">Pages of your site</h1>');
    expect(res.body).toMatch(/value="https:\/\/[^"]+\/pages\/shipping" checked/);
    expect(res.body).toMatch(/value="https:\/\/[^"]+\/pages\/returns" checked/);
    expect(res.body).not.toMatch(/value="https:\/\/[^"]+\/pages\/about" checked/);
    expect(res.body).not.toContain('/cart');
    expect(res.body).toContain('Each page uses up to');
  });

  it('reading the ticked pages: one paid reading each, waiting for ticks; the list then says they were read', async () => {
    const res = await post('/app/knowledge/from-site/read', new URLSearchParams({
      address: `https://${SITE}/`, 'page:1': `https://${SITE}/pages/shipping`, 'page:2': `https://${SITE}/pages/returns`,
    }).toString());
    expect(res.statusCode).toBe(302);
    expect(flashSaid(res, SECRET)).toBe('Pages read: 2. Their lines wait for your ticks under Readings.');
    expect(asked.sort()).toEqual([expect.stringContaining('Returns are free for 30 days.'), expect.stringContaining('We ship within 2 business days.')]);
    expect(await calls()).toBe(2);
    const waiting = await admin.query(`select source from knowledge_proposals where business_id = $1 and decided_at is null order by source`, [BIZ]);
    expect(waiting.rows.map((r) => r.source)).toEqual([`https://${SITE}/pages/returns`, `https://${SITE}/pages/shipping`]);
    const again = (await get(String(res.headers['location']))).body;
    expect(again.match(/Read before, waiting for your ticks/g)).toHaveLength(2);
    // Read before, they are no longer ticked: reading the site again does not pay for them twice by accident.
    expect(again).not.toMatch(/\/pages\/shipping" checked/);
  });

  it('nothing ticked reads nothing', async () => {
    const res = await post('/app/knowledge/from-site/read', new URLSearchParams({ address: `https://${SITE}/` }).toString());
    expect(flashSaid(res, SECRET)).toBe('No page was ticked, so nothing was read.');
  });

  it('a Word document is read as pasted text under its name, and its lines wait for her ticks', async () => {
    const before = await calls();
    const res = await upload('Policies.docx', DOCX, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    expect(res.statusCode).toBe(303);
    const reading = (await get(String(res.headers['location']))).body;
    expect(reading).toContain('Policies.docx');
    expect(reading).toContain('Returns are free for 30 days.');
    expect(await calls()).toBe(before + 1);
    const row = await admin.query(`select source from knowledge_proposals where id = $1`, [String(res.headers['location']).split('/').pop()]);
    expect(row.rows[0].source).toMatch(/^file:[0-9a-f]{16}:Policies\.docx$/);
  });

  it('a PDF where PDFs cannot be read, and a file that is no document, are refused with nothing spent', async () => {
    const before = await calls();
    const pdf = await upload('List.pdf', Buffer.from('%PDF-1.7 something'), 'application/pdf');
    expect(pdf.statusCode).toBe(400);
    expect(pdf.body).toContain('PDF files cannot be read on this installation.');
    const exe = await upload('tool.exe', Buffer.from([0x4d, 0x5a, 0, 0]), 'application/octet-stream');
    expect(exe.statusCode).toBe(400);
    expect(exe.body).toContain('That file is not one that can be read here.');
    expect(await calls()).toBe(before);
  });
});
