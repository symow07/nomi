import type { ChannelAdapter, MailMessage, SendResult } from '../contract.js';
import type { ChannelEvent } from '../whatsapp/parse.js';
import type { MailTransport } from './transport.js';

/** Replies and delivery events use separate signed webhooks at /hooks/email/inbound and /hooks/email. Resolve
 * the workspace from the original send. Reject generic webhook handling here and require a subject for
 * outgoing mail. */
export function emailAdapter(deps: { readonly transport: MailTransport }): ChannelAdapter {
  return {
    kind: 'email',
    provider: deps.transport.provider,

    /** Inbound mail does not arrive here: see the header. Refusing is not a placeholder — an adapter that accepted
     * a payload it cannot parse would acknowledge a buyer's reply and lose it. */
    verifyWebhook(): boolean {
      return false;
    },
    parseWebhook(): ChannelEvent[] {
      return [];
    },

    /** The contract's `sendText` exists for channels whose whole message is a body. This one refuses rather than
     * guessing a subject; the worker never calls it for an e-mail row, and this is what happens if that ever
     * changes. */
    async sendText(): Promise<SendResult> {
      return { ok: false, retryable: false, error: 'email needs a subject: use sendMail' };
    },

    async sendMail(message: MailMessage): Promise<SendResult> {
      return deps.transport.send(message);
    },
  };
}
