import { randomUUID } from 'node:crypto';
import type { ChannelAdapter } from '../contract.js';

/** S7 (Phase 5, item 22) — WEB CHAT: the business's own chat page, served by Nomi (src/api/web/webChat.ts). */
export function webChatAdapter(o: {
  /** Rule 179 — told of each reply accepted for a visitor, so the reply can follow them by e-mail if they have left
   * (pipeline/webChatMail.ts). It must never throw into the send: a failure to queue is only logged. */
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
