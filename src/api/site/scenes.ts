import { esc } from '../web/layout.js';
import { solarSvg } from '../web/icons.js';
import { BRAND_LOGO } from '../web/brandLogos.js';
import { markSmall } from '../../core/owner/brand.js';
import { SITE_SALE } from './facts.js';

/**
 * THE SITE'S SCENES (rule 183; the owner, 2026-12-14: "there are a bunch of screenshots, and most of them aren't useful
 * … this is the kind of presentation that I want for Nomi, not thousands of screenshots"). In place of full pictures of
 * the app, a few calm scenes drawn in the app's own look, each telling one thing: only the parts of the app that idea
 * needs, at the app's own sizes, on the seal's magentas. No device around them, no cursor, no invented figure: the
 * people, products and prices are the demo shop's (Halden Studio, `facts.ts`).
 *
 * A scene that plays sits inside a `data-loop` (the site's one script, `siteScript.ts`): its parts carry the same
 * marks as the rest of the site (`data-grow`, `data-out`, `data-on`). Without the script, or under reduced motion, a
 * scene shows its last moment, whole: the parts marked `scp` are the moments before it, shown only while it plays.
 * The whole scene is one picture to a screen reader, described by its `aria-label`.
 */

const S = SITE_SALE;
const $ = (n: number): string => `$${n}`;

type Chan = 'instagram' | 'whatsapp' | 'messenger' | 'email';
/** A channel's own logo, small, in its own colours (the app's drawings, `brandLogos.ts`). */
const logo = (name: Chan, key: string): string => {
  if (name === 'email') return solarSvg('lg', 'letter', 14);
  const d = BRAND_LOGO[name];
  const paint = name === 'instagram'
    ? `<defs><linearGradient id="sc-ig-${key}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FFD600"/><stop offset=".25" stop-color="#FF7A00"/><stop offset=".5" stop-color="#FF0069"/><stop offset=".75" stop-color="#D300C5"/><stop offset="1" stop-color="#7638FA"/></linearGradient></defs><path fill="url(#sc-ig-${key})" d="${d}"/>`
    : `<path fill="${name === 'whatsapp' ? '#25D366' : '#00B2FF'}" d="${d}"/>`;
  return `<svg class="lg" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">${paint}</svg>`;
};
const face = (letter: string, tone = ''): string => `<span class="sf${tone}">${esc(letter)}</span>`;

/** The app's rail, as Nomi draws it: the seal, then the areas, one of them where you are. */
const rail = (here: 'inbox' | 'books'): string => {
  const at = (name: Parameters<typeof solarSvg>[1], on: boolean): string => `<i${on ? ' class="on"' : ''}>${solarSvg('ri', name, 18)}</i>`;
  return `<span class="rl"><span class="rm">${markSmall(26, null)}</span>${at('home-2', false)}${at('inbox', here === 'inbox')}${at('users-group-rounded', false)}${at('box', false)}${at('notebook-minimalistic', here === 'books')}${at('chart-2', false)}</span>`;
};

/**
 * ONE SALE, BOTH SIDES (Home, "The rest of that sale"). Nomi's Inbox on the left, the customer's own chat on the right,
 * the same words on each. On the sixteen-second clock of the steps under it: the reply waits for your Send, goes out as
 * written and reaches Emma; her yes comes back on both sides; it becomes an order that waits for your tap; confirming
 * it drafts the invoice in Books.
 */
