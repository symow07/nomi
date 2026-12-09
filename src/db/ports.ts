import type { Procedure } from '../core/owner/procedures.js';
import type { ProductOption } from '../core/commerce/options.js';
import type { BusinessId, ClientId, ConversationId, OrderId } from '../core/types/ids.js';
import type { Money } from '../core/types/money.js';
import type { FactoryClosure } from '../core/commerce/closures.js';
import type { SamplePolicy } from '../core/commerce/samples.js';
import type { OrderUpdate, ReportedOrderState } from '../core/commerce/orderState.js';
import type { WithheldLeadTime } from '../core/commerce/closures.js';
import type { TradeTerms } from '../core/commerce/terms.js';
import type { ConversationState, PendingQuestion } from '../core/types/conversation.js';
import type { PriorQuote } from '../core/types/commerce.js';
import type {
  BundleRule,
  ConfirmableOrder,
  NegotiationRule,
  PriceTier,
  PricingPolicy,
  Product,
  SubstitutionRule,
} from '../core/types/commerce.js';
import type { Signal } from '../core/scoring/signals.js';
import type { AllowedClaim } from '../core/safety/claims.js';
import type { ProductWords } from '../core/safety/numerals.js';
import type { AutonomyGrant, Capability } from '../core/conversation/autonomy.js';
import type { KnowledgeSnippet } from '../core/types/knowledge.js';
import type { KillSwitches } from '../core/ops/killSwitch.js';
import type { Speaker } from '../core/owner/assistants.js';
import type { AnswerPath } from '../core/conversation/answerPath.js';
import type { Agreement, OwnUnderstanding } from '../core/conversation/understand.js';

/**
 * Database ports. Interfaces in Week 1; Kysely implementations in Week 2.
 *
 * TWO RULES, both non-negotiable (ADR-0005):
 *
 * 1. Every implementation runs inside `withTenant()` — a transaction that has
 *    executed `set_config('app.business_id', $id, true)`. RLS does the actual
 *    isolation; these interfaces cannot express a cross-tenant read because
 *    they never take a foreign BusinessId.
 *
 * 2. The connection is `nomi_app` (no BYPASSRLS). The service_role key is
 *    retired from application use.
 */

/** A tenant-scoped unit of work. The ONLY way application code touches the DB. */
export interface Tenant {
  readonly businessId: BusinessId;

  readonly conversations: ConversationRepo;
  readonly clients: ClientRepo;
  readonly catalog: CatalogRepo;
  readonly orders: OrderRepo;
  readonly samples: SampleRepo;
  readonly deletionAsks: DeletionAskRepo;
  readonly optOuts: OptOutRepo;
  readonly orderProposals: OrderProposalRepo;
  readonly signals: SignalRepo;
  readonly events: EventLog;
  readonly audit: AuditRepo;
  readonly autonomy: AutonomyRepo;
  readonly ops: OpsRepo;
  readonly drafts: DraftRepo;
  readonly knowledge: KnowledgeRepo;
  readonly proofs: ProofRepo;
  /**
   * Rule 153 (0272) — the answer bank: replies kept with the question they answered, said again when it comes back.
   * Absent (fakes, tools that build a tenant by hand): nothing is looked up and nothing is kept.
   */
  readonly bank?: AnswerBankRepo;
  /** TZ — the workspace's own time zone; night-shift windows and "today" resolve in it. */
  zone(): Promise<string>;
  /** B4 (jury fix) — the owner's working hours as she saved them (`businesses.working_hours`, rule 117); null: none. */
  hours(): Promise<string | null>;
  /** B12 (0256) — after how many days an order's stage is too old to tell a customer alone (`businesses.order_stale_days`). */
  orderStaleDays(): Promise<number>;
}

/**
 * G11 — the buyer's proof link, minted in the turn's own transaction.
 *
 * A quote written by this turn is not visible outside it until commit, so the
 * page that proves it could only ever be created afterwards, by the owner, by
 * hand. This port is how "every quote she sends carries a link" becomes true
 * of the turn rather than of a button.
 */
export interface ProofRepo {
  /** Idempotent: one live token per quote. Null when the quote is not ours. */
  issue(quoteId: string): Promise<{ token: string } | null>;
}

