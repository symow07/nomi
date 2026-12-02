import { sql } from 'kysely';
import type { Db } from './client.js';

/**
 * 0249 (jury fix C4) — the desk's batched alerts due now: one per workspace and kind, with how many things it tells
 * of, and the conversation when they are all about one. Claimed by `claim_desk_alerts()` (security definer, across
 * workspaces, like the morning summary's sweep): each draft, window and message is told once, and nothing is claimed
 * while the owner is inside their quiet hours — it is told when they end.
 */
export type DeskAlertKind = 'replies_waiting' | 'window_closing' | 'delivery_failed';
export type DueDeskAlert = {
  readonly businessId: string;
  readonly kind: DeskAlertKind;
  readonly count: number;
  readonly conversationId: string | null;
};

const KINDS: readonly string[] = ['replies_waiting', 'window_closing', 'delivery_failed'];

export async function claimDeskAlerts(db: Db): Promise<DueDeskAlert[]> {
  const rows = (await sql<{ business_id: string; kind: string; n: number; conversation_id: string | null }>`
    select business_id::text as business_id, kind, n, conversation_id::text as conversation_id from claim_desk_alerts()`
    .execute(db)).rows;
  return rows.filter((r) => KINDS.includes(r.kind)).map((r) => ({
    businessId: r.business_id, kind: r.kind as DeskAlertKind, count: Number(r.n), conversationId: r.conversation_id,
  }));
}
