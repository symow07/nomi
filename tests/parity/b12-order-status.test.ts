/**
 * B12 (jury fix, AGENT-4; the master prompt's Q5) — "where is my order?" is its own kind of reply on the autonomy
 * ladder (`order_status`), answered from the order's recorded stage and tracking reference; with no order on record,
 * or a stage last set more days ago than the business allows (7 by default), a person answers.
 */
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  orderStageStale, orderStatusDate, orderStatusReply, ORDER_STALE_DAYS_DEFAULT,
} from '../../src/core/commerce/orderState.js';
import { CAPABILITIES } from '../../src/core/conversation/autonomy.js';
import { LEVEL_CAPABILITIES, levelOf, modesFor } from '../../src/core/conversation/autonomyLevel.js';
import { FIXED_LANGUAGES } from '../../src/core/conversation/gateLanguage.js';
import { TRIGGER_REASONS, PROBLEM_SIGNAL_KINDS, computeScores } from '../../src/core/scoring/signals.js';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import { emptyState, CONVERSATION } from './fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from '../pipeline/fakes.js';

const NOW = new Date('2026-07-14T12:00:00Z');
const daysAgo = (d: number): Date => new Date(NOW.getTime() - d * 86_400_000);

describe('B12 · a stage too old to tell', () => {
  it('is more than the business\'s days; exactly that many is still fresh', () => {
    expect(ORDER_STALE_DAYS_DEFAULT).toBe(7);
    expect(orderStageStale(daysAgo(7), NOW, 7)).toBe(false);
    expect(orderStageStale(new Date(daysAgo(7).getTime() - 1), NOW, 7)).toBe(true);
    expect(orderStageStale(daysAgo(2), NOW, 1)).toBe(true);
  });
});

describe('B12 · the sentence, in the customer\'s language', () => {
  const update = { state: 'shipped' as const, at: daysAgo(2), note: 'private', trackingReference: 'TRK-88213', by: 'owner' };
  it('English is unchanged from M46', () => {
    const r = orderStatusReply({ reference: 'NW-1042', update, formatDate: () => 'Sun, Jul 12' });
    expect(r.reply).toBe('Order NW-1042 is shipped as of Sun, Jul 12. The tracking reference is TRK-88213.');
  });
  it('every fixed language says the reference, the tracking reference and the date, and never the note', () => {
    for (const l of FIXED_LANGUAGES) {
      const r = orderStatusReply({ reference: 'NW-1042', update, formatDate: (d) => orderStatusDate(l, d, 'UTC'), language: l });
      expect(r.reply, l).toContain('NW-1042');
      expect(r.reply, l).toContain('TRK-88213');
      expect(r.reply, l).toContain('12');
      expect(r.reply, l).not.toContain('private');
      // Every digit in it is on the numeral guard's allow list: the date's digits are Latin in Arabic too.
      expect(r.allow, l).toContain(12);
    }
  });
});

describe('B12 · its own kind of reply, never moved by a level', () => {
  it('is a capability, and not one a level speaks for', () => {
    expect(CAPABILITIES).toContain('order_status');
    expect(LEVEL_CAPABILITIES).not.toContain('order_status');
    for (const level of ['waits', 'talks', 'sells'] as const) expect(modesFor(level).order_status).toBe('draft');
  });
  it('a workspace that let it go alone is still at its level', () => {
    expect(levelOf({ ...modesFor('talks'), order_status: 'auto' })).toBe('talks');
  });
  it('choosing a level writes only the kinds a level speaks for', () => {
    const src = readFileSync(new URL('../../src/pipeline/capability.ts', import.meta.url), 'utf8');
    expect(src).toContain('Object.entries(modesFor(level)).filter(([c]) => isLevelCapability(c))');
  });
  it('the schema knows the kind and the hand-off\'s reason', () => {
    const sql = readFileSync(new URL('../../migrations/0256_order_status_reply.sql', import.meta.url), 'utf8');
    expect(sql.match(/'order_status'\)/g)?.length).toBe(3);
    expect(sql.match(/'order_status_unknown'\)\);/g)?.length).toBe(2);
    expect(sql).toContain('order_stale_days integer not null default 7');
    expect(TRIGGER_REASONS).toContain('order_status_unknown');
    expect(PROBLEM_SIGNAL_KINDS).toContain('order_status_unknown');
    expect(computeScores([{ kind: 'order_status_unknown' }]).problem).toBe(100);
  });
});

describe('B12 · through the turn', () => {
  const ports = (): TurnPorts & { tenant: FakeTenant; analyzer: FakeAnalyzer; replyWriter: FakeReplyWriter } => ({
    tenant: new FakeTenant(), retriever: new FakeRetriever(), analyzer: new FakeAnalyzer(),
    replyWriter: new FakeReplyWriter(), now: () => NOW,
  });
  const analysis = (lang = 'en'): Analysis => ({
    language: { detected: lang, replyIn: lang },
    intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
    recommendedPhase: 'clarification',
  });
  const order = (setDaysAgo: number) => ({ orderId: 'o1', reference: 'NW-1042', update: {
    state: 'in_production' as const, at: daysAgo(setDaysAgo), note: null, trackingReference: null, by: 'owner' } });
  const req = (text: string) => ({ conversationId: CONVERSATION, messageId: 'm-b12', text });

  it('a fresh stage is answered from the row, as a draft until the owner lets the kind go alone', async () => {
    const p = ports();
    p.tenant.seed(CONVERSATION, emptyState());
    p.analyzer.next = analysis();
    p.tenant.latestOrder = order(3);
    const r = await computeTurn(p, req('where is my order?'));
    expect(r.answerPath).toBe('order_status');
    const e = await commitTurn(p, req('where is my order?'), r, Date.now());
    expect(e.outbound).toBeNull();
    expect(e.draftCreated).not.toBeNull();
  });

  it('let go alone, it goes alone', async () => {
    const p = ports();
    p.tenant.seed(CONVERSATION, emptyState());
    p.analyzer.next = analysis();
    p.tenant.latestOrder = order(3);
    p.tenant.grantRows.push({ capability: 'order_status', mode: 'auto', timeWindow: null });
    const r = await computeTurn(p, req('where is my order?'));
    const e = await commitTurn(p, req('where is my order?'), r, Date.now());
    expect(e.outbound?.reply).toContain('NW-1042');
  });

  it('a stage older than the business\'s days is not told: a person answers', async () => {
    const p = ports();
    p.tenant.seed(CONVERSATION, emptyState());
    p.analyzer.next = analysis();
    p.tenant.latestOrder = order(3);
    p.tenant.staleDays = 2;
    const r = await computeTurn(p, req('where is my order?'));
    expect(r.answerPath).not.toBe('order_status');
    expect(r.decision.action.kind).toBe('handoff');
    expect(r.reply ?? '').not.toContain('NW-1042');
  });

  it('no order on record: a person answers, nothing is invented', async () => {
    const p = ports();
    p.tenant.seed(CONVERSATION, emptyState());
    p.analyzer.next = analysis();
    p.tenant.latestOrder = null;
    const r = await computeTurn(p, req('where is my order?'));
    expect(r.decision.action.kind).toBe('handoff');
    expect(p.replyWriter.calls).toBe(0);
  });
});
