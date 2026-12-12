import type { Locale } from './i18n/locale.js';
import { dirOf } from './i18n/locale.js';
import { t } from './i18n/messages.js';
import { DESIGN_TOKENS } from './tokens.js';

/**
 * Rule 169 (the owner, 2026-12-12: "we need to customize the emails") — NOMI'S OWN MAIL AS A LETTER.
 *
 * Every mail Nomi sends in its own name (sign-in codes, invitations, alerts, the morning summary, the operator's mail)
 * was bare text with raw links. This draws the same words as one designed letter: the seal on the paper, a white card,
 * the subject as its heading in the serif, the first paragraph as its lead, the first labelled link as the magenta
 * button and every other link as a short magenta word, never a raw address. The text stays the mail's plain part,
 * word for word, so a client that shows no HTML loses nothing.
 *
 * Pure: words, links and where the seal is served come in; a string goes out. Mail clients keep no stylesheet of
 * ours and drop SVG, so every style is inline, the layout is tables, and the seal is a PNG the app serves. One
 * <style> block adds phones (tiles and button full width) and dark mode for the clients that read it; a client that
 * drops it keeps the light letter. Nothing here names a customer: the words are the mail's own, and the morning summary
 * keeps to counts, never names (src/core/owner/morningSummary.ts).
 */

export type LetterTile = { readonly n: string; readonly label: string; readonly sub?: string; readonly needs?: boolean };
export type LetterBlock =
  | { readonly k: 'lead' | 'p'; readonly text: string }
  | { readonly k: 'button'; readonly label: string; readonly url: string }
  | { readonly k: 'link'; readonly label: string; readonly url: string }
  | { readonly k: 'tiles'; readonly tiles: readonly LetterTile[] }
  | { readonly k: 'code'; readonly code: string }
  | { readonly k: 'fine'; readonly text: string };

export type Letter = {
  readonly locale: Locale;
  readonly title: string;
  readonly blocks: readonly LetterBlock[];
  /** Where the seal's PNG is served (`<base>/assets/mail-seal.png`); null: the word "nomi" stands in. */
  readonly sealUrl: string | null;
  /** The app's address, for the foot; null: the foot says "Nomi" alone. */
  readonly home: string | null;
  /** A short word at the top, opposite the seal (a business's name); optional. */
  readonly kicker?: string | null;
};