export function sceneSale(mark: string): string {
  const reply = `I can’t go as low as ${$(S.asked)}, but for two I can do ${$(S.offered)} each, so ${$(S.total)} for both. Does that work for you?`;
  const first = 'Hi! Is the linen shirt still in sand, size M?';
  const stock = `Hi Emma, yes, sand in M is in stock. It’s ${$(S.list)}.`;
  const ask = `I’d like two. Could you do ${$(S.asked)} each?`;
  const yes = 'Perfect, two please!';
  const row = (l: string, name: string, ch: Chan, line: string, when: string, cls = ''): string =>
    `<li${cls ? ` class="${cls}"` : ''}>${face(l, cls ? '' : ' t2')}<span class="rn"><b>${logo(ch, `r${l}`)}${esc(name)}</b><span>${esc(line)}</span></span><small>${esc(when)}</small></li>`;
  const seal = `<span class="sl2" aria-hidden="true">${mark}</span>`;
  const label = `Emma writes to Halden Studio on Instagram: is the linen shirt still in sand, size M, and could she have two at ${$(S.asked)} each. `
    + `In Nomi, the reply is written from the shop’s prices, ${$(S.offered)} each, ${$(S.total)} for both, and waits for Send. Sent, it reaches Emma’s chat as written. `
    + `She says yes; the order waits for the owner’s tap, and confirming it drafts her invoice in Books.`;

  const desk = `<div class="win desk">${rail('inbox')}
<div class="ls"><p class="lh">Inbox</p><ul>${row('E', 'Emma Clarke', 'instagram', ask, '11:31', 'on')}${row('L', 'Layla Haddad', 'whatsapp', 'Hello, which colours does…', '10:48')}${row('P', 'Priya Shah', 'whatsapp', 'Does the wrap dress come…', '10:12')}${row('J', 'James Lee', 'messenger', 'Nomi: The inside leg is…', '09:40')}</ul></div>
<div class="cv"><div class="chd">${face('E')}<b>Emma Clarke</b><span class="chp">${logo('instagram', 'h')}Instagram</span></div>
<div class="ms">
<p class="b cb">${esc(first)}<small>10:55</small></p>
<p class="b nb">${esc(stock)}<small>10:56 · Sent</small>${seal}</p>
<p class="b cb">${esc(ask)}<small>11:31</small></p>
<div class="scp" data-out="6.9" data-shut><div class="dr"><p class="dk"><span>Nomi drafted</span> · Instagram</p><p class="dt">${esc(reply)}</p><p class="da"><span class="g">Hand to me</span><span class="sd">Send</span></p></div></div>
<div data-grow="7"><p class="b nb">${esc(reply)}<small>11:33 · Sent on your word</small>${seal}</p></div>
<div data-grow="8.6"><p class="b cb">${esc(yes)}<small>11:35</small></p></div>
<div data-grow="10.2"><p class="od"><span class="ot"><b>Order</b><span>2 × Linen shirt, sand, M · ${$(S.total)}</span></span><span class="os"><span class="w scp" data-on="10.2 13.4">Waits for your tap</span><span class="k" data-on="13.4 16">Confirmed</span></span></p></div>
<div data-grow="13.4"><p class="iv">${solarSvg('ri', 'notebook-minimalistic', 16)}<span>Invoice drafted in Books, made out to Emma Clarke</span></p></div>
</div></div></div>`;

  const cust = `<div class="win cust"><div class="kh">${face('H', ' ink')}<span class="kn"><b>Halden Studio</b><span>${logo('instagram', 'k')}Instagram</span></span></div>
<div class="ms">
<p class="b me">${esc(first)}</p>
<p class="b them">${esc(stock)}</p>
<p class="b me">${esc(ask)}</p>
<div data-grow="7.4"><p class="b them">${esc(reply)}</p></div>
<div data-grow="8.6"><p class="b me">${esc(yes)}</p></div>
</div><p class="kb">Message…</p></div>`;

  return `<figure class="sc sc-sale" role="img" aria-label="${esc(label)}"><div class="stage">
<p class="cap a">In Nomi</p><p class="cap b">What Emma sees</p>
${desk}
${cust}
</div></figure>`;
}

/** The invoice's number as Books gives it (rule 146's fact: `F-<year>-0004`). */
const INV = `F-${new Date().getUTCFullYear()}-0004`;
const money = (n: number): string => `$${n.toFixed(2)}`;
const tick = `<svg class="tk" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/**
 * THE ORDER AND ITS INVOICE (Home's books, the Books page). The confirmed order beside the invoice it drafted, made out
 * to the customer who ordered (rule 142), for you to check and issue.
 */
export function sceneInvoice(): string {
  const label = `Emma Clarke’s order, confirmed: two linen shirts, sand, size M, at ${$(S.offered)} each, ${$(S.total)}. `
    + `Beside it, the invoice it drafted in Books, made out to Emma Clarke for ${money(S.total)}, waiting for you to check and issue it.`;
  return `<figure class="sc sc-inv" role="img" aria-label="${esc(label)}"><div class="stage">
