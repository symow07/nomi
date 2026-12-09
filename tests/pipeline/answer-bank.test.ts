import { describe, it, expect } from 'vitest';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import type { AnswerBankRepo } from '../../src/db/ports.js';
import { askedTheSame, keepable, questionKey } from '../../src/core/conversation/answerBank.js';
import { emptyState, CONVERSATION } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/**
 * Rule 153 (the owner, 2026-12-09) — "every response … the LLM generates should be in a loop and get stored … Nomi
 * should still be able to respond if a question has been already asked … make it cost less with time."
 *
 *   · a reply the writer wrote is filed with its question; one sent alone is kept as sent alone, a draft as waiting;
 *   · the same question again is answered from the bank, with no writer, and the use is counted;
 *   · with every provider down, a kept answer still answers; with none, the turn fails as it always did;
 *   · a kept answer goes through every guard: a figure today's facts do not hold is never said again;
 *   · a question that differs in what the answer is about ("France" / "Spain") is never answered by it.
 */
const NOW = new Date('2026-12-09T10:00:00Z');

type Kept = Parameters<AnswerBankRepo['keep']>[0] & { id: string; uses: number; active: boolean };

function memoryBank(): AnswerBankRepo & { rows: Kept[] } {
  const rows: Kept[] = [];
  return {
    rows,
    async find(q) {
      // The words half of answer_bank_find, enough for the turn: same frame, the same key.
      const r = rows.find((x) => x.active && x.language === q.language && x.phase === q.phase && x.first === q.first
        && x.productId === q.productId && x.key === q.key);
      return r ? { id: r.id, question: r.question, answer: r.answer, closeness: 1, via: 'words' as const } : null;
    },
    async keep(e) { rows.push({ ...e, id: `b${rows.length + 1}`, uses: 0, active: e.draftId === null }); },
    async used(id) { const r = rows.find((x) => x.id === id); if (r) r.uses++; },
  };
}

function ports() {
  const tenant = new FakeTenant();
  const bank = memoryBank();
  Object.assign(tenant, { bank });
  const p = { tenant, retriever: new FakeRetriever(), analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(), now: () => NOW };
  tenant.grantRows = (['qualify', 'recommend', 'quote'] as const).map((capability) => ({ capability, mode: 'auto' as const, timeWindow: null }));
  tenant.speakerIs = { name: 'Lily', role: 'sales', note: null, business: { name: 'Halden Studio', kind: null, country: null, description: null } };
  tenant.discloseFirst = false;
  tenant.seed(CONVERSATION, emptyState({ phase: 'clarification' }));
  return { p: p as TurnPorts & typeof p, bank };
}

const analysis: Analysis = {
  language: { detected: 'en', replyIn: 'en' },
  intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'clarification',
};
let n = 0;
const req = (text: string) => ({ conversationId: CONVERSATION, messageId: `bank-${++n}`, text });
async function turn(p: TurnPorts, text: string) {
  const q = req(text);
  const r = await computeTurn(p, q);
  const fx = await commitTurn(p, q, r, Date.now());
  return { r, sent: fx.outbound?.reply ?? null };
}

