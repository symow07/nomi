import type { BasketContext } from '../core/commerce/basket.js';
import type { ProcedureContext } from '../core/owner/procedures.js';
import type { ProductOption } from '../core/commerce/options.js';
import type { Analysis } from '../core/conversation/decide.js';
import type { ConversationState } from '../core/types/conversation.js';
import type { Quote } from '../core/types/commerce.js';
import type { RetrievedProduct } from '../retrieval/ports.js';
import type { KnowledgeSnippet } from '../core/types/knowledge.js';
import type { Speaker } from '../core/owner/assistants.js';
import type { OrderContext } from '../core/commerce/shopifyOrders.js';

/**
 * LLM ports. The pipeline depends on these, never on a vendor SDK — which is
 * what lets every pipeline test run with fakes, and what makes the analyzer
 * swappable per-tenant later without touching the engine.
 */

/** What one call used. `inputTokens` is ALL input; `cachedInputTokens` the part of it read from the cache. */
export type ModelUsage = {
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly cachedInputTokens?: number;
};

export interface Analyzer {
  analyze(input: {
    text: string;
    state: ConversationState;
    candidates: readonly RetrievedProduct[];   // top-k retrieval, NEVER the catalog
    recentMessages: readonly { direction: string; text: string }[];
    /** RT — the business gives its price first: a known product with a price question needs no quantity. */
    priceFirst?: boolean;
    /** 0229 — the owner's procedures, by id and what each is for; the analyser names the one a message starts. */
    procedures?: readonly { readonly id: string; readonly title: string }[];
    /**
     * B9 — at a run of the owner's branches, their conditions in order ("they want a refund"); the analyser answers
     * `procedure_choice`, the number of the one the latest message makes true. Absent when no run is next.
     */
    procedureChoices?: readonly string[];
    /**
     * Rule 193 — the website-chat customer's page: its path (a label, never an instruction) and the products its
     * address named in her catalogue (also among `candidates`). A message that points at a product without naming it
     * ("this one", "how much is it?") means one of these. Absent: the prompt is today's, byte for byte.
     */
    page?: { readonly path: string; readonly products: readonly RetrievedProduct[] };
  }): Promise<{
    analysis: Analysis;
    promptVersion: string;   // provenance for the turns table (ADR-0010 Q1)
    modelId: string;
    usage: ModelUsage;
  }>;
}

export interface VisionDescriber {
  /**
   * Image → short retrieval text. The model DESCRIBES; it never names a
   * catalog product — matching happens in retrieval, so the containment rule
   * (candidates only from the tenant's own catalog) holds for photos exactly
   * as it does for text.
   */
  describe(input: {
    imageBase64: string;
    mediaType: 'image/jpeg' | 'image/png' | 'image/webp';
    caption: string | null;
  }): Promise<{
    searchText: string;                 // e.g. "canvas tote bag cotton shopping bag"
    attributes: readonly string[];      // e.g. ['canvas', 'tote', 'natural color']
    promptVersion: string;
    modelId: string;
    usage: ModelUsage;
  }>;
}

