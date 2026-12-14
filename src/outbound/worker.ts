import { nextToSend, type OutboundRow } from './sequencer.js';
import { ownershipOf, aiMaySpeak } from '../core/conversation/ownership.js';
import {
  onSendFailure, isUncertainSend, SENDING_RECLAIM_MS,
} from '../core/channel/delivery.js';
import { GATE_REFUSALS, gateOutbound, cancelableOnTakeover, type GateRefusal, type Notice, type CommentPrivateReplyGate } from '../core/channel/sendGate.js';
import { channelSendPlan, sendPlan, type TemplateState } from '../core/channel/window.js';
import { tiktokMaySend, type TikTokHistory } from '../core/channel/tiktokLimits.js';
import type { OutreachInput } from '../core/outreach/gate.js';
import type { Locale } from '../core/owner/i18n/locale.js';
import { t } from '../core/owner/i18n/messages.js';
import type { MailAttachment, ChannelAdapter, OutboundProduct, SendResult } from '../channels/contract.js';
import { redactSecrets } from '../security/credentials.js';
import { carriesDisclosure } from '../core/conversation/disclosure.js';
import { carriesOurJson } from '../core/safety/rawOutput.js';
import type { PendingQuestion } from '../core/types/conversation.js';

/**
 * M3 — The outbound drive loop for ONE conversation. Ports in, effects out;
 * the caller (pg-boss job / test) owns the transactions and the conversation
 * advisory lock. Restart-safe: stuck 'sending' rows become 'uncertain', every
 * transition is recorded, and re-running a tick is always harmless.
 *
 * Audit batch 1 (A1) — three steps: `prepareConversationOutbound` (decide, mark
 * 'sending'), `callProvider` (the wire), `finishConversationOutbound` (record
 * the answer). Production commits the first before the second and holds no
 * transaction across the call; `driveConversationOutbound` runs all three on
 * one store.
 */

export type OutboundWorkRow = OutboundRow & {
  readonly to: string;
  /** Text, or the caption when `kind` is 'image'. */
  readonly body: string;
  /**
   * C4.a — 'outreach' is the third kind of authorship: a message that STARTS a
   * conversation, as against her employee answering a buyer ('employee') and
   * the owner typing herself ('owner'). Only this one faces the outreach gate,
   * and only this one counts against her daily outreach cap.
   */
  readonly origin: 'employee' | 'owner' | 'outreach';
  /** C4.a — which transport carries this row. Defaulted for every row written
   *  before e-mail existed, so the WhatsApp path reads exactly as it did. */
  readonly channel?: string;
  /** C4.a — what her buyer sees before he opens it. Null on WhatsApp, where
   *  the concept does not exist; required for a mail, which is why a row
   *  without one is refused rather than sent with something invented. */
  readonly subject?: string | null;
  /** C4.b — a schedule released this row, not a person (see `GateInput.automated`). */
  readonly automated?: boolean;
  readonly sendingSince: Date | null;
  /** M26 — 'text' (default), 'quote_card', or 'image'; 0226 — 'document' (a file Nomi serves, `mediaUrl` where); 0247 — 'audio' (a voice message, the same). */
  readonly kind?: string;
  /** M26 — where the picture is, for kind='image'. One of the owner's own
   *  product_images.url rows. Null for every text row. */
  readonly mediaUrl?: string | null;
  /** 0080 — the question this message asks the customer, if any. */
  readonly asks?: PendingQuestion | null;
  /** 0135 — one of the fixed sentences that must reach a buyer a person holds (sendGate.ts `Notice`). */
  readonly notice?: Notice | null;
  /** 0136 — a person decided this row should go: it may reopen a closed window with the template. */
  readonly approved?: boolean;
  /** Part B (5.3) — for kind='product': the catalogue item, or null when it no longer matches what Meta accepted. */
  readonly product?: OutboundProduct | null;
};

