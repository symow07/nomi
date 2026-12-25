import { HOLD_OUTCOME, HOLD_REASON } from '../../src/db/assistantStop.js';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gateOutbound, GATE_REFUSALS, type GateInput } from '../../src/core/channel/sendGate.js';
import { isProblemSignal, toTriggerReason, PROBLEM_SIGNAL_KINDS } from '../../src/core/scoring/signals.js';
import { SIGNAL_SAMPLES } from '../fixtures/signals.js';
import { t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * 0070 — the owner's Stop, on every channel: what the send gate does with it,
 * and where the worker asks it. The behaviour over Postgres is
 * tests/integration/assistant-stop.test.ts.
 */

const openPlan = { action: 'send_free', ownerNoteZh: '' } as const;
const base: GateInput = {
  origin: 'employee', assignedTo: null, paused: false, windowPlan: openPlan,
  activated: true, pilotMode: false, recipientAllowed: true, silenced: false, stopped: true, frozen: false,
};
const src = (rel: string) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');

describe('the gate: Stop binds the machine, never the owner', () => {
  it('refuses a message the assistant wrote', () => {
    expect(gateOutbound(base)).toEqual({ allow: false, reason: 'stopped' });
  });

  it('refuses a follow-up a schedule released', () => {
    expect(gateOutbound({ ...base, origin: 'outreach', automated: true }))
      .toEqual({ allow: false, reason: 'stopped' });
  });

  it('lets the owner’s own reply through', () => {
    expect(gateOutbound({ ...base, origin: 'owner' })).toEqual({ allow: true, viaTemplate: false });
  });

  it('answers exactly as before when nothing is stopped', () => {
    expect(gateOutbound({ ...base, stopped: false, frozen: false })).toEqual({ allow: true, viaTemplate: false });
  });

  it('names the ops switch first when both are set — the reason the owner did not choose', () => {
    expect(gateOutbound({ ...base, silenced: true })).toEqual({ allow: false, reason: 'silenced' });
  });

  it('is a refusal the owner reads in every language: what happened, why, what to do', () => {
    expect(GATE_REFUSALS).toContain('stopped');
    for (const l of LOCALES) {
      for (const part of ['what', 'why', 'do'] as const) {
        const key = `refused.${part}.stopped` as MessageKey;
        expect(t(l, key, { name: 'X' }), `${l} ${key}`).not.toBe(key);
      }
    }
  });
});

describe('the handoff a stopped assistant makes', () => {
  it('is a problem signal, so the conversation needs a person — with its own reason', () => {
    expect(PROBLEM_SIGNAL_KINDS).toContain('assistant_stopped');
    expect(isProblemSignal(SIGNAL_SAMPLES.assistant_stopped)).toBe(true);
    expect(toTriggerReason(SIGNAL_SAMPLES.assistant_stopped)).toBe('assistant_stopped');
    for (const l of LOCALES) {
      expect(t(l, 'takeover.reason.assistant_stopped' as MessageKey), l).not.toBe('takeover.reason.assistant_stopped');
    }
  });
});

describe('where Stop is asked', () => {
  it('the worker asks FIRST: before an owner’s "answer this", and before any turn can run', () => {
    const w = src('src/worker/main.ts');
    const body = w.slice(w.indexOf('async function onInbound('));
    // 0071 — one question for both holds: the owner's Stop and the ops switch.
    // BILL — asked through turnHold, which asks assistantHold first.
    const asked = body.indexOf('turnHold(');
    expect(asked).toBeGreaterThan(0);
    expect(asked).toBeLessThan(body.indexOf('if (job.data.answerOnly) {'));
    expect(asked).toBeLessThan(body.indexOf('runTurn('));
    expect(asked).toBeLessThan(body.indexOf('flushPendingText('));
  });

  it('the store resolves it inside the send’s own transaction, and the worker hands it to the gate', () => {
    expect(src('src/db/channels.ts')).toMatch(/const stopped = await assistantStopped\(tx, businessId\);/);
    expect(src('src/outbound/worker.ts')).toContain('stopped: ctx.stopped,');
    // D4 — and the freeze beside it, required all the way down too.
    expect(src('src/outbound/worker.ts')).toContain('frozen: ctx.frozen,');
  });

  it('the one hand-back and the one approval path both ask it, inside their own transaction', () => {
    const takeover = src('src/conversations/takeover.ts');
    expect(takeover).toContain('const hold = await assistantHold(tx, input.businessId);');
    expect(takeover).toContain('outcome: HOLD_OUTCOME[hold]');
    const approve = src('src/pipeline/approve.ts');
    expect(approve).toContain("cmd.kind === 'approve' || cmd.kind === 'edit' ? await assistantHold(tx, input.businessId) : null");
    expect(approve).toContain('outcome: HOLD_OUTCOME[hold]');
    // G3 — one map from the hold to what the owner is told; the allowance has its own.
    // 4.1 (0240) — the trial over with no card is the same hold under its own name (fix round D4).
    expect(HOLD_OUTCOME).toEqual({ silenced: 'assistant_silenced', stopped: 'assistant_stopped', allowance: 'allowance_used', billing: 'billing_lapsed', trial_over: 'billing_trial_over' });
  });

  it('0071 — the ops switch hands the buyer to a person under its own reason, in every language', () => {
    expect(PROBLEM_SIGNAL_KINDS).toContain('ops_silenced');
    expect(isProblemSignal(SIGNAL_SAMPLES.ops_silenced)).toBe(true);
    expect(toTriggerReason(SIGNAL_SAMPLES.ops_silenced)).toBe('ops_silenced');
    for (const l of LOCALES) {
      for (const k of ['takeover.reason.ops_silenced', 'takeover.flash.assistant_silenced', 'inbox.flash.assistant_silenced',
        'today.silenced.title', 'today.silenced.body', 'assistant.silenced.note'] as const) {
        expect(t(l, k as MessageKey, { name: 'X' }), `${l} ${k}`).not.toBe(k);
      }
    }
    expect(src('src/worker/main.ts')).toContain('{ kind: HOLD_REASON[hold] }');
    expect(HOLD_REASON).toEqual({ silenced: 'ops_silenced', stopped: 'assistant_stopped', allowance: 'allowance_used', billing: 'billing_lapsed', trial_over: 'billing_trial_over', plan_limit: 'plan_limit',
      // Jury fix C7 (0248) — held in silence: the worker hands nobody anything for it.
      not_customer: 'not_customer',
      // Rule 176 (0281) — the quiet after a polite close is held in silence too; the day's 30 replies hand it to a person.
      quiet: 'quiet', reply_limit: 'reply_limit', reply_limit_idle: 'reply_limit_idle' });
  });

  it('4.1 fix D4 — the trial over with no card has its own words wherever the lapse has its own, in every language', () => {
    expect(PROBLEM_SIGNAL_KINDS).toContain('billing_trial_over');
    expect(toTriggerReason(SIGNAL_SAMPLES.billing_trial_over)).toBe('billing_trial_over');
    for (const l of LOCALES) {
      for (const [k, lapse] of [['takeover.reason.billing_trial_over', 'takeover.reason.billing_lapsed'],
        ['takeover.flash.billing_trial_over', 'takeover.flash.billing_lapsed'], ['inbox.flash.billing_trial_over', 'inbox.flash.billing_lapsed'],
        ['order.flash.billing_trial_over', 'order.flash.billing_lapsed'], ['advisor.k.held.trial_over', 'advisor.k.held.billing'],
        ['refused.frozen.trialOver.why', 'refused.why.frozen'], ['refused.frozen.trialOver.do', 'refused.do.frozen']] as const) {
        const said = t(l, k as MessageKey, { name: 'X' });
        expect(said, `${l} ${k}`).not.toBe(k);
        expect(said, `${l} ${k} must not be the lapse's words`).not.toBe(t(l, lapse as MessageKey, { name: 'X' }));
      }
    }
  });
});
