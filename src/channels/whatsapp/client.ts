/**
 * 360dialog send client. Thin by design: build request, send, map result.
 * Retries/ordering live in the outbound worker + sequencer, not here.
 *
 * Sandbox: base https://waba-sandbox.360dialog.io — free, immediate, no
 * verification (ADR-0012 B). Production: https://waba-v2.360dialog.io.
 * Auth: D360-API-KEY header.
 */

import type { SendResult } from '../contract.js';
import { acceptedWithoutId, thrownSend } from '../sendFailure.js';

export type WhatsAppSendResult = SendResult;

/** Bounded provider timeout (audit M1): a hung socket must not stall a
 * worker slot. B5 (2026-10-30) — an abort is NOT retried: the message may have
 * been accepted, so the row becomes 'uncertain' and the owner decides. */
export const PROVIDER_TIMEOUT_MS = 15_000;

export type FetchLike = (url: string, init: {
  method: string;
  headers: Record<string, string>;
  body: string;
  signal?: AbortSignal;
}) => Promise<{ status: number; text(): Promise<string> }>;

export function whatsappClient(cfg: {
  baseUrl: string;         // sandbox or production
  apiKey: string;
  fetchImpl?: FetchLike;
  /** Auth header override — default is 360dialog's D360-API-KEY; the Meta
   * adapter passes `Authorization: Bearer …`. Same wire behavior otherwise. */
  authHeaders?: Record<string, string>;
}) {
  const doFetch: FetchLike = cfg.fetchImpl ?? (fetch as unknown as FetchLike);
  const auth = cfg.authHeaders ?? { 'D360-API-KEY': cfg.apiKey };

  async function post(payload: unknown): Promise<WhatsAppSendResult> {
    try {
      const res = await doFetch(`${cfg.baseUrl}/messages`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      });
      const text = await res.text();
      if (res.status >= 200 && res.status < 300) {
        const id = /"id"\s*:\s*"([^"]+)"/.exec(text)?.[1];
        return id
          ? { ok: true, providerMessageId: id }
          // B5 — a yes that named nothing may still be on its way: the owner decides, nothing resends it.
          : acceptedWithoutId('whatsapp');
      }
      // 429/5xx retry; 4xx (bad payload, auth, 24h-window violation) do not —
      // retrying a policy rejection just re-fails and burns quality rating.
      return {
        ok: false,
        retryable: res.status === 429 || res.status >= 500,
        error: `${res.status}: ${text.slice(0, 300)}`,
      };
    } catch (e) {
      // B5 — retried only when it provably never reached the provider; a timeout may have been accepted.
      return thrownSend('whatsapp', e);
    }
  }

  return {
    sendText(to: string, body: string): Promise<WhatsAppSendResult> {
      return post({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { body },
      });
    },
    /**
     * M26 — an image by link. Meta fetches the URL itself, so the picture must
     * be publicly reachable; that is a property of where the owner's product
     * images are hosted, not something this client can assert. Same `post`,
     * so the same timeout, the same retry classification, and the same
     * "2xx without a message id is a failure" rule apply unchanged.
     */
    sendImage(to: string, url: string, caption: string): Promise<WhatsAppSendResult> {
      return post({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'image',
        // An empty caption is omitted rather than sent as "": the provider
        // treats a present-but-empty caption as a caption.
        image: caption.trim() === '' ? { link: url } : { link: url, caption },
      });
    },
    /**
     * 0226 — a document by link, as the image: Meta fetches the address; `filename` is what the customer's WhatsApp
     * shows. Same `post`, same rules.
     */
    sendDocument(to: string, url: string, filename: string, caption: string): Promise<WhatsAppSendResult> {
      return post({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'document',
        document: caption.trim() === '' ? { link: url, filename } : { link: url, filename, caption },
      });
    },
    /**
     * 0247 — a voice message by link, as the image: Meta fetches the address. Audio carries no caption. Same `post`,
     * same rules.
     */
    sendAudio(to: string, url: string): Promise<WhatsAppSendResult> {
      return post({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'audio',
        audio: { link: url },
      });
    },
    /**
     * Part B (5.3) — a single-product message from the business's linked catalogue: interactive `product`, no
     * header, no body or footer (both optional in Meta's reference). Same `post`, same rules.
     */
    sendProduct(to: string, p: { readonly catalogId: string; readonly retailerId: string }): Promise<WhatsAppSendResult> {
      return post({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'interactive',
        interactive: { type: 'product', action: { catalog_id: p.catalogId, product_retailer_id: p.retailerId } },
      });
    },
    /**
     * WA-S — an approved message template, the one way to write after the
     * customer's 24 hours have passed. Its body's parameters fill {{1}}, {{2}}…
     * in order; same `post`, same retry rules.
     */
    sendTemplate(to: string, t: { readonly name: string; readonly language: string; readonly params: readonly string[] }): Promise<WhatsAppSendResult> {
      return post({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'template',
        template: {
          name: t.name, language: { code: t.language },
          ...(t.params.length ? { components: [{ type: 'body', parameters: t.params.map((text) => ({ type: 'text', text })) }] } : {}),
        },
      });
    },
    /** Typing indicator + read receipt: cheap humanity (TRUST docs). */
    markRead(messageId: string): Promise<WhatsAppSendResult> {
      return post({ messaging_product: 'whatsapp', status: 'read', message_id: messageId });
    },
  };
}
