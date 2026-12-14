import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';
import type { PageFactsReader } from '../../src/llm/ports.js';
import type { StoreFetcher } from '../../src/net/publicFetch.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * Rule 175 (0280) — the business's own site as knowledge, through the real routes and the weekly job; the web and the
 * model faked, the site changed between looks.
 *   · a page's line that disagrees with what the owner taught cannot be ticked, and approving never writes it;
 *   · the weekly look: an unchanged page costs nothing; a changed one is read again and WAITS; one alert;
 *   · a line from the site that disagrees with one taught later is left out of what the turn retrieves, and the
 *     owner's choice archives one of the two.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `e7740000-0000-4000-8000-${RUN}0001`;
const CODE = `sr-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const HOST = `shop-${RUN}.example`;
const PAGE = `https://${HOST}/pages/returns`;
const html = (...sentences: string[]) => `<html><body><h1>Policies</h1>${sentences.map((x) => `<p>${x}</p>`).join('')}</body></html>`;

d('rule 175 · the site read, kept up to date, and what she taught wins (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let cookie = '';
  const site: Record<string, string> = {};
  let asked = 0;
  const fetcher: StoreFetcher = { get: async (url) => ({ status: 200, contentType: 'text/html; charset=utf-8', body: site[url] ?? html('Nothing here yet.') }) };
  const reader: PageFactsReader = {
    read: async ({ text }) => {
      asked++;
      const facts = text.split('\n').filter((l) => l.endsWith('.')).map((q) => ({ fact: q, quote: q }));
      return { facts, promptVersion: 'test', modelId: 'test', usage: { inputTokens: 7, outputTokens: 3 } };
    },
  };
  const post = (url: string, body: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url: url.replace('/app/assistant/knowledge/readings/', '/app/knowledge/from-page/'), headers: { cookie, ...FORM }, payload: new URLSearchParams(body).toString() });
  const get = (url: string) => app.inject({ method: 'GET', url, headers: { cookie } });
  const knowledge = async () => (await admin.query(
    `select id::text as id, content, status, from_proposal::text as from_proposal from product_knowledge where business_id = $1 order by content`, [BIZ])).rows as
    { id: string; content: string; status: string; from_proposal: string | null }[];
  const teach = async (content: string) => (await admin.query(
    `insert into product_knowledge (business_id, product_id, kind, label, content, source) values ($1, null, 'faq', 'Taught', $2, 'owner_confirmed') returning id::text as id`, [BIZ, content])).rows[0].id as string;

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, kind, country) values ($1, $2, 'online_shop', 'US')`, [BIZ, `Site ${RUN}`]);
    await admin.query(`insert into tenant_budgets (business_id, daily_llm_calls, daily_tokens, soft_warn_pct, on_exceeded) values ($1, 1000, 1000000, 80, 'pause')`, [BIZ]);
    await admin.query(`insert into web_chat_look (business_id, site_url, site_hosts) values ($1, $2, $3)`, [BIZ, `https://${HOST}`, [HOST, `www.${HOST}`]]);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Nomi', avatar: '👩‍💼', provider: 'disabled', factsTtlMs: 0,
      secureCookie: false, messagingEnabled: false, storeFetcher: fetcher, pageFactsReader: reader,
      kickOutbound: async () => {}, kickDrive: async () => {}, enqueueInbound: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  let reading = '';
  it('a line that disagrees with what she taught cannot be ticked, and approving never writes it', async () => {
    await teach('Returns within 30 days.');
    site[PAGE] = html('Returns within 14 days.', 'Exchanges are free.');
    reading = String((await post('/app/knowledge/from-page', { address: PAGE, text: '' })).headers['location']);
    const page = (await get(reading)).body;
    expect(page).toContain(t('en', 'site.held', { taught: 'Returns within 30 days.' }));
    expect((page.match(/name="line:/g) ?? []).length).toBe(1);
    // The page's fingerprint is kept with the reading.
    const print = (await admin.query(`select page_print from knowledge_proposals where id = $1`, [reading.split('/').pop()])).rows[0].page_print as string;
    expect(print).toMatch(/^[0-9a-f]{16}$/);
    // Even a forged tick on the held line writes nothing of it.
    const out = await post(`${reading}/confirm`, { 'line:f1': 'on', 'line:f2': 'on' });
    expect(flashSaid(out, SECRET)).toBe(t('en', 'site.flash.someHeld', { n: 1, held: 1 }));
    expect((await knowledge()).filter((k) => k.status === 'active').map((k) => k.content)).toEqual(['Exchanges are free.', 'Returns within 30 days.']);
  });

  it('the weekly look: unchanged costs nothing; changed is read again and waits; one alert; a week before the next', async () => {
    const { lookAtSite } = await import('../../src/pipeline/siteReread.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(BIZ); if (!bid.ok) throw new Error('id');
    const alerts: number[] = [];
    const deps = { db, fetcher, reader, alert: async (_b: unknown, n: number) => { alerts.push(n); } };
    const due = async () => (await admin.query(`select count(*)::int as n from site_reading_workspaces() where business_id = $1`, [BIZ])).rows[0].n as number;
    expect(await due()).toBe(1);
    const before = asked;
    expect(await lookAtSite(deps, bid.value)).toEqual({ looked: 1, changed: 0, reread: 0, stopped: false });
    expect([asked - before, alerts.length]).toEqual([0, 0]);
    expect(await due()).toBe(0);

    site[PAGE] = html('Returns within 30 days.', 'Exchanges are free.', 'Gift wrapping is available.');
    const out = await lookAtSite(deps, bid.value);
    expect(out).toEqual({ looked: 1, changed: 1, reread: 1, stopped: false });
    expect([asked - before, alerts]).toEqual([1, [1]]);
    const waiting = (await admin.query(`select id::text as id, decided_at from knowledge_proposals where business_id = $1 and reread_of = $2`, [BIZ, reading.split('/').pop()])).rows;
    expect(waiting.length).toBe(1);
    expect(waiting[0].decided_at).toBeNull();
    // What the old reading taught stays live until she approves the new one.
    expect((await knowledge()).filter((k) => k.status === 'active').map((k) => k.content)).toEqual(['Exchanges are free.', 'Returns within 30 days.']);
    // A second look the same week finds the reading already waiting: nothing read again.
    await admin.query(`update web_chat_look set site_looked_at = null where business_id = $1`, [BIZ]);
    expect((await lookAtSite(deps, bid.value)).reread).toBe(0);
    expect(asked - before).toBe(1);
  });

  it('a site line that disagrees with one taught later is left out of replies; the owner keeps one, the other archived', async () => {
    const siteLine = (await knowledge()).find((k) => k.content === 'Exchanges are free.')!;
    expect(siteLine.from_proposal).not.toBeNull();
    // A site line with a figure, then a taught line that disagrees.
    await admin.query(`update product_knowledge set content = 'Exchanges are free within 10 days.' where id = $1`, [siteLine.id]);
    const taughtId = await teach('Exchanges are free within 7 days.');
    const { withTenantTx } = await import('../../src/db/client.js');
    const { tenantRepos } = await import('../../src/db/repos.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(BIZ); if (!bid.ok) throw new Error('id');
    const found = await withTenantTx(db, bid.value, (tx) => tenantRepos(tx, bid.value).knowledge.retrieve({ query: 'exchanges free days', productId: null, k: 10 }));
    expect(found.map((k) => k.content)).toContain('Exchanges are free within 7 days.');
    expect(found.map((k) => k.content)).not.toContain('Exchanges are free within 10 days.');

    const { siteClashes } = await import('../../src/db/siteReading.js');
    const clashes = await withTenantTx(db, bid.value, (tx) => siteClashes(tx, bid.value));
    expect(clashes.map((c) => [c.site.id, c.taught.id])).toEqual([[siteLine.id, taughtId]]);
    const out = await post('/app/settings/channels/chat/clash', { site: siteLine.id, taught: taughtId, keep: 'taught' });
    expect(flashSaid(out, SECRET)).toBe(t('en', 'site.flash.kept'));
    expect((await knowledge()).find((k) => k.id === siteLine.id)!.status).toBe('archived');
    expect((await knowledge()).find((k) => k.id === taughtId)!.status).toBe('active');
    // Again: they no longer disagree (one is archived), so nothing more is touched.
    expect(flashSaid(await post('/app/settings/channels/chat/clash', { site: siteLine.id, taught: taughtId, keep: 'site' }), SECRET)).toBe(t('en', 'site.flash.gone'));
    expect((await knowledge()).find((k) => k.id === taughtId)!.status).toBe('active');
    const audit = (await admin.query(`select count(*)::int as n from channel_audit where business_id = $1 and action = 'knowledge_clash_settled'`, [BIZ])).rows[0].n;
    expect(audit).toBe(1);
  });
});
