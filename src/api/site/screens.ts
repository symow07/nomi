import { markDetail, copilotMark } from '../../core/owner/brand.js';
import { esc, NAV_ICON } from '../web/layout.js';
import { railIcon, solarSvg, type SolarName } from '../web/icons.js';
import { brandSvg } from '../web/brandLogos.js';

/**
 * THE SCREEN OF NOMI (the owner, 2026-12-04: "the screen that shows the screen of nomi so the users saw what is going
 * on inside, like a small demo"). Each is the app's own look rebuilt in the page at its real size. Never a picture of
 * the app, so it is sharp at any width and never enlarged; no device, no cursor (the owner's rules, 2026-11-30 and
 * 2026-12-01).
 *
 * TODAY'S APP (rule 171; the owner, 2026-12-12: "because the UI has evolved a lot … use this version of UI for the
 * public website"). The screens are drawn as the app is now, with the app's own drawings: the rail of icons only with
 * the mark at its head and Copilot's character at its foot (the rail's `railIcon`, `NAV_ICON`), the page on the
 * paper inside the blush edge, the channels' own logos (`brandSvg`), Nomi as its character (`copilotMark`) with
 * "Nomi drafted" over a draft, No reply needed, Hand to me and Send under it, the conversation's head with its two
 * facts and Snooze and Done, the Settings window for Reply permissions, Books' own sidebar and its invoices, and Today's
 * deck. Its type is the app's: Noto Sans for what the product says (`NS`), the serif for Today's and the deck's figures.
 *
 * HOW IT PLAYS. The markup is the scene's LAST frame: that is what a reader sees with scripts off or with reduced
 * motion. The site's one script (`siteScript.ts`) plays it as a loop of `data-loop` seconds, from the marks on its
 * parts: `data-in` (arrives at that second and stays), `data-out` (there until that second), `data-grow` (a row that
 * opens at that second), `data-tap` (a tap's ring at that second) and `data-on` (shown between pairs of seconds; the
 * still frame shows it only when it carries the class `z`). It pauses while off the screen.
 *
 * WHAT IT SHOWS. The demo shop, Halden Studio, its products and its customers (`tools/site-demo.ts`), with the page's
 * one example sale: Emma's $50 asked, $56 lowest, $63 offered, $126 for two. Every label is the app's own wording.
 */

type Rail = 'home' | 'inbox' | 'customers' | 'products' | 'books' | 'reports' | 'search' | 'alerts' | 'ask' | null;
const RAIL_TOP: readonly Rail[] = ['home', 'inbox', 'customers', 'products', 'books', 'reports'];
const RAIL_FOOT: readonly Rail[] = ['search', 'alerts'];

/** The channels a customer writes on in these scenes, each drawn as the app draws it. */
type Ch = 'instagram' | 'whatsapp' | 'messenger' | 'telegram' | 'tiktok' | 'email';
const CH_NAME: Readonly<Record<Ch, string>> = { instagram: 'Instagram', whatsapp: 'WhatsApp', messenger: 'Messenger', telegram: 'Telegram', tiktok: 'TikTok', email: 'E‑mail' };
/** Each Instagram logo names its own gradient: a phone hides some parts, and a paint that points at a hidden
 * drawing's gradient draws nothing. The name is the screen's and a count that starts again with each screen, so a
 * page reads the same each time it is drawn. */
let logoScene = '';
let logoKey = 0;
const scene = (name: string): void => { logoScene = name; logoKey = 0; };
const logo = (ch: Ch, size = 14): string =>
  ch === 'email' ? solarSvg('a-lg', 'letter', size) : brandSvg('a-lg', ch, size, `-${logoScene}${++logoKey}`);

const ic = (name: SolarName, size = 18): string => solarSvg('a-ic', name, size);
const nomi = (size: 14 | 16 | 18 | 20 | 24 | 28 = 16): string => copilotMark(size, 'a-cm');

