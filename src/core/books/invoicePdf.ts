/**
 * 0226 (Block 2, PR 2) — AN INVOICE AS A ONE-PAGE PDF, written by hand.
 *
 * No library: the repository had no PDF writer beyond the hand-made page `tools/check-ext.mjs` feeds the reader, and
 * an invoice needs only text, rules and figures. The page is A4, Helvetica and Helvetica-Bold from the standard
 * fourteen (every reader has them, nothing is embedded), text in WinAnsi — so a name, an address or a line that
 * holds a character WinAnsi has no code for (Chinese, Arabic, Cyrillic…) cannot be drawn, and `invoicePdf` answers
 * NULL. The caller then sends the proforma LINK instead, a page that reads any script; it never sends a PDF with the
 * customer's name mangled. Embedding Noto to draw every script is a later change, and this is where it goes.
 *
 * What the page says is in ENGLISH, as the text proforma on the order page is ("as most buyers expect it",
 * docs/architecture/PROFORMA-LINK.md "Two proformas, two language rules"): the words are few and fixed, and the figures are the
 * invoice's own, as the database checked them. Aligning its language with the owner's or the customer's is the same
 * later decision the proforma's is.
 *
 * NO PAYMENT DETAILS, on purpose — the proforma link's rule (docs/architecture/PROFORMA-LINK.md "No bank details"), for the same
 * reason: the document is made to be forwarded, and a forwardable document carrying an account number is how invoice
 * fraud works. The page says so in one line, so the customer asks the seller.
 *
 * THE LOOK (the owner, 2026-12-11): the business's logo where it uploaded one, a charcoal header row and amount-due bar,
 * greys for what is secondary. See "the page" below.
 *
 * Deterministic for the same view (no date of printing, no random id), so a test can hold the bytes to the figures.
 */

export type InvoicePdfParty = {
  readonly name: string;
  readonly address: string | null;
  /** Identifiers as the books print them ("ICE 001234567000089", "VAT GB123456789"), one a line. */
  readonly lines: readonly string[];
};

export type InvoicePdfLine = {
  readonly label: string;
  readonly quantity: string;
  readonly unitPrice: string;
  readonly net: string;
  readonly tax: string;
  readonly taxCode: string | null;
  /** Jury fix I4 (0267) — the line's discount in percent ("10"), absent or "0" for none. */
  readonly discount?: string;
};

export type InvoicePdfView = {
  /** F-2026-0001 */
  readonly key: string;
  readonly seller: InvoicePdfParty;
  readonly billedTo: InvoicePdfParty;
  readonly issueDate: string;
  readonly dueDate: string | null;
  readonly currency: string;
  readonly label: string | null;
  readonly lines: readonly InvoicePdfLine[];
  readonly totals: {
    readonly net: string; readonly tax: string; readonly total: string;
    readonly credited: string; readonly paid: string; readonly owed: string;
  };
  /**
   * Jury fix I3 (BOOKS-7, BOOKS-M17; rule 142): the words in the customer's language where the font draws it (English
   * otherwise); A4, or US Letter; the owner's own payment details (none: the old line, BOOKS-7's "no way to pay");
   * the customer's order number and the terms; a draft marked as one.
   */
  readonly words?: PdfWords;
  readonly paper?: 'a4' | 'letter';
  readonly paymentDetails?: string | null;
  readonly poNumber?: string | null;
  readonly terms?: string | null;
  readonly draft?: boolean;
  /** 0274 — the business's logo, drawn at the head of the page; none: its name, set large. */
  readonly logo?: PdfImage | null;
};

/**
 * 0274 — a picture as a PDF carries it: a JPEG as it is (DCTDecode), or 8-bit samples deflated (FlateDecode) with its
 * see-through parts as a second, grey image (the soft mask). Made from the uploaded file in src/net/pdfImage.ts.
 */
export type PdfImage = {
  readonly width: number; readonly height: number;
  readonly colorSpace: 'DeviceRGB' | 'DeviceGray'; readonly filter: 'DCTDecode' | 'FlateDecode';
  readonly data: Uint8Array; readonly smask: Uint8Array | null;
};

/** One page holds this many lines; a longer invoice goes as the link (a second page is a later change). */
export const INVOICE_PDF_MAX_LINES = 28;

import { PDF_WORDS, type PdfWords } from './invoiceWords.js';

