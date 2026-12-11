import { deflateSync, inflateSync } from 'node:zlib';
import type { PdfImage } from '../core/books/invoicePdf.js';

/**
 * THE BUSINESS'S LOGO, made ready for the invoice PDF (0275). A PDF carries a JPEG as it is (DCTDecode); a PNG is
 * read here, its rows unfiltered, its colours and its transparency split into two images (the picture and its soft
 * mask), each deflated again. Only what a logo is commonly saved as is read: JPEG (grey or colour) and PNG that is
 * not interlaced. Anything else is `null`, and the upload is refused with a sentence asking for a standard PNG or JPEG,
 * so the page and the PDF always show the same picture.
 */
export function logoForPdf(type: string, bytes: Uint8Array): PdfImage | null {
  try {
    if (type === 'image/jpeg') return jpeg(bytes);
    if (type === 'image/png') return png(bytes);
  } catch { /* a file cut short or malformed: not a logo this can draw */ }
  return null;
}

/** What the bytes are, from their own first bytes: JPEG or PNG, or null. */
export function logoType(bytes: Uint8Array): 'image/jpeg' | 'image/png' | null {
  if (bytes.length > 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
  return null;
}

const MAX_SIDE = 6000;

function jpeg(b: Uint8Array): PdfImage | null {
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xFF) return null;
    const marker = b[i + 1]!;
    if (marker === 0xFF) { i += 1; continue; }
    const len = (b[i + 2]! << 8) | b[i + 3]!;
    // SOF0–SOF15, not DHT (C4), JPG (C8) or DAC (CC): the frame's height, width and components.
    if (marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC) {
      const height = (b[i + 5]! << 8) | b[i + 6]!;
      const width = (b[i + 7]! << 8) | b[i + 8]!;
      const comps = b[i + 9]!;
      if (!width || !height || width > MAX_SIDE || height > MAX_SIDE) return null;
      if (comps !== 1 && comps !== 3) return null;   // CMYK and the rest: refused, asked again as a standard file
      return { width, height, colorSpace: comps === 1 ? 'DeviceGray' : 'DeviceRGB', filter: 'DCTDecode', data: b, smask: null };
    }
    i += 2 + len;
  }
  return null;
}

const be32 = (b: Uint8Array, o: number) => ((b[o]! << 24) >>> 0) + (b[o + 1]! << 16) + (b[o + 2]! << 8) + b[o + 3]!;

function png(b: Uint8Array): PdfImage | null {
  let o = 8;
  let width = 0, height = 0, depth = 0, color = 0, interlace = 0;
  let palette: Uint8Array | null = null;
  let trns: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (o + 8 <= b.length) {
    const len = be32(b, o);
    const kind = String.fromCharCode(b[o + 4]!, b[o + 5]!, b[o + 6]!, b[o + 7]!);
    const data = b.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') { width = be32(data, 0); height = be32(data, 4); depth = data[8]!; color = data[9]!; interlace = data[12]!; }
    else if (kind === 'PLTE') palette = data;
    else if (kind === 'tRNS') trns = data;
    else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    o += 12 + len;
  }
  if (!width || !height || width > MAX_SIDE || height > MAX_SIDE || interlace !== 0 || idat.length === 0) return null;
  const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[color];
  if (!channels || ![1, 2, 4, 8, 16].includes(depth)) return null;
  if (color === 3 && (!palette || depth === 16)) return null;
  if ((color === 2 || color === 4 || color === 6) && depth < 8) return null;

  const raw = inflateSync(Buffer.concat(idat.map((d) => Buffer.from(d))));
  const bpp = Math.max(1, (channels * depth) >> 3);
  const stride = Math.ceil((width * channels * depth) / 8);
  if (raw.length < height * (stride + 1)) return null;
  const rows = new Uint8Array(height * stride);
  for (let y = 0; y < height; y += 1) {
    const f = raw[y * (stride + 1)]!;
    const src = y * (stride + 1) + 1;
    const at = y * stride;
    for (let x = 0; x < stride; x += 1) {
      const a = x >= bpp ? rows[at + x - bpp]! : 0;
      const up = y > 0 ? rows[at - stride + x]! : 0;
      const c = x >= bpp && y > 0 ? rows[at - stride + x - bpp]! : 0;
      const v = raw[src + x]!;
      let r: number;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + up;
      else if (f === 3) r = v + ((a + up) >> 1);
      else if (f === 4) { const p = a + up - c; const pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
      else return null;
      rows[at + x] = r & 0xFF;
    }
  }
  // One sample of the pixel at (x, y), channel k, scaled to 8 bits (a 16-bit sample keeps its high byte).
  const sample = (y: number, x: number, k: number): number => {
    if (depth === 8) return rows[y * stride + x * channels + k]!;
    if (depth === 16) return rows[y * stride + (x * channels + k) * 2]!;
    const bit = x * depth;
    const byte = rows[y * stride + (bit >> 3)]!;
    return (byte >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
  };
  const gray = color === 0 || color === 4;
  const out = new Uint8Array(width * height * (gray ? 1 : 3));
  const alpha = new Uint8Array(width * height);
  let seeThrough = false;
  const scale = depth < 8 && color === 0 ? 255 / ((1 << depth) - 1) : 1;
  const trnsGray = color === 0 && trns && trns.length >= 2 ? ((trns[0]! << 8) | trns[1]!) : -1;
  const trnsRgb = color === 2 && trns && trns.length >= 6 ? [((trns[0]! << 8) | trns[1]!), ((trns[2]! << 8) | trns[3]!), ((trns[4]! << 8) | trns[5]!)] : null;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = y * width + x;
      let a = 255;
      if (color === 3) {
        const idx = sample(y, x, 0);
        out[p * 3] = palette![idx * 3] ?? 0; out[p * 3 + 1] = palette![idx * 3 + 1] ?? 0; out[p * 3 + 2] = palette![idx * 3 + 2] ?? 0;
        if (trns && idx < trns.length) a = trns[idx]!;
      } else if (gray) {
        const g = sample(y, x, 0);
        out[p] = Math.round(g * scale);
        if (color === 4) a = sample(y, x, 1);
        else if (trnsGray >= 0 && depth <= 8 && g === trnsGray) a = 0;
      } else {
        const r = sample(y, x, 0), g = sample(y, x, 1), bl = sample(y, x, 2);
        out[p * 3] = r; out[p * 3 + 1] = g; out[p * 3 + 2] = bl;
        if (color === 6) a = sample(y, x, 3);
        else if (trnsRgb && depth === 8 && r === trnsRgb[0] && g === trnsRgb[1] && bl === trnsRgb[2]) a = 0;
      }
      alpha[p] = a;
      if (a !== 255) seeThrough = true;
    }
  }
  return {
    width, height, colorSpace: gray ? 'DeviceGray' : 'DeviceRGB', filter: 'FlateDecode', data: new Uint8Array(deflateSync(out)),
    smask: seeThrough ? new Uint8Array(deflateSync(alpha)) : null,
  };
}
