import { sql } from 'kysely';
import { withTenantTx, type Db } from '../db/client.js';
import { parseBusinessId, type BusinessId } from '../core/types/ids.js';
import { recordSpendAlone } from '../db/usage.js';
import { allowanceOf, allowanceUsed } from '../db/allowance.js';
import { practiceOf } from '../db/practice.js';
import { metered } from '../llm/meter.js';
import { MEANING_BATCH, type EmbeddingProvider } from '../llm/embed.js';
import { loggableMessage } from '../security/loggable.js';

/**
 * Jury fix B2 (0268) — EVERY PRODUCT AND TAUGHT FACT KEEPS ITS MEANING UP TO DATE.
 *
 * Every five minutes (src/main.ts), the workspaces with a product or an active taught fact whose meaning is missing or
 * was made from other words (`meaning_of` ≠ the md5 0268 computes) have those rows' meanings made, a hundred to a call,
 * at most `ROWS_A_RUN` rows a workspace a run (a 2,000-product import is done in under an hour, and never in one burst).
 *
 * The rows are read and written under the workspace's own row security; the md5 written is the one SQL computed from
 * the words it read, and the write lands only where the words are still those words (an edit in between leaves the row
 * due, and the next run makes it again). What it cost is on the workspace's ledger, as kind 'search' (rule 29) — a
 * practice copy's on the workspace it practises for (P5). A workspace whose day's allowance is used, or held by the
 * installation's ceiling, waits for the next day: its search runs on names meanwhile.
 */

export const ROWS_A_RUN = 300;
export const WORKSPACES_A_RUN = 20;

type Due = { readonly kind: 'product' | 'fact'; readonly id: string; readonly text: string; readonly of: string };

export async function refreshMeanings(db: Db, embeddings: EmbeddingProvider): Promise<{ readonly made: number; readonly workspaces: number }> {
  const ids = (await sql<{ business_id: string }>`select business_id::text as business_id from meanings_due_workspaces(${WORKSPACES_A_RUN})`
    .execute(db)).rows.map((r) => r.business_id);
  let made = 0, workspaces = 0;
  for (const raw of ids) {
    const bid = parseBusinessId(raw);
    if (!bid.ok) continue;
    try {
      const n = await refreshWorkspace(db, bid.value, embeddings);
      made += n;
      if (n > 0) workspaces++;
    } catch (e) {
      console.error(`[meaning] ${raw}: ${loggableMessage((e as Error).message)}`);
    }
  }
  return { made, workspaces };
}

export async function refreshWorkspace(db: Db, businessId: BusinessId, embeddings: EmbeddingProvider): Promise<number> {
  return metered(async () => {
    const r = await withTenantTx(db, businessId, async (tx) => {
    if (allowanceUsed(await allowanceOf(tx))) return null;
    const due = (await sql<Due>`
      select * from (
        select 'product'::text as kind, p.id::text as id, t.text,
               md5('text-embedding-3-small:512:' || t.text) as of
          from products p, lateral (select product_meaning_text(p.id) as text) t
         where p.business_id = ${businessId}::uuid and p.is_active
           and p.meaning_of is distinct from md5('text-embedding-3-small:512:' || t.text)
         order by p.updated_at desc
         limit ${ROWS_A_RUN}
      ) a
      union all
      select * from (
        select 'fact'::text, k.id::text, t.text, md5('text-embedding-3-small:512:' || t.text)
          from product_knowledge k, lateral (select knowledge_meaning_text(k.label, k.content) as text) t
         where k.business_id = ${businessId}::uuid and k.status = 'active'
           and k.meaning_of is distinct from md5('text-embedding-3-small:512:' || t.text)
         order by k.updated_at desc
         limit ${ROWS_A_RUN}
      ) b`.execute(tx)).rows.slice(0, ROWS_A_RUN);
    if (due.length === 0) return null;

    let made = 0, calls = 0, inputTokens = 0;
    for (let i = 0; i < due.length; i += MEANING_BATCH) {
      const batch = due.slice(i, i + MEANING_BATCH);
      const m = await embeddings.embedMany(batch.map((d) => d.text));
      if (!m) break; // The provider did not answer: the rest wait for the next run.
      calls++;
      inputTokens += m.inputTokens;
      for (let j = 0; j < batch.length; j++) {
        const d = batch[j]!, v = m.vectors[j]!;
        const r = d.kind === 'product'
          ? await sql`update products set meaning = ${[...v]}::real[], meaning_of = ${d.of}
                       where id = ${d.id}::uuid and md5('text-embedding-3-small:512:' || product_meaning_text(id)) = ${d.of}`.execute(tx)
          : await sql`update product_knowledge set meaning = ${[...v]}::real[], meaning_of = ${d.of}
                       where id = ${d.id}::uuid and md5('text-embedding-3-small:512:' || knowledge_meaning_text(label, content)) = ${d.of}`.execute(tx);
        made += Number(r.numAffectedRows ?? 0);
      }
    }
    // P5 — a practice copy's calls are the workspace's.
    return { made, calls, inputTokens, payer: (await practiceOf(tx, businessId)) ?? businessId };
    });
    if (!r) return 0;
    // On the ledger in a transaction of its own, as every paid call (T7); the split notes go with it.
    if (r.calls > 0) await recordSpendAlone(db, r.payer, { llmCalls: r.calls, inputTokens: r.inputTokens, outputTokens: 0 }, { turn: false });
    return r.made;
  });
}