/** The window: the rail on the left (hidden on a phone, as the app hides it), then the page on its paper. */
function win(o: { readonly on: Rail; readonly loop: number | null; readonly label: string; readonly cls: string; readonly body: string; readonly dot?: boolean }): string {
  const item = (r: Rail): string => `<li${r === o.on ? ' class="on"' : ''}>${r === 'ask' ? nomi(24) : railIcon(NAV_ICON[r!]!)}${r === 'inbox' && o.dot ? '<em></em>' : ''}</li>`;
  return `<figure class="app ${o.cls}"${o.loop ? ` data-loop="${o.loop}"` : ''} role="img" aria-label="${esc(o.label)}"><div class="a-in" aria-hidden="true">
<div class="a-rail"><span class="a-mk">${markDetail(32, null)}</span><ul>${RAIL_TOP.map(item).join('')}</ul><ul class="a-r2">${[...RAIL_FOOT, 'ask' as Rail].map(item).join('')}</ul><span class="a-me">M</span></div>
<div class="a-page">${o.body}</div></div></figure>`;
}

const face = (n: string, ch?: Ch): string => `<span class="a-face">${esc(n.slice(0, 1))}${ch ? `<i>${logo(ch, 10)}</i>` : ''}</span>`;
const writing = (on: string): string => `<p class="a-dots" data-on="${on}"><i></i><i></i><i></i></p>`;
/** An invoice's number as Books writes it (`invoiceKey`): F-<year>-0004. Emma's is the fourth of the year. */
const inv = (n: number): string => `F-${new Date().getUTCFullYear()}-${String(n).padStart(4, '0')}`;
const ring = (at: number): string => `<span class="a-ring" data-tap="${at}"></span>`;
/** A part of a conversation that arrives at `at` and takes its room only then, so the screen never holds space for what
 * has not happened yet. */
const grow = (at: string, inner: string): string => `<div class="a-gw" data-grow="${at}">${inner}</div>`;
const day = (d = 'Today'): string => `<p class="a-day"><span>${d}</span></p>`;
/** A customer's message, with its time: grey, on the left, their initial beside it. */
const them = (who: string, text: string, time: string, at = ''): string =>
  `<div class="a-them"${at ? ` data-grow="${at}"` : ''}><span class="a-ini">${esc(who.slice(0, 1))}</span><p class="a-msg">${esc(text)}<small>${time}</small></p></div>`;
/** What left for them, Nomi's character beside it: blush, on the right. */
const sent = (text: string, time: string, at = '', lang = ''): string =>
  `<div class="a-out"${at ? ` data-grow="${at}"` : ''}><p class="a-msg2"${lang ? ` lang="${lang}"` : ''}>${esc(text)}<small>${time} · Sent</small></p>${nomi(20)}</div>`;

/** The conversation's head: the face with its channel, the name, its two facts, then Snooze, Done and the menu. */
const head = (who: string, ch: Ch, facts: readonly string[], order?: string): string =>
  `<div class="a-hd">${face(who, ch)}<div class="a-hn"><b>${esc(who)}</b>${order ? `<span class="a-oc"><i></i>${esc(order)}</span>` : ''}<span class="a-facts">${facts.map((f, i) => `<span>${ic(i === 0 ? 'map-point' : 'clock-circle', 13)}${esc(f)}</span>`).join('')}</span></div>
<span class="a-hb"><span class="a-pill">${ic('clock-circle', 15)}Snooze</span><span class="a-pill a-blk">${ic('check-circle', 15)}Done</span><span class="a-more">···</span></span></div>`;

/** A row of the list beside a conversation, as the Inbox draws it. */
const row = (o: { who: string; ch: Ch; last: string; when: string; waits?: boolean; on?: boolean; at?: string }): string =>
  `<li class="a-row${o.on ? ' on' : ''}"${o.at ?? ''}>${o.waits ? '<i class="a-wd"></i>' : ''}${face(o.who)}<span class="a-who"><b>${logo(o.ch)}${esc(o.who)}</b><span class="a-ln"><span>${esc(o.last)}</span><small>${esc(o.when)}</small></span><span class="a-tagn">${nomi(14)}Nomi</span></span></li>`;

