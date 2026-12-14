import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { reasonChip, renderSplitInbox } from '../../src/api/web/splitInbox.js';
import type { ConversationSummary, InboxList } from '../../src/api/web/inbox.js';
import { withWorkspace } from '../../src/api/web/say.js';
import { withZone } from '../../src/api/web/zone.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * WHY A ROW NEEDS YOU, AS A COLOURED CHIP (the owner, 2026-12-14: "those chips in multiple colours, same shade, same
 * shape, instead of just typing Asked"). A row that needs the owner shows one chip where the stage stood, one colour per
 * reason; the line under the name no longer says the same thing again. A row that needs nothing keeps its stage.
 */

const NOW = new Date('2026-12-14T12:00:00Z');
const conv = (over: Partial<ConversationSummary> = {}): ConversationSummary => ({
  conversationId: '00000000-0000-4000-8000-000000000001', clientId: '10000000-0000-4000-8000-000000000001', buyer: 'Emma', country: 'GB',
  status: 'handled', needsAction: false, ownership: 'AI', heldBy: null, awaitingReview: false, handoffReason: null, deletionWaiting: false,
  latestMessage: 'hello', latestAt: new Date('2026-12-14T09:00:00Z'), product: { name: 'Linen shirt', nameZh: null }, quantity: null, unitPrice: null,
  channel: 'instagram', unanswered: false, stage: 'asked', value: null, thumb: null, ...over,
} as ConversationSummary);

describe('the reason chip', () => {
  const cases: [Partial<ConversationSummary>, string, string][] = [
    [{ awaitingReview: true, needsAction: true, status: 'awaiting' }, 'rs-draft', 'Reply waits for your Send'],
    [{ ownership: 'WAITING_HUMAN', handoffReason: 'human_requested', needsAction: true, status: 'awaiting' }, 'rs-person', 'Asked for a person'],
    [{ ownership: 'WAITING_HUMAN', handoffReason: 'complaint', needsAction: true, status: 'awaiting' }, 'rs-person', 'Handed to you'],
    [{ orderWaiting: true, awaitingReview: true, needsAction: true, status: 'awaiting' }, 'rs-order', 'Order waits for your tap'],
    [{ waitingReply: true, needsAction: true, status: 'awaiting' }, 'rs-fresh', 'No reply yet'],
    [{ deletionWaiting: true, needsAction: true, status: 'awaiting' }, 'rs-plain', 'Asked to delete their data'],
  ];
  it('says each reason in its own colour', () => {
    for (const [over, tone, words] of cases) expect(reasonChip('en', conv(over))).toBe(`<span class="sp-chip is-why ${tone}">${words}</span>`);
  });

  it('has its words in every language', () => {
    for (const l of LOCALES) for (const k of ['inbox.reason.draft', 'inbox.reason.order', 'inbox.reason.handed'] as const) {
      expect(t(l, k).length, `${l} ${k}`).toBeGreaterThan(0);
      if (l !== 'en') expect(t(l, k), `${l} ${k}`).not.toBe(t('en', k));
    }
  });

  it('stands where the stage stood, and the stage stays on a row that needs nothing', () => {
    const list = (c: ConversationSummary): InboxList => ({
      filter: 'all', waitingCount: 1, blockedCount: 0, deletionCount: 0, conversations: [c], query: '', lens: 'waiting', stage: null,
      views: { quiet: 0, assistant: 0, team: 0, everyone: 1 }, sampled: false, labels: [], label: null,
      page: { from: 1, to: 1, total: 1, next: null, prev: null }, attention: [],
    });
    const scope = { name: null, several: false, outreach: false, setup: null, business: 'Halden', zone: 'UTC', needsYou: 1 };
    const draw = (c: ConversationSummary): string => withWorkspace(scope, () => withZone('UTC', () => renderSplitInbox(list(c), 'en', NOW, [])));
    const needs = draw(conv({ awaitingReview: true, needsAction: true, status: 'awaiting' }));
    expect(needs).toContain('sp-chip is-why rs-draft');
    expect(needs).not.toContain('>Asked</span>');
    const calm = draw(conv());
    expect(calm).not.toContain('is-why');
    expect(calm).toContain('<span class="sp-chip">Asked</span>');
  });

  it('draws every tone from the palette, in the chip\'s one shape', () => {
    const css = readFileSync('src/api/web/inboxListStyle.ts', 'utf8');
    for (const tone of ['rs-draft', 'rs-person', 'rs-order', 'rs-fresh', 'rs-plain']) {
      expect(css).toMatch(new RegExp(`\\.sp-chip\\.is-why\\.${tone} \\{ color:var\\(--color-[a-z-]+\\); background:var\\(--color-[a-z-]+\\); \\}`));
    }
    expect(css).toContain('border-radius:var(--radius-chip)');
  });
});
