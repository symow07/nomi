import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sniffAudio, sniffImage, audioTypeOf } from '../../src/core/media/sniff.js';
import { transcribeKeyFrom } from '../../src/core/media/transcribeKey.js';
import { transcriberProcessor } from '../../src/core/legal/processors.js';
import { inboundDisposition } from '../../src/core/conversation/inbound.js';
import { parseMetaMessaging } from '../../src/channels/meta/messaging.js';
import {
  channelMediaFetchers, metaCdnMediaId, telegramMediaId, routeChannelMedia, isChannelMediaId, type ChannelMediaFetch,
} from '../../src/channels/channelMedia.js';
import { mediaPortsFor } from '../../src/worker/mediaPorts.js';

/**
 * Rule 166 — a voice message or a photo on Telegram, Instagram or Messenger is fetched, typed from its own bytes and
 * read, as WhatsApp's always was (the owner's report, 2026-12-11: two Telegram voice notes shown as "A message" and
 * handed over). The samples are real files made with ffmpeg: an Ogg Opus voice note (Telegram's and WhatsApp's form),
 * an AAC clip in MP4 (Instagram's and Messenger's), an MP3 and a JPEG.
 */
const file = (name: string) => readFileSync(new URL(`../fixtures/media/${name}`, import.meta.url));
const VOICE = file('voice.oga'), CLIP = file('clip.mp4'), MP3 = file('clip.mp3'), PHOTO = file('photo.jpg');
const TOKEN = '7012345678:AAH-not-a-real-token_xyz';

const served = (routes: Record<string, { status?: number; body: Buffer | string; type?: string | null }>) => {
  const calls: string[] = [];
  const fetchImpl: ChannelMediaFetch = async (url) => {
    calls.push(url);
    const r = routes[url];
    if (!r) return { status: 404, headers: { get: () => null }, arrayBuffer: async () => new ArrayBuffer(0) };
    const b = typeof r.body === 'string' ? Buffer.from(r.body) : r.body;
    return {
      status: r.status ?? 200,
      headers: { get: (n: string) => (n === 'content-type' ? r.type ?? null : n === 'content-length' ? String(b.length) : null) },
      arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer,
    };
  };
  return { calls, fetchImpl };
};
const tgRoutes = (fileId: string, path: string, body: Buffer) => ({
  [`https://api.telegram.org/bot${TOKEN}/getFile?file_id=${fileId}`]: { body: JSON.stringify({ ok: true, result: { file_id: fileId, file_path: path, file_size: body.length } }) },
  [`https://api.telegram.org/file/bot${TOKEN}/${path}`]: { body, type: 'application/octet-stream' },
});

describe('Rule 166 · a file is typed from its own bytes', () => {
  it('real samples: Ogg Opus, AAC in MP4, MP3, JPEG', () => {
    expect(sniffAudio(VOICE)).toBe('audio/ogg');
    expect(sniffAudio(CLIP)).toBe('audio/mp4');
    expect(sniffAudio(MP3)).toBe('audio/mpeg');
    expect(sniffImage(PHOTO)).toBe('image/jpeg');
    expect(sniffAudio(PHOTO)).toBeNull();
    expect(sniffImage(VOICE)).toBeNull();
    expect(sniffAudio(Buffer.from('%PDF-1.7'))).toBeNull();
  });
  it('a provider\'s own names for the same few formats', () => {
    expect(audioTypeOf('video/mp4')).toBe('audio/mp4');
    expect(audioTypeOf('audio/x-m4a')).toBe('audio/mp4');
    expect(audioTypeOf('audio/ogg; codecs=opus')).toBe('audio/ogg');
    expect(audioTypeOf('application/octet-stream')).toBeNull();
  });
});

