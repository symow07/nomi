import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedRunTenant, RUN_NS, RUN_BIZ } from './tenant.js';
import {
  beautySeedSql, beautyPhotoSql, beautyChecks, beautyBusinessId, inBeautyNamespace,
  BEAUTY_DRAFT, BEAUTY_DRAFT_TEXT, BEAUTY_ORDER,
} from '../../src/demo/beauty.js';
import { usabilitySeedSql, inNamespace, USABILITY_DRAFT, USABILITY_DRAFT_TEXT } from '../../src/demo/usability.js';

/**
 * THE DEMOS, AS THE PAGES SEE THEM (jury fixes L1 and L2, 2026-12-01).
 *
 *   - L1: the beauty demo is what a local instance shows; laid twice it changes nothing, every line of the usability
 *     script's list holds, and its pages speak a shop's words: no "pcs", "FOB", "proforma", "lead time" or "Min.
 *     order" on Today, the Inbox, the draft's conversation, the order's conversation or Products.
 *   - L2: the reply waiting on Today — the first thing anyone sees — is a clean draft: its card carries no "Not
 *     confirmed by you" and no "No source for", in the beauty demo and in the factory's usability workspace alike.
 *     The factory's draft once read "…$1.45/pc FOB Ningbo, lead time 25 days, CE certified", with both warnings
 *     under the Send button (STRAT-13).
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const NS = `b${Date.now().toString(16).slice(-7)}`;
const BIZ = beautyBusinessId(NS);
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const EXPORT_WORDS = /\bpcs\b|\bFOB\b|proforma|lead[- ]time|Min\. order/i;

type Db = import('../../src/db/client.js').Db;

d('the demos, as the pages see them (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 60_000 }, () => {
  let db: Db;
  const apps: import('fastify').FastifyInstance[] = [];

  const run = async (text: string): Promise<void> => {
    const pg = (await import('pg')).default;
    const c = new pg.Client({ connectionString: MIGRATE_URL });
    await c.connect();
    try { await c.query('begin'); await c.query(text); await c.query('commit'); }
    catch (e) { await c.query('rollback'); throw e; } finally { await c.end(); }
  };
  const photos = (): Map<string, Uint8Array> => {
    const dir = fileURLToPath(new URL('../../src/demo/photos/', import.meta.url));
    return new Map(readdirSync(dir).filter((f) => f.endsWith('.jpg')).map((f) => [f, readFileSync(join(dir, f))]));
  };
  /** The owner's pages of one business, signed in. */
  const ownerOf = async (businessId: string): Promise<(url: string) => Promise<string>> => {
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const app = Fastify({ logger: false });
    const code = `demo-${businessId.slice(0, 8)}`;
    registerWebApp(app, {
      db, businessId, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
      kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    apps.push(app);
    const cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
    return async (url) => {
      const r = await app.inject({ method: 'GET', url, headers: { cookie } });
      expect(r.statusCode, url).toBe(200);
      return r.body;
    };
  };
  /** What the card says beside a waiting draft, and nothing it may not. */
  const cleanCard = (html: string, draftText: string, where: string): void => {
    expect(html, where).toContain(draftText.replaceAll('&', '&amp;').replaceAll("'", '&#39;').slice(0, 40));
    expect(html, where).not.toContain('class="approval-warnings"');
    expect(html, where).not.toMatch(/Not confirmed by you|No source for/);
  };

  beforeAll(async () => {
    await seedRunTenant();
    await run(usabilitySeedSql(RUN_NS));
    await run(beautySeedSql(NS));
    await run(beautySeedSql(NS));                // idempotent by construction
    await run(beautyPhotoSql(photos(), NS));
    await run(beautyPhotoSql(photos(), NS));
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
  }, 120_000);

  afterAll(async () => { for (const a of apps) await a.close(); await db?.destroy(); });

  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(BIZ); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(db, bid.value, fn);
  };

  it('L1 · every line of the beauty workspace\'s list holds, read inside the tenant', async () => {
    for (const c of beautyChecks(NS)) {
      const r = await tx((t) => sql.raw<{ ok: boolean }>(c.sql).execute(t));
      expect(r.rows[0]?.ok, `${c.key}: ${c.en}`).toBe(true);
    }
  });

  it('L1 · laid twice, nothing doubles: twelve products, twelve photos, sixty-eight customers', async () => {
    const n = await tx(async (t) => (await sql<{ products: number; photos: number; customers: number; aliases: number }>`
      select (select count(*) from products where business_id = ${BIZ}::uuid)::int as products,
             (select count(*) from product_images i join products p on p.id = i.product_id where p.business_id = ${BIZ}::uuid)::int as photos,
             (select count(*) from clients where business_id = ${BIZ}::uuid)::int as customers,
             (select count(*) - count(distinct (a.product_id, a.alias)) from product_aliases a join products p on p.id = a.product_id
               where p.business_id = ${BIZ}::uuid)::int as aliases`.execute(t)).rows[0]!);
    expect(n).toEqual({ products: 12, photos: 12, customers: 68, aliases: 0 });
  });

  it('L1 · its pages speak a shop\'s words, and the photos are served', async () => {
    const get = await ownerOf(BIZ);
    const pages = ['/app', '/app/inbox', '/app/inbox?filter=all', '/app/products',
      `/app/inbox/${inBeautyNamespace(BEAUTY_DRAFT.id, NS)}`, `/app/inbox/${inBeautyNamespace(BEAUTY_ORDER.id, NS)}`];
    for (const url of pages) {
      const text = (await get(url)).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ');
      expect(text.match(EXPORT_WORDS)?.[0] ?? null, url).toBeNull();
    }
    expect(await get('/app/products')).toMatch(/\/media\/demo-[0-9a-f]{8}-product-photo-00-jpg/);
  });

  it('L2 · the hero on Today is the clean draft, in the beauty demo', async () => {
    const get = await ownerOf(BIZ);
    cleanCard(await get('/app'), BEAUTY_DRAFT_TEXT, 'Today');
    cleanCard(await get(`/app/inbox/${inBeautyNamespace(BEAUTY_DRAFT.id, NS)}`), BEAUTY_DRAFT_TEXT, 'the conversation');
  });

  it('L2 · and in the factory\'s usability workspace', async () => {
    const get = await ownerOf(RUN_BIZ);
    cleanCard(await get(`/app/inbox/${inNamespace(USABILITY_DRAFT.id, RUN_NS)}`), USABILITY_DRAFT_TEXT, 'the conversation');
  });
});
