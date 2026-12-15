import { estimateCost } from '../../core/conversation/answerPath.js';
import { addMoney, numeralOf, usd as usdMoney, type Money } from '../../core/types/money.js';

/**
 * Rule 195 — a period of model calls, priced for the operator console. An ESTIMATE in US dollars from the list prices
 * (`MODEL_PRICES_PER_MTOK`), summed exactly, shown rounded, never added to a ledger.
 */
export type UsageRow = {
  readonly businessId: string; readonly day: string; readonly kind: string; readonly model: string; readonly calls: number;
  readonly inputTokens: number; readonly cachedInputTokens: number; readonly outputTokens: number;
};

/** One row's estimated cost (US dollars, exact), or null when the model has no list price here. */
export function rowCostEstimate(r: UsageRow): Money | null {
  const m = estimateCost(r.model, r.inputTokens, r.outputTokens, r.cachedInputTokens);
  return m && m.currency === 'USD' ? m : null;
}

/**
 * The period's totals. Sums are exact (`addMoney`); each total leaves as a plain figure (`numeralOf`) only to be drawn,
 * rounded, in the console: none goes back into anything that is added up.
 */
export type CostSummary = {
  readonly usd: number;
  readonly calls: number;
  readonly tokens: number;
  /** Calls of a model with no list price here: counted, never priced (the estimate says so). */
  readonly unpricedCalls: number;
  readonly byDay: ReadonlyMap<string, number>;
  readonly byWorkspace: ReadonlyMap<string, { readonly usd: number; readonly calls: number; readonly tokens: number }>;
  readonly byModel: ReadonlyMap<string, { readonly usd: number | null; readonly calls: number; readonly tokens: number }>;
  readonly byKind: ReadonlyMap<string, { readonly usd: number; readonly calls: number }>;
};

const ZERO = usdMoney('0');
const plus = (a: Money, b: Money | null): Money => (b ? addMoney(a, b) : a);

export function summariseUsage(rows: readonly UsageRow[]): CostSummary {
  let total = ZERO; let calls = 0; let tokens = 0; let unpricedCalls = 0;
  const byDay = new Map<string, Money>();
  const byWorkspace = new Map<string, { cost: Money; calls: number; tokens: number }>();
  const byModel = new Map<string, { cost: Money | null; calls: number; tokens: number }>();
  const byKind = new Map<string, { cost: Money; calls: number }>();
  for (const r of rows) {
    const c = rowCostEstimate(r);
    const t = r.inputTokens + r.outputTokens;
    calls += r.calls; tokens += t;
    if (c === null) unpricedCalls += r.calls; else total = addMoney(total, c);
    byDay.set(r.day, plus(byDay.get(r.day) ?? ZERO, c));
    const w = byWorkspace.get(r.businessId) ?? { cost: ZERO, calls: 0, tokens: 0 };
    byWorkspace.set(r.businessId, { cost: plus(w.cost, c), calls: w.calls + r.calls, tokens: w.tokens + t });
    const m = byModel.get(r.model) ?? { cost: c === null ? null : ZERO, calls: 0, tokens: 0 };
    byModel.set(r.model, { cost: m.cost === null || c === null ? null : addMoney(m.cost, c), calls: m.calls + r.calls, tokens: m.tokens + t });
    const k = byKind.get(r.kind) ?? { cost: ZERO, calls: 0 };
    byKind.set(r.kind, { cost: plus(k.cost, c), calls: k.calls + r.calls });
  }
  const fig = numeralOf;
  return {
    usd: fig(total), calls, tokens, unpricedCalls,
    byDay: new Map([...byDay].map(([k, v]) => [k, fig(v)])),
    byWorkspace: new Map([...byWorkspace].map(([k, v]) => [k, { usd: fig(v.cost), calls: v.calls, tokens: v.tokens }])),
    byModel: new Map([...byModel].map(([k, v]) => [k, { usd: v.cost === null ? null : fig(v.cost), calls: v.calls, tokens: v.tokens }])),
    byKind: new Map([...byKind].map(([k, v]) => [k, { usd: fig(v.cost), calls: v.calls }])),
  };
}
