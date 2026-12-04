import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { seedRunTenant, RUN_BIZ } from './tenant.js';

/**
 * JURY FIXES, A4 — THE TASK TEST (master prompt §3.10 and §5 A4; the information architect's IA-34). How many taps each
 * common job takes, counted by following the links the real app draws (the rail, the sidebars, the pages' own doors),
 * over the run's seeded workspace with a channel answering (so Stop is drawn; restored after). A tap is one link followed; a link that redirects is
 * still one tap, landing where it goes. The count is the taps that bring the job's control on screen (the page
 * named, or a page carrying the form named); pressing that control is the job itself, not counted.
 *
 *   From Settings, each of the nine Settings tasks: at most two taps (or one search, once Settings has one: thread S).
 *   From Today: Stop and "Add product" at most two taps; the ten common jobs are measured and printed, so the
 *   before-and-after table (§9) reads them from here.
 *   From every owner page: Stop at most two taps (held).
 */
type Target = { readonly path?: string; readonly form?: string };
type Task = { readonly name: string; readonly target: Target; readonly limit?: number };

const STOP: Target = { form: '/app/business/stop-assistant' };

export const SETTINGS_TASKS: readonly Task[] = [
  { name: 'change opening hours', target: { path: '/app/settings/business/hours' }, limit: 2 },
  { name: 'add a holiday', target: { path: '/app/settings/business/hours' }, limit: 2 },
  { name: "change the assistant's name", target: { path: '/app/settings/assistant/name' }, limit: 2 },
  { name: 'change what the assistant may send alone', target: { path: '/app/settings/assistant' }, limit: 2 },
  { name: 'invite a teammate', target: { path: '/app/settings/team' }, limit: 2 },
  { name: 'change my language', target: { path: '/app/settings/personal/account' }, limit: 2 },
  { name: 'download my customers', target: { path: '/app/settings/business/data' }, limit: 2 },
  { name: 'connect Instagram', target: { path: '/app/settings/channels/meta' }, limit: 2 },
  { name: 'see my plan and what I pay', target: { path: '/app/settings/billing' }, limit: 2 },
];

/** The information architect's ten common jobs, from Today. Approving a reply is counted to the Inbox, plus the tap that opens the conversation. */
export const TODAY_JOBS: readonly (Task & { readonly plus?: number })[] = [
  { name: 'approve a reply', target: { path: '/app/inbox' }, plus: 1 },
  { name: 'find a customer', target: { path: '/app/customers' } },
  { name: 'add a product', target: { path: '/app/products/add' }, limit: 2 },
  { name: 'teach a fact', target: { path: '/app/assistant/knowledge' } },
  { name: 'connect Instagram', target: { path: '/app/settings/channels/meta' } },
  { name: 'see unpaid invoices', target: { path: '/app/books/invoices' } },
  { name: 'change what the assistant sends alone', target: { path: '/app/settings/assistant' } },
  { name: 'invite a teammate', target: { path: '/app/settings/team' } },
  { name: 'see the bill', target: { path: '/app/settings/billing' } },
  { name: 'Stop', target: STOP, limit: 2 },
];

const MAX = 4;

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL && process.env['MIGRATE_DATABASE_URL'] ? describe : describe.skip;

