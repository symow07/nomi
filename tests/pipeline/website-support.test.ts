import { describe, it, expect } from 'vitest';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import { CAPABILITIES } from '../../src/core/conversation/autonomy.js';
import { modesFor } from '../../src/core/conversation/autonomyLevel.js';
import { HANDOFF_REPLIES } from '../../src/core/conversation/templates.js';
import { EMAIL_ASK, ORDER_ASK, ORDER_ASK_EMAIL } from '../../src/core/conversation/supportAsks.js';
import type { OrderLookup, OrderLookupResult } from '../../src/pipeline/orderLookup.js';
import type { ConversationState } from '../../src/core/types/conversation.js';
import type { Email } from '../../src/core/types/ids.js';
import { emptyState, CONVERSATION } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/**
 * RULE 179 — the turn as website support: the order check asked for in fixed words when the store can be asked, and
 * an e-mail asked for on a hand-off on the website chat when the shop's mailbox can reach the customer.
 */
const NOW = new Date('2026-12-14T10:00:00Z');

class Lookup implements OrderLookup {
  asked = 0;
  constructor(private readonly answer: OrderLookupResult, private readonly isReady: boolean) {}
  async look(): Promise<OrderLookupResult> { this.asked++; return this.answer; }
  async ready(): Promise<boolean> { return this.isReady; }
}

function ports(state: Partial<ConversationState> = {}) {
  const p = { tenant: new FakeTenant(), retriever: new FakeRetriever(), analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(), now: () => NOW };
  p.tenant.selling = { pricesToOwner: false, kind: 'online_shop', quantityFirst: false };
  const modes = modesFor('sells');
  p.tenant.grantRows = CAPABILITIES.map((capability) => ({ capability, mode: modes[capability], timeWindow: null }));
  p.tenant.seed(CONVERSATION, emptyState({ phase: 'clarification', aiDisclosedAt: NOW, aiDisclosureDeliveredAt: NOW, ...state }));
  p.replyWriter.replies = ['Happy to help.'];
  p.analyzer.next = {
    language: { detected: 'en', replyIn: 'en' },
    intent: { primary: 'other', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
    recommendedPhase: 'clarification', wantsPerson: false,
  } satisfies Analysis;
  return p;
}
type P = ReturnType<typeof ports> & { orderLookup?: OrderLookup; canMailCustomer?: () => Promise<boolean> };
const req = (text: string) => ({ conversationId: CONVERSATION, messageId: 'm-179', text });
async function run(p: P, text: string) {
  const r = await computeTurn(p as TurnPorts, req(text));
  const fx = await commitTurn(p as TurnPorts, req(text), r, Date.now());
  return { r, fx };
}

describe('rule 179 · the order check, asked for', () => {
  it('"where is my order?" with nothing on record and the store ready: ORDER_ASK, no writer, no hand-off', async () => {
    const p: P = { ...ports(), orderLookup: new Lookup({ kind: 'off' }, true) };
    const { r } = await run(p, 'Where is my order?');
    expect(r.reply).toBe(ORDER_ASK.en);
    expect(r.answerPath).toBe('canned');
    expect(r.notice).toBeNull();
    expect(p.replyWriter.calls).toBe(0);
  });

  it('the store not ready: what it was before (a person is asked)', async () => {
    const p: P = { ...ports(), orderLookup: new Lookup({ kind: 'off' }, false) };
    const { r } = await run(p, 'Where is my order?');
    expect(r.reply).not.toBe(ORDER_ASK.en);
  });

  it('in the customer\'s language: Chinese gets the Chinese sentence', async () => {
    const p: P = { ...ports(), orderLookup: new Lookup({ kind: 'off' }, true) };
    p.analyzer.next = { ...p.analyzer.next!, language: { detected: 'zh', replyIn: 'zh' } } as Analysis;
    const { r } = await run(p, '我的订单到哪了？');
    expect(r.reply).toBe(ORDER_ASK.zh);
  });

  it('a number with no e-mail, the store ready: ORDER_ASK_EMAIL', async () => {
    const lookup = new Lookup({ kind: 'off' }, true);
    const p: P = { ...ports(), orderLookup: lookup };
    const { r } = await run(p, 'Where is order #1042?');
    expect(lookup.asked).toBe(1);
    expect(r.reply).toBe(ORDER_ASK_EMAIL.en);
    expect(r.answerPath).toBe('canned');
  });

  it('a port without `ready` never asks', async () => {
    const p: P = { ...ports(), orderLookup: { look: async () => ({ kind: 'off' }) } };
    const { r } = await run(p, 'Where is order #1042?');
    expect(r.reply).not.toBe(ORDER_ASK_EMAIL.en);
  });
});

describe('rule 179 · an e-mail asked for on the website chat\'s hand-off', () => {
  it('website chat, no e-mail, mailbox connected: the hand-off sentence, then EMAIL_ASK', async () => {
    const p: P = { ...ports({ channel: 'web_chat' }), canMailCustomer: async () => true };
    const { r } = await run(p, 'Let me talk to a person');
    expect(r.notice).toBe('handoff');
    expect(r.reply).toBe(`${HANDOFF_REPLIES.en} ${EMAIL_ASK.en}`);
  });

  it('no mailbox: the hand-off sentence alone (the owner, 2026-12-14: from the shop\'s mailbox only)', async () => {
    const p: P = { ...ports({ channel: 'web_chat' }), canMailCustomer: async () => false };
    const { r } = await run(p, 'Let me talk to a person');
    expect(r.reply).toBe(HANDOFF_REPLIES.en);
  });

  it('an e-mail already known, or typed now: not asked again', async () => {
    const known: P = { ...ports({ channel: 'web_chat', contact: { email: 'ana@example.test' as Email } }), canMailCustomer: async () => true };
    expect((await run(known, 'Let me talk to a person')).r.reply).toBe(HANDOFF_REPLIES.en);
    const typed: P = { ...ports({ channel: 'web_chat' }), canMailCustomer: async () => true };
    expect((await run(typed, 'Let me talk to a person, ana@example.test')).r.reply).toBe(HANDOFF_REPLIES.en);
  });

  it('another channel: the hand-off sentence it always was', async () => {
    const p: P = { ...ports({ channel: 'whatsapp' }), canMailCustomer: async () => true };
    expect((await run(p, 'Let me talk to a person')).r.reply).toBe(HANDOFF_REPLIES.en);
  });
});
