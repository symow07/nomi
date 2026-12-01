/**
 * 0246 — what a person may send from the reply box, and which channel carries it. Plain facts with no database in
 * them, so a page can read them (composer.ts) without reaching the tables (db/replyFiles.ts keeps the bytes).
 */

export type ReplyFileKind = 'image' | 'document' | 'audio';
export type ReplyFileType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'application/pdf' | 'audio/ogg' | 'audio/mp4';

export const replyFileKind = (type: ReplyFileType): ReplyFileKind =>
  type.startsWith('image/') ? 'image' : type === 'application/pdf' ? 'document' : 'audio';

/**
 * Which channel carries which kind — what each adapter offers (`sendMedia`, `sendDocument`, `sendAudio`). Instagram
 * carries no file; the web chat, e-mail and TikTok carry none of the three from here, and the box offers nothing
 * there rather than a button that refuses.
 */
const REPLY_FILE_CHANNELS: Readonly<Record<ReplyFileKind, readonly string[]>> = {
  image: ['whatsapp', 'instagram', 'messenger', 'telegram'],
  document: ['whatsapp', 'messenger', 'telegram'],
  audio: ['whatsapp', 'instagram', 'messenger', 'telegram'],
};
/**
 * The sound a channel takes for a voice message. WhatsApp and Telegram take Opus in Ogg (what their own voice
 * messages are) and AAC in MP4; Instagram and Messenger take the MP4 only. `record` is what the page asks the
 * browser for, first that it can do wins: WebM is Chrome's own recording, moved into Ogg on arrival (oggOpus.ts).
 */
export const VOICE_FORMATS: Readonly<Record<string, { readonly takes: readonly ReplyFileType[]; readonly record: readonly string[] }>> = {
  whatsapp: { takes: ['audio/ogg', 'audio/mp4'], record: ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2'] },
  telegram: { takes: ['audio/ogg', 'audio/mp4'], record: ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2'] },
  instagram: { takes: ['audio/mp4'], record: ['audio/mp4;codecs=mp4a.40.2'] },
  messenger: { takes: ['audio/mp4'], record: ['audio/mp4;codecs=mp4a.40.2'] },
};
/**
 * A GIF goes as the moving picture it is where the channel shows one (Instagram, Messenger). WhatsApp takes no GIF
 * as a picture and Telegram would send it still, so the paperclip does not offer it there.
 */
export const GIF_CHANNELS: readonly string[] = ['instagram', 'messenger'];
export const typeCarried = (channel: string | null | undefined, type: ReplyFileType): boolean =>
  channelCarries(channel, replyFileKind(type)) && (type !== 'image/gif' || GIF_CHANNELS.includes(channel!));
export const voiceTypeCarried = (channel: string | null | undefined, type: ReplyFileType): boolean =>
  !!channel && (VOICE_FORMATS[channel]?.takes.includes(type) ?? false);
export const channelCarries = (channel: string | null | undefined, kind: ReplyFileKind): boolean =>
  !!channel && REPLY_FILE_CHANNELS[kind].includes(channel);