d('A4 · how many taps each job takes (requires DATABASE_URL)', () => {
  let app: FastifyInstance;
  let cookie = '';
  let admin: import('pg').Client;
  let added = false;
  let before: string | null = null;
  const draw = async (url: string) => {
    const r = await app.inject({ method: 'GET', url, headers: { accept: 'text/html', cookie: `${cookie}; yf_locale=en` } });
    return { status: r.statusCode, html: r.body, location: (r.headers['location'] as string | undefined) ?? null };
  };
  const pages = new Map<string, { at: string; html: string; links: string[] }>();

  /** The page a link lands on (following redirects), with its links. */
  const visit = async (href: string): Promise<{ at: string; html: string; links: string[] }> => {
    const known = pages.get(href); if (known) return known;
    let at = href; let r = await draw(at);
    for (let hop = 0; hop < 5 && r.status >= 300 && r.status < 400 && r.location; hop++) { at = r.location; r = await draw(at); }
    const html = r.status === 200 ? r.html : '';
    const links = [...new Set([...html.matchAll(/<a\b[^>]*\bhref="(\/app[^"#]*)"/g)].map((m) => m[1]!.replace(/&amp;/g, '&')))]
      .filter((l) => !l.startsWith('/app/live') && !/\/(download|export)\b|\.(csv|pdf|zip)\b/.test(l));
    const page = { at, html, links };
    pages.set(href, page);
    return page;
  };
  const reached = (p: { at: string; html: string }, t: Target): boolean =>
    (t.path === undefined || p.at.split('?')[0] === t.path) && (t.form === undefined || p.html.includes(`action="${t.form}"`));
  /** The fewest taps from `start` to a page where the target is, or null past MAX. */
  const taps = async (start: string, t: Target, max = MAX): Promise<number | null> => {
    let frontier = [start]; const seen = new Set(frontier);
    for (let depth = 0; depth <= max; depth++) {
      const next: string[] = [];
      for (const href of frontier) {
        const p = await visit(href);
        if (reached(p, t)) return depth;
        for (const l of p.links) if (!seen.has(l)) { seen.add(l); next.push(l); }
      }
      frontier = next;
    }
    return null;
  };

  beforeAll(async () => {
    await seedRunTenant();
    const pg = (await import('pg')).default;
    admin = new pg.Client({ connectionString: process.env['MIGRATE_DATABASE_URL'] });
    await admin.connect();
    // The books on, and one channel answering, so Books' pages and Stop are drawn; put back as they were after.
    await admin.query('update businesses set books_area = true where id = $1', [RUN_BIZ]);
    const row = (await admin.query(`select activated_at::text as at from channels where business_id = $1 and kind = 'whatsapp'`, [RUN_BIZ])).rows[0] as { at: string | null } | undefined;
    if (row) { before = row.at; await admin.query(`update channels set activated_at = coalesce(activated_at, now()) where business_id = $1 and kind = 'whatsapp'`, [RUN_BIZ]); }
    else { added = true; await admin.query(`insert into channels (business_id, kind, status, activated_at) values ($1, 'whatsapp', 'connected', now())`, [RUN_BIZ]); }
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db: createDb(DATABASE_URL!), businessId: RUN_BIZ, accessCode: 'task-taps-code',
      sessionSecret: 'a-test-session-secret-of-sufficient-length', employeeName: 'Lily', avatar: '', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      // Rule 119: the board draws Instagram and Messenger only where this installation can connect a Page, so the
      // job "connect Instagram" is walked on one that can (the login's ids are shapes, never called here).
      metaLogin: { appId: '1234567', appSecret: 'task-taps-not-a-secret', configId: '7654321' },
      publicBaseUrl: 'https://nomi.example.test', credentialKey: Buffer.alloc(32, 1), metaConnect: {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const login = await app.inject({ method: 'POST', url: '/login', payload: 'code=task-taps-code', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 120_000);
  afterAll(async () => {
    await app?.close();
    if (added) await admin.query(`delete from channels where business_id = $1 and kind = 'whatsapp'`, [RUN_BIZ]);
    else await admin.query(`update channels set activated_at = $2::timestamptz where business_id = $1 and kind = 'whatsapp'`, [RUN_BIZ, before]);
    await admin.end();
  });

  it('each Settings task is at most two taps from Settings', async () => {
    const counted = await Promise.all(SETTINGS_TASKS.map(async (task) => ({ task, n: await taps('/app/settings', task.target) })));
    // eslint-disable-next-line no-console
    console.log(`A4 · from Settings:\n  ${counted.map((c) => `${c.task.name}: ${c.n ?? `more than ${MAX}`}`).join('\n  ')}`);
    expect(counted.filter((c) => c.n === null || c.n > (c.task.limit ?? MAX)).map((c) => `${c.task.name}: ${c.n}`)).toEqual([]);
  }, 300_000);

  it('from Today: Stop and Add product within two taps; the ten common jobs measured', async () => {
    const counted: { task: (typeof TODAY_JOBS)[number]; n: number | null }[] = [];
    for (const task of TODAY_JOBS) { const n = await taps('/app', task.target); counted.push({ task, n: n === null ? null : n + (task.plus ?? 0) }); }
    // eslint-disable-next-line no-console
    console.log(`A4 · from Today:\n  ${counted.map((c) => `${c.task.name}: ${c.n ?? `more than ${MAX}`}`).join('\n  ')}`);
    expect(counted.filter((c) => c.task.limit !== undefined && (c.n === null || c.n > c.task.limit)).map((c) => `${c.task.name}: ${c.n}`)).toEqual([]);
  }, 300_000);

  /** Held since the first run (2026-12-01): the rail's Today carries Stop wherever the assistant is answering. */
  const STOP_EVERYWHERE_HELD = true;
  it('Stop from every owner page', async () => {
    // Every owner page the app links to, not only those the task searches passed through: walk until no new kind of
    // page turns up. One page of each kind is enough (the same route for another customer, week or filter draws the
    // same rail), so a link is keyed by its path with ids made generic and its query dropped.
    const kind = (href: string) => href.split('?')[0]!.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}|\/\d+(?=\/|$)/gi, '/:id');
    const seen = new Set([kind('/app')]); let frontier = ['/app'];
    while (frontier.length > 0) {
      const next: string[] = [];
      for (const href of frontier) for (const l of (await visit(href)).links) if (!seen.has(kind(l))) { seen.add(kind(l)); next.push(l); }
      frontier = next;
    }
    const owner = [...pages.values()].filter((p) => p.html.includes('<main')).map((p) => p.at.split('?')[0]!);
    const far: string[] = [];
    for (const at of [...new Set(owner)]) { const n = await taps(at, STOP, 2); if (n === null) far.push(at); }
    // eslint-disable-next-line no-console
    console.log(`A4 · Stop is more than two taps away from ${far.length} of ${new Set(owner).size} pages:\n  ${far.join('\n  ')}`);
    if (STOP_EVERYWHERE_HELD) expect(far).toEqual([]);
  }, 600_000);
});
