import { sql } from 'kysely';
import type { Db } from './client.js';

/** sessions ended by Log out. */
export async function endSession(db: Db, sid: string, endsAtMs: number): Promise<void> {
  await sql`select end_session(${sid}::uuid, to_timestamp(${endsAtMs / 1000}))`.execute(db);
}

export async function sessionEnded(db: Db, sid: string): Promise<boolean> {
  const r = await sql<{ ended: boolean }>`select session_ended(${sid}::uuid) as ended`.execute(db);
  return r.rows[0]?.ended === true;
}