// ── WinAnsi ────────────────────────────────────────────────────────────────────────────────────────────────────────
const WINANSI_EXTRA: Readonly<Record<string, number>> = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87,
  'ˆ': 0x88, '‰': 0x89, 'Š': 0x8A, '‹': 0x8B, 'Œ': 0x8C, 'Ž': 0x8E, '‘': 0x91,
  '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98,
  '™': 0x99, 'š': 0x9A, '›': 0x9B, 'œ': 0x9C, 'ž': 0x9E, 'Ÿ': 0x9F,
};

/** The WinAnsi code of one character, or null where the encoding has none. Tabs and line breaks read as a space. */
export function winAnsiCode(ch: string): number | null {
  const cp = ch.codePointAt(0) ?? -1;
  if (cp === 0x09 || cp === 0x0A || cp === 0x0D) return 0x20;
  if (cp >= 0x20 && cp <= 0x7E) return cp;
  if (cp >= 0xA0 && cp <= 0xFF) return cp;
  return WINANSI_EXTRA[ch] ?? null;
}

/** Whether every character of the text can be drawn. */
export const winAnsiEncodable = (text: string): boolean => [...text].every((ch) => winAnsiCode(ch) !== null);

// Helvetica's advance widths (AFM, per 1000 em) for 0x20–0x7E; anything else is read as 556 (a digit's width).
const HELVETICA: readonly number[] = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];
const textWidth = (text: string, size: number): number =>
  [...text].reduce((w, ch) => { const c = ch.codePointAt(0) ?? 0; return w + (c >= 0x20 && c <= 0x7E ? HELVETICA[c - 0x20]! : 556); }, 0) * size / 1000;

/** A PDF string literal: WinAnsi bytes, ASCII written as itself (escaped), the rest as octal. */
function literal(text: string): string {
  let out = '(';
  for (const ch of text) {
    const code = winAnsiCode(ch);
    if (code === null) throw new Error('not WinAnsi');
    if (code === 0x28 || code === 0x29 || code === 0x5C) out += `\\${String.fromCharCode(code)}`;
    else if (code >= 0x20 && code <= 0x7E) out += String.fromCharCode(code);
    else out += `\\${code.toString(8).padStart(3, '0')}`;
  }
  return `${out})`;
}

// ── figures ────────────────────────────────────────────────────────────────────────────────────────────────────────
/** "1440.6" → "1,440.60"; a quantity keeps the decimals it has, trailing zeros trimmed. */
export function pdfAmount(decimal: string, places: number | null = 2): string {
  const neg = decimal.trim().startsWith('-');
  const [i = '0', f = ''] = decimal.trim().replace(/^[-+]/, '').split('.');
  const whole = i.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const frac = places === null ? f.replace(/0+$/, '') : (f + '0'.repeat(places)).slice(0, places);
  return `${neg ? '-' : ''}${whole}${frac ? `.${frac}` : ''}`;
}
const money = (currency: string, decimal: string): string => `${currency} ${pdfAmount(decimal)}`;

// ── the page ───────────────────────────────────────────────────────────────────────────────────────────────────────
// THE OWNER, 2026-12-11: "It should be a professional invoice, not just a generic text on a paper." The page is laid
// out as a printed invoice is: the business's logo (or its name) and the document's name at the head, who is billed
// beside the amount due, the lines under a dark header row, the totals ending in a filled "amount due" bar, then the
// terms and how to pay. Charcoal and greys only: it prints the same on any printer, in colour or not.
const PAPER = { a4: [595.28, 841.89], letter: [612, 792] } as const;
let PAGE_W = 595.28;
let PAGE_H = 841.89;
const MARGIN = 48;
let RIGHT = PAGE_W - MARGIN;

type Rgb = readonly [number, number, number];
const INK: Rgb = [0.11, 0.12, 0.14];
const MUTED: Rgb = [0.42, 0.44, 0.48];
const LINE: Rgb = [0.86, 0.87, 0.89];
const PANEL: Rgb = [0.962, 0.964, 0.97];
const BAR: Rgb = [0.15, 0.17, 0.2];
const WHITE: Rgb = [1, 1, 1];
const rgb = (c: Rgb) => c.map((n) => n.toFixed(3)).join(' ');

// Helvetica-Bold's advance widths (AFM) for 0x20–0x7E: a bold figure set right ends where its column does.
const HELVETICA_BOLD: readonly number[] = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611,
  611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
];
const boldWidth = (s: string, size: number): number =>
  [...s].reduce((w, ch) => { const c = ch.codePointAt(0) ?? 0; return w + (c >= 0x20 && c <= 0x7E ? HELVETICA_BOLD[c - 0x20]! : 611); }, 0) * size / 1000;