/** The draft card: "Nomi drafted" over the reply, then No reply needed, Hand to me and Send. */
const draft = (o: { ch: Ch; text: string; at: string; out?: string; tap?: number; lang?: string; extra?: string }): string =>
  `${o.out ? `<div data-out="${o.out}" data-shut>` : ''}<div class="a-gw" data-grow="${o.at}"><div class="a-card"><p class="a-by"><span class="a-tag">${nomi(14)}Nomi drafted</span><span class="a-via">· ${CH_NAME[o.ch]}</span></p>
<p class="a-text"${o.lang ? ` lang="${o.lang}"` : ''}>${esc(o.text)}</p>${o.extra ?? ''}
<p class="a-acts"><span class="a-btn2">No reply needed</span><span class="a-sp"></span><span class="a-btn2">Hand to me</span><span class="a-btn"><i></i>Send${o.tap ? ring(o.tap) : ''}</span></p></div></div>${o.out ? '</div>' : ''}`;

/** The example sale's figures. */
const S = { asked: 50, lowest: 56, offered: 63, list: 70, total: 126 } as const;

/** Home: one sale, from the message to the order, on the Inbox. Sixteen seconds. `inFilm`: the loop is the film's around
 * it (Home's steps under the screen play on the same clock), so the screen carries none of its own. */
export function screenSale(inFilm = false): string {
  scene('sa');
  const list = `<div class="a-list"><p class="a-lh"><b>Inbox</b>${ic('magnifier', 17)}</p><p class="a-sel">Everyone · 13 ${ic('alt-arrow-down', 13)}</p>
<ul class="a-rows">${row({ who: 'Emma Clarke', ch: 'instagram', last: `I’d like two. Could you do $${S.asked} each?`, when: 'Waiting 1 min', waits: true, on: true, at: ' data-grow="0.6"' })}
${row({ who: 'Layla Haddad', ch: 'whatsapp', last: 'Hello, which colours does the merino cardigan come in?', when: 'Waiting 28 min', waits: true })}
${row({ who: 'Daniel Okafor', ch: 'instagram', last: 'Nomi: Hi Daniel, we do. Delivery to Lagos…', when: '08:18' })}
${row({ who: 'Mia Becker', ch: 'tiktok', last: 'Nomi: Hi Mia! Yes, the wrap dress…', when: '07:58' })}
${row({ who: 'Chloe Tan', ch: 'instagram', last: 'Nomi: It can. A gentle 30° wash…', when: '07:23' })}</ul></div>`;
  const convo = `<div class="a-conv">${head('Emma Clarke', 'instagram', ['United Kingdom', '23 hr left to reply'])}
<div class="a-thread">${day()}
${them('Emma', `I’d like two. Could you do $${S.asked} each?`, '16:44', '1.4')}
${writing('2.4 3.8')}
${draft({ ch: 'instagram', at: '3.9', out: '6.9', tap: 6.3, text: `I can’t go as low as $${S.asked}, but for two I can do $${S.offered} each, so $${S.total} for both. Does that work for you?`,
    extra: `<p class="a-check" data-in="4.8">Every figure has a source: $${S.offered} is above your lowest, $${S.lowest}.</p>` })}
${sent(`I can’t go as low as $${S.asked}, but for two I can do $${S.offered} each, so $${S.total} for both. Does that work for you?`, '16:45', '6.9')}
${them('Emma', 'Perfect, two please!', '16:47', '8.8')}
<div data-out="12.9" data-shut><div class="a-gw" data-grow="10.2"><div class="a-card a-order"><p class="a-by"><b>They said yes to this order</b></p>
<p class="a-line"><span>Linen shirt, sand</span><span>2 × $${S.offered}.00</span></p><p class="a-line a-tot"><span>Total</span><b>$${S.total}.00</b></p>
<p class="a-acts"><span class="a-sp"></span><span class="a-btn2">Hand to me</span><span class="a-btn">Confirm the order${ring(12.3)}</span></p></div></div></div>
<div class="a-gw a-gc" data-grow="12.9"><div class="a-chip"><p>Order HS-1049 · Confirmed · $${S.total}.00 <span>Open the order ›</span></p><p class="a-sub" data-in="13.4">Invoice ${inv(4)} · Draft · $${S.total}.00 <span>Open the invoice ›</span></p></div></div>
</div></div>`;
  return win({ on: 'inbox', loop: inFilm ? null : 16, dot: true, cls: 'a-sale', label: `Nomi's Inbox. Emma asks on Instagram for two linen shirts at $${S.asked} each. Nomi drafts a reply for the owner: $${S.offered} each, $${S.total} for both, every figure from the owner's prices and above the lowest, $${S.lowest}. The owner taps Send, Emma says yes, and the order waits for the owner's tap. Confirmed, its invoice is drafted in Books, made out to Emma.`, body: list + convo });
}

