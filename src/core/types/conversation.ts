import type {
  AgentId,
  BusinessId,
  ClientId,
  ConversationId,
  Email,
  ProductId,
} from './ids.js';

/** The sales pipeline. Forward-only — enforced by phase.ts, not by convention. */
export const PHASES = [
  'warm_intake',
  'clarification',
  'qualification',
  'commercial_discussion',
  'confirmation',
  'escalated',
  'closed',
] as const;
export type Phase = (typeof PHASES)[number];

/**
 * A question we asked and are waiting on. Persisting this is what makes the
 * zero-AI-call fast path reachable.
 *
 * In the n8n system this field was READ (by the fast path, and by order
 * validation rule 8) but WRITTEN BY NOTHING. The fast path was therefore dead
 * code, product_confirmed_by_client could never become true, and no order could
 * ever be confirmed. See docs/architecture/adr/0003.
 */
export type PendingQuestion = 'product_confirmation' | 'order_confirmation';

/**
 * A product the AI believes the client wants.
 *
 * `confirmedByClient` is not optional. You cannot construct a ProductMatch
 * without stating whether the client actually confirmed it — which is precisely
 * the field the old system forgot to ever write.
 */
export type ProductMatch = {
  readonly productId: ProductId;
  /** 0..1 */
  readonly confidence: number;
  readonly confirmedByClient: boolean;
  readonly matchMethod: 'text' | 'alias' | 'image_vision' | 'semantic';
};

export type Quantity = {
  readonly value: number;
  readonly unit: string;
};

/**
 * Two scores, never one.
 *
 * The n8n system had a single monotonic `escalation_score` that only ever
 * increased, and order validation blocked the close at >= 70. `high_value`
 * (an order over $10k) added +60. So a large order that also discussed
 * logistics (+25) hit 85 and COULD NEVER BE CONFIRMED. The system was built to
 * prevent its best deals from closing.
 *
 * A hot lead is a BUYING signal, not a problem. Only `problem` may gate.
 */
export type Scores = {
  /** 0..100. Gates confirmation. Triggers human handoff. */
  readonly problem: number;
  /** 0..100. Notifies the sales team. NEVER gates anything. */
  readonly lead: number;
};

export type ConversationState = {
  readonly conversationId: ConversationId;
  readonly businessId: BusinessId;
  readonly clientId: ClientId;

  readonly phase: Phase;
  readonly turnCount: number;

  readonly scores: Scores;
  readonly product: ProductMatch | null;
  readonly quantity: Quantity | null;
  readonly contact: { readonly email: Email | null };
  readonly pendingQuestion: PendingQuestion | null;

  /**
   * Non-null => a human owns this conversation and THE AI MUST NOT REPLY.
   *
   * The n8n system fired a Telegram alert, set phase='escalated' — and then kept
   * replying to the customer, because nothing ever checked. The customer who
   * explicitly asked for a human got more bot. This field is the gate.
   */
  readonly assignedTo: AgentId | null;

  readonly preferredLanguage: string | null;
  readonly contextSummary: string | null;
  /**
   * 0229 — the owner's procedure this conversation is in the middle of, and the step last done (1-based). Null or
   * absent: none. Optional so every state built before procedures existed still means what it meant.
   */
  readonly procedure?: { readonly id: string; readonly step: number } | null;
  /** Rule 179 — the channel the conversation is on ('web_chat', 'email', …). Absent: not read (a state built by hand). */
  readonly channel?: string | null;

  /**
   * When this conversation was told it is talking to an AI, on the first
   * message sent without anyone approving it. Null until then — and null again
   * for a new conversation with the same buyer, who is owed the sentence again
   * rather than a memory of having heard it once.
   */
  readonly aiDisclosedAt: Date | null;

  /**
   * 0079 — when a message carrying that disclosure was ACCEPTED by the
   * provider: the buyer has been told. Not when it was queued — a queued reply
   * can still be refused (Stop, a hand-over, the allowlist). Written by the
   * send path only, whatever the mode that sent it. Read by the shop-opener
   * rule (core/scoring/detect.ts) and by "say it until it has gone out"
   * (pipeline/turn.ts). Null until then.
   */
  readonly aiDisclosureDeliveredAt: Date | null;

  /**
   * Rule 176 (0281) — messages in a row the analyser read as not about the business (off topic, a prank, abuse), and
   * after the polite close, until when the assistant stays quiet and why. Absent: none (every state built before).
   */
  readonly offTopicStrikes?: number;
  readonly quiet?: { readonly until: Date; readonly why: OffTopicWhy } | null;
};

/** Rule 176 — what the analyser read a message as, when it was not about the business. */
export type OffTopicWhy = 'off_topic' | 'prank' | 'abusive';
