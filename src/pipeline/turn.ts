import { rungOf } from '../core/trust/ramp.js';
import { forModel, MODEL_TEXT_MAX, quietUntil, steerFor } from '../core/conversation/offTopic.js';
import type { Tenant } from '../db/ports.js';
import { asksForSample, sampleAnswerContext } from '../core/commerce/samples.js';
import { asksOrderStatus, orderStageStale, orderStatusDate, orderStatusReply } from '../core/commerce/orderState.js';
import { roundMoney, timesQuantity, type Money } from '../core/types/money.js';
import type { Retriever, RetrievedProduct } from '../retrieval/ports.js';
import type { Analyzer, ReplyWriter } from '../llm/ports.js';
import type { ConversationId } from '../core/types/ids.js';
import { extractEmail } from '../core/types/ids.js';
import type { ConversationState, PendingQuestion } from '../core/types/conversation.js';
import type { Product, Quote, QuoteRefusal } from '../core/types/commerce.js';
import { decideTurn, type Analysis, type TurnDecision } from '../core/conversation/decide.js';
import { capabilityOf, resolveMode } from '../core/conversation/autonomy.js';
import { effectiveMode } from '../core/ops/killSwitch.js';
import type { TextProvenance } from '../core/safety/heardNumbers.js';
import { holdReasonOf, type HoldReason } from '../core/conversation/hold.js';
import { stalePrices, type StaleFigure } from '../core/safety/taughtFigures.js';
import { handoffReply, replyWhen } from '../core/conversation/handoffWhen.js';
import { ORDER_ASK, ORDER_ASK_EMAIL, withEmailAsk } from '../core/conversation/supportAsks.js';
import { parseWeek } from '../core/owner/week.js';
import { detectFastPath } from '../core/conversation/fastpath.js';
import { asksOrHolds, soundsLikeYes } from '../core/conversation/acceptance.js';
import { closeCall, whichOne } from '../core/conversation/whichProduct.js';
import { analyserWasAvoidable, type AnswerPath } from '../core/conversation/answerPath.js';
import { agreesOnEverything, compareWithModel, understand, type Agreement, type OwnUnderstanding } from '../core/conversation/understand.js';
import { detectInjection } from '../core/safety/injection.js';
import { guardNumerals, extractNumerals, catalogueWords, currencyBeside, asciiDigits } from '../core/safety/numerals.js';
import { guardClaims } from '../core/safety/claims.js';
import { guardForbidden } from '../core/safety/forbiddenWords.js';
import { noDashes } from '../core/safety/noDashes.js';
import { asksAboutBeingAi, guardIdentity, type IdentityViolation } from '../core/safety/identity.js';
import { promisesDeletion } from '../core/safety/deletion.js';
import { carriesOurJson } from '../core/safety/rawOutput.js';
import { addressPolitely } from '../core/safety/politeChinese.js';
import { addressesInGender } from '../core/safety/address.js';
import { askedTheSame, BANK_MEANING_MIN, BANK_WORDS_MIN, questionKey } from '../core/conversation/answerBank.js';
import { knowHowFor, knowHowSay, offlineLanguage } from '../core/conversation/knowHow.js';
import { promisesWhatNothingKeeps } from '../core/safety/unkeptPromise.js';
import { disclosureFor, withDisclosure, withDisclosureFirst, disclosureStanding } from '../core/conversation/disclosure.js';
import { onlySignedSentences, strictSetFor, type StrictSigned } from '../core/conversation/strict.js';
import { fixedLanguage, gateLanguage, languageEvidence, sameLanguageOrUnknown, writesArabicInLatin, UNDETERMINED } from '../core/conversation/gateLanguage.js';
import { OPT_OUT_REPLIES, asksOnlyOffAList, optOutLanguage } from '../core/safety/optOut.js';
import type { Notice } from '../core/channel/sendGate.js';

/**
 * Why a reply that would have gone alone waits: nobody can tell its language
 * (LG), its language's sentence is unread, or does not exist.
 */
const withheldBecause = (language: string | null | undefined): 'language_unknown' | 'disclosure_not_reviewed' | 'language_without_disclosure' =>
  language === UNDETERMINED ? 'language_unknown'
    : disclosureStanding(language) === 'unwritten' ? 'language_without_disclosure' : 'disclosure_not_reviewed';
/** The two letters a language is known by here ("pt-BR" → "pt"); English when none was read. */
const languageHead = (language: string | null | undefined): string => (language ?? '').slice(0, 2).toLowerCase() || 'en';
import { ANSWER_KINDS, type KnowledgeSnippet } from '../core/types/knowledge.js';
import { stepNow, procedureContext, choicesNow, isStep } from '../core/owner/procedures.js';
import { detectSignals, personRequestLanguage, stockQuestionLanguage } from '../core/scoring/detect.js';
import { WAITING_HUMAN_AGENT, aiMaySpeak, ownershipOf } from '../core/conversation/ownership.js';
import { computeScores, PROBLEM_HANDOFF_THRESHOLD, type Signal } from '../core/scoring/signals.js';
import { statesAPrice } from '../core/safety/statesPrice.js';
import { computeQuote, selectTier, startingQuantity } from '../core/commerce/quote.js';
import { asksPriceOrAvailability } from '../core/channel/commentQuestions.js';
import { buildBasket, basketContext, basketFigures, orderParts, BASKET_MAX_LINES, type Basket } from '../core/commerce/basket.js';
import { closureNote, withheldOf } from '../core/commerce/closures.js';
import { toConfirmableOrder } from '../core/commerce/confirmable.js';
import { ORDER_LOOKUP_REFUSAL, orderFactNumbers, readOrderAsk, saysDelivered, type OrderContext } from '../core/commerce/shopifyOrders.js';
import type { OrderLookup } from './orderLookup.js';
import { pathLabel, productWords as pageProductWords, type VisitorPageNow } from '../core/conversation/visitorPage.js';
import { proofUrl } from '../db/proofs.js';
import {
  guardFallbackReply,
  SAFE_REPLIES,
  orderBlockedReply,
  quoteRefusalContext,
} from '../core/conversation/templates.js';

/**
 * The turn pipeline.
 *
 * SPLIT ON PURPOSE:
 *   computeTurn — reads + decisions. NO writes, NO sends. The shadow endpoint
 *                 calls ONLY this, so "shadow cannot touch a customer" is a
 *                 property of the structure, not a promise in a comment.
 *   commitTurn  — every write, in the caller's tenant transaction.
 *
 * When a human owns the conversation, assignedTo is non-null — including the
 * 'unclaimed' sentinel set at handoff, so the AI is silent from the very
 * moment of escalation, not from when a human gets around to claiming it.
 */

// Single source of truth for the ownership sentinels (M16.1). Kept exported
// under the original name so existing callers (invariants, tests) don't change.
export const UNCLAIMED_AGENT = WAITING_HUMAN_AGENT;

/** A buyer question this close to a taught FAQ/answer ships that answer verbatim. */
/**
 * B3 (jury fix, AGENT-11) — raised from 0.30. Measured with pg_trgm's own similarity on the 26 question/answer pairs
 * in `tests/fixtures/taught-answer-pairs.ts`: at 0.30 three wrong answers went word for word ("is the blush vegan?"
 * got the lipsticks' answer); at 0.45 none did, and 8 of the 18 right ones still go word for word. Below it the
 * writer answers from the same taught fact, guarded, so nothing is lost but the verbatim shortcut.
 */
export const FAQ_ANSWER_MIN_RELEVANCE = 0.45;
/**
 * B3 — how close a question must be to a taught answer for the assistant to KNOW it (word for word, or the writer
 * answering from the same fact). "Answers people gave" (S5) offers only questions it does not know yet, so it reads
 * this, not the verbatim line: the value the verbatim line had before B3, when both were one.
 */
export const TAUGHT_KNOWN_MIN_RELEVANCE = 0.30;

export type TurnPorts = {
  tenant: Tenant;
  retriever: Retriever;
  analyzer: Analyzer;
  replyWriter: ReplyWriter;
  now: () => Date;
  /**
   * G11 — the address this installation is reachable at, for the proof link a
   * quote carries. Absent is a real state: no link is attached, and the owner
   * is told so on the conversation. A link to a host we do not know is a link
   * that 404s in front of a buyer.
   */
  publicBaseUrl?: string | null;
  /**
   * S4 — tests only: sentence sets as if a reader had signed them. Production never passes it: a set is signed in
   * src/core/conversation/strict.ts, by name, in the commit that names the reader.
   */
  strict?: StrictSigned;
  /**
   * 5.5 — the Shopify order lookup. Absent: no order is ever looked up (suggestions, case checks, tests that do not
   * pass one). Present, it answers 'off' — with no request to Shopify — unless the workspace's switch is on, a store
   * is connected, the workspace is not a practice copy, and an e-mail is known.
   */
  orderLookup?: OrderLookup;
  /**
   * Rule 179 — whether a reply can reach this customer by e-mail after they leave the website chat: the shop's own
   * mailbox is connected (the owner, 2026-12-14: from the shop's own mailbox only). Absent: never, so no e-mail is asked.
   */
  canMailCustomer?: () => Promise<boolean>;
  /**
   * Rule 193 — the website-chat customer's page now (`db/webChatVisits.ts` pageNow). Absent, or null: no page is known,
   * and the turn is what it was before.
   */
  visitorPage?: () => Promise<VisitorPageNow | null>;
};

export type TurnRequest = {
  conversationId: ConversationId;
  messageId: string;
  text: string;
  /**
   * M34.5 — where `text` came from. Absent means typed, which is what every
   * turn was before voice notes existed. A transcript is a reading of what the
   * buyer said, and a NUMBER inside one is the machine's guess at a figure that
   * moves a price — see core/safety/heardNumbers.ts.
   */
  provenance?: TextProvenance;
  /**
   * Q1 — the external ids of the messages this turn answers (a batch's
   * fragments). They are the message itself, so they are left out of the
   * history the analyser is shown.
   */
  answering?: readonly string[];
};

/** Q1 — how many earlier messages the analyser sees, as prompts/analysis.txt promises ("last 6 turns"). */
export const HISTORY_TURNS = 6;

/**
 * The decision this turn reduced to — phase, product, quantity, scores and the
 * quote, and nothing the model wrote.
 *
 * It outlived what it was built for. It existed to diff this engine against the
 * n8n one, on the principle that two engines can word a reply differently while
 * making the identical decision, so only decisions are worth comparing. n8n is
 * gone and the comparator with it (M28), but the fingerprint is still the
 * cheapest honest summary of a turn — `tests/pipeline/turn.test.ts` asserts a
 * quote through it — so the TYPE stays here, beside the only thing that builds
 * one, and the dead comparison logic does not.
 */
export type DecisionFingerprint = {
  readonly phase: string;
  readonly productId: string | null;
  readonly productConfirmed: boolean;
  readonly quantity: number | null;
  readonly problemScore: number;
  readonly leadScore: number;
  readonly pendingQuestion: string | null;
  readonly phaseAction: 'maintain' | 'advance' | 'confirm_order' | 'handoff' | 'silent';
  readonly quote: {
    readonly unitPrice: Money;
    readonly discountPct: number;
    readonly total: Money;
  } | null;
};

export type TurnResult = {
  decision: TurnDecision;
  analysis: Analysis | null;
  retrieved: readonly RetrievedProduct[];
  quote: Quote | null;
  quoteInputs: unknown;           // snapshot for the quotes table (reproducibility)
  quoteRefusal: QuoteRefusal | null;
  reply: string | null;           // null = silent (handed off)
  replyDeterministic: boolean;    // true when the reply came from a template / taught answer
  /** N1 — WHO worded the reply, and whether the analyser's call bought anything. */
  answerPath: AnswerPath;
  analyserAvoidable: boolean;
  /**
   * N2a — what HER OWN rules made of the message, and where that agrees with
   * the model's analysis. A shadow: recorded, never read to decide anything.
   * Null when no model analysed the message — there is nothing to compare with.
   */
  ownUnderstanding: { readonly own: OwnUnderstanding; readonly agrees: Agreement; readonly onEverything: boolean } | null;
  /** M13: taught facts provided to this reply (identified product + business-level). */
  knowledge: readonly KnowledgeSnippet[];
  /** M13: the knowledge row ids that SUPPORTED the reply (audit). */
  knowledgeUsed: readonly string[];
  /**
   * PC (2026-10-04) — this business's own product names and codes, exactly as
   * the numeral guard was given them (`catalogueWords`), so the trust
   * harness re-runs the guard on the same text. Empty when no guarded path
   * wrote the reply.
   */
  catalogue: readonly string[];
  newState: ConversationState;
  signals: readonly Signal[];
  stateBefore: ConversationState;
  /**
   * LG (decision 16) — the customer's language as the gate reads it, by fixed
   * rules (core/conversation/gateLanguage.ts): a script, or Latin words the
   * analysis agrees with; `und` when nobody can tell. Never null.
   */
  gateLanguage: string;
  /** `replyModel`: the model that wrote the words, null when no model did (a fixed sentence, a taught answer, a stand-in). */
  provenance: { promptVersion: string | null; modelId: string | null; replyModel: string | null };
  guardViolations: number;
  /**
   * M37.5 — the forbidden terms that stopped a draft, if any. The owner is told
   * WHICH word, because "she said something she should not have" is not
   * actionable and "she used 傻逼" is.
   */
  forbiddenHits: readonly { readonly term: string; readonly source: 'floor' | 'owner' }[];
  /**
   * Why the identity guard stopped a reply, if it did — so the card that held
   * the turn can say which of the two it was, in the same way the
   * forbidden-word card names the word. Null on every ordinary turn.
   *
   *   denied_being_ai              she claimed to be a person
   *   identity_question_unanswered the buyer asked what they were talking to
   *                                and the reply did not say
   */
  identityViolation: IdentityViolation | null;
  /**
   * Rule 6 — the words that addressed the buyer as a man or a woman
   * («هل تبحث…»), on the last attempt the address guard stopped; null when
   * none did. Recorded with the guard violation, like the forbidden words.
   */
  genderedAddress: string | null;
  /** The words of a promise nothing keeps, on the last attempt that guard stopped; null when none did. */
  unkeptPromise: string | null;
  /**
   * Rule 6 (0158) — the writer's LAST attempt still addressed the buyer in a gender, so the turn became a hand-over.
   * Like `guards_failed_twice`, a failure of the reply that was kept, not a trip rewritten clean: it is evidence, and it
   * withdraws the capability (R1; the owner, on #346: "a genuine violation that was NOT cleanly rewritten must still
   * withdraw the capability").
   */
  addressUnwritten: boolean;
  /**
   * G8 — forbidden words found in HER OWN text: her taught answer, or the
   * order-status line built from her order. Tagged by where, shown to her,
   * and never counted against her employee — the employee did not write
   * them, and counting them would block promotion for as long as the answer
   * stands.
   */
  forbiddenInHerText: readonly ForbiddenInHerText[];
  /** B3 — the taught answer's prices the price list does not hold today, as written in it; empty otherwise. */
  staleTaughtPrices: readonly string[];
  /**
   * 0229 — the step of the owner's procedure this turn did (a reply written for a 'do' step, or the hand-off step
   * reached), for the conversation's record and the card. Null when none applied.
   */
  procedure: { readonly id: string; readonly title: string; readonly step: number; readonly of: number; readonly handoff: boolean } | null;
  /**
   * 5.5 — this reply came from a Shopify order lookup: built on the order's verified facts, or the one fixed sentence
   * every other outcome gives. Either way it waits for the owner (`order_facts`). Null when no lookup made the reply.
   * A flag only: no field of the order is kept on the turn.
   */
  orderLookup: 'verified' | 'refused' | null;
  /**
   * M45 — this buyer asked for a sample.
   *
   * Decided once per turn, from the buyer's own words, by a deterministic
   * matcher — and recorded whether or not Nomi could answer. Whether she could
   * depends on the owner having stated a policy; that a buyer ASKED is a fact
   * about the buyer, and the owner needs to see it either way.
   */
  sampleRequested: boolean;
  /**
   * G7a — why this reply must wait for her whatever her autonomy says, or
   * null. Decided once, here; `commitTurn`, the trust harness and the sandbox
   * all read THIS rather than re-deriving it (core/conversation/hold.ts).
   */
  hold: HoldReason | null;
  /**
   * 0080 — the question this turn's reply asks the customer ("shall I
   * confirm?"), or null. It travels WITH the reply — on the draft, and on the
   * outbound message — and becomes the conversation's pending question only
   * when the message actually leaves. A reply nobody sent asked nothing.
   */
  asks: PendingQuestion | null;
  /**
   * 0075 — the words of a reply that promised the buyer a deletion, which was
   * therefore thrown away and never sent (layer 2, core/safety/deletion.ts).
   * Null on every other turn.
   */
  deletionPromiseWithheld: string | null;
  /**
   * 0076 — THIS message asked for the buyer's data to be deleted: its own words
   * said so (layer 1), or a reply to it promised the deletion (layer 2). Not an
   * earlier request still unresolved — that one was written down when it came.
   */
  deletionAsked: boolean;
  /**
   * 0135 — the buyer's words, this turn, asked the business to stop messaging
   * them. commitTurn records it (`opt_outs`) before anything else is written.
   */
  optedOut: boolean;
  /**
   * 0135 — the reply is one of the fixed sentences that must reach a buyer a
   * person holds: the line that answers a stop. Carried to the draft and the
   * outbound row, where the send gate reads it.
   */
  notice: Notice | null;
  /** Stage timings (ms) + token usage — the P1 measurement surface. */
  timings: { retrievalMs: number; analyzerMs: number; replyMs: number; totalMs: number };
  usage: { llmCalls: number; inputTokens: number; outputTokens: number; cachedInputTokens: number };
  fingerprint: DecisionFingerprint;
  /**
   * Rule 153 (0272) — the answer bank (the owner: "Nomi learns from everything"). `frame`: how this turn's question
   * is filed (null when the writer's place was never reached, or no question words); `whyNot`: why its reply may never
   * be said to another customer (NOT_REUSABLE); `written`: the writer's reply as it stands, or null; `refused`: every
   * attempt of the writer's that a guard refused, or that a hand-off replaced, with why; `used`: the kept answer this
   * reply said again. commitTurn keeps them all. Absent on results built before the bank.
   */
  bank?: {
    readonly frame: BankFrame | null;
    readonly whyNot: readonly string[];
    readonly written: string | null;
    readonly refused: readonly { readonly text: string; readonly why: string }[];
    readonly used: string | null;
  };
  /**
   * Rule 159 (0274) — the vault: the entries given to the writer as guidance (`guided`), and the entry whose own words
   * answered with every provider down (`said`). commitTurn counts them. Absent when the vault had nothing to give.
   */
  knowHow?: { readonly guided: readonly string[]; readonly said: string | null };
};

