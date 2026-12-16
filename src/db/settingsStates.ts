import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { connectedChannels } from './connectedChannels.js';
import { assistantStopped } from './assistantStop.js';
import { setupProgress } from './setup.js';
import { billingState } from './billing.js';
import { chatPageKey } from './webChat.js';
import { telegramCode } from './telegram.js';
import { liveTikTokAccount } from './tiktokAccounts.js';
import { liveTikTokShopAccount } from './tiktokShopAccounts.js';

/**
 * Jury fixes, thread S (S1, 2026-12-01; docs/history/JURY-FIXES.md "Settings map") — the facts behind each row's mark on the
 * Settings menu, read fresh when the menu is drawn. Each is a live fact from rows, never a stored tick.
 */
export type SettingsFacts = {
  /** What you sell and where you are (Business profile). */
  readonly sells: boolean; readonly country: boolean;
  /** Working hours written down (Hours and holidays). */
  readonly hours: boolean;
  /** Places a customer can write that are connected: the four buyer channels, the chat page, Telegram, TikTok and
   *  TikTok Shop (every place the Channels board can show as connected). */
  readonly channels: number;
  /** Until thread D's `assistantSetupState`: the owner's Stop, and whether the setup steps are all done. */
  readonly stopped: boolean; readonly setupDone: boolean;
  /** A payment failed, the workspace is held, or the trial ends within three days. */
  readonly billingNeeds: boolean;
};

const DAY = 86_400_000;

export async function settingsFacts(tx: Tx, businessId: BusinessId, now: Date = new Date()): Promise<SettingsFacts> {
  const b = (await sql<{ product_category: string | null; country: string | null; working_hours: string | null }>`
    select product_category, country, working_hours from businesses where id = ${businessId}::uuid`.execute(tx)).rows[0];
  const [ch, stopped, setup, bill, chat, tg, tt, tts] = await Promise.all([
    connectedChannels(tx, businessId), assistantStopped(tx, businessId), setupProgress(tx, businessId), billingState(tx),
    chatPageKey(tx, businessId), telegramCode(tx, businessId), liveTikTokAccount(tx, businessId), liveTikTokShopAccount(tx, businessId),
  ]);
  const trialEnding = bill.status === 'trial' && bill.trialEndsAt !== null && bill.trialEndsAt.getTime() - now.getTime() < 3 * DAY;
  return {
    sells: !!b?.product_category, country: !!b?.country, hours: !!b?.working_hours?.trim(),
    channels: Object.values(ch).filter(Boolean).length + (chat !== null ? 1 : 0) + (tg !== null ? 1 : 0)
      + (tt !== null && !tt.needsAttention ? 1 : 0) + (tts !== null && !tts.needsAttention ? 1 : 0),
    stopped, setupDone: setup.next === null,
    billingNeeds: bill.status === 'past_due' || bill.status === 'lapsed' || trialEnding,
  };
}
