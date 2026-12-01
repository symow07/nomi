import { sql } from 'kysely';
import { withTenantTx, lockConversation, type Db, type Tx } from '../db/client.js';
import { tenantRepos } from '../db/repos.js';
import { enqueueOutboundRow } from '../db/channels.js';
import { productPhotoToken, productPhotoUrl, PHOTO_CHANNELS } from '../db/productPhotos.js';
import { isWebm, webmOpusToOgg } from '../core/media/oggOpus.js';
import { keepReplyFile, replyFileType, replyFileUrl, REPLY_KIND_MAX_BYTES } from '../db/replyFiles.js';
import { voiceTypeCarried, typeCarried, replyFileKind, type ReplyFileKind } from '../core/media/replyKinds.js';
import { productCardSnapshot, productCardText, recordProductCard } from '../db/waProductCard.js';
import { ownershipOf, ownerMayReply, type ConversationOwnership } from '../core/conversation/ownership.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';

/**
 * M16.1 — Owner reply during a human takeover.
 *
 * The owner's message goes through the ONE outbound path — exactly as an AI
 * reply does:
 *     ownerReply → enqueueOutboundRow(origin='owner') → QUEUES.outbound worker → adapter
 * There is no direct send and no owner-specific sender. `kickDrive` fires the
 * existing bare re-drive tick so the worker delivers the queued row.
 *
 * Allowed ONLY when the owner holds control (assigned_to = owner). If the AI
 * owns it, or a handoff is still unclaimed, the reply is refused — a human must
 * take over first.
 */

export type OwnerReplyDeps = {
  readonly db: Db;
  readonly now: () => Date;
  /** The existing bare re-drive tick: boss.send(QUEUES.outbound, {businessId, conversationId}). */
  readonly kickDrive: (businessId: string, conversationId: string) => Promise<void>;
};

export type OwnerReplyOutcome =
  | 'sent'            // enqueued through the one outbound path
  | 'empty'           // nothing to send
  | 'not_found'       // no such conversation for this tenant
  | 'ai_owned'        // the AI owns it — cannot inject an owner message
  | 'must_take_over'  // handed off but not yet claimed — take over first
  | 'no_channel';     // conversation has no channel identity to send to

export type OwnerReplyResult = { readonly outcome: OwnerReplyOutcome; readonly ownership: ConversationOwnership | null };

async function currentOwnership(tx: Tx, businessId: BusinessId, conversationId: string): Promise<ConversationOwnership | null> {
  const r = await sql<{ assigned_to: string | null }>`
    select assigned_to from conversations
     where id = ${conversationId} and business_id = ${businessId} limit 1
  `.execute(tx);
  const row = r.rows[0];
  return row ? ownershipOf(row.assigned_to) : null;
}

export async function ownerReply(deps: OwnerReplyDeps, input: { businessId: BusinessId; conversationId: string; text: string; actor: string }): Promise<OwnerReplyResult> {
  const text = input.text.trim();
  if (!text) return { outcome: 'empty', ownership: null };

  const result = await withTenantTx(deps.db, input.businessId, async (tx): Promise<{ outcome: OwnerReplyOutcome; ownership: ConversationOwnership | null }> => {
    const cur = await currentOwnership(tx, input.businessId, input.conversationId);
    if (cur === null) return { outcome: 'not_found', ownership: null };
    // The ownership gate IS the safety boundary — an owner cannot bypass it.
    if (cur === 'AI') return { outcome: 'ai_owned', ownership: cur };
    if (!ownerMayReply(cur)) return { outcome: 'must_take_over', ownership: cur };

    await lockConversation(tx, input.conversationId);
    const cid = input.conversationId as ConversationId;
    // THE one send path. origin='owner' distinguishes it in the transcript.
    const rowId = await enqueueOutboundRow(tx, input.businessId, input.conversationId, text, 'owner');
    if (rowId === null) return { outcome: 'no_channel', ownership: cur };

    // Audit: actor + action + timestamp only — no message body, no sensitive data.
    await tenantRepos(tx, input.businessId).events.append(cid, 'owner_reply', { actor: input.actor });
    return { outcome: 'sent', ownership: cur };
  });

  // Fire the existing drive tick AFTER commit so the worker delivers the queued row.
  if (result.outcome === 'sent') {
    await deps.kickDrive(input.businessId, input.conversationId);
  }
  return result;
}

/**
 * Phase 2d (0152) — the owner sends a product's photo, through the same ONE path as their words: the same
 * ownership gate (held by a person who may reply), the same queue, origin 'owner'. The row is a picture
 * (`kind = 'image'`) at the address Nomi serves it at, with no caption — Instagram and Messenger carry none.
 * On a channel that cannot carry a picture, nothing is queued and the owner is told.
 */
