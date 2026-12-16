import type { HelpdeskJob } from '../pipeline/helpdesk.js';
import { createDb, lockConversation, withTenantTx } from '../db/client.js';
import { sql } from 'kysely';
import { tenantRepos } from '../db/repos.js';
import { giveToNextInTurn } from '../db/rotation.js';
import { recordSurveyAnswer } from '../db/surveys.js';
import { SURVEY_THANKS_SIGNED, surveyThanksFor, type SurveySigned } from '../core/conversation/survey.js';
import { autonomyReleasedFor, disclosureFor, withDisclosure } from '../core/conversation/disclosure.js';
import { disclosesFirst } from '../db/opsFlags.js';
import { assistantNameOfConversation } from '../db/assistants.js';
import { hybridRetriever } from '../retrieval/hybrid.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';
import { batchConfigForChannel, decideBatch } from '../core/conversation/batching.js';
import {
  recordFragment, pendingFragments, markFragmentsProcessed, batchConfigFor, stillWaiting, turnRecorded,
} from '../db/fragments.js';
import { anthropicAnalyzer, anthropicReplyWriter, anthropicVision, usageOf } from '../llm/anthropic.js';
import {
  breaker, failoverClient, fallbackSwitchedOn, llmClient, llmFallbackFrom, llmProviderFrom, requestExtrasFor,
  type ProviderObserver,
} from '../llm/provider.js';
import { modelHealth } from '../pipeline/modelHealth.js';
import type { Analyzer, ReplyWriter, VisionDescriber } from '../llm/ports.js';
import { computeTurn, commitTurn } from '../pipeline/turn.js';
import { hearVoiceNote, recordVoiceMessage } from '../pipeline/voiceTurn.js';
import { isPracticeMediaId, practiceMediaFetchers, practicePayerOf } from '../db/practiceMedia.js';
import { isChannelMediaId } from '../channels/channelMedia.js';
import { recordSpendAlone } from '../db/usage.js';
import { noteCall } from '../llm/meter.js';
import { seeImage, recordImageMessage, productionImageDeps } from '../pipeline/imageIntake.js';
import { mediaPortsFor, type MediaPorts } from './mediaPorts.js';
import { inboundDisposition, unlistedDuringPilot } from '../core/conversation/inbound.js';
import { matchCaption, postLine, commentLine, captionShown, type PostMatch } from '../core/conversation/sharedPost.js';
import { attributeCommentReply } from '../db/commentPrivateReplies.js';
import { catalogueNames } from '../db/productAliases.js';
import { enqueueOutboundRow, pilotFactsFor } from '../db/channels.js';
import { turnHold, HOLD_REASON, type TurnHold } from '../db/assistantStop.js';
import { allowanceHandoffLine } from '../pipeline/holdLine.js';
import { practiceOf, conversationExists } from '../db/practice.js';
import { notePracticeChecks } from '../trust/practiceChecks.js';
import {
  handOverUnanswered, handToPerson, quietButAsks, recordReceivedMessage, recordTypedMessage, unansweredIn,
} from '../pipeline/received.js';
import { parseBusinessId, parseConversationId } from '../core/types/ids.js';
import { QUEUES, startBoss, INBOUND_WORK, inboundWorkers, inboundGroup, type InboundJob, type NotifyJob, type ProcessRole } from '../queue/boss.js';
import { alertKindFor, interrupts, sendAlert } from '../pipeline/notify.js';
import { loggableLine, loggableMessage } from '../security/loggable.js';
import { rememberingOrderLookup, recordOrderSourced } from '../pipeline/orderSourced.js';
import { pageNow, shopCanMail } from '../db/webChatVisits.js';
import {
  appErrorAlertsTo, deadLetter, isAppErrorAlertJob, makeErrorReporter, reportJobFailures, secretValuesIn,
} from './appErrors.js';
import { providerWatch, deepSeekBalanceReader, type ProviderWatch } from '../pipeline/providerWatch.js';
import { balanceEndpointFor, type BalanceReading } from '../core/ops/providerWatch.js';
import { aiProcessor } from '../core/legal/processors.js';
import { asWorkspace, emptyBook, isOwnKeyHeld, keyBook, ownKeyClient, ownKeyTranscriber, type KeyBook } from '../llm/ownKey.js';
import { loadKeyBook, reportKeyAnswered, reportKeyFailed } from '../db/modelKeys.js';
import { decryptSecret, deriveKey } from '../security/credentials.js';

/**
 * Entrypoint 2: the worker, the only engine since n8n was deleted (M28).
 * `businesses.engine` is still written ('service') and routes nothing.
 *
 * One inbound job = one turn:
 *   lock conversation → computeTurn → commitTurn → enqueue effects.
 * Everything inside one tenant transaction: state, messages, audit, and the
 * outbound/notify jobs commit together or not at all (transactional enqueue).
 */

