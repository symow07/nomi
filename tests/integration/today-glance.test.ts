import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Jury fix C8 (DESK-27) — who waits, at a glance, over Postgres: the "Needs you" count, the longest wait, and the same
 * split by channel and by who holds them ("Unassigned" is nobody's).
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd7c0000-0000-4000-8000-${RUN}0c08`;

d('C8 · who waits at a glance (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let admin: pg.Client;
  let db: import('../../src/db/client.js').Db;
  let owner = '';

  const conversation = async (name: string, channel: string, ago: string, holder: string | null) => {
    const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, $2) returning id::text as id`, [BIZ, name])).rows[0].id;
    const conv = (await admin.query(`insert into conversations (business_id, client_id, channel, assigned_to) values ($1, $2, $3, $4) returning id::text as id`,
      [BIZ, client, channel, holder])).rows[0].id;
    await admin.query(`insert into messages (conversation_id, direction, text_content, sent_at) values ($1, 'inbound', 'Hello?', now() - $2::interval)`, [conv, ago]);
  };

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL }); await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, 'Glance', 'en')`, [BIZ]);
    owner = (await admin.query(`insert into people (business_id, name, is_owner) values ($1, 'Mona', true) returning id::text as id`, [BIZ])).rows[0].id;
    await conversation('Amira', 'whatsapp', '3 hours', null);
    await conversation('Bao', 'instagram', '20 minutes', null);
    await conversation('Chen', 'instagram', '1 hour', owner);
  }, 60_000);
  afterAll(async () => { await db?.destroy(); await admin?.end(); });

  it('how many, the longest wait, by channel and by who holds them', async () => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { readWaitingSummary } = await import('../../src/db/buyersList.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    const w = await withTenantTx(db, b.value, (tx) => readWaitingSummary(tx, owner));
    expect(w.total).toBe(3);
    expect(Date.now() - w.oldest!.getTime()).toBeGreaterThan(2.9 * 3600_000);
    expect(w.byChannel).toEqual([{ channel: 'instagram', n: 2 }, { channel: 'whatsapp', n: 1 }]);
    expect(w.byHolder).toEqual([{ holder: null, n: 2 }, { holder: 'Mona', n: 1 }]);
  });
});
