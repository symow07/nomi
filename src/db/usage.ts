import { sql } from 'kysely';
import { withTenantTx, type Db, type Tx } from './client.js';
import { parseBusinessId } from '../core/types/ids.js';
import { loggableMessage } from '../security/loggable.js';
import { takeNotes } from '../llm/meter.js';

/**
 * T7 — COMPLETE METERING (the one-month build order, 2026-09-29).
 *
 * `usage_ledger` is the pricing dataset nobody can backfill, and it had three
 * holes:
 *
 *   · it was written inside the turn's own transaction, so a turn that failed
 *     after its model calls — and every one that was retried — paid for calls
 *     the ledger never saw;
 *   · only the text turn wrote it: a customer's photo (the vision call), a
 *     voice note (the transcription), a catalogue photo (the page reader) and
 *     live Practice were paid for and never counted;
 *   · it was written with the database's date (UTC) and read with Shanghai's,
 *     so for eight hours a day every reader saw an empty day.
 *
 * Now every paid call is recorded here, the day is UTC for the writer and every
 * reader (`LEDGER_DAY`), and a turn's calls are written in a transaction of
 * their own. `turns` counts turns; a photo, a note or a page read adds calls
 * and tokens, never a turn.
 *
 * 0222 — `input_tokens` is ALL the input, cached or not, from that migration on;
 * `cached_input_tokens` is the part of it read from the cache, priced apart.
 * Earlier rows left out whatever the provider cached, and stay as they are.
 */

export type Spent = {
  readonly llmCalls: number; readonly inputTokens: number; readonly outputTokens: number;
  readonly cachedInputTokens?: number;
};

/** The ledger's day, for the writer and every reader alike: UTC. */
export const LEDGER_DAY = sql`(now() at time zone 'UTC')::date`;

/**
 * `photoReads` (G3, 0101) — catalogue photos read by this spend, for the
 * limit of 20 a day; a refused read counts, it was paid for.
 */
export type SpendOpts = {
  readonly turn: boolean; readonly photoReads?: number;
  /**
   * H3 (jury fix, 0258) — Copilot's spend: a call made for the workspace's people, never for a customer (a Copilot
   * question, "Suggest a reply", a hand-off's summary, a translation, a rewrite in the reply box). It is still in the
   * day's totals; it is ALSO recorded as Copilot's part, which the assistant's allowance leaves out and Copilot's own counts.
   */
  readonly copilot?: boolean;
};

export async function recordSpend(tx: Tx, businessId: string, spent: Spent, opts: SpendOpts): Promise<void> {
  if (spent.llmCalls <= 0 && !opts.turn) return;
  await sql`
    insert into usage_ledger as u (business_id, day, llm_calls, input_tokens, cached_input_tokens, output_tokens, turns, photo_reads,
                                   copilot_calls, copilot_tokens)
    values (${businessId}::uuid, ${LEDGER_DAY}, ${Math.max(0, spent.llmCalls)}, ${Math.max(0, spent.inputTokens)},
            ${Math.max(0, spent.cachedInputTokens ?? 0)},
            ${Math.max(0, spent.outputTokens)}, ${opts.turn ? 1 : 0}, ${Math.max(0, opts.photoReads ?? 0)},
            ${opts.copilot ? Math.max(0, spent.llmCalls) : 0},
            ${opts.copilot ? Math.max(0, spent.inputTokens) + Math.max(0, spent.outputTokens) : 0})
    on conflict (business_id, day) do update set
      copilot_calls = u.copilot_calls + excluded.copilot_calls, copilot_tokens = u.copilot_tokens + excluded.copilot_tokens,
      llm_calls = u.llm_calls + excluded.llm_calls, input_tokens = u.input_tokens + excluded.input_tokens,
      cached_input_tokens = u.cached_input_tokens + excluded.cached_input_tokens,
      output_tokens = u.output_tokens + excluded.output_tokens, turns = u.turns + excluded.turns,
      photo_reads = u.photo_reads + excluded.photo_reads`.execute(tx);
  // B11 (0262) — the same spend, split by kind of call and model, from the calls this work noted.
  for (const n of takeNotes()) {
    await sql`
      insert into usage_calls as c (business_id, day, kind, model, calls, input_tokens, cached_input_tokens, output_tokens)
      values (${businessId}::uuid, ${LEDGER_DAY}, ${n.kind}, ${n.model}, ${n.calls}, ${n.inputTokens},
              ${n.cachedInputTokens}, ${n.outputTokens})
      on conflict (business_id, day, kind, model) do update set
        calls = c.calls + excluded.calls, input_tokens = c.input_tokens + excluded.input_tokens,
        cached_input_tokens = c.cached_input_tokens + excluded.cached_input_tokens,
        output_tokens = c.output_tokens + excluded.output_tokens`.execute(tx);
  }
}

/**
 * In a transaction of its own: a call that was paid for is on the ledger
 * whether or not the work it served was kept. Writing it can never fail the
 * work — a failure is logged, not thrown.
 */
export async function recordSpendAlone(db: Db, businessId: string, spent: Spent, opts: SpendOpts): Promise<void> {
  const bid = parseBusinessId(businessId);
  if (!bid.ok) return;
  try {
    await withTenantTx(db, bid.value, (tx) => recordSpend(tx, businessId, spent, opts));
  } catch (e) {
    console.error(`[usage] not recorded for ${businessId}: ${loggableMessage((e as Error).message)}`);
  }
}