export async function startWorker(
  env: {
    DATABASE_URL: string; ANTHROPIC_API_KEY: string;
    /** G11 — the address a proof link is built on. Absent: no link is attached. */
    PUBLIC_BASE_URL?: string;
    /**
     * CC-10 — the workspace whose owner is the OPERATOR: an error alert goes to
     * its sign-in address. Absent: errors are recorded, and nobody is told.
     */
    PILOT_BUSINESS_ID?: string;
    /** THE SPLIT (2026-12-11) — `web` takes no jobs (src/queue/boss.ts). Absent: `all`. */
    ROLE?: ProcessRole;
    /** Rule 192 — opens the workspaces' own keys. Absent: none can be opened, and every workspace is Nomi's. */
    CREDENTIAL_KEY?: string;
  },
  /**
   * G2b — the ports themselves, built by the entrypoint from the provider
   * config (src/worker/mediaPorts.ts). This used to be four optional STRINGS
   * that neither entrypoint passed, so both paths were dead in production.
   *
   * M34 — an absent transcriber is still a legitimate, honest state: every
   * voice note then refuses with `audio_unheard` and the owner is told why,
   * rather than the buyer receiving an answer to a question nobody heard.
   * M4.5 — an absent image fetcher means she cannot see, and every photo
   * refuses rather than being answered from its caption.
   */
  media: MediaPorts = {},
  /**
   * G2b — the model ports, for tests only. Production passes nothing and gets
   * the Anthropic-backed ports below. A test that drives a real voice note or
   * photo through this worker needs a turn to COMPLETE, and a fake key would
   * make every turn a network failure against the real API.
   */
  models: {
    analyzer?: Analyzer; replyWriter?: ReplyWriter; vision?: VisionDescriber;
    /**
     * 0128 — the provider watch's two outside calls, for tests only: the small
     * call that asks whether the provider answers again, and its balance. A
     * test that scripts any model port and not these gets neither — it never
     * reaches a real provider (#48).
     */
    probe?: () => Promise<void>;
    balance?: () => Promise<BalanceReading | null>;
    /**
     * 0165 — the model's health check: the smallest call, its tokens. Tests only, like `probe`: a test that scripts a
     * model port and not this is never checked — and never reaches a real provider.
     */
    ask?: () => Promise<{ readonly tokens: number }>;
    /** 0166 — the same for the fallback. */
    askFallback?: () => Promise<{ readonly tokens: number }>;
    /** Rule 192 — tests: the book of workspaces' own keys. Production reads `model_keys_book()` every minute. */
    ownKeys?: KeyBook;
  } = {},
  /**
   * The pre-pilot walkthrough only: behave as if the AI disclosure had passed
   * native review, so it can prove what she does once autonomy is allowed.
   * Production passes nothing and reads DISCLOSURE_NATIVE_REVIEW.
   */
  rehearsal: {
    autonomyReleased?: () => boolean;
    /** S6 — tests only: the survey's thank-you as if its reader had signed it (production reads survey.ts). */
    surveyThanksSigned?: SurveySigned;
  } = {},
) {
  const db = createDb(env.DATABASE_URL);
  const boss = await startBoss(env.DATABASE_URL, env.ROLE ?? 'all');
  /**
   * CC-10 — errors are written down (`app_errors`) and the operator is told.
   * Built here, beside the pool and the queue it writes through, and handed
   * back to main.ts for the web handler and the process. `boss.work` is wrapped
   * BEFORE any handler is registered, so every job that fails — here or in
   * main.ts — is recorded before pg-boss retries it.
   */
  const errors = makeErrorReporter({
    db,
    enqueue: env.PILOT_BUSINESS_ID ? appErrorAlertsTo(boss, env.PILOT_BUSINESS_ID) : null,
    knownSecrets: secretValuesIn(process.env),
  });
  reportJobFailures(boss, errors.report, isAppErrorAlertJob);
  // N6a — the same client, at whichever provider this installation pays for.
  const llm = llmProviderFrom(process.env, env.ANTHROPIC_API_KEY);
  // 0128 — every answer it sends tells the provider watch whether it refuses for billing.
  let watchOf: ProviderWatch | null = null;
  const extras = requestExtrasFor(llm);
  const scripted = Object.keys(models).length > 0;
  /**
   * 0165 — the model's health, from real calls (src/pipeline/modelHealth.ts): every five minutes the smallest call,
   * timed, on a client of its own (so it is not counted twice), and every real call this client makes.
   */
  const checkClient = llmClient(llm, { observe: (a) => watchOf?.observe(a) });
  /**
   * 0166 — the fallback (src/llm/provider.ts `llmFallbackFrom`): checked whenever it is configured, so it is known to
   * work before it is needed; answering only while `LLM_FALLBACK=on`. One breaker for the process.
   */
  const fallbackLlm = llmFallbackFrom(process.env);
  const fallbackOn = fallbackSwitchedOn(process.env, fallbackLlm);
  const failover = breaker();
  const smallest = (client: ReturnType<typeof llmClient>, p: NonNullable<typeof fallbackLlm>) => async () => {
    const res = await client.messages.create({
      model: p.model, ...requestExtrasFor(p), max_tokens: 8, messages: [{ role: 'user', content: 'Reply with the word OK.' }],
    }, { timeout: 20_000, maxRetries: 0 });
    const used = usageOf(res.usage);
    return { tokens: used.inputTokens + used.outputTokens };
  };
  const health = modelHealth({
    db,
    providers: [
      { role: 'primary', provider: aiProcessor(llm.baseURL).name, model: llm.model,
        ask: models.ask ?? (scripted ? null : smallest(checkClient, llm)) },
      ...(fallbackLlm ? [{ role: 'fallback' as const, provider: aiProcessor(fallbackLlm.baseURL).name, model: fallbackLlm.model,
        ask: models.askFallback ?? (scripted ? null : smallest(llmClient(fallbackLlm), fallbackLlm)) }] : []),
    ],
    // The check saw the primary down (or back): the breaker follows, so the next turn does not wait on it to find out.
    onState: (role, state) => {
      if (role !== 'primary' || !fallbackOn) return;
      if (state === 'not_answering') failover.open(); else failover.close();
    },
  });
  /**
   * Rule 192 (0285) — the book of workspaces' own keys, read every minute (src/llm/ownKey.ts). A test that scripts a
   * model port is given none unless it passes one, and never reads it.
   */
  const credentialKey = env.CREDENTIAL_KEY ? deriveKey(env.CREDENTIAL_KEY) : null;
  const ownKeys: KeyBook = models.ownKeys ?? (scripted ? emptyBook : keyBook({
    load: () => loadKeyBook(db),
    open: (sealed) => { if (!credentialKey) return null; try { return decryptSecret(sealed, credentialKey).plain; } catch { return null; } },
    report: { failed: (b, why) => reportKeyFailed(db, b, why), answered: (b) => reportKeyAnswered(db, b) },
  }));
  if (!models.ownKeys && !scripted) ownKeys.start();
  /** Nomi's own account: the primary, failing over to the fallback while that is switched on. */
  const nomiModelClient = (observe: ProviderObserver | undefined) => failoverClient({
    primary: { provider: llm, name: aiProcessor(llm.baseURL).name,
      client: llmClient(llm, { ...(observe ? { observe } : {}), onCall: health.callsOf('primary') }) },
    fallback: fallbackLlm ? { provider: fallbackLlm, name: aiProcessor(fallbackLlm.baseURL).name,
      client: llmClient(fallbackLlm, { onCall: health.callsOf('fallback') }) } : null,
    on: fallbackOn, breaker: failover,
  });
  /** Every model client this process builds: Nomi's account, or the workspace's own where it gave a key (rule 192). */
  const modelClient = (observe: ProviderObserver | undefined) => ownKeyClient({ nomi: nomiModelClient(observe), book: ownKeys });
  if (fallbackLlm) {
    console.log(`Model fallback: ${aiProcessor(fallbackLlm.baseURL).name} (${fallbackLlm.model}) is configured and checked; `
      + (fallbackOn ? 'failing over to it is ON.' : 'failing over to it is OFF (LLM_FALLBACK=on turns it on).'));
  }
  const anthropic = modelClient((a) => watchOf?.observe(a));
  // The probe asks whether NOMI's account answers again: never a workspace's own.
  const nomiProbe = nomiModelClient((a) => watchOf?.observe(a));

  const { audio, image: mediaFetcher, postCaption } = media;
  // Rule 192 — a workspace that gave its own OpenAI key has its voice notes heard on it, even where this installation
  // has no ear of its own. A scripted run with no ear and no book keeps "no transcriber configured", as before.
  const transcriber = media.transcriber || !scripted || models.ownKeys
    ? ownKeyTranscriber({ nomi: media.transcriber, book: ownKeys }) : undefined;
  /**
   * 0128 — BILLING RESILIENCE: the provider's account, watched
   * (src/pipeline/providerWatch.ts). Its two outside calls — the probe while
   * refusing, and DeepSeek's balance — are production's own only: a test that
   * scripts a model port and not these gets neither.
   */
  const balanceAt = balanceEndpointFor(llm.baseURL);
  const watch = providerWatch({
    db,
    operatorBusinessId: env.PILOT_BUSINESS_ID ?? null,
    send: async (job, key) => { await sendAlert(boss, job, { singletonKey: key }); },
    provider: aiProcessor(llm.baseURL).name,
    probe: models.probe ?? (scripted ? null : async () => {
      // The smallest question there is; paid for only when it is answered, once per outage.
      const res = await nomiProbe.messages.create({
        model: llm.model, ...extras, max_tokens: 8, messages: [{ role: 'user', content: 'Reply with the word OK.' }],
      }, { timeout: 20_000, maxRetries: 0 });
      noteCall('other', llm.model, usageOf(res.usage));
      if (env.PILOT_BUSINESS_ID) {
        await recordSpendAlone(db, env.PILOT_BUSINESS_ID,
          { llmCalls: 1, ...usageOf(res.usage) }, { turn: false });
      }
    }),
    readBalance: models.balance ?? (scripted || !balanceAt ? null : deepSeekBalanceReader(balanceAt, llm.apiKey)),
    floorSetting: process.env['LLM_BALANCE_FLOOR'],
  });
  watchOf = watch;
  const analyzer = models.analyzer ?? anthropicAnalyzer(anthropic, llm.model, extras);
  const replyWriter = models.replyWriter ?? anthropicReplyWriter(anthropic, llm.model, extras);
  const vision = models.vision ?? anthropicVision(anthropic, llm.model, extras);


  /**
   * ONE TURN, whatever produced it: a typed message, a merged batch of
   * fragments, a voice note, a photo.
   *
   * Extracted in M51.1 because a media message must be able to FLUSH a pending
   * text batch before it answers — two turns in one job, in the order the
   * buyer sent them. The body below is unchanged; only what decides its inputs
   * is new.
   */
  const runTurn = async (input: {
    businessId: BusinessId;
    conversationId: ConversationId;
    messageId: string;
    text: string;
    caption: string | null;
    provenance: 'typed' | 'transcribed' | 'photo';
    heard: Awaited<ReturnType<typeof hearVoiceNote>> | null;
    /** G13 — the provider's handle for the audio, kept so she can play it. */
    mediaId?: string | null;
    seen: Awaited<ReturnType<typeof seeImage>> | null;
    fragmentIds: readonly string[];
    started: number;
    /**
     * G13 — a person asked for this message to be answered (their transcript of a voice note): a turn already
     * recorded for it does not stop this one.
     */
    again?: boolean;
  }): Promise<void> => {
    const businessId = { value: input.businessId };
    const conversationId = { value: input.conversationId };
    const started = input.started;
    // T7 — what the turn's model calls cost, written in a transaction of their
    // own (below), so a turn that fails after paying is still on the ledger.
    let spent: { llmCalls: number; inputTokens: number; outputTokens: number } | null = null;
    let committed = false;
    // A turn held after its model was paid (Stop pressed while it wrote): its calls are on the ledger, but no turn.
    let heldAfterPaying = false;
    // P5 — who pays: the workspace itself, or, for a practice copy, the workspace it practises for.
    let payer: BusinessId = businessId.value;
    /** 5.5 — the order this turn's lookup verified, if any: read after the turn commits, for the card's record. */
    const orderSeen: { current: ReturnType<typeof rememberingOrderLookup> | null } = { current: null };
    const effects = await withTenantTx(db, businessId.value, async (tx) => {
      await lockConversation(tx, conversationId.value);
      // B24 (audit batch 5) — asked under the lock, so two processes holding the same job, or a job retried after its
      // turn committed, answer once: a batch whose fragments a turn already answered, or a voice note's or a photo's
      // message a turn already answers, runs nothing — no model, no reply, no second draft.
      if (input.fragmentIds.length > 0 ? !(await stillWaiting(tx, input.fragmentIds))
        : !input.again && (await turnRecorded(tx, input.messageId))) return null;
      // P5 — a practice copy's turn is the workspace's cost, on its own ledger
      // and allowance: known before any model is paid, so a turn that fails
      // after paying is charged there too.
      const practisedFor = await practiceOf(tx, businessId.value);
      if (practisedFor) payer = practisedFor;
      const base = tenantRepos(tx, businessId.value);
      const tenant = rehearsal.autonomyReleased
        ? { ...base, autonomy: { ...base.autonomy, released: rehearsal.autonomyReleased } }
        : base;
      const retriever = hybridRetriever(tx, businessId.value);
      // The lookup's reads and writes ride on the turn's transaction: its own would take a second connection while this
      // one holds the conversation's lock (the connection cliff, 2026-12-11).
      orderSeen.current = media.orderLookups ? rememberingOrderLookup(media.orderLookups({ db: tx, businessId: businessId.value })) : null;
      const ports = {
        tenant, retriever, analyzer, replyWriter, now: () => new Date(),
        publicBaseUrl: env.PUBLIC_BASE_URL ?? null,
        // 5.5 — asks Shopify nothing unless this workspace connected a store and switched answering on.
        ...(orderSeen.current ? { orderLookup: orderSeen.current.port } : {}),
        // Rule 179 — a website-chat customer is asked for an e-mail on a hand-off only when the shop's own mailbox can reach them.
        canMailCustomer: () => shopCanMail(tx, businessId.value),
        // Rule 193 — the website-chat customer's page now, and what she approved from it.
        visitorPage: () => pageNow(tx, businessId.value, conversationId.value, new Date()),
      };

      if (input.heard) {
        await recordVoiceMessage(tx, conversationId.value, input.messageId, input.heard, input.mediaId);
      }

      // FAIL CLOSED. She could not hear the question, so she does not answer
      // it: the signal flags the conversation for the owner and the turn ends
      // here. Before M34 this same input reached computeTurn as empty text and
      // produced a confident reply to a question nobody had asked.
      if (input.heard?.kind === 'unheard') {
        return handToPerson(tenant, conversationId.value, {
          kind: 'audio_unheard', reason: input.heard.reason,
        });
      }

      if (input.seen) await recordImageMessage(tx, conversationId.value, input.messageId, input.caption, input.seen);

      // FAIL CLOSED, for the same reason and in the same shape. She could not
      // tell what the photo was — either the bytes never arrived, or two
      // catalogue products were within a hair of each other and MATCH_MIN_MARGIN
      // exists precisely so she does not pick one. `low_confidence_image` has
      // been in the vocabulary and rendered by the inbox since M4; until this
      // commit nothing ever wrote it, because nothing ever ran.
      if (input.seen?.kind === 'refused') {
        return handToPerson(tenant, conversationId.value, { kind: 'low_confidence_image' },
          [{ messageId: input.messageId, text: input.caption }]);
      }

      /*
       * The audit's polish item (batch 5): the hold was read once, before the voice note was heard, the photo seen
       * and this transaction began. Stop (or the operator's silence, the allowance, a lapse) pressed in that gap — or
       * while the model writes, below — must not end in a draft. Asked again here, before the model, and once more
       * before anything is committed: held, the turn is the hold's — recorded as held, handed to a person, silent.
       */
      const heldTurn = async (hold: TurnHold, usage: { llmCalls: number; inputTokens: number; outputTokens: number } | null) => {
        await tenant.audit.recordTurn({
          messageId: input.messageId, conversationId: conversationId.value,
          stateBefore: (await tenant.conversations.loadState(conversationId.value)) ?? {},
          input: { text: input.text, messageIds: input.fragmentIds.length ? [...input.fragmentIds] : [input.messageId] },
          analysis: null, retrieved: null,
          decision: { action: { kind: 'held', reason: HOLD_REASON[hold] } },
          quoteId: null, promptVersion: null, modelId: null, latencyMs: Date.now() - started,
          measure: { path: 'silent', analyserAvoidable: false, llmCalls: usage?.llmCalls ?? 0,
            inputTokens: usage?.inputTokens ?? 0, outputTokens: usage?.outputTokens ?? 0 },
        });
        await markFragmentsProcessed(tx, input.fragmentIds, input.messageId);
        // Jury fix C7 — a sender set aside is held in silence: nobody is handed anything, nobody alerted.
        if (hold === 'not_customer') return null;
        const said = [{ messageId: input.messageId, text: input.text || input.caption }];
        // Rule 176 — and so is a customer in the quiet after a polite close, unless their words need a person.
        if (hold === 'quiet') {
          const needs = quietButAsks(said);
          return needs === null ? null : handToPerson(tenant, conversationId.value, needs, said);
        }
        return handToPerson(tenant, conversationId.value, { kind: HOLD_REASON[hold] }, said);
      };
      const before = await turnHold(tx, businessId.value, conversationId.value);
      if (before) return heldTurn(before, null);

      const req = {
        conversationId: conversationId.value,
        messageId: input.messageId,
        // The transcript IS the message from here on — same pipeline, same
        // gate, same price rules. Only its provenance differs. A photo becomes
        // words the same way: his caption as his, the description as a
        // description, never as something he said.
        text: input.text,
        // M34.5 — a figure inside a transcript is the machine's reading of a
        // number that moves a price. If it drove the quote, the reply waits for
        // the owner however her autonomy is set.
        provenance: input.provenance,
        // Q1 — the batch's own messages are the question, not its history.
        answering: input.fragmentIds,
      };
      const result = await computeTurn(ports, req);
      spent = result.usage;
      const during = await turnHold(tx, businessId.value, conversationId.value, { beforeCommit: true });
      if (during) { heldAfterPaying = true; return heldTurn(during, result.usage); }
      const fx = await commitTurn(ports, req, result, started);
      // P3 — a practice turn (0086) is checked by the golden set's own
      // checkers, and the page shows what held. Only on a copy.
      if (practisedFor) await notePracticeChecks(tx, tenant, businessId.value, conversationId.value, result, fx, new Date());
      // M51.1 — the fragments this turn answered stop being pending, in the
      // SAME transaction as the answer. A rollback leaves them pending and the
      // next wake retries: the whole reason they are rows and not a variable.
      await markFragmentsProcessed(tx, input.fragmentIds, input.messageId);
      return fx;
    }).then((fx) => { committed = true; return fx; }).finally(async () => {
      // T7 — the budget dataset: what every attempt's calls cost, kept or not;
      // a turn is counted once, when it is kept (a retry is the same turn).
      if (spent) await recordSpendAlone(db, payer, spent, { turn: committed && !heldAfterPaying });
    });
    // 0128 — the model answered this turn: if the provider was refusing for billing, it is back.
    if ((spent as { llmCalls: number } | null)?.llmCalls) {
      await watch.answered().catch((e: unknown) => console.warn(`[provider] could not record the answer: ${loggableMessage((e as Error).message)}`));
    }

    // Effects enqueue AFTER the tenant tx commits. The keys below enforce
    // nothing (standard policy, no window — src/queue/boss.ts). What keeps a
    // retried inbound job from enqueuing them twice is the database: its
    // fragments were marked `processed_in` by this turn, so a retry finds
    // nothing to answer and runs no turn. An outbound job that runs twice does
    // not queue the reply twice (an identical employee reply within ten
    // minutes is skipped, db/channels.ts). An alert can repeat only if this
    // send is retried after it succeeded; that is tolerated.
    // B24 — nothing ran: another turn had already answered this.
    if (effects === null) return;
    // 5.5 — which figures of an order reply the verified order holds, for the owner's card (t1r's ruling A): written
    // after the turn committed, in its own transaction, beside an `order_facts` draft only. Failing changes nothing.
    const sourcedOrder = orderSeen.current?.verified() ?? null;
    if (sourcedOrder && 'draftCreated' in effects && effects.draftCreated) {
      await recordOrderSourced(db, businessId.value, { conversationId: effects.draftCreated.conversationId, draftId: effects.draftCreated.draftId, order: sourcedOrder })
        .catch(() => console.error('[shopify-orders] the order reply\'s sources were not recorded'));
    }
    if (effects.outbound) {
      await boss.send(QUEUES.outbound, {
        businessId: input.businessId,
        conversationId: input.conversationId,
        reply: effects.outbound.reply,
        // 0080 — the question it asks, stamped when it leaves.
        asks: effects.outbound.asks ?? null,
        // 0135 — the line that answers a stop.
        notice: effects.outbound.notice ?? null,
        // 0224 — the quote it carries, stamped on the message when it leaves.
        quoteId: effects.outbound.quoteId ?? null,
        channel: 'auto',
      }, { singletonKey: input.messageId });
    }
    // P3: enqueue a language-NEUTRAL alert code; the notify consumer localizes.
    // The key is a label (no window): one turn queues one alert because one
    // message runs one turn — the fragment claim above, not the queue.
    // Phase 8 of the warmth run — only the two interruptions leave Nomi (an
    // order waiting for the tap, a customer handed over): a waiting reply or a
    // customer ready to buy waits in the app, so no job is queued for them.
    await inTurn(input.businessId, input.conversationId, effects);
    const alertKind = alertKindFor(effects);
    if (alertKind && interrupts(alertKind)) {
      await sendAlert(boss, {
        businessId: input.businessId, kind: alertKind, conversationId: input.conversationId,
      } satisfies NotifyJob, {
        singletonKey: `${input.businessId}:${alertKind}:${input.conversationId}`,
      });
    }
    // NOTE: an `order.effects` job used to be enqueued here. Nothing ever
    // consumed it, so every confirmed order left a job to sit until pg-boss
    // expired it — and an expired job is what the dead-letter handler turns
    // into an owner alert. The producer went first; the queue itself was
    // deleted in M28. The order is already persisted by commitTurn; when there
    // are real post-order effects, add the consumer and the producer together.
  };

  /**
   * S3 (0198) — a hand-off just committed, given to the next one in turn where the workspace shares them (never one a
   * deletion request made: the owner's). Its own transaction, after the hand-off's; a failure here never stops the
   * alert — the conversation then simply waits for anyone, as it does without the turn.
   */
  const inTurn = async (businessId: BusinessId, conversationId: ConversationId,
    effects: { readonly handoffAlert: boolean; readonly deletionAlert?: boolean }): Promise<void> => {
    if (!effects.handoffAlert || effects.deletionAlert) return;
    await withTenantTx(db, businessId, (tx) => giveToNextInTurn(tx, businessId, conversationId, new Date()))
      .catch((e: unknown) => console.warn(`[turn] a hand-off was not given in turn: ${loggableMessage((e as Error).message)}`));
    // Rule 182 (0284) — and to the shop's outside helpdesk, where the conversation is the website chat and one is set
    // (the job decides; it sends at most once per hand-off). A failure to queue never stops the alert.
    await boss.send(QUEUES.helpdesk, { businessId, conversationId } satisfies HelpdeskJob,
      { singletonKey: `${businessId}:${conversationId}:helpdesk`, singletonSeconds: 60 })
      .catch((e: unknown) => console.warn(`[turn] a hand-off was not queued for the helpdesk: ${loggableMessage((e as Error).message)}`));
  };

  /**
   * The alert a hand-off earns, sent after its transaction commits: a deletion
   * request's own (0076), or the ordinary one. The key enforces nothing (no
   * window — src/queue/boss.ts): each call queues an alert. A job retried after
   * its transaction committed can call it again, and a second alert is
   * tolerated; nothing in the queue prevents it.
   */
  const alertHandoff = async (
    businessId: BusinessId, conversationId: ConversationId,
    effects: Parameters<typeof alertKindFor>[0] | null,
  ): Promise<void> => {
    if (effects) await inTurn(businessId, conversationId, effects);
    const kind = effects ? alertKindFor(effects) : null;
    if (!kind || !interrupts(kind)) return;
    await sendAlert(boss, {
      businessId, kind, conversationId,
    } satisfies NotifyJob, { singletonKey: `${businessId}:${kind}:${conversationId}` });
  };

  /**
   * His typed lines that are still waiting, answered FIRST and in order —
   * before a photo, a voice note, or something she cannot read. Answering the
   * photo while three unanswered lines sit in the queue, and replying to those
   * six seconds later, reads as confusion to the owner watching.
   */
  const flushPendingText = async (
    businessId: BusinessId, conversationId: ConversationId, started: number,
  ): Promise<void> => {
    const flush = await withTenantTx(db, businessId, async (tx) => {
      const pending = await pendingFragments(tx, conversationId);
      return pending.length === 0 ? null : pending;
    });
    if (!flush) return;
    const merged = flush.map((f) => f.text.trim()).filter(Boolean).join('\n');
    if (!merged) return;
    await runTurn({
      businessId, conversationId,
      messageId: flush[flush.length - 1]!.id, text: merged, caption: null,
      provenance: 'typed', heard: null, seen: null,
      fragmentIds: flush.map((f) => f.id), started,
    });
  };

  // WHY a turn failed is logged here, redacted, before the retry. Until
  // 2026-09-17 the only trace of a failed reply was the dead letter's job
  // data — the message, never the reason — and the first real Messenger
  // message in production dead-lettered on an invalid model key that took a
  // query of the job table to find.
  // FAIR — several at once, never more than one per workspace, their polls
  // spread across the interval (queue/boss.ts says why).
  const onInboundJob = async ([job]: { data: InboundJob; id?: string }[]) => {
    try {
      // Rule 192 — every model call of this job is the workspace's: its own key where it gave one.
      await (job ? asWorkspace(job.data.businessId, () => onInbound(job)) : onInbound(job));
    } catch (e) {
      console.error('[inbound failed]', loggableLine(e, false));
      // 0128 — refused for billing: retrying cannot help, so a person answers now.
      if (job && await handOverForBilling(job, e)) return;
      // Rule 192 — the workspace's own account has failed past its 24 hours: retrying cannot help, a person answers now.
      if (job && await handOverForOwnKey(job, e)) return;
      throw e;
    }
  };

  /**
   * 0128 — BILLING RESILIENCE. The provider refused the turn for billing
   * (Nomi's own account with it is out of credit), or gave no answer in time
   * while its balance says it no longer pays for a call. Retrying cannot help —
   * it answers the same way until somebody tops the account up — so the job is
   * NOT retried: the customer goes to a person now, exactly as a turn the queue
   * gave up on does (`handOverUnanswered`, rule 19: silent, nothing sent, the
   * ordinary hand-off alert), under the real reason, `provider_billing`. The
   * refusal is written down (the owner's pages say it; /health says
   * `refusing`) and the operator is told (src/pipeline/providerWatch.ts).
   * True when it was handled; false sends the error on to the queue's retry.
   */
  async function handOverForOwnKey(job: { data: InboundJob }, e: unknown): Promise<boolean> {
    if (!isOwnKeyHeld(e)) return false;
    const u = unansweredIn(job.data);
    if (!u) return true;
    const effects = await withTenantTx(db, u.businessId, (tx) =>
      handOverUnanswered(tx, tenantRepos(tx, u.businessId), u, { kind: 'own_key_failed' }));
    await alertHandoff(u.businessId, u.conversationId, effects);
    return true;
  }
  async function handOverForBilling(job: { data: InboundJob }, e: unknown): Promise<boolean> {
    // Rule 192 — a workspace's own account is never Nomi's: its failure is not Nomi's outage.
    if (isOwnKeyHeld(e)) return false;
    const words = await watch.billingReason(e).catch(() => null);
    if (words === null) return false;
    const u = unansweredIn(job.data);
    if (!u) return true;    // nothing to hand over; the refusal is written down and the operator told
    const effects = await withTenantTx(db, u.businessId, (tx) =>
      handOverUnanswered(tx, tenantRepos(tx, u.businessId), u, { kind: 'provider_billing' }));
    await alertHandoff(u.businessId, u.conversationId, effects);
    return true;
  }
  const inboundCount = inboundWorkers();
  for (let i = 0; i < inboundCount; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, (INBOUND_WORK.pollSeconds * 1000) / inboundCount));
    await boss.work<InboundJob>(QUEUES.inbound, {
      localGroupConcurrency: INBOUND_WORK.localGroupConcurrency, pollingIntervalSeconds: INBOUND_WORK.pollSeconds,
    }, onInboundJob);
  }

  // A declaration, hoisted on purpose: a job can arrive the moment the queue
  // is worked, before the lines below this call have run.
  async function onInbound(job: { data: InboundJob; id?: string } | undefined): Promise<void> {
    if (!job) return;
    const businessId = parseBusinessId(job.data.businessId);
    const conversationId = parseConversationId(job.data.conversationId);
    if (!businessId.ok || !conversationId.ok) return; // poison job: drop, don't retry
    // P6 — a conversation erased while its job waited (Practice's Start over,
    // the daily erasure — 0089): nobody is there to answer. Dropped, not retried.
    if (!(await withTenantTx(db, businessId.value, (tx) => conversationExists(tx, conversationId.value)))) return;

    const started = Date.now();

    /**
     * ── 0070 / 0071 / G3 · THE ASSISTANT IS HELD: STOP, OPS, THE ALLOWANCE ─
     *
     * The owner stopped the assistant on every channel, or the ops kill switch
     * (`global_silence`) is on, or the day's allowance is used (G3, 0101: no
     * model may be asked until it renews). Checked FIRST, before an owner's "answer this"
     * too: while held the assistant writes nothing — no model call, no draft,
     * no reply. (Before 0071 the ops switch let the turn run and then threw
     * the reply away, handing nobody the buyer: an emergency control that hid
     * waiting buyers exactly when it was in use.)
     *
     * The buyer is not hidden by it. The message is recorded as it arrived
     * (named, not opened — a photo or a voice note is not read by a stopped
     * assistant either), and the conversation is handed to a person: that
     * handoff is what puts it on "Needs you" (inbox NEEDS_OWNER) and on
     * Today's count, and it sends the owner the same alert any handoff does.
     * Lines of his still waiting in a batch when Stop was pressed are closed
     * by the same handoff, so a later Start never answers them a second time
     * after a person may already have.
     */
    // BILL (0117) — and, for a customer not yet answered this month, the plan's month used.
    const hold = await withTenantTx(db, businessId.value, (tx) => turnHold(tx, businessId.value, conversationId.value));
    if (hold) {
      const effects = await withTenantTx(db, businessId.value, async (tx) => {
        await lockConversation(tx, conversationId.value);
        const type = job.data.messageType ?? 'text';
        // An owner's "answer this" names a message already on the timeline.
        if (!job.data.answerOnly) {
          if (type === 'text') {
            await recordTypedMessage(tx, conversationId.value, job.data.messageId, job.data.text);
          } else {
            await recordReceivedMessage(tx, conversationId.value, job.data.messageId, job.data.text || null,
              type === 'image' ? 'photo' : type === 'audio' ? 'voice' : (job.data.received ?? 'other'));
          }
        }
        const waiting = await pendingFragments(tx, conversationId.value);
        const d = inboundDisposition(type, job.data.received);
        if (d.kind === 'ignore' && waiting.length === 0) return null;   // a reaction asks nothing of anyone
        const repos = tenantRepos(tx, businessId.value);
        // B4 (jury fix) — the day's allowance used: the customer is still told a person will reply, and roughly when.
        // Read before the hand-off below moves the conversation, so it is said once (pipeline/holdLine.ts).
        const line = hold === 'allowance' && d.kind !== 'ignore'
          ? await allowanceHandoffLine(tx, repos, conversationId.value,
              [...waiting.map((f) => f.text), ...(job.data.text ? [job.data.text] : [])],
              { released: rehearsal.autonomyReleased ? () => rehearsal.autonomyReleased!() : autonomyReleasedFor, now: new Date() })
          : null;
        /*
         * THE HOLD IS A TURN (the owner, 2026-09-30). The lines still waiting
         * in his batch are marked processed IN a turn — `processed_in`
         * references `turns` — and the hold wrote none, so Stop pressed while
         * his lines were being grouped failed here: the job retried, died, and
         * he reached "Needs you" as "not answered" minutes later instead of as
         * what happened. The record says it now: held, and why; nothing read,
         * nothing written, no model asked — the silent path, as the plan's HF
         * has it. Today's "handled" leaves a held turn out.
         */
        await repos.audit.recordTurn({
          messageId: job.data.messageId, conversationId: conversationId.value,
          stateBefore: (await repos.conversations.loadState(conversationId.value)) ?? {},
          input: {
            text: waiting.length ? waiting.map((f) => f.text).join('\n') : (job.data.text ?? ''),
            messageIds: waiting.length ? waiting.map((f) => f.id) : [job.data.messageId],
          },
          analysis: null, retrieved: null,
          decision: { action: { kind: 'held', reason: HOLD_REASON[hold] } },
          quoteId: null, promptVersion: null, modelId: null, latencyMs: Date.now() - started,
          // The plan's HF: a hold is the silent path — nobody answered, nothing was sent.
          // B4 — unless the allowance's hand-off line was said: Nomi's fixed sentence, no model.
          measure: { path: line ? 'handoff' : 'silent', analyserAvoidable: false, llmCalls: 0, inputTokens: 0, outputTokens: 0 },
        });
        await markFragmentsProcessed(tx, waiting.map((f) => f.id), job.data.messageId);
        // Jury fix C7 — a sender set aside is held in silence: nobody is handed anything, nobody alerted.
        if (hold === 'not_customer') return null;
        const said = [{ messageId: job.data.messageId, text: job.data.text || null },
          ...waiting.map((f) => ({ messageId: f.id, text: f.text }))];
        // Rule 176 — the quiet after a polite close: held in silence too, unless the words need a person.
        const needs = hold === 'quiet' ? quietButAsks(said) : null;
        if (hold === 'quiet' && needs === null) return null;
        // 0076 — his words, and the lines still waiting in his batch: a
        // deletion request among them is written down now, not filed under
        // "stopped" for the owner to notice.
        const handed = await handToPerson(repos, conversationId.value,
          hold === 'quiet' ? needs! : { kind: HOLD_REASON[hold as Exclude<TurnHold, 'quiet' | 'not_customer'>] }, said);
        const queued = line !== null && (await enqueueOutboundRow(tx, businessId.value, conversationId.value, line, 'employee')) !== null;
        return { ...handed, queued };
      });
      if (effects?.queued) await boss.send(QUEUES.outbound, { businessId: businessId.value, conversationId: conversationId.value }, { singletonKey: conversationId.value });
      await alertHandoff(businessId.value, conversationId.value, effects);
      return;
    }

    /**
     * ── G13 · SHE TYPED WHAT HE SAID, AND ASKED FOR AN ANSWER ─────────────
     *
     * A voice note the machine could not make out, corrected by a person. Her
     * words are the message from here on — provenance 'transcribed', because
     * the FIGURES in them are still one human's reading of a recording, and
     * M34.5 holds a price built on those for her.
     */
    if (job.data.answerOnly) {
      await runTurn({
        businessId: businessId.value, conversationId: conversationId.value,
        messageId: job.data.messageId, text: job.data.text, caption: null,
        provenance: 'transcribed', heard: null, seen: null, mediaId: null,
        fragmentIds: [], started, again: true,
      });
      return;
    }

    /**
     * ── G10c · A NUMBER SHE MAY NOT WRITE TO ───────────────────────────────
     *
     * Live in pilot mode, and this buyer is not on the owner's list. The send
     * gate would refuse any reply, so she writes none: before hearing, seeing
     * or a model call, the message is recorded as what it was and a person is
     * told. The owner decided this (2026-09-10): she can reply herself, or add
     * the number and hand the conversation back.
     */
    const unlisted = await withTenantTx(db, businessId.value, async (tx) =>
      unlistedDuringPilot(await pilotFactsFor(tx, businessId.value, conversationId.value)));
    if (unlisted) {
      const effects = await withTenantTx(db, businessId.value, async (tx) => {
        await lockConversation(tx, conversationId.value);
        const type = job.data.messageType ?? 'text';
        if (type === 'text') {
          await recordTypedMessage(tx, conversationId.value, job.data.messageId, job.data.text);
        } else {
          // Named, not opened: she was not allowed to read it either.
          await recordReceivedMessage(tx, conversationId.value, job.data.messageId, job.data.text || null,
            type === 'image' ? 'photo' : type === 'audio' ? 'voice' : (job.data.received ?? 'other'));
        }
        const d = inboundDisposition(type, job.data.received);
        if (d.kind === 'ignore') return null;      // a reaction asks nothing of anyone
        return handToPerson(tenantRepos(tx, businessId.value), conversationId.value, { kind: 'unlisted_number' },
          [{ messageId: job.data.messageId, text: job.data.text || null }]);
      });
      await alertHandoff(businessId.value, conversationId.value, effects);
      return;
    }

    /**
     * ── S6 (0202) · A SCORE, AFTER A SURVEY ────────────────────────────────
     *
     * Asked how it went after an order, the buyer answered with only a number from 1 to 5 within their 24 hours:
     * that is their answer. It is on the timeline and kept — no turn, no model — and it is thanked in one line, in
     * the language the question was asked in, where that line is signed (survey.ts); unsigned, nothing is said: a
     * known gap waiting on the signature. Anything more than the score ("5 more please") is an ordinary message.
     */
    if ((job.data.messageType ?? 'text') === 'text' && job.data.text) {
      const answered = await withTenantTx(db, businessId.value, async (tx) => {
        await lockConversation(tx, conversationId.value);
        const answer = await recordSurveyAnswer(tx, businessId.value, conversationId.value, { text: job.data.text, messageId: job.data.messageId, now: new Date() });
        if (!answer) return null;
        await recordTypedMessage(tx, conversationId.value, job.data.messageId, job.data.text);
        // The thank-you goes the assistant's way: through the send gate, which holds it while stopped, silenced or held;
        // only in a language whose disclosure is signed, and with the disclosure in front where this conversation has
        // not had it (rule 3: after an order the answer often opens a new one).
        const thanks = surveyThanksFor(answer.language, answer.business, rehearsal.surveyThanksSigned ?? SURVEY_THANKS_SIGNED);
        if (!thanks || !autonomyReleasedFor(thanks.locale)) return { queued: false };
        // Rule 149 — the opening sentence only where the operator switched it on (`disclose_first`).
        const told = ((await sql<{ at: Date | null }>`select ai_disclosure_delivered_at as at from conversations where id = ${conversationId.value}::uuid`
          .execute(tx)).rows[0]?.at ?? null) !== null || !(await disclosesFirst(tx, businessId.value));
        const disclosure = told ? null
          : disclosureFor({ detected: thanks.locale, name: await assistantNameOfConversation(tx, businessId.value, conversationId.value), business: answer.business });
        if (!told && !disclosure) return { queued: false };
        const body = disclosure ? withDisclosure(disclosure, thanks.text) : thanks.text;
        return { queued: (await enqueueOutboundRow(tx, businessId.value, conversationId.value, body, 'employee')) !== null };
      });
      if (answered) {
        if (answered.queued) await boss.send(QUEUES.outbound, { businessId: businessId.value, conversationId: conversationId.value }, { singletonKey: conversationId.value });
        return;
      }
    }

    // B24 — a voice note's or a photo's job retried after its turn committed (the queue's send below failed, a
    // deploy stopped the worker): nothing to hear or see again, nothing to pay for, nothing to answer twice. One
    // short read, no lock, closed before any download — like G10c's above.
    if ((job.data.messageType === 'audio' || job.data.messageType === 'image')
        && (await withTenantTx(db, businessId.value, (tx) => turnRecorded(tx, job.data.messageId)))) return;

    // M34 — a voice note is heard BEFORE the turn, outside the tenant
    // transaction: a download and a transcription are seconds of network, and
    // holding a conversation lock across them would serialise every other
    // buyer behind one slow provider.
    // T7 — each transcription is a paid call: counted, whether it heard anything or not.
    let transcriptions = 0;
    // WA (0120) — a business with its own WhatsApp number: its media are fetched with its own token.
    // Rule 167 — a Telegram, Instagram or Messenger file is read by its channel's handle, never with a WhatsApp token.
    const fromChannel = isChannelMediaId(job.data.mediaId) ? media.channel ?? null : null;
    const own = !fromChannel && media.ownMedia && (job.data.messageType === 'audio' || job.data.messageType === 'image')
      ? await media.ownMedia({ db, businessId: businessId.value })
      : null;
    // 0224 (Block 1 #11) — a practice photo or voice note: its bytes are kept on the copy and read back here, where a
    // channel's download would be; what it costs goes on the workspace's ledger, as every practice turn does (P5).
    const practice = isPracticeMediaId(job.data.mediaId) ? practiceMediaFetchers(db, businessId.value) : null;
    const mediaPayer: BusinessId = practice ? await practicePayerOf(db, businessId.value) : businessId.value;
    const heard = job.data.messageType === 'audio'
      ? await hearVoiceNote({
          transcriber: transcriber && ((a: Parameters<typeof transcriber>[0]) => { transcriptions++; return transcriber(a); }),
          audio: practice?.audio ?? fromChannel?.audio ?? own?.audio ?? audio,
        }, job.data.mediaId)
      : null;
    if (transcriptions > 0) await recordSpendAlone(db, mediaPayer, { llmCalls: transcriptions, inputTokens: 0, outputTokens: 0 }, { turn: false });

    // M4.5 — the same treatment for a photo, and for the same reason.
    const imageSource = practice?.image ?? fromChannel?.image ?? own?.image ?? mediaFetcher;
    const seen = job.data.messageType === 'image'
      ? await seeImage({
          image: imageSource
            ? productionImageDeps({ media: imageSource, vision, db, businessId: businessId.value })
            : undefined,
        }, {
          mediaId: job.data.mediaId, caption: job.data.text || null,
        })
      : null;
    // T7 — and so is looking at a photo.
    if (seen?.usage) await recordSpendAlone(db, mediaPayer, seen.usage, { turn: false });

    /**
     * ── CH7 · THE SHOP'S OWN POST, MATCHED TO A PRODUCT ─────────────────
     *
     * "price?" on a story, or a post shared with no words: the caption of the
     * shop's OWN post (Meta answers only for media its token's account owns)
     * is read with the workspace's Page token — outside any transaction, five
     * seconds at most — and looked at for one product's name or alias. One
     * product named: the turn runs with it named, on a line marked as what the
     * customer did. None, or several: nothing is guessed — words are answered
     * as before, and a post with no words goes to a person with its caption.
     * No model is asked; reading costs nothing on the ledger.
     */
    let post: { readonly caption: string | null; readonly match: PostMatch } | null = null;
    if (job.data.postId && postCaption) {
      const caption = await postCaption({ db, businessId: businessId.value, postId: job.data.postId });
      const match = caption
        ? matchCaption(caption, await withTenantTx(db, businessId.value, (tx) => catalogueNames(tx, businessId.value)))
        : { kind: 'none' as const };
      post = { caption, match };
    }
    const named = post?.match.kind === 'matched' ? post.match : null;

    /**
     * ── G2c · SOMETHING SHE CANNOT ANSWER FROM TEXT ─────────────────────
     *
     * A reaction, a sticker, a document, a video, a location. Each used to
     * reach the turn as an EMPTY STRING and get a reply: an answer to an emoji,
     * or a confident answer to a PDF nobody opened. `inboundDisposition`
     * decides, before any turn: ignore it, or hand it to a person with a name
     * for what arrived. Text, photos and voice notes carry on as before.
     */
    const disposition = inboundDisposition(job.data.messageType ?? 'text', job.data.received);
    if (disposition.kind === 'owner' && named
        && (disposition.received === 'shared_post' || disposition.received === 'story_reply')) {
      // CH7 — what he did, named: on the timeline as what arrived (and which
      // product of hers it was), and to the turn as a marked line, never as
      // words of his. Text he sent first goes first.
      await flushPendingText(businessId.value, conversationId.value, started);
      await withTenantTx(db, businessId.value, (tx) => recordReceivedMessage(tx, conversationId.value, job.data.messageId,
        job.data.text || null, disposition.received, named.name));
      await runTurn({
        businessId: businessId.value, conversationId: conversationId.value,
        messageId: job.data.messageId, text: postLine(disposition.received, named.name), caption: null,
        provenance: 'typed', heard: null, seen: null, mediaId: null, fragmentIds: [], started,
      });
      return;
    }
    if (disposition.kind !== 'answer') {
      await flushPendingText(businessId.value, conversationId.value, started);
      const effects = await withTenantTx(db, businessId.value, async (tx) => {
        await lockConversation(tx, conversationId.value);
        await recordReceivedMessage(tx, conversationId.value, job.data.messageId,
          job.data.text || null, disposition.received);
        if (disposition.kind === 'ignore') return null;
        return handToPerson(tenantRepos(tx, businessId.value), conversationId.value, {
          kind: 'media_unreadable', received: disposition.received,
          // CH7a — what it points at, when the provider said.
          ...(job.data.ref ? { ref: job.data.ref } : {}),
          // CH7 — and what the shop's own post says, read and matched to no one product.
          ...(captionShown(post?.caption) ? { caption: captionShown(post?.caption) } : {}),
        }, [{ messageId: job.data.messageId, text: job.data.text || null }]);
      });
      await alertHandoff(businessId.value, conversationId.value, effects);
      return;
    }

    /**
     * ── M51.1 · DEBOUNCE-AND-BATCH ──────────────────────────────────────
     *
     * ASSUMPTIONS P1, closed at last. A buyer sends "hello" / "price?" /
     * "the bags" / "5000pcs" in ten seconds; pg-boss serialises those four
     * jobs but does not merge them — verified against pg-boss 12 rather than
     * assumed — so each was analysed alone: meaningless input, four replies,
     * four times the tokens.
     *
     * A TEXT message now joins a batch instead of becoming a turn. The
     * fragment is persisted FIRST, so nothing is lost if this process dies
     * between recording it and deciding what to do with it.
     */
    if (heard === null && seen === null) {
      const decision = await withTenantTx(db, businessId.value, async (tx) => {
        // 5.4 — the first answer to the owner's private reply to a comment: which comment, only when certain (the
        // reply-to id, else exactly one such reply to this person), and the product it named on its own marked line.
        // Ambiguous or no single product: nothing guessed, and the Comments page says so.
        const commented = await attributeCommentReply(tx, businessId.value, conversationId.value, job.data.replyToMid ?? null);
        const fragment = {
          id: job.data.messageId,
          // CH7 — "price?" on a story of hers that names one product: the turn
          // reads which, on its own marked line. The timeline keeps his words alone.
          text: named ? `${job.data.text}\n${postLine('story_reply', named.name)}` : job.data.text,
          receivedAt: new Date(),
        };
        await recordFragment(tx, businessId.value, conversationId.value, commented?.productName
          ? { ...fragment, text: `${fragment.text}\n${commentLine(commented.productName)}` }
          : fragment);
        // G10a — and on the timeline, as he sent it, whatever batching does next.
        await recordTypedMessage(tx, conversationId.value, job.data.messageId, job.data.text);
        const pending = await pendingFragments(tx, conversationId.value);
        // Another wake already merged and answered these. Not an error — and
        // NOT a reason to schedule another wake, which is how a debounce turns
        // into a loop that never empties.
        if (pending.length === 0) return null;
        // FAIR — several workers take the queue, and when two of one
        // workspace's jobs are fetched at once the one kept is not always the
        // older: this wake can run before the message sent right after the
        // first has even been recorded. A message of THIS conversation still
        // waiting in the queue, not yet a fragment, belongs in this batch.
        const unrecorded = (await sql<{ n: number }>`
          select count(*)::int as n from pgboss.job j
           -- 'active' too: fetched in the same poll by another worker, and
           -- about to be put back because this job holds the workspace's slot.
           where j.name = ${QUEUES.inbound} and j.state in ('created', 'retry', 'active')
             and j.singleton_key = ${conversationId.value}
             and (${job.id ?? null}::uuid is null or j.id <> ${job.id ?? null}::uuid)
             and not exists (select 1 from message_fragments f where f.id = j.data->>'messageId')`
          .execute(tx)).rows[0]?.n ?? 0;
        // Rule 199 — the website chat is answered without the messaging apps' quiet wait.
        const channel = (await sql<{ channel: string }>`select channel from conversations where id = ${conversationId.value}::uuid`
          .execute(tx)).rows[0]?.channel ?? null;
        return { pending, unrecorded, config: batchConfigForChannel(await batchConfigFor(tx, businessId.value), channel) };
      });
      if (!decision) return;

      const now = new Date();
      let batch = decideBatch(decision.pending, now, decision.config);
      // …so the batch waits for it — a second at a time, and never past the
      // batch's own hard window, after which it is answered as it stands.
      const firstAt = Math.min(...decision.pending.map((f) => f.receivedAt.getTime()));
      if (batch.action === 'process' && decision.unrecorded > 0 && now.getTime() - firstAt < decision.config.maxWindowMs) {
        batch = { action: 'wait', checkAgainAt: new Date(Math.min(now.getTime() + 1_000, firstAt + decision.config.maxWindowMs)) };
      }
      if (batch.action === 'wait') {
        // He is still typing. Come back when the quiet would have elapsed, or
        // when the hard window closes — `decideBatch` decides which, and this
        // only carries its answer to the queue.
        await boss.send(QUEUES.inbound, job.data, {
          singletonKey: conversationId.value,
          startAfter: batch.checkAgainAt,
          retryLimit: 3,
          group: inboundGroup(businessId.value),
        });
        return;
      }

      // His whole thought, in the order he had it. The turn is attributed to
      // the fragment that CLOSED the batch: that is the message being answered.
      const closing = batch.fragmentIds[batch.fragmentIds.length - 1] as string;
      await runTurn({
        businessId: businessId.value, conversationId: conversationId.value,
        messageId: closing, text: batch.mergedText, caption: null,
        provenance: 'typed', heard: null, seen: null,
        fragmentIds: batch.fragmentIds, started,
      });
      return;
    }

    /**
     * A voice note or a photo is NOT merged into a text batch. Provenance is
     * the difference between a figure she typed and a figure a machine read
     * out of audio, and M34.5 treats those differently on purpose.
     *
     * It does FLUSH one, though: the text goes first, in the order he sent
     * it, and the media turn follows (`flushPendingText`).
     */
    await flushPendingText(businessId.value, conversationId.value, started);

    await runTurn({
      businessId: businessId.value, conversationId: conversationId.value,
      messageId: job.data.messageId,
      text: heard?.kind === 'heard' ? heard.transcript
        : seen?.kind === 'words' ? seen.text
        : job.data.text,
      caption: job.data.text || null,
      provenance: heard?.kind === 'heard' ? 'transcribed'
        : seen?.kind === 'words' ? 'photo' : 'typed',
      heard, seen, mediaId: job.data.mediaId ?? null, fragmentIds: [], started,
    });
  }

  // Dead letters become alerts, not silence: an exhausted retry is a page.
  for (const name of Object.values(QUEUES)) {
    await boss.work(`${name}.dead`, async ([job]: { data: unknown; id?: string }[]) => {
      if (!job) return;
      // D2 (2026-10-12) — the queue and the ids, never the job's data: an inbound job carries the buyer's
      // words, an outbound one the reply, an echo the customer and text, and the log is beyond any deletion.
      const ids = job.data as { businessId?: unknown; conversationId?: unknown } | null;
      console.error(`[DEAD LETTER] ${name}`, JSON.stringify({ job: job.id ?? null,
        businessId: typeof ids?.businessId === 'string' ? ids.businessId : null,
        conversationId: typeof ids?.conversationId === 'string' ? ids.conversationId : null }));
      // CC-10 — written down as its own kind of error, one per queue: the job
      // gave up. Never its data (a buyer's words ride in an inbound job), and
      // never an error alert that could not be delivered — that is the loop.
      if (!isAppErrorAlertJob(name, [job])) {
        const bid = (job.data as { businessId?: unknown } | null)?.businessId;
        void errors.report(deadLetter(name, job.id ?? '?'), `worker:${name}`,
          { businessId: typeof bid === 'string' ? bid : null });
      }
      // Never re-notify for a failed owner-notification — that would loop.
      if (name === QUEUES.notify) return;
      // Phase 8 of the warmth run — the owner's own "a message may not have
      // gone through" waits in the app now (QUIET_KINDS in pipeline/notify.ts):
      // the operator heard above, a message that did not go is on the Inbox's
      // "Did not send", and a turn that gave up hands its customer over below.
      // 0077 — and a turn that gave up is a buyer nobody answered: a person
      // does, told the way any hand-off is told (pipeline/received.ts). Only
      // the queue that runs turns. After the operator's alert, so a hand-off
      // that fails cannot silence it; it throws, and the dead letter retries.
      if (name === QUEUES.inbound) {
        const unanswered = unansweredIn(job.data);
        if (unanswered) {
          const effects = await withTenantTx(db, unanswered.businessId, (tx) =>
            handOverUnanswered(tx, tenantRepos(tx, unanswered.businessId), unanswered));
          await alertHandoff(unanswered.businessId, unanswered.conversationId, effects);
        }
      }
    });
  }

  return {
    db, boss, errors, watch, health, modelClient, ownKeys,
    primaryModel: {
      provider: aiProcessor(llm.baseURL).name, model: llm.model,
      fallback: fallbackLlm ? { provider: aiProcessor(fallbackLlm.baseURL).name, model: fallbackLlm.model } : null,
      fallbackOn,
    },
  };
}

