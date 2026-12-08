import { sql } from 'kysely';
import type { Tx } from './client.js';

/** J4 (0264) — "Would you send this?": the owner's answer for one draft of the first look. No text is kept. */
export type VerdictRow = { readonly verdict: 'as_is' | 'small_edit' | 'rewrite'; readonly handed: boolean; readonly path: string };
export type VerdictCounts = { readonly asIs: number; readonly smallEdit: number; readonly rewrite: number };

export async function recordVerdicts(tx: Tx, businessId: string, by: string, rows: readonly VerdictRow[]): Promise<number> {
  for (const r of rows) {
    await sql`insert into first_look_verdicts (business_id, verdict, handed, path, given_by)
              values (${businessId}::uuid, ${r.verdict}, ${r.handed}, ${r.path.slice(0, 40) || 'unknown'}, ${by.slice(0, 120)})`.execute(tx);
  }
  return rows.length;
}

export async function verdictCounts(tx: Tx): Promise<VerdictCounts> {
  const r = (await sql<{ as_is: number; small_edit: number; rewrite: number }>`
    select count(*) filter (where verdict = 'as_is')::int as as_is, count(*) filter (where verdict = 'small_edit')::int as small_edit,
           count(*) filter (where verdict = 'rewrite')::int as rewrite
      from first_look_verdicts`.execute(tx)).rows[0];
  return { asIs: r?.as_is ?? 0, smallEdit: r?.small_edit ?? 0, rewrite: r?.rewrite ?? 0 };
}
