/**
 * 0246 — A VOICE MESSAGE RECORDED IN A BROWSER, AS THE FILE A CHANNEL TAKES.
 *
 * Chrome records the microphone as Opus in a WebM file; WhatsApp takes Opus in an Ogg file (what its own voice
 * messages are) and no WebM. The sound is the same Opus packets in both: this moves them from one wrapper to the
 * other, unchanged. Nothing is decoded or encoded again, so nothing is lost and no codec is needed.
 *
 * Pure: bytes in, bytes out, or null for anything that is not one Opus track in a WebM file (never a guess).
 */

const SEGMENT = 0x18538067, CLUSTER = 0x1f43b675, TRACKS = 0x1654ae6b, TRACK_ENTRY = 0xae;
const TRACK_NUMBER = 0xd7, CODEC_ID = 0x86, CODEC_PRIVATE = 0x63a2, SIMPLE_BLOCK = 0xa3, BLOCK_GROUP = 0xa0, BLOCK = 0xa1;
const DESCEND = new Set([SEGMENT, CLUSTER, TRACKS, TRACK_ENTRY, BLOCK_GROUP]);

type Read = { readonly value: number; readonly length: number; readonly unknown: boolean };

/** An EBML element id: its length marker stays in the value. */
function readId(b: Uint8Array, at: number): Read | null {
  const first = b[at];
  if (first === undefined || first === 0) return null;
  const length = Math.clz32(first) - 23;
  if (length > 4 || at + length > b.length) return null;
  let value = 0;
  for (let i = 0; i < length; i++) value = value * 256 + b[at + i]!;
  return { value, length, unknown: false };
}

/** An EBML size: its length marker is dropped; all ones is "unknown" (a file written live). */
function readSize(b: Uint8Array, at: number): Read | null {
  const first = b[at];
  if (first === undefined || first === 0) return null;
  const length = Math.clz32(first) - 23;
  if (length > 8 || at + length > b.length) return null;
  let value = first & (0xff >> length);
  let ones = value === (0xff >> length);
  for (let i = 1; i < length; i++) { value = value * 256 + b[at + i]!; ones = ones && b[at + i] === 0xff; }
  return { value, length, unknown: ones };
}

/** How many samples (at 48 kHz) one Opus packet holds, from its first byte(s) — RFC 6716 §3.1. */
export function opusPacketSamples(p: Uint8Array): number {
  const toc = p[0];
  if (toc === undefined) return 0;
  const config = toc >> 3;
  const frame = config < 12 ? [480, 960, 1920, 2880][config & 3]!
    : config < 16 ? [480, 960][config & 1]!
    : [120, 240, 480, 960][config & 3]!;
  const code = toc & 3;
  const frames = code === 0 ? 1 : code === 3 ? (p[1] ?? 0) & 0x3f : 2;
  return frame * frames;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let r = i << 24;
    for (let k = 0; k < 8; k++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
    t[i] = r >>> 0;
  }
  return t;
})();
function oggCrc(b: Uint8Array): number {
  let c = 0;
  for (let i = 0; i < b.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ b[i]!) & 0xff]!) >>> 0;
  return c;
}

/** One Ogg page holding one whole packet (a voice packet is far under a page's 65 KB). */
function oggPage(packet: Uint8Array, granule: number, serial: number, sequence: number, flags: number): Uint8Array {
  const segments: number[] = [];
  for (let left = packet.length; ; left -= 255) {
    if (left < 255) { segments.push(left); break; }
    segments.push(255);
  }
  const page = new Uint8Array(27 + segments.length + packet.length);
  const v = new DataView(page.buffer);
  page.set([0x4f, 0x67, 0x67, 0x53], 0);              // "OggS"
  page[5] = flags;
  v.setUint32(6, granule >>> 0, true);
  v.setUint32(10, Math.floor(granule / 4294967296), true);
  v.setUint32(14, serial, true);
  v.setUint32(18, sequence, true);
  page[26] = segments.length;
  page.set(segments, 27);
  page.set(packet, 27 + segments.length);
  v.setUint32(22, oggCrc(page), true);
  return page;
}