export type OwnerPhotoOutcome = OwnerReplyOutcome | 'no_photo' | 'no_address' | 'photo_unsupported';

export async function ownerPhoto(
  deps: OwnerReplyDeps,
  input: { businessId: BusinessId; conversationId: string; productId: string; actor: string; publicBaseUrl: string | null | undefined },
): Promise<{ readonly outcome: OwnerPhotoOutcome; readonly ownership: ConversationOwnership | null }> {
  const result = await withTenantTx(deps.db, input.businessId, async (tx): Promise<{ outcome: OwnerPhotoOutcome; ownership: ConversationOwnership | null }> => {
    const cur = await currentOwnership(tx, input.businessId, input.conversationId);
    if (cur === null) return { outcome: 'not_found', ownership: null };
    if (cur === 'AI') return { outcome: 'ai_owned', ownership: cur };
    if (!ownerMayReply(cur)) return { outcome: 'must_take_over', ownership: cur };
    const channel = (await sql<{ channel: string }>`
      select channel from conversations where id = ${input.conversationId}::uuid and business_id = ${input.businessId}`
      .execute(tx)).rows[0]?.channel ?? null;
    if (!channel || !PHOTO_CHANNELS.includes(channel)) return { outcome: 'photo_unsupported', ownership: cur };
    const token = /^[0-9a-f-]{36}$/i.test(input.productId) ? await productPhotoToken(tx, input.productId) : null;
    if (!token) return { outcome: 'no_photo', ownership: cur };
    const url = productPhotoUrl(input.publicBaseUrl, token);
    if (!url) return { outcome: 'no_address', ownership: cur };

    await lockConversation(tx, input.conversationId);
    const rowId = await enqueueOutboundRow(tx, input.businessId, input.conversationId, '', 'owner', null, null, null, false, { url });
    if (rowId === null) return { outcome: 'no_channel', ownership: cur };
    // Audit: who, and which product's photo — no picture, no customer data.
    await tenantRepos(tx, input.businessId).events.append(input.conversationId as ConversationId, 'owner_photo', { actor: input.actor, productId: input.productId });
    return { outcome: 'sent', ownership: cur };
  });
  if (result.outcome === 'sent') await deps.kickDrive(input.businessId, input.conversationId);
  return result;
}

/**
 * 0246 — the person holding the conversation sends a FILE of their own (a picture, a PDF) or a VOICE MESSAGE they
 * recorded, through the same ONE path as their words: the ownership gate, the conversation lock, the one writer,
 * origin 'owner', the drive kicked after commit. The bytes say what they are; `as` says which button sent them, so a
 * recording is never taken for a file nor a file for a recording. The bytes are kept (`reply_files`) and the row
 * carries their address on this installation, which the worker checks again before anything leaves.
 */
export type OwnerFileOutcome = OwnerReplyOutcome | 'empty' | 'too_large' | 'not_a_file' | 'not_a_voice' | 'voice_format' | 'file_unsupported' | 'no_address';