describe('Rule 166 · Instagram and Messenger carry the attachment\'s own Meta address', () => {
  const url = 'https://lookaside.fbsbx.com/ig_messaging_cdn/?asset_id=1789&signature=AbC';
  const hook = (object: string, attachments: unknown[]) => ({
    object, entry: [{ id: '1', time: 1, messaging: [{ sender: { id: 'u1' }, recipient: { id: 'acct' }, timestamp: 1, message: { mid: 'm1', attachments } }] }],
  });
  it('a voice clip and a photo are read; a sticker is a sticker; another host, or several files, are named and handed over', () => {
    expect(parseMetaMessaging('instagram', hook('instagram', [{ type: 'audio', payload: { url } }]))[0])
      .toMatchObject({ messageType: 'audio', received: 'audio', mediaId: `mcdn:${url}`, text: null });
    expect(parseMetaMessaging('messenger', hook('page', [{ type: 'image', payload: { url: 'https://scontent.xx.fbcdn.net/v/t1.15752-9/a.jpg?oh=1' } }]))[0])
      .toMatchObject({ messageType: 'image', received: 'image', mediaId: 'mcdn:https://scontent.xx.fbcdn.net/v/t1.15752-9/a.jpg?oh=1' });
    expect(parseMetaMessaging('messenger', hook('page', [{ type: 'image', payload: { url: 'https://scontent.xx.fbcdn.net/t.png', sticker_id: 369239263222822 } }]))[0])
      .toMatchObject({ messageType: 'unsupported', received: 'sticker', mediaId: null });
    expect(parseMetaMessaging('instagram', hook('instagram', [{ type: 'audio', payload: { url: 'https://evil.example/a.mp4' } }]))[0])
      .toMatchObject({ messageType: 'unsupported', received: 'audio', mediaId: null });
    expect(parseMetaMessaging('instagram', hook('instagram', [{ type: 'image', payload: { url } }, { type: 'image', payload: { url } }]))[0])
      .toMatchObject({ messageType: 'unsupported', received: 'image', mediaId: null });
  });
  it('only https on Meta\'s own hosts is ever a handle', () => {
    expect(metaCdnMediaId('https://lookaside.fbsbx.com/x')).toBe('mcdn:https://lookaside.fbsbx.com/x');
    expect(metaCdnMediaId('https://video.xx.fbcdn.net/v/a.mp4')).not.toBeNull();
    expect(metaCdnMediaId('https://scontent.cdninstagram.com/a.jpg')).not.toBeNull();
    for (const bad of ['http://lookaside.fbsbx.com/x', 'https://fbsbx.com.evil.example/x', 'https://evilfbcdn.net/x',
      'https://lookaside.fbsbx.com:8443/x', 'https://u:p@lookaside.fbsbx.com/x', 'file:///etc/passwd', 42, null]) {
      expect(metaCdnMediaId(bad), String(bad)).toBeNull();
    }
    expect(telegramMediaId('AwACAgQAAxkBAAIBvoice')).toBe('tg:AwACAgQAAxkBAAIBvoice');
    expect(telegramMediaId('../../x')).toBeNull();
    expect(isChannelMediaId('tg:abc')).toBe(true);
    expect(isChannelMediaId('wamid.HBgM')).toBe(false);
  });
});

describe('Rule 166 · the fetchers', () => {
  it('TELEGRAM: getFile with the bot\'s token, then the file; typed from the bytes, not Telegram\'s octet-stream', async () => {
    const { calls, fetchImpl } = served(tgRoutes('AwACAgQAAxkBAAIBvoice', 'voice/file_7.oga', VOICE));
    const got = await channelMediaFetchers({ telegramToken: TOKEN, fetchImpl }).audio('tg:AwACAgQAAxkBAAIBvoice');
    expect(got).toEqual({ ok: true, mediaType: 'audio/ogg', base64: VOICE.toString('base64') });
    expect(calls).toHaveLength(2);
    const photo = served(tgRoutes('AgACAgQAAxkBAAIBlarge', 'photos/file_3.jpg', PHOTO));
    expect(await channelMediaFetchers({ telegramToken: TOKEN, fetchImpl: photo.fetchImpl }).image('tg:AgACAgQAAxkBAAIBlarge'))
      .toEqual({ ok: true, mediaType: 'image/jpeg', base64: PHOTO.toString('base64') });
  });
  it('TELEGRAM: no bot, a gone file, an outage, a file that is not a sound — refused honestly, and the token is never in an error', async () => {
    expect(await channelMediaFetchers({ fetchImpl: served({}).fetchImpl }).audio('tg:AwACAgQAAxkBAAIBvoice'))
      .toMatchObject({ ok: false, retryable: false });
    expect(await channelMediaFetchers({ telegramToken: TOKEN, fetchImpl: served({}).fetchImpl }).audio('tg:AwACAgQAAxkBAAIBvoice'))
      .toMatchObject({ ok: false, retryable: false });
    const down = served({ [`https://api.telegram.org/bot${TOKEN}/getFile?file_id=AwACAgQAAxkBAAIBvoice`]: { status: 502, body: '' } });
    expect(await channelMediaFetchers({ telegramToken: TOKEN, fetchImpl: down.fetchImpl }).audio('tg:AwACAgQAAxkBAAIBvoice'))
      .toMatchObject({ ok: false, retryable: true });
    const threw = await channelMediaFetchers({ telegramToken: TOKEN, fetchImpl: async (url) => { throw new Error(`connect failed ${url}`); } })
      .audio('tg:AwACAgQAAxkBAAIBvoice');
    expect(threw.ok).toBe(false);
    expect(JSON.stringify(threw)).not.toContain(TOKEN.split(':')[1]);
    const pdf = served(tgRoutes('BQACAgQAAxkBAAIBdoc', 'documents/file_1.ogg', Buffer.from('%PDF-1.7 not a sound')));
    expect(await channelMediaFetchers({ telegramToken: TOKEN, fetchImpl: pdf.fetchImpl }).audio('tg:BQACAgQAAxkBAAIBdoc'))
      .toMatchObject({ ok: false, retryable: false });
  });
  it('META: the clip Meta calls video/mp4 is heard as audio/mp4; another host is never fetched; too large is refused', async () => {
    const url = 'https://lookaside.fbsbx.com/ig_messaging_cdn/?asset_id=1789&signature=AbC';
    const { calls, fetchImpl } = served({ [url]: { body: CLIP, type: 'video/mp4' } });
    expect(await channelMediaFetchers({ fetchImpl }).audio(`mcdn:${url}`)).toEqual({ ok: true, mediaType: 'audio/mp4', base64: CLIP.toString('base64') });
    expect(await channelMediaFetchers({ fetchImpl }).audio('mcdn:https://evil.example/a.mp4')).toMatchObject({ ok: false, retryable: false });
    expect(calls).toEqual([url]);
    const big = served({ [url]: { body: Buffer.alloc(21 * 1024 * 1024) } });
    expect(await channelMediaFetchers({ fetchImpl: big.fetchImpl }).audio(`mcdn:${url}`)).toMatchObject({ ok: false, retryable: false });
    const gone = served({ [url]: { status: 403, body: '' } });
    expect(await channelMediaFetchers({ fetchImpl: gone.fetchImpl }).audio(`mcdn:${url}`)).toMatchObject({ ok: false, retryable: false });
  });
  it('a channel\'s handle goes to the channel\'s fetcher, anything else to the one it wraps (a business\'s own WhatsApp number)', async () => {
    const seen: string[] = [];
    const channel = async (id: string) => { seen.push(`channel ${id}`); return { ok: false as const, retryable: false, error: 'x' }; };
    const whatsapp = async (id: string) => { seen.push(`whatsapp ${id}`); return { ok: false as const, retryable: false, error: 'x' }; };
    const routed = routeChannelMedia(channel, whatsapp)!;
    await routed('tg:AwACAgQAAxkBAAIBvoice'); await routed('mcdn:https://lookaside.fbsbx.com/x'); await routed('1234567890');
    expect(seen).toEqual(['channel tg:AwACAgQAAxkBAAIBvoice', 'channel mcdn:https://lookaside.fbsbx.com/x', 'whatsapp 1234567890']);
  });
  it('the worker\'s ports carry the channel fetchers whatever the WhatsApp provider', () => {
    expect(mediaPortsFor({ provider: 'disabled', META_GRAPH_API_VERSION: 'v23.0' }).channel).toBeDefined();
    expect(mediaPortsFor({ provider: 'meta', META_GRAPH_API_VERSION: 'v23.0', META_WHATSAPP_ACCESS_TOKEN: 'x' }).channel).toBeDefined();
  });
});

