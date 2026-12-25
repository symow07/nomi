import { randomUUID } from 'node:crypto';
import type { MailMessage, SendResult } from '../../src/channels/contract.js';
import type { MailTransport } from '../../src/channels/email/transport.js';

export type SentMail = MailMessage & { readonly at: Date };

/** Record the full message before simulating the provider outcome, including failures. */
export function fakeMailTransport(
  outcome: (message: MailMessage) => SendResult = () => ({ ok: true, providerMessageId: '' }),
): MailTransport & { readonly sent: readonly SentMail[] } {
  const sent: SentMail[] = [];
  return {
    provider: 'fake',
    sent,
    async send(message) {
      sent.push({ ...message, at: new Date() });
      const r = outcome(message);
      // A provider always names what it accepted; an empty id would break the status reconciliation that keys on
      // it.
      return r.ok && r.providerMessageId === ''
        ? { ok: true, providerMessageId: `fake-mail-${randomUUID()}@nomi.invalid` }
        : r;
    },
  };
}
