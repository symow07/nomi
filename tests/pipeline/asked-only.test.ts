import { describe, it, expect } from 'vitest';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import { emptyState, CONVERSATION, PRODUCT } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/**
 * Rule 149 (the owner, 2026-12-09) — "Nomi is gonna impersonate the seller, and it will answer that she is an AI
 * assistant only if it's been asked."
 *
 *   · With `disclose_first` off (every workspace, unless the operator sets it): the first reply sent alone is the
 *     reply, with no sentence in front, and the conversation is not marked told.
 *   · Asked "are you a bot?", the sentence still goes: rule 4 is unchanged.
 *   · With the flag on, the first reply opens with it as before (tests/pipeline/disclosure.test.ts).
 */
const NOW = new Date('2026-12-09T10:00:00Z');

function ports(discloseFirst: boolean): TurnPorts & { tenant: FakeTenant; analyzer: FakeAnalyzer; replyWriter: FakeReplyWriter } {
  const p = { tenant: new FakeTenant(), retriever: new FakeRetriever(), analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(), now: () => NOW };
  p.tenant.grantRows = (['qualify', 'recommend', 'quote'] as const).map((capability) => ({ capability, mode: 'auto' as const, timeWindow: null }));
  p.tenant.speakerIs = { name: 'Lily', role: 'sales', note: null, business: { name: 'Halden Studio', kind: null, country: null, description: null } };
  p.tenant.discloseFirst = discloseFirst;
  p.tenant.seed(CONVERSATION, emptyState({
    phase: 'clarification',
    product: { productId: PRODUCT, confidence: 0.95, confirmedByClient: true, matchMethod: 'text' },
  }));
  return p;
}

const analysis: Analysis = {
  language: { detected: 'en', replyIn: 'en' },
  intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'clarification',
};
const req = (text: string) => ({ conversationId: CONVERSATION, messageId: `m-${text.slice(0, 12)}`, text });
async function run(p: ReturnType<typeof ports>, text: string) {
  const r = await computeTurn(p, req(text));
  const fx = await commitTurn(p, req(text), r, Date.now());
  return { sent: fx.outbound?.reply ?? null, events: p.tenant.eventRows };
}

describe('rule 149 · the assistant says what it is only when asked', () => {
  it('the first reply sent alone is the reply alone: no name, no "AI assistant", nothing marked told', async () => {
    const p = ports(false);
    p.analyzer.next = analysis;
    p.replyWriter.replies = ['We make canvas totes in three sizes.'];
    const { sent, events } = await run(p, 'Hello, do you make canvas bags?');
    expect(sent).toBe('We make canvas totes in three sizes.');
    expect(sent).not.toMatch(/Lily|AI assistant|Nomi/);
    expect(events.some((e) => e.type === 'ai_disclosed')).toBe(false);
    expect(events.find((e) => e.type === 'auto_sent')?.payload).toMatchObject({ body: 'We make canvas totes in three sizes.' });
  });

  it('asked "are you a bot?", the sentence still goes, and it is on the record as an answer to the question', async () => {
    const p = ports(false);
    p.analyzer.next = analysis;
    p.replyWriter.replies = Array(3).fill('What size were you looking for?');
    const { sent, events } = await run(p, 'Quick question, are you a bot?');
    expect(sent).toContain("I'm Lily, Halden Studio's AI assistant");
    expect(events.some((e) => e.type === 'ai_disclosed')).toBe(true);
  });

  it('with the operator\'s disclose_first on, the first reply opens with the sentence, as before', async () => {
    const p = ports(true);
    p.analyzer.next = analysis;
    p.replyWriter.replies = ['We make canvas totes in three sizes.'];
    const { sent, events } = await run(p, 'Hello, do you make canvas bags?');
    expect(sent).toContain("I'm Lily, Halden Studio's AI assistant");
    expect(sent).toContain('We make canvas totes in three sizes.');
    expect(events.filter((e) => e.type === 'ai_disclosed').map((e) => e.payload)).toEqual([{ reason: 'first_auto_send' }]);
  });
});
