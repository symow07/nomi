import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';

/**
 * WHO SEES WHAT (rule 174, migration 0279; the owner, 2026-12-12). A workspace says what a member of the team sees:
 * every customer ('everyone', the default) or only the ones they hold and the ones no person holds yet ('assigned').
 * The owner and team leads always see everyone. The database holds it (the assigned_only_* policies), so every page,
 * search, Copilot answer and export a member opens follows it without asking here; this file only reads and sets
 * the workspace's word, and says whether the signed-in viewer is held by it.
 */
export type TeamSees = 'everyone' | 'assigned';

export async function teamSeesOf(tx: Tx, B: BusinessId): Promise<TeamSees> {
  const r = (await sql<{ v: string }>`select team_sees as v from businesses where id = ${B}::uuid`.execute(tx)).rows[0];
  return r?.v === 'assigned' ? 'assigned' : 'everyone';
}

export async function setTeamSees(tx: Tx, B: BusinessId, v: TeamSees): Promise<void> {
  await sql`update businesses set team_sees = ${v} where id = ${B}::uuid`.execute(tx);
}

/** The viewer of this transaction sees only their own customers and the unassigned ones. */
export async function viewerHeldToOwn(tx: Tx): Promise<boolean> {
  return (await sql<{ v: boolean }>`select viewer_restricted() as v`.execute(tx)).rows[0]?.v === true;
}

/**
 * The member is handing this conversation to someone else, in this transaction. Postgres reads a changed row back
 * through the reading policy, and the moment it leaves them they may no longer see it: this names the one
 * conversation the policies let pass until the transaction ends (0279). Only the hand-off sets it.
 */
export async function handingAway(tx: Tx, conversationId: string): Promise<void> {
  await sql`select set_config('app.handing_away', ${conversationId}, true)`.execute(tx);
}
