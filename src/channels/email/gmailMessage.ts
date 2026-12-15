/**
 * E1 — one Gmail message, as the API returns it, read into what a turn needs.
 *
 * Gmail hands back a tree of MIME parts with base64url bodies and a list of
 * headers. This takes the first `text/plain` part it finds — or the HTML with
 * its tags stripped when there is none — and the six headers that matter. It
 * is deliberately plain: a mail that cannot be read this way is skipped and
 * named in the log, never guessed at.
 *
 * Pure over its input. No I/O.
 */

export type GmailPart = {
  readonly mimeType?: string;
  readonly headers?: readonly { readonly name?: string; readonly value?: string }[];
  readonly body?: { readonly data?: string; readonly size?: number };
  readonly parts?: readonly GmailPart[];
};

export type GmailMessage = {
  readonly id?: string;
  readonly threadId?: string;
  readonly internalDate?: string;
  readonly labelIds?: readonly string[];
  readonly payload?: GmailPart;
};

export type ReadMail = {
  /** Gmail's own id, and the RFC Message-ID the rest of the product keys on. */
  readonly gmailId: string;
  readonly messageId: string;
  readonly from: string;
  readonly fromName: string | null;
  readonly subject: string;
  readonly text: string;
  readonly receivedAt: Date;
  readonly inReplyTo: string | null;
  /** A machine wrote it: a bounce, a vacation notice, a list. Never answered. */
  readonly automatic: boolean;
  /** R1 — every Authentication-Results header, topmost first: the receiving server's verdict on the sender. */
  readonly authResults: readonly string[];
};

const header = (p: GmailPart | undefined, name: string): string | null => {
  const h = p?.headers?.find((x) => (x.name ?? '').toLowerCase() === name.toLowerCase());
  return h?.value?.trim() || null;
};

/**
 * Did a MACHINE write this?
 *
 * Found the hour reading went live: she answered Google's own "Welcome to
 * Google Workspace" mail. Its sender is `workspace-noreply@google.com` — which
 * the first version missed, because it looked for "noreply" at the START of the
 * address — and it carries no `Auto-Submitted` and no `Precedence`, only the
 * unsubscribe header every bulk sender puts on. So: the word anywhere in the
 * name, and the headers that mean "sent to a list", not only "sent by a robot".
 *
 * A false positive costs a buyer an answer, so each rule is one a person would
 * not trip: nobody writing to a supplier by hand has "noreply" in their address
 * or an unsubscribe link in their mail.
 */
export function wroteByMachine(p: GmailPart | undefined, address: string): boolean {
  const auto = header(p, 'Auto-Submitted');
  const precedence = header(p, 'Precedence')?.toLowerCase() ?? '';
  const local = address.slice(0, address.indexOf('@'));
  return (auto !== null && auto.toLowerCase() !== 'no')
    || precedence === 'bulk' || precedence === 'list' || precedence === 'junk'
    // Sent to a list, by anyone who honours the rules for sending to lists.
    || header(p, 'List-Id') !== null
    || header(p, 'List-Unsubscribe') !== null
    || header(p, 'Feedback-ID') !== null
    || header(p, 'X-Auto-Response-Suppress') !== null
    // …and the address itself, wherever the word sits in it.
    || /no[-_.]?reply|do[-_.]?not[-_.]?reply|mailer[-_.]?daemon|postmaster|^bounces?[-_.+]?/i.test(local);
}