export type ConversationSendContext = {
  /** New-kind facts keyed by the persisted outbound id; never a conversation-wide permission. */
  readonly commentPrivateReplies?: Readonly<Record<string, Omit<CommentPrivateReplyGate, 'now' | 'channel'> & { readonly accountId: string }>>;
  readonly assignedTo: string | null;
  readonly paused: boolean;
  readonly lastInboundAt: Date | null;
  readonly template: TemplateState;
  /** M18.2 — the channel is in pilot mode (allowlist enforced). Absent is
   *  treated as enforced by the gate: fail-closed. */
  readonly pilotMode?: boolean;
  /** M18.2 — is this conversation's buyer on the active allowlist? */
  readonly recipientAllowed?: boolean;
  /** M18.5 — the tenant already sent its daily maximum. */
  readonly dailyCeilingReached?: boolean;
  /** M20.1 — the owner turned messaging on. Absent = not activated. */
  readonly activated?: boolean;
  /**
   * M34.6 — an ops `global_silence` flag is live (ops_flags, migration 0014).
   * REQUIRED, like the gate field it feeds: the whole defect this closes was a
   * kill switch nothing resolved, so no store gets to leave it unanswered.
   */
  readonly silenced: boolean;
  /**
   * 2026-09-27 — the owner stopped the assistant on every channel (0070).
   * REQUIRED for the same reason as `silenced`: a stop switch nothing resolved
   * is the defect, so no store gets to leave it unanswered.
   */
  readonly stopped: boolean;
  /** D4 (2026-10-12) — the subscription lapsed: the workspace is frozen, and nothing is sent. REQUIRED, like the stops. */
  readonly frozen: boolean;
  /**
   * C4.a — everything the OUTREACH gate needs about this buyer, for a message
   * that starts a conversation instead of continuing one.
   *
   * Optional because it is meaningless for a reply, and absent it is not
   * ignored: a row whose origin is 'outreach' with no facts here is REFUSED
   * (`outreach_unchecked`), never sent. A store that cannot answer the question
   * does not get to skip it.
   */
  readonly outreach?: OutreachInput;
  /**
   * C4.a — the BUYER's language, for the one thing in a mail he reads that is
   * not her words: the unsubscribe page behind the RFC 8058 headers. Absent
   * means unknown, and the caller names its own fallback rather than having one
   * assumed for him here.
   */
  readonly buyerLocale?: Locale;
  /**
   * C4.c — the Message-ID of his latest e-mail in this conversation, so a mail
   * sent into it (her answer to his reply) threads under his in his inbox
   * instead of arriving as a stranger's new message. Absent where he has not
   * written, which is every first mail.
   */
  readonly inReplyTo?: string;
  /**
   * WA-S — the business's APPROVED reopening template, chosen for this
   * customer. Present only on a WhatsApp conversation of a business whose own
   * number is live and has one approved; absent, a closed window stays closed.
   */
  readonly reopen?: { readonly name: string; readonly language: string; readonly params: readonly string[]; readonly text: string };
  /**
   * 0133 (docs/PRE-LAUNCH.md item 3) — who sends a first e-mail or follow-up, for its footer: the business's name,
   * its postal address (null until the profile has one), and the language it writes in. Present only when such a
   * mail is in this conversation's queue; a reply costs no extra query.
   */
  readonly sender?: { readonly businessName: string; readonly postalAddress: string | null; readonly locale: Locale };
  /**
   * 0135 — this buyer asked, on this channel, to stop being messaged: when
   * they last said it. The gate compares it with `lastInboundAt`. Absent or
   * null: they have not.
   */
  readonly optOut?: { readonly lastAskedAt: Date } | null;
  /**
   * 0153 — the language on record for this buyer (`clients.preferred_language`), read as the send gate needs it:
   * signed off by a native reader, or not. Absent: none on record.
   */
  readonly buyerLanguage?: 'reviewed' | 'unreviewed';
  /** 0215 — a TikTok conversation's own counts (tiktokLimits.ts); absent on any other channel. */
  readonly tiktok?: TikTokHistory;
};

/** The store port — DB-backed in production, in-memory in tests. Every
 * status change goes through transition() so the audit trail is structural. */
export type OutboundStore = {
  load(conversationId: string): Promise<{
    rows: readonly OutboundWorkRow[];
    ctx: ConversationSendContext;
  }>;
  transition(id: string, to: OutboundRow['status'], detail: string | null): Promise<void>;
  recordProviderId(id: string, providerMessageId: string): Promise<void>;
  /** Only the new kind: claim in this transaction, returning the stored provider comment id. */
  claimCommentPrivateReply?(id: string, now: Date): Promise<string | null>;
  scheduleRetry(id: string, delayMs: number, error: string): Promise<void>;
  deadLetter(id: string, error: string): Promise<void>;
  /** M22 — record a refused send so the owner can see it, with the reason it
   *  was actually refused for. Optional so in-memory test stores need not
   *  implement it. */
  recordRefusal?(outboundId: string, to: string, reason: RefusalReason): Promise<void>;
  /**
   * 0079 — the provider accepted a message carrying the disclosure: this
   * conversation's buyer has been told what is answering him. Written once
   * (the first time stays). Optional so in-memory test stores need not
   * implement it; the database store does (tests/integration/disclosure-delivered).
   */
  markDisclosureDelivered?(conversationId: string, at: Date): Promise<void>;
  /**
   * 0080 — a message left: the conversation's pending question becomes the
   * one it asks, or none. Optional so in-memory test stores need not implement
   * it; the database store does (db/pendingQuestion.ts).
   */
  markQuestionAsked?(conversationId: string, asks: PendingQuestion | null): Promise<void>;
  /**
   * WA-S — the row went as the reopening template: it records what the
   * customer actually received, and the words it carried wait in the owner's
   * reply box (CC-24) for the customer's answer. Optional: only WhatsApp.
   */
  reopenedWith?(id: string, conversationId: string, sentText: string, keptWords: string): Promise<void>;
};

/**
 * M22 — every way a queued message can end without reaching the buyer.
 *
 * Every `GateRefusal` value is `gateOutbound`'s own, carried through unchanged
 * — this adds no reason of its own and makes no decision. (The count used to be
 * written out here as "the six"; M34.6 added `silenced` and the sentence went
 * stale on the spot, which is why it now names no number.) The one reason that
 * is NOT the gate's, `window_needs_owner`, is the case the gate ALLOWS but only through a
 * template: `{ allow: true, viaTemplate: true }`. No template has been approved
 * with Meta, so the message cannot go, and calling that "allowed" in the
 * owner's audit trail would be the same lie this milestone exists to remove.
 */
