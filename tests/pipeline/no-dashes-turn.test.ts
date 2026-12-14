import { describe, it, expect } from 'vitest';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import { CAPABILITIES } from '../../src/core/conversation/autonomy.js';
import { hasDash } from '../../src/core/safety/noDashes.js';
import { emptyState, CONVERSATION } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/** Rule 180 through the real turn: a writer that types dashes sends none, and the hand-off line holds none. */

type Ports = TurnPorts & { tenant: FakeTenant; analyzer: FakeAnalyzer; replyWriter: FakeReplyWriter; retriever: FakeRetriever };

function ports(): Ports {
  const p = {
    tenant: new FakeTenant(), retriever: new FakeRetriever(),
    analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(),
    now: () => new Date('2026-07-14T04:00:00Z'),
  };
  p.tenant.grantRows = CAPABILITIES.filter((c) => c !== 'confirm_order')
    .map((capability) => ({ capability, mode: 'auto' as const, timeWindow: null }));
  p.tenant.seed(CONVERSATION, emptyState({
    phase: 'qualification',
    aiDisclosedAt: new Date('2026-07-14T03:00:00Z'),
    aiDisclosureDeliveredAt: new Date('2026-07-14T03:00:00Z'),
  }));
  return p;
}

const analysis = (wantsPerson = false): Analysis => ({
  language: { detected: 'en', replyIn: 'en' },
  intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'qualification',
  wantsPerson,
});

async function run(p: Ports, text: string) {
  const req = { conversationId: CONVERSATION, messageId: `m-${text.slice(0, 12)}`, text };
  const r = await computeTurn(p, req);
  const fx = await commitTurn(p, req, r, Date.now());
  return { r, fx };
}

describe('rule 180 · no dash leaves the turn', () => {
  it('the writer\'s em dash, en dash and "--" become commas, in what is kept and what is sent', async () => {
    const p = ports();
    p.analyzer.next = analysis();
    p.replyWriter.replies = ['Happy to help — it comes in sand – black -- and olive. Which colour would you like?'];
    const { r, fx } = await run(p, 'which colours do you have?');
    expect(r.reply).toBe('Happy to help, it comes in sand, black, and olive. Which colour would you like?');
    expect(fx.outbound?.reply).toBe(r.reply);
  });

  it('the hand-off line goes with no dash', async () => {
    const p = ports();
    p.analyzer.next = analysis(true);
    const { r } = await run(p, 'Is anybody actually reading these messages?');
    expect(r.reply).toContain('someone from our team will reply to you personally');
    expect(hasDash(r.reply ?? '')).toBe(false);
  });
});