const widthIn = (font: 'F1' | 'F2', s: string, size: number): number => (font === 'F2' ? boldWidth(s, size) : textWidth(s, size));

type Pen = { ops: string[] };
const text = (pen: Pen, font: 'F1' | 'F2', size: number, x: number, y: number, s: string, color: Rgb = INK): void => {
  pen.ops.push(`BT ${rgb(color)} rg /${font} ${size} Tf 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm ${literal(s)} Tj ET`);
};
const textRight = (pen: Pen, font: 'F1' | 'F2', size: number, right: number, y: number, s: string, color: Rgb = INK): void =>
  text(pen, font, size, right - widthIn(font, s, size), y, s, color);
const rule = (pen: Pen, y: number, x1 = MARGIN, x2 = RIGHT, color: Rgb = LINE, width = 0.6): void => {
  pen.ops.push(`q ${rgb(color)} RG ${width} w ${x1.toFixed(2)} ${y.toFixed(2)} m ${x2.toFixed(2)} ${y.toFixed(2)} l S Q`);
};
const box = (pen: Pen, x: number, y: number, w: number, h: number, color: Rgb): void => {
  pen.ops.push(`q ${rgb(color)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f Q`);
};
/** Cut a label to the column: never wrapped, so a long description ends in an ellipsis rather than a spill. */
const fit = (s: string, size: number, width: number): string => {
  if (textWidth(s, size) <= width) return s;
  const chars = [...s];
  while (chars.length && textWidth(`${chars.join('')}…`, size) > width) chars.pop();
  return `${chars.join('')}…`;
};
const addressLines = (p: InvoicePdfParty): string[] =>
  [...(p.address ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean), ...p.lines.map((l) => l.trim()).filter(Boolean)];
const zero = (d: string) => /^-?0*(\.0*)?$/.test(d.trim());

/** The file name the document is sent under: its key, nothing else ("F-2026-0001.pdf"). */
export const invoicePdfFilename = (key: string): string => `${key.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf`;

/** Words cut into lines that fit `width` at `size`; a word longer than a line is cut by `fit`. */
const wrap = (s: string, size: number, width: number): string[] => {
  const out: string[] = [];
  for (const para of s.split(/\r?\n/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(next, size) <= width) line = next; else { if (line) out.push(line); line = fit(word, size, width); }
    }
    out.push(line);
  }
  return out;
};

/**
 * The PDF's bytes, or null: a text WinAnsi cannot draw, or more lines than one page holds. The caller falls back to
 * the proforma link in both cases.
 */
