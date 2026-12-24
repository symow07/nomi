/** what a person may send from the reply box, and which channel carries it. */

export type ReplyFileKind = 'image' | 'document' | 'audio';
export type ReplyFileType = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif' | 'application/pdf' | 'audio/ogg' | 'audio/mp4';

export const replyFileKind = (type: ReplyFileType): ReplyFileKind =>
  type.startsWith('image/') ? 'image' : type === 'application/pdf' ? 'document' : 'audio';

/** Which channel carries which kind — what each adapter offers (`sendMedia`, `sendDocument`, `sendAudio`). */
const REPLY_FILE_CHANNELS: Readonly<Record<ReplyFileKind, readonly string[]>> = {
  image: ['whatsapp', 'instagram', 'messenger', 'telegram'],
  document: ['whatsapp', 'messenger', 'telegram'],
  audio: ['whatsapp', 'instagram', 'messenger', 'telegram'],
};
/** The sound a channel takes for a voice message. */
export const VOICE_FORMATS: Readonly<Record<string, { readonly takes: readonly ReplyFileType[]; readonly record: readonly string[] }>> = {
  whatsapp: { takes: ['audio/ogg', 'audio/mp4'], record: ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2'] },
  telegram: { takes: ['audio/ogg', 'audio/mp4'], record: ['audio/ogg;codecs=opus', 'audio/webm;codecs=opus', 'audio/mp4;codecs=mp4a.40.2'] },
  instagram: { takes: ['audio/mp4'], record: ['audio/mp4;codecs=mp4a.40.2'] },
  messenger: { takes: ['audio/mp4'], record: ['audio/mp4;codecs=mp4a.40.2'] },
};
/** A GIF goes as the moving picture it is where the channel shows one (Instagram, Messenger). */
export const GIF_CHANNELS: readonly string[] = ['instagram', 'messenger'];
export const typeCarried = (channel: string | null | undefined, type: ReplyFileType): boolean =>
  channelCarries(channel, replyFileKind(type)) && (type !== 'image/gif' || GIF_CHANNELS.includes(channel!));
export const voiceTypeCarried = (channel: string | null | undefined, type: ReplyFileType): boolean =>
  !!channel && (VOICE_FORMATS[channel]?.takes.includes(type) ?? false);
export const channelCarries = (channel: string | null | undefined, kind: ReplyFileKind): boolean =>
  !!channel && REPLY_FILE_CHANNELS[kind].includes(channel);
