import type { ChannelAdapter, ChannelKind, SendResult } from './contract.js';

/**
 * Rule 204 (0292) — what a showcase workspace sends through. Every send is answered "sent" with an id of its own and
 * goes nowhere: no network, no provider, no address. So a person showing Nomi can press Send and see the message
 * leave, and no invented customer (whose number or address may belong to someone real) ever receives anything.
 *
 * It hears nothing either: a showcase has no webhook of its own, and this adapter refuses every one.
 */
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

/**
 * The showcase's channels. The website chat may keep its own adapter (`webChat`): it writes the reply to the
 * conversation for the chat window to read, inside Nomi, so a person trying the showcase's chat sees the answer.
 */
export function showcaseAdapters(webChat?: ChannelAdapter): (channel: string) => ChannelAdapter | undefined {
  const byChannel = new Map<string, ChannelAdapter>(SHOWCASE_CHANNELS.map((c) => [c as string, showcaseAdapter(c)]));
  if (webChat) byChannel.set('web_chat', webChat);
  return (channel) => byChannel.get(channel);
}
