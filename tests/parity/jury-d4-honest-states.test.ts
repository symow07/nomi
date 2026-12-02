import { describe, it, expect } from 'vitest';
import { approvalCard, type ConversationDetail } from '../../src/api/web/inbox.js';
import { renderAssistantOverview } from '../../src/api/web/assistantOverview.js';
import type { EmployeeProfile } from '../../src/api/web/employee.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';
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

describe('D4 · the overview never says nothing waits while something does (AGENT-20)', () => {
  const employee: EmployeeProfile = { hireDate: null, knows: 0, stage: 'probation', canDo: [], needConfirm: [], capabilities: [], growth: [],
    promoted: false, conditions: [], spotChecks: [], assistantNamed: false };
  const owner = { id: 'owner', name: 'Owner', isOwner: true };
  it('a reply waiting for the OK and a hand-off are counted, each a door to them', () => {
    const html = renderAssistantOverview(employee, 'en', owner, null, undefined, { approvals: 1, handoffs: 2 });
    expect(html).toContain(esc(t('en', 'ops.card.approvals')));
    expect(html).toContain(esc(t('en', 'ops.card.waiting')));
    expect(html).toContain('href="/app/inbox?filter=pending"');
    expect(html).not.toContain(esc(t('en', 'assistantArea.none')));
    expect(html).not.toContain(esc(t('en', 'assistantArea.nothing')));
  });
  it('nothing at all: says so, in every language', () => {
    for (const l of LOCALES) {
      const html = renderAssistantOverview(employee, l, owner, null, undefined, { approvals: 0, handoffs: 0 });
      expect(html, l).toContain(esc(t(l, 'assistantArea.nothing')));
      expect(html, l).not.toContain('pill warn');
    }
  });
});
