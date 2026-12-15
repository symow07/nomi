import { CATALOGUE } from '../advisor/catalogue.js';

/**
 * Block G (0255) — WHAT A GROUP MAY BE TOLD. An answer in a group is read by everyone in it, so it is held to the
 * lowest access there (the spec's rule 3):
 *
 *   public  someone in the group is not a matched team member (a guest, an accountant, a member Nomi has not met, or
 *           a group the owner never raised): what any customer may know — what the business sells and its prices,
 *           whether stock is recorded, its opening hours and closures, what the assistant knows of a product.
 *   team    every person in the group is a matched owner or team member AND the owner raised the group to "team":
 *           everything "Ask Nomi" answers, except money.
 *   money   on top of team, only where the owner turned money on for that group: sales, spend, order values.
 *
 * Telegram tells a bot how many are in a group (`getChatMemberCount`) but not who: a group holds more people than
 * the matched members Nomi has met, and it is public, whatever the owner set. Counted again before every answer.
 */

export type GroupLevel = 'public' | 'team';

export const PUBLIC_ENTRIES: readonly string[] = ['F1', 'F5', 'H2', 'H2n', 'E5', 'H3'];

/** The entries whose every line is money: never in a group without money on. */
export const MONEY_ENTRIES: readonly string[] = ['A7', 'D1', 'D5', 'D7', 'D8', 'I4', 'I5'];

/** The catalogue entries a group may be answered from, at its level now. */
export function entriesFor(level: GroupLevel, money: boolean): readonly string[] {
  if (level === 'public') return PUBLIC_ENTRIES;
  // Rule 189 — P1 is about the app page Copilot is opened over: a group chat has none.
  return CATALOGUE.map((e) => e.id).filter((id) => id !== 'P1' && (money || !MONEY_ENTRIES.includes(id)));
}

export type Present = {
  /** The owner's setting for the group. */
  readonly access: GroupLevel;
  /** How many are in the group, the bot itself included, as Telegram counted it now; null when it would not say. */
  readonly memberCount: number | null;
  /** The members Nomi has met who are matched to an owner or a team member of the workspace (never an accountant). */
  readonly matchedTeam: number;
  /** Is everyone Nomi has met in the group matched to an owner or a team member? */
  readonly allMetAreTeam: boolean;
};

/** The level the group is answered at now: team only when the owner raised it AND nobody in it can be anyone else. */
export function levelNow(p: Present): GroupLevel {
  if (p.access !== 'team' || !p.allMetAreTeam || p.memberCount === null) return 'public';
  // Everyone in the group but the bot must be a matched team member Nomi has met.
  return p.memberCount - 1 <= p.matchedTeam ? 'team' : 'public';
}
