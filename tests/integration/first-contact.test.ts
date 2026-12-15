import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { sql } from 'kysely';
import { createDb, withTenantTx, type Db } from '../../src/db/client.js';
import { ensureConversation } from '../../src/db/channels.js';
import type { BusinessId } from '../../src/core/types/ids.js';

/**
 * Two first messages sent a moment apart are two deliveries at once, in two transactions (2026-12-16). They are one
 * customer with one conversation, on every channel, and both can be answered.
 */
const url = process.env['DATABASE_URL'];
const admin = process.env['MIGRATE_DATABASE_URL'];
describe.skipIf(!url || !admin)('two first messages at once (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  const bid = randomUUID() as BusinessId;
  const db: Db | null = url ? createDb(url) : null;
  beforeAll(async () => {
    const c = new pg.Client({ connectionString: admin });
    await c.connect();
    await c.query('insert into businesses (id, name) values ($1, $2)', [bid, 'First Contact Studio']);
    await c.end();
  });
  afterAll(async () => { await db?.destroy(); });

  it.each(['instagram', 'messenger', 'whatsapp', 'web_chat', 'email'] as const)('%s: one customer, one conversation, one address', async (channel) => {
    const who = channel === 'email' ? `ana-${randomUUID()}@example.test` : channel === 'whatsapp' ? `4477${String(Date.now()).slice(-8)}` : randomUUID();
    const made = await Promise.all(Array.from({ length: 4 }, () => withTenantTx(db!, bid, async (tx) => {
      const r = await ensureConversation(tx, bid, who, null, channel);
      // The delivery's other writes, before its commit: the others are waiting meanwhile.
      await sql`select pg_sleep(0.05)`.execute(tx);
      return r;
    })));
    expect(new Set(made.map((m) => m.clientId)).size).toBe(1);
    expect(new Set(made.map((m) => m.conversationId)).size).toBe(1);
    const n = await withTenantTx(db!, bid, async (tx) => (await sql<{ addresses: number; talks: number }>`
      select (select count(*)::int from client_channels where channel = ${channel} and channel_user_id = ${who}) as addresses,
             (select count(*)::int from conversations where client_id = ${made[0]!.clientId}::uuid) as talks`.execute(tx)).rows[0]!);
    expect(n).toEqual({ addresses: 1, talks: 1 });
  });
});