const decode = (data: string | undefined): string =>
  data ? Buffer.from(data.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8') : '';

/** The first part of the given type, depth first — the way a mail client picks the body. */
function firstPart(p: GmailPart | undefined, mime: string): GmailPart | null {
  if (!p) return null;
  if ((p.mimeType ?? '').toLowerCase() === mime && p.body?.data) return p;
  for (const child of p.parts ?? []) {
    const hit = firstPart(child, mime);
    if (hit) return hit;
  }
  return null;
}

/** The HTML read of one message. What is kept is MAX_MAIL_CHARS; a page of markup round it needs no more than this. */
const MAX_HTML_CHARS = 1_000_000;

/**
 * An HTML body as text. A stranger writes it, so every step is linear in its length: the parts are cut by `split`, a
 * tag ends at the next `<` or `>`, and runs of space are made one before anything looks for a line's end. The patterns
 * it had took the square of the length, and 80,000 spaces held the process for seconds (tests/parity/hostile-text.test.ts).
 */
export function stripHtml(html: string): string {
  return withoutElement(withoutElement(html.slice(0, MAX_HTML_CHARS), 'style'), 'script')
    .replace(/<br\s{0,9}\/?>|<\/p>|<\/div>|<\/li>|<\/tr>/gi, '\n')
    .replace(/<[^<>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/ \n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** The text with each `<name …>…</name>` made one space; one never closed is left for the tags' own step. */
function withoutElement(html: string, name: 'style' | 'script'): string {
  const open = new RegExp(`<${name}`, 'gi');
  const close = new RegExp(`</${name}>`, 'gi');
  let out = '';
  let from = 0;
  for (;;) {
    open.lastIndex = from;
    const start = open.exec(html);
    if (start) close.lastIndex = start.index;
    const end = start ? close.exec(html) : null;
    if (!start || !end) return out + html.slice(from);
    out += `${html.slice(from, start.index)} `;
    from = end.index + end[0].length;
  }
}

/** "Ahmed <ahmed@x.com>" → the address, lower-cased, and the name if any. */
export function parseAddress(raw: string | null): { readonly address: string; readonly name: string | null } | null {
  if (!raw) return null;
  // A stranger writes this header. The address is what stands between the last `<` and a `>` at the end; the name is
  // what stands before it. One pattern for both took the cube of its length: 5,000 spaces held the process a minute.
  const line = raw.slice(0, 1_000).trim();
  const open = line.endsWith('>') ? line.lastIndexOf('<') : -1;
  if (open > 0 && line.slice(0, open).includes('<')) return null;   // two addresses: which one wrote cannot be told
  const address = (open >= 0 ? line.slice(open + 1, -1) : line).trim().toLowerCase();
  if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return null;
  const name = (open > 0 ? line.slice(0, open).trim().replace(/^"|"$/g, '').trim() : '') || null;
  return { address, name };
}

export const MAX_MAIL_CHARS = 20_000;

export function readGmailMessage(m: GmailMessage): ReadMail | { readonly skipped: string } {
  const p = m.payload;
  if (!m.id || !p) return { skipped: 'no payload' };
  const from = parseAddress(header(p, 'From'));
  if (!from) return { skipped: 'no sender address' };
  const messageId = header(p, 'Message-ID')?.replace(/^<|>$/g, '') ?? `gmail:${m.id}`;
  const plain = firstPart(p, 'text/plain');
  const html = plain ? null : firstPart(p, 'text/html');
  const text = (plain ? decode(plain.body?.data) : html ? stripHtml(decode(html.body?.data)) : '').trim().slice(0, MAX_MAIL_CHARS);
  if (!text) return { skipped: 'no readable text' };
  const automatic = wroteByMachine(p, from.address);
  const when = m.internalDate ? new Date(Number(m.internalDate)) : new Date(header(p, 'Date') ?? Date.now());
  return {
    gmailId: m.id, messageId, from: from.address, fromName: from.name,
    subject: (header(p, 'Subject') ?? '').slice(0, 300), text,
    receivedAt: Number.isFinite(when.getTime()) ? when : new Date(),
    inReplyTo: header(p, 'In-Reply-To')?.replace(/^<|>$/g, '') ?? null,
    automatic,
    authResults: (p.headers ?? []).filter((x) => (x.name ?? '').toLowerCase() === 'authentication-results').map((x) => x.value ?? ''),
  };
}
