import type { AudioFetcher, MediaFetcher } from './whatsapp/media.js';
import { MAX_AUDIO_BYTES, MAX_MEDIA_BYTES } from './whatsapp/media.js';
import { audioTypeOf, sniffAudio, sniffImage } from '../core/media/sniff.js';

/**
 * Rule 167 — a voice message or a photo from Telegram, Instagram or Messenger is heard and seen, as WhatsApp's always
 * was.
 *
 * Until now only WhatsApp's media could be fetched: every other channel named a voice note "A message" and handed it
 * to a person (the owner's report, 2026-12-11: two Telegram voice notes, "something the customer sent that could not
 * be opened"). The webhook now carries a handle for the file, and these fetchers turn the handle into bytes:
 *
 *   tg:<file_id>   Telegram. `getFile` with the installation's one bot token gives a path; the bytes are at
 *                  api.telegram.org/file/bot<token>/<path>. The token is never in an error, a log or the handle.
 *   mcdn:<url>     Instagram and Messenger. Meta puts the attachment's own address in the webhook; it needs no token,
 *                  and only https addresses on Meta's own hosts are ever fetched (nothing a webhook names elsewhere).
 *                  The address expires after a while, so playing an old note back later can say it has expired.
 *
 * Telegram calls every file `application/octet-stream` and Meta calls a voice clip `video/mp4`, so the type is read
 * from the bytes (`core/media/sniff.ts`).
 *
 * Failures are classified like WhatsApp's: 429, 5xx and the network are retryable, a 4xx is not.
 */

export const TELEGRAM_MEDIA_PREFIX = 'tg:';
export const META_CDN_MEDIA_PREFIX = 'mcdn:';

/** Telegram's file ids: letters, digits, `-` and `_`. */
const TG_FILE_ID = /^[A-Za-z0-9_-]{10,256}$/;

/** Meta's own hosts for message attachments. */
const META_HOSTS = ['fbsbx.com', 'fbcdn.net', 'cdninstagram.com', 'facebook.com', 'instagram.com'];

export function telegramMediaId(fileId: unknown): string | null {
  return typeof fileId === 'string' && TG_FILE_ID.test(fileId) ? `${TELEGRAM_MEDIA_PREFIX}${fileId}` : null;
}

/** An attachment address Meta gave, kept only when it is https on one of Meta's own hosts. */
export function metaCdnMediaId(url: unknown): string | null {
  if (typeof url !== 'string' || url.length > 2048) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== 'https:' || u.port !== '' || u.username !== '' || u.password !== '') return null;
    return META_HOSTS.some((h) => host === h || host.endsWith(`.${h}`)) ? `${META_CDN_MEDIA_PREFIX}${u.toString()}` : null;
  } catch {
    return null;
  }
}

/** Is this a handle these fetchers read? */
export const isChannelMediaId = (mediaId: string | null | undefined): boolean =>
  typeof mediaId === 'string' && (mediaId.startsWith(TELEGRAM_MEDIA_PREFIX) || mediaId.startsWith(META_CDN_MEDIA_PREFIX));

export type ChannelMediaFetch = (url: string, init: { method: 'GET'; signal?: AbortSignal }) =>
  Promise<{ readonly status: number; readonly headers?: { get(name: string): string | null }; arrayBuffer(): Promise<ArrayBuffer> }>;

const TIMEOUT_MS = 20_000;
type Bytes = { readonly ok: true; readonly bytes: Uint8Array; readonly declared: string | null }
  | { readonly ok: false; readonly retryable: boolean; readonly error: string };

const failed = (status: number, what: string): Bytes =>
  ({ ok: false, retryable: status === 429 || status >= 500, error: `${what} ${status}` });

