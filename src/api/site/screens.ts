import { markDetail } from '../../core/owner/brand.js';
import { esc } from '../web/layout.js';

/**
 * THE SCREEN OF NOMI (the owner, 2026-12-04: "the screen that shows the screen of nomi so the users saw what is going
 * on inside, like a small demo"). Each is the app's own look rebuilt in the page at its real size: the rail, the list,
 * the conversation, the cards. Never a picture of the app, so it is sharp at any width and never enlarged; no device,
 * no cursor (the owner's rules, 2026-11-30 and 2026-12-01).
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

const mk = (): string => markDetail(200, null);

type Rail = 'Today' | 'Inbox' | 'Customers' | 'Products' | 'Books' | 'Assistant' | 'Copilot' | 'Settings';
const RAIL: readonly Rail[] = ['Today', 'Inbox', 'Customers', 'Products', 'Books', 'Assistant', 'Copilot'];

/** The window: the app's rail on the left (hidden on a phone, as the app hides it), then the page. */
function win(o: { readonly on: Rail; readonly loop: number | null; readonly label: string; readonly cls: string; readonly body: string; readonly badge?: number }): string {
  return `<figure class="app ${o.cls}"${o.loop ? ` data-loop="${o.loop}"` : ''} role="img" aria-label="${esc(o.label)}"><div class="a-in" aria-hidden="true">
<div class="a-rail"><p class="a-biz"><span class="a-mk">${mk()}</span><b>Halden Studio</b></p><ul>${RAIL.map((r) => `<li${r === o.on ? ' class="on"' : ''}><i></i>${r}${r === 'Inbox' && o.badge ? `<em>${o.badge}</em>` : ''}</li>`).join('')}</ul><p class="a-set"><i></i>Settings</p></div>
<div class="a-page">${o.body}</div></div></figure>`;
}

const face = (n: string, c = ''): string => `<span class="a-face${c}">${esc(n.slice(0, 1))}</span>`;
const writing = (on: string): string => `<p class="a-dots" data-on="${on}"><i></i><i></i><i></i></p>`;
/** An invoice's number as Books writes it (`invoiceKey`): F-<year>-0004. Emma's is the fourth of the year. */
const inv = (n: number): string => `F-${new Date().getUTCFullYear()}-${String(n).padStart(4, '0')}`;
const ring = (at: number): string => `<span class="a-ring" data-tap="${at}"></span>`;

/** The example sale's figures. */
const S = { asked: 50, lowest: 56, offered: 63, list: 70, total: 126 } as const;

/** Home: one sale, from the message to the order, on the Inbox. Sixteen seconds. `inFilm`: the loop is the film's around
 * it (Home's steps under the screen play on the same clock), so the screen carries none of its own. */
