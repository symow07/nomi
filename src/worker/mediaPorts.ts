import { whisperTranscriber, type Transcriber } from '../llm/transcribe.js';
import {
  whatsappAudioFetcher, whatsappMediaFetcher, type AudioFetcher, type MediaFetcher,
} from '../channels/whatsapp/media.js';
import { metaAudioFetcher, metaMediaFetcher } from '../channels/whatsapp/meta.js';
import { channelMediaFetchers, type ChannelMediaFetch } from '../channels/channelMedia.js';
import { transcribeKeyFrom } from '../core/media/transcribeKey.js';

/**
 * G2b — what the worker needs to HEAR a voice note and SEE a photo.
 *
 * ── WHY THIS FILE EXISTS ──────────────────────────────────────────────────
 *
 * M34 and M4.5 built both paths, wired both into the worker, and tested both —
 * and neither could ever run. `startWorker` took four optional strings
 * (TRANSCRIBE_*, MEDIA_*) that neither entrypoint passed, so the transcriber
 * and both fetchers were `undefined` in production for the life of the
 * process. Every voice note refused as `not_configured`, every photo as
 * `media_failed`, and because both refusals are honest by design nothing
 * looked broken. Setting the variables on the host changed nothing: nothing
 * read them. The module-reachability check passed throughout, because the
 * modules WERE imported — what was unreachable was the condition guarding them.
 *
 * ── THE MEDIA CREDENTIAL IS THE CHANNEL'S CREDENTIAL ──────────────────────
 *
 * The media endpoint is the same provider, the same account, and the same
 * token the adapter already sends with, so the fetchers are built from the
 * provider config `validateEnv` already checked — not from a second pair of
 * variables that would have to be kept in step with the first:
 *
 *   meta       Graph root + Bearer token          (metaMediaFetcher / metaAudioFetcher)
 *   360dialog  D360 base URL + D360-API-KEY       (whatsappMediaFetcher / …AudioFetcher)
 *   disabled   nothing: no webhook, so no media ever arrives
 *
 * Only the TRANSCRIBER is a separate account (speech-to-text is not WhatsApp's
 * to provide), so it is the one new setting. Absent, a voice note is refused
 * with `audio_unheard` and the owner is told why — the honest state M34 was
 * designed around, now reachable ONLY when the key is genuinely absent.
 *
 * Building a fetcher does no I/O; nothing here touches the network until a
 * media job runs.
 */

export type MediaPorts = {
  readonly transcriber?: Transcriber | undefined;
  readonly audio?: AudioFetcher | undefined;
  readonly image?: MediaFetcher | undefined;
  /**
   * CH7 — the caption of the shop's own post, reel or story a message is
   * about, read with the workspace's own Page token. Never throws; null when
   * there is none to read. Absent: no post is read, exactly as before CH7.
   */
  readonly postCaption?: PostCaptionReader | undefined;
  /**
   * WA (0120) — a business that connected its OWN WhatsApp number: its photos
   * and voice notes are fetched with its own token. Null when it has none (or
   * the token needs attention): the installation's fetchers serve, as before.
   */
  readonly ownMedia?: OwnMediaReader | undefined;
  /**
   * Rule 166 — Telegram's, Instagram's and Messenger's photos and voice notes, by the handle their webhook carried
   * (`tg:…`, `mcdn:…`; `channels/channelMedia.ts`). Read before a business's own WhatsApp fetchers and the
   * installation's, which know nothing of these handles.
   */
  readonly channel?: { readonly audio: AudioFetcher; readonly image: MediaFetcher } | undefined;
  /**
   * 5.5 — the Shopify order lookup for one workspace's turns (src/pipeline/orderLookup.ts). It asks Shopify nothing
   * unless that workspace connected a store and switched answering on. Absent: no order is ever looked up.
   */
  readonly orderLookups?: ((input: {
    readonly db: import('../db/client.js').Db;
    readonly businessId: import('../core/types/ids.js').BusinessId;
  }) => import('../pipeline/orderLookup.js').OrderLookup) | undefined;
};

export type OwnMediaReader = (input: {
  readonly db: import('../db/client.js').Db;
  readonly businessId: import('../core/types/ids.js').BusinessId;
}) => Promise<{ readonly image: MediaFetcher; readonly audio: AudioFetcher } | null>;

export type PostCaptionReader = (input: {
  readonly db: import('../db/client.js').Db;
  readonly businessId: import('../core/types/ids.js').BusinessId;
  readonly postId: string;
}) => Promise<string | null>;

/** The fields of the production config this reads. `ProdConfig` satisfies it. */
export type MediaSource = {
  readonly provider: 'meta' | '360dialog' | 'disabled';
  readonly META_WHATSAPP_ACCESS_TOKEN?: string | undefined;
  readonly META_WHATSAPP_PHONE_NUMBER_ID?: string | undefined;
  readonly META_APP_SECRET?: string | undefined;
  readonly META_GRAPH_API_VERSION: string;
  readonly D360_BASE_URL?: string | undefined;
  readonly D360_API_KEY?: string | undefined;
  readonly TRANSCRIBE_API_KEY?: string | undefined;
  readonly TRANSCRIBE_BASE_URL?: string | undefined;
  /** Rule 166 — the reply model's provider: its OpenAI key transcribes when no TRANSCRIBE_API_KEY is set. */
  readonly LLM_BASE_URL?: string | undefined;
  readonly LLM_API_KEY?: string | undefined;
  /** Rule 166 — the installation's one Telegram bot, whose token fetches a customer's Telegram files. */
  readonly TELEGRAM_BOT_TOKEN?: string | undefined;
  /** Tests: the channels' file fetch. */
  readonly channelFetch?: ChannelMediaFetch | undefined;
};

export function mediaPortsFor(src: MediaSource): MediaPorts {
  const key = transcribeKeyFrom({
    TRANSCRIBE_API_KEY: src.TRANSCRIBE_API_KEY, TRANSCRIBE_BASE_URL: src.TRANSCRIBE_BASE_URL,
    LLM_BASE_URL: src.LLM_BASE_URL, LLM_API_KEY: src.LLM_API_KEY,
  });
  const transcriber = key
    ? whisperTranscriber({ apiKey: key.apiKey, ...(key.baseUrl ? { baseUrl: key.baseUrl } : {}) })
    : undefined;
  // Rule 166 — built whatever the WhatsApp provider: Instagram's and Messenger's files need no token, Telegram's the bot's.
  const channel = channelMediaFetchers({
    telegramToken: src.TELEGRAM_BOT_TOKEN, ...(src.channelFetch ? { fetchImpl: src.channelFetch } : {}),
  });

  if (src.provider === 'meta' && src.META_WHATSAPP_ACCESS_TOKEN) {
    const meta = {
      accessToken: src.META_WHATSAPP_ACCESS_TOKEN,
      phoneNumberId: src.META_WHATSAPP_PHONE_NUMBER_ID ?? '',
      appSecret: src.META_APP_SECRET ?? '',
      graphVersion: src.META_GRAPH_API_VERSION,
    };
    return { transcriber, channel, audio: metaAudioFetcher(meta), image: metaMediaFetcher(meta) };
  }

  if (src.provider === '360dialog' && src.D360_BASE_URL && src.D360_API_KEY) {
    const d360 = { baseUrl: src.D360_BASE_URL, apiKey: src.D360_API_KEY };
    return { transcriber, channel, audio: whatsappAudioFetcher(d360), image: whatsappMediaFetcher(d360) };
  }

  return { transcriber, channel };
}
