import { describe, it, expect } from 'vitest';
import { approvalCard, renderConversationDetail, type ConversationDetail } from '../../src/api/web/inbox.js';
import type { EmployeeProfile } from '../../src/api/web/employee.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t, withWorkspace } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Jury fix D4 (AGENT-20; the master prompt's honest states) — a page never says something the next page contradicts:
 * Send is switched off, with its reason, when pressing it would be refused; the assistant's overview says "nothing
 * waits" only when nothing does.
 */
const NOW = new Date('2026-12-01T10:00:00Z');
const base: ConversationDetail = {
  conversationId: '0b0c3a3e-6a5c-4f0e-9a3b-1d2e3f405060', buyer: 'Aisha Bello', country: 'NG', status: 'awaiting',
  product: { name: 'Linen Shirt', nameZh: null }, quantity: null, quote: null, order: null,
  messages: [{ direction: 'inbound', text: 'Do you have it in green?', at: new Date('2026-12-01T09:58:00Z') }],
  pendingDraft: { draftId: 'd-1', draftText: 'Yes, it comes in green.', capability: 'product_info', language: 'en' },
  ownership: 'AI', refusals: [], uncertainSends: [], handoffReasons: [], unheardReason: null, lastHumanAction: null,
  knowledgeUsed: [], rate: null, leadTimeBlocked: null, sampleAsked: null, proof: { quoteId: null, token: null },
  channel: 'whatsapp',
};

describe('D4 · Send says when it cannot send', () => {
  for (const l of LOCALES) {
    it(`${l} · each refusal switches Send off and says why, beside it`, () => {
      for (const why of ['window_closed', 'not_allowlisted', 'opted_out'] as const) {
        const html = approvalCard({ ...base, sendOff: why }, l, NOW);
        expect(html, why).toContain(`id="send-off" role="note">${esc(t(l, `card.sendOff.${why}`))}</p>`);
        expect(html, why).toContain(`<button class="btn" type="button" disabled aria-describedby="send-off">${esc(t(l, 'inbox.action.send'))}</button>`);
        expect(html, why).not.toContain('name="command" value="send"');
      }
      // and nothing refused: Send is the card's act, as before
      const open = approvalCard(base, l, NOW);
      expect(open).toContain('name="command" value="send"');
      expect(open).not.toContain('id="send-off"');
    });
  }
});

// D4's overview ("nothing waiting" only when nothing waits) left with the overview itself (rule 158, 2026-12-10): what
// waits is said once, by Today, and tests/parity/rule-158-assistant-in-settings.test.ts holds where it went.

describe('Workspace sending availability', () => {
  const scope = { name: 'Lily', several: false, setup: null, outreach: false };
  const held: ConversationDetail = { ...base, ownership: 'OWNER_CONTROLLED', pendingDraft: null, ownerUnsentReply: 'My reply' };
  for (const l of LOCALES) {
    it(`${l} · blocked sends leave edits and Practice available`, () => {
      for (const frozen of [false, true]) {
        withWorkspace({ ...scope, frozen, messagingEnabled: frozen }, () => {
          const reason = esc(t(l, frozen ? 'send.frozen' : 'send.off'));
          const draft = approvalCard(base, l, NOW);
          expect(draft).toContain(reason);
          expect(draft).toContain('disabled aria-describedby="send-off"');
          expect(draft).not.toContain('name="command" value="send"');
          expect(draft).toContain('name="edit"');
          const reply = renderConversationDetail(held, l, NOW, null);
          expect(reply).toContain(reason);
          expect(reply).toContain('disabled aria-describedby="reply-off"');
          expect(reply).toContain('My reply</textarea>');
          expect(reply).not.toMatch(/id="tk-(attach|voice)"|data-tk-send|class="photosend"/);
          expect(approvalCard(base, l, NOW, { act: '/app/sandbox/act', handTo: '/app/sandbox/takeover' }))
            .toContain('name="command" value="send"');
        });
      }
      withWorkspace({ ...scope, messagingEnabled: true, sending: 'stopped' }, () => {
        const reply = renderConversationDetail(held, l, NOW, null);
        expect(reply).not.toContain('id="reply-off"');
        expect(reply).toContain('id="tk-attach"');
        expect(reply).toContain('id="tk-voice"');
        expect(approvalCard(base, l, NOW)).toContain('name="command" value="send"');
      });
    });
  }
});