/** Inbox: messages from every channel land in one list; who needs you comes first. Fourteen seconds. */
export function screenInbox(): string {
  scene('in');
  const r = (who: string, ch: Ch, tag: string, last: string, stage: string, when: string, at = '', extra = ''): string =>
    `<li class="a-irow"${at}><i class="a-wd"></i>${face(who)}<span class="a-who"><b>${logo(ch)}${esc(who)}</b><span class="a-ln"><em>${esc(tag)}</em><span>${esc(last)}</span></span><span class="a-tagn">${nomi(14)}Nomi</span></span><span class="a-stg">${esc(stage)}</span><span class="a-wt">${extra || esc(when)}</span></li>`;
  const view = (name: SolarName, label: string, n: string, on = false, at = ''): string =>
    `<li${on ? ' class="on"' : ''}>${ic(name, 17)}<span>${label}</span><small${at}>${n}</small></li>`;
  const chips = (['whatsapp', 'instagram', 'messenger', 'email', 'telegram', 'tiktok'] as const).map((c) => `<span>${logo(c, 13)}${CH_NAME[c]}</span>`).join('');
  const body = `<div class="a-pg"><p class="a-ph"><b>Inbox</b><span class="a-badge">Replies wait for you</span></p>
<div class="a-ib"><div class="a-views"><p class="a-vh">Views</p><ul>${view('bell', 'Needs you', '3', true)}${view('history', 'Gone quiet', '1')}${view('chat-round-dots', 'With your assistant', '5')}${view('inbox', 'Everyone', '9')}</ul></div>
<div class="a-box"><p class="a-srch">${ic('magnifier', 15)}Search customers</p><p class="a-chips"><span class="on">All channels</span>${chips}</p>
<ul>${r('Noor Khatib', 'instagram', 'Asked for a person', 'Can I talk to a person?', 'Asked', 'Waiting 2 min', ' data-grow="1"')}
${r('Layla Haddad', 'whatsapp', 'Reply to review', 'Voice note, 0:14 · Is the cardigan warm enough?', 'Asked', 'Waiting 12 min', ' data-grow="4"')}
${r('Daniel Okafor', 'email', 'Reply to review', 'How much for the silk scarf?', 'Price given', 'Waiting 27 min', ' data-grow="7"')}
${r('Chloe Tan', 'instagram', 'Reply to review', 'Is the linen shirt in sand?', 'Asked', 'Waiting 40 min', '', '<span class="a-swap"><span data-out="10.4">Waiting 40 min</span><span class="a-snz" data-in="10.4">Snoozed until Monday</span></span>')}</ul>
<p class="a-note" data-in="11.6"><b>Note from Sam</b> Layla prefers WhatsApp, not calls.</p></div></div></div>`;
  return win({ on: 'inbox', loop: 14, dot: true, cls: 'a-inbox', label: 'Nomi\'s Inbox. Three messages arrive from Instagram, WhatsApp and e-mail and go to the top of "Needs you": Noor asked for a person, and two replies wait for the owner\'s review, each drafted by Nomi. A conversation is snoozed until Monday, and a team note is added.', body });
}