export type RefusalReason =
  | GateRefusal | 'window_needs_owner' | 'media_unsupported'
  // C4.a — this build has no adapter for the row's channel, or the row is a
  // mail with no subject. Both are the product's own fault rather than hers,
  // and both are shown rather than swallowed.
  | 'channel_unavailable' | 'subject_missing' | 'no_unsubscribe'
  // 0133 — a first e-mail or follow-up from a business whose profile has no postal address yet.
  | 'no_postal_address'
  // C4.a — a first message whose permission could not be established at all.
  // Not a refusal BY the outreach gate: a refusal because the gate could not be
  // asked, which is the one honest answer when the facts are missing.
  | 'outreach_unchecked'
  // Part B (5.3) — a product card whose item no longer matches what Meta accepted.
  | 'product_changed';

/**
 * The same union as a list, DERIVED not restated.
 *
 * M42 — this lived in `api/web/refusals.ts` as a hand-written copy of
 * `GATE_REFUSALS` plus the two below, kept in step by a test asserting the two
 * were equal. That test caught the drift twice, which is two times more than a
 * transcription should ever be allowed to cost. It sits here because "every
 * reason the worker can write" is a fact about the worker, and because the read
 * model that renders it is forbidden from naming the gate at all.
 */
export const REFUSAL_REASONS: readonly RefusalReason[] = [
  ...GATE_REFUSALS,
  // From OUTSIDE the gate — both are ways a message the gate ALLOWED still did
  // not reach the buyer, reported by the send path rather than decided by it.
  'window_needs_owner', 'media_unsupported',
  // C4.a — and the four a first message can hit: no adapter for its channel, no
  // subject, no way out for a buyer who never wrote first, or no way to tell
  // whether he may be written to at all.
  'channel_unavailable', 'subject_missing', 'no_unsubscribe', 'outreach_unchecked',
  // 0133 — and a marketing e-mail with no postal address to carry.
  'no_postal_address',
  // Part B (5.3) — and a product card whose item changed since Meta accepted it.
  'product_changed',
];

/**
 * Audit batch 1 (A1) — A SEND, PREPARED: the row is already 'sending', and `call` is the one thing left that
 * leaves the building. The production drive commits the 'sending' mark, makes the call with no transaction or
 * lock held, and records the answer in a second transaction (`finishConversationOutbound`).
 */
export type PendingSend = {
  readonly row: OutboundWorkRow;
  readonly conversationId: string;
  readonly call: () => Promise<SendResult>;
  /** WA-S — it goes as the reopening template: what the customer receives instead of the row's words. */
  readonly reopenText?: string;
};
export type Prepared = { readonly effects: readonly DriveEffect[]; readonly send: PendingSend | null };

export type DriveEffect =
  /** 0052 — the provider was called and never answered; a person must decide. */
  | { readonly kind: 'uncertain'; readonly id: string }
  | { readonly kind: 'canceled'; readonly id: string; readonly reason: RefusalReason }
  | { readonly kind: 'sent'; readonly id: string; readonly providerMessageId: string }
  | { readonly kind: 'retry_scheduled'; readonly id: string; readonly delayMs: number }
  | { readonly kind: 'dead_lettered'; readonly id: string }
  | { readonly kind: 'failed_permanent'; readonly id: string }
  | { readonly kind: 'waiting'; readonly blockedOn: string; readonly recheckInMs: number }
  | { readonly kind: 'idle' };

/**
 * M22 — the ONE way a queued message stops here. Two writes, always both:
 * the row is canceled with the reason in `last_error` (which is what the
 * owner's surfaces read), and an audit row names the reason (which is what an
 * operator reads). Every refusal went through the first of these already; only
 * two of the six went through the second, so four of them left no trace an
 * owner could ever be shown.
 *
 * It decides nothing. `gateOutbound` has already decided; this records it.
 */
async function refuse(
  deps: { store: OutboundStore }, row: OutboundWorkRow, reason: RefusalReason,
): Promise<void> {
  await deps.store.transition(row.id, 'canceled', `canceled: ${reason}`);
  if (deps.store.recordRefusal) await deps.store.recordRefusal(row.id, row.to, reason);
}

/**
 * C4.a — WHICH TRANSPORT CARRIES THIS ROW.
 *
 * One adapter was enough while WhatsApp was the only channel. Rather than a
 * second send path — the thing this product refuses, because a message that
 * leaves outside the gate has no refusal story — the caller passes the
 * adapters it has, and the row's own `channel` chooses between them at the one
 * call site the guard rails pin. A row whose channel has no adapter here is
 * refused, not dropped: `channel_unavailable` is a real answer the owner can
 * be shown.
 */
export type AdapterFor = (channel: string) => ChannelAdapter | undefined;

/**
 * C4.a — the headers that give her buyer a way out, minted per message.
 *
 * A function rather than a column: the token is signed, and the signing key is
 * derived from the installation's secret, which belongs neither in core nor in
 * the store. The composition root has it (`src/main.ts`) and hands this down,
 * the same way it hands down the adapter.
 */
export type MailEnvelope = {
  /** The RFC 8058 pair, when there is a public address to send him to. */
  readonly headers: Readonly<Record<string, string>>;
  /** C4.c — the same signed token, for the provider to echo on its events. */
  readonly tag: string | null;
  /** 0133 — the same per-recipient unsubscribe address, for the link a person can SEE in a marketing e-mail's footer. */
  readonly unsubscribeUrl?: string | null;
};
export type MailHeadersFor = (
  row: OutboundWorkRow,
  /** The buyer's language, for the page the link goes to. */
  opts: { readonly locale: Locale },
) => MailEnvelope;

