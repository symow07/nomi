import { estimateCost, MODEL_PRICES_PER_MTOK } from '../conversation/answerPath.js';
import { addDecimal, divDecimal, fromInteger } from '../types/decimal.js';
import { usd, type Money } from '../types/money.js';

/** B11 — what a paid call was for. The meter (src/llm/meter.ts) notes each call with one; 0262's check lists them (0268 adds 'search'). */
export const CALL_KINDS = [
  'analyser', 'writer', 'copilot', 'translation', 'replay', 'vision', 'reading', 'staff_group', 'transcription', 'search', 'other',
] as const;
export type CallKind = (typeof CALL_KINDS)[number];

/**
 * Jury fix B11 (0262) — WHAT A CUSTOMER COSTS IN MODEL CALLS, for the operator.
 *
 * From the month's split calls (`usage_calls`) and each workspace's ledger (`usage_ledger`, which holds every paid
 * call, split or not) and its customers answered (the monthly report's count). Prices are the project's one table
 * (`MODEL_PRICES_PER_MTOK`); a model it does not price is shown with its calls and tokens and no money — never a
 * guessed price. Calls on the ledger that nothing split (made before 0262, or outside any noted work) are "not
 * split": counted, never priced, because their model is not known.
 *
 * Pure: the rows are read elsewhere (src/db/costReport.ts).
 */

export type CallRow = {
  readonly businessId: string; readonly kind: string; readonly model: string; readonly calls: number;
  readonly inputTokens: number; readonly cachedInputTokens: number; readonly outputTokens: number;
};
export type WorkspaceRow = {
  readonly businessId: string; readonly name: string; readonly practice: boolean;
  readonly calls: number; readonly inputTokens: number; readonly outputTokens: number;
  readonly customersAnswered: number;
};

export type Line = {
  readonly kind: CallKind; readonly model: string; readonly calls: number;
  readonly inputTokens: number; readonly cachedInputTokens: number; readonly outputTokens: number;
  /** Null: the model is not in the price table. */
  readonly cost: Money | null;
  /** The line's cost over every customer answered in the month. Null: no price, or nobody answered. */
  readonly perCustomer: Money | null;
};
export type WorkspaceLine = {
  readonly businessId: string; readonly name: string; readonly practice: boolean;
  readonly customersAnswered: number;
  /** The priced part of its split calls. */
  readonly cost: Money;
  readonly perCustomer: Money | null;
  /** Calls on its ledger that were not split, so not priced. */
  readonly notSplit: number;
  /** Split calls whose model has no price. */
  readonly unpriced: number;
};
export type CostReport = {
  readonly lines: readonly Line[];
  readonly workspaces: readonly WorkspaceLine[];
  readonly customersAnswered: number;
  readonly cost: Money;
  readonly perCustomer: Money | null;
  readonly notSplit: number;
  readonly unpriced: number;
  /** The month each price used was read, by model. */
  readonly pricesAsOf: readonly { readonly model: string; readonly asOf: string }[];
};

const ZERO = usd('0');
const add = (a: Money, b: Money): Money => ({ amount: addDecimal(a.amount, b.amount), currency: a.currency });
const per = (m: Money, n: number): Money | null =>
  n > 0 ? { amount: divDecimal(m.amount, fromInteger(n), 8), currency: m.currency } : null;
const kindOf = (k: string): CallKind => ((CALL_KINDS as readonly string[]).includes(k) ? (k as CallKind) : 'other');

/** A cost in the report's one currency, or null when the model is not priced (or priced in another currency). */
function costOf(r: CallRow): Money | null {
  const m = estimateCost(r.model, r.inputTokens, r.outputTokens, r.cachedInputTokens);
  return m && m.currency === ZERO.currency ? m : null;
}

export function buildCostReport(calls: readonly CallRow[], workspaces: readonly WorkspaceRow[]): CostReport {
  const customersAnswered = workspaces.reduce((n, w) => n + w.customersAnswered, 0);

  const byLine = new Map<string, { kind: CallKind; model: string; calls: number; inputTokens: number; cachedInputTokens: number; outputTokens: number; cost: Money | null }>();
  const byWorkspace = new Map<string, { calls: number; cost: Money; unpriced: number }>();
  for (const r of calls) {
    const kind = kindOf(r.kind);
    const key = `${kind}\u0000${r.model}`;
    const cost = costOf(r);
    const l = byLine.get(key) ?? { kind, model: r.model, calls: 0, inputTokens: 0, cachedInputTokens: 0, outputTokens: 0, cost: ZERO };
    byLine.set(key, {
      ...l, calls: l.calls + r.calls, inputTokens: l.inputTokens + r.inputTokens,
      cachedInputTokens: l.cachedInputTokens + r.cachedInputTokens, outputTokens: l.outputTokens + r.outputTokens,
      cost: cost && l.cost ? add(l.cost, cost) : null,
    });
    const w = byWorkspace.get(r.businessId) ?? { calls: 0, cost: ZERO, unpriced: 0 };
    byWorkspace.set(r.businessId, {
      calls: w.calls + r.calls, cost: cost ? add(w.cost, cost) : w.cost, unpriced: w.unpriced + (cost ? 0 : r.calls),
    });
  }

  const order = (k: CallKind) => CALL_KINDS.indexOf(k);
  const lines: Line[] = [...byLine.values()]
    .sort((a, b) => order(a.kind) - order(b.kind) || a.model.localeCompare(b.model))
    .map((l) => ({ ...l, perCustomer: l.cost ? per(l.cost, customersAnswered) : null }));

  const seen = new Set(workspaces.map((w) => w.businessId));
  const rows: WorkspaceRow[] = [...workspaces];
  // Split calls of a workspace the ledger does not list (it cannot happen: both are written in one transaction) are
  // still shown, so nothing paid for is left out.
  for (const id of byWorkspace.keys()) {
    if (!seen.has(id)) rows.push({ businessId: id, name: '', practice: false, calls: 0, inputTokens: 0, outputTokens: 0, customersAnswered: 0 });
  }
  const out: WorkspaceLine[] = rows.map((w) => {
    const s = byWorkspace.get(w.businessId) ?? { calls: 0, cost: ZERO, unpriced: 0 };
    return {
      businessId: w.businessId, name: w.name, practice: w.practice, customersAnswered: w.customersAnswered,
      cost: s.cost, perCustomer: per(s.cost, w.customersAnswered),
      notSplit: Math.max(0, w.calls - s.calls), unpriced: s.unpriced,
    };
  });

  const cost = out.reduce((m, w) => add(m, w.cost), ZERO);
  const models = [...new Set(lines.map((l) => l.model))].sort();
  return {
    lines, workspaces: out, customersAnswered, cost, perCustomer: per(cost, customersAnswered),
    notSplit: out.reduce((n, w) => n + w.notSplit, 0), unpriced: out.reduce((n, w) => n + w.unpriced, 0),
    pricesAsOf: models.flatMap((m) => {
      const p = MODEL_PRICES_PER_MTOK[m];
      return p ? [{ model: m, asOf: p.asOf }] : [];
    }),
  };
}

/** The first day of the UTC month `ym` ("2026-12"), or of the month `now` falls in. Null for anything else. */
export function monthStart(ym: string | null, now: Date): string | null {
  if (ym === null || ym === '') return `${now.toISOString().slice(0, 7)}-01`;
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(ym) ? `${ym}-01` : null;
}