/** Replies: where a reply comes from: the product, the price rules, the customer's own language. Fourteen seconds. */
export function screenReply(): string {
  scene('re');
  const reasons = `<div class="a-why"><p class="a-wh">${ic('alt-arrow-down', 12)}How Nomi read this</p>
<p><span>Understood as</span><b>a question</b></p><p><span>Linen shirt</span><b>one of your product names</b></p><p><span>Sizes S to XL, sand</span><b>your product’s own notes</b></p><p class="a-ok">${ic('check-circle', 14)}Every figure has a source</p></div>`;
  const body = `<div class="a-conv a-solo">${head('Chloe Tan', 'instagram', ['Malaysia', '21 hr left to reply'])}
<div class="a-thread">${day()}
${them('Chloe', 'Is the linen shirt in sand? And which sizes?', '07:20', '0.8')}
${writing('1.8 3.4')}
${draft({ ch: 'instagram', at: '3.5', out: '7', tap: 6.4, text: 'Yes, I have the linen shirt in sand, in sizes S to XL. Would you like one?', extra: grow('4.2', reasons) })}
${sent('Yes, I have the linen shirt in sand, in sizes S to XL. Would you like one?', '07:21', '7')}
${them('Chloe', '这件有大码吗？', '07:24', '8.2')}
${writing('9 10.4')}
${draft({ ch: 'instagram', at: '10.5', lang: 'zh', text: '有的，这款亚麻衬衫有 XL 码。' })}
</div></div>`;
  return win({ on: 'inbox', loop: 14, cls: 'a-reply', label: 'A conversation in Nomi. Chloe asks whether the linen shirt comes in sand and in which sizes. Nomi drafts the reply from the product, sand in sizes S to XL, and shows how it read the question: a question, one of the owner\'s product names, every figure with a source. The owner taps Send. A second question in Chinese is drafted in Chinese.', body });
}

/** You decide: the setting moves, and each kind of message changes with it. Fifteen seconds. */
export function screenControl(): string {
  scene('co');
  // `data-on` takes pairs of seconds; `z` marks what the still frame shows (the loop ends where it began).
  const st = (w: string, g: string, gFrom: string): string =>
    `<span class="a-swap"><span class="a-w z" data-on="0 ${gFrom} 11.6 15">${w}</span><span class="a-g" data-on="${gFrom} 11.6">${g}</span></span>`;
  const nav = (name: SolarName, label: string, on = false): string => `<li${on ? ' class="on"' : ''}>${ic(name, 17)}${label}</li>`;
  const body = `<div class="a-dim"><div class="a-win"><div class="a-sn"><p class="a-snh">Settings</p><p class="a-sng">Assistant</p><ul>${nav('checklist', 'Going live')}${nav('tuning-2', 'Reply permissions', true)}${nav('list', 'Identity and tone')}${nav('flag', 'Activity')}</ul><p class="a-sng">Teach</p><ul>${nav('notebook-minimalistic', 'Knowledge')}${nav('stars-minimalistic', 'What Nomi knows')}${nav('hand-money', 'How you sell')}</ul></div>
<div class="a-set2"><p class="a-x">${ic('close', 16)}</p><p class="a-sh">Reply permissions</p><p class="a-ssub">What Nomi may send without you.</p>
<p class="a-h2">How much Nomi does alone</p>
<ul class="a-opts"><li><i class="a-rb"></i><i class="a-rbx z" data-on="0 3 11.6 15"></i><b>Everything waits for me</b><span>Every reply is written for you; nothing goes out until you press Send.</span></li>
<li><i class="a-rb"></i><i class="a-rbx" data-on="3 7.4"></i><b>Nomi talks without me; prices wait for me</b><span>A reply that states a price waits for you.</span></li>
<li><i class="a-rb"></i><i class="a-rbx" data-on="7.4 11.6"></i><b>Nomi also handles prices without me</b><span>Inside your limits. The first price for each product still waits for you.</span></li></ul>
<p class="a-h3">Then, when a customer writes</p>
<ul class="a-kinds"><li><q>Is the linen shirt in sand?</q>${st('Waits for your Send', 'Goes out alone', '3')}</li>
<li><q>How much for two?</q>${st('Waits for your Send', 'Goes out alone, after the first price', '7.4')}</li>
<li><q>Perfect, two please!</q><span class="a-xk">Waits for your tap, on every setting</span></li>
<li><q>Can I talk to a person?</q><span class="a-xk">Comes to you, on every setting</span></li></ul></div></div></div>`;
  return win({ on: null, loop: 15, cls: 'a-control', label: 'Nomi\'s Settings, Reply permissions: how much Nomi does alone. As it moves from "Everything waits for me" to "Nomi talks without me" and then "Nomi also handles prices", answers about products and then prices go out alone, after each product\'s first price. An order always waits for the owner\'s tap, and a request for a person always comes to the owner.', body });
}

