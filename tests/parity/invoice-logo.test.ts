import { describe, it, expect } from 'vitest';
import { deflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { logoForPdf, logoType } from '../../src/net/pdfImage.js';
import { invoicePdf, type InvoicePdfView } from '../../src/core/books/invoicePdf.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { webAppSource } from '../web-app-source.js';

/**
 * 0275 (the owner, 2026-12-11) — "the customer should be able to upload their logo… so it can be printed on the
 * invoice". What a logo is comes from its bytes, never from its name; the PDF draws it at the head; a file the PDF
 * cannot draw is refused, never half-drawn.
 */
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b: Uint8Array) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type: string, data: Uint8Array) => {
  const t = new TextEncoder().encode(type); const out = new Uint8Array(12 + data.length); const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length); out.set(t, 4); out.set(data, 8);
  const body = new Uint8Array(4 + data.length); body.set(t); body.set(data, 4); dv.setUint32(8 + data.length, crc(body)); return out;
};
/** A w×h RGBA PNG; `alpha` for every pixel. */
const png = (w: number, h: number, alpha: number): Uint8Array => {
  const ihdr = new Uint8Array(13); const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, w); dv.setUint32(4, h); ihdr[8] = 8; ihdr[9] = 6;
  const raw = new Uint8Array(h * (1 + w * 4));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set([30, 60, 50, alpha], y * (1 + w * 4) + 1 + x * 4);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', new Uint8Array())];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
};
const latin = (b: Uint8Array) => Buffer.from(b).toString('latin1');
const view: InvoicePdfView = {
  key: 'F-2026-0001', seller: { name: 'Store', address: null, lines: [] }, billedTo: { name: 'Customer', address: null, lines: [] },
  issueDate: '2026-11-03', dueDate: null, currency: 'USD', label: null,
  lines: [{ label: 'Tote', quantity: '1', unitPrice: '10', net: '10.00', tax: '0.00', taxCode: null }],
  totals: { net: '10.00', tax: '0.00', total: '10.00', credited: '0.00', paid: '0.00', owed: '10.00' },
};

describe('0275 · the invoice logo', () => {
  it('a PNG or a JPEG is known by its bytes; anything else is not a logo', () => {
    expect(logoType(png(2, 2, 255))).toBe('image/png');
    expect(logoType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]))).toBe('image/jpeg');
    expect(logoType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(logoType(new Uint8Array([71, 73, 70, 56, 57, 97]))).toBeNull();
    expect(logoForPdf('image/png', new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3]))).toBeNull();
  });
  it('an opaque PNG is drawn without a mask; a see-through one carries its own', () => {
    const solid = logoForPdf('image/png', png(3, 2, 255))!;
    expect([solid.width, solid.height, solid.colorSpace, solid.filter, solid.smask]).toEqual([3, 2, 'DeviceRGB', 'FlateDecode', null]);
    expect(logoForPdf('image/png', png(3, 2, 0))!.smask).not.toBeNull();
  });
  it('the PDF draws the logo at its head as an image, and stays the seven objects without one', () => {
    const plain = latin(invoicePdf(view)!);
    expect(plain).not.toContain('/XObject');
    const withLogo = latin(invoicePdf({ ...view, logo: logoForPdf('image/png', png(4, 4, 0)) })!);
    expect(withLogo).toContain('/XObject << /Im1 8 0 R >>');
    expect(withLogo).toContain('/Im1 Do');
    expect(withLogo).toContain('/SMask 9 0 R');
    expect(withLogo).toMatch(/xref\s+0 10/);
  });
  it('only the owner changes it; the picture is served only to someone signed in', () => {
    const src = webAppSource();
    for (const route of ["'/app/settings/books/invoices-out/logo'", "'/app/settings/books/invoices-out/logo/remove'"]) {
      const at = src.indexOf(`app.post(${route}`); expect(at, route).toBeGreaterThan(0);
      expect(src.slice(at, at + 600)).toContain("booksMay(personOf(s), 'post')");
    }
    const get = src.indexOf("app.get('/app/books/logo'"); expect(get).toBeGreaterThan(0);
    expect(src.slice(get, get + 300)).toContain('sessionOf(req)');
    expect(readFileSync(new URL('../../migrations/0275_invoice_logo.sql', import.meta.url), 'utf8')).toContain('1048576');
  });
  it('the logo words are in all five languages', () => {
    const keys = Object.keys(messages.en).filter((k) => k.startsWith('invoiceLook.')) as (keyof typeof messages.en)[];
    expect(keys.length).toBeGreaterThan(10);
    for (const k of keys) for (const l of LOCALES) expect(messages[l][k], `${l} ${k}`).toBeTruthy();
  });
});
