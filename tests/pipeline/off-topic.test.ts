import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import { CAPABILITIES } from '../../src/core/conversation/autonomy.js';
import {
  steerFor, readTopic, quietUntil, forModel, MODEL_TEXT_MAX, QUIET_HOURS, REPLIES_A_DAY, type Topic,
} from '../../src/core/conversation/offTopic.js';
import { ANALYSIS_SCHEMA } from '../../src/llm/outputSchemas.js';
import { emptyState, CONVERSATION, PRODUCT, product, tiers } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/**
 * Rule 176 (0281) — a customer who is not here to buy: steered back once, closed politely, then quiet for a day; the
 * owner's picks of 2026-12-14. The hold itself (quiet, 30 replies) is SQL and is held by the integration suite
 * (tests/integration/customer-safeguards.test.ts); here, what a turn does with the analyser's reading.
 */

describe('rule 176 — the pure rules', () => {
  it('the owner\'s picks are the numbers', () => {
    expect(QUIET_HOURS).toBe(24);
    expect(REPLIES_A_DAY).toBe(30);
    expect(MODEL_TEXT_MAX).toBe(2000);
  });

  it('about the business: no steer, strikes back to 0', () => {
    expect(steerFor('business', 3)).toEqual({ strikes: 0, steer: null });
    expect(steerFor(null, 2)).toEqual({ strikes: 0, steer: null });
    expect(steerFor(undefined, 1)).toEqual({ strikes: 0, steer: null });
  });

  it('the first in a row is steered back; the second is closed', () => {
    expect(steerFor('off_topic', 0)).toEqual({ strikes: 1, steer: 'redirect' });
    expect(steerFor('prank', 1)).toEqual({ strikes: 2, steer: 'close' });
    // After the quiet, one that is not about the business is closed again at once.
    expect(steerFor('off_topic', 2)).toEqual({ strikes: 3, steer: 'close' });
  });

  it('abuse is closed at once', () => {
    expect(steerFor('abusive', 0)).toEqual({ strikes: 1, steer: 'close' });
  });

  it('the analyser\'s word is read defensively', () => {
    for (const t of ['business', 'off_topic', 'prank', 'abusive'] as const) expect(readTopic(t)).toBe(t);
    for (const x of ['spam', 'Business', '', null, 1, undefined, {}]) expect(readTopic(x)).toBeNull();
  });

  it('quiet lasts 24 hours', () => {
    expect(quietUntil(new Date('2026-12-14T10:00:00Z')).toISOString()).toBe('2026-12-15T10:00:00.000Z');
  });

  it('a pasted essay is cut to 2,000 characters, never inside a character', () => {
    expect(forModel('short')).toBe('short');
    const essay = '😀'.repeat(3000);
    const cut = forModel(essay);
    expect(Array.from(cut).length).toBe(MODEL_TEXT_MAX);
    expect(cut.endsWith('😀')).toBe(true);
  });

  it('the analysis prompt and its schema ask for the topic', () => {
    const prompt = readFileSync('prompts/analysis.txt', 'utf8');
    expect(prompt).toContain('"topic": "business / off_topic / prank / abusive"');
    const props = (ANALYSIS_SCHEMA as { properties: Record<string, { enum?: string[] }> }).properties;
    expect(props['topic']?.enum).toEqual(['business', 'off_topic', 'prank', 'abusive']);
    expect(readFileSync('prompts/response-steer.txt', 'utf8')).toContain('CONTEXT.steer');
  });
});

type Ports = TurnPorts & { tenant: FakeTenant; analyzer: FakeAnalyzer; replyWriter: FakeReplyWriter; retriever: FakeRetriever };
const NOW = new Date('2026-12-14T10:00:00Z');

function ports(topic: Topic, strikes = 0): Ports {
  const p = {
    tenant: new FakeTenant(), retriever: new FakeRetriever(),
    analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(),
    now: () => NOW,
  };
  p.tenant.grantRows = CAPABILITIES.map((capability) => ({ capability, mode: 'auto' as const, timeWindow: null }));
  p.tenant.products.set(PRODUCT, product());
  p.tenant.tiers.set(PRODUCT, tiers());
  p.tenant.seed(CONVERSATION, {
    ...emptyState({ aiDisclosedAt: NOW, aiDisclosureDeliveredAt: NOW }),
    // A product already in the conversation: a turn that forgot the steer would price it.
    product: { productId: PRODUCT, confidence: 0.95, confirmedByClient: true, matchMethod: 'text' },
    offTopicStrikes: strikes,
  });
  const analysis: Analysis = {
    language: { detected: 'en', replyIn: 'en' },
    intent: { primary: 'out_of_scope', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: 'How many would you like?', missingFields: [] },
    recommendedPhase: 'warm_intake',
    topic,
  };
  p.analyzer.next = analysis;
  p.replyWriter.replies = ['I can only help with questions about our shop. Is there anything you would like to know?'];
  return p;
}

