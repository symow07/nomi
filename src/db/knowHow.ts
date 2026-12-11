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

/** Rule 160 — one entry of the vault as the owner's page shows it, with this workspace's counts. */
export interface VaultRow {
  readonly id: string; readonly topic: string; readonly stage: string; readonly title: string; readonly principle: string;
  readonly do: readonly string[]; readonly dont: readonly string[];
  readonly cues: Readonly<Record<string, readonly string[]>>;
  readonly say: Readonly<Record<string, readonly string[]>> | null;
  readonly sources: readonly string[]; readonly guided: number; readonly said: number;
}
export interface VaultSourceRow { readonly id: string; readonly kind: string; readonly title: string; readonly author: string; readonly year: number; readonly url: string | null }

/** The vault as the database holds it (what the turn reads), in the code's order, retired entries left out. */
export async function readVault(tx: Tx): Promise<{ entries: VaultRow[]; sources: VaultSourceRow[] }> {
  const entries = (await sql<{ id: string; topic: string; stage: string; title: string; principle: string; do_list: string[]; dont_list: string[];
    cues: Record<string, string[]>; say: Record<string, string[]> | null; sources: string[]; guided: number | null; said: number | null }>`
    select k.id, k.topic, k.stage, k.title, k.principle, k.do_list, k.dont_list, k.cues, k.say, k.sources, u.guided, u.said
      from know_how k left join know_how_uses u on u.entry_id = k.id and u.business_id = current_business_id()
     where k.retired_at is null
     order by k.position`.execute(tx)).rows;
  const sources = (await sql<VaultSourceRow>`
    select id, kind, title, author, year, url from know_how_sources order by year, id`.execute(tx)).rows;
  return {
    entries: entries.map((r) => ({ id: r.id, topic: r.topic, stage: r.stage, title: r.title, principle: r.principle, do: r.do_list,
      dont: r.dont_list, cues: r.cues, say: r.say, sources: r.sources, guided: Number(r.guided ?? 0), said: Number(r.said ?? 0) })),
    sources,
  };
}

/** Rule 160 — the answer bank (rule 153) as the owner reads it: in use, waiting for the owner, or kept and not said again. */
export const LEARNED_FILTERS = ['active', 'awaiting', 'kept'] as const;
export type LearnedFilter = (typeof LEARNED_FILTERS)[number];
export const learnedFilter = (raw: unknown): LearnedFilter => (LEARNED_FILTERS as readonly unknown[]).includes(raw) ? raw as LearnedFilter : 'active';
export interface LearnedRow {
  readonly id: string; readonly question: string; readonly answer: string; readonly language: string; readonly source: string;
  readonly whyNot: readonly string[]; readonly retiredBy: string | null; readonly uses: number; readonly createdAt: Date;
}
export const LEARNED_PAGE = 50;

export async function readLearned(tx: Tx, filter: LearnedFilter): Promise<{ rows: LearnedRow[]; counts: Record<LearnedFilter, number> }> {
  const which = filter === 'active' ? sql`b.status = 'active' and b.reusable`
    : filter === 'awaiting' ? sql`b.status = 'awaiting'`
    : sql`not (b.status = 'active' and b.reusable) and b.status <> 'awaiting'`;
  const rows = (await sql<{ id: string; question: string; answer: string; language: string; source: string; why_not: string[];
    retired_by: string | null; uses: number; created_at: Date }>`
    select b.id, b.question, b.answer, b.language, b.source, b.why_not, b.retired_by, b.uses, b.created_at
      from answer_bank b
     where b.business_id = current_business_id() and ${which}
     order by b.created_at desc, b.id
     limit ${LEARNED_PAGE}`.execute(tx)).rows;
  const c = (await sql<{ active: number; awaiting: number; total: number }>`
    select count(*) filter (where status = 'active' and reusable)::int as active,
           count(*) filter (where status = 'awaiting')::int as awaiting, count(*)::int as total
      from answer_bank where business_id = current_business_id()`.execute(tx)).rows[0] ?? { active: 0, awaiting: 0, total: 0 };
  return {
    rows: rows.map((r) => ({ id: r.id, question: r.question, answer: r.answer, language: r.language, source: r.source, whyNot: r.why_not,
      retiredBy: r.retired_by, uses: Number(r.uses), createdAt: new Date(r.created_at) })),
    counts: { active: c.active, awaiting: c.awaiting, kept: c.total - c.active - c.awaiting },
  };
}
