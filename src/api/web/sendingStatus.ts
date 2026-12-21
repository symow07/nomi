/**
 * Jury fix E15 — ONE SENDING STATUS. Whether replies go out alone, wait for the owner, or are stopped is said by one
 * mark, in one wording, from one source, on Today, the Inbox, a conversation and the Assistant overview.
 *
 * - The source is `aloneNow` (the answer the send gate's own facts give): `sendingStateOf` turns it into three states.
 *   Stopped is the owner's Stop or the operator's pause; alone is at least one kind of reply going out without the
 *   owner now; every other case waits.
 * - The words are `sending.*` (five locales), and nowhere else.
 * - The mark is the approved status pill (`statusPill`), and it is a link to the one place that changes the state it
 *   shows: Going live's Stop while stopped (Start again is there), Reply permissions otherwise (the level is chosen
 *   there).
 */
import { sql } from 'kysely';
import type { Tx } from '../../db/client.js';
import type { BusinessId } from '../../core/types/ids.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { aloneNow, type AloneFacts, type AloneNow } from '../../core/conversation/aloneNow.js';
import { autonomyReleased } from '../../core/conversation/disclosure.js';
import { assistantStopped } from '../../db/assistantStop.js';
import { loadKillSwitches } from '../../db/opsFlags.js';
import { rampState } from '../../db/ramp.js';
import { statusPill, type StatusTone } from './patterns.js';
import { t, messagingOff, sendingNow, workspaceFrozen, type SendingState } from './say.js';
import { esc } from './layout.js';

export type { SendingState };

/** The one reading: three states from `aloneNow`. */
export const sendingStateOf = (now: AloneNow): SendingState =>
  now.hold === 'silenced' || now.hold === 'stopped' ? 'stopped' : now.alone.length > 0 ? 'alone' : 'waits';

/** The pages that show the mark from the request's own reading: Today, the Inbox and a conversation (in the Inbox or on a
 * customer's page), Team and Going live, whose answer it stands beside. The Assistant overview reads it from the profile it already loads. */
export const SENDING_PAGES = /^\/app(?:\/?(?:\?|$)|\/team\/?(?:\?|$)|\/inbox(?:[/?]|$)|\/customers\/[0-9a-f-]{36}(?:[/?]|$)|\/assistant\/go-live(?:[/?]|$))/i;

/** Where the state is changed. */
export const SENDING_HREF: Readonly<Record<SendingState, string>> = {
  stopped: '/app/assistant/go-live#stop', alone: '/app/assistant/permissions', waits: '/app/assistant/permissions',
};
const TONE: Readonly<Record<SendingState, StatusTone>> = { alone: 'ok', waits: 'owner', stopped: 'bad' };

export const sendingLabel = (state: SendingState, locale: Locale): string => t(locale, `sending.${state}`);

/** The mark: the state's one word on its pill, a link to where it changes, labelled for a screen reader. */
export const sendingMark = (state: SendingState, locale: Locale): string =>
  `<a class="send-mark" data-sending="${state}" href="${SENDING_HREF[state]}" aria-label="${esc(t(locale, 'sending.label'))}: ${esc(sendingLabel(state, locale))}">${statusPill(TONE[state], sendingLabel(state, locale))}</a>`;

/** The mark for this page, from the state the request read; nothing where the page was not given one. */
export const sendingMarkHere = (locale: Locale): string => {
  if (messagingOff() || workspaceFrozen()) {
    return `<a class="send-mark" data-sending="blocked" href="/app/assistant/go-live">${statusPill('bad', t(locale, 'launch.blocked'))}</a>`;
  }
  const state = sendingNow();
  return state ? sendingMark(state, locale) : '';
};

/**
 * The facts `aloneNow` needs, read lightly for a page that shows only the mark (the Assistant area reads them whole,
 * `loadEmployee`). The same tables and the same helpers, so the two never disagree.
 */
export async function readSendingFacts(tx: Tx, businessId: BusinessId): Promise<AloneFacts> {
  const capabilities = (await sql<{ capability: string; mode: string }>`
    select capability, mode from autonomy_policy where business_id = ${businessId}`.execute(tx)).rows
    .map((r) => ({ capability: r.capability, mode: r.mode === 'auto' ? 'auto' as const : 'draft' as const }));
  const ramp = await rampState(tx, businessId);
  return {
    capabilities, released: autonomyReleased(), earned: ramp.rung >= 1, ...(ramp.gated ? { rung: ramp.rung } : {}),
    stopped: await assistantStopped(tx, businessId), silenced: (await loadKillSwitches(tx, businessId)).globalSilence,
  };
}

/** The state for a business, read once for a page. */
export const readSendingState = async (tx: Tx, businessId: BusinessId): Promise<SendingState> =>
  sendingStateOf(aloneNow(await readSendingFacts(tx, businessId)));
