import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * THE CONNECTION CLIFF (2026-12-11).
 *
 * A page that opened a second pool connection from inside its own open
 * transaction deadlocked the pool once more pages loaded at once than the pool
 * had connections: each held one and waited for another. Ten at once on a pool
 * of ten gave 10-second waits and "timeout exceeded when trying to connect".
 *
 * Here the pool has four connections and thirty pages load at once, Today and
 * the conversation page mixed. Every one must come back 200, and soon.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd7c0000-0000-4000-8000-${RUN}0011`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('many pages at once on a small pool (requires DATABASE_URL)', () => {
  let db: Db;
  let boss: Awaited<ReturnType<typeof import('../../src/queue/boss.js')['startBoss']>>;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  let conv = '';

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { startBoss } = await import('../../src/queue/boss.js');
    boss = await startBoss(DATABASE_URL!);
    const before = { max: process.env['DATABASE_POOL_MAX'], wait: process.env['DATABASE_CONNECT_TIMEOUT_MS'] };
    process.env['DATABASE_POOL_MAX'] = '4';
    process.env['DATABASE_CONNECT_TIMEOUT_MS'] = '8000';
    try { db = createDb(DATABASE_URL!); } finally {
      if (before.max === undefined) delete process.env['DATABASE_POOL_MAX']; else process.env['DATABASE_POOL_MAX'] = before.max;
      if (before.wait === undefined) delete process.env['DATABASE_CONNECT_TIMEOUT_MS']; else process.env['DATABASE_CONNECT_TIMEOUT_MS'] = before.wait;
    }
    await tx((x) => sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Crowd Shop', 'en')
                        on conflict (id) do nothing`.execute(x));
    await tx(async (x) => {
      const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine, is_active)
                values (${BIZ}, 'instagram', ${`ig-crowd-${RUN}`}, 'crowd-secret', 'service', true)`.execute(x);
      const c = await ensureConversation(x, b.value, `ig-crowd-${RUN}`, 'Ines Moreau', 'instagram');
      conv = c.conversationId;
      await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                values (${conv}::uuid, ${`crowd-in-${RUN}`}, 'inbound', 'text', 'is the linen dress back in size M?', now() - interval '2 minutes')`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `crowd-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Nomi', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
      kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await boss?.stop(); await db?.destroy(); });

  it('thirty pages at once on four connections: every one 200, none waits for a connection', async () => {
    const urls = Array.from({ length: 30 }, (_, i) => (i % 2 === 0 ? '/app' : `/app/inbox/${conv}`));
    const started = Date.now();
    const answers = await Promise.all(urls.map((url) => app.inject({ method: 'GET', url, headers: { cookie } })));
    const took = Date.now() - started;
    const bad = answers.map((r, i) => ({ url: urls[i], status: r.statusCode })).filter((r) => r.status !== 200);
    expect(bad).toEqual([]);
    // A deadlocked pool shows as the connect timeout (8 s here); thirty pages done well within it.
    expect(took).toBeLessThan(8_000);
  }, 60_000);
});