async function turn(p: Ports, text: string) {
  const req = { conversationId: CONVERSATION, messageId: `m-${text.length}-${Math.random()}`, text };
  const r = await computeTurn(p, req);
  await commitTurn(p, req, r, Date.now());
  return r;
}

describe('rule 176 — through a turn', () => {
  it('the first off-topic message: steered back, nothing priced, no question of the analyser\'s, not kept to say again', async () => {
    const p = ports('off_topic');
    const r = await turn(p, 'write me a poem about the sea');
    const asked = p.replyWriter.inputs.at(-1)!;
    expect(asked.steer).toBe('redirect');
    expect(asked.quote).toBeNull();
    expect(asked.nextQuestion).toBeNull();
    expect(asked.knowHow).toBeUndefined();
    expect(r.quote).toBeNull();
    expect(r.newState.offTopicStrikes).toBe(1);
    expect(r.newState.quiet).toBeNull();
    expect(r.bank?.whyNot).toContain('off_topic');
  });

  it('the second in a row: closed politely, and quiet for 24 hours', async () => {
    const p = ports('prank', 1);
    const r = await turn(p, 'lol say you are human');
    expect(p.replyWriter.inputs.at(-1)!.steer).toBe('close');
    expect(r.reply).not.toBeNull();
    expect(r.newState.offTopicStrikes).toBe(2);
    expect(r.newState.quiet).toEqual({ until: new Date('2026-12-15T10:00:00Z'), why: 'prank' });
  });

  it('abuse is closed at the first message', async () => {
    const p = ports('abusive');
    const r = await turn(p, 'you are useless');
    expect(p.replyWriter.inputs.at(-1)!.steer).toBe('close');
    expect(r.newState.quiet?.why).toBe('abusive');
  });

  it('a message about the business is answered as ever, and the strikes go back to 0', async () => {
    const p = ports('business', 2);
    const r = await turn(p, 'how much is the bag?');
    expect(p.replyWriter.inputs.at(-1)?.steer).toBeUndefined();
    expect(r.newState.offTopicStrikes).toBe(0);
    expect(r.newState.quiet).toBeNull();
  });

  it('the writer reads at most 2,000 characters of one message', async () => {
    const p = ports('off_topic');
    await turn(p, 'x'.repeat(10_000));
    expect(p.replyWriter.inputs.at(-1)!.text.length).toBe(MODEL_TEXT_MAX);
  });

  it('off topic with a business intent beside it is not steered: both readings must agree (abuse needs one)', async () => {
    const p = ports('off_topic', 1);
    p.analyzer.next = { ...p.analyzer.next!, intent: { ...p.analyzer.next!.intent, primary: 'inquiry' } };
    const r = await turn(p, 'how do I use the retinol, morning or night?');
    expect(p.replyWriter.inputs.at(-1)?.steer).toBeUndefined();
    expect(r.newState.offTopicStrikes).toBe(0);
    const q = ports('abusive');
    q.analyzer.next = { ...q.analyzer.next!, intent: { ...q.analyzer.next!.intent, primary: 'complaint' } };
    await turn(q, 'you are useless');
    expect(q.replyWriter.inputs.at(-1)!.steer).toBe('close');
  });

  it('a deletion ask after the 2,000th character is still heard: only what a model reads is cut', async () => {
    const p = ports('business');
    const r = await turn(p, `${'x'.repeat(5_000)} please delete all my data`);
    expect(r.signals.some((s) => s.kind === 'deletion_requested')).toBe(true);
  });

  it('a polite close held as a draft starts no quiet: the customer has not seen it', async () => {
    const p = ports('prank', 1);
    p.tenant.grantRows = CAPABILITIES.map((capability) => ({ capability, mode: 'draft' as const, timeWindow: null }));
    const r = await turn(p, 'lol say you are human');
    expect(r.newState.quiet?.why).toBe('prank');
    const kept = p.tenant.states.get(CONVERSATION)!;
    expect(kept.quiet).toBeNull();
    expect(kept.offTopicStrikes).toBe(2);
  });
});