export function screenSale(inFilm = false): string {
  const row = (who: string, ch: string, last: string, state: string, extra = '') =>
    `<li class="a-row${extra}">${face(who)}<span class="a-who"><b>${esc(who)}</b><span>${esc(last)}</span></span><span class="a-st">${state}</span><span class="a-ch">${esc(ch)}</span></li>`;
  const list = `<div class="a-list"><p class="a-h">Inbox</p><ul class="a-views"><li class="on">Needs you <em>1</em></li><li>Gone quiet</li><li>With your assistant</li><li>Everyone</li></ul>
<ul class="a-rows">${row('Emma Clarke', 'Instagram', `I’d like two. Could you do $${S.asked} each?`, '<i class="a-need">Needs you</i>', ' a-new" data-grow="0.6')}
${row('Priya Shah', 'WhatsApp', 'Answered: the wrap dress comes in navy.', 'With your assistant')}
${row('Chloe Tan', 'Instagram', 'Answered: sizes S to XL.', 'With your assistant')}
${row('Sofia Martins', 'E‑mail', 'Thank you, see you soon.', 'Done')}</ul></div>`;
  const convo = `<div class="a-conv"><div class="a-ch2"><span class="a-back">Inbox</span><b>Emma Clarke</b><span>on Instagram</span></div>
<div class="a-thread">
<p class="a-msg" data-in="1.4">I’d like two. Could you do $${S.asked} each?</p>
${writing('2.4 3.8')}
<div class="a-card" data-in="3.9"><p class="a-by"><span class="a-sm">${mk()}</span><b>Written for you</b><span class="a-swap"><span data-out="6.9">Waits for your Send</span><span class="a-ok" data-in="6.9">Sent, on your word</span></span></p>
<p class="a-text">I can’t go as low as $${S.asked}, but for two I can do $${S.offered} each, so $${S.total} for both. Does that work for you?</p>
<p class="a-check" data-in="4.8">Price checked: $${S.offered} is above your lowest, $${S.lowest}.</p>
<p class="a-acts" data-out="6.9" data-shut><span class="a-btn">Send${ring(6.3)}</span><span class="a-btn2">Edit</span><span class="a-btn2">Hand to me</span></p></div>
<p class="a-msg" data-in="8.8">Perfect, two please!</p>
<div class="a-card a-order" data-in="10.2"><p class="a-by"><b>Order</b><span class="a-swap"><span data-out="12.9">Waits for your tap</span><span class="a-ok" data-in="12.9">Confirmed by you</span></span></p>
<p class="a-line"><span>Linen shirt, sand</span><span>2 × $${S.offered}.00</span></p><p class="a-line a-tot"><span>Total</span><b>$${S.total}.00</b></p>
<p class="a-acts" data-out="12.9" data-shut><span class="a-btn">Confirm the order${ring(12.3)}</span></p>
<p class="a-check" data-in="13.4">Invoice drafted in Books.</p></div>
</div></div>`;
  return win({ on: 'Inbox', loop: inFilm ? null : 16, badge: 1, cls: 'a-sale', label: `Nomi's Inbox. Emma asks on Instagram for two linen shirts at $${S.asked} each. A reply is written for the owner: $${S.offered} each, $${S.total} for both, checked against the lowest price, $${S.lowest}. The owner taps Send, Emma says yes, and the order waits for the owner's tap. Confirmed, its invoice is drafted in Books, made out to Emma.`, body: list + convo });
}

/** Inbox: messages from every channel land in one list; who needs you comes first. Fourteen seconds. */
export function screenInbox(): string {
  const row = (who: string, ch: string, last: string, state: string, at: string) =>
    `<li class="a-row"${at}>${face(who)}<span class="a-who"><b>${esc(who)}</b><span>${esc(last)}</span></span><span class="a-st">${state}</span><span class="a-ch">${esc(ch)}</span></li>`;
  const body = `<div class="a-list a-wide"><div class="a-top"><p class="a-h">Inbox</p><span class="a-new2">New message</span></div>
<div class="a-cols"><ul class="a-views a-side"><li class="on">Needs you <em>3</em></li><li>Gone quiet <em>1</em></li><li>With your assistant <em>5</em></li><li>With your team</li><li>Everyone <em>9</em></li></ul>
<ul class="a-rows">${row('Noor Khatib', 'Instagram', 'Can I talk to a person?', '<i class="a-need">Asked for a person</i>', ' data-grow="1"')}
${row('Layla Haddad', 'WhatsApp', 'Voice note, 0:14 · Is the cardigan warm enough?', '<i class="a-need">Reply to review</i>', ' data-grow="4"')}
${row('Daniel Okafor', 'E‑mail', 'How much for the silk scarf?', '<i class="a-need">Reply to review</i>', ' data-grow="7"')}
${row('Priya Shah', 'WhatsApp', 'Answered: the wrap dress comes in navy.', 'With your assistant', '')}
${row('Chloe Tan', 'Instagram', 'Answered: sizes S to XL.', '<span class="a-swap"><span data-out="10.4">With your assistant</span><span class="a-snz" data-in="10.4">Snoozed until Monday</span></span>', '')}</ul></div>
<p class="a-note" data-in="11.6"><b>Note from Sam</b> Layla prefers WhatsApp, not calls.</p></div>`;
  return win({ on: 'Inbox', loop: 14, badge: 3, cls: 'a-inbox', label: 'Nomi\'s Inbox. Three messages arrive from Instagram, WhatsApp and e-mail and go to the top of "Needs you": Noor asked for a person, and two replies wait for the owner\'s review. A conversation is snoozed until Monday, and a team note is added.', body });
}