export interface ReplyWriter {
  /**
   * Prose only. Every commercially meaningful figure available to the model is
   * already IN the quote it is handed; the caller runs guardNumerals on the
   * output and regenerates/falls back on violation. The writer cannot commit
   * the business to anything — that authority lives in core/commerce.
   */
  write(input: {
    state: ConversationState;
    text: string;
    quote: Quote | null;
    replyLanguage: string;
    nextQuestion: string | null;
    /** second attempt after a numeral violation — be stricter */
    retryAfterViolation: boolean;
    /**
     * Rule 6 — the attempt before addressed the buyer as a man or a woman
     * (src/core/safety/address.ts): the next is told that, not the numbers
     * rule. Absent after any other violation.
     */
    violation?: 'gendered_address' | 'unkept_promise';
    /**
     * A5.3 — who is speaking and for which business, in the owner's own words.
     * Tone and focus only: it carries no fact a buyer may be quoted, and the
     * guards run on the output exactly as before. ABSENT when nothing is known.
     */
    speaker?: Speaker | null;
    /** M13: the identified product's facts + business-level knowledge to answer
     *  FROM. Prose only — numbers are still gated by guardNumerals (which now
     *  sources the identified product's knowledge numbers). */
    knowledge?: readonly KnowledgeSnippet[];
    /**
     * Rule 159 (0274) — the vault's guidance for this moment of the sale (src/core/conversation/knowHowVault.ts): how a
     * good seller handles it. HOW to answer, never a source of facts: the guards run on the reply as before. Absent
     * when the vault has nothing for this message: the prompt is then today's, byte for byte.
     */
    knowHow?: readonly { readonly title: string; readonly principle: string; readonly do: readonly string[]; readonly dont: readonly string[] }[];
    /**
     * VAR (0111) — the identified product's options (sizes, colours, shades…),
     * whole. No price or stock of their own. Absent when it has none.
     */
    options?: readonly ProductOption[];
    /**
     * M45 — what the OWNER said about samples, already turned into a sentence
     * by `sampleAnswerContext`. ABSENT when she has stated nothing, so the
     * model is given nothing to work from rather than being asked to be careful
     * — and `guardNumerals` refuses any sample price either way, because the
     * allow-set only grows from a row she wrote.
     */
    sampleNote?: string;
    /**
     * G5 — present only when a closure of HERS withheld the lead time, from
     * `closureNote`. It tells the buyer why no date came. The lead time itself
     * is already null on the quote, and `guardNumerals` refuses any date.
     */
    closureNote?: string;
    /**
     * RT — the business gives its price first (a shop, a brand): the reply
     * gives CONTEXT.quote's price as soon as the product is known, and never
     * asks how many first. ABSENT for a business that asks how many first.
     */
    priceFirst?: boolean;
    /**
     * 0229 — the step of the owner's procedure to do THIS turn (for, step, of, do). An instruction, never words to
     * repeat and never a source of facts: the guards run on the reply as before. Absent when no procedure applies.
     */
    procedure?: ProcedureContext;
    /** B8 — several products priced as one order (src/core/commerce/basket.ts). Absent for one product. */
    basket?: BasketContext;
    /**
     * 5.5 — one Shopify order's verified facts (no e-mail, address, phone or name; never the order's id). Present
     * only when the customer's order number and e-mail matched it; then, and only then, the prompt's ORDER section
     * is added. Absent: the prompt is byte-identical to the one before 5.5.
     */
    order?: OrderContext;
    /**
     * B1 (jury fix, AGENT-1) — the same last messages the analyser sees (rule 31): both sides, oldest first, never
     * the ones this turn answers. For understanding only ("the second one", "like I said"): no figure, promise or
     * claim in them is a source, and the guards run on the reply exactly as before. Absent or empty: none.
     */
    recentMessages?: readonly { direction: string; text: string }[];
    /** B1 — true when nothing was said before this turn's message: the only turn that may say hello. */
    firstMessage?: boolean;
    /**
     * Rule 176 (0281) — the message is not about the business: 'redirect' steers back to what the shop sells, 'close'
     * ends the conversation politely. Absent on every other turn: the prompt is then today's, byte for byte.
     */
    steer?: 'redirect' | 'close';
  }): Promise<{ reply: string | null; promptVersion: string; modelId: string;
    usage: ModelUsage }>;
}

/**
 * M37 — reading a PAGE, which is not the same job as describing an IMAGE.
 *
 * A SEPARATE PORT ON PURPOSE. `VisionDescriber` describes a photo so retrieval
 * can match it against the owner's catalogue, and its containment rule is that
 * it must NEVER name a product — the catalogue decides what the photo is.
 * This transcribes a printed price sheet, and its containment rule is the
 * opposite: it must never INVENT a line, and the page decides what the
 * catalogue becomes.
 *
 * One interface serving both contracts is how those leak into each other: a
 * describer that has learned to read prices starts naming products, and a
 * transcriber that has learned to describe starts filling in the blurred row.
 *
 * ABSENT IS A LEGITIMATE STATE, exactly as with M34's transcriber. If no page
 * reader is configured, photographing a price list refuses honestly and says
 * why; image MATCHING keeps working, because it is a different port.
 */
export interface PageTranscriber {
  /**
   * Photograph → the lines that are on it, verbatim, one per line.
   *
   * Returns null when the page cannot be read at all. It never returns a
   * partial page: half a price sheet is worse than none, because the owner
   * cannot tell which half she is missing.
   */
  transcribe(input: {
    imageBase64: string;
    /** EXT — or a PDF: its pages transcribed in order, under the same rule. */
    mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  }): Promise<{
    /** The page's text, newline-separated, in reading order. */
    text: string;
    /** The model's own statement that it could not read the page. */
    unreadable: boolean;
    /**
     * T5 — the read stopped before the page did (the model ran out of room).
     * Half a price sheet is worse than none: the caller refuses it and asks
     * for the page in two photos. Optional so a stub reader need not say.
     */
    cutOff?: boolean;
    promptVersion: string;
    modelId: string;
    usage: ModelUsage;
  }>;
}

/**
 * THE ADVISOR BATCH (2026-10-06) — the owner's advisor (docs/architecture/ADVISOR-GROUNDING.md). The model does two things
 * and nothing more: it says which question of the fixed catalogue was asked, and it phrases an answer from the
 * facts a read-only query produced. It never sees the database, and what it writes is checked against those
 * facts before anyone reads it (src/advisor/check.ts, rule 4): a figure, a date or a name that is not in them
 * throws the sentence away.
 */
