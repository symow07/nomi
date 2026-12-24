import { withTenantTx, lockConversation, type Db } from '../db/client.js';
import { tenantRepos } from '../db/repos.js';
import { ensureConversation, enqueueOutboundRow } from '../db/channels.js';
import { outreachFacts } from '../db/outreach.js';
import { gateOutreach, type OutreachRefusal } from '../core/outreach/gate.js';
import { normalizeIdentity, type IdentityError } from '../core/outreach/consent.js';
import type { TemplateState } from '../core/channel/window.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';

/**
 * Queue owner-authored first messages as outreach through the normal outbound worker.
 * Check gateOutreach here for immediate feedback and again at send time, when suppression
 * and daily limits may have changed. Never send directly through the provider.
 * The owner needs no draft approval and starting a conversation leaves ownership unchanged.
 */

export type WriteFirstDeps = {
  readonly db: Db;
  readonly now: () => Date;
  /** The bare re-drive tick: boss.send(QUEUES.outbound, {businessId, conversationId}). */
  readonly kickDrive: (businessId: string, conversationId: string) => Promise<void>;
  /** M39 — resolved at boot; one of the requirements the outreach gate reads. */
  readonly templateState: TemplateState;
};

export type WriteFirstOutcome =
  /** Queued through the one send path; the worker's gate decides the rest. */
  | 'queued'
  /** No subject or no message. A mail is both, and neither is invented here. */
  | 'empty'
  /**
   * There is no address row to send to. Until 0155 that was every address
   * another workspace already held (`client_channels` was unique on (channel,
   * identity) across ALL businesses); since then an address is each
   * workspace's own, and this names what is left — a row the store could not
   * write. Named rather than swallowed: `enqueueOutboundRow` returning null
   * used to read as success everywhere it happened.
   */
  | 'no_channel'
  | IdentityError
  | OutreachRefusal;

export type WriteFirstResult = {
  readonly outcome: WriteFirstOutcome;
  /** Present once a conversation exists, so the caller can link to it. */
  readonly conversationId: string | null;
};

/** Private: the one failure that must undo the rows written before it. */
class NoChannel extends Error {}

export async function writeFirst(
  deps: WriteFirstDeps,
  input: {
    readonly businessId: BusinessId;
    /**
     * E-mail only. A first WhatsApp message must be an approved TEMPLATE, and
     * this product sends none yet (M22 §B): a free-form row would be refused
     * `window_needs_owner` at send time, so accepting one here would take her
     * words and tell her later they could never have gone. Narrowed in the type
     * so no route can offer it by mistake.
     */
    readonly channel: 'email';
    readonly identity: string;
    readonly subject: string;
    readonly body: string;
    readonly actor: string;
    /** Her own name for him, so her inbox shows a person rather than a string. */
    readonly displayName?: string | null;
  },
): Promise<WriteFirstResult> {
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (!subject || !body) return { outcome: 'empty', conversationId: null };

  const identity = normalizeIdentity(input.channel, input.identity);
  if (!identity.ok) return { outcome: identity.error, conversationId: null };

  let result: WriteFirstResult;
  try {
    result = await withTenantTx(deps.db, input.businessId, async (tx): Promise<WriteFirstResult> => {
    const facts = await outreachFacts(tx, input.businessId, {
      channel: input.channel, identity: identity.value,
      templateState: deps.templateState, now: deps.now(),
      // Mail she queued a minute ago spends today's cap too (C4.b).
      counting: 'sent_or_queued',
    });
    const may = gateOutreach(facts);
    if (!may.ok) return { outcome: may.error, conversationId: null };

    const conv = await ensureConversation(
      tx, input.businessId, identity.value, input.displayName ?? null, input.channel,
    );
    await lockConversation(tx, conv.conversationId);
    const rowId = await enqueueOutboundRow(
      tx, input.businessId, conv.conversationId, body, 'outreach', { subject },
    );
    // Nothing to send to — and the client and conversation just created for him must not survive as an empty
    // thread in her inbox.
    if (rowId === null) throw new NoChannel();

    // Her name on the act, the subject on the row, and no message body in the
    // event — the `owner_reply` convention (M16.1).
    await tenantRepos(tx, input.businessId).events.append(
      conv.conversationId as ConversationId, 'wrote_first',
      { actor: input.actor, channel: input.channel },
    );
    return { outcome: 'queued', conversationId: conv.conversationId };
    });
  } catch (e) {
    if (e instanceof NoChannel) return { outcome: 'no_channel', conversationId: null };
    throw e;
  }

  if (result.outcome === 'queued' && result.conversationId) {
    await deps.kickDrive(input.businessId, result.conversationId);
  }
  return result;
}
