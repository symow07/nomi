import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { validateProcedure, stepNow, choicesNow, isStep, branchOf, procedureContext, type Procedure, type ProcedureNow } from '../../src/core/owner/procedures.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { PROCEDURE_EXAMPLES, renderProceduresPage } from '../../src/api/web/procedures.js';
import { ANALYSIS_SCHEMA } from '../../src/llm/outputSchemas.js';

/**
 * Jury fix B9 (AGENT-17, AGENT-M15) — procedures with choices: "Ask whether they want a refund or an exchange" is a
 * question, not money moving; "If they want a refund: hand to me" is a branch the analyser chooses from the
 * customer's answer; three examples (a return, a size exchange, a late delivery) fill the form in every language.
 */
const v = (steps: string) => validateProcedure({ title: 'A return', steps });
const ok = (steps: string) => { const r = v(steps); if (!r.ok) throw new Error(`${r.problem}@${r.step}`); return r.value; };
const RETURN = ok([
  'Ask which item they want to return and why.',
  'Ask whether they want a refund or an exchange.',
  'If they want a refund: hand to me.',
  'If they want an exchange: ask which size they want instead.',
  'Otherwise: hand to me.',
  'Hand to me to confirm the exchange.',
].join('\n'));
const proc: Procedure = { id: 'p1', title: 'A return', steps: RETURN.steps };

describe('B9 · what a step may say', () => {
  it('asking about a refund is a question; doing or offering one still moves money', () => {
    expect(v('Ask whether they want a refund or an exchange.').ok).toBe(true);
    expect(v('Demander si le client préfère un remboursement ou un échange.').ok).toBe(true);
    expect(v('问客户是否要退款还是换货。').ok).toBe(true);
    expect(v('Refund them.')).toMatchObject({ ok: false, problem: 'money' });
    expect(v('Offer a refund.')).toMatchObject({ ok: false, problem: 'money' });
  });
  it('a choice: its condition and its action; the action is held to every rule', () => {
    expect(branchOf('If they want a refund: hand to me.')).toEqual({ when: 'they want a refund', action: 'hand to me.' });
    expect(branchOf('Otherwise: hand to me.')).toEqual({ otherwise: true, action: 'hand to me.' });
    expect(branchOf('如果客户要换货：问客户想换哪个尺码。')).toEqual({ when: '客户要换货', action: '问客户想换哪个尺码。' });
    expect(branchOf('Ask which size.')).toBeNull();
    expect(RETURN.steps.map((s) => [s.kind, s.when ?? (s.otherwise ? 'otherwise' : null)])).toEqual([
      ['do', null], ['do', null], ['handoff', 'they want a refund'], ['do', 'they want an exchange'], ['handoff', 'otherwise'], ['handoff', null],
    ]);
    expect(v('Ask which item.\nIf they want a refund: refund them.')).toMatchObject({ ok: false, problem: 'money', step: 2 });
    // A condition may hold a number (it is never written to a customer); never a price, and the action no figure.
    expect(v('Ask when they bought it.\nIf it was more than 30 days ago: hand to me.').ok).toBe(true);
    expect(v('Ask which item.\nIf they want it: quote 30 pieces.')).toMatchObject({ ok: false, problem: 'price', step: 2 });
  });
  it('a procedure cannot start with a choice, "Otherwise" needs an "If" before it, and nothing follows choices that all hand over', () => {
    expect(v('If they want a refund: hand to me.')).toMatchObject({ ok: false, problem: 'branch_first', step: 1 });
    expect(v('Ask which item.\nOtherwise: hand to me.')).toMatchObject({ ok: false, problem: 'otherwise_alone', step: 2 });
    expect(v('Ask which item.\nIf they want a refund: hand to me.\nOtherwise: hand to me.\nAsk the size.')).toMatchObject({ ok: false, problem: 'after_handoff', step: 4 });
    expect(v('Ask which item.\nIf they want a refund: hand to me.\nAsk the size.').ok).toBe(true);
    expect(v(Array.from({ length: 12 }, (_, i) => `Ask question ${'abcdefghijkl'[i]}.`).join('\n')).ok).toBe(true);
  });
});

describe('B9 · the turn: the analyser chooses, the procedure follows', () => {
  it('before the choices, their conditions are what the analyser is asked', () => {
    expect(choicesNow([proc], { id: 'p1', step: 2 })).toEqual(['they want a refund', 'they want an exchange']);
    expect(choicesNow([proc], { id: 'p1', step: 1 })).toEqual([]);
  });
  it('choice 1 hands over; choice 2 is the exchange step, and the record goes past the whole run', () => {
    expect(stepNow([proc], { id: 'p1', step: 2 }, null, 1)).toMatchObject({ index: 3, last: 5, step: { kind: 'handoff' } });
    const two = stepNow([proc], { id: 'p1', step: 2 }, null, 2) as ProcedureNow;
    expect(two).toMatchObject({ index: 4, last: 5, step: { kind: 'do' } });
    expect(procedureContext(two).do).toBe('ask which size they want instead.');
    // After the run, the next message does step 6.
    expect(stepNow([proc], { id: 'p1', step: two.last }, null)).toMatchObject({ index: 6, step: { kind: 'handoff' } });
  });
  it('nothing chosen: "Otherwise"; with no "Otherwise", the procedure waits in its place', () => {
    expect(stepNow([proc], { id: 'p1', step: 2 }, null, null)).toMatchObject({ index: 5, step: { kind: 'handoff' } });
    const plain: Procedure = { id: 'p2', title: 'x', steps: ok('Ask which item.\nIf they want a refund: hand to me.\nIf they want an exchange: ask the size.').steps };
    const w = stepNow([plain], { id: 'p2', step: 1 }, null, null);
    expect(isStep(w)).toBe(false);
    expect(w).toMatchObject({ waiting: true, before: 1 });
    // A number that is not one of the run's conditions is no choice.
    expect(isStep(stepNow([plain], { id: 'p2', step: 1 }, null, 7))).toBe(false);
  });
  it('the analyser is told the choices and answers a number or null', () => {
    const prompt = readFileSync('prompts/analysis.txt', 'utf8');
    expect(prompt).toContain('PROCEDURE CHOICES');
    expect(prompt).toContain('procedure_choice');
    expect(JSON.stringify(ANALYSIS_SCHEMA)).toContain('procedure_choice');
  });
});

describe('B9 · the three examples', () => {
  it('each, in every language, is a procedure the page accepts', () => {
    for (const l of LOCALES) for (const e of PROCEDURE_EXAMPLES) {
      const r = validateProcedure({ title: messages[l][`procedures.example.${e}.title`], steps: messages[l][`procedures.example.${e}.steps`] });
      expect(r.ok, `${l} ${e}: ${r.ok ? '' : `${r.problem}@${r.step}`}`).toBe(true);
      if (e === 'return' && r.ok) expect(r.value.steps.filter((s) => s.when !== undefined).length, `${l}`).toBe(2);
    }
  });
  it('"Start from an example" fills the form, escaped, and saves nothing', () => {
    const html = renderProceduresPage('en', true, [], null, 'return');
    expect(html).toContain('value="A return"');
    expect(html).toContain('If they want a refund: hand to me.');
    expect(html).toContain('?example=late#new-procedure');
    expect(renderProceduresPage('en', false, [], null, 'return')).not.toContain('?example=');
  });
});
