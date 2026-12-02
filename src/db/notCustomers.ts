import { sql, type RawBuilder } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';

/**
 * SPAM, BLOCKED, NOT A CUSTOMER (0248; jury fix C7, 2026-12-01). A person on the team says a sender is not a customer,
 * in one of three words. From then on: their rows leave every Inbox view but their own ("Not customers"); what they
 * write is recorded and held (no model, no draft, no alert, nobody handed anything: `turnHold` → 'not_customer'); they
 * never count toward the plan (0248's trigger). Undo puts them back, from their next message on.
 *
 * The columns are written only by the database's `client_mark_not_customer`, in the transaction's own workspace.
 */
export const NOT_CUSTOMER_KINDS = ['spam', 'blocked', 'not_customer'] as const;
export type NotCustomerKind = (typeof NOT_CUSTOMER_KINDS)[number];
export const notCustomerKindOf = (raw: unknown): NotCustomerKind | null =>
  (NOT_CUSTOMER_KINDS as readonly unknown[]).includes(raw) ? raw as NotCustomerKind : null;

/** The conversation's customer row is set aside (`c` is the conversation). */
export const IS_NOT_CUSTOMER: RawBuilder<boolean> = sql<boolean>`exists (select 1 from clients nc
  where nc.id = c.client_id and nc.not_customer_at is not null)`;

/** What the conversation page needs: is its sender set aside, and as what. */
export async function notCustomerOf(tx: Tx, conversationId: string): Promise<NotCustomerKind | null> {
  const r = (await sql<{ k: string | null }>`
    select cl.not_customer_kind as k from conversations c join clients cl on cl.id = c.client_id
     where c.id = ${conversationId}::uuid`.execute(tx)).rows[0];
  return notCustomerKindOf(r?.k ?? null);
}

/**
 * Set the conversation's sender aside (a kind) or bring them back (null). Marking also lets go of what waited for
 * them: their pending drafts are rejected, so nothing drafted for a newsletter can still be sent. Returns false when
 * nothing changed (already so, or no such conversation in this workspace).
 */
export async function markNotCustomer(tx: Tx, businessId: BusinessId | string, conversationId: string,
  kind: NotCustomerKind | null, by: string): Promise<boolean> {
  const client = (await sql<{ id: string }>`
    select client_id::text as id from conversations where id = ${conversationId}::uuid and business_id = ${String(businessId)}::uuid`
    .execute(tx)).rows[0]?.id;
  if (!client) return false;
  const changed = (await sql<{ r: boolean }>`select client_mark_not_customer(${client}::uuid, ${kind}, ${by}) as r`.execute(tx)).rows[0]?.r === true;
  if (changed && kind !== null) {
    await sql`
      update drafts d set status = 'rejected', decided_at = now()
        from conversations c
       where d.conversation_id = c.id and c.client_id = ${client}::uuid and c.business_id = ${String(businessId)}::uuid
         and d.status = 'pending'`.execute(tx);
  }
  return changed;
}

/**
 * Is the conversation's sender set aside? Asked at the start of a turn, before anything else, and again just before the
 * turn commits. That second asking (`lock`) holds the customer row FOR SHARE until the turn's transaction ends, so a
 * mark made meanwhile waits for the turn, then rejects the draft it wrote; and a mark made first is seen here.
 */
export async function senderNotCustomer(tx: Tx, conversationId: string, lock = false): Promise<boolean> {
  if (!lock) return (await notCustomerOf(tx, conversationId)) !== null;
  const r = (await sql<{ k: string | null }>`
    select cl.not_customer_kind as k from conversations c join clients cl on cl.id = c.client_id
     where c.id = ${conversationId}::uuid for share of cl`.execute(tx)).rows[0];
  return notCustomerKindOf(r?.k ?? null) !== null;
}
