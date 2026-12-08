import { AsyncLocalStorage } from 'node:async_hooks';
import type { CallKind } from '../core/owner/costReport.js';

/**
 * Jury fix B11 (0262) — WHAT EACH PAID CALL WAS FOR, AND WHICH MODEL ANSWERED.
 *
 * `usage_ledger` sums a workspace's paid calls for the day. To split that sum by kind of call and by model, every
 * adapter notes its own call here (kind, the model that really answered, tokens), and `recordSpend` takes the notes
 * of the work it records and writes them to `usage_calls` in the same transaction. The notes live in the async scope
 * of the work that made the calls: a web request (a preHandler in src/api/web/app.ts) or a queued job (the wrapper every
 * `boss.work` handler goes through, src/worker/appErrors.ts). A call made outside any scope is not noted; it is still
 * on the ledger, and the operator's report shows it as "not split".
 *
 * `asKind` re-labels the calls made inside it: the replays of "Did my change break anything?" and "Ask it as a
 * customer" run the analyser and the writer, and are counted as replays.
 */

export type CallNote = {
  readonly kind: CallKind; readonly model: string; readonly calls: number;
  readonly inputTokens: number; readonly cachedInputTokens: number; readonly outputTokens: number;
};

type Scope = { readonly notes: CallNote[]; readonly as: CallKind | null };
const scope = new AsyncLocalStorage<Scope>();

/** Runs `fn` with a scope of its own: the calls it makes are noted for the spend it records. */
export function metered<T>(fn: () => T): T {
  return scope.run({ notes: [], as: null }, fn);
}

/** The calls `fn` makes are counted as `kind`, whatever adapter makes them. Notes go to the enclosing scope. */
export function asKind<T>(kind: CallKind, fn: () => T): T {
  const outer = scope.getStore();
  return scope.run({ notes: outer?.notes ?? [], as: kind }, fn);
}

const MODEL_NAME = /^[A-Za-z0-9._:/-]{1,80}$/;

/** One paid call, noted where it was made. A model name that would not fit the table is noted as "unknown". */
export function noteCall(kind: CallKind, model: string, usage: {
  readonly inputTokens: number; readonly outputTokens: number; readonly cachedInputTokens?: number;
}): void {
  const s = scope.getStore();
  if (!s) return;
  s.notes.push({
    kind: s.as ?? kind, model: MODEL_NAME.test(model) ? model : 'unknown', calls: 1,
    inputTokens: Math.max(0, usage.inputTokens), cachedInputTokens: Math.max(0, usage.cachedInputTokens ?? 0),
    outputTokens: Math.max(0, usage.outputTokens),
  });
}

/** The notes made so far in this scope, summed by kind and model, and cleared: each call is written once. */
export function takeNotes(): CallNote[] {
  const s = scope.getStore();
  if (!s || s.notes.length === 0) return [];
  const all = s.notes.splice(0);
  const by = new Map<string, CallNote>();
  for (const n of all) {
    const k = `${n.kind}\u0000${n.model}`;
    const p = by.get(k);
    by.set(k, p ? {
      kind: n.kind, model: n.model, calls: p.calls + n.calls, inputTokens: p.inputTokens + n.inputTokens,
      cachedInputTokens: p.cachedInputTokens + n.cachedInputTokens, outputTokens: p.outputTokens + n.outputTokens,
    } : n);
  }
  return [...by.values()];
}
