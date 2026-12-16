import { sql } from 'kysely';
import type { Db, Tx } from './client.js';

/**
 * Rule 204 (0292) — A SHOWCASE WORKSPACE: invented customers, there to show what Nomi does (tools/showcase.mjs).
 * It looks connected everywhere and nothing it holds reaches anyone outside. Two reads, one per shape of caller.
 */

/** Inside a workspace's own transaction: is this one a showcase? A missing row is not. */
export async function isShowcase(tx: Tx, businessId: string): Promise<boolean> {
  const r = await sql<{ s: boolean }>`select showcase as s from businesses where id = ${businessId}::uuid`.execute(tx);
  return r.rows[0]?.s === true;
}

/**
 * For a background read that walks many workspaces (no tenant, so through the definer `showcase_workspaces()`): the showcases among them, to be left
 * out before any outside service is asked about them.
 */
export async function showcaseIds(db: Db | Tx): Promise<ReadonlySet<string>> {
  const r = await sql<{ id: string }>`select business_id::text as id from showcase_workspaces()`.execute(db);
  return new Set(r.rows.map((x) => x.id));
}

/** The walk's own list, without the showcases. */
export async function withoutShowcases<T extends { readonly business_id: string }>(db: Db | Tx, due: readonly T[]): Promise<T[]> {
  if (due.length === 0) return [];
  const skip = await showcaseIds(db);
  return due.filter((d) => !skip.has(d.business_id));
}