/** Orders and payments: the yes, the order, the invoice, the payment. Sixteen seconds. */
export function screenOrder(): string {
  scene('or');
  const body = `<div class="a-conv a-solo">${head('Emma Clarke', 'instagram', ['United Kingdom', '23 hr left to reply'])}
<div class="a-split"><div class="a-thread">
${them('Emma', 'Perfect, two please!', '16:47')}
<div data-out="4.4" data-shut><div class="a-gw" data-grow="1"><div class="a-card a-order"><p class="a-by"><b>They said yes to this order</b></p>
<p class="a-line"><span>Linen shirt, sand</span><span>2 × $${S.offered}.00</span></p><p class="a-line a-tot"><span>Total</span><b>$${S.total}.00</b></p>
<p class="a-acts"><span class="a-sp"></span><span class="a-btn2">Hand to me</span><span class="a-btn">Confirm the order${ring(3.8)}</span></p></div></div></div>
<div class="a-gw a-gc" data-grow="4.4"><div class="a-chip"><p>Order HS-1049 · Confirmed · $${S.total}.00 <span>Open the order ›</span></p></div></div></div>
<div class="a-from" data-in="5.4"><p class="a-fh">Invoice</p>
<div class="a-inv"><p class="a-ih"><b class="a-swap"><span data-out="9.6">Draft</span><span data-in="9.6">${inv(4)}</span></b><span class="a-st2"><span class="a-swap"><span data-out="12.8">Open</span><span class="a-paid" data-in="12.8">${ic('check-circle', 12)}Paid</span></span></span></p><p class="a-to">To Emma Clarke</p><p class="a-line"><span>Linen shirt ×2</span><span>$${S.total}.00</span></p>
<p class="a-line a-tot"><span>Still owed</span><b class="a-swap"><span data-out="12.8">$${S.total}.00</span><span data-in="12.8">$0.00</span></b></p>
<p class="a-acts" data-out="9.6" data-shut><span class="a-btn">Issue${ring(9)}</span></p></div>
<p class="a-check" data-in="12.8">Payment recorded · $${S.total}.00 received.</p></div></div></div>`;
  return win({ on: 'inbox', loop: 16, cls: 'a-orders', label: `Emma says yes. The order for two linen shirts, $${S.total}, waits for the owner's tap. Confirmed, its invoice is drafted in Books, made out to Emma. The owner issues it, and when the payment is recorded the invoice shows Paid and nothing is still owed.`, body });
}

/** Copilot: two questions, answered from the workspace's own records. Fourteen seconds. */
export function screenCopilot(): string {
  scene('cp');
  const body = `<div class="a-cop"><p class="a-ch3">${nomi(28)}<b>Copilot</b></p>
<div class="a-qa"><p class="a-you" data-in="0.6">Who is waiting for me?</p>${writing('1.4 2.8')}
<div class="a-ans" data-in="2.9"><p>Three people:</p><ul><li><b>Noor Khatib</b> asked for a person, 2 hours ago.</li><li><b>Daniel Okafor</b>: the silk scarf’s price waits for your Send.</li><li><b>Sofia Martins</b>: an order of wide-leg trousers waits for your tap.</li></ul></div>
<p class="a-you" data-in="7.4">Who has gone quiet?</p>${writing('8.2 9.6')}
<div class="a-ans" data-in="9.7"><p><b>Layla Haddad</b> had a price for the merino cardigan 4 days ago and has not written since.</p></div></div>
<p class="a-ask">${ic('smile-circle', 18)}${ic('microphone', 18)}<span>Ask about your business. Answers use the records you keep in Nomi.</span><i>Ask</i></p></div>`;
  return win({ on: 'ask', loop: 14, cls: 'a-copilot', label: 'Copilot in Nomi. Asked who is waiting, it lists three people from the workspace\'s own records: one asked for a person, one price waits for the owner\'s Send, one order waits for the owner\'s tap. Asked who has gone quiet, it names a customer who had a price four days ago.', body });
}