/** Rule 153 (0272) — where a kept answer is found, and how everything is kept. */
export interface AnswerBankRepo {
  /**
   * The kept answer in force closest to this question, under the same language, product, stage, first-or-not and
   * priced-or-not. Only reusable rows (src/core/conversation/answerBank.ts says which).
   */
  find(q: {
    readonly language: string; readonly productId: string | null; readonly phase: string; readonly first: boolean;
    readonly priced: boolean; readonly key: string; readonly meaning: readonly number[] | null;
    readonly meaningMin: number; readonly wordsMin: number;
  }): Promise<{ readonly id: string; readonly question: string; readonly answer: string; readonly closeness: number; readonly via: 'meaning' | 'words' } | null>;
  /**
   * Keep a reply with its question, whatever became of it (`as`): sent alone (said again from a day later), a draft
   * (waits for the owner's decision, src/pipeline/approve.ts), never sent, or an attempt a guard refused. `whyNot`:
   * why it may never be said to another customer; a reply that names its customer gains `personal` here.
   */
  keep(e: {
    readonly conversationId: string; readonly turnMessageId: string; readonly attempt?: number; readonly draftId: string | null;
    readonly question: string; readonly key: string; readonly language: string; readonly productId: string | null;
    readonly phase: string; readonly first: boolean; readonly priced: boolean; readonly answer: string;
    readonly meaning: readonly number[] | null;
    readonly as: 'sent_alone' | 'draft' | 'unsent' | 'refused';
    readonly whyNot: readonly string[];
  }): Promise<void>;
  /** A kept answer was said again. */
  used(id: string): Promise<void>;
  /** The owner's own replies to customers (typed in Nomi or in the channel's app) not kept yet: kept now. */
  learnOwnerReplies(): Promise<number>;
}

/**
 * M34.6 — live ops_flags (migration 0014). Read-only by design: the app role
 * may select these rows and nothing more, so the employee can be silenced by
 * ops but can never silence — or un-silence — herself.
 */
export interface OpsRepo {
  switches(): Promise<KillSwitches>;
  /**
   * Rule 149 — does this workspace's first reply sent alone open with the sentence saying it is an assistant? Off
   * unless the operator set `disclose_first` (0271) for it or for everyone. Asked, the assistant always says it.
   */
  disclosesFirst(): Promise<boolean>;
}

/**
 * product_knowledge (migration 0018): descriptive facts the employee answers
 * from. The turn only READS — it retrieves the identified product's active
 * rows + business-level, ranked by relevance then confidence tier. Teaching
 * and correcting live in the owner UI (src/api/web/knowledge.ts), not here.
 */
export interface KnowledgeRepo {
  /** B2 — `meaning`: the message's meaning (0268); absent or null, the facts are found by their words alone. */
  retrieve(input: { query: string; productId: string | null; k: number; meaning?: readonly number[] | null }): Promise<KnowledgeSnippet[]>;
}

/** autonomy_policy rows for this business — the draft/auto routing (migration 0009). */
export interface AutonomyRepo {
  grants(): Promise<readonly AutonomyGrant[]>;
  /**
   * M34.9 — a guard fired while this capability was unsupervised. Records the
   * violation as evidence and drops the capability to draft if it was in auto.
   *
   * On the tenant repo rather than a free function because it must write inside
   * the turn's own transaction: a violation recorded without the demotion it
   * caused, or the reverse, is worse than either alone.
   */
  selfDemote(input: {
    readonly capability: string;
    readonly conversationId: string;
    readonly violations: number;
    /**
     * 0163 — the language the failed reply was kept in (two letters): the step back is narrowed to it. Null when
     * nobody could tell the language: then the capability steps back everywhere, as before.
     */
    readonly language: string | null;
  }): Promise<{ readonly demoted: boolean; readonly action: string }>;
  /** 0163 — is this capability withdrawn in this language (two letters) until the owner chooses again? */
  withdrawnIn(capability: string, language: string): Promise<boolean>;
  /**
   * Has the owner confirmed what buyers will call her assistant (0065)?
   *
   * On the autonomy repo because that is what it gates: a message sent with
   * nobody reading it first announces itself BY NAME, so a workspace where no
   * person has read that name may not send one. Every workspace activated
   * before Getting ready asked is in exactly that position.
   */
  assistantNamed(): Promise<boolean>;
  /**
   * May a reply to a customer writing in this language go out alone? Only
   * when that language's disclosure has been read by a native speaker — see
   * DISCLOSURE_NATIVE_REVIEW (per language since 2026-09-30). False binds
   * capabilities switched on before the rule existed too: the reply drafts.
   */
  released(language: string | null | undefined): boolean;
  /**
   * G4 (0102) / R2 (0106) — how far this workspace's switch may go: 2 for one
   * the operator made (or a pilot the operator opened); for one that signed
   * itself up, the rung it has earned (0 nothing alone, 1 talks, 2 sells). A
   * reply whose capability needs more drafts.
   */
  earnedRung(): Promise<0 | 1 | 2>;
  /**
   * R3 (0107) — may this product's price go out alone? Only once the owner has
   * sent one quote of it (a price change starts it again); always for a
   * workspace the operator made.
   */
  quoteVetted(productId: string): Promise<boolean>;
  /**
   * LG (0108) — may a reply in this language (two letters) go out alone? Only
   * once five replies in it went out with the owner's approval, in a workspace
   * that signed itself up; always where the operator made or opened it.
   */
  languageProven(language: string): Promise<boolean>;
  /**
   * 0159 (the owner, 2026-10-14) — is this language (two letters) held out of THIS workspace? Signed for the product,
   * but not answered here until the operator releases it (`tools/language-hold.mjs`): Arabic joins the pilot only
   * once its products carry Arabic names and a run over its real catalogue comes back clean.
   */
  held(language: string): Promise<boolean>;
}