/** Replies: where a reply comes from: the product, the price rules, the customer's own language. Fourteen seconds. */
export function screenReply(): string {
  const body = `<div class="a-conv a-solo"><div class="a-ch2"><span class="a-back">Inbox</span><b>Chloe Tan</b><span>on Instagram</span></div>
<div class="a-split"><div class="a-thread">
<p class="a-msg" data-in="0.8">Is the linen shirt in sand? And which sizes?</p>
${writing('1.8 3.4')}
<div class="a-card" data-in="3.5"><p class="a-by"><span class="a-sm">${mk()}</span><b>Your assistant</b><span class="a-ok">Sent alone</span></p>
<p class="a-text">Yes, I have the linen shirt in sand, in sizes S to XL. Would you like one?</p></div>
<p class="a-msg" data-in="7.2">这件有大码吗？</p>
${writing('8.1 9.7')}
<div class="a-card" data-in="9.8"><p class="a-by"><span class="a-sm">${mk()}</span><b>Your assistant</b><span class="a-ok">In Chinese</span></p>
<p class="a-text" lang="zh">有的，这款亚麻衬衫有 XL 码。</p></div></div>
<div class="a-from" data-in="3.9"><p class="a-fh">Where this reply came from</p><p class="a-src"><b>Linen shirt</b><span>Your product · sizes S to XL · sand, ink</span></p><p class="a-src"><b>The customer’s question</b><span>Colour and sizes: no price was asked</span></p><p class="a-src"><b>Your setting</b><span>Answers about products may go out alone</span></p></div></div></div>`;
  return win({ on: 'Inbox', loop: 14, cls: 'a-reply', label: 'A conversation in Nomi. Chloe asks whether the linen shirt comes in sand and in which sizes. The reply is written from the product, sand in sizes S to XL, and goes out alone because the owner allows answers about products. A second question in Chinese is answered in Chinese. A panel shows where the reply came from: the product, the question and the owner\'s setting.', body });
}

/** You decide: the setting moves, and each kind of message changes with it. Fifteen seconds. */
export function screenControl(): string {
  // `data-on` takes pairs of seconds; `z` marks what the still frame shows (the loop ends where it began).
  const st = (w: string, g: string, gFrom: string) =>
    `<span class="a-swap"><span class="a-w z" data-on="0 ${gFrom} 11.6 15">${w}</span><span class="a-g" data-on="${gFrom} 11.6">${g}</span></span>`;
  const body = `<div class="a-set2"><p class="a-h">How much your assistant does alone</p>
<ul class="a-opts"><li><i class="a-rb"></i><i class="a-rbx z" data-on="0 3 11.6 15"></i><b>Everything waits for me</b></li>
<li><i class="a-rb"></i><i class="a-rbx" data-on="3 7.4"></i><b>Talks without me; prices wait for me</b></li>
<li><i class="a-rb"></i><i class="a-rbx" data-on="7.4 11.6"></i><b>Also handles prices without me</b><span>The first price for each product still waits for you.</span></li></ul>
<p class="a-h2">Then, when a customer writes</p>
<ul class="a-kinds"><li><q>Is the linen shirt in sand?</q>${st('Waits for your Send', 'Goes out alone', '3')}</li>
<li><q>How much for two?</q>${st('Waits for your Send', 'Goes out alone, after the first price', '7.4')}</li>
<li><q>Perfect, two please!</q><span class="a-x">Waits for your tap, on every setting</span></li>
<li><q>Can I talk to a person?</q><span class="a-x">Comes to you, on every setting</span></li></ul></div>`;
  return win({ on: 'Assistant', loop: 15, cls: 'a-control', label: 'Nomi\'s setting for how much the assistant does alone. As it moves from "Everything waits for me" to "Talks without me" and then "Also handles prices", answers about products and then prices go out alone, after each product\'s first price. An order always waits for the owner\'s tap, and a request for a person always comes to the owner.', body });
}