<p class="cap a">The order, confirmed</p><p class="cap b">Its invoice, drafted in Books</p>
<div class="win ord"><div class="chd">${face('E')}<b>Emma Clarke</b><span class="chp">${logo('instagram', 'o')}Instagram</span></div>
<dl class="ol"><div><dt>Linen shirt, sand, M</dt><dd>2 × ${$(S.offered)}</dd></div><div><dt>Total</dt><dd><b>${$(S.total)}</b></dd></div></dl>
<p class="ost"><span class="k">${tick}Confirmed by you</span><small>11:36</small></p></div>
<div class="win pap"><div class="ph2"><span class="pmk"><i>H</i><b>Halden Studio</b></span><span class="dft">Draft</span></div>
<p class="pt3">Invoice <span>${INV}</span></p>
<p class="bt2"><small>Made out to</small><b>Emma Clarke</b></p>
<table class="it"><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead><tbody><tr><td>Linen shirt, sand, M</td><td>2</td><td>${money(S.offered)}</td><td>${money(S.total)}</td></tr></tbody></table>
<p class="tot"><span>Total</span><b>${money(S.total)}</b></p>
<p class="da"><span class="g">Edit</span><span class="sd">Issue</span></p></div>
</div></figure>`;
}

/** THE INBOX (Inbox page): every channel in one list, what needs you at the top with why. */
export function sceneInbox(): string {
  const r = (l: string, name: string, ch: Chan, line: string, why: string, when: string, tone: string): string =>
    `<li>${face(l, tone === 'n' ? ' t2' : '')}<span class="rn"><b>${logo(ch, `i${l}`)}${esc(name)}</b><span>${esc(line)}</span></span>${why ? `<span class="why ${tone}">${esc(why)}</span>` : '<span></span>'}<small>${esc(when)}</small></li>`;
  const label = 'The Inbox: customers from Instagram, WhatsApp, Messenger and e-mail in one list. At the top, what needs you: '
    + 'a reply about a price waiting for your Send, a customer who asked for a person, an order waiting for your tap. Below, the conversations Nomi answered.';
  return `<figure class="sc sc-box" role="img" aria-label="${esc(label)}"><div class="stage one">
<div class="win box">${rail('inbox')}<div class="bx">
<div class="bxh"><b>Inbox</b><span class="vw2"><span class="on">Needs you</span><span>Gone quiet</span><span>With Nomi</span><span>Everyone</span></span></div>
<p class="gh">Needs you</p><ul>
${r('E', 'Emma Clarke', 'instagram', `I’d like two. Could you do ${$(S.asked)} each?`, 'Reply waits for your Send', '11:31', 'w')}
${r('L', 'Layla Haddad', 'whatsapp', 'Can I talk to someone, please?', 'Asked for a person', '10:48', 'p')}
${r('G', 'Grace Miller', 'messenger', 'Perfect, I’ll take the jacket.', 'Order waits for your tap', '10:20', 'o')}</ul>
<p class="gh">Nomi answered</p><ul class="dim">
${r('D', 'Daniel Okafor', 'instagram', 'Nomi: Hi Daniel, we do. Shall I put one aside?', '', '09:52', 'n')}
${r('S', 'Sofia Martins', 'email', 'Nomi: Thank you, Sofia. Your parcel left today.', '', '08:32', 'n')}
${r('M', 'Maya Rossi', 'whatsapp', 'Nomi: That’s lovely to hear!', '', 'Yesterday', 'n')}</ul>
</div></div>
</div></figure>`;
}

/** HOW A REPLY WAS READ (Replies page): the draft beside what it was made from, checked against your own figures. */
export function sceneRead(mark: string): string {
  const reply = `I can’t go as low as ${$(S.asked)}, but for two I can do ${$(S.offered)} each, so ${$(S.total)} for both. Does that work for you?`;
  const label = `Emma asks on Instagram for two linen shirts at ${$(S.asked)} each. Nomi’s draft offers ${$(S.offered)} each, ${$(S.total)} for both, and waits for Send. `
    + `Beside it, how Nomi read the message: the product found in your products, ${$(S.asked)} asked, your lowest ${$(S.lowest)}, your price for two ${$(S.offered)}, and the total checked against your prices.`;
  return `<figure class="sc sc-read" role="img" aria-label="${esc(label)}"><div class="stage">