/**
 * drafts (migration 0009): a reply awaiting the owner. create() is the only
 * write the turn pipeline makes here; resolution lives in the applyOwnerCommand
 * service (src/pipeline/approve.ts) — the single approval path.
 */
export interface DraftRepo {
  create(input: {
    conversationId: ConversationId;
    capability: Capability;
    draftText: string;
    /**
     * An AI disclosure went to the buyer INSTEAD of this text, because he asked
     * what he was talking to and it did not say. The approval path refuses to
     * send it unchanged; editing it is untouched.
     */
    replacedByDisclosure?: boolean;
    /** Null for a fixed owner-written follow-up: no inbound or model turn is invented. */
    turnMessageId: string | null;
    /**
     * 0080 — the question this reply asks the customer, if any. It becomes the
     * conversation's pending question only when the reply actually leaves
     * (sent unchanged by the owner); a draft nobody sent asks nothing.
     */
    asks?: PendingQuestion | null;
    /** 0135 — the line that answers a stop: approved unchanged, it reaches a buyer a person holds. */
    notice?: 'handoff' | 'opt_out' | null;
    /** 0224 — the quote whose figure this reply carries; carried to the message when the owner sends it unchanged. */
    quoteId?: string | null;
  }): Promise<{ draftId: string }>;
}

export interface ClientRepo {
  /** Persist a captured email so the view surfaces it on every later turn. */
  saveEmail(clientId: ClientId, email: string): Promise<void>;
  touchLastSeen(clientId: ClientId): Promise<void>;
  /**
   * G11 — the language the BUYER writes in, remembered on the client. The
   * column has existed since the baseline and only the demo seed ever wrote
   * it, so a buyer's own proof page fell back to English however he wrote.
   */
  savePreferredLanguage(clientId: ClientId, language: string): Promise<void>;
}

/**
 * The replay/audit record (migration 0006). Every processed turn and every
 * computed quote is persisted with its full inputs — replay is the debugger.
 */
export interface AuditRepo {
  /**
   * M36 — every price this CLIENT was already given for this product, so the
   * consistency guard can see what she already told them. Scoped to the client,
   * not the conversation: a returning buyer often starts a new thread, and that
   * is exactly the case a human salesperson would remember and this must too.
   */
  priorQuotesForClient(clientId: ClientId, productId: string): Promise<readonly PriorQuote[]>;

  recordQuote(q: {
    conversationId: ConversationId;
    productId: string;
    quantity: number;
    inputs: unknown;          // { tiers, policy, rules } snapshot
    unitPrice: Money;
    discountPct: number;
    total: Money;
    requiresHuman: boolean;
    appliedRules: readonly string[];
    /** G5 — the lead time the quote STATED, or null. */
    leadTimeDays: number | null;
    /** G5 — her closure, when it withheld the lead time. Never `wouldShipOn`. */
    leadTimeWithheld: WithheldLeadTime | null;
  }): Promise<{ quoteId: string }>;

  recordTurn(t: {
    messageId: string;
    conversationId: ConversationId;
    stateBefore: unknown;
    input: unknown;
    analysis: unknown;
    retrieved: unknown;
    decision: unknown;
    quoteId: string | null;
    promptVersion: string | null;
    modelId: string | null;
    latencyMs: number;
    /** N1 — who worded the reply and what the turn cost. Optional: an old caller records none. */
    measure?: {
      readonly path: AnswerPath; readonly analyserAvoidable: boolean;
      readonly llmCalls: number; readonly inputTokens: number; readonly outputTokens: number;
      readonly cachedInputTokens?: number;
      /** N2a — her own reading beside the model's. Null when no model analysed the message. */
      readonly ownUnderstanding?: { readonly own: OwnUnderstanding; readonly agrees: Agreement; readonly onEverything: boolean } | null;
    };
  }): Promise<void>;
}

