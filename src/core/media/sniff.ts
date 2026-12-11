/**
 * Rule 166 — what a file IS, read from its first bytes.
 *
 * Telegram serves every file as `application/octet-stream`, and Meta's CDN names an Instagram or Messenger voice clip
 * `video/mp4`, `audio/x-m4a` or nothing at all. The transcriber and the vision model each take a short list of types,
 * so the type is read from the bytes themselves, the way a player does, and the provider's word is only a fallback.
 *
 * Pure: bytes in, a type (or null) out.
 */

export type AudioType = 'audio/ogg' | 'audio/mpeg' | 'audio/mp4' | 'audio/wav' | 'audio/webm';
export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

const at = (b: Uint8Array, offset: number, ascii: string): boolean => {
  if (b.length < offset + ascii.length) return false;
  for (let i = 0; i < ascii.length; i++) if (b[offset + i] !== ascii.charCodeAt(i)) return false;
  return true;
};

/** The audio type of these bytes, or null when they are not a sound file the transcriber takes. */
export function sniffAudio(b: Uint8Array): AudioType | null {
  if (at(b, 0, 'OggS')) return 'audio/ogg';
  if (at(b, 4, 'ftyp')) return 'audio/mp4';
  if (at(b, 0, 'RIFF') && at(b, 8, 'WAVE')) return 'audio/wav';
  if (b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'audio/webm';
  if (at(b, 0, 'ID3')) return 'audio/mpeg';
  // An MPEG audio frame with no tag: eleven bits of sync, layer III.
  if (b.length >= 2 && b[0] === 0xff && (b[1]! & 0xe0) === 0xe0 && (b[1]! & 0x06) === 0x02) return 'audio/mpeg';
  return null;
}

/** The picture type of these bytes, or null when they are not a JPEG, PNG or WebP. */
export function sniffImage(b: Uint8Array): ImageType | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b[0] === 0x89 && at(b, 1, 'PNG')) return 'image/png';
  if (at(b, 0, 'RIFF') && at(b, 8, 'WEBP')) return 'image/webp';
  return null;
}

/**
 * The provider's own word for an audio type, folded onto the transcriber's list: the names Meta and Telegram use for
 * the same few formats. Null when it names none of them.
 */
export function audioTypeOf(declared: string | null | undefined): AudioType | null {
  const t = (declared ?? '').split(';')[0]!.trim().toLowerCase();
  switch (t) {
    case 'audio/ogg': case 'audio/opus': case 'audio/oga': case 'application/ogg': return 'audio/ogg';
    case 'audio/mpeg': case 'audio/mp3': case 'audio/mpga': return 'audio/mpeg';
    case 'audio/mp4': case 'audio/m4a': case 'audio/x-m4a': case 'audio/aac': case 'video/mp4': return 'audio/mp4';
    case 'audio/wav': case 'audio/x-wav': case 'audio/wave': return 'audio/wav';
    case 'audio/webm': case 'video/webm': return 'audio/webm';
    default: return null;
  }
}