const adapterFor = (deps: { adapter?: ChannelAdapter; adapters?: AdapterFor }, channel: string | undefined)
  : ChannelAdapter | undefined => {
  const wanted = channel ?? 'whatsapp';
  if (deps.adapters) return deps.adapters(wanted);
  // One adapter and no map: it serves its own kind, and nothing else. No
  // adapter at all serves nothing — the row is refused, below, not dropped.
  return deps.adapter?.kind === wanted ? deps.adapter : undefined;
};

/** 0226 — what a document is called: the last segment of its address (`/inv/<token>/F-2026-0001.pdf`). */
export function documentFilename(url: string): string {
  try {
    const last = decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).at(-1) ?? '');
    return /^[A-Za-z0-9._-]{1,120}$/.test(last) ? last : 'document.pdf';
  } catch {
    return 'document.pdf';
  }
}

/** F1 — an address on Nomi's own public origin, over https: the only kind of picture that may be sent. */
export function servedByNomi(url: string, origin: string | null): boolean {
  if (!origin) return false;
  try {
    const u = new URL(url);
    const own = new URL(origin);
    return u.protocol === 'https:' && u.origin === own.origin;
  } catch {
    return false;
  }
}

/**
 * 0133 — the footer of a first e-mail or follow-up: the signature line, the business's name and postal address, and
 * the link that stops more of them, in the reader's language. Plain text, as every mail here is. No "-- " line above
 * it (rule 180): a blank line sets the footer apart, and no dash reaches a customer.
 */
export function marketingFooter(
  sender: { readonly businessName: string; readonly postalAddress: string | null }, unsubscribeUrl: string, locale: Locale,
): string {
  return ['', '', sender.businessName.trim(), (sender.postalAddress ?? '').trim(),
    t(locale, 'mail.footer.unsubscribe', { url: unsubscribeUrl })].join('\n');
}

