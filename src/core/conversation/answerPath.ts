/**
 * N1 — WHO answered this buyer: her own rules and memory, or a model?
 *
 * The product's direction (2026-09-19): she should understand and answer on her
 * own power, and a model is what she falls back to for a question she has never
 * seen. Before anything is moved off a model, this says — per turn — what
 * actually happened, so the next step is chosen from numbers and not a guess.
 *
 * Two questions are kept apart on purpose, because they cost separately:
 *
 *   · who WORDED the reply   — the path below;
 *   · who UNDERSTOOD the message — a model call the turn makes first, today,
 *     even when the words then come from her own rules. `analyserAvoidable`
 *     marks the turns where that call bought nothing.
 *
 * Pure: labels, a sum and a price table. No I/O.
 */
import { usd, type Money } from '../types/money.js';
import { addDecimal, decimal, divDecimal, fromInteger, mulDecimal } from '../types/decimal.js';

export const ANSWER_PATHS = [
  'silent',         // a person holds the conversation; she says nothing
  'handoff',        // she hands over with the fixed sentence
  'fast_path',      // a bare yes/no to a question she asked — no model at all
  'canned',         // another fixed reply decided by the rules
  'order_flow',     // confirming an order, or saying why it cannot be confirmed
  'order_status',   // "where is my order?" answered from the order's own row
  'taught_answer',  // the owner's own answer, word for word
  'stand_in',       // the writer failed the guards twice; a fixed sentence went out
  'banked',         // rule 153 — an answer kept from before, said again to the same question, with no writer
  'know_how',       // rule 159 — every provider down: the vault's own words for a hello, a thank-you, a goodbye
  'model',          // the reply writer wrote it
] as const;
export type AnswerPath = (typeof ANSWER_PATHS)[number];

/** True when no model wrote the words a buyer reads. */
export const wordedByHer = (p: AnswerPath): boolean => p !== 'model';

/**
 * The analyser ran and then her own rules answered from facts she already had:
 * the order-status question is recognised from the text alone, and a taught
 * answer is found by searching what she was taught — the second only counts
 * when the product it searched under was known BEFORE this turn, because
 * otherwise the analyser is what found it.
 */
export function analyserWasAvoidable(f: {
  readonly path: AnswerPath; readonly analyserCalled: boolean;
  readonly productBefore: string | null; readonly productUsed: string | null;
}): boolean {
  if (!f.analyserCalled) return false;
  if (f.path === 'order_status') return true;
  if (f.path === 'taught_answer' || f.path === 'banked') return f.productUsed === null || f.productUsed === f.productBefore;
  return false;
}

/**
 * List prices per million tokens, for an ESTIMATE only. The
 * invoice is the truth; this exists so a report can say "about half a cent a
 * message" without anybody opening a billing page. Dated, because prices move.
 */
export const MODEL_PRICES_PER_MTOK: Readonly<Record<string, {
  readonly input: Money; readonly output: Money; readonly asOf: string;
  /** What input read from the cache costs. Absent: the full input price, so the estimate stays a ceiling. */
  readonly cachedInput?: Money;
}>> = {
  'claude-haiku-4-5': { input: usd('1'), output: usd('5'), asOf: '2026-09' },
  // T7 — DeepSeek's own page (api-docs.deepseek.com, Models & Pricing), read
  // 2026-09-29: input on a cache miss and output, at PEAK — off-peak is half —
  // so the estimate is a ceiling. Production's LLM_MODEL is this id. The cache-hit
  // price read from the same page 2026-11-04.
  'deepseek-flash': { input: usd('0.3'), cachedInput: usd('0.006'), output: usd('1.2'), asOf: '2026-11-04' },
  // OpenAI's pricing page, Standard tier, read 2026-11-04.
  'gpt-6-luna': { input: usd('0.1'), cachedInput: usd('0.01'), output: usd('0.5'), asOf: '2026-11-04' },
  // Anthropic's list price, with its 1.1× for running in the United States (`anthropicsOwnFetch` asks for that).
  'claude-haiku-5-5': { input: usd('0.11'), output: usd('0.55'), asOf: '2026-11-05' },
  // B2 (0268) — the meanings: OpenAI's model page for text-embedding-3-small, read 2026-12-07 ($0.02 per million tokens; no output).
  'text-embedding-3-small': { input: usd('0.02'), output: usd('0'), asOf: '2026-12-07' },
  // 0270 — the large model, from the same page ($0.13 per million tokens), read 2026-12-08.
  'text-embedding-3-large': { input: usd('0.13'), output: usd('0'), asOf: '2026-12-08' },
};

