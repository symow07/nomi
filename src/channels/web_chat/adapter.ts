import { randomUUID } from 'node:crypto';
import type { ChannelAdapter } from '../contract.js';

/**
 * S7 (Phase 5, item 22) — WEB CHAT: the business's own chat page, served by Nomi (src/api/web/webChat.ts).
 *
 * There is no provider between the buyer and Nomi. A message the buyer types is posted to the page and joins the
 * inbound queue like any webhook's; a reply is "sent" by being accepted here — the outbound path then writes it to
 * the conversation, which is what the buyer's page shows when it next looks. Nothing leaves the building, so nothing
 * here can fail but the page itself, and no webhook is read.
 */
export function webChatAdapter(o: {
  /**
   * Rule 179 — told of each reply accepted for a visitor, so the reply can follow them by e-mail if they have left
   * (pipeline/webChatMail.ts). It must never throw into the send: a failure to queue is only logged.
   */
  readonly accepted?: (visitor: string) => Promise<void>;
} = {}): ChannelAdapter {
  return {
    kind: 'web_chat',
    provider: 'nomi',
    verifyWebhook: () => false,
    parseWebhook: () => [],
    sendText: async (to) => {
      if (o.accepted) await o.accepted(to).catch(() => console.error('[web-chat] reply mail not queued'));
      return { ok: true, providerMessageId: `wc-${randomUUID()}` };
    },
  };
}