const C = DESIGN_TOKENS.color;
/** The letter's light palette is the app's; the dark one is the mail's own (no app page is dark). */
const LIGHT = {
  paper: '#F4F2EF', card: C.surface, ink: C.ink, ink2: C.inkSecondary, line: C.border, brand: C.brand,
  blush: '#F9EAF2', blushLine: '#F0D3E3', tile: '#FAF8F5',
} as const;
const DARK = {
  paper: '#121110', card: '#1C1B1A', line: '#2E2C2A', ink: '#F3F1EE', ink2: '#A9A59F', tile: '#242220', tileLine: '#33302D',
  blush: '#2A1520', blushLine: '#4A2236', brand: '#F28CC4', code: '#F7D3E6',
} as const;
const SERIF = `Newsreader, 'Iowan Old Style', Georgia, 'Times New Roman', serif`;
const SANS = `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans', 'Noto Sans SC', 'Noto Sans Arabic', Roboto, Helvetica, Arial, sans-serif`;
const MONO = `'SF Mono', Menlo, Consolas, 'Roboto Mono', monospace`;

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Only a web address is ever a link. */
const safeUrl = (u: string): string | null => (/^https?:\/\/[^\s"<>]+$/i.test(u) ? u : null);

/** A text paragraph keeps its line breaks. */
const lines = (s: string): string => esc(s).replace(/\n/g, '<br>');

// ── Reading a plain mail ──────────────────────────────────────────────────

const URL_ALONE = /^(https?:\/\/\S+)$/i;
/** "Open the conversation: https://…" in any of the five languages (":" "：" " :"). */
const LABELLED = /^(.{1,120}?)\s*[:：]\s*(https?:\/\/\S+)$/i;

/**
 * The blocks a plain mail already holds. Paragraphs are split on blank lines; the first is the lead. A line that is a
 * label and an address becomes a button (the first) or a short link (the rest); an address alone on its line becomes a
 * button named by `mail.open`, the words before it staying a paragraph. A raw address never shows.
 */
export function letterFromText(locale: Locale, text: string): LetterBlock[] {
  const blocks: LetterBlock[] = [];
  let buttons = 0;
  const paragraphs = text.replace(/\r\n/g, '\n').split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  for (const para of paragraphs) {
    let words: string[] = [];
    const flush = () => {
      if (!words.length) return;
      const body = words.join('\n');
      blocks.push({ k: blocks.some((b) => b.k === 'lead') ? 'p' : 'lead', text: body });
      words = [];
    };
    for (const raw of para.split('\n')) {
      const line = raw.trim();
      const alone = URL_ALONE.exec(line);
      const labelled = alone ? null : LABELLED.exec(line);
      const url = alone ? safeUrl(alone[1]!) : labelled ? safeUrl(labelled[2]!) : null;
      if (!url) { words.push(line); continue; }
      flush();
      const label = labelled ? labelled[1]!.trim() : t(locale, 'mail.open');
      blocks.push(buttons++ === 0 ? { k: 'button', label, url } : { k: 'link', label, url });
    }
    flush();
  }
  return blocks;
}

// ── Drawing ───────────────────────────────────────────────────────────────

function block(b: LetterBlock, side: 'left' | 'right'): string {
  switch (b.k) {
    case 'lead':
      return `<p class="ink2" style="margin:0 0 24px;font:400 17px/26px ${SANS};color:${LIGHT.ink2};">${lines(b.text)}</p>`;
    case 'p':
      return `<p class="ink2" style="margin:0 0 20px;font:400 15px/23px ${SANS};color:${LIGHT.ink2};">${lines(b.text)}</p>`;
    case 'fine':
      return `<p class="ink2" style="margin:0 0 8px;font:400 13px/20px ${SANS};color:${LIGHT.ink2};">${lines(b.text)}</p>`;
    case 'button':
      return `<table role="presentation" cellpadding="0" cellspacing="0" class="btn" style="margin:4px 0 24px;"><tr>`
        + `<td style="border-radius:999px;background:${LIGHT.brand};text-align:center;">`
        + `<a href="${esc(b.url)}" style="display:inline-block;padding:13px 26px;font:600 15px/20px ${SANS};color:#FFFFFF;text-decoration:none;border-radius:999px;">${esc(b.label)}</a>`
        + `</td></tr></table>`;
    case 'link':
      return `<p style="margin:0 0 10px;font:600 14px/21px ${SANS};"><a class="link" href="${esc(b.url)}" style="color:${LIGHT.brand};text-decoration:none;">${esc(b.label)}</a></p>`;
    case 'code':
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 26px;"><tr>`
        + `<td class="codebox" align="center" style="background:${LIGHT.blush};border:1px solid ${LIGHT.blushLine};border-radius:16px;padding:22px 12px;">`
        + `<div class="code" dir="ltr" style="font:600 40px/44px ${MONO};letter-spacing:10px;color:${LIGHT.brand};">${esc(b.code)}</div></td></tr></table>`;
    case 'tiles': {
      const cells = b.tiles.map((tile, i) => `${i ? `<td class="gap" width="10" style="font-size:0;line-height:0;">&nbsp;</td>` : ''}`
        + `<td class="stat${tile.needs ? ' stat-need' : ''}" valign="top" style="width:${Math.floor(100 / b.tiles.length)}%;text-align:${side};`
        + `background:${tile.needs ? LIGHT.blush : LIGHT.tile};border:1px solid ${tile.needs ? LIGHT.blushLine : LIGHT.line};border-radius:14px;padding:16px 16px 14px;">`
        + `<div class="num ${tile.needs ? 'need' : 'ink'}" style="font:400 34px/38px ${SERIF};color:${tile.needs ? LIGHT.brand : LIGHT.ink};">${esc(tile.n)}</div>`
        + `<div class="lab ink" style="margin-top:6px;font:600 14px/19px ${SANS};color:${LIGHT.ink};">${esc(tile.label)}</div>`
        + (tile.sub ? `<div class="sub ink2" style="margin-top:2px;font:400 13px/18px ${SANS};color:${LIGHT.ink2};">${esc(tile.sub)}</div>` : '')
        + `</td>`).join('');
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 28px;"><tr>${cells}</tr></table>`;
    }
  }
}

/** The preview line a mail list shows under the subject: the lead, short. */
function preheaderOf(blocks: readonly LetterBlock[]): string {
  const first = blocks.find((b): b is Extract<LetterBlock, { k: 'lead' | 'p' }> => b.k === 'lead' || b.k === 'p');
  const s = (first?.text ?? '').replace(/\s+/g, ' ').trim();
  return s.length > 110 ? `${s.slice(0, 107)}…` : s;
}

const STYLE = `
body{margin:0;padding:0;-webkit-text-size-adjust:100%;}
@media (max-width:620px){
.wrap{padding:12px 8px 28px !important;}
.card{padding:28px 22px 26px !important;border-radius:18px !important;}
.h1{font-size:26px !important;line-height:32px !important;}
.stat{padding:12px 10px 11px !important;border-radius:12px !important;}
.gap{width:6px !important;}
.num{font-size:28px !important;line-height:32px !important;}
.lab{font-size:13px !important;line-height:17px !important;}
.sub{font-size:12px !important;line-height:16px !important;}
.btn{width:100% !important;}
.btn a{display:block !important;}
.code{font-size:34px !important;letter-spacing:8px !important;}
}
@media (prefers-color-scheme:dark){
.bg{background:${DARK.paper} !important;}
.card{background:${DARK.card} !important;border-color:${DARK.line} !important;}
.ink{color:${DARK.ink} !important;}
.ink2{color:${DARK.ink2} !important;}
.stat{background:${DARK.tile} !important;border-color:${DARK.tileLine} !important;}
.stat-need{background:${DARK.blush} !important;border-color:${DARK.blushLine} !important;}
.need{color:${DARK.brand} !important;}
.rule{border-color:${DARK.line} !important;}
.codebox{background:${DARK.blush} !important;border-color:${DARK.blushLine} !important;}
.code{color:${DARK.code} !important;}
a.link{color:${DARK.brand} !important;}
.seal{background:${LIGHT.tile} !important;}
}`;

/** The whole letter: an HTML document a mail client shows. */
export function renderLetter(l: Letter): string {
  const dir = dirOf(l.locale);
  const side = dir === 'rtl' ? 'right' : 'left';
  const away = dir === 'rtl' ? 'left' : 'right';
  const seal = l.sealUrl && safeUrl(l.sealUrl)
    ? `<span class="seal" style="display:inline-block;border-radius:6px;line-height:0;"><img src="${esc(l.sealUrl)}" width="32" height="32" alt="Nomi" style="display:block;border:0;width:32px;height:32px;"></span>`
    : `<span style="font:700 20px/24px ${SANS};color:${LIGHT.brand};letter-spacing:-0.3px;">nomi</span>`;
  const home = l.home ? safeUrl(l.home) : null;
  const homeHost = home ? home.replace(/^https?:\/\//i, '').replace(/\/.*$/, '') : null;
  const foot = homeHost
    ? `Nomi · <a class="link" href="${esc(home!)}" style="color:${LIGHT.ink2};text-decoration:underline;">${esc(homeHost)}</a>`
    : 'Nomi';
  const body = l.blocks.map((b) => block(b, side)).join('');
  const pre = preheaderOf(l.blocks);
  return `<!doctype html><html lang="${l.locale}" dir="${dir}"><head><meta charset="utf-8">`
    + `<meta name="viewport" content="width=device-width,initial-scale=1">`
    + `<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">`
    + `<title>${esc(l.title)}</title><style>${STYLE}</style></head>`
    + `<body class="bg" style="margin:0;padding:0;background:${LIGHT.paper};">`
    + (pre ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(pre)}</div>` : '')
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="bg" dir="${dir}" style="background:${LIGHT.paper};">`
    + `<tr><td align="center" class="wrap" style="padding:40px 16px 48px;">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">`
    + `<tr><td style="padding:0 6px 18px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>`
    + `<td style="vertical-align:middle;text-align:${side};">${seal}</td>`
    + `<td class="ink2" style="vertical-align:middle;text-align:${away};font:500 13px/18px ${SANS};color:${LIGHT.ink2};">${esc(l.kicker ?? '')}</td>`
    + `</tr></table></td></tr>`
    + `<tr><td class="card" style="background:${LIGHT.card};border:1px solid ${LIGHT.line};border-radius:20px;padding:40px 40px 36px;text-align:${side};">`
    + `<h1 class="h1 ink" style="margin:0 0 12px;font:400 30px/36px ${SERIF};color:${LIGHT.ink};">${esc(l.title)}</h1>`
    + body
    + `</td></tr>`
    + `<tr><td class="ink2" style="padding:22px 10px 0;font:400 12px/18px ${SANS};color:${LIGHT.ink2};text-align:center;">${foot}</td></tr>`
    + `</table></td></tr></table></body></html>`;
}

// ── The letters with a shape of their own ────────────────────────────────

/** The sign-in code: its heading, the code large, and the mail's own words after their first sentence. */
export function codeLetterBlocks(code: string, text: string): LetterBlock[] {
  const rest = text.replace(/\r\n/g, '\n').split(/\n{2,}/).slice(1).map((p) => p.trim()).filter(Boolean);
  return [{ k: 'code', code }, ...rest.map((p, i): LetterBlock => ({ k: i === 0 ? 'p' : 'fine', text: p }))];
}

export const codeLetterTitle = (locale: Locale): string => t(locale, 'mail.code.title');

/**
 * The morning summary: the greeting as its lead, the counts as tiles (what waits for the owner in magenta), then
 * the mail's links. Counts, never names.
 */
export function morningLetterBlocks(locale: Locale, f: {
  readonly greeting: string;
  readonly waiting: number; readonly quiet: number; readonly sold: { readonly n: number; readonly totals: readonly string[] };
  readonly links: string;
}): LetterBlock[] {
  const tiles: LetterTile[] = [
    { n: String(f.waiting), label: t(locale, 'mail.tile.waiting'), needs: f.waiting > 0 },
    { n: String(f.quiet), label: t(locale, 'mail.tile.quiet') },
    { n: String(f.sold.n), label: t(locale, 'mail.tile.sold'), ...(f.sold.totals.length ? { sub: f.sold.totals.join(' · ') } : {}) },
  ];
  const links = letterFromText(locale, f.links).map((b): LetterBlock => (b.k === 'lead' || b.k === 'p' ? { k: 'fine', text: b.text } : b));
  return [{ k: 'lead', text: f.greeting }, { k: 'tiles', tiles }, ...links];
}
