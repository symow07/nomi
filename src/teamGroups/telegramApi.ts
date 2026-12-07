import type { TelegramFetch } from '../channels/telegram/adapter.js';
import { TELEGRAM_TEXT_MAX, TELEGRAM_SEND_TIMEOUT_MS } from '../channels/telegram/adapter.js';

/**
 * Block G (0255) — what the group path says to Telegram, with Nomi's one bot: a message in a staff group (with a
 * yes and a no under it, for a write), the answer to a button press, the group's head count, and taking the buttons
 * off a write once it is decided. Staff messages, never a customer's: nothing here passes the customer send path.
 *
 * The token is in the address only; no error this returns carries it.
 */
export type GroupButtons = readonly { readonly text: string; readonly data: string }[];

export interface GroupApi {
  /** The message's id, or null when Telegram did not take it. */
  send(chatId: string, text: string, o?: { readonly replyTo?: number; readonly buttons?: GroupButtons }): Promise<number | null>;
  answerPress(callbackId: string, text?: string): Promise<void>;
  /** How many are in the group, the bot included; null when Telegram would not say. */
  memberCount(chatId: string): Promise<number | null>;
  dropButtons(chatId: string, messageId: number): Promise<void>;
}

export function telegramGroupApi(token: string, fetchImpl?: TelegramFetch): GroupApi {
  const doFetch: TelegramFetch = fetchImpl ?? (async (url, init) => {
    const r = await fetch(url, init);
    return { ok: r.ok, status: r.status, json: () => r.json() };
  });
  const call = async (method: string, body: Record<string, unknown>): Promise<unknown> => {
    try {
      const r = await doFetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
        signal: AbortSignal.timeout(TELEGRAM_SEND_TIMEOUT_MS),
      });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; result?: unknown } | null;
      return r.ok && j?.ok === true ? j.result ?? true : null;
    } catch {
      return null;
    }
  };
  return {
    async send(chatId, text, o = {}) {
      const r = await call('sendMessage', {
        chat_id: chatId, text: text.slice(0, TELEGRAM_TEXT_MAX),
        ...(o.replyTo ? { reply_parameters: { message_id: o.replyTo, allow_sending_without_reply: true } } : {}),
        ...(o.buttons?.length ? { reply_markup: { inline_keyboard: [o.buttons.map((b) => ({ text: b.text, callback_data: b.data }))] } } : {}),
      }) as { message_id?: number } | null;
      return typeof r?.message_id === 'number' ? r.message_id : null;
    },
    async answerPress(callbackId, text) {
      await call('answerCallbackQuery', { callback_query_id: callbackId, ...(text ? { text: text.slice(0, 190) } : {}) });
    },
    async memberCount(chatId) {
      const r = await call('getChatMemberCount', { chat_id: chatId });
      return typeof r === 'number' ? r : null;
    },
    async dropButtons(chatId, messageId) {
      await call('editMessageReplyMarkup', { chat_id: chatId, message_id: messageId, reply_markup: { inline_keyboard: [] } });
    },
  };
}
