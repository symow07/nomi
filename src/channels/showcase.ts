import type { ChannelAdapter, ChannelKind, SendResult } from './contract.js';

let n = 0;
const sent = (): Promise<SendResult> => Promise.resolve({ ok: true, providerMessageId: `showcase-${Date.now().toString(36)}-${(n++).toString(36)}` });

export function showcaseAdapter(kind: ChannelKind): ChannelAdapter {
  return {
    kind,
    provider: 'showcase',
    verifyWebhook: () => false,
    parseWebhook: () => [],
    sendText: sent,
    sendMedia: sent,
    sendDocument: sent,
    sendAudio: sent,
    sendProduct: sent,
    sendTemplate: sent,
    sendMail: sent,
    sendCommentPrivateReply: sent,
    nameOf: () => Promise.resolve(null),
  };
}

/** Every channel a conversation can be on, each through the showcase adapter. */
export const SHOWCASE_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'email', 'web_chat', 'telegram', 'tiktok', 'tiktok_shop'] as const;

/** The showcase's channels. */
export function showcaseAdapters(webChat?: ChannelAdapter): (channel: string) => ChannelAdapter | undefined {
  const byChannel = new Map<string, ChannelAdapter>(SHOWCASE_CHANNELS.map((c) => [c as string, showcaseAdapter(c)]));
  if (webChat) byChannel.set('web_chat', webChat);
  return (channel) => byChannel.get(channel);
}
