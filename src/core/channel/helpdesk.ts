export const HELPDESK_MAX = 254;
const ADDRESS = /^[^@\s<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/;

/** The owner's field: one address, lower-cased; '' = none; anything else is refused. */
export function readHelpdeskAddress(raw: unknown): { readonly ok: true; readonly address: string | null } | { readonly ok: false } {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (v === '') return { ok: true, address: null };
  if (v.length > HELPDESK_MAX || !ADDRESS.test(v)) return { ok: false };
  return { ok: true, address: v };
}

export const domainOf = (address: string): string => address.slice(address.lastIndexOf('@') + 1).toLowerCase();

/** The reply came from the helpdesk's own domain (Zendesk answers from support@<shop>.zendesk.com, a mailbox from itself). */
export function fromHelpdesk(sender: string, helpdesk: string): boolean {
  return sender.includes('@') && domainOf(sender) === domainOf(helpdesk);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const REF = /\[#ws-([0-9a-f]{32})\.([0-9a-f]{16})\]/;

/** The reference a subject carries: the conversation, unhyphenated, and its signature. */
export function helpdeskRef(conversationId: string, sign: (conversationId: string) => string): string {
  if (!UUID.test(conversationId)) throw new Error('helpdeskRef: not a conversation id');
  return `[#ws-${conversationId.replace(/-/g, '')}.${sign(conversationId).slice(0, 16)}]`;
}

/** The conversation a subject names, only when its signature is good; else null. Compared whole, in constant shape. */
export function readHelpdeskRef(subject: string, sign: (conversationId: string) => string): string | null {
  const m = REF.exec(subject);
  if (!m) return null;
  const h = m[1]!;
  const id = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  const want = sign(id).slice(0, 16);
  let diff = want.length ^ m[2]!.length;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ (m[2]!.charCodeAt(i) || 0);
  return diff === 0 ? id : null;
}

/** The first line of the mail out: a helpdesk keeps the reply above it, and everything from it down is cut off. */
export const REPLY_ABOVE = '-- Reply above this line: your reply is shown to the customer in the website chat. --';

/** The reply's own words: what stands above the quoted mail. */
export function helpdeskReplyText(text: string): string {
  const out: string[] = [];
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    const l = line.trim();
    if (l === REPLY_ABOVE || l.startsWith('-- Reply above this line')) break;
    if (l.startsWith('>')) break;
    if (/^on\b.{0,200}\bwrote:$/i.test(l)) break;
    if (/^-{2,}\s*original message\s*-{2,}$/i.test(l)) break;
    if (/^#{2}-.*-#{2}$/.test(l)) break;
    if (/^from:\s.+@/i.test(l) && out.length > 0) break;
    out.push(line);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export type HelpdeskLine = { readonly from: 'customer' | 'shop'; readonly text: string };

export type HelpdeskWords = {
  readonly subject: (customer: string) => string;
  readonly lead: (shop: string) => string;
  readonly brief: string;
  readonly conversation: string;
  readonly customer: string;
};

/** The mail out: the marker, a lead, the brief's lines, the conversation; the reference closes the subject. */
export function helpdeskMail(w: HelpdeskWords, input: {
  readonly ref: string; readonly customer: string; readonly shop: string;
  readonly brief: readonly string[]; readonly lines: readonly HelpdeskLine[];
}): { readonly subject: string; readonly text: string } {
  const body = [
    REPLY_ABOVE, '',
    w.lead(input.shop), '',
    ...(input.brief.length ? [w.brief, ...input.brief.map((x) => `· ${x}`), ''] : []),
    w.conversation,
    ...input.lines.flatMap((x) => [`${x.from === 'customer' ? w.customer : input.shop}:`, x.text.trim(), '']),
  ];
  const subject = `${w.subject(input.customer)} ${input.ref}`.replace(/[\r\n]+/g, ' ');
  return { subject, text: body.join('\n').trimEnd() };
}