export interface AdvisorModel {
  /** The catalogue entry the question asks, with what it names. Null: none fits, or nothing usable came back. */
  recognise(input: {
    question: string;
    entries: readonly { readonly id: string; readonly ask: string }[];
    /**
     * 0130 — a follow-up's context: at most the last three turns of this one conversation, as the question,
     * the entry it resolved to and what it named — never an answer or a figure (docs/architecture/ADVISOR-MEMORY.md §4).
     */
    earlier?: readonly { readonly question: string; readonly entry: string; readonly params: Readonly<Record<string, string | null>> }[];
    /**
     * Rule 189 — the kind of page the owner asks from, in English (src/advisor/here.ts, `HERE_FOR_MODEL`): never an id,
     * a name or a figure. "this", "here", "these" and a question that names nothing are about it.
     */
    page?: string;
  }): Promise<{
    readonly pick: { id: string; period: string | null; customer: string | null; product: string | null; reference: string | null } | null;
    /** A4 — what the call used, for the ledger, whatever came back. */
    readonly usage: AdvisorCallUsage;
  }>;
  /** One short answer in `language`, from `facts` alone. `text` null: nothing usable came back. */
  phrase(input: { question: string; language: string; facts: readonly string[]; opinion: boolean }): Promise<{ readonly text: string | null; readonly usage: AdvisorCallUsage }>;
}

/**
 * Block G (0255) — the assistant in a staff group: what a write asked in someone's own words is (a calendar entry, a
 * reminder, or words for a customer), and a notes session's recap. Neither writes anything: a write is PROPOSED in
 * the group and waits for a team member's yes; a recap is checked against the session's lines before it is kept.
 */
export interface TeamGroupModel {
  /**
   * The write a message asks for, its parts copied from the message: `day` 'YYYY-MM-DD' and `from`/`to` 'HH:MM' in the
   * business's own time (`today` is its date there), `customer` a name as written. Null: not a write, or unreadable.
   */
  understand(input: { text: string; today: string; weekday: string }): Promise<{
    readonly write:
      | { readonly kind: 'calendar' | 'reminder'; readonly title: string; readonly day: string; readonly from: string | null; readonly to: string | null }
      | { readonly kind: 'draft'; readonly customer: string; readonly message: string }
      | null;
    readonly usage: ModelUsage;
  }>;
  /** A short recap in `language` of what the lines say, and nothing else. `text` null: nothing usable came back. */
  recap(input: { language: string; lines: readonly string[] }): Promise<{ readonly text: string | null; readonly usage: ModelUsage }>;
}

/** A4 — one advisor call's tokens, as the provider counted them. */
export type AdvisorCallUsage = ModelUsage;

/**
 * G10 (decision 38) — a reply the business is about to send, translated so its
 * owner can check what it says. For the owner's eyes only: never sent, never
 * offered as the reply. Absent is a legitimate state: the card says so.
 */
/**
 * H4 (jury fix) — the reply box's own tools: the person's words made warmer, shorter or more formal, put into the
 * customer's language, or a few words written out as a whole reply. Checked after (src/advisor/rewrite.ts); never sent.
 */
export interface ReplyRewriter {
  rewrite(input: {
    text: string;
    action: 'friendly' | 'short' | 'formal' | 'translate' | 'expand';
    /** The language to write in: the customer's for `translate`, otherwise null (keep the words' own language). */
    language: string | null;
    /** The customer's last words, for context only (never a source of facts); null when there are none. */
    customerWrote: string | null;
  }): Promise<{ text: string; modelId: string; usage: ModelUsage } | null>;
}

export interface DraftTranslator {
  translate(input: { text: string; toLanguage: string }): Promise<{
    text: string;
    modelId: string;
    usage: ModelUsage;
  } | null>;
}

/**
 * EXT — a page of the owner's own site (shipping, returns, payment, care)
 * read into facts a customer might ask about, each with the sentence it came
 * from. Proposed, never written: `containFacts` drops a quote the page does
 * not hold, and the owner ticks line by line.
 */
export interface PageFactsReader {
  read(input: { readonly text: string }): Promise<{
    readonly facts: readonly import('../core/owner/pageFacts.js').PageFact[];
    readonly promptVersion: string; readonly modelId: string;
    readonly usage: ModelUsage;
  }>;
}

/**
 * D6 (Phase 5, item 7) — reading a RECEIPT, INVOICE OR BILL for the books. Its own port, for its own containment
 * rule: copy what is PRINTED — supplier, number, day, currency, each line's figures, the totals — as printed text,
 * never computed, never completed. The figures are read by A1's rule afterwards (src/core/books/reading.ts), and
 * nothing read is ever posted: at most it becomes a draft the owner checks.
 *
 * ABSENT IS A LEGITIMATE STATE: no reader configured, the page says so and the owner drafts by hand.
 */
export interface DocumentReader {
  read(input: { readonly base64: string; readonly mediaType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' }): Promise<{
    /** The reader's answer, as it came (JSON, or UNREADABLE): src/core/books/reading.ts parses it. */
    readonly answer: string;
    /** The read stopped before the document did (the model ran out of room): never passed on as the document. */
    readonly cutOff: boolean;
    readonly promptVersion: string;
    readonly modelId: string;
    readonly usage: ModelUsage;
  }>;
}