const text = (s: string): Uint8Array => Uint8Array.from(s, (c) => c.charCodeAt(0));

/** True for a WebM (or Matroska) file, by its first four bytes. */
export const isWebm = (b: Uint8Array): boolean => b.length >= 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3;

/** The WebM file's one Opus track as an Ogg Opus file, or null. */
export function webmOpusToOgg(b: Uint8Array): Uint8Array | null {
  if (!isWebm(b)) return null;
  let track: number | null = null;
  let head: Uint8Array | null = null;
  const packets: Uint8Array[] = [];
  // The track being read inside a TrackEntry: kept only when its codec is Opus.
  let entryEnd = -1, entryNumber: number | null = null, entryCodec = '', entryPrivate: Uint8Array | null = null;
  const closeEntry = (): void => {
    if (entryEnd >= 0 && entryCodec === 'A_OPUS' && entryNumber !== null && entryPrivate && track === null) { track = entryNumber; head = entryPrivate; }
    entryEnd = -1; entryNumber = null; entryCodec = ''; entryPrivate = null;
  };
  let at = 0;
  while (at < b.length) {
    if (entryEnd >= 0 && at >= entryEnd) closeEntry();
    const id = readId(b, at);
    if (!id) break;
    const size = readSize(b, at + id.length);
    if (!size) break;
    const body = at + id.length + size.length;
    if (DESCEND.has(id.value)) {
      if (id.value === TRACK_ENTRY) { closeEntry(); entryEnd = size.unknown ? b.length : body + size.value; }
      at = body;
      continue;
    }
    if (size.unknown) break;
    const end = body + size.value;
    if (end > b.length) break;
    if (id.value === TRACK_NUMBER && entryEnd >= 0) {
      let n = 0;
      for (let i = body; i < end; i++) n = n * 256 + b[i]!;
      entryNumber = n;
    } else if (id.value === CODEC_ID && entryEnd >= 0) {
      entryCodec = String.fromCharCode(...b.subarray(body, end));
    } else if (id.value === CODEC_PRIVATE && entryEnd >= 0) {
      entryPrivate = b.subarray(body, end);
    } else if (id.value === SIMPLE_BLOCK || id.value === BLOCK) {
      if (entryEnd >= 0) closeEntry();
      const n = readSize(b, body);
      // Track number, two bytes of time, one of flags; a laced block (several frames in one) is not what a recorder writes.
      if (n && track !== null && n.value === track && (b[body + n.length + 2]! & 0x06) === 0) {
        const frame = b.subarray(body + n.length + 3, end);
        if (frame.length > 0) packets.push(frame);
      }
    }
    at = end;
  }
  closeEntry();
  const opusHead: Uint8Array | null = head;
  if (track === null || opusHead === null || packets.length === 0) return null;
  if (String.fromCharCode(...(opusHead as Uint8Array).subarray(0, 8)) !== 'OpusHead') return null;

  const serial = 0x4e6f6d69;                             // any number; one stream per file
  const vendor = text('Nomi');
  const tags = new Uint8Array(8 + 4 + vendor.length + 4);
  tags.set(text('OpusTags'), 0);
  new DataView(tags.buffer).setUint32(8, vendor.length, true);
  tags.set(vendor, 12);

  const pages: Uint8Array[] = [oggPage(opusHead, 0, serial, 0, 0x02), oggPage(tags, 0, serial, 1, 0)];
  let granule = 0;
  packets.forEach((p, i) => {
    granule += opusPacketSamples(p);
    pages.push(oggPage(p, granule, serial, i + 2, i === packets.length - 1 ? 0x04 : 0));
  });
  const out = new Uint8Array(pages.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of pages) { out.set(p, o); o += p.length; }
  return out;
}
