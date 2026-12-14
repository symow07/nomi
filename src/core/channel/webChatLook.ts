/**
 * Rule 173 — THE CHAT ON THE BUSINESS'S OWN WEBSITE: how it looks and where it may appear, as plain values.
 *
 * The owner's decisions (2026-12-12): the window is black unless the owner picks a colour; it carries the shop's own
 * name and logo; Nomi's mark, in black, is on the button only; nothing the customer reads says "Nomi".
 * Pure: no query, no page. The table is 0278 (`web_chat_look`); the page and the button read these values.
 */

import { readHelpdeskAddress } from './helpdesk.js';

export type Corner = 'right' | 'left';
export type Platform = 'shopify' | 'wordpress' | 'wix' | 'squarespace' | 'webflow' | 'other';
export const PLATFORMS: readonly Platform[] = ['shopify', 'wordpress', 'wix', 'squarespace', 'webflow', 'other'];

export type WebChatLook = {
  /** null = black, the default. */
  readonly tone: string | null;
  /** null = the catalogue's first line. */
  readonly greeting: string | null;
  readonly questions: readonly string[];
  readonly corner: Corner;
  /** Seconds on a page before the hello note; null = never. */
  readonly helloAfter: number | null;
  readonly siteUrl: string | null;
  readonly siteHosts: readonly string[];
  readonly platform: Platform | null;
  readonly checkedAt: Date | null;
  readonly checkFound: boolean | null;
  /** Rule 182 (0284) — the address the shop's outside helpdesk takes tickets at; null = hand-offs stay in the Inbox. */
  readonly helpdesk: string | null;
};

export const DEFAULT_LOOK: WebChatLook = {
  tone: null, greeting: null, questions: [], corner: 'right', helloAfter: 20,
  siteUrl: null, siteHosts: [], platform: null, checkedAt: null, checkFound: null, helpdesk: null,
};

export const GREETING_MAX = 200;
export const QUESTION_MAX = 60;
export const QUESTIONS_MAX = 3;
export const HELLO_CHOICES: readonly (number | null)[] = [null, 10, 20, 45];

/** A colour as the owner picked it: `#rrggbb`, lower case; anything else is no colour (black). */
export function readTone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(v) ? v : null;
}

/** White or black words on a colour: whichever reads better (WCAG relative luminance). */
export function inkOn(tone: string): 'light' | 'dark' {
  const c = [1, 3, 5].map((i) => parseInt(tone.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  // Contrast against white is (1.05)/(lum+0.05); against black (lum+0.05)/0.05. Pick the larger.
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.05 ? 'light' : 'dark';
}

/** One line of text as typed: trimmed, inner runs of space made one, cut nowhere (too long is refused, not cut). */
const oneLine = (raw: unknown): string => (typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim() : '');

export type LookRefusal = 'greetingTooLong' | 'questionTooLong' | 'siteNotAddress' | 'helpdeskNotAddress';

/**
 * The look from the owner's form. Too long or not an address is refused (said at its field), never cut.
 * The site's address is read as https; the hosts it allows are its own name, with and without "www.".
 */
export function readLookForm(body: Readonly<Record<string, unknown>>): { readonly ok: true; readonly look: Omit<WebChatLook, 'platform' | 'checkedAt' | 'checkFound'> } | { readonly ok: false; readonly why: LookRefusal } {
  const greeting = oneLine(body['greeting']);
  if (greeting.length > GREETING_MAX) return { ok: false, why: 'greetingTooLong' };
  const questions: string[] = [];
  for (let i = 0; i < QUESTIONS_MAX; i++) {
    const q = oneLine(body[`q${i}`]);
    if (q.length > QUESTION_MAX) return { ok: false, why: 'questionTooLong' };
    if (q && !questions.includes(q)) questions.push(q);
  }
  const siteRaw = oneLine(body['site']);
  const site = siteRaw ? readSiteAddress(siteRaw) : null;
  if (siteRaw && !site) return { ok: false, why: 'siteNotAddress' };
  const helpdesk = readHelpdeskAddress(body['helpdesk']);
  if (!helpdesk.ok) return { ok: false, why: 'helpdeskNotAddress' };
  const hello = typeof body['hello'] === 'string' && /^\d{1,3}$/.test(body['hello']) ? Number(body['hello']) : null;
  return {
    ok: true,
    look: {
      tone: body['toneChoice'] === 'own' ? readTone(body['tone']) : null,
      greeting: greeting || null,
      questions,
      corner: body['corner'] === 'left' ? 'left' : 'right',
      helloAfter: HELLO_CHOICES.includes(hello) ? hello : null,
      siteUrl: site?.url ?? null,
      siteHosts: site?.hosts ?? [],
      helpdesk: helpdesk.address,
    },
  };
}

/**
 * A site's address as typed ("myshop.com", "https://www.myshop.com/") read as an https origin, and the host names the
 * button may appear on. A name only: no address on a private network, no port, no user or password.
 */
export function readSiteAddress(raw: string): { readonly url: string; readonly hosts: readonly string[] } | null {
  let v = raw.trim();
  if (!v || v.length > 300 || /\s/.test(v)) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = `https://${v}`;
  let u: URL;
  try { u = new URL(v); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!/^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)) return null;
  if (/^(localhost|.*\.local|.*\.internal|.*\.lan)$/.test(host)) return null;
  const bare = host.startsWith('www.') ? host.slice(4) : host;
  return { url: `https://${host}`, hosts: [bare, `www.${bare}`] };
}

/**
 * What a site's home page is built with, read from its own markup; and whether the chat's line is on it. Read from
 * the page's words only: nothing is run.
 */
export function readSitePage(html: string, key: string): { readonly platform: Platform; readonly found: boolean } {
  const h = html.toLowerCase();
  const platform: Platform =
    /cdn\.shopify\.com|shopify\.theme|myshopify\.com/.test(h) ? 'shopify'
    : /wp-content\/|wp-includes\/|name="generator" content="wordpress/.test(h) ? 'wordpress'
    : /static\.wixstatic\.com|wix\.com|x-wix-/.test(h) ? 'wix'
    : /squarespace\.com|static1\.squarespace|squarespace-cdn/.test(h) ? 'squarespace'
    : /webflow\.com|data-wf-site|website-files\.com/.test(h) ? 'webflow'
    : 'other';
  return { platform, found: html.includes(`/chat/${key}/widget.js`) };
}