describe('Rule 166 · who hears a voice message', () => {
  const openai = { LLM_BASE_URL: 'https://api.openai.com/v1', LLM_API_KEY: 'sk-proj-not-a-real-key-0123456789' };
  it('its own key first; else the reply model\'s, only when that is OpenAI\'s own API; else nobody', () => {
    expect(transcribeKeyFrom({ TRANSCRIBE_API_KEY: 'own-transcribe-key-000000', ...openai })).toEqual({ apiKey: 'own-transcribe-key-000000', baseUrl: null });
    expect(transcribeKeyFrom(openai)).toEqual({ apiKey: openai.LLM_API_KEY, baseUrl: 'https://api.openai.com/v1' });
    expect(transcribeKeyFrom({ LLM_BASE_URL: 'https://api.deepseek.com/v1', LLM_API_KEY: openai.LLM_API_KEY })).toBeNull();
    expect(transcribeKeyFrom({ LLM_BASE_URL: 'https://api.openai.com/v1', LLM_API_KEY: 'CHANGE_ME_0000000000' })).toBeNull();
    expect(transcribeKeyFrom({})).toBeNull();
    expect(mediaPortsFor({ provider: 'disabled', META_GRAPH_API_VERSION: 'v23.0', ...openai }).transcriber).toBeDefined();
    expect(mediaPortsFor({ provider: 'disabled', META_GRAPH_API_VERSION: 'v23.0' }).transcriber).toBeUndefined();
  });
  it('the privacy page names the transcriber exactly when one runs', () => {
    expect(transcriberProcessor(openai)?.name).toBe('OpenAI');
    expect(transcriberProcessor({})).toBeNull();
    expect(transcriberProcessor({ LLM_BASE_URL: 'https://api.deepseek.com/v1', LLM_API_KEY: openai.LLM_API_KEY })).toBeNull();
  });
});

describe('Rule 166 · where a file still cannot be fetched (TikTok), it is named for what it is', () => {
  it('a voice note is "Voice message", a picture "Photo" — not "A message"', () => {
    expect(inboundDisposition('unsupported', 'voice')).toEqual({ kind: 'owner', received: 'voice' });
    expect(inboundDisposition('unsupported', 'audio')).toEqual({ kind: 'owner', received: 'voice' });
    expect(inboundDisposition('unsupported', 'image')).toEqual({ kind: 'owner', received: 'photo' });
    expect(inboundDisposition('unsupported', 'photo')).toEqual({ kind: 'owner', received: 'photo' });
    expect(inboundDisposition('unsupported', 'something_new')).toEqual({ kind: 'owner', received: 'other' });
  });
});
