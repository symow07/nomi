import { describe, it, expect } from 'vitest';
import { ATTENTION_PRIORITY, needsOwnerAttention, type OperationsSnapshot } from '../../src/api/web/operations.js';
import { ownershipOf, WAITING_HUMAN_AGENT, OWNER_AGENT } from '../../src/core/conversation/ownership.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * M16.2a — the Operations snapshot is a neutral, honest shape. These pure tests
 * pin down that it invents nothing (no scores/percentages/confidence/rankings)
 * and that the ownership mapping the read model relies on is the M16.1 one.
 */

const sample = (): OperationsSnapshot => ({
  range: 'week',
  attention: { pendingApprovals: 2, handoffs: 1, ownerHandling: 1, blockedMessages: 0 },
  activity: { handled: 5, draftsCreated: 4, corrections: 1 },
  knowledge: { openGaps: 3, recentCorrections: 1, recentlyTaught: 2 },
  channel: { status: 'not_connected', provider: 'disabled' }, budget: null,
  hasAttention: true,
});

describe('M16.2a · operations snapshot (pure)', () => {
  it('is a neutral shape — exactly the expected sections, all plain integers', () => {
    const s = sample();
    // G19 — `budget` joined them: her own ceiling, or null until she nears it.
    expect(Object.keys(s).sort()).toEqual(['activity', 'attention', 'budget', 'channel', 'hasAttention', 'knowledge', 'range']);
    for (const grp of [s.attention, s.activity, s.knowledge]) {
      for (const v of Object.values(grp)) expect(Number.isInteger(v)).toBe(true);
    }
  });

  it('invents no metric — no score / percentage / confidence / ranking anywhere', () => {
    const blob = JSON.stringify(sample()).toLowerCase();
    for (const banned of ['score', 'percent', '%', 'confidence', 'rank', 'rating', 'weight']) {
      expect(blob.includes(banned), banned).toBe(false);
    }
  });

  it('attention priority is explicit and ordered — no urgency scoring', () => {
    // M22: a message that never reached a buyer comes first — it is the only
    // concern here the owner has no other way to find. A handoff at least sits
    // visibly in the inbox; a refused reply left a buyer waiting on nothing.
    // 0076: then a buyer who asked for their data to be deleted and is waiting
    // for the owner's decision — a request she answers to, which handing the
    // conversation back does not clear; above every ordinary hand-off.
    // Then a buyer waiting for a person, replies to review, the threads she
    // took over herself, and knowledge gaps.
    // 0080: and before all of them, an order a customer said yes to: nothing
    // is confirmed or sent until the owner decides it.
    expect(ATTENTION_PRIORITY).toEqual(
      ['ordersWaiting', 'blockedMessages', 'deletionAsks', 'handoffs', 'pendingApprovals', 'ownerHandling', 'openGaps']);
    expect(ATTENTION_PRIORITY).not.toContain('activity');
  });

  it('a conversation the owner took over is attention, not background', () => {
    // Today used to render "you're all caught up · Lily is looking after your
    // buyers" while the owner personally owed a buyer a reply.
    const s: OperationsSnapshot = { ...emptyFactory,
      attention: { pendingApprovals: 0, handoffs: 0, ownerHandling: 1, blockedMessages: 0 }, hasAttention: true };
    expect(needsOwnerAttention(s)).toBe(true);
  });

  it('calm means calm: nothing waiting, nothing drafted, nothing of the owner’s own', () => {
    expect(needsOwnerAttention(emptyFactory)).toBe(false);
  });

  it('ownership mapping is the M16.1 one (handoffs vs owner-handling)', () => {
    expect(ownershipOf(WAITING_HUMAN_AGENT)).toBe('WAITING_HUMAN');   // → handoffs
    expect(ownershipOf(OWNER_AGENT)).toBe('OWNER_CONTROLLED');        // → ownerHandling
    expect(ownershipOf(null)).toBe('AI');                            // → neither
    expect(ownershipOf('agent-9')).toBe('OWNER_CONTROLLED');         // any human id counts as handling
  });
});
const emptyFactory: OperationsSnapshot = {
  range: 'today',
  attention: { pendingApprovals: 0, handoffs: 0, ownerHandling: 0, blockedMessages: 0 },
  activity: { handled: 0, draftsCreated: 0, corrections: 0 },
  knowledge: { openGaps: 0, recentCorrections: 0, recentlyTaught: 0 },
  channel: { status: 'not_connected', provider: 'disabled' }, budget: null,
  hasAttention: false,
};

describe('Phase 9 · Today claims nothing it cannot know (V1-088)', () => {
  it('"not live" says only what is true — nothing is sent — never that nothing is received', () => {
    expect(t('en', 'ops.system.notLive')).not.toMatch(/receiv/i);
  });
});
