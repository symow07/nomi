import { createHmac } from 'node:crypto';

/**
 * Rule 182 — the signature on a helpdesk reference (core/channel/helpdesk.ts): HMAC-SHA256 of the conversation id
 * under the installation's credential key, with its own label so it can never stand in for any other signature.
 */
export const helpdeskSigner = (key: Buffer) => (conversationId: string): string =>
  createHmac('sha256', key).update(`helpdesk-ref:v1:${conversationId}`).digest('hex');
