import { sql } from 'kysely';
import type { Tx } from '../db/client.js';
import type { tenantRepos } from '../db/repos.js';
import type { ConversationId } from '../core/types/ids.js';
import { ownershipOf, canTransition } from '../core/conversation/ownership.js';
import { asksForDeletion } from '../core/safety/deletion.js';
import { readOptOut } from '../core/scoring/detect.js';
import { fixedLanguage, gateLanguage, UNDETERMINED } from '../core/conversation/gateLanguage.js';
import { handoffReply, replyWhen } from '../core/conversation/handoffWhen.js';
import { disclosureFor, withDisclosure } from '../core/conversation/disclosure.js';
import { parseWeek } from '../core/owner/week.js';

/**
 * B4 (jury fix, the rest) — THE DAY'S ALLOWANCE IS USED, AND THE CUSTOMER IS STILL TOLD.
 *
 * While the allowance is used no model may be asked (G3, 0101), so the turn is held and the conversation handed to a
 * person. Before this the customer heard nothing until the morning: a dead end at night, the jury's AGENT-19. Now the
 * fixed hand-off sentence goes, with when a person is there (rule 126) — a sentence of Nomi's own, no model, nothing
 * of the writer's, so it costs nothing the allowance counts.
 *
 * Said ONCE: only when this hold is what moves the conversation from the assistant to a person. A second message that
 * night finds it already waiting and is answered by nobody, as before. And never where nothing may be said:
 *   · a customer who asked to stop (0135) or for their data to be deleted (rule 18: nothing sent);
 *   · a language nobody can tell, or whose disclosure has no native read (rule 1), and an unconfirmed name (rule 2);
 *   · a conversation not yet told it is the assistant, unless the disclosure can go in front (rule 3).
 * The owner's Stop and the operator's silence are holds of their own and never reach here; the send gate still binds.
 */
export async function allowanceHandoffLine(
  tx: Tx,
  tenant: ReturnType<typeof tenantRepos>,
  conversationId: ConversationId,
  said: readonly string[],
  opts: { readonly released: (language: string) => boolean; readonly now: Date },
): Promise<string | null> {
  if (said.some((t) => readOptOut(t)?.kind === 'opt_out' || asksForDeletion(t) !== null)) return null;
  const state = await tenant.conversations.loadState(conversationId);
  if (!state || !canTransition(ownershipOf(state.assignedTo), 'WAITING_HUMAN')) return null;
  // As the gate reads a turn (rule 65), with no analysis to ask: these lines newest first, then the customer's three
  // before them, against the language an earlier analysis recorded for them. A first message in a Latin script
  // usually tells nobody (`und`), and then nothing is said: the gate never guesses a language to speak in.
  const earlier = (await tenant.conversations.recentMessages(conversationId, { limit: 6, excluding: [] }))
    .filter((m) => m.direction === 'inbound').map((m) => m.text).reverse().slice(0, 3);
  const language = gateLanguage([...[...said].reverse(), ...earlier], state.preferredLanguage);
  if (language === UNDETERMINED || !opts.released(language)) return null;
  // Rule 154 — the sentence names no assistant, so no confirmed name is waited for.
  const line = handoffReply(fixedLanguage(language), replyWhen({
    week: parseWeek(await tenant.hours()), zone: await tenant.zone(), now: opts.now,
    closures: await tenant.catalog.factoryClosures(),
  }));
  const told = (await sql<{ at: Date | null }>`
    select ai_disclosure_delivered_at as at from conversations where id = ${conversationId}::uuid`.execute(tx)).rows[0]?.at ?? null;
  // Rule 149 — the opening sentence only where the operator switched it on (`disclose_first`).
  if (told || !(await tenant.ops.disclosesFirst())) return line;
  const who = await tenant.conversations.speaker(conversationId);
  const disclosure = disclosureFor({ detected: language, name: who?.name ?? null, business: who?.business.name ?? null });
  return disclosure ? withDisclosure(disclosure, line) : null;
}