export async function ownerFile(
  deps: OwnerReplyDeps,
  input: {
    businessId: BusinessId; conversationId: string; bytes: Uint8Array; filename: string | null; as: 'file' | 'voice';
    actor: string; publicBaseUrl: string | null | undefined;
  },
): Promise<{ readonly outcome: OwnerFileOutcome; readonly ownership: ConversationOwnership | null; readonly kind?: ReplyFileKind }> {
  type R = { outcome: OwnerFileOutcome; ownership: ConversationOwnership | null; kind?: ReplyFileKind };
  const result = await withTenantTx(deps.db, input.businessId, async (tx): Promise<R> => {
    const cur = await currentOwnership(tx, input.businessId, input.conversationId);
    if (cur === null) return { outcome: 'not_found', ownership: null };
    if (cur === 'AI') return { outcome: 'ai_owned', ownership: cur };
    if (!ownerMayReply(cur)) return { outcome: 'must_take_over', ownership: cur };
    if (input.bytes.length === 0) return { outcome: 'empty', ownership: cur };
    // Chrome records Opus in WebM, which no channel takes: the same sound is moved into an Ogg file, unchanged.
    const bytes = input.as === 'voice' && isWebm(input.bytes) ? webmOpusToOgg(input.bytes) : input.bytes;
    if (!bytes) return { outcome: 'not_a_voice', ownership: cur };
    const type = replyFileType(bytes);
    const kind = type ? replyFileKind(type) : null;
    if (!type || !kind || (kind === 'audio') !== (input.as === 'voice')) {
      return { outcome: input.as === 'voice' ? 'not_a_voice' : 'not_a_file', ownership: cur };
    }
    if (bytes.length > REPLY_KIND_MAX_BYTES[kind]) return { outcome: 'too_large', ownership: cur, kind };
    const channel = (await sql<{ channel: string }>`
      select channel from conversations where id = ${input.conversationId}::uuid and business_id = ${input.businessId}`
      .execute(tx)).rows[0]?.channel ?? null;
    if (!typeCarried(channel, type)) return { outcome: 'file_unsupported', ownership: cur, kind };
    if (kind === 'audio' && !voiceTypeCarried(channel, type)) return { outcome: 'voice_format', ownership: cur, kind };
    if (!replyFileUrl(input.publicBaseUrl, '/')) return { outcome: 'no_address', ownership: cur, kind };

    await lockConversation(tx, input.conversationId);
    const kept = await keepReplyFile(tx, input.businessId, input.conversationId, bytes, type, input.filename, input.actor);
    const url = replyFileUrl(input.publicBaseUrl, kept.path)!;
    const rowId = await enqueueOutboundRow(tx, input.businessId, input.conversationId, '', 'owner', null, null, null, false, { url, kind });
    // No channel identity: nothing was queued, and the kept bytes go with the transaction.
    if (rowId === null) throw new NoChannel();
    // Audit: who, and what kind of thing — no name, no bytes, no customer data.
    await tenantRepos(tx, input.businessId).events.append(input.conversationId as ConversationId, 'owner_file', { actor: input.actor, kind });
    return { outcome: 'sent', ownership: cur, kind };
  }).catch((e: unknown): R => {
    if (e instanceof NoChannel) return { outcome: 'no_channel', ownership: null };
    throw e;
  });
  if (result.outcome === 'sent') await deps.kickDrive(input.businessId, input.conversationId);
  return result;
}
class NoChannel extends Error {}

/**
 * Part B (5.3) — the owner sends ONE product of their linked WhatsApp catalogue as a product card, through the same
 * ONE path as their words: the same ownership gate, the conversation lock, the one writer, origin 'owner', the drive
 * kicked after commit. The row's body is what the transcript shows ("Product card: {name}, {price}", from the
 * snapshot); the item is kept beside it and checked again by the worker before anything leaves. WhatsApp only.
 */
export type OwnerProductCardOutcome = OwnerReplyOutcome | 'card_unsupported' | 'not_sendable';

export async function ownerProductCard(
  deps: OwnerReplyDeps,
  input: { businessId: BusinessId; conversationId: string; productId: string; actor: string },
): Promise<{ readonly outcome: OwnerProductCardOutcome; readonly ownership: ConversationOwnership | null }> {
  const result = await withTenantTx(deps.db, input.businessId, async (tx): Promise<{ outcome: OwnerProductCardOutcome; ownership: ConversationOwnership | null }> => {
    const cur = await currentOwnership(tx, input.businessId, input.conversationId);
    if (cur === null) return { outcome: 'not_found', ownership: null };
    if (cur === 'AI') return { outcome: 'ai_owned', ownership: cur };
    if (!ownerMayReply(cur)) return { outcome: 'must_take_over', ownership: cur };
    const channel = (await sql<{ channel: string }>`
      select channel from conversations where id = ${input.conversationId}::uuid and business_id = ${input.businessId}`
      .execute(tx)).rows[0]?.channel ?? null;
    if (channel !== 'whatsapp') return { outcome: 'card_unsupported', ownership: cur };
    await lockConversation(tx, input.conversationId);
    const card = /^[0-9a-f-]{36}$/i.test(input.productId) ? await productCardSnapshot(tx, input.businessId, input.productId) : null;
    if (!card) return { outcome: 'not_sendable', ownership: cur };
    const rowId = await enqueueOutboundRow(tx, input.businessId, input.conversationId, productCardText(card), 'owner',
      null, null, null, false, { url: null, kind: 'product' });
    if (rowId === null) return { outcome: 'no_channel', ownership: cur };
    await recordProductCard(tx, input.businessId, rowId, card);
    // Audit: who, and which product — no customer data.
    await tenantRepos(tx, input.businessId).events.append(input.conversationId as ConversationId, 'owner_product_card', { actor: input.actor, productId: input.productId });
    return { outcome: 'sent', ownership: cur };
  });
  if (result.outcome === 'sent') await deps.kickDrive(input.businessId, input.conversationId);
  return result;
}