/** Books: Get paid, the invoices, with the sale's. Fourteen seconds. */
export function screenBooks(): string {
  scene('bk');
  const nav = (name: SolarName, label: string, on = false): string => `<li${on ? ' class="on"' : ''}>${ic(name, 17)}${label}</li>`;
  const r = (n: string, who: string, total: string, owed: string, st: string, at = ''): string =>
    `<li class="a-ir"${at}><span>${n}</span><span>${who}</span><span>${total}</span><span>${owed}</span><span>${st}</span></li>`;
  const paid = `<span class="a-paid">${ic('check-circle', 12)}Paid</span>`;
  const open = '<span class="a-open">Open</span>';
  const body = `<div class="a-sec"><p class="a-snh">Books</p><ul>${nav('widget-2', 'Overview')}${nav('hand-money', 'Get paid', true)}${nav('list', 'Credit notes')}${nav('box', 'Orders into the books')}${nav('users-group-rounded', 'Customers and suppliers')}${nav('banknote', 'Spending')}${nav('transfer-horizontal', 'Bank')}${nav('chart-2', 'Reports and tax')}</ul></div>
<div class="a-books"><p class="a-sh">Invoices</p><p class="a-new">New invoice ›</p>
<ul class="a-itab">${r('Number', 'Customer', 'Total', 'Still owed', 'State').replace('a-ir', 'a-ir a-ihd')}
${r(inv(4), 'Emma Clarke', `$${S.total}.00`, `<span class="a-swap"><span data-out="7.2">$${S.total}.00</span><span data-in="7.2">$0.00</span></span>`, `<span class="a-swap"><span data-out="7.2">${open}</span><span data-in="7.2">${paid}</span></span>`, ' data-grow="1.2"')}
${r(inv(3), 'Priya Shah', '$96.00', '$0.00', paid)}
${r(inv(2), 'Sofia Martins', '$84.00', '$84.00', open)}
${r(inv(1), 'Noor Khatib', '$210.00', '$0.00', paid)}</ul>
<p class="a-match" data-in="5.6"><b>Bank line matched</b> $${S.total}.00 from E. Clarke, to invoice ${inv(4)}.</p></div>`;
  return win({ on: 'books', loop: 14, cls: 'a-bks', label: `Nomi's Books, Get paid: the invoices. The invoice drafted from Emma's order, $${S.total} to Emma Clarke, appears, a bank line is matched to it, and it shows Paid with nothing still owed.`, body });
}

/** Today at eight: the deck of the day and who waits, as the app opens. Twelve seconds. */
export function screenToday(): string {
  scene('td');
  const fig = (name: SolarName | 'nomi', n: string, label: string): string =>
    `<p class="a-fg"><span class="a-fi">${name === 'nomi' ? nomi(20) : ic(name, 18)}</span><b>${n}</b><span>${label}</span></p>`;
  const bars = [0, 0, 1, 0, 1, 1, 2, 3, 2].map((h, i) => `<i class="h${h}" data-in="${(0.8 + i * 0.15).toFixed(2)}"></i>`).join('');
  const w = (who: string, ch: Ch, what: string, act: string, at: string): string =>
    `<li data-grow="${at}">${face(who, ch)}<span><b>${esc(who)}</b><small>${esc(what)}</small></span><em>${esc(act)}</em></li>`;
  const body = `<div class="a-today"><p class="a-date">Saturday, 8:00</p><p class="a-tt">Today <span>Month</span></p>
<div class="a-deck"><p class="a-dh">Nomi today</p><div class="a-figs">${fig('chat-round-dots', '9', 'Conversations')}${fig('nomi', '5', 'Answered by Nomi')}${fig('box', '1', 'Order')}</div><div class="a-bars">${bars}</div></div>
<p class="a-wt2">4 waiting for you</p><ul class="a-wl">${w('Daniel Okafor', 'email', 'Send Daniel the price?', 'Reply to review', '3')}${w('Priya Shah', 'whatsapp', 'Send Priya this reply?', 'Reply to review', '4')}${w('Noor Khatib', 'instagram', 'Asked for a person', 'Needs you', '5')}${w('Sofia Martins', 'instagram', 'Wide-leg trousers', 'Order to confirm', '6')}</ul></div>`;
  return win({ on: 'home', loop: 12, dot: true, cls: 'a-tdy', label: 'Nomi\'s Today at eight in the morning: the night\'s conversations, those Nomi answered and an order on the day\'s deck, then four waiting for the owner in one list: two replies to review, a customer who asked for a person, and an order to confirm.', body });
}
