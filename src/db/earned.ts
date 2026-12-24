import { sql } from 'kysely';
import type { Tx } from './client.js';

/** G4 (0102) — may this workspace send anything alone yet? */
export async function sendingAloneEarned(tx: Tx): Promise<boolean> {
  return (await sql<{ earned: boolean }>`select sending_alone_earned() as earned`.execute(tx)).rows[0]?.earned === true;
}
