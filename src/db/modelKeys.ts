import { sql } from 'kysely';
import type { Db, Tx } from './client.js';
import type { BookRow, KeyFailure, OwnProvider } from '../llm/ownKey.js';

/**
 * Rule 192 (0285) — a workspace's own OpenAI or Anthropic key. The key itself is sealed before it reaches here and
 * never read back by a page: a page reads `ownKeyState`, which has its last four characters and nothing more.
 */

export type OwnKeyState = {
  readonly provider: OwnProvider;
  readonly last4: string;
  readonly setAt: Date;
  readonly checkedAt: Date | null;
  readonly failingSince: Date | null;
  readonly failure: KeyFailure | null;
};

/** The workspace's key as a page may say it, or null: answered on Nomi's own account. */
export async function ownKeyState(tx: Tx): Promise<OwnKeyState | null> {
  const r = (await sql<{ provider: OwnProvider; last4: string; set_at: Date; checked_at: Date | null; failing_since: Date | null; failure: KeyFailure | null }>`
    select provider, last4, set_at, checked_at, failing_since, failure from model_keys
     where business_id = current_business_id() and sealed is not null`.execute(tx)).rows[0];
  return r ? { provider: r.provider, last4: r.last4, setAt: r.set_at, checkedAt: r.checked_at, failingSince: r.failing_since, failure: r.failure } : null;
}

/** A key that answered its test call: saved sealed, its failure cleared. */
export async function saveOwnKey(tx: Tx, k: { readonly businessId: string; readonly provider: OwnProvider; readonly sealed: string; readonly last4: string; readonly by: string }): Promise<void> {
  await sql`
    insert into model_keys (business_id, provider, sealed, last4, set_by, set_at, checked_at)
    values (${k.businessId}::uuid, ${k.provider}, ${k.sealed}, ${k.last4}, ${k.by.slice(0, 120)}, now(), now())
    on conflict (business_id) do update set provider = excluded.provider, sealed = excluded.sealed, last4 = excluded.last4,
      set_by = excluded.set_by, set_at = now(), checked_at = now(), failing_since = null, failure = null, alerted_at = null`.execute(tx);
}

/** Back to Nomi's own account: the sealed key is emptied (the app's role never deletes). True when there was one. */
export async function removeOwnKey(tx: Tx, by: string): Promise<boolean> {
  const r = await sql`
    update model_keys set sealed = null, last4 = null, set_by = ${by.slice(0, 120)}, set_at = now(),
                          failing_since = null, failure = null, alerted_at = null
     where business_id = current_business_id() and sealed is not null`.execute(tx);
  return Number(r.numAffectedRows ?? 0) > 0;
}

/** Every process's book: every workspace with a key, or on an own-key plan, with no workspace bound. */
export async function loadKeyBook(db: Db): Promise<BookRow[]> {
  return (await sql<{ business_id: string; provider: string | null; sealed: string | null; failing_since: Date | null; own_key_plan: boolean }>`
    select business_id::text as business_id, provider, sealed, failing_since, own_key_plan from model_keys_book()`.execute(db)).rows
    .map((r) => ({ businessId: r.business_id, provider: r.provider, sealed: r.sealed, failingSince: r.failing_since, ownKeyPlan: r.own_key_plan === true }));
}

export async function reportKeyFailed(db: Db, businessId: string, why: KeyFailure): Promise<void> {
  await sql`select model_key_failed(${businessId}::uuid, ${why})`.execute(db);
}

export async function reportKeyAnswered(db: Db, businessId: string): Promise<void> {
  await sql`select model_key_answered(${businessId}::uuid)`.execute(db);
}

export type FailingKey = { readonly businessId: string; readonly provider: OwnProvider; readonly failure: KeyFailure; readonly since: Date };

/** The five-minute sweep: each failing key nobody told its owner of, claimed once. */
export async function claimOwnKeyFailures(db: Db): Promise<FailingKey[]> {
  return (await sql<{ business_id: string; provider: OwnProvider; failure: KeyFailure; since: Date }>`
    select business_id::text as business_id, provider, failure, since from claim_model_key_failures()`.execute(db)).rows
    .map((r) => ({ businessId: r.business_id, provider: r.provider, failure: r.failure, since: r.since }));
}
