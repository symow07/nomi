import type { Phase } from '../types/conversation.js';

/** Legal transitions. */
const ALLOWED: Readonly<Record<Phase, readonly Phase[]>> = {
  warm_intake: ['clarification', 'qualification', 'escalated', 'closed'],
  clarification: ['qualification', 'commercial_discussion', 'escalated', 'closed'],
  qualification: ['commercial_discussion', 'escalated', 'closed'],
  commercial_discussion: ['confirmation', 'escalated', 'closed'],
  confirmation: ['closed', 'escalated'],
  escalated: ['closed'],
  closed: [],
};

export function canAdvance(from: Phase, to: Phase): boolean {
  return from === to || (ALLOWED[from] ?? []).includes(to);
}

/** Move the conversation. */
export function advance(from: Phase, to: Phase): Phase {
  return canAdvance(from, to) ? to : from;
}
