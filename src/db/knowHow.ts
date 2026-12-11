/**
 * Rule 159 (0274) — the vault in the database: bring it up to the code at start, count its uses per workspace, and
 * read it back for the owner's page. The entries and the rules that find them are in
 * src/core/conversation/knowHowVault.ts and knowHow.ts; the table and its one writer are migrations/0274_know_how.sql.
 */
import { sql, type Kysely } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import type { KnowHowRepo } from './ports.js';
import { KNOW_HOW_VAULT, type KnowHowEntry } from '../core/conversation/knowHowVault.js';
import { KNOW_HOW_SOURCES, type KnowHowSource } from '../core/conversation/knowHowSources.js';

/**
 * The code's vault, written to the database: entries whose version moved are rewritten, entries no longer in the code
 * are retired. Idempotent and safe from several replicas at once. Returns how many rows changed.
 */
export async function syncKnowHow(
  // The pool or a transaction, whichever schema type it carries.
  db: Kysely<any>,
  vault: readonly KnowHowEntry[] = KNOW_HOW_VAULT,
  sources: readonly KnowHowSource[] = KNOW_HOW_SOURCES,
): Promise<number> {
  const entries = vault.map((e, position) => ({
    id: e.id, version: e.version, topic: e.topic, stage: e.stage, title: e.title, principle: e.principle,
    do: e.do, dont: e.dont, cues: e.cues, say: e.say ?? null, sources: e.sources, position,
  }));
  const r = await sql<{ n: number }>`
    select know_how_sync(${JSON.stringify(sources)}::jsonb, ${JSON.stringify(entries)}::jsonb) as n`.execute(db);
  return Number(r.rows[0]?.n ?? 0);
}

/** Per workspace: an entry guided the writer, or its words were said with no model. */
export function knowHowRepo(tx: Tx, businessId: BusinessId): KnowHowRepo {
  return {
    async used(ids, as) {
      for (const id of [...new Set(ids)]) {
        await sql`
          insert into know_how_uses (business_id, entry_id, guided, said, last_used_at)
          select ${businessId}::uuid, k.id, ${as === 'guided' ? 1 : 0}, ${as === 'said' ? 1 : 0}, now()
            from know_how k where k.id = ${id}
          on conflict (business_id, entry_id) do update
             set guided = know_how_uses.guided + excluded.guided, said = know_how_uses.said + excluded.said,
                 last_used_at = now()`.execute(tx);
      }
    },
  };
}
