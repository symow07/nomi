/**
 * Evaluate daily usage per business. The send gate needs the refusal reason
 * so the owner can see why an outbound message was paused.
 */

export type Usage = { llmCalls: number; tokens: number };
export type Budget = {
  dailyLlmCalls: number;
  dailyTokens: number;
  softWarnPct: number;                 // e.g. 80
  onExceeded: 'throttle' | 'pause';
};

export type BudgetVerdict =
  | { kind: 'ok' }
  | { kind: 'soft_warn'; pctUsed: number }          // notify owner; keep serving
  | { kind: 'throttle'; retryAfterSeconds: number } // delay this turn, don't drop it
  | { kind: 'pause' };                              // deterministic fallback reply only

export function checkBudget(usage: Usage, budget: Budget): BudgetVerdict {
  const callPct = (100 * usage.llmCalls) / budget.dailyLlmCalls;
  const tokPct = (100 * usage.tokens) / budget.dailyTokens;
  const pctUsed = Math.max(callPct, tokPct);

  if (pctUsed >= 100) {
    return budget.onExceeded === 'pause'
      ? { kind: 'pause' }
      // Throttle spreads the remaining day thinly rather than going dark:
      // exponential-ish backoff proportional to overshoot, capped at 15 min.
      : { kind: 'throttle', retryAfterSeconds: Math.min(900, Math.ceil((pctUsed - 99) * 60)) };
  }
  if (pctUsed >= budget.softWarnPct) return { kind: 'soft_warn', pctUsed: Math.round(pctUsed) };
  return { kind: 'ok' };
}