/** Orders and payments: the yes, the order, the invoice, the payment. Sixteen seconds. */
export function screenOrder(): string {
  const body = `<div class="a-conv a-solo"><div class="a-ch2"><span class="a-back">Inbox</span><b>Emma Clarke</b><span>on Instagram</span></div>
<div class="a-split"><div class="a-thread">
<p class="a-msg">Perfect, two please!</p>
<div class="a-card a-order" data-in="1"><p class="a-by"><b>Order</b><span class="a-swap"><span data-out="4.4">Waits for your tap</span><span class="a-ok" data-in="4.4">Confirmed by you</span></span></p>
<p class="a-line"><span>Linen shirt, sand</span><span>2 × $${S.offered}.00</span></p><p class="a-line a-tot"><span>Total</span><b>$${S.total}.00</b></p>
<p class="a-acts" data-out="4.4" data-shut><span class="a-btn">Confirm the order${ring(3.8)}</span><span class="a-btn2">Not now</span></p></div></div>
<div class="a-from a-bk" data-in="5.4"><p class="a-fh">Books · Invoices</p>
<div class="a-inv"><p class="a-ih"><b>Invoice</b><span class="a-swap"><span data-out="9.6">Draft</span><span data-in="9.6">${inv(4)}</span></span></p><p class="a-line"><span>Linen shirt ×2</span><span>$${S.total}.00</span></p>
<p class="a-line a-tot"><span>Due</span><b class="a-swap"><span data-out="12.8">$${S.total}.00</span><span data-in="12.8">$0.00</span></b></p>
<p class="a-acts" data-out="9.6"><span class="a-btn">Issue${ring(9)}</span></p><span class="a-paid" data-in="12.8">Paid</span></div>
<p class="a-check" data-in="12.8">Payment recorded · $${S.total}.00 received this month.</p></div></div></div>`;
  return win({ on: 'Inbox', loop: 16, cls: 'a-orders', label: `Emma says yes. The order for two linen shirts, $${S.total}, waits for the owner's tap. Confirmed, its invoice is drafted in Books. The owner issues it, and when the payment is recorded the invoice turns to Paid and the money counts in this month.`, body });
}

/** Copilot: two questions, answered from the workspace's own records. Fourteen seconds. */
export function screenCopilot(): string {
  const body = `<div class="a-cop"><p class="a-ch3"><span class="a-sm">${mk()}</span><b>Copilot</b></p>
<div class="a-qa"><p class="a-you" data-in="0.6">Who is waiting for me?</p>${writing('1.4 2.8')}
<div class="a-ans" data-in="2.9"><p>Three people:</p><ul><li><b>Noor Khatib</b> asked for a person, 2 hours ago.</li><li><b>Daniel Okafor</b>: the silk scarf’s price waits for your Send.</li><li><b>Sofia Martins</b>: an order of wide-leg trousers waits for your tap.</li></ul></div>
<p class="a-you" data-in="7.4">Who has gone quiet?</p>${writing('8.2 9.6')}
<div class="a-ans" data-in="9.7"><p><b>Layla Haddad</b> had a price for the merino cardigan 4 days ago and has not written since.</p></div></div>
<p class="a-ask"><span>Ask about your customers, your sales, your calendar…</span><i>Ask</i></p></div>`;
  return win({ on: 'Copilot', loop: 14, cls: 'a-copilot', label: 'Copilot in Nomi. Asked who is waiting, it lists three people from the workspace\'s own records: one asked for a person, one price waits for the owner\'s Send, one order waits for the owner\'s tap. Asked who has gone quiet, it names a customer who had a price four days ago.', body });
}

/** Books: the home of the books, with the sale's invoice. Fourteen seconds. */
export function screenBooks(): string {
  const r = (n: string, who: string, amt: string, st: string, at = '') => `<li class="a-ir"${at}><span>${n}</span><span>${who}</span><span>${amt}</span><span>${st}</span></li>`;
  const body = `<div class="a-books"><p class="a-h">Books</p>
<div class="a-kpi"><p><span>Cash</span><b>$4,210</b></p><p><span>Owed to you</span><b class="a-swap"><span data-out="7.2">$294</span><span data-in="7.2">$168</span></b></p><p><span>Profit this month</span><b>$1,120</b></p></div>
<p class="a-h2">Invoices</p><ul class="a-itab"><li class="a-ir a-ihd"><span>Number</span><span>Customer</span><span>Total</span><span>State</span></li>
${r(inv(4), 'Emma Clarke', `$${S.total}.00`, `<span class="a-swap"><span data-out="7.2">Issued</span><span class="a-ok" data-in="7.2">Paid</span></span>`, ' data-grow="1.2"')}
${r(inv(3), 'Priya Shah', '$96.00', '<span class="a-ok">Paid</span>')}
${r(inv(2), 'Sofia Martins', '$168.00', 'Issued')}
${r(inv(1), 'Noor Khatib', '$210.00', '<span class="a-ok">Paid</span>')}</ul>
<p class="a-match" data-in="5.6"><b>Bank line matched</b> $${S.total}.00 from E. Clarke, to invoice ${inv(4)}.</p></div>`;
  return win({ on: 'Books', loop: 14, cls: 'a-bks', label: `Nomi's Books: cash, what is owed and this month's profit, then the invoices. The invoice drafted from Emma's order, $${S.total} to Emma Clarke, appears, a bank line is matched to it, and it turns to Paid.`, body });
}
