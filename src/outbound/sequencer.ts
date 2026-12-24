import { CHANNEL_REGISTRY, type ChannelCapability } from '../core/channel/registry.js';

/** Delivery-ordering state machine (ADR-0012 C). */

export type OutboundStatus =
  | 'queued' | 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'canceled'
  /** 0052 — the provider was called and never answered. A person decides. */
  | 'uncertain';

export type OutboundRow = {
  readonly id: string;
  readonly seq: number;
  readonly status: OutboundStatus;
  readonly requiresOrder: boolean;
  readonly attempts: number;
  readonly sentAt: Date | null;
  /** When a reply the provider was too busy to take may be tried again; absent or null: now. */
  readonly retryAt?: Date | null;
  /** C4.c — which channel carried it; absent is WhatsApp, as every row before e-mail was. */
  readonly channel?: string;
};

/** C4.c — does a 'sent' row on this channel still have a receipt to wait for? */
const awaitsReceipt = (channel: string | undefined): boolean =>
  (CHANNEL_REGISTRY as Readonly<Record<string, ChannelCapability | undefined>>)[channel ?? 'whatsapp']
    ?.deliveryReceipts !== false;

/** delivered/read = confirmed at handset; failed/canceled = will never block. */
const TERMINAL = new Set<OutboundStatus>(['delivered', 'read', 'failed', 'canceled', 'uncertain']);

/** 'sent' but unconfirmed for this long → stop blocking successors (buyer may have receipts off / flaky network). */
export const DELIVERY_WAIT_CAP_MS = 90_000;

export type SequencerDecision =
  | { readonly action: 'send'; readonly id: string }
  | { readonly action: 'wait'; readonly blockedOn: string; readonly recheckInMs: number }
  | { readonly action: 'idle' };

export function nextToSend(
  rows: readonly OutboundRow[],
  now: Date,
): SequencerDecision {
  const bySeq = [...rows].sort((a, b) => a.seq - b.seq);

  const candidate = bySeq.find((r) => r.status === 'queued');
  if (!candidate) return { action: 'idle' };
  // Refused for now: it waits, and what was written after it waits behind it.
  const backoff = candidate.retryAt ? candidate.retryAt.getTime() - now.getTime() : 0;
  if (backoff > 0) return { action: 'wait', blockedOn: candidate.id, recheckInMs: backoff };

  if (candidate.requiresOrder) {
    for (const prior of bySeq) {
      if (prior.seq >= candidate.seq) break;
      if (!prior.requiresOrder) continue;
      if (TERMINAL.has(prior.status)) continue;

      // Accepted by a channel that never confirms delivery: accepted is final.
      if (prior.status === 'sent' && !awaitsReceipt(prior.channel)) continue;
      if (prior.status === 'sent' && prior.sentAt) {
        const waited = now.getTime() - prior.sentAt.getTime();
        if (waited >= DELIVERY_WAIT_CAP_MS) continue; // cap reached — unblock
        return { action: 'wait', blockedOn: prior.id, recheckInMs: DELIVERY_WAIT_CAP_MS - waited };
      }
      // queued/sending predecessor: strictly blocked
      return { action: 'wait', blockedOn: prior.id, recheckInMs: 5_000 };
    }
  }

  return { action: 'send', id: candidate.id };
}