export type WithTenant = <T>(
  businessId: BusinessId,
  fn: (t: Tenant) => Promise<T>,
) => Promise<T>;

export interface ConversationRepo {
  loadState(id: ConversationId): Promise<ConversationState | null>;
  /** Full replacement of the mutable fields; optimistic on turnCount. */
  saveState(state: ConversationState): Promise<void>;
  findActiveByClient(clientId: ClientId): Promise<ConversationState | null>;
  /** Returning customer whose last conversation closed: start fresh. */
  create(clientId: ClientId, channel: string): Promise<ConversationState>;
  /** Handoff: non-null pauses the AI; null returns control. */
  assign(id: ConversationId, agent: string | null): Promise<void>;
  close(id: ConversationId): Promise<void>;
  /** A5.3 — who answers this conversation, and for which business. Null: no such conversation. */
  speaker(id: ConversationId): Promise<Speaker | null>;
  /**
   * This conversation has now been told it is talking to an AI. Its own write
   * rather than a field of saveState, because it is decided AFTER the state is
   * saved — at the moment the send/draft branch knows nobody is going to read
   * the message before the buyer does.
   */
  markAiDisclosed(id: ConversationId, at: Date): Promise<void>;
  /**
   * Q1 — what was said before this turn, oldest first: the conversation's last
   * `limit` messages, either side, leaving out the ones this turn answers
   * (`excluding`, by external id) and duplicates.
   */
  recentMessages(id: ConversationId, opts: { readonly limit: number; readonly excluding: readonly string[] }):
    Promise<readonly { readonly direction: 'inbound' | 'outbound'; readonly text: string }[]>;
}

export interface CatalogRepo {
  product(id: string): Promise<Product | null>;
  /**
   * PC (2026-10-04) — every active product's names and code, for the numeral
   * guard's exemption by text (`catalogueWords`, core/safety/numerals.ts).
   */
  productWords(): Promise<readonly ProductWords[]>;
  priceTiers(productId: string): Promise<PriceTier[]>;
  /** B3 (jury fix) — every unit price on the price list today, of every active product: what a taught price must match. */
  livePrices(): Promise<readonly Money[]>;
  /** VAR (0111) — the product's options (a practice copy's from its live product); none when it has none. */
  productOptions(productId: string): Promise<readonly ProductOption[]>;
  pricingPolicy(productId: string | null): Promise<PricingPolicy | null>;
  negotiationRules(): Promise<NegotiationRule[]>;
  /**
   * claims_policy rows — the claims guard's allowlist (default-deny). Jury fix D7c (0252): with a product, also the
   * claims the owner said are true of that product (`product_claims`), allowed for it alone.
   */
  claimsPolicy(productId?: string | null): Promise<AllowedClaim[]>;
  /**
   * M37.5 — terms this owner has forbidden her employee from saying to a buyer.
   * Her list only; the immutable floor lives in core and is added there, so no
   * row and no repo can remove it.
   */
  forbiddenTerms(): Promise<readonly string[]>;
  /** 0229 — the owner's live procedures: a title the analyser matches, steps the writer does one per turn. */
  procedures(): Promise<readonly Procedure[]>;
  /**
   * M44 — the days her factory is shut, as SHE stated them. Empty means she
   * has stated none, which is not "open all year": it is "she has not told
   * us", and the lead time is quoted exactly as before.
   */
  factoryClosures(): Promise<readonly FactoryClosure[]>;
  /**
   * M45 — what she has said about samples, or null. Null is "she has not
   * said", which is why a sample price cannot reach a reply: the numerals a
   * reply may contain come from what she wrote down.
   */
  samplePolicy(): Promise<SamplePolicy | null>;
  /**
   * G6 — the terms she puts on a proforma, newest in force; null when she has
   * stated none. Null is the answer, not a gap to fill.
   */
  tradeTerms(): Promise<TradeTerms | null>;
  /** K5 · RT — how the business sells: whether its prices go to the owner, and its kind. */
  selling(): Promise<SellingFacts>;
  bundleRules(): Promise<BundleRule[]>;
  substitutions(productId: string): Promise<SubstitutionRule[]>;
}