/** The currency travels with the amount (M43a): an estimate is money, not a bare number. */
export function estimateCost(modelId: string | null, inputTokens: number, outputTokens: number, cachedInputTokens = 0): Money | null {
  const p = modelId ? MODEL_PRICES_PER_MTOK[modelId] : undefined;
  if (!p || p.input.currency !== p.output.currency) return null;
  const cached = Math.min(cachedInputTokens, inputTokens);
  return {
    // A1 — exact: tokens × price per million, to eight decimals (an estimate of fractions of a cent).
    amount: divDecimal(addDecimal(addDecimal(
      mulDecimal(fromInteger(inputTokens - cached), p.input.amount),
      mulDecimal(fromInteger(cached), (p.cachedInput ?? p.input).amount)),
      mulDecimal(fromInteger(outputTokens), p.output.amount)), decimal('1000000'), 8),
    currency: p.input.currency,
  };
}

export type MeasuredTurn = {
  readonly path: AnswerPath; readonly modelId: string | null;
  readonly llmCalls: number; readonly inputTokens: number; readonly outputTokens: number;
  /** 0222 — the part of inputTokens read from the cache. Absent on turns from before it. */
  readonly cachedInputTokens?: number;
  readonly analyserAvoidable: boolean;
};

export type PathSummary = {
  readonly turns: number;
  /** Turns where a buyer was actually sent or drafted words (everything but `silent`). */
  readonly replies: number;
  readonly repliesWordedByHer: number;
  readonly llmCalls: number;
  readonly avoidableAnalyserCalls: number;
  readonly inputTokens: number; readonly outputTokens: number;
  /** Null when any turn used a model with no listed price: a partial sum would read as a total. */
  readonly estimatedCost: Money | null;
  /**
   * T7 — what one turn costs, on average over every measured turn (a silent
   * one included: it is a message the business received). Null with nothing
   * measured; its cost is null when `estimatedCost` is.
   */
  readonly perTurn: { readonly inputTokens: number; readonly outputTokens: number; readonly cost: Money | null } | null;
  readonly byPath: Readonly<Partial<Record<AnswerPath, { readonly turns: number; readonly llmCalls: number }>>>;
};

export function summarizePaths(turns: readonly MeasuredTurn[]): PathSummary {
  const byPath: Partial<Record<AnswerPath, { turns: number; llmCalls: number }>> = {};
  let replies = 0, hers = 0, calls = 0, avoidable = 0, tin = 0, tout = 0;
  // One currency or none: a sum across currencies is not a number anybody can read.
  let cost: Money | null | undefined;
  for (const t of turns) {
    const slot = (byPath[t.path] ??= { turns: 0, llmCalls: 0 });
    slot.turns++; slot.llmCalls += t.llmCalls;
    if (t.path !== 'silent') { replies++; if (wordedByHer(t.path)) hers++; }
    calls += t.llmCalls; tin += t.inputTokens; tout += t.outputTokens;
    if (t.analyserAvoidable) avoidable++;
    if (t.llmCalls > 0 && cost !== null) {
      const c = estimateCost(t.modelId, t.inputTokens, t.outputTokens, t.cachedInputTokens ?? 0);
      cost = c === null || (cost !== undefined && cost.currency !== c.currency)
        ? null
        : { amount: addDecimal(cost?.amount ?? decimal('0'), c.amount), currency: c.currency };
    }
  }
  const estimatedCost = cost === undefined ? usd('0') : cost;
  const n = turns.length;
  return {
    turns: n, replies, repliesWordedByHer: hers, llmCalls: calls,
    avoidableAnalyserCalls: avoidable, inputTokens: tin, outputTokens: tout,
    estimatedCost,
    perTurn: n === 0 ? null : {
      inputTokens: Math.round(tin / n), outputTokens: Math.round(tout / n),
      cost: estimatedCost === null ? null : { amount: divDecimal(estimatedCost.amount, fromInteger(n), 8), currency: estimatedCost.currency },
    },
    byPath,
  };
}

