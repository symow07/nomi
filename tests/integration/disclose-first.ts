import pg from 'pg';

/**
 * Rule 149 (0271) — since 2026-12-09 the first reply sent alone opens with the disclosure only where the operator set
 * `disclose_first`. The tests written before it read that mode, and keep reading it: each sets the flag for its own
 * workspace, as the operator would (`tools/ops-flags.mjs`). The default, asked-only, is read by
 * `tests/integration/language-gate.test.ts` and `tests/pipeline/asked-only.test.ts`.
 */
export async function discloseFirst(businessId: string): Promise<void> {
  const url = process.env['MIGRATE_DATABASE_URL'];
  if (!url) throw new Error('disclose_first is the operator\'s: it needs MIGRATE_DATABASE_URL');
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    await c.query(`insert into ops_flags (business_id, flag, reason, set_by)
                   select $1::uuid, 'disclose_first', 'rule 149 test', 'test'
                    where not exists (select 1 from ops_flags where business_id = $1::uuid and flag = 'disclose_first' and cleared_at is null)`, [businessId]);
  } finally {
    await c.end();
  }
}
