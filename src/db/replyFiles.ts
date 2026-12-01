import { sql } from 'kysely';
import type { Db, Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { mintToken } from './proofs.js';
import { productPhotoType, PRODUCT_PHOTO_MAX_BYTES } from './productPhotos.js';
import { replyFileKind, type ReplyFileKind, type ReplyFileType } from '../core/media/replyKinds.js';

/**
 * 0247 — what a person sends in a conversation besides words: a picture, a PDF, a voice message.
 *
 * KEPT IN POSTGRES AND SERVED BY NOMI, like a product's photo (0152): the worker sends only what Nomi itself serves
 * (F1), so the provider is handed an address on this installation and learns nothing from any other host. The
 * address carries an unguessable token; a picture's ends at the token (`/media/<token>`, what the conversation page
 * draws as a picture), a file's and a voice message's carry their name after it (`/media/<token>/<name>`), which is
 * what the customer's app shows and saves it as.
 *
 * THE BYTES SAY WHAT THEY ARE — their own first bytes, never the browser's label or the file's name. Anything that
 * is not one of the kinds below is refused; nothing is converted.
 */


/** The most the upload itself may carry (the multipart limit, app.ts) and the table keeps. */
export const REPLY_FILE_MAX_BYTES = 8 * 1024 * 1024;

/** The largest of each kind: a picture is what WhatsApp takes (5 MB); a file and a voice message, the upload's own limit. */
export const REPLY_KIND_MAX_BYTES: Readonly<Record<ReplyFileKind, number>> = {
  image: PRODUCT_PHOTO_MAX_BYTES, document: REPLY_FILE_MAX_BYTES, audio: REPLY_FILE_MAX_BYTES,
};

const ascii = (b: Uint8Array, from: number, to: number): string => String.fromCharCode(...b.subarray(from, to));

/** What the bytes are, from their own start: a picture, a GIF, a PDF, Ogg audio, MP4 audio — else null. */
export function replyFileType(b: Uint8Array): ReplyFileType | null {
  const photo = productPhotoType(b);
  if (photo) return photo;
  if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF89a' || ascii(b, 0, 6) === 'GIF87a')) return 'image/gif';
  if (b.length >= 5 && ascii(b, 0, 5) === '%PDF-') return 'application/pdf';
  if (b.length >= 4 && ascii(b, 0, 4) === 'OggS') return 'audio/ogg';
  if (b.length >= 12 && ascii(b, 4, 8) === 'ftyp') return 'audio/mp4';
  return null;
}

const EXTENSION: Readonly<Record<ReplyFileType, string>> = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'application/pdf': 'pdf', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a',
};

/**
 * The name the customer's app shows: the uploaded name's own letters, digits, dots and dashes (anything else becomes
 * a dash), ending in what the bytes are. A name with nothing left is "file"; a voice message is always "voice-message".
 */
export function replyFileName(given: string | null | undefined, type: ReplyFileType): string {
  const ext = EXTENSION[type];
  if (type.startsWith('audio/')) return `voice-message.${ext}`;
  const base = (given ?? '').normalize('NFKD').replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 100);
  return `${base || 'file'}.${ext}`;
}

/** The file's address on this installation, from the root: what the conversation page draws or links. */
export const replyFilePath = (token: string, kind: ReplyFileKind, filename: string): string =>
  kind === 'image' ? `/media/${token}` : `/media/${token}/${filename}`;

/** The address a provider fetches: the installation's public one, or null when none is set (never a guess). */
export function replyFileUrl(publicBaseUrl: string | null | undefined, path: string): string | null {
  if (!publicBaseUrl) return null;
  return `${publicBaseUrl.replace(/\/+$/, '')}${path}`;
}

export type KeptReplyFile = { readonly token: string; readonly kind: ReplyFileKind; readonly type: ReplyFileType; readonly filename: string; readonly path: string };

/** Keep the bytes for this conversation (the caller has already checked what they are and that the channel carries them). */
export async function keepReplyFile(
  tx: Tx, businessId: BusinessId, conversationId: string, bytes: Uint8Array, type: ReplyFileType, givenName: string | null, sentBy: string,
): Promise<KeptReplyFile> {
  const token = mintToken();
  const kind = replyFileKind(type);
  const filename = replyFileName(givenName, type);
  await sql`
    insert into reply_files (business_id, conversation_id, token, kind, media_type, filename, bytes, sent_by)
    values (${businessId}::uuid, ${conversationId}::uuid, ${token}, ${kind}, ${type}, ${filename}, ${Buffer.from(bytes)}, ${sentBy})`.execute(tx);
  return { token, kind, type, filename, path: replyFilePath(token, kind, filename) };
}

/** Public: the bytes by their token, through the one definer function, or null for every failure alike. */
export async function servedReplyFile(db: Db, token: string): Promise<{ kind: ReplyFileKind; mediaType: string; filename: string; bytes: Buffer } | null> {
  if (token.length < 32) return null;
  const r = (await sql<{ kind: ReplyFileKind; media_type: string; filename: string; bytes: Buffer }>`
    select kind, media_type, filename, bytes from reply_file(${token})`.execute(db)).rows[0];
  return r ? { kind: r.kind, mediaType: r.media_type, filename: r.filename, bytes: r.bytes } : null;
}

/** What a sent file is, read from the address it left by: a file or a voice message Nomi serves, else null. */
export function sentFile(url: string | null | undefined): { readonly path: string; readonly name: string; readonly audio: boolean } | null {
  const m = /\/media\/([A-Za-z0-9_-]{32,})\/([A-Za-z0-9._-]{1,120})$/.exec(url ?? '');
  if (!m) return null;
  return { path: `/media/${m[1]}/${m[2]}`, name: m[2]!, audio: /\.(ogg|m4a)$/.test(m[2]!) };
}
