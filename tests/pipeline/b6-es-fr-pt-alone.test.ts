import { describe, it, expect } from 'vitest';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import { HANDOFF_REPLIES } from '../../src/core/conversation/templates.js';
import { autonomyReleasedFor, disclosureFor } from '../../src/core/conversation/disclosure.js';
import { emptyState, CONVERSATION } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/**
 * Jury fix B6 (AGENT-3; Q6) — SENDING ALONE IN SPANISH, FRENCH AND PORTUGUESE IS BUILT, AND SWITCHED OFF.
 *
 * Each waits for one thing only: a named native reader signing its disclosure sentence (`SIGNED` in disclosure.ts,
 * rule 1). This file proves both halves. With the real gate nothing in es / fr / pt is sent: the customer is handed to a
 * person, the reason recorded (`language_not_reviewed`). With the
 * gate as it will be on the day a reader signs (`releasedFor` true for the three), the same turn goes alone exactly as
 * an English one does: the first reply carries the disclosure in the customer's own language in front, and the
 * hand-off and stop lines are said in it too (rule 126, D2).
 */

const NOW = new Date('2026-12-07T10:00:00Z');
const CASES = [
  { lang: 'es', text: 'Hola, me gusta mucho este modelo.', answer: '¡Qué bien! ¿Para qué ocasión lo buscas?', person: 'quiero hablar con una persona' },
  { lang: 'fr', text: 'Bonjour, j’aime beaucoup ce modèle.', answer: 'Avec plaisir ! C’est pour quelle occasion ?', person: 'je veux parler à une personne' },
  { lang: 'pt', text: 'Olá, gostei muito desse modelo.', answer: 'Que bom! É para qual ocasião?', person: 'quero falar com uma pessoa' },
] as const;

function ports(signed: boolean, told: boolean) {
  const p = { tenant: new FakeTenant(), retriever: new FakeRetriever(), analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(), now: () => NOW };
  p.tenant.grantRows = (['greet', 'qualify', 'recommend'] as const).map((capability) => ({ capability, mode: 'auto' as const, timeWindow: null }));
  p.tenant.releasedFor = signed ? (l) => ['es', 'fr', 'pt', 'en', 'zh', 'ar'].includes((l ?? '').slice(0, 2)) : autonomyReleasedFor;
  p.tenant.seed(CONVERSATION, emptyState({
    phase: 'qualification',
    ...(told ? { aiDisclosedAt: new Date('2026-12-07T09:00:00Z'), aiDisclosureDeliveredAt: new Date('2026-12-07T09:00:05Z') } : {}),
  }));
  return p;
}
const analysis = (lang: string, wantsPerson = false): Analysis => ({
  language: { detected: lang, replyIn: lang },
  intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'qualification', wantsPerson,
});
async function run(p: ReturnType<typeof ports>, text: string) {
  const req = { conversationId: CONVERSATION, messageId: `m-${text.slice(0, 12)}`, text };
  const r = await computeTurn(p as TurnPorts, req);
  const fx = await commitTurn(p as TurnPorts, req, r, Date.now());
  return { r, fx, withheld: p.tenant.eventRows.find((e) => e.type === 'autonomy_withheld')?.payload as Record<string, unknown> | undefined };
}

describe('B6 · es / fr / pt: built, switched off until a native reader signs', () => {
  for (const c of CASES) {
    it(`${c.lang} TODAY: nothing is sent; the customer goes to a person, and why is recorded`, async () => {
      const p = ports(false, true);
      p.analyzer.next = analysis(c.lang);
      p.replyWriter.replies = [c.answer];
      const { r, fx } = await run(p, c.text);
      expect(r.gateLanguage).toBe(c.lang);
      expect(fx.outbound).toBeNull();
      expect(fx.handoffAlert).toBe(true);
      expect([...p.tenant.signalRows.values()].flat().map((x) => x.kind)).toContain('language_not_reviewed');
    });

    it(`${c.lang} SIGNED: the first reply goes alone, the disclosure in front in ${c.lang}`, async () => {
      const p = ports(true, false);
      p.analyzer.next = analysis(c.lang);
      p.replyWriter.replies = [c.answer];
      const { fx, withheld } = await run(p, c.text);
      expect(withheld).toBeUndefined();
      const who = await p.tenant.conversations.speaker(CONVERSATION);
      const sentence = disclosureFor({ detected: c.lang, name: who?.name ?? null, business: who?.business.name ?? null });
      expect(sentence).not.toBeNull();
      expect(fx.outbound?.reply.startsWith(sentence!)).toBe(true);
      expect(fx.outbound?.reply).toContain(c.answer);
      expect(fx.outbound?.reply).not.toContain('AI assistant');
    });

    it(`${c.lang} SIGNED: a customer who asks for a person hears the hand-off line in ${c.lang}, alone`, async () => {
      const p = ports(true, true);
      p.analyzer.next = analysis(c.lang, true);
      const { fx } = await run(p, c.person);
      expect(fx.outbound?.reply).toBe(HANDOFF_REPLIES[c.lang]);
    });
  }
});