export async function prepareConversationOutbound(
  deps: {
    /** WhatsApp, when the installation has it; the map answers for the rest. */
    store: OutboundStore; adapter?: ChannelAdapter; adapters?: AdapterFor;
    mailHeaders?: MailHeadersFor; now: () => Date;
    /**
     * F1 (docs/PRE-LAUNCH.md) — the one origin a picture may be sent from: Nomi's own public address
     * (PUBLIC_BASE_URL). Absent, no picture is sent.
     */
    mediaOrigin?: string | null;
    /**
     * 0226 — the bytes of a document row for a channel that attaches rather than fetches (e-mail): rendered on demand
     * from the address the row carries, inside the send's own call. Absent, a document to an e-mail address is refused.
     */
    documentBytes?: (url: string) => Promise<MailAttachment | null>;
  },
  conversationId: string,
): Promise<Prepared> {
  const effects: DriveEffect[] = [];
  const done = (fx: readonly DriveEffect[]): Prepared => ({ effects: fx, send: null });
  const { rows, ctx } = await deps.store.load(conversationId);
  const now = deps.now();

  // 1. Restart safety: a send that never reported back STOPS HERE (0052).
  //    It is not re-queued: the provider may have accepted it, and nothing in
  //    this process can tell. She is shown the message and decides whether it
  //    goes again — the one thing a machine must not choose on her behalf,
  //    because both answers can reach a buyer.
  const live: OutboundWorkRow[] = [];
  for (const r of rows) {
    if (r.status === 'sending' && isUncertainSend(r.sendingSince, now)) {
      await deps.store.transition(r.id, 'uncertain', 'interrupted: unknown whether it left');
      effects.push({ kind: 'uncertain', id: r.id });
      // Not pushed to `live`: an uncertain row is out of the pipeline until a
      // person puts it back, and it must not hold up the messages behind it.
    } else {
      live.push(r);
    }
  }

  // 2. Send-time suppression: takeover/pause cancels queued employee messages
  //    outright — a buyer must never hear from the employee after a human
  //    took over or the owner hit pause.
  // M47 — through the ONE predicate. This was a fourth inline copy of it,
  // written before M34.11 unified the other three and missed by that sweep.
  // It agreed for every value assigned_to can hold — a latent duplication, not
  // a live defect — and now there is nothing left to drift from.
  const humanOwns = !aiMaySpeak(ownershipOf(ctx.assignedTo));
  // D4 (2026-10-12) — frozen first: a lapsed workspace sends nothing, and the record says why (the gate
  // refuses every other row as frozen too).
  const suppressReason = ctx.frozen ? 'frozen' as const : humanOwns ? 'handed_off' as const : ctx.paused ? 'paused' as const : null;
  let active = live;
  if (suppressReason) {
    // M34.10 — WHICH rows are cancelable is `cancelableOnTakeover`'s decision,
    // not this loop's. The predicate was written twice — once there, once
    // inline here — and only this copy ran, so the tested one could have
    // drifted from the shipped one without a single failure. One rule, one
    // definition; this function decides what to DO about it.
    const doomed = new Set(cancelableOnTakeover(live, ownershipOf(ctx.assignedTo)));
    active = [];
    for (const r of live) {
      if (doomed.has(r.id)) {
        await refuse(deps, r, suppressReason);
        effects.push({ kind: 'canceled', id: r.id, reason: suppressReason });
      } else {
        active.push(r);
      }
    }
  }

  // 3. Ordering decision.
  const decision = nextToSend(active, now);
  if (decision.action === 'idle') {
    // A1 — a send still in flight (another drive, or one whose outcome could not be written) is looked at again
    // once it may be called uncertain: left alone, a row whose ending was lost would sit in 'sending' unseen.
    const inFlight = live.filter((r) => r.status === 'sending' && r.sendingSince !== null);
    if (inFlight.length > 0) {
      const oldest = inFlight.reduce((a, b) => (a.sendingSince!.getTime() <= b.sendingSince!.getTime() ? a : b));
      const due = SENDING_RECLAIM_MS - (now.getTime() - oldest.sendingSince!.getTime()) + 1_000;
      return done([...effects, { kind: 'waiting', blockedOn: oldest.id, recheckInMs: Math.max(1_000, due) }]);
    }
    return done([...effects, { kind: 'idle' }]);
  }
  if (decision.action === 'wait') {
    return done([...effects, { kind: 'waiting', blockedOn: decision.blockedOn, recheckInMs: decision.recheckInMs }]);
  }

  const candidate = active.find((r) => r.id === decision.id);
  if (!candidate) return done(effects); // row vanished mid-tick — next tick resolves

  // 4. Final gate: 24h window + suppression, evaluated at SEND time.
  //
  // C4.a — a message that STARTS a conversation answers to the outreach gate as
  // well, and it cannot be sent without the facts that gate needs. Refused here
  // rather than passed through unanswered: `gateOutbound` only asks the outreach
  // question when the field is present, so omitting it would be a silent send to
  // someone who may never have consented.
  if (candidate.origin === 'outreach' && !ctx.outreach) {
    await refuse(deps, candidate, 'outreach_unchecked');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'outreach_unchecked' }]);
  }
  // And the window is the CHANNEL's, not WhatsApp's — see `channelSendPlan`. 0215 — TikTok's is a COUNT, not a window:
  // its plan is open and its counts decide (`channelLimitReached`); with no counts read, nothing goes (fail closed).
  const onTikTok = candidate.channel === 'tiktok';
  const plan = onTikTok ? sendPlan('open', 'reply', 'none') : channelSendPlan(candidate.channel ?? 'whatsapp', ctx.lastInboundAt, now, ctx.template);
  const tiktokRefused = onTikTok && (!ctx.tiktok || !tiktokMaySend(ctx.tiktok, now).send);
  const comment = candidate.kind === 'comment_private_reply' ? ctx.commentPrivateReplies?.[candidate.id] : undefined;
  const gate = gateOutbound({
    ...(candidate.kind !== undefined ? { messageKind: candidate.kind } : {}),
    ...(comment ? { commentPrivateReply: { ...comment, channel: candidate.channel ?? '', now } } : {}),
    origin: candidate.origin,
    ...(carriesOurJson(candidate.body) ? { garbled: true } : {}),
    ...(candidate.origin === 'outreach' && ctx.outreach ? { outreach: ctx.outreach } : {}),
    ...(candidate.automated === true ? { automated: true } : {}),
    assignedTo: ctx.assignedTo,
    paused: ctx.paused,
    windowPlan: plan,
    // M18.2/M18.5 — pilot allowlist + daily ceiling. Both default to the SAFE
    // interpretation inside the gate when a store does not supply them.
    ...(ctx.pilotMode !== undefined ? { pilotMode: ctx.pilotMode } : {}),
    ...(ctx.recipientAllowed !== undefined ? { recipientAllowed: ctx.recipientAllowed } : {}),
    ...(ctx.dailyCeilingReached !== undefined ? { dailyCeilingReached: ctx.dailyCeilingReached } : {}),
    ...(tiktokRefused ? { channelLimitReached: true } : {}),
    // M20.1 — same fail-closed convention: a store that does not resolve
    // activation gets the safe answer.
    ...(ctx.activated !== undefined ? { activated: ctx.activated } : {}),
    // M34.6 — no conditional spread: the ops kill switch is required all the
    // way down, so there is no path on which it goes unresolved.
    silenced: ctx.silenced,
    // 0070 — the owner's Stop: required all the way down, like the ops switch.
    stopped: ctx.stopped,
    // D4 — frozen on lapse: required all the way down too.
    frozen: ctx.frozen,
    // 0135 — the line that answers a stop, or the hand-off sentence; and the buyer's stop itself.
    ...(candidate.notice ? { notice: candidate.notice } : {}),
    ...(ctx.optOut ? { optOut: { repliedSince: ctx.lastInboundAt !== null && ctx.lastInboundAt.getTime() > ctx.optOut.lastAskedAt.getTime() } } : {}),
    // 0153 — the buyer's language on record, and whether its disclosure was signed; and whether the owner sent this.
    ...(ctx.buyerLanguage ? { buyerLanguage: ctx.buyerLanguage } : {}),
    ...(candidate.approved === true ? { approved: true } : {}),
  });
  if (!gate.allow) {
    await refuse(deps, candidate, gate.reason);
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: gate.reason }]);
  }
  if (gate.viaTemplate) {
    /*
     * WA-S — the customer's 24 hours have passed, and the gate allows only an
     * approved template. A reply someone approved (the owner's own, or a draft
     * of the assistant's the owner approved) goes as the business's approved
     * REOPENING template, and its words wait in the owner's reply box for the
     * customer's answer, which opens the window again. Never an automated
     * follow-up or a first message: no one approved those, and rule 3's
     * disclosure cannot ride on a template. Never a picture: a template is not
     * the photograph. Anything else is refused as before — recorded, never
     * quietly dropped.
     */
    const tAdapter = adapterFor(deps, candidate.channel);
    // 0136 — "a reply someone approved" is now what the row says, not what
    // its origin suggests: an automatic reply that waited past the 24 hours
    // went as the template too, and nobody had approved it.
    if (ctx.reopen && tAdapter?.sendTemplate && candidate.automated !== true
        && candidate.origin !== 'outreach' && candidate.kind !== 'image' && candidate.kind !== 'document'
        && candidate.kind !== 'product'
        && (candidate.origin === 'owner' || candidate.approved === true)) {
      await deps.store.transition(candidate.id, 'sending', null);
      const reopen = ctx.reopen;
      const sendTemplate = tAdapter.sendTemplate.bind(tAdapter);
      return {
        effects,
        send: {
          row: candidate, conversationId, reopenText: reopen.text,
          call: () => sendTemplate(candidate.to, { name: reopen.name, language: reopen.language, params: reopen.params }),
        },
      };
    }
    await refuse(deps, candidate, 'window_needs_owner');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'window_needs_owner' }]);
  }

  // 5. Send, with the transition recorded on both sides of the wire.
  //
  // M26 — a picture goes out through THIS path and no other: same ordering,
  // same gate above, same transitions, same retry classification. The only
  // branch is which adapter call carries it.
  //
  // An image row whose adapter cannot send media is REFUSED, never downgraded
  // to its caption: a caption without its picture is a different message from
  // the one the owner approved, and sending it would be exactly the quiet
  // substitution this product exists to not do.
  //
  // F1 (docs/PRE-LAUNCH.md) — and only a picture Nomi itself serves. The provider fetches the address it is handed:
  // one on another host would have that host told who is being sent what, and when — the same third-party rule the
  // owner's own pages keep (thirdParty.ts `mayLoad`). Nothing queues a picture today; this holds for the day
  // something does. Refused like a picture that cannot be carried, never sent as its caption.
  if (candidate.kind === 'image') {
    if (!candidate.mediaUrl || !servedByNomi(candidate.mediaUrl, deps.mediaOrigin ?? null) || !adapterFor(deps, candidate.channel)?.sendMedia) {
      await refuse(deps, candidate, 'media_unsupported');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'media_unsupported' }]);
    }
  }
  // 0226 — a DOCUMENT (an invoice as a PDF) the same way: only from Nomi's own address, and only through an adapter
  // that carries files — or a mail, which attaches the bytes rendered from that address. Never sent as its caption.
  if (candidate.kind === 'document') {
    const a = adapterFor(deps, candidate.channel);
    const carried = a?.sendDocument !== undefined || (a?.sendMail !== undefined && deps.documentBytes !== undefined);
    if (!candidate.mediaUrl || !servedByNomi(candidate.mediaUrl, deps.mediaOrigin ?? null) || !carried) {
      await refuse(deps, candidate, 'media_unsupported');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'media_unsupported' }]);
    }
  }
  // 0247 — a VOICE MESSAGE the same way: only from Nomi's own address, and only through an adapter that carries audio.
  if (candidate.kind === 'audio') {
    const a = adapterFor(deps, candidate.channel);
    if (!candidate.mediaUrl || !servedByNomi(candidate.mediaUrl, deps.mediaOrigin ?? null) || !a?.sendAudio) {
      await refuse(deps, candidate, 'media_unsupported');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'media_unsupported' }]);
    }
  }
  // Part B (5.3) — a PRODUCT CARD the same way: only with its item still matching what Meta accepted, and only
  // through an adapter that carries one. Never sent as its transcript words.
  if (candidate.kind === 'product') {
    if (!candidate.product) {
      await refuse(deps, candidate, 'product_changed');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'product_changed' }]);
    }
    const pAdapter = adapterFor(deps, candidate.channel);
    // No adapter at all falls through to C4.a's refusal below, as a text row's would.
    if (pAdapter && !pAdapter.sendProduct) {
      await refuse(deps, candidate, 'media_unsupported');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'media_unsupported' }]);
    }
  }
  // C4.a — the adapter this row's channel needs, and the refusals that follow
  // from not having one. Both are refusals rather than throws: a queued row
  // that cannot be carried is something the owner must be able to see.
  const adapter = adapterFor(deps, candidate.channel);
  if (!adapter) {
    await refuse(deps, candidate, 'channel_unavailable');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'channel_unavailable' }]);
  }
  // This kind has no DM fallback. The adapter and locked facts must name the same account.
  if (candidate.kind === 'comment_private_reply') {
    if (adapter.kind !== 'instagram' || !adapter.sendCommentPrivateReply
      || adapter.commentPrivateReplyAccountId !== comment?.accountId) {
      await refuse(deps, candidate, 'channel_unavailable');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'channel_unavailable' }]);
    }
    if (!deps.store.claimCommentPrivateReply) {
      await refuse(deps, candidate, 'comment_unchecked');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'comment_unchecked' }]);
    }
    const commentId = await deps.store.claimCommentPrivateReply(candidate.id, now);
    if (!commentId) {
      await refuse(deps, candidate, 'comment_used');
      return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'comment_used' }]);
    }
    await deps.store.transition(candidate.id, 'sending', null);
    const sendComment = adapter.sendCommentPrivateReply.bind(adapter);
    return { effects, send: { row: candidate, conversationId, call: () => sendComment(commentId, candidate.body) } };
  }
  const asMail = adapter.sendMail !== undefined;
  if (asMail && !candidate.subject) {
    // A mail with no subject is not the message she wrote, and inventing one
    // would invent the only part her buyer sees before opening it.
    await refuse(deps, candidate, 'subject_missing');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'subject_missing' }]);
  }
  // 'en' is the fallback for a buyer whose language nothing has observed yet —
  // named here, at the one place that needs one, rather than assumed in the
  // store where a null would quietly become a claim about him.
  const envelope: MailEnvelope = asMail && deps.mailHeaders
    ? deps.mailHeaders(candidate, { locale: ctx.buyerLocale ?? 'en' })
    : { headers: {}, tag: null };
  const headers: Readonly<Record<string, string>> = {
    ...envelope.headers,
    ...(asMail && ctx.inReplyTo
      ? { 'In-Reply-To': `<${ctx.inReplyTo}>`, References: `<${ctx.inReplyTo}>` } : {}),
  };
  // A message to someone who never wrote to her MUST carry a way out. RFC 8058
  // is the buyer's, not ours to weigh: an outreach mail without it does not go,
  // and she is told why rather than discovering it from a complaint.
  //
  // C4.c — asked of the unsubscribe header BY NAME. It was "no headers at all",
  // which a threading header would have satisfied: a mail with In-Reply-To and
  // no way out would have gone.
  if (asMail && candidate.origin === 'outreach' && !('List-Unsubscribe' in envelope.headers)) {
    await refuse(deps, candidate, 'no_unsubscribe');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'no_unsubscribe' }]);
  }
  /*
   * 0133 (docs/PRE-LAUNCH.md item 3) — A FIRST E-MAIL OR FOLLOW-UP CARRIES, IN ITS OWN TEXT, A WAY OUT A PERSON CAN
   * SEE AND THE SENDER'S POSTAL ADDRESS. The header above is read by a mail client; the law in many places asks for
   * both in the mail itself. The business is the sender and owns that duty; this is the plumbing that discharges it,
   * the same for one business or ten thousand. Without the address the mail does not go, and the owner is told what
   * to add: a mail that cannot comply is refused, never sent as it is.
   */
  const marketing = asMail && candidate.origin === 'outreach';
  if (marketing && !ctx.sender?.postalAddress?.trim()) {
    await refuse(deps, candidate, 'no_postal_address');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'no_postal_address' }]);
  }
  if (marketing && !envelope.unsubscribeUrl) {
    await refuse(deps, candidate, 'no_unsubscribe');
    return done([...effects, { kind: 'canceled', id: candidate.id, reason: 'no_unsubscribe' }]);
  }
  const mailText = marketing
    ? candidate.body + marketingFooter(ctx.sender!, envelope.unsubscribeUrl!, ctx.buyerLocale ?? ctx.sender!.locale)
    : candidate.body;

  // A1 — 'sending' is written HERE, and the production drive commits it before the provider is called: a crash or a
  // deploy during the call leaves this row 'sending' — it becomes 'uncertain' and the owner decides — instead of
  // rolling it back to 'queued', which sent it again.
  await deps.store.transition(candidate.id, 'sending', null);
  const mediaUrl = candidate.kind === 'image' ? candidate.mediaUrl ?? null : null;
  const documentUrl = candidate.kind === 'document' ? candidate.mediaUrl ?? null : null;
  const audioUrl = candidate.kind === 'audio' ? candidate.mediaUrl ?? null : null;
  const product = candidate.kind === 'product' ? candidate.product ?? null : null;
  const sendMail = adapter.sendMail?.bind(adapter);
  const mail = (attachments: readonly MailAttachment[] | undefined): Promise<SendResult> =>
    sendMail!({ to: candidate.to, subject: candidate.subject ?? '', text: mailText, headers, tag: envelope.tag, ...(attachments ? { attachments } : {}) });
  const call = async (): Promise<SendResult> => {
    if (candidate.kind === 'product') {
      return product && adapter.sendProduct ? adapter.sendProduct(candidate.to, product) : { ok: false, retryable: false, error: 'product card unavailable' };
    }
    // 0247 — a voice message goes as audio or not at all: never as an empty line of text.
    if (candidate.kind === 'audio') {
      return audioUrl && adapter.sendAudio ? adapter.sendAudio(candidate.to, { url: audioUrl }) : { ok: false, retryable: false, error: 'voice message unavailable' };
    }
    if (asMail && sendMail) {
      if (!documentUrl) return mail(undefined);
      // The bytes are made here, in the call itself, so no provider is contacted while they are missing.
      const attachment = deps.documentBytes ? await deps.documentBytes(documentUrl) : null;
      return attachment ? mail([attachment]) : { ok: false, retryable: false, error: 'document unavailable' };
    }
    if (documentUrl && adapter.sendDocument) return adapter.sendDocument(candidate.to, { url: documentUrl, filename: documentFilename(documentUrl), caption: candidate.body });
    if (mediaUrl && adapter.sendMedia) return adapter.sendMedia(candidate.to, { url: mediaUrl, caption: candidate.body });
    return adapter.sendText(candidate.to, candidate.body);
  };
  return { effects, send: { row: candidate, conversationId, call } };
}