// Exact-file check: a suffix match ('main.js') also fires when this module is
// IMPORTED by dist/main.js — found by the production start smoke test.
const isMain = process.argv[1] !== undefined &&
  import.meta.url === (await import('node:url')).pathToFileURL(process.argv[1]).href;
if (isMain) {
  const { DATABASE_URL, ANTHROPIC_API_KEY } = process.env;
  if (!DATABASE_URL || !ANTHROPIC_API_KEY) {
    console.error('DATABASE_URL and ANTHROPIC_API_KEY are required');
    process.exit(1);
  }
  // A development entrypoint; production runs `dist/main.js`, which validates
  // the environment before building these. This reads the same variables
  // without that validation, so a malformed value here fails at the first
  // media job rather than at boot.
  const env = process.env;
  const provider = env['WHATSAPP_PROVIDER'];
  await startWorker({
    DATABASE_URL, ANTHROPIC_API_KEY,
    ...(env['PUBLIC_BASE_URL'] ? { PUBLIC_BASE_URL: env['PUBLIC_BASE_URL'] } : {}),
    ...(env['PILOT_BUSINESS_ID'] ? { PILOT_BUSINESS_ID: env['PILOT_BUSINESS_ID'] } : {}),
  }, mediaPortsFor({
    provider: provider === 'meta' || provider === '360dialog' ? provider : 'disabled',
    META_WHATSAPP_ACCESS_TOKEN: env['META_WHATSAPP_ACCESS_TOKEN'],
    META_WHATSAPP_PHONE_NUMBER_ID: env['META_WHATSAPP_PHONE_NUMBER_ID'],
    META_APP_SECRET: env['META_APP_SECRET'],
    META_GRAPH_API_VERSION: env['META_GRAPH_API_VERSION'] ?? 'v23.0',
    D360_BASE_URL: env['D360_BASE_URL'],
    D360_API_KEY: env['D360_API_KEY'],
    TRANSCRIBE_API_KEY: env['TRANSCRIBE_API_KEY'],
    TRANSCRIBE_BASE_URL: env['TRANSCRIBE_BASE_URL'],
    LLM_BASE_URL: env['LLM_BASE_URL'],
    LLM_API_KEY: env['LLM_API_KEY'],
    TELEGRAM_BOT_TOKEN: env['TELEGRAM_BOT_TOKEN'],
  }));
  console.log('worker started');
}
