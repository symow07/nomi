import { describe, it, expect } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'node:fs';
import { anthropicReplyWriter, historyBlock } from '../../src/llm/anthropic.js';
import { stalePrices } from '../../src/core/safety/taughtFigures.js';
import { holdReasonOf } from '../../src/core/conversation/hold.js';
import { usd, moneyOf } from '../../src/core/types/money.js';
import { renderConversationDetail, type ConversationDetail } from '../../src/api/web/inbox.js';
import { esc } from '../../src/api/web/layout.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { emptyState } from './fixtures.js';
import { withoutIsolates } from './isolates.js';

/**
 * B1 and B3 of the jury fixes (thread B, 2026-12-07).
 * B1: the reply writer reads the conversation the analyser reads (rule 31), and knows whether to say hello.
 * B3: a taught answer's prices are checked against today's price list; one that is not on it waits for the owner.
 */

type Sent = { system: string; user: string };
const capturing = (sent: Sent[]): Anthropic => ({
  messages: { create: async (req: { system: string; messages: { content: string }[] }) => {
    sent.push({ system: req.system, user: req.messages[0]!.content });
    return { content: [{ type: 'text', text: '{"reply_text":"Noted.","attach_product_image":false,"tone":"warm","phase_action":"maintain"}' }],
      stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } };
  } },
}) as unknown as Anthropic;

describe('B1 · the writer reads the conversation', () => {
  const base = { state: emptyState({ phase: 'clarification' }), text: 'the second one, in blue', quote: null, replyLanguage: 'en', nextQuestion: null, retryAfterViolation: false };

  it('the earlier messages go to the writer, oldest first, both sides, and first_message says it is not the first', async () => {
    const sent: Sent[] = [];
    await anthropicReplyWriter(capturing(sent)).write({ ...base, firstMessage: false, recentMessages: [
      { direction: 'inbound', text: 'Do you have the tote and the pouch?' },
      { direction: 'outbound', text: 'Yes, both, in red or blue.' },
    ] });
    const u = sent[0]!.user;
    expect(u).toContain('[CLIENT] Do you have the tote and the pouch?\n[US] Yes, both, in red or blue.');
    expect(u.indexOf('CONVERSATION SO FAR')).toBeLessThan(u.indexOf('CLIENT MESSAGE:'));
    expect(u).toContain('"first_message": false');
  });

  it('nothing said before: no history section, and first_message is true', async () => {
    const sent: Sent[] = [];
    await anthropicReplyWriter(capturing(sent)).write({ ...base, firstMessage: true, recentMessages: [] });
    expect(sent[0]!.user).not.toContain('CONVERSATION SO FAR');
    expect(sent[0]!.user).toContain('"first_message": true');
    expect(historyBlock(undefined)).toBe('');
  });

  it('the prompt says the history is for understanding, never a source, and hello only on the first message', () => {
    const p = readFileSync(new URL('../../prompts/response.txt', import.meta.url), 'utf8');
    expect(p).toContain('It is never a source of facts.');
    expect(p).toContain('Say hello at most once: only when CONTEXT.first_message is true');
    expect(p).toContain('- first_message:');
  });

  it('the turn hands the writer the same read the analyser had (one read, rule 31)', () => {
    const turn = readFileSync(new URL('../../src/pipeline/turn.ts', import.meta.url), 'utf8');
    expect(turn).toContain('const earlierSaid = reply === null ? await history() : [];');
    expect(turn).toContain('recentMessages: earlierSaid,');
    expect(turn).toContain('firstMessage: earlierSaid.length === 0,');
  });
});

describe('B3 · a taught price must be on today\'s list', () => {
  const list = [usd('2.30'), usd('12')];

  it('a price beside a currency is checked; one the list holds passes, one it does not is named', () => {
    expect(stalePrices('Yes — logo print, $2.05/pc for 3,000 pcs, ready in 20 days.', list).map((f) => f.text)).toEqual(['2.05']);
    expect(stalePrices('The lipstick is $12.', list)).toEqual([]);
    expect(stalePrices('USD 2.30 each', list)).toEqual([]);
    expect(stalePrices('每个2.05美元', list).map((f) => f.value)).toEqual([2.05]);
  });

  it('figures with no currency are not prices: days, sizes, counts are left to the numeral guard', () => {
    expect(stalePrices('We deliver in 5 to 7 days; the bag is 38 x 40 cm.', list)).toEqual([]);
  });

  it('the same amount in another currency is not on the list', () => {
    expect(stalePrices('It is 12 EUR.', list).map((f) => f.value)).toEqual([12]);
    expect(stalePrices('It is 12 EUR.', [moneyOf('12', 'EUR')])).toEqual([]);
  });

  it('the hold: after the price reasons, before the wording ones', () => {
    expect(holdReasonOf({ provenance: 'typed', quote: null, turnText: 'x', taughtPriceStale: true })).toBe('taught_price_not_on_list');
    expect(holdReasonOf({ provenance: 'typed', quote: null, turnText: 'x', taughtPriceStale: true, orderWaiting: true })).toBe('order_waits_for_owner');
    expect(holdReasonOf({ provenance: 'typed', quote: null, turnText: 'x', taughtPriceStale: true, guardsFailedTwice: true })).toBe('taught_price_not_on_list');
  });

  it('the card says why, names the figure, and links to where it is fixed — in every locale', () => {
    const detail: ConversationDetail = {
      conversationId: 'conv-1', buyer: 'Ana', country: 'ES', status: 'awaiting',
      product: { name: 'Tote', nameZh: null }, quantity: null, quote: null, order: null, messages: [],
      pendingDraft: { draftId: 'd-1', draftText: 'Logo print is $2.05 a piece.', capability: 'recommend',
        heldBecause: 'taught_price_not_on_list', stalePrices: ['2.05'] },
      ownership: 'AI', refusals: [], uncertainSends: [], handoffReasons: [], unheardReason: null, lastHumanAction: null,
      knowledgeUsed: [], rate: null, leadTimeBlocked: null, sampleAsked: null, proof: { quoteId: null, token: null },
    };
    for (const l of LOCALES) {
      const html = withoutIsolates(renderConversationDetail(detail, l, new Date('2026-12-07T12:00:00Z'), null));
      expect(html, l).toContain(esc(t(l, 'inbox.draft.held.stalePrices.fix')));
      expect(html, l).toContain('href="/app/assistant/knowledge"');
      expect(html, l).toContain('2.05');
    }
  });

  it('the word-for-word threshold is above the old 0.30', async () => {
    const { FAQ_ANSWER_MIN_RELEVANCE } = await import('../../src/pipeline/turn.js');
    expect(FAQ_ANSWER_MIN_RELEVANCE).toBeGreaterThan(0.3);
  });
});