/**
 * K5 · RT — HOW THE BUSINESS SELLS, as the turn needs it. `pricesToOwner`:
 * the business states no price and every price question goes to the owner
 * (0094). `kind`: the kind of business sign-up recorded (RT reads it).
 */
export type SellingFacts = {
  readonly pricesToOwner: boolean;
  readonly kind: string | null;
  /** RT (0095) — ask how many before giving a price: her answer, else her kind's. */
  readonly quantityFirst: boolean;
};

/**
 * M45 — a buyer asked for a sample. One row per conversation.
 *
 * Recorded whatever the reply turned out to be: whether Nomi could answer
 * depends on the owner having stated a policy, but the REQUEST is a fact about
 * a buyer and she needs to see it either way. That is the point of the
 * milestone — a request that reaches her beats an automated flow built on
 * guesses about how she ships.
 */
/**
 * 0076 — a buyer asked, in this conversation, for their data to be deleted.
 * Written the moment the hand-off fires (src/db/deletionAsks.ts), so the
 * request outlives the conversation being handed back. The reminder, never the
 * action: nothing is erased because of it and nobody else is told.
 */
/**
 * 0135 — a buyer who says stop (src/db/optOuts.ts): recorded for them on the
 * conversation's channel, queued messages refused, waiting drafts superseded.
 */
export interface OptOutRepo {
  record(input: { readonly conversationId: ConversationId; readonly now: Date }): Promise<import('./optOuts.js').OptOutRecorded>;
}

export interface DeletionAskRepo {
  note(input: {
    readonly conversationId: ConversationId;
    /** The turn's message, as the channel named it (`messages.external_id`). */
    readonly messageId: string;
    readonly now: Date;
  }): Promise<import('./deletionAsks.js').DeletionAskNoted>;
}

/**
 * 0080 — what a customer said yes to, waiting for the owner's tap
 * (db/orderProposals.ts). A turn only ever PROPOSES; the order is the owner's.
 */
export interface OrderProposalRepo {
  /** Idempotent: while one waits, a second "yes" is the same proposal (`fresh: false`). */
  propose(input: {
    readonly conversationId: ConversationId;
    /** The turn's message, as the channel named it. */
    readonly messageId: string;
    readonly order: ConfirmableOrder;
  }): Promise<{ readonly proposalId: string; readonly fresh: boolean }>;
  /** Whether a proposal waits on this conversation: every reply is held for the owner while one does. */
  waiting(conversationId: ConversationId): Promise<boolean>;
}

export interface SampleRepo {
  /** Idempotent: a buyer who asks twice is one buyer waiting for one sample. */
  record(conversationId: ConversationId, askedText: string): Promise<void>;
}

export interface OrderRepo {
  /**
   * The ONLY way an order enters the database, and it only accepts a
   * ConfirmableOrder — which only toConfirmableOrder() can produce. Validation
   * is therefore structurally unskippable.
   *
   * Idempotent: on the orders_one_open_per_conversation unique violation it
   * returns the existing order instead of throwing. Two "yes" messages, one
   * order. (ADR-0004)
   *
   * 0080 — called only by the owner's tap on a proposal (pipeline/orderProposal),
   * never by a turn. `actor` is who tapped, written on the order's first entry.
   */
  create(conversationId: ConversationId, order: ConfirmableOrder, actor?: string): Promise<{
    orderId: OrderId;
    orderReference: string;
    alreadyExisted: boolean;
  }>;

  /**
   * M46 — this buyer's latest order, and the last thing SHE recorded about it.
   * Null when he has no order yet; that is the ordinary case for most of a
   * conversation's life.
   *
   * G4 — by BUYER, not by conversation. Confirming an order closes the
   * conversation it was confirmed in, so "where is my order?" three weeks
   * later always arrives in a NEW one — which a lookup by conversation could
   * never find. The question the roadmap named was unanswerable by design.
   */
  latestForClient(clientId: ClientId): Promise<{
    readonly orderId: string;
    readonly reference: string;
    readonly update: Omit<OrderUpdate, 'state'> & { readonly state: ReportedOrderState };
  } | null>;
}

export interface SignalRepo {
  unresolved(conversationId: ConversationId): Promise<Signal[]>;
  record(conversationId: ConversationId, signal: Signal): Promise<void>;
  resolve(conversationId: ConversationId, kind: Signal['kind']): Promise<void>;
}

/** Append-only analytics log. Funnels cannot be rebuilt from state you didn't record. */
export interface EventLog {
  append(conversationId: ConversationId, type: string, payload?: unknown): Promise<void>;
}