export function channelMediaFetchers(cfg: {
  /** The installation's Telegram bot token; absent, a Telegram handle is refused (not retried). */
  readonly telegramToken?: string | undefined;
  readonly fetchImpl?: ChannelMediaFetch | undefined;
}): { readonly audio: AudioFetcher; readonly image: MediaFetcher } {
  const doFetch: ChannelMediaFetch = cfg.fetchImpl ?? ((url, init) => fetch(url, { ...init, redirect: 'follow' }));
  const token = (cfg.telegramToken ?? '').trim();

  const download = async (url: string, max: number, what: string): Promise<Bytes> => {
    const r = await doFetch(url, { method: 'GET', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (r.status >= 400) return failed(r.status, what);
    const length = Number(r.headers?.get('content-length') ?? NaN);
    if (Number.isFinite(length) && length > max) return { ok: false, retryable: false, error: `${what} too large: ${length} bytes` };
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.byteLength > max) return { ok: false, retryable: false, error: `${what} too large: ${bytes.byteLength} bytes` };
    return { ok: true, bytes, declared: r.headers?.get('content-type') ?? null };
  };

  const bytesOf = async (mediaId: string, max: number): Promise<Bytes> => {
    try {
      if (mediaId.startsWith(TELEGRAM_MEDIA_PREFIX)) {
        const fileId = mediaId.slice(TELEGRAM_MEDIA_PREFIX.length);
        if (!TG_FILE_ID.test(fileId)) return { ok: false, retryable: false, error: 'telegram: not a file id' };
        if (!token) return { ok: false, retryable: false, error: 'telegram: no bot here' };
        const meta = await doFetch(`https://api.telegram.org/bot${token}/getFile?file_id=${encodeURIComponent(fileId)}`,
          { method: 'GET', signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (meta.status >= 400) return failed(meta.status, 'telegram getFile');
        const j = JSON.parse(Buffer.from(await meta.arrayBuffer()).toString('utf8')) as
          { ok?: boolean; result?: { file_path?: unknown; file_size?: unknown } };
        const path = j?.result?.file_path;
        if (j?.ok !== true || typeof path !== 'string' || !/^[\w./-]{1,256}$/.test(path) || path.includes('..')) {
          return { ok: false, retryable: false, error: 'telegram getFile: no file path' };
        }
        if (typeof j.result?.file_size === 'number' && j.result.file_size > max) {
          return { ok: false, retryable: false, error: `telegram file too large: ${j.result.file_size} bytes` };
        }
        return await download(`https://api.telegram.org/file/bot${token}/${path}`, max, 'telegram file');
      }
      if (mediaId.startsWith(META_CDN_MEDIA_PREFIX)) {
        const url = mediaId.slice(META_CDN_MEDIA_PREFIX.length);
        // Checked again here: the handle came through a queue and a database.
        if (metaCdnMediaId(url) === null) return { ok: false, retryable: false, error: 'meta attachment: not a Meta address' };
        return await download(url, max, 'meta attachment');
      }
      return { ok: false, retryable: false, error: 'not a channel media handle' };
    } catch (e) {
      // Never the token: a thrown fetch error can carry the address it was asked for.
      const said = String(e).replace(/bot\d+:[\w-]+/g, 'bot…').slice(0, 160);
      return { ok: false, retryable: true, error: `network: ${said}` };
    }
  };

  return {
    audio: async (mediaId) => {
      const got = await bytesOf(mediaId, MAX_AUDIO_BYTES);
      if (!got.ok) return got;
      const mediaType = sniffAudio(got.bytes) ?? audioTypeOf(got.declared);
      if (!mediaType) return { ok: false, retryable: false, error: `unsupported audio: ${got.declared ?? 'unknown'}` };
      return { ok: true, base64: Buffer.from(got.bytes).toString('base64'), mediaType };
    },
    image: async (mediaId) => {
      const got = await bytesOf(mediaId, MAX_MEDIA_BYTES);
      if (!got.ok) return got;
      const mediaType = sniffImage(got.bytes);
      if (!mediaType) return { ok: false, retryable: false, error: `unsupported media: ${got.declared ?? 'unknown'}` };
      return { ok: true, base64: Buffer.from(got.bytes).toString('base64'), mediaType };
    },
  };
}

/**
 * A fetcher that reads a channel's handle with the channel's own fetcher and anything else with the one it wraps:
 * so a business with its own WhatsApp number still reads a Telegram note.
 */
export function routeChannelMedia<F extends AudioFetcher | MediaFetcher>(channel: F | undefined, other: F | undefined): F | undefined {
  if (!channel) return other;
  return (async (mediaId: string) => {
    if (isChannelMediaId(mediaId)) return channel(mediaId);
    if (other) return other(mediaId);
    return { ok: false, retryable: false, error: 'no media fetcher' };
  }) as F;
}
