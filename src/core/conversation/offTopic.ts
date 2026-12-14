import type { OffTopicWhy } from '../types/conversation.js';

/**
 * Rule 176 (0281) — A CUSTOMER WHO IS NOT HERE TO BUY. The owner, 2026-12-14: "there are some people who can be just
 * using it to just burn our tokens for nothing. Nomi needs to read the situation, and if the customer isn't serious or
 * is just talking to it out of context … reply politely and try to stop the conversation. Otherwise, it doesn't answer
 * anymore." His picks the same day: quiet for 24 hours, then one fresh chance; 30 replies a day to one customer; a
 * customer closed for it is not one of the plan's customers.
 *
 * The analyser, which reads every message already, says what it is about (`topic`); no further model call is made.
 * Pure: the turn (src/pipeline/turn.ts) reads it, commitTurn saves what it decides, and `customer_reply_hold()` (0281)
 * holds the next turns before any model is asked.
 *
 *   · a message about the business (a greeting, small talk, a question about products, delivery, an order, a
 *     complaint) → nothing changes, and the count of strikes goes back to 0;
 *   · the first message in a row that is not → one short, friendly line back to what the shop sells (`redirect`);
 *   · the second in a row, or the first that is abusive → a polite close (`close`), then quiet for QUIET_HOURS;
 *   · after the quiet, one fresh chance: a message about the business is answered as ever, and one that is not is
 *     closed again at once (the strikes are not forgotten until a message is about the business).
 */

export type Topic = 'business' | OffTopicWhy;
export const TOPICS: readonly Topic[] = ['business', 'off_topic', 'prank', 'abusive'];

/** The owner's pick: how long the assistant stays quiet after the polite close. */
export const QUIET_HOURS = 24;
/** The owner's pick: replies to one customer in a day (or since a person handed it back) before a person decides. */
export const REPLIES_A_DAY = 30;
/** What any model is shown of one customer message: a pasted essay costs no more than this. */
export const MODEL_TEXT_MAX = 2000;

/** The analyser's word, read defensively: anything but one of the four is no reading (treated as about the business). */
export function readTopic(raw: unknown): Topic | null {
  return typeof raw === 'string' && (TOPICS as readonly string[]).includes(raw) ? raw as Topic : null;
}

export type Steer = 'redirect' | 'close';

/** What this message makes of the conversation's strikes, and what the reply must do. */
export function steerFor(topic: Topic | null | undefined, strikesBefore: number): { readonly strikes: number; readonly steer: Steer | null } {
  if (!topic || topic === 'business') return { strikes: 0, steer: null };
  const strikes = Math.min(1000, Math.max(0, strikesBefore) + 1);
  return { strikes, steer: topic === 'abusive' || strikes >= 2 ? 'close' : 'redirect' };
}

/** Until when the assistant stays quiet after a close sent at `now`. */
export const quietUntil = (now: Date): Date => new Date(now.getTime() + QUIET_HOURS * 3_600_000);

/** A customer's words as a model may read them: at most MODEL_TEXT_MAX characters, never half a surrogate pair. */
export function forModel(text: string): string {
  if (text.length <= MODEL_TEXT_MAX) return text;
  return Array.from(text).slice(0, MODEL_TEXT_MAX).join('');
}