/**
 * Audit batch 1 (A1) — the provider's answer, recorded. The production drive calls this in a transaction of its
 * own, AFTER the call; the row may have moved meanwhile (a concurrent drive called it uncertain, an erasure took
 * it), and that is read first.
 */
export async function finishConversationOutbound(
  deps: { store: OutboundStore; now: () => Date }, send: PendingSend, result: SendResult,
): Promise<readonly DriveEffect[]> {
  const { row: candidate, conversationId } = send;
  const { rows } = await deps.store.load(conversationId);
  const current = rows.find((r) => r.id === candidate.id);
  // Erased while it was on the wire (Practice's Start over, a deletion): there is nothing left to write on.
  if (!current) return [];
  if (result.ok) {
    await deps.store.recordProviderId(candidate.id, result.providerMessageId);
    if (send.reopenText !== undefined) await deps.store.reopenedWith?.(candidate.id, conversationId, send.reopenText, candidate.body);
    await deps.store.transition(candidate.id, 'sent', null);
    if (send.reopenText !== undefined) {
      // The template asks nothing Nomi can read.
      await deps.store.markQuestionAsked?.(conversationId, null);
    } else {
      // 0079 — the buyer has been TOLD: a message carrying the disclosure left,
      // whoever wrote it and whichever mode sent it. Here and nowhere else — a
      // queued, refused or failed one told him nothing.
      if (carriesDisclosure(candidate.body)) await deps.store.markDisclosureDelivered?.(conversationId, deps.now());
      // 0080 — and what it ASKED is now what the customer was asked: a "yes"
      // that follows answers this. The owner's own words ask nothing Nomi can
      // read, so they clear it.
      await deps.store.markQuestionAsked?.(conversationId, candidate.origin === 'employee' ? candidate.asks ?? null : null);
    }
    return [{ kind: 'sent', id: candidate.id, providerMessageId: result.providerMessageId }];
  }
  // Already called uncertain while the call ran: a failure now is no news — the owner's question stands.
  if (current.status === 'uncertain') return [{ kind: 'uncertain', id: candidate.id }];
  return [await failedSend(deps, candidate, result)];
}