<p class="cap a">The reply, written for you</p><p class="cap b">How Nomi read it</p>
<div class="win cvw"><div class="chd">${face('E')}<b>Emma Clarke</b><span class="chp">${logo('instagram', 'q')}Instagram</span></div>
<div class="ms"><p class="b cb">I’d like two. Could you do ${$(S.asked)} each?<small>11:31</small></p>
<div class="dr"><p class="dk"><span>Nomi drafted</span> · Instagram</p><p class="dt">${esc(reply)}</p><p class="da"><span class="g">Hand to me</span><span class="sd">Send</span></p></div></div></div>
<div class="win rd"><p class="rdh"><span class="sl3">${mark}</span><b>How Nomi read this</b></p>
<dl class="ol">
<div><dt>Asked about</dt><dd>Linen shirt, sand, M</dd></div>
<div><dt>Found in</dt><dd>Your products</dd></div>
<div><dt>Quantity</dt><dd>2</dd></div>
<div><dt>Price asked</dt><dd>${$(S.asked)} each</dd></div>
<div><dt>Your lowest</dt><dd>${$(S.lowest)}</dd></div>
<div><dt>Your price for two</dt><dd><b>${$(S.offered)} each, ${$(S.total)}</b></dd></div></dl>
<p class="ok2">${tick}Every figure matches your prices</p></div>
</div></figure>`;
}

/**
 * FROM A YES TO MONEY IN (Orders page), playing on a twelve-second clock: the order waits for your tap, then is
 * confirmed; its invoice is drafted, then issued; the payment link waits, then is paid.
 */
export function sceneMoney(): string {
  const card = (n: string, title: string, line: string, before: string, after: string, at: number, end = 12): string =>
    `<li class="win fc2"><small>${n}</small><b>${esc(title)}</b><span>${esc(line)}</span><span class="os"><span class="w scp" data-on="0 ${at}">${esc(before)}</span><span class="k" data-on="${at} ${end}">${tick}${esc(after)}</span></span></li>`;
  const label = `From a yes to money in, for Emma Clarke’s two linen shirts, ${$(S.total)}: the order waits for your tap and is confirmed; `
    + `its invoice ${INV} is drafted, and issued by you, sent to Emma by e-mail as a PDF; the payment link into the chat is paid into your own Stripe account, and the invoice turns to Paid.`;
  return `<figure class="sc sc-flow" role="img" aria-label="${esc(label)}" data-loop="12"><div class="stage one">
<ol class="flow">
${card('1', 'Order', `Emma Clarke · 2 × Linen shirt · ${$(S.total)}`, 'Waits for your tap', 'Confirmed', 3)}
${card('2', `Invoice ${INV}`, 'Made out to Emma Clarke', 'Draft, for you to check', 'Issued, sent as a PDF', 6)}
${card('3', 'Payment link', `Into the chat · Stripe · ${money(S.total)}`, 'Waits for payment', 'Paid', 9)}
</ol>
<div class="win cust2"><div class="kh">${face('H', ' ink')}<span class="kn"><b>Halden Studio</b><span>${logo('instagram', 'f')}Instagram</span></span></div>
<div class="ms"><p class="b them">Here is the link to pay for your two shirts, ${money(S.total)}.<span class="pay">Pay ${money(S.total)}</span></p>
<div data-grow="9"><p class="b me">Paid, thank you!</p></div></div></div>
</div></figure>`;
}

/** COPILOT (Copilot page): one question about the business, answered from the shop's own records. */
export function sceneCopilot(): string {
  const who = (l: string, name: string, ch: Chan, what: string): string =>
    `<li>${face(l)}<span class="rn"><b>${logo(ch, `c${l}`)}${esc(name)}</b><span>${esc(what)}</span></span></li>`;
  const label = 'Copilot, asked “Who is waiting for me?”, answers from the shop’s own records: three people. '
    + 'Emma Clarke, a reply about a price waits for your Send; Layla Haddad asked for a person; Grace Miller, an order waits for your tap.';
  return `<figure class="sc sc-cop" role="img" aria-label="${esc(label)}"><div class="stage one">