describe('rule 153 · the answer bank in the turn', () => {
  it('a written reply sent alone is kept with its question, as sent alone', async () => {
    const { p, bank } = ports();
    p.analyzer.next = analysis;
    p.replyWriter.replies = ['Yes, we deliver across France in three to five days.'];
    const { r, sent } = await turn(p, 'Do you deliver to France?');
    expect(r.answerPath).toBe('model');
    expect(sent).toBe('Yes, we deliver across France in three to five days.');
    expect(bank.rows).toHaveLength(1);
    expect(bank.rows[0]).toMatchObject({ question: 'Do you deliver to France?', key: 'do you deliver to france', language: 'en', draftId: null, phase: 'clarification' });
  });

  it('asked again, the kept answer is said with no writer, and its use is counted', async () => {
    const { p, bank } = ports();
    p.analyzer.next = analysis;
    p.replyWriter.replies = ['Yes, we deliver across France in three to five days.'];
    await turn(p, 'Do you deliver to France?');
    const writes = p.replyWriter.calls;
    const { r, sent } = await turn(p, 'do you deliver to france');
    expect(r.answerPath).toBe('banked');
    expect(p.replyWriter.calls).toBe(writes);
    expect(sent).toBe('Yes, we deliver across France in three to five days.');
    expect(bank.rows[0]!.uses).toBe(1);
    // A kept answer said again is not kept a second time.
    expect(bank.rows).toHaveLength(1);
  });

  it('with every provider down, a kept answer still answers; with none, the turn fails as before', async () => {
    const { p, bank } = ports();
    bank.rows.push({ id: 'k1', uses: 0, active: true, conversationId: CONVERSATION, turnMessageId: 'old', draftId: null,
      question: 'Do you deliver to France?', key: 'do you deliver to france', language: 'en', productId: null,
      phase: 'clarification', first: true, answer: 'Yes, we deliver across France.', meaning: null });
    const down = new Error('provider unreachable');
    p.analyzer.analyze = async () => { throw down; };
    p.replyWriter.write = async () => { throw down; };
    // With no model, a Latin-script language is read from what the customer was answered in before (LG).
    p.tenant.seed(CONVERSATION, emptyState({ phase: 'clarification', preferredLanguage: 'en' }));
    const { r, sent } = await turn(p, 'Do you deliver to France?');
    expect(r.answerPath).toBe('banked');
    expect(r.usage.llmCalls).toBe(0);
    expect(sent).toBe('Yes, we deliver across France.');
    await expect(computeTurn(p, req('What fabrics do you use?'))).rejects.toBe(down);
  });

  it('a kept answer with a figure today\'s facts do not hold is not said again: the writer answers', async () => {
    const { p, bank } = ports();
    bank.rows.push({ id: 'k1', uses: 0, active: true, conversationId: CONVERSATION, turnMessageId: 'old', draftId: null,
      question: 'How much is shipping?', key: 'how much is shipping', language: 'en', productId: null,
      phase: 'clarification', first: true, answer: 'Shipping is €25 anywhere.', meaning: null });
    p.analyzer.next = analysis;
    p.replyWriter.replies = ['Shipping depends on where you are.'];
    const { r, sent } = await turn(p, 'How much is shipping?');
    expect(r.answerPath).toBe('model');
    expect(sent).toBe('Shipping depends on where you are.');
    expect(bank.rows[0]!.uses).toBe(0);
  });
});

describe('rule 153 · what counts as the same question', () => {
  it('folds case, punctuation and width, and keeps every script', () => {
    expect(questionKey('  Do you deliver to FRANCE?? ')).toBe('do you deliver to france');
    expect(questionKey('你们发货到法国吗？')).toBe('你们发货到法国吗');
    expect(questionKey('هل توصلون إلى فرنسا؟')).toBe('هل توصلون إلى فرنسا');
  });

  it('never answers a question that differs in what the answer is about', () => {
    const answer = 'Yes, we deliver across France.';
    expect(askedTheSame('Do you deliver to France?', 'do you deliver to france', answer)).toBe(true);
    expect(askedTheSame('Do you deliver to Spain?', 'Do you deliver to France?', answer)).toBe(false);
    expect(askedTheSame('你们发货到西班牙吗', '你们发货到法国吗', '是的，我们发货到法国。')).toBe(false);
  });

  it('never answers a question with other numbers', () => {
    expect(askedTheSame('Do you have it in size 38?', 'Do you have it in size 40?', 'Yes, it is in stock.')).toBe(false);
    expect(askedTheSame('Do you have it in size 38?', 'do you have it in size 38', 'Yes, it is in stock.')).toBe(true);
  });

  it('keeps nothing that can carry one customer\'s details to another', () => {
    expect(keepable('Yes, we deliver across France.', 'Amira Haddad')).toBe(true);
    expect(keepable('Thanks Amira, we deliver across France.', 'Amira Haddad')).toBe(false);
    expect(keepable('Write to us at hello@shop.example.', null)).toBe(false);
    expect(keepable('See https://shop.example/size-guide', null)).toBe(false);
    expect(keepable('Your tracking number is 1Z 999 AA1 0123 4567 84.', null)).toBe(false);
    expect(keepable('Call 06 12 34 56 78.', null)).toBe(false);
  });
});