export function invoicePdf(v: InvoicePdfView): Uint8Array | null {
  const W = v.words ?? PDF_WORDS.en;
  [PAGE_W, PAGE_H] = PAPER[v.paper ?? 'a4'];
  RIGHT = PAGE_W - MARGIN;
  const WIDTH = RIGHT - MARGIN;
  const extra = [v.paymentDetails ?? '', v.poNumber ?? '', v.terms ?? ''];
  const every = [
    v.key, v.seller.name, ...addressLines(v.seller), v.billedTo.name, ...addressLines(v.billedTo),
    v.issueDate, v.dueDate ?? '', v.currency, v.label ?? '', ...extra,
    ...v.lines.flatMap((l) => [l.label, l.quantity, l.unitPrice, l.net, l.tax, l.taxCode ?? '']),
  ];
  if (!every.every(winAnsiEncodable)) return null;
  if (v.lines.length > INVOICE_PDF_MAX_LINES || v.lines.length === 0) return null;

  const pen: Pen = { ops: [] };
  const top = PAGE_H - MARGIN;
  // A thin charcoal band across the head of the page.
  box(pen, 0, PAGE_H - 6, PAGE_W, 6, BAR);

  // ── the head: the logo or the business's name, left; the document's name and number, right ──
  let ly = top;
  const logo = v.logo ?? null;
  if (logo) {
    const scale = Math.min(170 / logo.width, 60 / logo.height);
    const w = logo.width * scale, h = logo.height * scale;
    pen.ops.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${MARGIN.toFixed(2)} ${(top - h).toFixed(2)} cm /Im1 Do Q`);
    ly = top - h - 18;
    text(pen, 'F2', 10.5, MARGIN, ly, fit(v.seller.name, 10.5, 260));
  } else {
    ly = top - 20;
    text(pen, 'F2', 18, MARGIN, ly, fit(v.seller.name, 18, 270));
  }
  ly -= 14;
  for (const line of addressLines(v.seller).slice(0, 6)) { text(pen, 'F1', 8.5, MARGIN, ly, fit(line, 8.5, 260), MUTED); ly -= 11; }

  let ry = top - 22;
  textRight(pen, 'F2', 24, RIGHT, ry, v.draft ? `${W.invoice} · ${W.draft}` : W.invoice);
  ry -= 18;
  textRight(pen, 'F1', 11, RIGHT, ry, v.key, MUTED);
  ry -= 22;
  const meta: [string, string][] = [[W.issued, v.issueDate], ...(v.dueDate ? [[W.due, v.dueDate] as [string, string]] : []),
    ...(v.label ? [[W.reference, v.label] as [string, string]] : []), ...(v.poNumber ? [[W.po, v.poNumber] as [string, string]] : [])];
  for (const [k, val] of meta) {
    textRight(pen, 'F1', 8.5, RIGHT - 118, ry, k, MUTED);
    textRight(pen, 'F2', 9, RIGHT, ry, fit(val, 9, 108));
    ry -= 13;
  }

  // ── who is billed, left; what is owed and by when, in a panel on the right ──
  let y = Math.min(ly, ry) - 18;
  rule(pen, y + 4);
  y -= 18;
  const billTop = y;
  text(pen, 'F2', 7.5, MARGIN, y, W.billTo.toUpperCase(), MUTED); y -= 15;
  text(pen, 'F2', 11, MARGIN, y, fit(v.billedTo.name, 11, 280)); y -= 13;
  for (const line of addressLines(v.billedTo).slice(0, 6)) { text(pen, 'F1', 9, MARGIN, y, fit(line, 9, 280), MUTED); y -= 11.5; }
  const panelW = 190, panelH = 64, panelX = RIGHT - panelW, panelY = billTop - panelH + 10;
  box(pen, panelX, panelY, panelW, panelH, PANEL);
  text(pen, 'F2', 7.5, panelX + 14, panelY + panelH - 18, W.amountDue.toUpperCase(), MUTED);
  text(pen, 'F2', 17, panelX + 14, panelY + panelH - 40, fit(money(v.currency, v.totals.owed), 17, panelW - 28));
  if (v.dueDate) text(pen, 'F1', 8.5, panelX + 14, panelY + 10, fit(`${W.due} ${v.dueDate}`, 8.5, panelW - 28), MUTED);
  y = Math.min(y, panelY) - 22;

  // ── the lines, under a dark header row ──
  const hasTax = v.lines.some((l) => !zero(l.tax) || l.taxCode);
  const col = hasTax
    ? { qty: RIGHT - 228, unit: RIGHT - 160, tax: RIGHT - 82, net: RIGHT - 10 }
    : { qty: RIGHT - 170, unit: RIGHT - 90, tax: 0, net: RIGHT - 10 };
  const descW = col.qty - 50 - (MARGIN + 10);
  // The room the foot needs: the totals, the terms, how to pay (or the one line), and the footer.
  const totalRows = 3 + (zero(v.totals.credited) ? 0 : 1) + (zero(v.totals.paid) ? 0 : 1);
  const termLines = v.terms ? wrap(v.terms, 8.5, WIDTH).slice(0, 6) : [];
  const payLines = v.paymentDetails ? wrap(v.paymentDetails, 8.5, WIDTH - 28).slice(0, 6) : [];
  const footH = 34 + (payLines.length ? payLines.length * 11 + 36 : 22);
  const totalsH = totalRows * 16 + 42;
  const termsH = termLines.length ? termLines.length * 11 + 24 : 0;
  const rowsRoom = y - 24 - totalsH - termsH - footH - MARGIN;
  const rowH = Math.min(22, rowsRoom / v.lines.length);
  if (rowH < 11) return null;

  box(pen, MARGIN, y - 8, WIDTH, 22, BAR);
  text(pen, 'F2', 8, MARGIN + 10, y - 1, W.description.toUpperCase(), WHITE);
  textRight(pen, 'F2', 8, col.qty, y - 1, W.qty.toUpperCase(), WHITE);
  textRight(pen, 'F2', 8, col.unit, y - 1, W.unitPrice.toUpperCase(), WHITE);
  if (hasTax) textRight(pen, 'F2', 8, col.tax, y - 1, W.tax.toUpperCase(), WHITE);
  textRight(pen, 'F2', 8, col.net, y - 1, W.net.toUpperCase(), WHITE);
  y -= 8 + rowH * 0.5 + 9;
  const size = rowH < 13 ? 8 : rowH < 15 ? 8.5 : 9.5;
  for (const l of v.lines) {
    const off = l.discount && !zero(l.discount) ? ` (${W.discount} ${pdfAmount(l.discount, null)} %)` : '';
    text(pen, 'F1', size, MARGIN + 10, y, `${fit(l.label, size, descW - textWidth(off, size))}${off}`);
    textRight(pen, 'F1', size, col.qty, y, pdfAmount(l.quantity, null));
    textRight(pen, 'F1', size, col.unit, y, pdfAmount(l.unitPrice));
    if (hasTax) textRight(pen, 'F1', size, col.tax, y, l.taxCode ? `${pdfAmount(l.tax)} ${fit(l.taxCode, size, 40)}` : pdfAmount(l.tax));
    textRight(pen, 'F1', size, col.net, y, pdfAmount(l.net));
    rule(pen, y - rowH * 0.5 + 1);
    y -= rowH;
  }

  // ── the totals, right, ending in a filled bar ──
  y -= 10;
  const tx = RIGHT - 230;
  const totals: [string, string, 'F1' | 'F2'][] = [
    [W.net, money(v.currency, v.totals.net), 'F1'],
    [W.tax, money(v.currency, v.totals.tax), 'F1'],
    [W.total, money(v.currency, v.totals.total), 'F2'],
    ...(zero(v.totals.credited) ? [] : [[W.credited, money(v.currency, v.totals.credited), 'F1'] as [string, string, 'F1']]),
    ...(zero(v.totals.paid) ? [] : [[W.paid, money(v.currency, v.totals.paid), 'F1'] as [string, string, 'F1']]),
  ];
  for (const [k, val, font] of totals) {
    text(pen, font, 9.5, tx + 10, y, k, font === 'F2' ? INK : MUTED);
    textRight(pen, font, 9.5, RIGHT - 10, y, val);
    y -= 16;
  }
  y -= 8; // the bar stands clear of the last row above it
  box(pen, tx, y - 9, RIGHT - tx, 24, BAR);
  text(pen, 'F2', 10.5, tx + 10, y - 1, W.amountDue, WHITE);
  textRight(pen, 'F2', 10.5, RIGHT - 10, y - 1, money(v.currency, v.totals.owed), WHITE);
  y -= 34;

  // ── the terms, under the totals ──
  if (termLines.length) { y -= 6; for (const line of termLines) { text(pen, 'F1', 8.5, MARGIN, y, line, MUTED); y -= 11; } }

  // ── at the foot: how to pay (the owner's own details, I3), or the one line the proforma link's rule wrote ──
  const footer = MARGIN;
  if (payLines.length) {
    const h = payLines.length * 11 + 28;
    const by = footer + 22;
    box(pen, MARGIN, by, WIDTH, h, PANEL);
    text(pen, 'F2', 7.5, MARGIN + 14, by + h - 16, W.payment.toUpperCase(), MUTED);
    let fy = by + h - 30;
    for (const line of payLines) { text(pen, 'F1', 8.5, MARGIN + 14, fy, line); fy -= 11; }
  } else {
    text(pen, 'F1', 8, MARGIN, footer + 22, fit(W.noPaymentDetails(v.seller.name), 8, WIDTH), MUTED);
  }
  rule(pen, footer + 12);
  text(pen, 'F1', 7.5, MARGIN, footer, fit(v.seller.name, 7.5, WIDTH - 120), MUTED);
  textRight(pen, 'F1', 7.5, RIGHT, footer, v.key, MUTED);

  const content = pen.ops.join('\n');
  const bin = (b: Uint8Array) => Buffer.from(b).toString('latin1');
  const xobject = logo ? ' /XObject << /Im1 8 0 R >>' : '';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 5 0 R /F2 6 0 R >>${xobject} >> /Contents 4 0 R >>`,
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    `<< /Title ${literal(`${W.invoice.charAt(0)}${W.invoice.slice(1).toLowerCase()} ${v.key}`)} /Producer (Nomi) >>`,
    // The logo, after the seven a page without one has: the picture, and its see-through parts as a soft mask.
    ...(logo ? [
      `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /${logo.colorSpace} /BitsPerComponent 8 /Filter /${logo.filter}${logo.smask ? ' /SMask 9 0 R' : ''} /Length ${logo.data.length} >>\nstream\n${bin(logo.data)}\nendstream`,
      ...(logo.smask ? [`<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${logo.smask.length} >>\nstream\n${bin(logo.smask)}\nendstream`] : []),
    ] : []),
  ];
  let out = '%PDF-1.4\n%âãÏÓ\n';
  const offsets: number[] = [];
  objects.forEach((o, i) => { offsets.push(Buffer.byteLength(out, 'latin1')); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}
