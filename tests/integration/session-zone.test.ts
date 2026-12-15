import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import pg from 'pg';
import { createDb, createReadOnlyDb, type Db } from '../../src/db/client.js';

/**
 * THE APP'S SESSIONS KEEP UTC, WHATEVER ZONE THE DATABASE WAS MADE WITH (2026-12-16).
 *
 * A `::date` is read in the session's zone. On a Postgres made on a Mac in China the invoice reminders' day was one out
 * from midnight to eight in the morning, so a reminder that was due was not sent. The role is given another zone here,
 * as such a database would give it, and the app's own connections still say UTC.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

d('the session zone (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db, reader: Db, admin: pg.Client;
  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`alter role nomi_app set timezone to 'Asia/Shanghai'`);
    db = createDb(DATABASE_URL!); reader = createReadOnlyDb(DATABASE_URL!);
  });
  afterAll(async () => {
    await admin.query(`alter role nomi_app reset timezone`);
    await db.destroy(); await reader.destroy(); await admin.end();
  });

  it('a late evening in UTC is still that day, to both of the app\'s pools', async () => {
    const plain = new pg.Client({ connectionString: DATABASE_URL });
    await plain.connect();
    const day = `select ('2026-12-15T20:00:00Z'::timestamptz)::date::text as d`;
    expect((await plain.query(day)).rows[0].d, 'the fixture: this role\'s own zone is China\'s').toBe('2026-12-16');
    await plain.end();
    for (const pool of [db, reader]) {
      expect((await sql.raw<{ d: string }>(day).execute(pool)).rows[0]!.d).toBe('2026-12-15');
    }
  });
});