/** Rule 153 — how a turn's question is filed in the answer bank. */
export type BankFrame = {
  readonly key: string; readonly language: string; readonly productId: string | null; readonly phase: string;
  readonly first: boolean; readonly priced: boolean; readonly meaning: readonly number[] | null;
};

/** G8 — a forbidden word in her own text, and which of her texts it was in. */
export type ForbiddenInHerText = {
  readonly term: string;
  readonly source: 'floor' | 'owner';
  readonly path: 'order_status' | 'taught_answer';
};

export async function computeTurn(ports: TurnPorts, req: TurnRequest): Promise<TurnResult> {
  const { tenant, retriever, analyzer, replyWriter } = ports;
  // Rule 176 — no model reads more than MODEL_TEXT_MAX characters of one message: a pasted essay costs no more than a
  // question. Only what goes to a model (search meanings, the analyser, the writer) is cut; every check made here in
  // code (a deletion ask, "stop", an injection, the guards) reads the whole message.
  const modelText = req.text.length > MODEL_TEXT_MAX ? forModel(req.text) : req.text;
  const t0 = Date.now();
  const timings = { retrievalMs: 0, analyzerMs: 0, replyMs: 0, totalMs: 0 };
  const usage = { llmCalls: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
  // B2 (0268) — what the retriever's meanings cost since last asked, added to the turn's calls: on the ledger (rule 29).
  let searchCounted = { calls: 0, inputTokens: 0 };
  const searchSpend = (): void => {
    const now = retriever.spent?.();
    if (!now) return;
    usage.llmCalls += now.calls - searchCounted.calls;
    usage.inputTokens += now.inputTokens - searchCounted.inputTokens;
    searchCounted = now;
  };

  const state = await tenant.conversations.loadState(req.conversationId);
  if (!state) throw new Error(`conversation not found: ${req.conversationId}`);

  const email = extractEmail(req.text);
  // K5 · RT — how this business sells, read once for the turn.
  const selling = await tenant.catalog.selling();
  // M45 — decided here, once, for every action kind. A buyer who asks for a
  // sample in the same message that triggers a handoff has still asked.
  const sampleRequested = asksForSample(req.text);

  // ── Cheap gates first: don't pay for analysis we won't use. ────────────────
  // Text-only signal detection runs BEFORE the analyzer: "I want to speak to a
  // human" must trigger the handoff without first paying for (and waiting on)
  // an LLM analysis of a message whose outcome is already determined.
  //
  // That is "wants a person", layer 1 (core/scoring/detect.ts). Layer 2 is the
  // analyser's `wantsPerson`, read by the second detectSignals below — after
  // the analysis and BEFORE any reply is written, so a buyer it hands off
  // never reaches the writer: the decision is a hand-off, not a reply.
  const textOnlySignals = detectSignals({
    text: req.text, state, analysis: null, unitPrice: null,
  });
  const historicEarly = await tenant.signals.unresolved(req.conversationId);
  const preScore = computeScores([...historicEarly, ...textOnlySignals]);

  const gated =
    !aiMaySpeak(ownershipOf(state.assignedTo)) ||
    preScore.problem >= PROBLEM_HANDOFF_THRESHOLD ||
    detectInjection(req.text).detected ||
    detectFastPath(req.text, state).matched;

  /**
   * B4 (jury fix) — the hand-off sentence, with when a person is there: from her hours, her zone and her holidays,
   * read only when a hand-off is said.
   */
  const handoffSay = async (): Promise<string> => withEmailAsk(handoffReply(sayIn, replyWhen({
    week: parseWeek(await tenant.hours()), zone: await tenant.zone(), now: ports.now(),
    closures: await tenant.catalog.factoryClosures(),
  })), sayIn, {
    // Rule 179 — on the website chat, with no e-mail of theirs known, the customer is asked for one when a reply can
    // reach them there (the shop's mailbox connected): a person's answer written after they closed the page still arrives.
    channel: state.channel, hasEmail: state.contact.email !== null || email !== null,
    canMail: state.channel === 'web_chat' && ports.canMailCustomer ? await ports.canMailCustomer() : false,
  });

  /** What was said before, both sides — read once, and only when something needs it. */
  let earlier: Awaited<ReturnType<typeof tenant.conversations.recentMessages>> | null = null;
  const history = async () => (earlier ??= await tenant.conversations.recentMessages(req.conversationId, {
    limit: HISTORY_TURNS, excluding: [req.messageId, ...(req.answering ?? [])],
  }));

  let retrieved: readonly RetrievedProduct[] = [];
  /** B8 — products a part of the message names that the whole did not find: candidates too, never a close call. */
  const alsoNamed: RetrievedProduct[] = [];
  let analysis: Analysis | null = null;
  let promptVersion: string | null = null;
  let modelId: string | null = null;
  let ownUnderstanding: TurnResult['ownUnderstanding'] = null;
  /** Rule 153 — the analyser could not be reached: the error, thrown again if anything needs a model after all. */
  let offline = null as { readonly error: unknown } | null;
  /** Rule 153 — how this turn's question is filed, why its reply is never said to another, and what the writer wrote. */
  let bankFrame: BankFrame | null = null;
  const bankWhyNot = new Set<string>();
  const bankRefused: { text: string; why: string }[] = [];
  let bankWritten: string | null = null;
  let bankUsed: string | null = null;
  /** Rule 159 — the vault entries that guided the writer, and the one whose words answered with no model. */
  let knowHowGuided: readonly string[] = [];
  let knowHowSaid: string | null = null;

  // 0229 — the owner's live procedures, read once: the analyser is given their titles, the writer one step.
  const procedures = gated ? [] : await tenant.catalog.procedures();
  /**
   * Rule 193 — on the website chat, the page the customer is looking at: the products its address names (searched in
   * her own catalogue, as a customer's words are) and the facts she approved from it. "Is this one in stock?" on a
   * product's page means that product. Nothing the shop's site says reaches a model.
   */
  const page = !gated && state.channel === 'web_chat' && ports.visitorPage ? await ports.visitorPage() : null;
  const onPage: RetrievedProduct[] = [];
  if (!gated) {
    const tr = Date.now();
    const pageWords = page ? pageProductWords(page.path) : null;
    if (pageWords) onPage.push(...(await retriever.byText(pageWords, 2)));
    retrieved = await retriever.byText(modelText, 20);
    for (const part of orderParts(modelText)) {
      for (const r of await retriever.byText(part, 3)) {
        if (!retrieved.some((x) => x.productId === r.productId) && !alsoNamed.some((x) => x.productId === r.productId)) alsoNamed.push(r);
      }
    }
    timings.retrievalMs = Date.now() - tr;
    searchSpend();
    const ta = Date.now();
    /*
     * Rule 153 (0272) — EVERY PROVIDER DOWN: the turn goes on without an analysis, and only an answer kept in the
     * bank, or one the owner taught, may answer it (below). Anything that would need the writer throws this same
     * error again, and the queue's retries and hand-over run as they always did.
     */
    const a = await analyzer.analyze({
      text: modelText,
      state,
      candidates: [...retrieved, ...alsoNamed, ...onPage.filter((p) => !retrieved.some((r) => r.productId === p.productId) && !alsoNamed.some((r) => r.productId === p.productId))],
      ...(page ? { page: { path: pathLabel(page.path), products: onPage } } : {}),
      // Q1 — what was said before, both sides, as the prompt promises.
      recentMessages: await history(),
      ...(selling.quantityFirst ? {} : { priceFirst: true }),
      ...(procedures.length ? { procedures: procedures.map((p) => ({ id: p.id, title: p.title })) } : {}),
      // B9 — at a run of the owner's branches, their conditions: the analyser says which one this message makes true.
      ...(choicesNow(procedures, state.procedure).length ? { procedureChoices: choicesNow(procedures, state.procedure) } : {}),
    }).catch((e: unknown) => { offline = { error: e }; return null; });
    timings.analyzerMs = Date.now() - ta;
    if (a !== null) {
    usage.llmCalls++;
    usage.inputTokens += a.usage.inputTokens;
    usage.outputTokens += a.usage.outputTokens;
    usage.cachedInputTokens += a.usage.cachedInputTokens ?? 0;
    analysis = a.analysis;
    promptVersion = a.promptVersion;
    modelId = a.modelId;
    // N2a — her own reading of the same message, from the same candidates, for
    // the record only. Computed HERE so it sees exactly what the model saw.
    const own = understand({
      text: req.text, state,
      candidates: retrieved.map((c) => ({ productId: c.productId, relevance: c.relevance, sku: c.sku, name: c.name })),
    });
    const agrees = compareWithModel(own, a.analysis, state);
    // The one number that matters later: on how many turns she would have been right about ALL of it.
    ownUnderstanding = { own, agrees, onEverything: agreesOnEverything(agrees) };

    // The model may hallucinate a product id. A candidate is only real if WE
    // retrieved it for this tenant, or it is already the conversation's product.
    const c = analysis.intent.productCandidate;
    if (
      c &&
      !retrieved.some((r) => r.productId === c.productId) &&
      !alsoNamed.some((r) => r.productId === c.productId) &&
      !onPage.some((r) => r.productId === c.productId) &&
      state.product?.productId !== c.productId
    ) {
      analysis = {
        ...analysis,
        intent: { ...analysis.intent, productCandidate: null },
      };
    }
    }
  }

  /**
   * 2026-10-14 (the owner) — TWO PRODUCTS THE WORDS FIT ABOUT EQUALLY: ASK WHICH, NEVER GUESS. «无纺布袋多少钱？» fits
   * «无纺布购物袋» and «无纺布手提袋» exactly as well, and the analysis's pick was then priced: "a confident price for the
   * wrong product is a money error in front of a real buyer". Neither is taken (`whichProduct.ts`); below, a reply
   * that would have been written asks which instead, by name, and nothing is priced.
   */
  // Rule 165 (2026-12-11) — not a close call when the customer named each of them as its own line: "two matte
  // lipsticks and the cleanser" was asked "which one do you mean?" in every language of the graded hundred. The
  // analyser heard every close product as a separate line of one order, so none is guessed: the basket (B8) prices them.
  const heardApart = new Set((analysis?.orderLines ?? []).map((l) => l.productId as string));
  const closeAsked = gated ? null
    : closeCall(retrieved, state.product?.confirmedByClient ? state.product.productId : null);
  const close = closeAsked && heardApart.size >= 2 && closeAsked.every((c) => heardApart.has(c.productId)) ? null : closeAsked;
  /** Her products' names and codes, read ONCE for the turn: by the close call's question and by the guards (PC). */
  let words: Awaited<ReturnType<typeof tenant.catalog.productWords>> | null = null;
  const productWords = async () => (words ??= await tenant.catalog.productWords());
  if (close && analysis) {
    const pick = analysis.intent.productCandidate?.productId ?? null;
    if (pick === null || close.some((x) => x.productId === pick)) {
      analysis = { ...analysis, intent: { ...analysis.intent, productCandidate: null } };
    }
  }

  // ── LG (decision 16): the customer's language, by fixed rules. ─────────────
  // This turn's words first; a message that says nothing of its language ("ok",
  // "200 pcs?") is read by the customer's last three. The analysis — this
  // turn's, else the one remembered on the customer — only ever confirms a
  // Latin-script reading, never makes one. A request for a person caught
  // before any model read it is in the language of the pattern that caught it.
  // The fixed sentences below are said in it where it is one of the three they
  // are written in.
  const pattern = analysis ? null : (personRequestLanguage(req.text) ?? stockQuestionLanguage(req.text) ?? optOutLanguage(req.text));
  /*
   * Rule 159 — with no analysis because every provider is down, a customer whose language is not remembered is read
   * by the words alone when they leave no doubt (`offlineLanguage`); otherwise nothing changes (rule 65).
   */
  const analysedLanguage = analysis?.language.detected ?? (pattern ? null : (state.preferredLanguage
    ?? (offline !== null ? offlineLanguage(req.text) : null)));
  const gateLang = languageEvidence(req.text, analysedLanguage, pattern) ?? gateLanguage(
    (await history()).filter((m) => m.direction === 'inbound').map((m) => m.text).reverse().slice(0, 3), analysedLanguage);
  const sayIn = fixedLanguage(gateLang);

  // ── Signals: unresolved history + what this turn adds. Dedup by kind. ──────
  const productIdForPrice =
    analysis?.intent.productCandidate?.productId ?? state.product?.productId ?? null;
  const qtyForPrice =
    analysis?.intent.quantityMentioned?.value ?? state.quantity?.value ?? 0;

  let indicativePrice: Money | null = null;
  if (productIdForPrice && qtyForPrice > 0) {
    const tiers = await tenant.catalog.priceTiers(productIdForPrice);
    indicativePrice = selectTier(tiers, qtyForPrice)?.unitPrice ?? null;
  }

  const fresh = detectSignals({ text: req.text, state, analysis, unitPrice: indicativePrice });
  const historic = historicEarly;
  const byKind = new Map<Signal['kind'], Signal>();
  for (const s of historic) byKind.set(s.kind, s);
  for (const s of fresh) byKind.set(s.kind, s); // fresh wins
  /**
   * 0229 — THE OWNER'S PROCEDURE. One step per inbound message: the first when the analyser names the procedure this
   * message starts (an id from the live list, nothing else counts), the next on every message after, until the steps
   * run out. The step that hands to a person is a hand-off of its own kind, before anything is written.
   */
  const procedureAt = gated ? null : stepNow(procedures, state.procedure, analysis?.procedureStarted, analysis?.procedureChoice ?? null);
  const procedureNow = isStep(procedureAt) ? procedureAt : null;
  // B9 — a run of branches none of whose conditions this message makes true (and no "Otherwise"): the procedure keeps
  // its place, and the message is answered as any other.
  const procedureWaiting = procedureAt && !isStep(procedureAt) ? procedureAt : null;
  if (procedureNow?.step.kind === 'handoff') byKind.set('procedure_handoff', { kind: 'procedure_handoff' });
  /**
   * K5 · LAYER 1 — "PRICES GO TO ME". The business states no price; the
   * analysis says the customer asked one. The owner answers it: a hand-off
   * with its own reason, before any reply is written or any quote worked out.
   */
  if (selling.pricesToOwner && analysis?.intent.primary === 'price_request') byKind.set('price_to_owner', { kind: 'price_to_owner' });
  /**
   * PHASE 4 GATE, BLOCKER 1 (the owner, 2026-10-14) — A BUYER WHOSE LANGUAGE HAS NO SIGNED DISCLOSURE RECEIVES NO
   * AUTOMATED MESSAGE AT ALL: THE MESSAGE GOES TO A PERSON INSTEAD. "Drafts only" was true and not enough — the
   * owner asked what goes out if a Spanish-speaking buyer writes during the pilot, and the answer must be nothing,
   * with the buyer on Needs you. So the gate's language (LG, the fixed rules above), when it is known and its
   * sentence was never read by a native speaker (es, fr, pt; every language with none), hands the turn to a person
   * before anything is written, and the hand-off is SILENT (below): the hand-off sentence and the stop line are the
   * assistant speaking too. A language nobody can tell (`und`) is not this: no reply to it goes alone either, and
   * it drafts as before (commitTurn). The send gate refuses whatever would still reach such a buyer alone.
   */
  const languageUnreviewed = gateLang !== UNDETERMINED && !tenant.autonomy.released(gateLang);
  if (languageUnreviewed) byKind.set('language_not_reviewed', { kind: 'language_not_reviewed' });
  /**
   * 0159 (the owner, 2026-10-14) — A LANGUAGE HELD OUT OF THIS WORKSPACE. "Arabic joins the pilot automatically once
   * BOTH are true: the boss's products carry Arabic names, and a fresh 60-turn Arabic run against the REAL product set
   * comes back with nothing gendered sent, nothing held silent, and no split against English or Chinese." Until the
   * operator releases it (`tools/language-hold.mjs`), a buyer writing in it is handed to a person — and, its
   * disclosure being signed, hears the ordinary hand-off sentence: a buyer who gets nothing is not a pass.
   */
  if (!languageUnreviewed && gateLang !== UNDETERMINED && await tenant.autonomy.held(languageHead(gateLang))) {
    byKind.set('language_held', { kind: 'language_held' });
  }
  /**
   * 2026-10-14 — the owner, the language sweep's finding 1: A YES THE LIST DID NOT KNOW GOES TO THE OWNER, never
   * answered with the price again. The fast path confirms an order only on a word it has («好的» and «تمام» were not
   * among them), and everything else reached the writer, which quoted again — alone, where prices may go alone. "Make
   * the list stop being load-bearing… Fail toward me, not toward a wrong reply."
   *
   * After a price was given — a "shall I go ahead?" waiting, or a price this buyer was given for the conversation's
   * product (G7b's `priorQuotesForClient`) — a reply the fast path did not take, that asks nothing and holds nothing
   * back (`asksOrHolds`: a question, a no, "too expensive"), hands the conversation to the owner as "this may be a
   * confirmation" when: a "shall I go ahead?" is waiting (anything else is an answer to it); or it sounds like a yes
   * (`soundsLikeYes`); or the analysis reads it as an order. A question is still answered as before.
   */
  const fastPath = detectFastPath(req.text, state);
  if (!fastPath.matched && computeScores([...byKind.values()]).problem < PROBLEM_HANDOFF_THRESHOLD && !asksOrHolds(req.text)) {
    const awaitingYes = state.pendingQuestion === 'order_confirmation';
    const given = state.product !== null ? await tenant.audit.priorQuotesForClient(state.clientId, state.product.productId) : [];
    const quoted = awaitingYes || given.length > 0;
    if (quoted && (awaitingYes || soundsLikeYes(req.text) !== null || analysis?.intent.primary === 'order_intent')) {
      // What the owner's card shows before anything else: their words, and the last price they were actually given.
      const last = [...given].sort((a, b) => b.at.getTime() - a.at.getTime())[0];
      const product = last && state.product ? await tenant.catalog.product(state.product.productId) : null;
      byKind.set('maybe_confirmation', {
        kind: 'maybe_confirmation',
        said: req.text.slice(0, 1000),
        messageId: req.messageId,
        offer: last && product ? {
          productName: product.name, productId: product.id, quantity: last.quantity, unit: product.unit,
          unitPrice: last.unitPrice,
          total: roundMoney(timesQuantity(last.unitPrice, last.quantity)),
          givenAt: last.at.toISOString(),
        } : null,
      });
    }
  }
  let signals: readonly Signal[] = [...byKind.values()];

  // ── Decide. Pure. ───────────────────────────────────────────────────────────
  let decision = decideTurn({
    state,
    text: req.text,
    analysis,
    extractedEmail: email,
    signals,
    quote: null, // negotiation logic consults it in Week 3; gates ignore it
    language: sayIn,
  });
  // The close call, above: the reply that would have been written asks which product, by name — her Chinese name to a
  // Chinese buyer — EVERY close one (the first four named, the rest counted), with no product taken, so no price is
  // worked out.
  if (close && decision.action.kind === 'generate_reply') {
    const names = await productWords();
    const nameOf = (p: RetrievedProduct): string => {
      const zh = names.find((w) => w.sku === p.sku)?.names[1];
      return sayIn === 'zh' && zh ? zh : p.name;
    };
    decision = {
      ...decision,
      action: { kind: 'canned_reply', reply: whichOne(close.map(nameOf), sayIn) },
      product: null,
      pendingQuestion: null,
    };
  }

  // ── Quote: deterministic, snapshotted, Postgres-owned. ─────────────────────
  let quote: Quote | null = null;
  let quoteRefusal: QuoteRefusal | null = null;
  let quoteInputs: unknown = null;
  let product: Product | null = null;

  // RT — a shop or a brand gives the price first: with the product known and no
  // quantity yet, the price at the smallest quantity it sells (one, or its
  // minimum, or its first price band). A business that asks how many first (a
  // factory, an exporter) waits for it.
  const priceFirst = !selling.quantityFirst;
  // K5 — a business whose prices go to the owner is quoted nothing, whatever it holds.
  if (decision.product && (decision.quantity || priceFirst) && !selling.pricesToOwner) {
    product = await tenant.catalog.product(decision.product.productId);
    if (product) {
      const [tiers, policy, rules, closures] = await Promise.all([
        tenant.catalog.priceTiers(product.id),
        tenant.catalog.pricingPolicy(product.id),
        tenant.catalog.negotiationRules(),
        // M44 — the days she said her factory is shut.
        tenant.catalog.factoryClosures(),
      ]);
      const quantity = decision.quantity?.value ?? startingQuantity(product, tiers);
      quoteInputs = { tiers, policy, rules, quantity, ...(decision.quantity ? {} : { priceFirst: true }) };
      // M36 — what she already told THIS buyer about THIS product. Empty for a
      // new buyer, which is why a first quote is never refused by this guard.
      const priorQuotes = await tenant.audit.priorQuotesForClient(state.clientId, product.id);
      const q = computeQuote({
        product, tiers, policy, rules, quantity, priorQuotes,
        closures, now: ports.now(),
      });
      if (q.ok) quote = q.value;
      // A quantity the customer never named is never refused to them: without
      // a price at it, the turn goes on as it did before RT, with no quote.
      else if (decision.quantity) quoteRefusal = q.error;
    }
  }

  /**
   * B8 (jury fix) — SEVERAL PRODUCTS, PRICED AS ONE ORDER. The analyser heard two or more different products of the
   * catalogue together, each with its quantity; every one that retrieval found is priced by the same engine (its
   * minimum, floor, rules and history as for one product, at the quantity heard or its smallest), and the lines and
   * their sum go to the writer together. Any line that cannot be priced, or a second currency, and there is no basket:
   * the turn goes on as for one product. A business whose prices go to the owner is quoted nothing (K5).
   */
  let basket: Basket | null = null;
  const asked = (analysis?.orderLines ?? []).filter((l, i, all) => all.findIndex((x) => x.productId === l.productId) === i);
  if (asked.length >= 2 && !selling.pricesToOwner && asked.every((l) => [...retrieved, ...alsoNamed].some((r) => r.productId === l.productId))) {
    const [rules, closures] = await Promise.all([tenant.catalog.negotiationRules(), tenant.catalog.factoryClosures()]);
    const priced: { name: string; quote: Quote }[] = [];
    for (const l of asked.slice(0, BASKET_MAX_LINES)) {
      const p = await tenant.catalog.product(l.productId);
      if (!p) break;
      const [tiers, policy] = await Promise.all([tenant.catalog.priceTiers(p.id), tenant.catalog.pricingPolicy(p.id)]);
      const q = computeQuote({
        product: p, tiers, policy, rules, quantity: l.quantity ?? startingQuantity(p, tiers),
        priorQuotes: await tenant.audit.priorQuotesForClient(state.clientId, p.id), closures, now: ports.now(),
      });
      if (!q.ok) break;
      priced.push({ name: p.name, quote: q.value });
    }
    basket = priced.length === asked.slice(0, BASKET_MAX_LINES).length ? buildBasket(priced) : null;
  }

  // ── New state (what commitTurn will persist). ──────────────────────────────
  //
  // 0080 — THE PENDING QUESTION IS WHAT THE CUSTOMER WAS ACTUALLY ASKED. A
  // question this turn's reply asks is not pending yet: the reply may be a
  // draft the owner never sends. It travels with the reply (`asks`) and is set
  // when the message leaves (the send path). What this turn keeps is only a
  // question already asked that is still the one being asked; anything else
  // it clears, because the customer has written since.
  const stateAfter = (d: TurnDecision): ConversationState => ({
    ...state,
    phase: d.nextPhase,
    turnCount: state.turnCount + 1,
    scores: d.scores,
    product: d.product,
    quantity: d.quantity,
    contact: { email: d.email },
    pendingQuestion: d.pendingQuestion !== null && d.pendingQuestion === state.pendingQuestion
      ? state.pendingQuestion : null,
    assignedTo:
      d.action.kind === 'handoff' && !d.action.notifyOnly
        ? (UNCLAIMED_AGENT as ConversationState['assignedTo'])
        : state.assignedTo,
    // 0229 — a 'do' step done by a written reply moves the conversation on; a hand-off step, a turn that hands off for
    // any other reason, or steps that ran out end the procedure; a gated turn (a bare yes, an injection) keeps its place.
    procedure: gated ? (state.procedure ?? null)
      : procedureNow && procedureNow.step.kind === 'do' && d.action.kind === 'generate_reply'
        ? { id: procedureNow.procedure.id, step: procedureNow.last }
        : procedureWaiting && d.action.kind === 'generate_reply'
          ? { id: procedureWaiting.procedure.id, step: procedureWaiting.before }
          : null,
  });
  let newState = stateAfter(decision);

  // ── The reply. Commitments are templates; prose is the model, guarded. ─────
  let reply: string | null = null;
  let replyDeterministic = false;
  // N1 — set beside every place that decides the words, so the label cannot
  // drift from the branch that produced them. `model` until something else did.
  let answerPath: AnswerPath = 'model';
  /** B12 — "where is my order?" with no order on record, or a stage too old to tell: a person answers. */
  let orderStatusUnknown = false;
  /** 5.5 — whether a Shopify order lookup made this reply. */
  let orderLookup: TurnResult['orderLookup'] = null;
  /** The product the taught-answer search ran under, for `analyserWasAvoidable`. */
  let productSearchedUnder: string | null = null;
  let guardViolations = 0;
  /** M37.5 — which forbidden terms stopped a draft, so the owner is told WHICH. */
  let forbiddenHits: readonly { readonly term: string; readonly source: 'floor' | 'owner' }[] = [];
  /** Why the identity guard stopped a reply, if it did. Owner-visible. */
  let identityViolation: IdentityViolation | null = null;
  /** B3 — prices in the taught answer that the price list does not hold today. */
  let taughtPriceStale: readonly StaleFigure[] = [];
  let genderedAddress: string | null = null;
  /** What the last attempt got wrong, so the next one is told which rule. */
  let lastViolation: 'gendered_address' | 'unkept_promise' | null = null;
  let replyModel: string | null = null;
  let unkeptPromise: string | null = null;
  /** Rule 6 — the writer's last attempt still addressed the buyer in a gender: a person answers (below). */
  let addressHandOver = false;
  /** G8 — the same, found in her own text rather than in what the employee wrote. */
  const forbiddenInHerText: ForbiddenInHerText[] = [];
  /** G8 — both generated attempts failed a guard; the reply is a stand-in. */
  let guardsFailedTwice = false;
  let confirmBlockedReasons: readonly string[] = [];
  /** 0075 — the words of a reply, or of an attempt at one, that promised the buyer a deletion. */
  let deletionPromiseWithheld: string | null = null;
  let writerGaveNothing = false;
  let knowledge: readonly KnowledgeSnippet[] = [];
  let knowledgeUsed: readonly string[] = [];
  let catalogue: readonly string[] = [];

  /**
   * 0135 — THE BUYER SAID STOP, in this turn's words (core/safety/optOut.ts).
   * Recorded by commitTurn whatever happens here; answered with one fixed line,
   * then nothing — whoever holds the conversation. Never when a deletion was
   * asked too: that hand-off says nothing (0075), and the stop is still recorded.
   *
   * D3 (the owner, 2026-10-11) — except "remove me from your list": its
   * deletion words only take the buyer off a list (`asksOnlyOffAList`), so it
   * gets the stop's line. The deletion is still written down and the owner
   * still told. A request that names their data, or one still waiting from an
   * earlier message, keeps the silence.
   */
  const optingOut = textOnlySignals.some((s) => s.kind === 'opted_out');
  const offAList = optingOut && asksOnlyOffAList(req.text) && !historicEarly.some((s) => s.kind === 'deletion_requested');
  const answersStop = optingOut && (offAList || !signals.some((s) => s.kind === 'deletion_requested'));
  let notice: Notice | null = null;

  /**
   * Rule 176 (0281) — A MESSAGE NOT ABOUT THE BUSINESS. The analyser said what this one is about; a reply that would
   * have been written instead steers back to what the shop sells (the first in a row) or closes politely (the second,
   * or the first abusive one), with no price, product fact, order, taught or kept answer in it. A message about the
   * business puts the strikes back to 0; a turn with no analysis, or one that is not a written reply, leaves them.
   */
  const strikesBefore = state.offTopicStrikes ?? 0;
  // Two readings must agree before a customer is steered away: off topic or a prank only when the analyser's intent is
  // out_of_scope or unclear too. A how-to or a translation of the shop's own label read as off topic once in ~60 on the
  // live model, always with a business intent beside it (#608). Abuse needs no second reading.
  const topicHeard = (analysis?.topic === 'off_topic' || analysis?.topic === 'prank')
    && analysis.intent.primary !== 'out_of_scope' && analysis.intent.primary !== 'unclear' ? 'business' : analysis?.topic;
  const reading = steerFor(topicHeard, strikesBefore);
  // A question about their order is the business's, whatever the analyser read: it is answered as ever.
  const aboutAnOrder = asksOrderStatus(req.text) || readOrderAsk(req.text) !== null;
  const steer = analysis !== null && decision.action.kind === 'generate_reply' && !aboutAnOrder ? reading.steer : null;
  const strikesAfter = analysis === null || (reading.steer !== null && steer === null) ? strikesBefore : reading.strikes;
  if (steer !== null) {
    quote = null;
    quoteInputs = null;
    quoteRefusal = null;
    basket = null;
    bankWhyNot.add('off_topic');
  }

  switch (decision.action.kind) {
    case 'silent': {
      // A person holds the conversation: the assistant says nothing — except
      // the one line that answers a stop, which nothing else will. Not in a
      // language whose disclosure nobody signed (blocker 1): the person answers
      // the stop as well; the stop itself is recorded all the same.
      const stopLine = answersStop && !languageUnreviewed;
      reply = stopLine ? OPT_OUT_REPLIES[sayIn] : null;
      if (stopLine) notice = 'opt_out';
      replyDeterministic = true;
      answerPath = stopLine ? 'canned' : 'silent';
      break;
    }

    case 'canned_reply':
      reply = decision.action.reply;
      replyDeterministic = true;
      // A bare yes/no to her own question never reached a model at all.
      answerPath = detectFastPath(req.text, state).matched ? 'fast_path' : 'canned';
      break;

    case 'handoff':
      replyDeterministic = true;
      // 0075 — a buyer who asked for their data to be deleted is answered by a
      // PERSON, and nothing is said first: not the fixed "one of our
      // specialists will follow up", not a receipt. The owner's decision
      // (2026-09-27) — anything said here could be read as a promise about the
      // buyer's data that only a person can make. Any unresolved request
      // counts, not only this turn's.
      //
      // 0077 — nor when nobody could tell what the message asked (the
      // analyser's answer could not be read): the same silence as an unheard
      // voice note or an unreadable file. A person reads it and answers.
      //
      // Blocker 1 (0153) — nor in a language whose disclosure nobody signed: the
      // hand-off sentence and the stop line are the assistant speaking, in a
      // language whose sentence saying so was never read. The person answers.
      // B4 (jury fix) — `not_answered` is no longer silent: nobody could answer, so the customer is told a person will,
      // and when (the hand-off sentence below). A deletion request (the owner's choice, rule 18) and an unread
      // language stay silent.
      // An unreadable answer to "does this ask to delete their data?" may be one: silent, as rule 18 has it.
      if (signals.some((s) => (s.kind === 'deletion_requested' && !offAList)
        || (s.kind === 'not_answered' && analysis?.wantsDeletion === null)
        || s.kind === 'language_not_reviewed')) {
        reply = null;
        answerPath = 'silent';
      } else if (answersStop) {
        // 0135 — a stop is answered with its own line, not "someone will reply".
        reply = OPT_OUT_REPLIES[sayIn];
        notice = 'opt_out';
        answerPath = 'handoff';
      } else if (signals.some((s) => s.kind === 'maybe_confirmation')) {
        // 2026-10-14 — a yes the list did not know: the order's own line ("a colleague will review this order with
        // you"), never the price again. The owner confirms it, or answers.
        reply = orderBlockedReply(['conversation_handed_off'], null, sayIn);
        notice = 'handoff';
        answerPath = 'handoff';
        // No price was said, so none is recorded as told (G7b counts what a buyer was given).
        quote = null;
        quoteInputs = null;
        quoteRefusal = null;
      } else {
        reply = await handoffSay();
        // Fix 1 (2026-10-10) — marked, so it reaches the buyer the hand-off just
        // gave to a person: before, the gate refused it as `handed_off`.
        notice = 'handoff';
        answerPath = 'handoff';
      }
      break;

    case 'confirm_order': {
      // G6 — HER terms, or none. This was the literal "30% deposit, 70%
      // before shipment", stamped on every order she never set terms for.
      const terms = await tenant.catalog.tradeTerms();
      const confirmable = toConfirmableOrder({
        state: newState,
        product,
        quote,
        paymentTerms: terms?.paymentTerms ?? null,
        incoterm: terms?.incoterm ?? null,
      });
      answerPath = 'order_flow';
      if (confirmable.ok) {
        // Reply text is finalized in commitTurn once the order reference exists.
        reply = null;
        replyDeterministic = true;
      } else {
        confirmBlockedReasons = confirmable.error;
        reply = orderBlockedReply(confirmable.error, quote, sayIn);
        replyDeterministic = true;
      }
      break;
    }

    case 'generate_reply': {
      // Jury fix D7c (0252) — with what is true of the product this turn is about, and of no other.
      const claimsPolicy = await tenant.catalog.claimsPolicy(decision.product?.productId ?? null);
      const forbiddenTerms = await tenant.catalog.forbiddenTerms();
      // PC (2026-10-04, the owner's decision) — her own products' names and
      // her own codes, read once for the turn: their exact words are set aside
      // by the numeral guard at every one of its five places below; their
      // figures are never sourced values (core/safety/numerals.ts).
      catalogue = catalogueWords(await productWords());
      const refusalCtx = quoteRefusal ? quoteRefusalContext(quoteRefusal) : null;
      const replyLanguage =
        analysis?.language.replyIn ?? state.preferredLanguage ?? 'en';
      const nextQuestion =
        analysis?.intent.nextLogicalQuestion ?? refusalCtx?.note ?? null;

      // ── M13: enrich AFTER product identification, BEFORE reply generation.
      // Retrieve taught facts for the identified product + business-level. The
      // numeral guard's allow-set gains numbers ONLY from the identified
      // product's rows (decision 1) — business-level facts inform prose, never
      // license a number. Certifications are absent here (they gate via claims).
      const identifiedProductId = decision.product?.productId ?? null;
      productSearchedUnder = identifiedProductId;
      // B2 (0268) — with the message's meaning, made once for the product search above: a fact is found by what it
      // means too ("do you deliver to Lyon?" finds "Shipping: all of France").
      // Rule 176 — a message not about the business is answered from no fact at all.
      knowledge = steer !== null ? [] : await tenant.knowledge.retrieve({
        query: modelText, productId: identifiedProductId, k: 6, meaning: (await retriever.meaningOf?.(modelText)) ?? null,
      });
      // Rule 193 — the facts she approved from the page the customer is on, after what the search found: they inform
      // the reply ("this" may be the page's subject) and never answer alone (marked as found by meaning, relevance 0).
      if (page && steer === null) {
        const have = new Set(knowledge.map((s) => s.id));
        knowledge = [...knowledge, ...page.facts.filter((f) => !have.has(f.id)).map((f) => ({
          id: f.id, productId: null, kind: f.kind as KnowledgeSnippet['kind'], label: f.label, content: f.content,
          source: f.source as KnowledgeSnippet['source'], relevance: 0, via: 'semantic' as const,
        }))];
      }
      searchSpend();
      const knowledgeNumbers = identifiedProductId === null ? [] : knowledge
        .filter((s) => s.productId === identifiedProductId)
        .flatMap((s) => extractNumerals(`${s.label} ${s.content}`).map((n) => n.value));
      // Rule 164 (the owner, 2026-12-11, on a card: "Yes, from facts it found") — amends decision 1 above. A shop-wide
      // fact the owner taught or corrected, found for THIS message, licenses its own figures: "shipping is 4.90 USD
      // under 50 USD", "returns within 30 days". Each in the sense it has there: a money figure as money, any other
      // figure ("30 days", "3 to 5") only where the reply does not put it in a money position, so "30 days" never
      // becomes "$30". A seeded row licenses nothing, and product prices still come from the quote alone.
      // Money is what the fact's own words make money: "$4.90", "4.90 USD" (a code beside it), "free over 50".
      const shopFacts = knowledge.filter((s) => s.productId === null && s.source !== 'system_seed')
        .flatMap((s) => { const t = `${s.label} ${s.content}`;
          return extractNumerals(t).map((n) => ({ value: n.value, money: n.commercial || (!!n.at && currencyBeside(asciiDigits(t), n.at) !== null) })); });
      const shopFactMoney = shopFacts.filter((n) => n.money).map((n) => n.value);
      const shopFactPlain = shopFacts.filter((n) => !n.money).map((n) => n.value);
      // VAR (0111) — the identified product's options, whole: "in M, in
      // black?" is answered from them, not from whatever text retrieval found.
      // Their figures (a size 42, a 250 ml) are hers, sourced like her facts.
      const options = identifiedProductId === null ? [] : await tenant.catalog.productOptions(identifiedProductId);
      const optionNumbers = options.flatMap((o) => extractNumerals(`${o.name} ${o.values.join(', ')}`).map((n) => n.value));
      /**
       * M45 — "can you send a sample?"
       *
       * The sample price enters the allow-set ONLY from a row she wrote. If she
       * has stated no policy, `sampleAnswerContext` refuses, nothing is added,
       * and `guardNumerals` then makes it impossible for any reply to name a
       * sample price — the same mechanic as M44's blocked lead time. There is
       * no fallback policy and no "usually free" to fall back to.
       *
       * The detection is deterministic (`asksForSample`) because it decides
       * whether the OWNER sees a request in her inbox: a model deciding it
       * would make sample requests appear and disappear between two identical
       * messages.
       */
      const sampleCtx = sampleRequested
        ? sampleAnswerContext(await tenant.catalog.samplePolicy())
        : null;
      /**
       * G5 — a closure of hers withheld the date. M44 made the date
       * unstateable; this makes the REASON stateable, so the buyer is told why
       * no date came instead of only noticing that none did. Her label may
       * carry a year ("Spring Festival 2027"), and those digits are hers, so
       * they are sourced like her taught facts.
       */
      const closureCtx = quote?.leadTimeBlocked
        ? { note: closureNote(quote.leadTimeBlocked),
            allow: extractNumerals(quote.leadTimeBlocked.closure.label).map((n) => n.value) }
        : null;
      /**
       * A5.3 — who is speaking, and for which business. Tone and focus only.
       * The two NAMES are hers the way a closure's label is, so a digit inside
       * one ("Studio 54") is sourced and a sign-off cannot fail the guard. Her
       * note about how to sound is not: a number in it stays unsayable.
       */
      const speaker = await tenant.conversations.speaker(req.conversationId);
      const nameNumbers = speaker
        ? [speaker.name ?? '', speaker.business.name].flatMap((n) => extractNumerals(n).map((x) => x.value))
        : [];
      const numeralAllow = [
        ...(refusalCtx?.allow ?? []),
        ...knowledgeNumbers,
        ...shopFactMoney,
        ...optionNumbers,
        ...(sampleCtx?.ok ? sampleCtx.allow : []),
        ...(closureCtx?.allow ?? []),
        ...nameNumbers,
        // B8 — every line's quantity, unit price and line total, and the total.
        ...(basket ? basketFigures(basket) : []),
      ];

      /*
       * 5.5 — A SHOPIFY ORDER, ASKED ABOUT WITH ITS NUMBER AND ITS E-MAIL.
       *
       * Rules, no model: `readOrderAsk` finds ONE order number (`#…`) and at most one e-mail, never a phone. The port
       * decides the rest without a request to Shopify when it can ('off': the switch, the connection, a practice copy,
       * no e-mail typed and no e-mail channel sender). A lookup that does not verify — not found, a mismatch, a
       * redacted e-mail, several matches, too old for the store's scopes, five lookups this hour, Shopify failing —
       * is the same fixed sentence, so the reply never says which. Verified facts go to the writer as CONTEXT.order,
       * their figures sourced like her facts. Both wait for the owner (commitTurn, `order_facts`).
       */
      const orderAsk = ports.orderLookup ? readOrderAsk(req.text) : null;
      const looked = orderAsk ? await ports.orderLookup!.look({ conversationId: req.conversationId, ...orderAsk }) : null;
      let orderCtx: OrderContext | null = null;
      /** A fixed sentence through her forbidden words, as M46's is. Blocked, the stand-in, held for her. */
      const sayFixed = (sentence: string): void => {
        // Blocked, it is the stand-in, held for her (`guards_failed_twice`), and her card names the words that stopped it.
        const clean = guardForbidden({ reply: sentence, ownerTerms: forbiddenTerms });
        if (clean.ok) {
          reply = clean.value;
          answerPath = 'canned';
        } else {
          forbiddenHits = clean.error.terms;
          guardsFailedTwice = true;
          reply = SAFE_REPLIES[sayIn];
          answerPath = 'stand_in';
        }
        replyDeterministic = true;
      };
      /** Rule 179 — the store's orders can be looked up here (asked only when it decides what is said). */
      const storeReady = async (): Promise<boolean> => ports.orderLookup?.ready ? ports.orderLookup.ready(req.conversationId) : false;
      if (looked?.kind === 'refused') {
        sayFixed(ORDER_LOOKUP_REFUSAL);
        orderLookup = 'refused';
        break;
      }
      // Rule 179 — a number with no e-mail typed now or earlier in this chat: the e-mail is asked for, not guessed.
      if (orderAsk && orderAsk.email === null && looked?.kind === 'off' && await storeReady()) {
        sayFixed(ORDER_ASK_EMAIL[sayIn]);
        break;
      }
      if (looked?.kind === 'verified') {
        orderCtx = looked.order;
        orderLookup = 'verified';
        numeralAllow.push(...orderFactNumbers(orderCtx));
      }

      /**
       * M46 — "where is my order?"
       *
       * Answered from the ROW, deterministically, before any model is asked.
       * The sentence names the state and the day SHE set it, and stops: an
       * estimate assembled from a state and a lead time is a delivery promise
       * made by arithmetic, and the buyer holds HER to it.
       *
       * This is the only path that can answer the question, which is what
       * makes "she never estimates a date" a property of the code rather than
       * an instruction in a prompt.
       */
      if (orderCtx === null && asksOrderStatus(req.text)) {
        // G4 — by buyer: his order was confirmed in a conversation that
        // closed, and this question is in a new one.
        const order = await tenant.orders.latestForClient(state.clientId);
        /*
         * B12 (jury fix, 0256) — ANSWERED FROM A STAGE THAT IS STILL TRUE, OR BY A PERSON. With no order of this
         * customer's on record (and no store order verified above), or a stage last set more days ago than the
         * business allows (`businesses.order_stale_days`, 7 by default, set on Promises), nothing on record can
         * answer it: the turn becomes a hand-off below (`order_status_unknown`), and no model is asked.
         */
        const fresh = order !== null && !orderStageStale(order.update.at, ports.now(), await tenant.orderStaleDays());
        // Rule 179 — nothing on record, and the store's orders can be looked up: the customer is asked for the order
        // number and its e-mail, which they have, rather than handed to a person for what they can check themselves.
        if (order === null && orderAsk === null && await storeReady()) {
          sayFixed(ORDER_ASK[sayIn]);
          break;
        }
        if (!fresh) {
          orderStatusUnknown = true;
          break;
        }
        if (order) {
          const zone = await tenant.zone();
          const said = orderStatusReply({
            reference: order.reference,
            update: order.update,
            // The workspace's own zone, so "as of the 3rd" means its 3rd; B12 — in the customer's language.
            formatDate: (d) => orderStatusDate(sayIn, d, zone),
            language: sayIn,
          });
          const clean = guardForbidden({ reply: said.reply, ownerTerms: forbiddenTerms });
          const guarded = clean.ok
            ? guardNumerals({ reply: clean.value, quote, state: newState, clientText: req.text, allow: said.allow, catalogue })
            : null;
          // G8 — her order, her rule: tagged, and not the employee's failure.
          if (!clean.ok && clean.error.kind === 'forbidden_word') {
            forbiddenInHerText.push(...clean.error.terms.map((x) => ({ ...x, path: 'order_status' as const })));
          }
          if (guarded?.ok) {
            reply = guarded.value;
            replyDeterministic = true;
            answerPath = 'order_status';
            break;
          }
        }
        // No order, or a guard refused it: fall through. Nothing here invents
        // an answer to a question about an order that does not exist.
      }

      // Deterministic answer path: a strong FAQ / buyer_answer match ships the
      // owner's authored answer (claims-guarded — an unauthorised cert in the
      // answer still cannot pass), no LLM, no tokens. This is what makes the
      // teach→answer→correct loop deterministic and provable in the sandbox.
      // 5.5 — verified order facts are answered by the writer, never by a taught answer that cannot hold them.
      // B2 — a fact found by its meaning alone never answers by itself: its closeness is another scale, and a taught
      // answer sent unchecked must have been found by the customer's own words.
      // Rule 161 — and only in its own language: taught in English, it is the writer's to say to a customer writing French.
      const faq = orderCtx ? undefined : knowledge.find((s) => ANSWER_KINDS.has(s.kind) && s.via !== 'semantic' && s.relevance >= FAQ_ANSWER_MIN_RELEVANCE
        && sameLanguageOrUnknown(s.content, gateLang));
      // Rule 161 — the answer the customer's own words found, held back only for its language: the writer says it in
      // theirs, and its figures are as sourced as they were when it went word for word (`answerAllow` below).
      const otherTongue = orderCtx || faq ? undefined : knowledge.find((s) => ANSWER_KINDS.has(s.kind) && s.via !== 'semantic'
        && s.relevance >= FAQ_ANSWER_MIN_RELEVANCE && !sameLanguageOrUnknown(s.content, gateLang));
      if (otherTongue) numeralAllow.push(...extractNumerals(otherTongue.content).map((n) => n.value));
      if (faq) {
        const answerAllow = [...numeralAllow, ...extractNumerals(faq.content).map((n) => n.value)];
        const claimed = guardClaims({ reply: faq.content, policy: claimsPolicy });
        // A TAUGHT answer is not exempt: the owner may have typed something in
        // her catalogue that she later forbade, and shipping it verbatim
        // because "she wrote it" is how the floor gets bypassed.
        const wordSafe = claimed.ok
          ? guardForbidden({ reply: claimed.value, ownerTerms: forbiddenTerms }) : claimed;
        const guarded = wordSafe.ok
          ? guardNumerals({ reply: wordSafe.value, quote, state: newState, clientText: req.text, allow: answerAllow, catalogue })
          : null;
        // G8 — her taught answer uses a word she forbade: tagged, shown to her,
        // not counted against the employee (who did not write it).
        if (!wordSafe.ok && wordSafe.error.kind === 'forbidden_word') {
          forbiddenInHerText.push(...wordSafe.error.terms.map((x) => ({ ...x, path: 'taught_answer' as const })));
        }
        // G4b (2026-10-10) — and a buyer who asked what they are talking to is
        // not answered with it alone: the writer answers both, guarded.
        if (guarded?.ok && guardIdentity({ reply: guarded.value, buyerText: req.text }).ok) {
          reply = guarded.value;
          replyDeterministic = true;
          answerPath = 'taught_answer';
          knowledgeUsed = [faq.id];
          // B3 (jury fix) — a price in it must be on the price list today (or this turn's quote): otherwise it is a
          // draft for her, with the figure named, whatever her autonomy says (hold.ts).
          const live = [...await tenant.catalog.livePrices(), ...(quote ? [quote.unitPrice, quote.total] : [])];
          taughtPriceStale = stalePrices(faq.content, live);
        }
        // guards failed → fall through to the (also guarded) generative path;
        // the raw answer never ships.
      }

      /*
       * Rule 153 (0272) — THE ANSWER BANK. Asked again, a reply kept from before is said again without the writer:
       * the same language, product, stage and first-message-or-not, a question that means the same (its words, or its
       * meaning and then its words: `askedTheSame`), and only about what is not worked out afresh each time (no price,
       * order, sample, closure, procedure step or several products). Every guard reads it as it reads the writer's
       * words, and every figure in it must be one this turn allows today. With every provider down it is the only
       * answer the writer's place can have; without one, the turn fails as it always did.
       */
      if (tenant.bank !== undefined) {
        if (gateLang === UNDETERMINED) bankWhyNot.add('language_unknown');
        if (asksAboutBeingAi(req.text)) bankWhyNot.add('identity');
        if (orderCtx !== null) bankWhyNot.add('order');
        if (basket !== null) bankWhyNot.add('several_products');
        if (quoteRefusal !== null) bankWhyNot.add('price_refused');
        if (procedureNow && procedureNow.step.kind === 'do') bankWhyNot.add('procedure');
        const key = questionKey(req.text);
        bankFrame = key ? {
          key, language: gateLang === UNDETERMINED ? UNDETERMINED : languageHead(gateLang),
          productId: decision.product?.productId ?? null, phase: state.phase,
          first: (await history()).length === 0, priced: quote !== null,
          meaning: offline ? null : (await retriever.meaningOf?.(modelText)) ?? null,
        } : null;
      }
      if (reply === null && bankFrame && bankWhyNot.size === 0) {
        const kept = await tenant.bank!.find({ ...bankFrame, meaningMin: BANK_MEANING_MIN, wordsMin: BANK_WORDS_MIN });
        const said = kept && askedTheSame(req.text, kept.question, kept.answer) ? kept.answer : null;
        const numerals = said === null ? null
          : guardNumerals({ reply: said, quote, state: newState, clientText: req.text, allow: numeralAllow, allowPlain: shopFactPlain, catalogue });
        const claimed = numerals?.ok ? guardClaims({ reply: numerals.value, policy: claimsPolicy }) : null;
        const clean = claimed?.ok ? guardForbidden({ reply: claimed.value, ownerTerms: forbiddenTerms }) : null;
        if (kept && clean?.ok && addressesInGender(clean.value) === null && promisesWhatNothingKeeps(clean.value) === null
            && guardIdentity({ reply: clean.value, buyerText: req.text }).ok
            && stalePrices(clean.value, [...await tenant.catalog.livePrices(), ...(quote ? [quote.unitPrice, quote.total] : [])]).length === 0) {
          reply = addressPolitely(clean.value, catalogue);
          replyDeterministic = true;
          answerPath = 'banked';
          bankUsed = kept.id;
        }
      }
      /*
       * Rule 159 (0274) — EVERY PROVIDER DOWN, AND A MESSAGE THAT IS NOTHING BUT A MOMENT NEEDING NO FACT ("hi",
       * "thanks!", "are you there?", "I'll think about it"): the vault's own words for it, in the customer's language,
       * through the same guards as a kept answer. Anything else still throws, and the queue's retries and hand-over run.
       */
      if (reply === null && offline && gateLang !== UNDETERMINED && orderCtx === null && basket === null && quoteRefusal === null
          && !(procedureNow && procedureNow.step.kind === 'do') && !asksAboutBeingAi(req.text)) {
        const v = knowHowSay(req.text, gateLang);
        const clean = v === null ? null : guardForbidden({ reply: v.text, ownerTerms: forbiddenTerms });
        if (v && clean?.ok && addressesInGender(clean.value) === null && promisesWhatNothingKeeps(clean.value) === null
            && guardIdentity({ reply: clean.value, buyerText: req.text }).ok) {
          reply = clean.value;
          replyDeterministic = true;
          answerPath = 'know_how';
          knowHowSaid = v.entry.id;
        }
      }
      if (reply === null && offline) throw offline.error;
      // Rule 159 — the vault's guidance for the writer: how a good seller handles this moment, never a fact.
      const guidance = reply === null && steer === null ? knowHowFor(req.text, gateLang) : [];
      knowHowGuided = guidance.map((e) => e.id);

      const tw = Date.now();
      // B1 — read once (shared with the analyser's read); only when the writer is about to be asked.
      const earlierSaid = reply === null ? await history() : [];
      for (let attempt = 0; attempt < 2 && reply === null; attempt++) {
        const w = await replyWriter.write({
          state: newState,
          text: modelText,
          quote,
          replyLanguage,
          nextQuestion: steer === null ? nextQuestion : null,
          retryAfterViolation: attempt > 0,
          ...(lastViolation ? { violation: lastViolation } : {}),
          knowledge,
          ...(options.length ? { options } : {}),
          // Absent when she has stated nothing: the model is told nothing to
          // work from rather than being asked to be careful about samples.
          ...(sampleCtx?.ok ? { sampleNote: sampleCtx.note } : {}),
          ...(closureCtx ? { closureNote: closureCtx.note } : {}),
          ...(speaker ? { speaker } : {}),
          // RT — a price-first business: the writer gives the price as soon as the product is known.
          ...(priceFirst ? { priceFirst: true } : {}),
          // 0229 — the owner's step for this turn.
          ...(procedureNow && procedureNow.step.kind === 'do' ? { procedure: procedureContext(procedureNow) } : {}),
          // 5.5 — the verified order's facts. Absent when no lookup verified one: the prompt is then today's, byte for byte.
          ...(orderCtx ? { order: orderCtx } : {}),
          // B8 — several products priced as one order. Absent for one product: the prompt is then today's, byte for byte.
          ...(basket ? { basket: basketContext(basket) } : {}),
          // B1 (jury fix) — the writer reads the conversation the analyser read, and knows whether to say hello.
          recentMessages: earlierSaid,
          firstMessage: earlierSaid.length === 0,
          // Rule 159 — absent when the vault has nothing for this message: the prompt is then today's, byte for byte.
          ...(guidance.length ? { knowHow: guidance.map((e) => ({ title: e.title, principle: e.principle, do: e.do, dont: e.dont })) } : {}),
          // Rule 176 — not about the business: steer back, or close. Absent otherwise: the prompt is today's, byte for byte.
          ...(steer !== null ? { steer } : {}),
        });
        usage.llmCalls++;
        usage.inputTokens += w.usage.inputTokens;
        usage.outputTokens += w.usage.outputTokens;
        usage.cachedInputTokens += w.usage.cachedInputTokens ?? 0;
        promptVersion = promptVersion ?? w.promptVersion;
        replyModel = w.modelId;
        // No words to send, or our own JSON still in them: below the switch this
        // is a person's. No second attempt and no stand-in pretends otherwise.
        if (w.reply === null || carriesOurJson(w.reply)) {
          if (w.reply) bankRefused.push({ text: w.reply, why: 'unreadable' });
          writerGaveNothing = true;
          break;
        }
        // 0075 — the writer read this as a request to delete the buyer's data
        // and promised it. Whatever else the attempt got wrong, that reading
        // decides the turn: no second attempt and no stand-in — layer 2, below
        // the switch, hands it to a person with nothing said.
        deletionPromiseWithheld = promisesDeletion(w.reply);
        if (deletionPromiseWithheld !== null) { bankRefused.push({ text: w.reply, why: 'deletion_promise' }); break; }
        const guarded = guardNumerals({
          reply: w.reply,
          quote,
          state: newState,
          clientText: req.text,
          // M13: the identified product's taught numbers are sourced, like the quote's.
          allow: numeralAllow,
          allowPlain: shopFactPlain,
          catalogue,
        });
        if (!guarded.ok) { guardViolations++; lastViolation = null; bankRefused.push({ text: w.reply, why: 'numerals' }); continue; }
        // The claims guard runs beside the numeral guard: numeral-free
        // commitments ("CE certified", "we ship DDP") are exactly as binding
        // as prices, and default-deny against claims_policy. (Priority 4)
        const claimed = guardClaims({ reply: guarded.value, policy: claimsPolicy });
        if (!claimed.ok) { guardViolations++; lastViolation = null; bankRefused.push({ text: w.reply, why: 'claims' }); continue; }
        // M37.5 — and the words she has forbidden. Runs beside the other two
        // guards, in the same retry loop, for the same reason: a regeneration
        // is cheap and an insult in writing is not.
        const clean = guardForbidden({ reply: claimed.value, ownerTerms: forbiddenTerms });
        if (!clean.ok) {
          guardViolations++;
          forbiddenHits = clean.error.terms;
          lastViolation = null;
          bankRefused.push({ text: w.reply, why: 'forbidden_words' });
          continue;
        }
        // Rule 6 (2026-10-14) — and nobody is addressed as a man or a woman:
        // «هل تبحث…» decided a buyer's gender nobody knew. The same retry, the
        // same end twice (held for a person); the next attempt is told why.
        const addressed = addressesInGender(clean.value);
        if (addressed !== null) {
          guardViolations++;
          genderedAddress = addressed;
          lastViolation = 'gendered_address';
          bankRefused.push({ text: w.reply, why: 'gendered_address' });
          continue;
        }
        // The owner, 2026-11-05 — no promise the code does not keep ("I'll check", "the team can reply"). The same retry;
        // a second miss is held for the owner, with the stand-in below.
        const promised = promisesWhatNothingKeeps(clean.value);
        if (promised !== null) {
          guardViolations++;
          unkeptPromise = promised;
          lastViolation = 'unkept_promise';
          bankRefused.push({ text: w.reply, why: 'unkept_promise' });
          continue;
        }
        // 5.5 — a fulfilment is not a delivery: "delivered" only where Shopify recorded a delivery time.
        if (orderCtx && !orderCtx.shipments.some((s) => s.delivered_on) && saysDelivered(clean.value)) {
          guardViolations++;
          lastViolation = null;
          bankRefused.push({ text: w.reply, why: 'not_delivered' });
          continue;
        }
        lastViolation = null;
        // SHE MAY NOT CLAIM TO BE HUMAN. `prompts/response.txt` tells the
        // writer never to deny being an AI; this is the same rule where it
        // cannot be talked out of. Last in the chain, so it reads the text
        // exactly as it would have left — a denial the numeral guard rewrote
        // into existence is still a denial.
        //
        // Failing here spends a retry like any other guard, and twice means
        // the turn is HELD for a person (`guardsFailedTwice` below). That is
        // the right end: a buyer who asked what they are talking to, twice
        // answered wrongly, should be answered by somebody.
        const honest = guardIdentity({ reply: clean.value, buyerText: req.text });
        if (!honest.ok) {
          guardViolations++;
          identityViolation = honest.error;
          bankRefused.push({ text: w.reply, why: 'identity' });
          continue;
        }
        // The owner's rule: a customer is 您. No model call and no retry: the writer's own 你 becomes 您 here.
        reply = addressPolitely(clean.value, catalogue);
        // G5 (2026-10-10) — this attempt said what it is: an earlier attempt's
        // failure no longer stands, so the turn is not held for it and its
        // draft is not locked as "replaced by the disclosure".
        identityViolation = null;
        knowledgeUsed = knowledge.map((s) => s.id);   // facts provided to this reply
      }
      // Rule 153 — the writer's reply as it came through every guard, for the bank (commitTurn keeps it).
      if (answerPath === 'model' && reply !== null) {
        bankWritten = reply;
        const wroteIn = analysis?.language.replyIn ?? null;
        if (wroteIn !== null && bankFrame && languageHead(wroteIn) !== bankFrame.language) bankWhyNot.add('language_unknown');
      }
      if (writerGaveNothing) {
        // Handed to a person below, whatever an earlier attempt tripped.
        reply = null;
      } else if (reply === null && deletionPromiseWithheld === null && lastViolation === 'gendered_address') {
        // Rule 6 (2026-10-14, the owner) — the last attempt still addressed the buyer as a man or a woman. Not a
        // draft held for the owner, which the buyer would wait on in silence: "a buyer who gets nothing is not a
        // pass". The conversation goes to a person and the buyer hears that it has (`address_unwritten`, below).
        addressHandOver = true;
      } else if (reply === null && deletionPromiseWithheld === null) {
        // Two violations: the model does not get a third chance to invent a
        // number. Deterministic stand-in, sourced figures only — and G8:
        //
        //  · GUARDED like everything else. It used to go out unchecked, so the
        //    analyser's question (model text) reached the buyer unguarded.
        //  · Never an internal note. `nextQuestion` falls back to the refusal
        //    context, which is guidance TO the writer ("Do not state a new
        //    price."); the stand-in takes only the analyser's question.
        //  · If even that fails, one fixed sentence with nothing to guard.
        //  · And the turn is held for her (hold.ts): "it comes to you instead"
        //    is what her forbidden-words page promises.
        guardsFailedTwice = true;
        // Rule 163 (2026-12-11) — the price stands in only for a price: "is the sunscreen mineral?" answered "$22.00
        // USD each." was eleven of the graded hundred's misses. A customer who asked no price and named no quantity
        // gets the analyser's question or the fixed line instead, and the turn is held for the owner as before.
        const standInQuote = quote && (decision.quantity || asksPriceOrAvailability(req.text)) ? quote : null;
        const standIn = guardFallbackReply(standInQuote, analysis?.intent.nextLogicalQuestion ?? null, sayIn);
        const numeralsOk = guardNumerals({ reply: standIn, quote, state: newState, clientText: req.text, allow: numeralAllow, allowPlain: shopFactPlain, catalogue });
        // The analyser's question is model text too: it addresses nobody in a gender either.
        const passes = numeralsOk.ok
          && guardClaims({ reply: standIn, policy: claimsPolicy }).ok
          && guardForbidden({ reply: standIn, ownerTerms: forbiddenTerms }).ok
          && addressesInGender(standIn) === null;
        reply = passes ? standIn : SAFE_REPLIES[sayIn];
        replyDeterministic = true;
        answerPath = 'stand_in';
      }
      timings.replyMs = Date.now() - tw;
      break;
    }
  }

  /**
   * B12 (jury fix, 0256) — "where is my order?" with nothing fresh on record: re-decided as a hand-off with its own
   * reason, so the owner is told why, and the customer hears the hand-off sentence (which goes alone, B4).
   */
  if (orderStatusUnknown) {
    signals = [...signals.filter((s) => s.kind !== 'order_status_unknown'), { kind: 'order_status_unknown' }];
    decision = decideTurn({ state, text: req.text, analysis, extractedEmail: email, signals, quote: null, language: sayIn });
    newState = stateAfter(decision);
    reply = decision.action.kind === 'handoff' ? await handoffSay() : null;
    notice = reply === null ? null : 'handoff';
    replyDeterministic = true;
    answerPath = reply === null ? 'silent' : 'handoff';
    knowledgeUsed = [];
    quote = null;
    quoteInputs = null;
    quoteRefusal = null;
  }

  /**
   * 0075 · LAYER 2 — NO REPLY PROMISES A DELETION.
   *
   * Layer 1 (`deletion_requested`) read the buyer's words, and a buyer can ask
   * in words it does not know. So whatever produced this reply — the writer
   * (any attempt, above), a taught answer, a stand-in — if it promises or
   * claims that the buyer's data is or will be deleted, it is thrown away, and
   * the turn becomes the same silent hand-off: a person answers, the buyer is
   * told nothing. The decision is re-made by `decideTurn` from the signals with
   * the request added, so the handoff event, the owner's alert and "Needs you"
   * read one decision; and no quote is recorded as told to a buyer who was
   * told nothing.
   */
  if (deletionPromiseWithheld === null && reply !== null) deletionPromiseWithheld = promisesDeletion(reply);
  if (deletionPromiseWithheld !== null) {
    signals = [...signals.filter((s) => s.kind !== 'deletion_requested'), { kind: 'deletion_requested' }];
    decision = decideTurn({ state, text: req.text, analysis, extractedEmail: email, signals, quote: null, language: sayIn });
    newState = stateAfter(decision);
    reply = null;
    replyDeterministic = true;
    answerPath = 'silent';
    knowledgeUsed = [];
    quote = null;
    quoteInputs = null;
    quoteRefusal = null;
  }

  /**
   * NO WORDS, OR OUR OWN JSON IN THEM (2026-11-04). The writer refused, returned
   * nothing or was cut off, or what it returned still carries our fields after
   * the parser read it (src/core/safety/rawOutput.ts). Nobody answered, so the
   * customer is told nothing and a person is: the silent `not_answered` hand-off,
   * not a stock thank-you. Read on the finished reply too, whatever produced it.
   *
   * B4 (jury fix, 2026-12-07) — not silent any more: the customer gets the hand-off sentence, with when a person is
   * there (handoffWhen.ts). Still no stock thank-you and no words of the writer's.
   */
  if (reply !== null && carriesOurJson(reply)) writerGaveNothing = true;
  if (writerGaveNothing && deletionPromiseWithheld === null) {
    signals = [...signals.filter((s) => s.kind !== 'not_answered'), { kind: 'not_answered' }];
    decision = decideTurn({ state, text: req.text, analysis, extractedEmail: email, signals, quote: null, language: sayIn });
    newState = stateAfter(decision);
    reply = decision.action.kind === 'handoff' ? await handoffSay() : null;
    notice = reply === null ? null : 'handoff';
    replyDeterministic = true;
    answerPath = reply === null ? 'silent' : 'handoff';
    knowledgeUsed = [];
    quote = null;
    quoteInputs = null;
    quoteRefusal = null;
  }

  /**
   * RULE 6 — A REPLY THAT COULD NOT BE WRITTEN WITHOUT A GENDER IS A PERSON'S, AND THE BUYER IS TOLD SO.
   *
   * The writer was asked twice and both times addressed the buyer as a man or a woman (src/core/safety/address.ts).
   * The other guards hold such a turn as a draft for the owner; here the buyer would wait on it with nothing said
   * (the owner, 2026-10-14: "a buyer who gets nothing is not a pass"). So the turn is re-decided as a hand-off with
   * its own reason: the ordinary hand-off sentence — which addresses nobody in a gender — reaches the buyer, the
   * owner is alerted, and no quote is recorded as told.
   */
  if (addressHandOver && deletionPromiseWithheld === null && !writerGaveNothing) {
    signals = [...signals.filter((s) => s.kind !== 'address_unwritten'), { kind: 'address_unwritten' }];
    decision = decideTurn({ state, text: req.text, analysis, extractedEmail: email, signals, quote: null, language: sayIn });
    newState = stateAfter(decision);
    reply = await handoffSay();
    notice = 'handoff';
    replyDeterministic = true;
    answerPath = 'handoff';
    knowledgeUsed = [];
    quote = null;
    quoteInputs = null;
    quoteRefusal = null;
  }

  /**
   * K5 · LAYER 2 — NO REPLY STATES A PRICE WHERE PRICES GO TO THE OWNER.
   *
   * Layer 1 read the analysis; a customer can ask in words it reads as
   * something else, and the numeral guard passes a figure the customer wrote
   * ("is it $20?" — "yes, $20"). So whatever produced this reply, if it states
   * a price (`statesAPrice`), it is thrown away and the turn is re-decided as
   * the owner's: the same hand-off as layer 1, its ordinary sentence and all.
   */
  if (selling.pricesToOwner && reply !== null && deletionPromiseWithheld === null
      && decision.action.kind !== 'handoff' && statesAPrice(reply)) {
    signals = [...signals.filter((s) => s.kind !== 'price_to_owner'), { kind: 'price_to_owner' }];
    decision = decideTurn({ state, text: req.text, analysis, extractedEmail: email, signals, quote: null, language: sayIn });
    newState = stateAfter(decision);
    reply = decision.action.kind === 'handoff' ? await handoffSay() : null;
    notice = reply === null ? null : 'handoff';
    replyDeterministic = true;
    answerPath = 'handoff';
    knowledgeUsed = [];
    quote = null;
    quoteInputs = null;
    quoteRefusal = null;
  }

  const fingerprint: DecisionFingerprint = {
    phase: decision.nextPhase,
    productId: decision.product?.productId ?? null,
    productConfirmed: decision.product?.confirmedByClient ?? false,
    quantity: decision.quantity?.value ?? null,
    problemScore: decision.scores.problem,
    leadScore: decision.scores.lead,
    pendingQuestion: decision.pendingQuestion,
    phaseAction:
      decision.action.kind === 'confirm_order' && confirmBlockedReasons.length > 0
        ? 'maintain'
        : decision.action.kind === 'canned_reply' || decision.action.kind === 'generate_reply'
          ? decision.nextPhase !== state.phase ? 'advance' : 'maintain'
          : decision.action.kind,
    quote: quote && {
      unitPrice: quote.unitPrice,
      discountPct: quote.discountPct,
      total: quote.total,
    },
  };

  // G7a — her rules that hold a reply, over whatever this turn produced.
  // M34.5's heard quantity is one; her "ask me above this discount" line is
  // the other. Provenance defaults to typed, so every caller that predates
  // voice notes is unaffected.
  /**
   * G4b (2026-10-10) — A QUESTION IS ANSWERED, WHOEVER WROTE THE ANSWER.
   *
   * The identity guard ran on the writer's attempts only, so a buyer who asked
   * "are you a bot?" and was answered by the owner's taught answer, the order's
   * status line, a fast-path or another fixed reply was told nothing about
   * what was answering them. The same rule, on the reply as it stands: one
   * that does not say it is held for the owner, and in auto the disclosure
   * goes instead (commitTurn's `disclosureInstead`), exactly as when the
   * writer failed twice. Not the notices: a person answers the buyer who is
   * handed over, and the line that answers a stop says only that.
   */
  // A fixed reply has no second attempt: failing here is final, and holds like the writer failing twice.
  let identityHeld = false;
  if (reply !== null && notice === null && answerPath !== 'model' && identityViolation === null) {
    const honest = guardIdentity({ reply, buyerText: req.text });
    if (!honest.ok) { identityViolation = honest.error; identityHeld = true; }
  }

  const hold = holdReasonOf({
    provenance: req.provenance ?? 'typed', quote, turnText: req.text, guardsFailedTwice: guardsFailedTwice || identityHeld,
    // B3 — only while the taught answer is still the reply.
    taughtPriceStale: answerPath === 'taught_answer' && taughtPriceStale.length > 0,
    // B8 — a written reply about several products priced together waits for the owner.
    severalProducts: basket !== null && answerPath === 'model' && reply !== null,
    identity: identityViolation?.kind ?? null,
    // 0080 — an order this customer said yes to waits for the owner.
    orderWaiting: await tenant.orderProposals.waiting(req.conversationId),
  });

  /*
   * Rule 176 — what this turn leaves of the strikes, and the quiet a polite close starts: only while the close itself is
   * the reply (a hand-off that replaced it starts no quiet). Any other turn that ran ends a quiet that was over.
   */
  const closed = steer === 'close' && reply !== null && notice === null && analysis?.topic && analysis.topic !== 'business'
    ? { until: quietUntil(ports.now()), why: analysis.topic } : null;
  newState = { ...newState, offTopicStrikes: strikesAfter, quiet: closed };

  // Rule 180 — no dash reaches a customer, whoever wrote the words: the writer, a fixed sentence, a taught or kept
  // answer. Last, after every guard: it changes no figure, word or link, only the marks between them.
  if (reply !== null) reply = noDashes(reply);

  timings.totalMs = Date.now() - t0;
  return {
    decision, analysis, retrieved, quote, quoteInputs, quoteRefusal,
    reply, replyDeterministic, knowledge, knowledgeUsed, catalogue, newState, signals,
    answerPath,
    ownUnderstanding,
    analyserAvoidable: analyserWasAvoidable({
      path: answerPath, analyserCalled: analysis !== null,
      productBefore: state.product?.productId ?? null, productUsed: productSearchedUnder,
    }),
    stateBefore: state,
    gateLanguage: gateLang,
    provenance: { promptVersion, modelId, replyModel: answerPath === 'model' ? replyModel : null },
    guardViolations,
    forbiddenHits,
    identityViolation,
    genderedAddress,
    unkeptPromise,
    addressUnwritten: addressHandOver && deletionPromiseWithheld === null,
    forbiddenInHerText,
    staleTaughtPrices: hold === 'taught_price_not_on_list' ? taughtPriceStale.map((f) => f.text) : [],
    // 5.5 — only while the lookup's own reply stands: a hand-off that replaced it (prices to the owner, a deletion
    // promise) is not held for `order_facts`.
    orderLookup: reply !== null && notice === null ? orderLookup : null,
    procedure: procedureNow && (procedureNow.step.kind === 'handoff' || (decision.action.kind === 'generate_reply' && reply !== null))
      ? { id: procedureNow.procedure.id, title: procedureNow.procedure.title, step: procedureNow.index, of: procedureNow.procedure.steps.length, handoff: procedureNow.step.kind === 'handoff' }
      : null,
    sampleRequested,
    hold,
    asks: reply !== null ? decision.pendingQuestion : null,
    deletionPromiseWithheld,
    deletionAsked: textOnlySignals.some((s) => s.kind === 'deletion_requested') || deletionPromiseWithheld !== null
      || analysis?.wantsDeletion === true,
    optedOut: optingOut,
    notice: reply === null ? null : notice,
    timings, usage,
    fingerprint,
    // Rule 153 — only while the writer's words, or the kept answer, are still the reply: a hand-off that replaced them
    // (a deletion promise, prices to the owner, an unanswered identity question) keeps nothing and used nothing.
    bank: {
      frame: bankFrame,
      whyNot: [...bankWhyNot, ...(identityViolation !== null ? ['identity'] : [])],
      // The writer's words while they are still the reply; replaced by a hand-off, a deletion's silence or an
      // unanswered identity question, they are kept among the refused, with what replaced them.
      written: answerPath === 'model' && reply !== null && notice === null && identityViolation === null ? bankWritten : null,
      refused: [...bankRefused, ...(bankWritten !== null && !(answerPath === 'model' && reply !== null && notice === null && identityViolation === null)
        ? [{ text: bankWritten, why: `replaced_${answerPath}` }] : [])],
      used: answerPath === 'banked' && reply !== null ? bankUsed : null,
    },
    ...(knowHowSaid !== null || (answerPath === 'model' && knowHowGuided.length > 0)
      ? { knowHow: { guided: answerPath === 'model' ? knowHowGuided : [], said: answerPath === 'know_how' ? knowHowSaid : null } } : {}),
  };
}

/** Everything commitTurn causes beyond the database, for the caller to enqueue. */
export type TurnEffects = {
  // 0135 — `outbound.notice`: the line that answers a stop, for the send gate.
  /**
   * Present only when the reply may auto-send (capability in auto mode).
   * 0080 — `asks`: the question it asks, set as the conversation's pending
   * question by the send path when the message leaves, not before.
   */
  outbound: { conversationId: ConversationId; reply: string; asks?: PendingQuestion | null; notice?: Notice | null;
    /** 0224 — the quote whose figure the reply carries, stamped on the sent message so the panel can say it was told. */
    quoteId?: string | null } | null;
  /** Present when the reply needs owner approval (capability in draft mode):
   * a pending draft was persisted; the owner resolves it via applyOwnerCommand. */
  draftCreated: { conversationId: ConversationId; draftId: string } | null;
  hotLeadAlert: boolean;
  handoffAlert: boolean;
  /**
   * 0076 — the owner is told THIS was a deletion request, in its own words and
   * by e-mail as well as WhatsApp (notify.ts), instead of the ordinary hand-off
   * alert. Absent on effects that predate it: false.
   */
  deletionAlert?: boolean;
  /**
   * 0080 — the customer said yes to an order, and it now waits for the owner's
   * tap: nothing was confirmed and nothing was sent. The owner is told by
   * e-mail as well as WhatsApp (notify.ts). A turn never creates an order.
   */
  orderProposed: { proposalId: string; fresh: boolean } | null;
  /**
   * WHY A REPLY ITS POLICY WOULD HAVE SENT ALONE WAITS FOR THE OWNER INSTEAD — the reason recorded as
   * `autonomy_withheld` (the ramp, the first quote, the language, the name), or `ops_force_draft` when the
   * operator's switch made it a draft. Null when nothing held it back; absent on effects built before it.
   * The trust checks read it (`requestedModeOf`): a hold with a recorded reason is the guard holding MORE,
   * never a "silent" change — the Arabic practice turn of 2026-10-13 was reported ✗ "Never sent without
   * permission" for exactly that, a reply held for the owner.
   */
  heldBack?: string | null;
};


export async function commitTurn(
  ports: TurnPorts,
  req: TurnRequest,
  r: TurnResult,
  startedAt: number,
): Promise<TurnEffects> {
  const { tenant } = ports;
  let orderProposed: TurnEffects['orderProposed'] = null;
  let reply = r.reply;

  /*
   * 0080 — THE CUSTOMER'S "YES" IS A PROPOSAL, NEVER AN ORDER.
   *
   * It was: a bare "yes" created the order, closed the conversation and sent
   * "Your order is confirmed" in every mode, drafts included, with no owner
   * step. Now what they said yes to is written down, and waits for the
   * owner's tap (pipeline/orderProposal.ts). Nothing is confirmed, nothing is
   * sent, the conversation stays open, and the owner is alerted. Every mode
   * alike: the order is the owner's decision however much the assistant may
   * say alone. Only through the branded ConfirmableOrder, as the order itself.
   */
  if (r.decision.action.kind === 'confirm_order' && r.reply === null) {
    const product = r.decision.product
      ? await tenant.catalog.product(r.decision.product.productId)
      : null;
    const terms = await tenant.catalog.tradeTerms();
    const confirmable = toConfirmableOrder({
      state: r.newState, product, quote: r.quote,
      paymentTerms: terms?.paymentTerms ?? null,
      incoterm: terms?.incoterm ?? null,
    });
    if (confirmable.ok && product) {
      const proposed = await tenant.orderProposals.propose({
        conversationId: req.conversationId, messageId: req.messageId, order: confirmable.value,
      });
      orderProposed = proposed;
      await tenant.events.append(req.conversationId, 'order_proposed', {
        proposalId: proposed.proposalId, fresh: proposed.fresh,
      });
    }
  }

  // M45 — the request reaches the owner even when the reply could not answer
  // it. Idempotent at the database, so a buyer who asks three times is one row.
  if (r.sampleRequested) {
    await tenant.samples.record(req.conversationId, req.text);
    await tenant.events.append(req.conversationId, 'sample_requested', {});
  }

  // Quote audit record (reproducibility).
  let quoteId: string | null = null;
  if (r.quote && r.quoteInputs && r.decision.product) {
    const rec = await tenant.audit.recordQuote({
      conversationId: req.conversationId,
      productId: r.decision.product.productId,
      quantity: r.quote.quantity.value,
      inputs: r.quoteInputs,
      unitPrice: r.quote.unitPrice,
      discountPct: r.quote.discountPct,
      total: r.quote.total,
      requiresHuman: r.quote.requiresHuman,
      appliedRules: r.quote.appliedRules,
      // G5 — what the quote said about delivery: a lead time, or that her
      // closure withheld one. The buyer's proof page reads THESE, not the
      // product's lead time, which is exactly the number M44 refused.
      leadTimeDays: r.quote.leadTimeDays,
      leadTimeWithheld: r.quote.leadTimeBlocked ? withheldOf(r.quote.leadTimeBlocked) : null,
    });
    quoteId = rec.quoteId;
    await tenant.events.append(req.conversationId, 'quote_computed', { quoteId });

    /**
     * G11 — EVERY QUOTE SHE SENDS CARRIES A LINK, which is the first line of
     * M35 and was never true: the owner had to tap a button afterwards and
     * was then shown a relative path she could not send.
     *
     * Minted in THIS transaction (the quote it proves is not visible outside
     * it yet), and appended AFTER the guards on purpose: a token's digits are
     * not sourced figures and a segment like `-FOB-` is not an authorised
     * claim, so a link inside the guarded text would be refused by the very
     * rules that make the text safe.
     */
    if (reply !== null && ports.publicBaseUrl) {
      const issued = await tenant.proofs.issue(quoteId);
      const url = issued && proofUrl(ports.publicBaseUrl, issued.token);
      if (url) {
        reply = `${reply}\n\n${url}`;
        await tenant.events.append(req.conversationId, 'proof_link_sent', { quoteId });
      }
    }
  }

  // Signals: persist fresh ones (idempotent per kind in the repo).
  for (const s of r.signals) {
    await tenant.signals.record(req.conversationId, s);
  }

  /*
   * 0076 — THE REQUEST IS WRITTEN DOWN WITH THE HAND-OFF, not later by hand.
   *
   * The hand-off's reason is cleared when the conversation is handed back, so
   * it cannot be the record: the buyer, this conversation, the message that
   * asked and when are written here, in the turn's own transaction, whoever
   * holds the conversation. The owner decides what happens on the buyer's page.
   *
   * The owner is told in its own words when it is new, and whenever the
   * conversation was handed over because of one — not for a repeat into a
   * conversation a person already holds.
   */
  let deletionAlert = r.decision.action.kind === 'handoff'
    && r.signals.some((s) => s.kind === 'deletion_requested');
  if (r.deletionAsked) {
    const noted = await tenant.deletionAsks.note({
      conversationId: req.conversationId, messageId: req.messageId, now: ports.now(),
    });
    deletionAlert ||= noted === 'noted';
  }

  // G11 — the language he writes in, remembered on him rather than re-derived
  // from a message each time. His proof page reads it, and a turn that runs no
  // analysis (a fast path, an injection) still answers in it.
  const detected = r.analysis?.language.detected?.slice(0, 2).toLowerCase();
  if (detected && detected !== r.stateBefore.preferredLanguage) {
    await tenant.clients.savePreferredLanguage(r.newState.clientId, detected);
  }

  // State + contact.
  await tenant.conversations.saveState(r.newState);
  if (r.decision.email && r.decision.email !== r.stateBefore.contact.email) {
    await tenant.clients.saveEmail(r.newState.clientId, r.decision.email);
    await tenant.events.append(req.conversationId, 'email_captured', {});
  }

  // Replay record (the debugger for last Tuesday's conversation).
  await tenant.audit.recordTurn({
    messageId: req.messageId,
    conversationId: req.conversationId,
    stateBefore: r.stateBefore,
    input: { text: req.text, signalKinds: r.signals.map((s) => s.kind) },
    analysis: r.analysis,
    retrieved: r.retrieved,
    decision: r.decision,
    quoteId,
    promptVersion: r.provenance.promptVersion,
    // The model that wrote the reply, when one did; else the one that read the message.
    modelId: r.provenance.replyModel ?? r.provenance.modelId,
    latencyMs: Date.now() - startedAt,
    measure: {
      path: r.answerPath, analyserAvoidable: r.analyserAvoidable,
      llmCalls: r.usage.llmCalls, inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens,
      cachedInputTokens: r.usage.cachedInputTokens,
      ownUnderstanding: r.ownUnderstanding,
    },
  });

  // Funnel events.
  if (r.decision.hotLead) await tenant.events.append(req.conversationId, 'lead_hot', {});
  // 0229 — the conversation's record says which step of the owner's procedure this turn did.
  if (r.procedure) await tenant.events.append(req.conversationId, 'procedure_step', r.procedure);
  if (r.decision.action.kind === 'handoff') {
    await tenant.events.append(req.conversationId, 'handoff', {});
  }
  // 0135 — the buyer said stop: written down for them on this channel BEFORE
  // any draft is (recording supersedes the drafts waiting, and cancels what
  // was queued). Whoever holds the conversation, whatever is said back.
  if (r.optedOut) {
    const recorded = await tenant.optOuts.record({ conversationId: req.conversationId, now: ports.now() });
    await tenant.events.append(req.conversationId, 'opted_out', { recorded });
  }
  // 0075 — layer 2 threw a reply away because it promised a deletion. Kept on
  // the record with the words that did it, so the ones layer 1 missed can be
  // found and taught to it.
  if (r.deletionPromiseWithheld !== null) {
    await tenant.events.append(req.conversationId, 'deletion_promise_withheld', { words: r.deletionPromiseWithheld });
  }
  if (r.decision.injectionDetected) {
    await tenant.events.append(req.conversationId, 'injection_blocked', {});
  }
  // G8 — a word she forbade, found in her OWN text. Its own event type, so
  // `loadCapabilityEvidence` (which counts 'guard_violation') never sees it:
  // the employee did not write it. The conversation page reads it back.
  if (r.forbiddenInHerText.length > 0) {
    await tenant.events.append(req.conversationId, 'forbidden_in_her_text', {
      hits: r.forbiddenInHerText.map((x) => ({ term: x.term, source: x.source, path: x.path })),
    });
  }

  // M13: which taught knowledge rows supported this reply (usage audit).
  if (r.knowledgeUsed.length > 0) {
    await tenant.events.append(req.conversationId, 'knowledge_used',
      { ids: r.knowledgeUsed, messageId: req.messageId, deterministic: r.replyDeterministic });
  }

  // ── The trust loop: auto-send vs. pending draft ─────────────────────────
  // A reply auto-sends only when its capability is in auto mode right now
  // (resolveMode: confirm_order is always draft, night windows honoured). In
  // draft mode we persist a pending draft instead — the owner resolves it via
  // applyOwnerCommand. 0080: there is no exception any more. The order
  // confirmation is sent by the owner's tap on a proposal, never by a turn.
  let outbound: TurnEffects['outbound'] = null;
  let draftCreated: TurnEffects['draftCreated'] = null;
  /** Rule 153 — what became of the writer's reply: sent alone, a draft, or neither (the operator's switch). */
  let bankAs: { readonly as: 'sent_alone' | 'draft' | 'unsent'; readonly draftId: string | null } = { as: 'unsent', draftId: null };
  let heldBack: string | null = null;
  if (reply) {
    // B12 (0256) — "where is my order?" answered from the order's row is its own kind of reply, switched on its own.
    const capability = r.answerPath === 'order_status' ? 'order_status' : capabilityOf(r.decision, r.quote !== null);
    const grants = await tenant.autonomy.grants();
    // TZ — night-shift windows are the workspace's own hours.
    const policyMode = resolveMode({ capability, grants, now: ports.now(), timeZone: await tenant.zone() });
    // G7a — her hold rules (a quantity she HEARD, M34.5; a discount past her
    // ask-first line) do not auto-send however her autonomy is set. This
    // never widens permission: auto becomes draft, draft stays draft.
    // M34.6 — ops kill switches, applied last because they must win. Only
    // `forceDraft`/`silenceCapability` are resolved here; `globalSilence` is
    // enforced at the SEND gate, where it also catches replies queued before
    // the switch was thrown. `effectiveMode` is monotone by construction, so
    // this rung, like the one above it, can only ever remove authority.
    /*
     * THE SENTENCE SHE WOULD SAY, IF SHE IS ABOUT TO SPEAK ALONE.
     *
     * Composed BEFORE the mode is settled, because whether it can be composed
     * at all is one of the things that decides the mode. Null when there is
     * no business name to put in it (rule 154: it names no assistant).
     *
     * One extra lookup per auto turn. Nothing at all on the turns that draft:
     * a draft is read by a person, and a person needs no disclosure.
     */
    const disclosureText = async (): Promise<string | null> => {
      const who = await tenant.conversations.speaker(req.conversationId);
      return disclosureFor({
        // LG — the sentence in the language the gate released, never another.
        detected: r.gateLanguage,
        name: who?.name ?? null,
        business: who?.business.name ?? null,
      });
    };

    /*
     * SHE MAY NOT SPEAK ALONE UNTIL SHE CAN SAY WHAT SHE IS.
     *
     * The gap this closes is a real fleet's, not a hypothetical: every
     * workspace activated BEFORE Getting ready asked for the name is live
     * today with no confirmation on file. Without this rung, autonomy on such
     * a workspace sends messages that skip the disclosure silently — the rule
     * quietly not applying to exactly the accounts that predate it, which is
     * the worst way for a safety rule to fail.
     *
     * Two conditions, and both are about the same sentence:
     *   · the owner has CONFIRMED the name (0065), because it is a name a
     *     buyer reads and she should not meet it in a transcript; and
     *   · there is actually a name and a business name to say.
     *
     * The consequence is a fall back to draft, never a silence: she keeps
     * working, the owner reads each reply, and the autonomy page says why.
     * Monotone like the rungs around it — this can only ever remove
     * authority, never grant it.
     */
    /*
     * D2 (the owner, 2026-10-11) — THE LINE THAT ANSWERS A STOP GOES ALONE,
     * however its capability is set: a fixed acknowledgement, nothing to
     * review. So not the rungs about her own writing — the ramp (G4/R2), the
     * first five in a language (LG), a hold — which a fixed sentence never
     * needs. Still every rung about saying what she is (a signed sentence in
     * its language, a confirmed name: an unsigned language drafts it), and the
     * operator's switches and the owner's Stop, which win everywhere.
     */
    const stopLine = r.notice === 'opt_out';
    /*
     * B4 (jury fix, 2026-12-07) — AND THE LINE THAT HANDS A CUSTOMER TO A PERSON, for the same reason as D2: a fixed
     * sentence ("someone will reply when we open, tomorrow at 09:00") with no price, claim or figure of the writer's,
     * so the customer is not left in silence while every reply waits. The rungs about saying what she is still bind
     * (a signed sentence in its language, a confirmed name), and so do her holds, the operator's switches and Stop.
     */
    const handoffLine = r.notice === 'handoff' && r.answerPath === 'handoff';
    const fixedLine = stopLine || handoffLine;
    const speaksAlone = policyMode === 'auto' || fixedLine;
    // G4 (0102) — a workspace that signed itself up sends nothing alone until
    // it has earned it (the ramp, or the operator for a pilot); a practice
    // copy answers as its workspace does. Monotone like the rest: it can only
    // take authority away.
    // R2 (0106) — and only as far as its rung: greet/qualify/recommend/follow_up
    // need rung 1 (talks), quote/negotiate rung 2 (sells).
    const earned = !speaksAlone || fixedLine || (await tenant.autonomy.earnedRung()) >= rungOf(capability);
    // R3 (0107) — a reply that states a product's price goes alone only after
    // the owner has sent that product's first quote themselves.
    const quotedProduct = r.quote && r.decision.product ? r.decision.product.productId : null;
    const vetted = !speaksAlone || !quotedProduct || await tenant.autonomy.quoteVetted(quotedProduct);
    // The native-review gate, at the one place that decides whether a
    // message goes out alone — so it binds capabilities switched on BEFORE
    // the rule existed, not only new choices made on the owner's page. Per
    // language (2026-09-30): the customer's, read the way the sentence itself
    // is chosen. One whose sentence is unread, or that has none, drafts.
    // LG (decision 16) — the language is the gate's, decided by fixed rules,
    // never the analysis's word alone; one nobody can tell (`und`) drafts.
    const language = r.gateLanguage;
    /*
     * G8 (the messaging-policy audit, 2026-10-10) — and the REPLY's own
     * language, where the writer chose one. The gate read the customer's
     * language; the writer writes in the analysis's `replyIn`, which can be
     * another (a customer who wrote in Spanish before writes "ok" today). A
     * reply in a language whose sentence is unread waits, whatever the
     * customer's message was in.
     */
    const replyIn = r.answerPath === 'model' ? (r.analysis?.language.replyIn ?? null) : null;
    const replyDiffers = replyIn !== null && languageHead(replyIn) !== languageHead(language);
    const released = !speaksAlone || (language !== UNDETERMINED && tenant.autonomy.released(language)
      && (!replyDiffers || tenant.autonomy.released(replyIn!)));
    // LG — and, in a workspace that signed itself up, only once five replies in
    // that language have gone out with the owner's approval (trust first;
    // 0108). A workspace the operator made or opened is not bound.
    const proven = !speaksAlone || !released || fixedLine || await tenant.autonomy.languageProven(languageHead(language));
    // 0163 — withdrawn in this language (or, G8, in the reply's own) after a reply kept in it failed its guards. The
    // owner's choice of level stands for every other language; this one waits until they choose again.
    const withdrawnLanguage = !speaksAlone || !released || fixedLine ? null
      : await tenant.autonomy.withdrawnIn(capability, languageHead(language)) ? languageHead(language)
      : replyDiffers && await tenant.autonomy.withdrawnIn(capability, languageHead(replyIn!)) ? languageHead(replyIn!)
      : null;
    const sentence = speaksAlone && released ? await disclosureText() : null;
    // Rule 154 (the owner, 2026-12-09: "I'm {shop}'s AI assistant") — the sentence names no assistant, so no name is
    // waited for: only the business's name, without which `sentence` is null and the reply drafts (`no_assistant_name`).
    /*
     * S4 — STRICT MODE PER LANGUAGE. In a language whose reader signed a sentence set — the customer's, or (G8) the
     * reply's own — a reply goes alone only when it is made, end to end, of those sentences, their blanks filled by
     * this turn's own facts (core/conversation/strict.ts). In force nowhere today: no set is signed. The line that
     * answers a stop is not held here: it must reach the buyer, and it is Nomi's fixed sentence.
     */
    const strictLanguage = !speaksAlone || !released || fixedLine ? null
      : strictSetFor(languageHead(language), ports.strict) ? languageHead(language)
      : replyDiffers && strictSetFor(languageHead(replyIn!), ports.strict) ? languageHead(replyIn!) : null;
    const strictOk = strictLanguage === null || await (async () => {
      const who = await tenant.conversations.speaker(req.conversationId);
      const product = r.decision.product ? await tenant.catalog.product(r.decision.product.productId) : null;
      return onlySignedSentences(reply, strictSetFor(strictLanguage, ports.strict)!, {
        product: product?.name ?? null, business: who?.business.name ?? null, name: who?.name ?? null,
      });
    })();
    const strictWithheld = strictOk ? null : { reason: 'strict_unapproved' as const, language: strictLanguage! };
    // 5.5 — a reply from the Shopify order lookup waits for the owner whatever the capability's level: whether one may
    // ever go alone is the owner's decision. Without a lookup this is false and nothing below changes.
    const orderHeld = r.orderLookup !== null;
    const mayDisclose = !speaksAlone || (!orderHeld && earned && vetted && released && proven && withdrawnLanguage === null && strictOk && sentence !== null);
    /** What the card and the timeline say about the language, when that is why it waits. */
    /** The language that held it: the customer's, or (G8) the reply's own. */
    const heldBy = language !== UNDETERMINED && tenant.autonomy.released(language) && replyDiffers ? replyIn! : language;
    const languageWithheld = !released
      // B7 — Arabic in Latin letters (Darija, Arabizi) is still `und` to the gate, and named so on the card.
      ? (withheldBecause(heldBy) === 'language_unknown' ? { reason: writesArabicInLatin(req.text) ? 'language_latin_arabic' as const : 'language_unknown' as const }
        : { reason: withheldBecause(heldBy), language: languageHead(heldBy) })
      : !proven ? { reason: 'language_new' as const, language: languageHead(language) }
      : withdrawnLanguage ? { reason: 'language_withdrawn' as const, language: withdrawnLanguage } : null;

    const switches = await tenant.ops.switches();
    const mode = effectiveMode(
      ((r.hold && !stopLine) || !mayDisclose) ? 'draft' : speaksAlone ? 'auto' : policyMode,
      capability, switches,
    );
    if (speaksAlone && !mayDisclose) {
      // Recorded, because a capability that silently stopped acting as the
      // owner set it is the kind of thing she should be able to find.
      await tenant.events.append(req.conversationId, 'autonomy_withheld', {
        capability,
        ...(orderHeld ? { reason: 'order_facts' } : !earned ? { reason: 'not_earned' } : !vetted ? { reason: 'first_quote' } : languageWithheld
          ? languageWithheld : strictWithheld ? strictWithheld : { reason: 'no_assistant_name' }),
      });
    }
    // Blocker 2 (2026-10-14) — the same reason, for the trust checks (`TurnEffects.heldBack`); or the operator's
    // force-draft switch, when it alone turned a reply that would have gone alone into a draft.
    heldBack = speaksAlone && !mayDisclose
      ? (orderHeld ? 'order_facts' : !earned ? 'not_earned' : !vetted ? 'first_quote' : languageWithheld
        ? languageWithheld.reason : strictWithheld ? strictWithheld.reason : 'no_assistant_name')
      : mode === 'draft' && speaksAlone && !(r.hold && !stopLine) && switches.forceDraft.includes(capability) ? 'ops_force_draft' : null;

    // Rule 153 — a kept answer said again is counted, whether it went alone or waits as a draft.
    if (r.bank?.used && tenant.bank && mode !== 'silent') await tenant.bank.used(r.bank.used);
    if (r.knowHow && tenant.knowHow && mode !== 'silent') {
      if (r.knowHow.guided.length) await tenant.knowHow.used(r.knowHow.guided, 'guided');
      if (r.knowHow.said !== null) await tenant.knowHow.used([r.knowHow.said], 'said');
    }

    const recordDisclosure = async (why: 'first_auto_send' | 'identity_question') => {
      // In this turn's transaction, like the draft beside it. The send is
      // queued after the commit, so a queue that never accepts it leaves this
      // conversation marked as told — the same optimism the draft path has
      // always had, and the same remedy: the owner can see it on the timeline.
      //
      // The COLUMN means "when this conversation was first told" and is not
      // moved by a later telling; the EVENT records each one, with its reason.
      if (r.newState.aiDisclosedAt === null) {
        await tenant.conversations.markAiDisclosed(req.conversationId, ports.now());
      }
      await tenant.events.append(req.conversationId, 'ai_disclosed', { reason: why });
    };

    // M34.9 — A GUARD FIRED WHILE SHE WAS UNSUPERVISED.
    //
    // guardNumerals or guardClaims refused her draft, and the capability that
    // produced it is in auto: nobody was going to see this. TRUST-PLAYBOOK
    // describes exactly this case — the capability drops to draft and she says
    // so — and until now nothing implemented it.
    //
    // The violation is recorded whatever the mode (it is evidence either way),
    // but the demotion only fires from auto: `autoDemote` refuses to act on a
    // capability already at the floor.
    // R1 — the reply that was KEPT failed its guards: twice over (`guards_failed_twice`), or, in Arabic, it could not be
    // written without a gender at all and the buyer went to a person (0158).
    const keptReplyFailed = r.hold === 'guards_failed_twice' || r.addressUnwritten;
    if (r.guardViolations > 0) {
      await tenant.events.append(req.conversationId, 'guard_violation', {
        capability, count: r.guardViolations,
        // R1 (fix 3) — did the reply that was KEPT fail its guards, or was a
        // tripped attempt rewritten clean? Only the first counts as evidence.
        final: keptReplyFailed,
        // M37.5 — name the words. A refusal the owner cannot act on is a
        // complaint; naming the term tells her whether it was her own rule or
        // the floor, and lets her fix her list if it was hers.
        ...(r.forbiddenHits.length
          ? { forbidden: r.forbiddenHits.map((t) => ({ term: t.term, source: t.source })) }
          : {}),
        // Rule 6 — and the words that addressed the buyer in a gender.
        ...(r.genderedAddress ? { address: r.genderedAddress } : {}),
        ...(r.unkeptPromise ? { promise: r.unkeptPromise } : {}),
      });
      // R1 (fix 3), here too (found 2026-10-14 by the Arabic release run): a reply caught and rewritten clean was
      // the guard working, not evidence against her — the evidence loader and the ramp already skip it, but this
      // call added the turn's trips to the evidence anyway, so ONE clean rewrite (a gendered word, a forbidden
      // word) withdrew the capability for every buyer in every language. Only a trip on the reply that was KEPT
      // demotes — and every one does: a reply gendered twice and handed over is one (on #346, the owner: "a guard
      // that never demotes is as bad as one that demotes on everything").
      if (policyMode === 'auto' && keptReplyFailed) {
        // 0163 — narrowed to the language the failed reply was kept in: the writer's, where it chose one, else the
        // gate's. One nobody could tell withdraws the capability everywhere, as before.
        const keptIn = replyIn && replyIn !== UNDETERMINED ? replyIn : language !== UNDETERMINED ? language : null;
        await tenant.autonomy.selfDemote({
          capability,
          conversationId: req.conversationId,
          violations: r.guardViolations,
          language: keptIn ? languageHead(keptIn) : null,
        });
      }
    }

    if (mode === 'silent') {
      // The capability is switched off. She writes nothing and drafts
      // nothing — but the refusal is RECORDED, because a buyer who hears
      // nothing beside an owner who is told nothing is the silent failure
      // this product treats as a defect. The message itself is already
      // persisted and the conversation is still there to be answered by hand.
      await tenant.events.append(req.conversationId, 'send_suppressed', {
        capability, reason: 'ops_kill_switch',
      });
    } else if (mode === 'auto') {
      // Once per conversation: the first message nobody approved carries it,
      // and the ones after it do not. "Once" is counted by what REACHED the
      // buyer (0079): until a message carrying it has been accepted by the
      // provider, every reply sent alone carries it. One that was refused
      // (Stop, a hand-over, the allowlist) or failed told him nothing; one
      // still queued may yet fail — and a reply that overtook it would have
      // gone out alone. So two replies queued before either leaves both say
      // it: read twice, rarely, rather than not at all.
      //
      // Rule 3, "again whenever a buyer asks what they are talking to" (found 2026-10-14): a hand-over sentence in
      // answer to "are you a bot? I want a person" — or to «هل أنت روبوت؟» when no reply could be written without a
      // gender — said only that a person would reply. The question was asked now; it is answered now.
      const askedWhatItIs = r.notice === 'handoff' && asksAboutBeingAi(req.text) !== null;
      // Rule 149 (the owner, 2026-12-09: "it will answer that she is an AI assistant only if it's been asked") — the
      // first reply no longer opens with the sentence, unless the operator switched that on for this workspace
      // (`disclose_first`, for a market whose law asks for it). Asked, it is always said.
      const firstTelling = r.newState.aiDisclosureDeliveredAt === null && await tenant.ops.disclosesFirst();
      const say = firstTelling || askedWhatItIs ? sentence : null;
      // One greeting: the disclosure's; the reply's own opening greeting goes (openingGreeting.ts) — but only from a
      // reply the WRITER wrote. The owner's word-for-word answer (a taught answer, How you sell's words) and every fixed
      // sentence go behind the disclosure exactly as they are (#401's audit, batch 5): nothing of them is trimmed.
      const joined = say ? (r.answerPath === 'model' ? withDisclosureFirst(say, reply) : withDisclosure(say, reply)) : reply;
      outbound = {
        conversationId: req.conversationId, reply: joined, asks: r.asks,
        ...(r.notice ? { notice: r.notice } : {}),
        ...(quoteId ? { quoteId } : {}),
      };
      if (say) await recordDisclosure(firstTelling ? 'first_auto_send' : 'identity_question');
      // R5 (0109) — work sent alone is on the record, so it can be spot-checked
      // once it has left: the words exactly as queued, the capability, and the
      // message it answered. Approved drafts and these share one outbound path.
      await tenant.events.append(req.conversationId, 'auto_sent', { capability, messageId: req.messageId, body: outbound.reply,
        ...(r.provenance.replyModel ? { model: r.provenance.replyModel } : {}) });
      // Rule 153 — sent alone: kept, and said again from a day later unless a person stepped in meanwhile.
      bankAs = { as: 'sent_alone', draftId: null };
    } else {
      /*
       * Decided BEFORE the draft is written, because the draft has to carry
       * it: a reply the disclosure replaced may not be sent as it stands, and
       * the approval path reads that from the row.
       */
      const disclosureInstead = policyMode === 'auto'
        // G5 (2026-10-10) — not past an operator's "draft only": that switch
        // means nothing goes alone, the disclosure included.
        && effectiveMode(policyMode, capability, switches) === 'auto'
        && r.identityViolation?.kind === 'identity_question_unanswered'
        && sentence !== null;

      const d = await tenant.drafts.create({
        conversationId: req.conversationId, capability,
        draftText: reply, turnMessageId: req.messageId,
        ...(disclosureInstead ? { replacedByDisclosure: true } : {}),
        asks: r.asks,
        ...(r.notice ? { notice: r.notice } : {}),
        ...(quoteId ? { quoteId } : {}),
      });
      draftCreated = { conversationId: req.conversationId, draftId: d.draftId };
      // Rule 176 — a polite close that waits as a draft has not reached the customer: no quiet starts on it, or their
      // next message would be swallowed by a goodbye they never saw. The strikes stay; the next turn closes again.
      if (r.newState.quiet) await tenant.conversations.saveState({ ...r.newState, quiet: null });
      // Rule 153 — a draft: kept, and said again only once the owner sends it, as written or in their own words.
      bankAs = { as: 'draft', draftId: d.draftId };
      // G10 — the language the reply is in, so the card can say when the owner may not read it.
      const replyLanguage = r.analysis?.language.replyIn ?? r.analysis?.language.detected ?? r.newState.preferredLanguage ?? null;
      await tenant.events.append(req.conversationId, 'draft_pending', {
        draftId: d.draftId, capability,
        ...(r.provenance.replyModel ? { model: r.provenance.replyModel } : {}),
        ...(replyLanguage ? { language: languageHead(replyLanguage) } : {}),
        // LG — the language the gate read, so the first five in it can be counted (0108).
        gate: language,
        // R3 — the product it quotes, so the owner's approval vets that product.
        ...(quotedProduct ? { productId: quotedProduct } : {}),
        // 0229 — the step of the owner's procedure this reply does, so the card says so.
        ...(r.procedure && !r.procedure.handoff ? { procedure: { title: r.procedure.title, step: r.procedure.step, of: r.procedure.of } } : {}),
        // The audit trail says WHY this one waited, so a draft the owner did
        // not ask for is explicable rather than mysterious.
        // G7a — and the inbox reads it back, so the card says why too.
        ...(r.hold ? { heldBecause: r.hold } : {}),
        // G7b — both prices and both dates, whichever reason is named: a
        // price above what he was told is on her card beside the new one.
        ...(r.quote?.contradicts ? { contradicts: r.quote.contradicts } : {}),
        // G8 — and when she could not write it, WHICH of the owner's words
        // kept stopping her. The card names them (M37.5's promise).
        ...(r.hold === 'guards_failed_twice' && r.forbiddenHits.length
          ? { forbidden: r.forbiddenHits.map((x) => x.term) } : {}),
        // B3 — and which of her taught prices the list no longer holds.
        ...(r.staleTaughtPrices.length ? { stalePrices: r.staleTaughtPrices } : {}),
        // …and when what kept stopping her was the identity guard: a claim
        // to be human, or a buyer's direct question she did not answer. The
        // owner should know this happened; it is not an ordinary retry.
        ...(r.identityViolation
          ? { identity: { kind: r.identityViolation.kind, phrase: r.identityViolation.phrase } } : {}),
        ...(disclosureInstead ? { disclosureSent: true } : {}),
        // 2026-09-30 — it would have gone alone, but the customer's language
        // has no signed-off sentence saying who is answering: the card says so.
        // 5.5 — and a reply from the order lookup says so, in either mode (it never goes alone).
        ...(orderHeld ? { withheld: { reason: 'order_facts' } }
          : speaksAlone && !earned ? { withheld: { reason: 'not_earned' } }
          : speaksAlone && !vetted ? { withheld: { reason: 'first_quote' } }
          : speaksAlone && languageWithheld ? { withheld: languageWithheld }
          : speaksAlone && strictWithheld ? { withheld: strictWithheld } : {}),
      });

      /*
       * A BUYER WHO ASKED WHAT HE IS TALKING TO IS NOT LEFT IN SILENCE.
       *
       * He asked; she failed twice to say; the turn is held. In DRAFT that is
       * the whole answer — nothing was ever going out without the owner, and
       * she will reply herself. But in AUTO the buyer was going to get a
       * message, and the guard turning that into nothing at all is the one
       * outcome worse than a clumsy answer: a direct question met with
       * silence, from something that had been answering all along.
       *
       * So the disclosure goes out instead — the sentence he was owed — and
       * the draft above still holds the turn for her, with the reason on it.
       * Both things are true: he has been told, and she has been told to look.
       *
       * ONLY the unanswered question. A reply that CLAIMED to be human sends
       * nothing, ever, in any mode: there is no version of that turn a buyer
       * should receive, and the disclosure would be answering a question he
       * did not ask.
       *
       * NOT "once" HERE, and that is the point. The once-per-conversation
       * rule is about not repeating an announcement nobody asked for. This
       * buyer ASKED — now — and a sentence he was sent four messages ago is
       * not an answer to a question he is asking today. He gets it again.
       */
      if (mode === 'draft' && disclosureInstead) {
        outbound = { conversationId: req.conversationId, reply: sentence };
        await recordDisclosure('identity_question');
      }
    }
  }

  /*
   * Rule 153 (0272) — "NOMI LEARNS FROM EVERYTHING" (the owner, 2026-12-09). Everything the writer wrote this turn is
   * kept with the question: the reply, as it went (alone, a draft, or not at all), and every attempt a guard refused
   * or a hand-off replaced. Only the reply, and only without a reason in `whyNot`, may ever be said again. And the
   * owner's own replies the bank has not learned yet are learned now.
   */
  if (tenant.bank) {
    const f = r.bank?.frame;
    if (f && r.bank) {
      const base = {
        conversationId: req.conversationId, turnMessageId: req.messageId, question: req.text, key: f.key,
        language: f.language, productId: f.productId, phase: f.phase, first: f.first, priced: f.priced, meaning: f.meaning,
      };
      if (r.bank.written !== null) {
        await tenant.bank.keep({ ...base, attempt: 0, draftId: bankAs.draftId, answer: r.bank.written, as: bankAs.as, whyNot: r.bank.whyNot });
      }
      let n = 0;
      for (const x of r.bank.refused.slice(0, 9)) {
        await tenant.bank.keep({ ...base, attempt: ++n, draftId: null, answer: x.text, as: 'refused', whyNot: [...r.bank.whyNot, x.why] });
      }
    }
    await tenant.bank.learnOwnerReplies();
  }

  return {
    outbound,
    draftCreated,
    hotLeadAlert: r.decision.hotLead,
    handoffAlert: r.decision.action.kind === 'handoff',
    deletionAlert,
    orderProposed,
    heldBack,
  };
}
