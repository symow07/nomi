/**
 * Rule 181 — SUPPORT CASES (website support chat, block 4). Every conversation a customer wrote in is a case, in one
 * of three states, read from what already happened in it and never stored:
 *
 *   - needs you: the customer's word is the newest and nobody answered it, or it waits for a person (a hand-over, a
 *     reply waiting for review). The Inbox's "Needs you".
 *   - waiting for the customer: our word is the newest (a reply went out) and the customer has not answered yet.
 *   - solved: marked Done after the customer's last message, or our word is the newest and the customer has said
 *     nothing for `SOLVED_AFTER_DAYS` days.
 *
 * The Support part of Reports counts the cases of a span by how they ended: solved by the assistant alone (no person
 * touched it), handed to the team, left without an answer (the customer's last message was never answered and is
 * older than `UNANSWERED_AFTER_HOURS`), and still open. A share is said as "8 of 12" (ADR-0008: no rates).
 */

/** Our word is the newest and the customer has said nothing for this long: the case counts as solved. */
export const SOLVED_AFTER_DAYS = 3;

/** The customer's last message has had no answer for this long: left without an answer, not just waiting. */
export const UNANSWERED_AFTER_HOURS = 24;

/** What customers asked about, from the analysis of each message they sent (`intent.primary`). */
export const SUPPORT_TOPICS = ['problem', 'question', 'choosing', 'price', 'ordering', 'other'] as const;
export type SupportTopic = (typeof SUPPORT_TOPICS)[number];

/** The analyser's intent, as a topic the owner reads. Anything unknown is "something else". */
export function topicOf(intent: string | null | undefined): SupportTopic {
  switch (intent) {
    case 'complaint': return 'problem';
    case 'inquiry': return 'question';
    case 'product_search': return 'choosing';
    case 'price_request': return 'price';
    case 'order_intent': return 'ordering';
    default: return 'other';
  }
}

export type CaseState = 'you' | 'customer' | 'solved';

/** One case's state, from its times (the Inbox view and the tests read the same rule as the SQL). */
export function caseStateOf(c: {
  readonly lastIn: Date | null; readonly lastOut: Date | null; readonly doneAt: Date | null; readonly needsPerson: boolean;
}, now: Date): CaseState {
  if (c.lastIn !== null && c.doneAt !== null && c.doneAt >= c.lastIn) return 'solved';
  if (c.needsPerson) return 'you';
  if (c.lastOut === null || (c.lastIn !== null && c.lastIn > c.lastOut)) return 'you';
  return now.getTime() - c.lastOut.getTime() >= SOLVED_AFTER_DAYS * 86_400_000 ? 'solved' : 'customer';
}
