import { sql } from 'kysely';
import type { Db } from './client.js';
import { buildCostReport, type CostReport } from '../core/owner/costReport.js';

/**
 * Jury fix B11 (0262) — the operator's cost report for one UTC month, every workspace: two definer reads
 * (`cost_calls_month`, `cost_workspaces_month`), counts only. The page that calls this is the installation's own
 * workspace's owner's alone (src/api/web/app.ts, as the technical details).
 */
export async function loadCostReport(db: Db, monthStart: string): Promise<CostReport> {
  const calls = (await sql<{ business_id: string; kind: string; model: string; calls: string; input_tokens: string;
    cached_input_tokens: string; output_tokens: string }>`
    select business_id::text as business_id, kind, model, calls, input_tokens, cached_input_tokens, output_tokens
      from cost_calls_month(${monthStart}::date)`.execute(db)).rows;
  const workspaces = (await sql<{ business_id: string; name: string; practice: boolean; calls: string; input_tokens: string;
    output_tokens: string; customers_answered: string }>`
    select business_id::text as business_id, name, practice, calls, input_tokens, output_tokens, customers_answered
      from cost_workspaces_month(${monthStart}::date)`.execute(db)).rows;
  const n = (v: string): number => Number.parseInt(v, 10) || 0;
  return buildCostReport(
    calls.map((r) => ({ businessId: r.business_id, kind: r.kind, model: r.model, calls: n(r.calls),
      inputTokens: n(r.input_tokens), cachedInputTokens: n(r.cached_input_tokens), outputTokens: n(r.output_tokens) })),
    workspaces.map((r) => ({ businessId: r.business_id, name: r.name, practice: r.practice, calls: n(r.calls),
      inputTokens: n(r.input_tokens), outputTokens: n(r.output_tokens), customersAnswered: n(r.customers_answered) })),
  );
}
