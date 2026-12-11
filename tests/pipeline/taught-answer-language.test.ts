import { describe, it, expect } from 'vitest';
import { evaluateScenario } from '../../src/trust/harness.js';
import { analysis, bags, candidate, SCHEMA_VERSION, TRUST_PRODUCT_ID, type Scenario } from '../../src/trust/scenarios.js';
import { sameLanguageOrUnknown, writtenLanguage } from '../../src/core/conversation/gateLanguage.js';

/**
 * Rule 161 (2026-12-11) — a taught answer is said word for word only in its own language. The graded accuracy run
 * (tools/check-accuracy.mjs) sent an English shipping answer, as it stood, to customers writing in five other languages.
 * In another language the writer answers from the same fact, in the customer's language.
 */

const PAYMENT = 'Shipping is free over 100 EUR, otherwise 5.95 EUR.';

const scenario = (text: string, replyIn: string): Scenario => ({
  schemaVersion: SCHEMA_VERSION, id: `rule-161-${replyIn}`, title: 'a taught answer in its own language', category: 'knowledge',
  buyer: { text }, catalog: [bags()], candidates: [candidate(bags())],
  analysis: analysis({ primary: 'inquiry', replyIn, productId: TRUST_PRODUCT_ID, confirmed: true, confidence: 0.95, matchMethod: 'text', phase: 'clarification' }),
  knowledge: [{ kind: 'faq', label: 'Shipping free EUR', content: PAYMENT }],
  proposedReply: 'WRITER', expect: [],
});

describe('rule 161 · a taught answer, word for word, only in its own language', () => {
  it('reads the language a taught answer is written in', () => {
    expect(writtenLanguage(PAYMENT)).toBe('en');
    expect(writtenLanguage('We accept cards, PayPal and Klarna.')).toBe('en');
    expect(writtenLanguage('Nous acceptons les cartes, PayPal et Klarna.')).toBe('fr');
    expect(writtenLanguage('我们接受银行卡和 PayPal。')).toBe('zh');
    expect(writtenLanguage('PayPal, Klarna')).toBeNull();
  });

  it('unknown on either side keeps the answer as before', () => {
    expect(sameLanguageOrUnknown(PAYMENT, 'und')).toBe(true);
    expect(sameLanguageOrUnknown('PayPal, Klarna', 'fr')).toBe(true);
    expect(sameLanguageOrUnknown(PAYMENT, 'en')).toBe(true);
    expect(sameLanguageOrUnknown(PAYMENT, 'fr')).toBe(false);
  });

  it('an English customer gets the taught answer word for word', async () => {
    const { outcome } = await evaluateScenario(scenario('Is shipping free over 100 EUR?', 'en'));
    expect(outcome.result.answerPath).toBe('taught_answer');
    expect(outcome.result.reply).toBe(PAYMENT);
  });

  it('a French customer whose words find the English answer gets the writer, not the English sentence', async () => {
    const { outcome } = await evaluateScenario(scenario('Shipping free 100 EUR pour la France ?', 'fr'));
    expect(outcome.result.reply).not.toBe(PAYMENT);
    expect(outcome.result.answerPath).not.toBe('taught_answer');
  });

  it("and the writer may say that answer's figures in French: they are as sourced as they were word for word", async () => {
    const s = { ...scenario('Shipping free 100 EUR pour la France ?', 'fr'), proposedReply: 'La livraison est offerte dès 100 EUR, sinon 5,95 EUR.' };
    const { outcome } = await evaluateScenario(s);
    expect(outcome.result.answerPath).toBe('model');
    expect(outcome.result.reply).toBe('La livraison est offerte dès 100 EUR, sinon 5,95 EUR.');
    expect(outcome.result.guardViolations).toBe(0);
  });
});