/** The provider call itself. A call that THROWS (a bug, never a provider's answer) may have left: uncertain. */
export async function callProvider(send: PendingSend): Promise<SendResult> {
  try {
    return await send.call();
  } catch (e) {
    return { ok: false, retryable: false, uncertain: true, error: redactSecrets(`the send failed unexpectedly: ${String(e)}`).slice(0, 300) };
  }
}

/**
 * The whole tick in one go — for a caller that owns ONE store (the tests, and anything in-memory). The production
 * drive (`src/main.ts`) runs the same three steps with the provider call outside any transaction.
 */
export async function driveConversationOutbound(
  deps: Parameters<typeof prepareConversationOutbound>[0], conversationId: string,
): Promise<readonly DriveEffect[]> {
  const prepared = await prepareConversationOutbound(deps, conversationId);
  if (!prepared.send) return prepared.effects;
  const result = await callProvider(prepared.send);
  return [...prepared.effects, ...(await finishConversationOutbound(deps, prepared.send, result))];
}

/** A provider refusal or silence: retried, dead-lettered or failed by the one rule (`onSendFailure`). */
async function failedSend(
  deps: { store: OutboundStore }, candidate: OutboundWorkRow,
  result: { readonly retryable: boolean; readonly error: string; readonly uncertain?: true },
): Promise<DriveEffect> {
  const attempts = candidate.attempts + 1;
  const failure = onSendFailure({ retryable: candidate.kind === 'comment_private_reply' ? false : result.retryable, error: result.error }, attempts);
  // Provider error text passes through redaction BEFORE any sink — persistence
  // (last_error) and logs must never carry secret-shaped content (audit M3).
  const safeError = redactSecrets(result.error);
  // B5 — the provider may have accepted it (no answer in time, a yes with no id): never sent again by a machine.
  // The row stops where a crash would have left it, and the owner is shown it and decides (0052).
  if (result.uncertain === true) {
    await deps.store.transition(candidate.id, 'uncertain', `no answer: ${safeError}`);
    return { kind: 'uncertain', id: candidate.id };
  }
  if (failure.kind === 'retry') {
    await deps.store.transition(candidate.id, 'queued', `retry ${attempts}: ${safeError}`);
    await deps.store.scheduleRetry(candidate.id, failure.delayMs, safeError);
    return { kind: 'retry_scheduled', id: candidate.id, delayMs: failure.delayMs };
  }
  await deps.store.transition(candidate.id, 'failed', safeError);
  if (failure.kind === 'dead_letter') {
    await deps.store.deadLetter(candidate.id, safeError);
    return { kind: 'dead_lettered', id: candidate.id };
  }
  return { kind: 'failed_permanent', id: candidate.id };
}