<div class="win cop"><div class="kh"><span class="cpi">${solarSvg('ri', 'chat-round-dots', 18)}</span><span class="kn"><b>Copilot</b><span>Answers from your own records</span></span></div>
<div class="ms"><p class="b you2">Who is waiting for me?</p>
<div class="an"><p>Three people are waiting for you.</p><ul>
${who('E', 'Emma Clarke', 'instagram', 'A reply about a price waits for your Send')}
${who('L', 'Layla Haddad', 'whatsapp', 'Asked for a person')}
${who('G', 'Grace Miller', 'messenger', 'An order waits for your tap')}</ul><small>From your Inbox, just now</small></div></div>
<p class="ask2"><span>Ask about your business</span><span class="sd">Ask</span></p></div>
</div></figure>`;
}

/**
 * The scenes' rules. The app's own sizes (14 and 15 pixel text, 12 pixel corners) on the site's paper, and the stage
 * in the seal's magentas. No "%": the stage's room is lengths and fractions.
 */
export const SCENES_CSS = `
.sc{margin:0 auto;max-width:1200px}
.sc .stage{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 340px;grid-template-rows:auto 560px;column-gap:28px;row-gap:12px;padding:40px 48px 56px;border-radius:28px;color:var(--ink);
 background:radial-gradient(900px 520px at 1100px 620px,rgba(179,27,110,.55),transparent),radial-gradient(800px 600px at 0 0,#FBEAF2,transparent),linear-gradient(160deg,#F7E4EE,#EBC3D8 55em);
 box-shadow:inset 0 0 0 1px rgba(154,15,94,.08)}
.sc .cap{align-self:end;font-size:14px;font-weight:500;color:var(--m3);display:flex;align-items:center;gap:8px}.sc .cap:before{content:"";width:6px;height:6px;background:var(--m);flex:none}
.sc .win{background:#fff;border-radius:16px;box-shadow:0 0 0 1px rgba(60,10,40,.07),0 30px 60px -30px rgba(90,10,55,.45);overflow:hidden;min-height:0;font-size:14px;line-height:1.4}
.sc .desk{display:grid;grid-template-columns:52px 216px minmax(0,1fr)}
.sc .rl{display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 0;background:#FBF6F8;border-right:1px solid rgba(29,18,24,.06)}
.sc .rm{margin-bottom:10px;display:flex}.sc .rm svg{width:26px;height:26px}
.sc .rl i{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;color:#5A4B52}.sc .rl i.on{background:#fff;color:var(--ink);box-shadow:0 1px 2px rgba(29,18,24,.12)}
.sc .ls{border-right:1px solid rgba(29,18,24,.07);padding:16px 10px;min-width:0}
.sc .lh{font-weight:600;font-size:17px;padding:2px 8px 12px}
.sc .ls li{display:grid;grid-template-columns:30px minmax(0,1fr) auto;column-gap:9px;align-items:start;padding:9px 8px;border-radius:10px}
.sc .ls li.on{background:#fff;box-shadow:0 0 0 1px rgba(29,18,24,.08),0 2px 6px -2px rgba(29,18,24,.12)}
.sc .rn{display:grid;min-width:0}.sc .rn b{display:flex;align-items:center;gap:5px;font-weight:600;font-size:14px;white-space:nowrap}
.sc .rn span{color:var(--ink3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px}
.sc .ls small{font-size:12px;color:var(--ink3);padding-top:2px}
.sc .sf{display:grid;place-items:center;width:30px;height:30px;border-radius:50px;background:#E2EEF0;color:#2F6670;font-weight:600;font-size:13px;flex:none}
.sc .sf.t2{background:#F3ECE4;color:#7A5A36}.sc .sf.ink{background:var(--ink);color:#fff}
.sc .lg{flex:none}
.sc .cv{display:flex;flex-direction:column;min-width:0;min-height:0}
.sc .chd{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid rgba(29,18,24,.07)}.sc .chd b{font-size:17px;font-weight:600}
.sc .chp{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--ink2);background:#F5F1F3;border-radius:50px;padding:3px 9px}
.sc .ms{flex:1;display:flex;flex-direction:column;justify-content:flex-end;-webkit-mask-image:linear-gradient(transparent,#000 36px);mask-image:linear-gradient(transparent,#000 36px);padding:16px 20px 18px;overflow:hidden;min-height:0}
.sc .ms>div{display:flex;flex-direction:column}.sc .ms>p+p,.sc .ms>[data-grow]>*,.sc .ms>.scp{margin-top:10px}
.sc .b{position:relative;max-width:78ch;width:fit-content;padding:9px 13px;border-radius:14px;font-size:14px}
.sc .b small{display:block;font-size:11px;color:var(--ink3);margin-top:3px;text-align:right}
.sc .desk .b{max-width:340px}
.sc .cb{background:#F3F1F2}
.sc .desk .nb{align-self:flex-end;background:#F9E3EE;margin-right:30px}
.sc .sl2{position:absolute;right:-30px;bottom:2px;display:flex}.sc .sl2 svg{width:22px;height:22px}
.sc .dr{border:1px solid rgba(29,18,24,.1);border-radius:14px;padding:12px 14px;box-shadow:0 10px 24px -16px rgba(90,10,55,.4);background:#fff}
.sc .dk{font-size:12px;color:var(--ink3)}.sc .dk span{display:inline-block;background:#F9E3EE;color:var(--m3);font-weight:600;border-radius:50px;padding:2px 9px}
.sc .dt{margin:8px 0 10px;background:#F6F4F5;border-radius:10px;padding:8px 10px}
.sc .da{display:flex;justify-content:flex-end;gap:8px}.sc .da span{border-radius:50px;padding:6px 16px;font-weight:500;font-size:13px}
.sc .da .g{box-shadow:inset 0 0 0 1px rgba(29,18,24,.25)}.sc .da .sd{background:var(--ink);color:#fff}
.sc .od{align-self:center;display:flex;align-items:center;gap:14px;border:1px solid rgba(29,18,24,.1);border-radius:12px;padding:8px 8px 8px 14px;font-size:13px;background:#fff}
.sc .ot{display:grid}.sc .ot span{color:var(--ink2)}
.sc .os{display:grid}.sc .os>span{grid-area:1/1;border-radius:50px;padding:5px 12px;font-weight:500;font-size:12px;text-align:center}
.sc .os .w{background:#FFF1DC;color:#7A4A06}.sc .os .k{background:#E3F3E8;color:#1F6B39}
.sc .iv{align-self:center;display:flex;align-items:center;gap:8px;font-size:13px;color:var(--m3);background:#FBEFF5;border-radius:50px;padding:6px 14px}
.sc .cust{display:flex;flex-direction:column;border-radius:22px}
.sc .kh{display:flex;align-items:center;gap:10px;padding:14px 16px;border-bottom:1px solid rgba(29,18,24,.07)}
.sc .kn{display:grid}.sc .kn b{font-size:15px;font-weight:600}.sc .kn span{display:flex;align-items:center;gap:5px;font-size:12px;color:var(--ink3)}
.sc .cust .ms{padding:14px}
.sc .cust .b{max-width:250px;border-radius:18px}
.sc .me{align-self:flex-end;color:#fff;background:linear-gradient(150deg,var(--m2),var(--m3))}
.sc .them{background:#F1EEF0}
.sc .kb{margin:0 14px 14px;border-radius:50px;padding:10px 16px;font-size:14px;color:var(--ink3);box-shadow:inset 0 0 0 1px rgba(29,18,24,.12)}
.sc .tk{flex:none;vertical-align:-2px;margin-right:4px}
.sc-inv .stage,.sc-read .stage{grid-template-columns:minmax(0,5fr) minmax(0,6fr);grid-template-rows:auto auto;align-items:start}
.sc .stage.one{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;justify-items:center;padding:48px}
.sc .ol{margin:0;padding:16px 20px;display:grid;gap:10px}.sc .ol div{display:flex;justify-content:space-between;gap:16px}.sc .ol dt{color:var(--ink2)}.sc .ol dd{margin:0;text-align:right}
.sc .ord .ol{border-bottom:1px solid rgba(29,18,24,.07)}
.sc .ost{display:flex;justify-content:space-between;align-items:center;padding:14px 20px}.sc .ost .k,.sc .os .k{display:inline-flex;align-items:center;justify-content:center;background:#E3F3E8;color:#1F6B39;border-radius:50px;padding:5px 12px;font-weight:500;font-size:13px}.sc .ost small{color:var(--ink3);font-size:12px}
.sc .pap{padding:26px 28px 22px;border-radius:6px}
.sc .ph2{display:flex;justify-content:space-between;align-items:center}.sc .pmk{display:flex;align-items:center;gap:10px}.sc .pmk i{display:grid;place-items:center;width:28px;height:28px;border-radius:6px;background:var(--ink);color:#fff;font:400 17px/1 var(--disp);font-style:normal}.sc .pmk b{font-weight:600;font-size:15px}
.sc .dft{border-radius:50px;padding:3px 10px;font-size:12px;font-weight:500;background:#F5F1F3;color:var(--ink2)}
.sc .pt3{font:var(--dw) 28px/1.1 var(--disp);letter-spacing:-.02em;margin-top:26px}.sc .pt3 span{font:400 14px HK,sans-serif;color:var(--ink3);margin-left:8px;letter-spacing:0}
.sc .bt2{display:grid;margin-top:14px}.sc .bt2 small{font-size:12px;color:var(--ink3)}.sc .bt2 b{font-weight:600}
.sc .it{border-collapse:collapse;margin-top:20px;font-size:13px}
.sc .pap{container-type:inline-size}.sc .it{min-width:0;width:100cqw}
.sc .it th{text-align:left;font-weight:500;color:var(--ink3);font-size:12px;padding:0 0 8px;border-bottom:1px solid rgba(29,18,24,.1)}
.sc .it td{padding:10px 0;border-bottom:1px solid rgba(29,18,24,.07)}.sc .it :is(th,td):not(:first-child){text-align:right;padding-left:14px}
.sc .tot{display:flex;justify-content:flex-end;gap:28px;margin-top:12px;font-size:15px}.sc .tot b{font-weight:600}
.sc .pap .da{margin-top:22px}
.sc .box{position:relative;display:grid;grid-template-columns:52px minmax(0,1fr);width:880px;max-width:100cqw}
.sc .stage.one{container-type:inline-size}
.sc .bx{padding:18px 22px 22px;min-width:0}
.sc .bxh{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:8px}.sc .bxh b{font-size:19px;font-weight:600}
.sc .vw2{display:flex;gap:4px;font-size:13px}.sc .vw2 span{padding:5px 11px;border-radius:50px;color:var(--ink2)}.sc .vw2 .on{background:var(--ink);color:#fff}
.sc .gh{font-size:12px;font-weight:500;color:var(--ink3);margin:16px 8px 6px}
.sc .bx li{display:grid;grid-template-columns:30px minmax(0,1fr) auto 64px;column-gap:12px;align-items:center;padding:9px 8px;border-radius:10px}
.sc .bx li+li{border-top:1px solid rgba(29,18,24,.05)}
.sc .bx small{font-size:12px;color:var(--ink3);text-align:right}
.sc .why{border-radius:50px;padding:4px 11px;font-size:12px;font-weight:500;white-space:nowrap}
.sc .why.w{background:#F9E3EE;color:var(--m3)}.sc .why.p{background:#EFE9FB;color:#4B2C8F}.sc .why.o{background:#FFF1DC;color:#7A4A06}.sc .why.n{background:#F5F1F3;color:var(--ink3)}
.sc .dim .rn b{font-weight:500}
.sc .cvw{display:flex;flex-direction:column}.sc .cvw .ms{mask-image:none;-webkit-mask-image:none;padding-top:20px}
.sc .rd{padding:18px 4px 8px}.sc .rdh{display:flex;align-items:center;gap:10px;padding:0 20px 4px}.sc .rdh b{font-weight:600;font-size:15px}.sc .sl3{display:flex}.sc .sl3 svg{width:22px;height:22px}
.sc .rd .ol div+div{border-top:1px solid rgba(29,18,24,.06);padding-top:10px}
.sc .ok2{display:flex;align-items:center;margin:4px 20px 14px;color:#1F6B39;background:#E3F3E8;border-radius:10px;padding:9px 12px;font-weight:500;font-size:13px}
.sc-flow .stage.one{grid-template-columns:minmax(0,1fr) 320px;justify-items:stretch;align-items:center;column-gap:36px}
.sc .flow{position:relative;display:grid;gap:14px;counter-reset:f}
.sc .flow:before{content:"";position:absolute;left:31px;top:30px;bottom:30px;width:1px;background:rgba(154,15,94,.3)}
.sc .fc2{position:relative;display:grid;grid-template-columns:40px minmax(0,1fr) auto;column-gap:14px;row-gap:2px;align-items:center;padding:16px 18px 16px 14px}
.sc .fc2 small{grid-row:1/3;display:grid;place-items:center;width:34px;height:34px;border-radius:50px;background:var(--m);color:#fff;font-weight:600;font-size:13px}
.sc .fc2 b{font-weight:600;font-size:15px}.sc .fc2>span:not(.os){grid-column:2;color:var(--ink2);font-size:13px}
.sc .fc2 .os{grid-column:3;grid-row:1/3}
.sc .cust2{display:flex;flex-direction:column;border-radius:22px;height:300px}.sc .cust2 .ms{padding:14px}
.sc .pay{display:block;margin-top:9px;text-align:center;background:var(--ink);color:#fff;border-radius:50px;padding:7px 12px;font-weight:500;font-size:13px}
.sc .cop{display:flex;flex-direction:column;width:720px;max-width:100cqw;height:460px}
.sc .cpi{display:grid;place-items:center;width:34px;height:34px;border-radius:50px;background:#F9E3EE;color:var(--m3)}
.sc .you2{align-self:flex-end;background:var(--ink);color:#fff;border-radius:16px}
.sc .an{margin-top:14px;max-width:460px}.sc .an>p{font-size:15px}.sc .an ul{margin-top:10px;display:grid;gap:2px;border-radius:14px;padding:6px;background:#FBF6F8}
.sc .an li{display:grid;grid-template-columns:30px minmax(0,1fr);column-gap:10px;align-items:center;padding:7px 8px}.sc .an small{display:block;margin-top:8px;font-size:12px;color:var(--ink3)}
.sc .ask2{display:flex;justify-content:space-between;align-items:center;margin:0 16px 16px;border-radius:50px;padding:6px 6px 6px 18px;color:var(--ink3);box-shadow:inset 0 0 0 1px rgba(29,18,24,.12)}.sc .ask2 .sd{background:var(--ink);color:#fff;border-radius:50px;padding:6px 16px;font-weight:500;font-size:13px}
[data-loop]:not(.playing) .scp{display:none}
@media (max-width:1060px){.sc .desk{grid-template-columns:52px minmax(0,1fr)}.sc .ls{display:none}}
@media (max-width:700px){
 .sc .stage{grid-template-columns:minmax(0,1fr);grid-template-rows:auto 420px auto 330px;padding:22px 14px 26px;border-radius:20px}
 .sc .cap.b{grid-row:3;margin-top:10px}.sc .cust{grid-row:4}
 .sc .desk{grid-template-columns:minmax(0,1fr)}.sc .rl{display:none}
 .sc .desk .b{max-width:240px}.sc .chd{padding:12px 14px}.sc .ms{padding:12px 14px}
 .sc .cust .ms{padding:12px}.sc .cust .b{max-width:220px}
 .sc .od{flex-direction:column;align-items:stretch;gap:6px}
 .sc-inv .stage,.sc-read .stage{grid-template-columns:minmax(0,1fr);grid-template-rows:auto}
 .sc-inv .cap.b,.sc-read .cap.b{grid-row:3;margin-top:10px}.sc-inv .stage>div:last-child,.sc-read .stage>div:last-child{grid-row:4}
 .sc .stage.one{padding:20px 12px 24px}
 .sc .pap{padding:20px 18px 18px}.sc .pt3{font-size:24px;margin-top:20px}
 .sc .box{grid-template-columns:minmax(0,1fr)}.sc .box .rl{display:none}.sc .bx{padding:14px 10px 16px}
 .sc .vw2 span:not(.on){display:none}
 .sc .bx li{grid-template-columns:30px minmax(0,1fr) auto;row-gap:5px}.sc .bx .why{grid-column:2;grid-row:2;justify-self:start}.sc .bx small{grid-column:3;grid-row:1}
 .sc-flow .stage.one{grid-template-columns:minmax(0,1fr);row-gap:18px}
 .sc .fc2{grid-template-columns:36px minmax(0,1fr);padding:14px 14px 14px 10px}.sc .fc2 small{grid-row:1/4}.sc .fc2 .os{grid-column:2;grid-row:3;justify-self:start;margin-top:6px}
 .sc .flow:before{left:27px}
 .sc .cust2{height:250px}.sc .cust2 .ms{padding-top:16px}
 .sc .cop{height:430px}.sc .an ul{padding:4px}
}
`;
