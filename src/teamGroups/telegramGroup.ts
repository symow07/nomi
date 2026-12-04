/**
 * Block G (0255) — A STAFF GROUP ON TELEGRAM, as the group path reads it. Beside the private-chat path
 * (src/channels/telegram/adapter.ts), which keeps refusing every group message: a customer's chat and a staff group
 * never meet in one parser.
 *
 *   · `message` — a text written in a group or supergroup by a person (never a bot), with whether it was ADDRESSED to
 *     Nomi's bot: it names the bot (`@username`, a mention entity or the text), it is a command to the bot
 *     (`/notes@username`, or one of our own bare commands), or it replies to one of the bot's messages. Telegram hands
 *     a bot every group message only while it is an admin there; the caller drops what is not addressed and is not
 *     inside a notes session, before anything is stored.
 *   · `press` — a button under one of the bot's messages (the yes or no of a write).
 *
 * Never throws; anything else is null.
 */

export type GroupMessage = {
  readonly kind: 'message';
  readonly chatId: string;
  readonly chatTitle: string | null;
  readonly messageId: number;
  readonly fromId: string;
  readonly fromName: string;
  readonly language: string | null;
  /** The whole text, as written. */
  readonly text: string;
  /** Written to the bot (named, commanded, or a reply to it). */
  readonly addressed: boolean;
  /** The command's name, lower case, without the slash or the bot's name: '/notes@bot' → 'notes'. */
  readonly command: string | null;
  /** The text with the bot's name and the command taken out, trimmed: what was asked. */
  readonly body: string;
  /** The bot's own message this replies to, if it does. */
  readonly repliesToBot: number | null;
  readonly at: Date;
};

export type GroupPress = {
  readonly kind: 'press';
  readonly chatId: string;
  readonly callbackId: string;
  readonly messageId: number;
  readonly fromId: string;
  readonly fromName: string;
  readonly language: string | null;
  readonly data: string;
};

export type GroupUpdate = GroupMessage | GroupPress;

/** Our own commands, answered even without the bot's name (Telegram sends a bare command to the last bot that spoke). */
export const GROUP_COMMANDS = ['link', 'me', 'notes', 'stop', 'recap', 'ask', 'help'] as const;

type TgUser = { readonly id?: number; readonly is_bot?: boolean; readonly first_name?: string; readonly last_name?: string; readonly username?: string; readonly language_code?: string };
type TgEntity = { readonly type?: string; readonly offset?: number; readonly length?: number };
type TgMessage = {
  readonly message_id?: number; readonly date?: number; readonly from?: TgUser;
  readonly chat?: { readonly id?: number; readonly type?: string; readonly title?: string };
  readonly text?: string; readonly entities?: readonly TgEntity[];
  readonly reply_to_message?: { readonly message_id?: number; readonly from?: TgUser };
};

const GROUPS = new Set(['group', 'supergroup']);

const nameOf = (u: TgUser | undefined): string => {
  const n = [u?.first_name, u?.last_name].filter((x): x is string => typeof x === 'string' && x.trim() !== '').join(' ').trim();
  return (n || (u?.username ? `@${u.username}` : 'Someone')).slice(0, 120);
};

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function parseGroupUpdate(payload: unknown, bot: { readonly id: string; readonly username: string }): GroupUpdate | null {
  try {
    const u = payload as { update_id?: number; message?: TgMessage; callback_query?: { id?: string; from?: TgUser; data?: string; message?: TgMessage } };
    if (typeof u?.update_id !== 'number') return null;
    const q = u.callback_query;
    if (q) {
      const chat = q.message?.chat;
      if (typeof q.id !== 'string' || !q.from || q.from.is_bot || typeof q.from.id !== 'number' || !chat || !GROUPS.has(chat.type ?? '')
        || typeof chat.id !== 'number' || typeof q.message?.message_id !== 'number' || typeof q.data !== 'string') return null;
      return {
        kind: 'press', chatId: String(chat.id), callbackId: q.id, messageId: q.message.message_id,
        fromId: String(q.from.id), fromName: nameOf(q.from), language: q.from.language_code ?? null, data: q.data.slice(0, 64),
      };
    }
    const m = u.message;
    if (!m || !m.chat || !GROUPS.has(m.chat.type ?? '') || typeof m.chat.id !== 'number' || typeof m.message_id !== 'number') return null;
    if (!m.from || m.from.is_bot || typeof m.from.id !== 'number' || typeof m.text !== 'string' || m.text.trim() === '') return null;
    const text = m.text.slice(0, 4096);
    const handle = bot.username.replace(/^@/, '');
    const named = new RegExp(`@${escapeRe(handle)}\\b`, 'i');
    const mentions = (m.entities ?? []).some((e) => e.type === 'mention' && typeof e.offset === 'number' && typeof e.length === 'number'
      && text.slice(e.offset, e.offset + e.length).toLowerCase() === `@${handle.toLowerCase()}`);
    const cmd = /^\/([A-Za-z_]{1,32})(?:@([A-Za-z0-9_]{1,64}))?(?=\s|$)/.exec(text.trim());
    const commandToUs = cmd !== null && (cmd[2] ? cmd[2].toLowerCase() === handle.toLowerCase()
      : (GROUP_COMMANDS as readonly string[]).includes(cmd[1]!.toLowerCase()));
    const command = cmd && commandToUs ? cmd[1]!.toLowerCase() : null;
    const repliesToBot = m.reply_to_message?.from?.id !== undefined && String(m.reply_to_message.from.id) === bot.id
      && typeof m.reply_to_message.message_id === 'number' ? m.reply_to_message.message_id : null;
    const addressed = mentions || named.test(text) || command !== null || repliesToBot !== null;
    let body = text.trim();
    if (cmd && command) body = body.slice(cmd[0].length);
    body = body.replace(new RegExp(`@${escapeRe(handle)}\\b[,:]?`, 'gi'), ' ').replace(/\s+/g, ' ').trim();
    return {
      kind: 'message', chatId: String(m.chat.id), chatTitle: typeof m.chat.title === 'string' ? m.chat.title.slice(0, 200) : null,
      messageId: m.message_id, fromId: String(m.from.id), fromName: nameOf(m.from), language: m.from.language_code ?? null,
      text, addressed, command, body, repliesToBot, at: new Date((m.date ?? 0) * 1000),
    };
  } catch {
    return null;
  }
}
