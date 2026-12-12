import { esc } from '../web/layout.js';
import { siteBar, siteEnd, hrefOf, pageOf, type Chrome, type SitePageSlug, PRODUCT_PAGES } from './shell.js';
import { shot } from './pictures.js';
import { SITE_SALE, sitePrice, languagesAlone, listed, startOf } from './facts.js';
import type { SiteInput } from './site.js';

/**
 * THE PAGES (the owner, 2026-12-04: "like intercom they have different pages that it explains each feature"). Every
 * product page has the same six parts: the opening with its picture of Nomi (rule 171: the app itself, under the opening), three tabs under one frame, how it works,
 * what it never does, its own questions, and the next page. Every sentence is true of a brand-new workspace on day one
 * (rule 12 as V9 amended it): each was read against the app, and the ones that hold only with a condition say it.
 */

type Tab = { readonly name: string; readonly title: string; readonly text: string; readonly visual: string };
/** Emma's invoice, as Books numbers it (`invoiceKey`): the fourth of the year, as on the Books screen. */
const inv4 = `F-${new Date().getUTCFullYear()}-0004`;
type Faq = readonly [question: string, answer: string];
export type PageContent = {
  readonly kicker: string;
  readonly title: string;
  readonly lead: string;
  /** The app as it is (`pictures.ts`), at its own size, in a band under the opening. */
  readonly shot?: string;
  /** Drawn right after the opening (the setting, the sale as paper, the switchboard, the price). */
  readonly after?: string;
  readonly tabs?: readonly Tab[];
  readonly how?: readonly (readonly [string, string])[];
  readonly never?: readonly [string, string];
  /** Drawn before the questions. */
  readonly more?: string;
  readonly faqs: readonly Faq[];
  readonly next: SitePageSlug | null;
  readonly description: string;
};

const S = SITE_SALE;
const $ = (n: number, cents = false) => `$${cents ? n.toFixed(2) : n}`;

function tabs(slug: string, list: readonly Tab[]): string {
  const id = (i: number) => `t-${slug}-${i + 1}`;
  return `<section class="tabsec rv" aria-label="${esc(list.map((t) => t.name).join(', '))}"><div class="wrap"><div class="tabs" data-auto="8">
${list.map((t, i) => `<input type="radio" name="t-${slug}" id="${id(i)}"${i === 0 ? ' checked' : ''}>`).join('')}
<div class="tl3">${list.map((t, i) => `<label for="${id(i)}"><i></i><small>${i + 1}</small><b>${esc(t.name)}</b></label>`).join('')}</div>
<div class="tp">${list.map((t) => `<div class="pn"><div class="pt2"><h2>${esc(t.title)}</h2><p>${t.text}</p></div><div class="pv">${t.visual}</div></div>`).join('')}</div>
</div></div></section>`;
}

const how = (steps: readonly (readonly [string, string])[]): string =>
  `<section class="how"><div class="wrap"><p class="tag">How it works</p><h2 class="h2">In three steps.</h2><ol class="steps rv">${steps.map(([b, p]) => `<li><b>${esc(b)}</b><p>${p}</p></li>`).join('')}</ol></div></section>`;

const never = ([title, text]: readonly [string, string]): string =>
  `<section class="never"><div class="wrap"><div class="nv rv"><div><p class="tag">What it never does</p><h2 class="h2">${esc(title)}</h2></div><p class="lead">${text}</p></div></div></section>`;

export const faqList = (faqs: readonly Faq[]): string =>
  faqs.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('');
/** V6's questions: the heading on the left, one list beside it. `more`: a door under the list (Home's, to Help). */
export const faqSection = (faqs: readonly Faq[], more = ''): string =>
  `<section class="faq" id="questions" aria-labelledby="faq-h"><div class="wrap qa"><div class="qh"><p class="tag">Before you ask</p><h2 class="h2" id="faq-h">Questions.</h2></div><div class="ql">${faqList(faqs)}${more}</div></div></section>`;

/** A page from its parts. */
export function pageBody(c: Chrome, slug: SitePageSlug, p: PageContent): string {
  const open = `<section class="ph field" aria-labelledby="ph-h"><div class="wrap pg solo">
<div class="pw"><p class="for">${esc(p.kicker)}</p><h1 id="ph-h">${esc(p.title)}</h1><p class="lead">${p.lead}</p><div class="acts"><a class="btn w" href="${esc(c.go.href)}">${esc(c.go.label)}</a></div></div>
</div></section>${p.shot ? `\n<section class="shotband" aria-label="${esc(p.kicker)}, in the app">${p.shot}</section>` : ''}`;
  return `${siteBar(c)}
<main id="content" tabindex="-1">${open}
${p.after ?? ''}${p.tabs ? tabs(slug, p.tabs) : ''}${p.how ? how(p.how) : ''}${p.never ? never(p.never) : ''}${p.more ?? ''}${p.faqs.length ? faqSection(p.faqs) : ''}
${siteEnd(c, p.next)}
</main>`;
}

// ── small paper visuals for the tabs ─────────────────────────────────────────────────────────────────────────────

const paper = (cls: string, inner: string, label: string): string => `<div class="paper ${cls}" role="img" aria-label="${esc(label)}">${inner}</div>`;
const SCALE = `<div class="scale" role="img" aria-label="They asked for ${$(S.asked)}. Your lowest price is ${$(S.lowest)}. The reply offers ${$(S.offered)}, your price for two. Your list price is ${$(S.list)}."><i class="no"></i><i class="ok"></i><span class="t a"><b>${$(S.asked)}</b>asked</span><span class="t f"><b>${$(S.lowest)}</b>lowest</span><span class="t o"><b>${$(S.offered)}</b>offered</span><span class="t li"><b>${$(S.list)}</b>list price</span></div>`;

/** V9's one sale, as paper, in five objects: now on Orders and payments. */
function salePapers(): string {
  const inv = inv4;
  return `<section class="sale" id="sale" aria-labelledby="sale-h"><div class="wrap">
<div class="top"><div><p class="tag">The sale</p><h2 class="h2" id="sale-h">One sale, start to finish.</h2></div><p class="lead">The same Emma, the same ${$(S.total)}, from the first message to your Books.</p></div>
<ol class="papers rv">
<li class="po p1"><div class="paper msg"><p class="ph2"><b>Emma</b> · Instagram</p><p class="bub">I’d like two. Could you do ${$(S.asked)} each?</p><p class="rep">…for two I can do ${$(S.offered)} each, so ${$(S.total)} for both.</p><p class="bub">Perfect, two please!</p></div>
<div class="pc"><small>1</small><b>Sent</b><p>You tap Send, the reply leaves as written, and Emma says yes.</p></div></li>
<li class="po p2"><div class="paper ord"><p class="pt">Order</p><p class="row"><span>Emma</span><span>Instagram</span></p><p class="row"><span>Linen shirt, sand</span><span>${S.qty} × ${$(S.offered, true)}</span></p><p class="sum"><span>Total</span><b>${$(S.total, true)}</b></p><p class="chip">Confirmed by you</p></div>
<div class="pc"><small>2</small><b>Ordered</b><p>Emma’s yes becomes an order, ready for your tap.</p></div></li>
<li class="po p3"><div class="paper inv"><p class="pt">Invoice <span>${inv}</span></p><p class="to">To Emma Clarke</p><p class="row"><span>Linen shirt, sand<br>${S.qty} × ${$(S.offered, true)}</span><b>${$(S.total, true)}</b></p><p class="sum"><span>Due</span><b>${$(S.total, true)}</b></p></div>
<div class="pc"><small>3</small><b>Invoiced</b><p>Confirming drafts the invoice in Books. You check it, then issue it.</p></div></li>
<li class="po p4"><div class="paper inv paid"><p class="pt">Invoice <span>${inv}</span></p><p class="to">To Emma Clarke</p><p class="row"><span>Linen shirt, sand<br>${S.qty} × ${$(S.offered, true)}</span><b>${$(S.total, true)}</b></p><p class="sum"><span>Due</span><b>$0.00</b></p><span class="stamp" aria-label="Paid">Paid</span></div>
<div class="pc"><small>4</small><b>Paid</b><p>When the ${$(S.total)} arrives, it is recorded and the invoice turns to Paid.</p></div></li>
<li class="po p5"><div class="paper led"><p class="lh">Received this month</p><p class="lr"><span>Today</span><span>Emma Clarke · ${inv}</span><b>+${$(S.total, true)}</b></p></div>
<div class="pc"><small>5</small><b>In the books</b><p>Books counts it in what you received this month.</p></div></li>
</ol></div></section>`;
}

/** V9's setting, the control the reader can try: now on You decide. */
export const dialBox = (cls = ''): string => `<div class="dial${cls} rv">
<fieldset><legend>How much Nomi does alone</legend><div class="ch"><label><input type="radio" name="lv" value="1" checked><span><b>Everything waits for me</b></span></label><label><input type="radio" name="lv" value="2"><span><b>Nomi talks without me; prices wait for me</b></span></label><label><input type="radio" name="lv" value="3"><span><b>Nomi also handles prices without me</b><i>The first price for each product still waits for you.</i></span></label></div></fieldset>
<div class="out"><h3>Then, when a customer writes</h3><ul>
<li class="k1"><q>Is the linen shirt in sand?</q><span class="st"><b class="w">Waits for your Send</b><b class="g">Goes out alone</b></span></li>
<li class="k2"><q>How much for two?</q><span class="st"><b class="w">Waits for your Send</b><b class="g">Goes out alone, after that product’s first price</b></span></li>
<li><q>Perfect, two please!</q><span class="st"><b class="x">Waits for your tap, on every setting</b></span></li>
<li><q>Can I talk to a person?</q><span class="st"><b class="x">Comes to you, on every setting</b></span></li></ul></div>
<p class="cap">Every new workspace starts at the first choice. The other two open once enough of your replies have gone out exactly as written. No setting confirms an order.</p></div>`;
const DIAL = `<section class="rules" id="alone" aria-labelledby="alone-h"><div class="wrap">
<div class="rh"><div><p class="tag">The setting</p><h2 class="h2" id="alone-h">Try the setting.</h2></div><p class="lead">You choose, and you can change it at any time.</p></div>
${dialBox()}
<h3 class="r4">Four things no setting changes</h3>
<ol class="rv"><li><h4>The price never goes below your lowest price.</h4><p>Prices and totals are worked out from your own figures. A reply whose number does not match is stopped.</p></li><li><h4>Only the promises you made.</h4><p>A refund, a warranty or a delivery term you did not record is kept out of the reply.</p></li><li><h4>Asked, your customers are told.</h4><p>It writes as your business. A customer who asks what they are talking to is told it is an assistant and can ask for a person. No reply claims to be a person.</p></li><li><h4>What Nomi cannot answer comes to you.</h4><p>Someone asking for a person is told a person will reply. A message that could not be read, or a request to delete their data, gets no reply at all. Either way you are told at once.</p></li></ol>
</div></section>`;

/** Today, as the app opens it (rule 171): Home shows it under "On your side", and Inbox under "Every day". */
export const TODAY_SHOT = shot('today', 'Today in Nomi: 22 conversations, 18 answered by Nomi, 6 orders, sales this month, and the day’s messages hour by hour.');

/** V9's morning, now the app's own Today: on Inbox. */
const MORNING = `<section class="morning" aria-labelledby="morning-h"><div class="wrap mg">
<div class="mt"><p class="tag">Every day</p><h2 class="h2" id="morning-h">The day so far, on one page.</h2><p class="lead">Replies are written as the messages come in. Today shows what Nomi answered, the orders that came in, and who waits for you.</p></div></div>
${TODAY_SHOT}</section>`;



/** The switchboard, unchanged since V7 (the owner's rule): now on Channels, with its wires drawn as it is reached. */
const ROW = 68, HEAD = 33, ROWS = 7, H = HEAD + ROW * ROWS;
const wires = (side: 'l' | 'r'): string => {
  const hub = H / 2;
  let d = '';
  for (let i = 0; i < ROWS; i++) {
    const y = HEAD + ROW * i + 21;
    const at = hub + (i - (ROWS - 1) / 2) * 9;
    d += side === 'l' ? `<path pathLength="1" d="M0 ${y}C50 ${y} 50 ${at} 100 ${at}"/>` : `<path pathLength="1" d="M0 ${at}C50 ${at} 50 ${y} 100 ${y}"/>`;
  }
  return `<div class="wire w${side}" aria-hidden="true"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" focusable="false">${d}</svg></div>`;
};
export function switchboard(mark: string): string {
  return `<section class="where" aria-labelledby="where-h"><div class="wrap">
<div class="hd"><p class="tag">Where it works</p><h2 class="h2" id="where-h">It joins what you already use.</h2></div>
<div class="sw rv">
<div class="l"><h3>Where your customers write</h3><ul><li><b>WhatsApp</b><br><span>text, voice notes, photos</span></li><li><b>Instagram</b><br><span>direct messages</span></li><li><b>Messenger</b><br><span>through your Facebook Page</span></li><li><b>TikTok</b><br><span>direct messages</span></li><li><b>Telegram</b><br><span>your own start link</span></li><li><b>E‑mail</b><br><span>from your own mailbox</span></li><li><b>Chat on your site</b><br><span>a widget for your website</span></li></ul></div>
${wires('l')}<div class="hub">${mark}</div>${wires('r')}
<div class="r"><h3>Where you sell and keep the books</h3><ul><li><b>Shopify</b><br><span>your products, read in</span></li><li><b>WhatsApp catalogue</b><br><span>your products, shown there</span></li><li><b>Stripe</b><br><span>payments, on your own account</span></li><li><b>Xero</b><br><span>books read in and written back</span></li><li><b>QuickBooks</b><br><span>books read in and written back</span></li><li><b>Odoo</b><br><span>books read in and written back</span></li><li><b>Google Sheets</b><br><span>your books kept in a sheet</span></li></ul></div></div>
</div></section>`;
}

// ── the pages ────────────────────────────────────────────────────────────────────────────────────────────────────

const ask = (q: string) => `<q>${esc(q)}</q>`;

export function pageContent(slug: SitePageSlug, v: SiteInput, mark: string): PageContent {
  const alone = listed(languagesAlone());
  const plan = v.pricing?.plans[0] ?? null;
  const days = v.pricing?.trialDays ?? null;
  const start = startOf(v);
  const langFaq: Faq = ['Which languages does it answer in?', `Nomi writes replies in ${esc(alone)}, in the customer’s own language. A message in any other language comes to you with nothing written or sent, and you answer it yourself.`];
  const practiceFaq: Faq = ['Can I try it where nobody is reached?', 'Yes. Practice is a copy of your workspace that can send to no one. Try anything there first.'];
  const dataFaq: Faq = ['Can I get my data out?', 'Yes. Download everything as spreadsheets at any time, delete any one customer’s data, or close the workspace.'];
  const whereFaq: Faq = ['Where do my customers’ messages go?', 'They stay in your Nomi workspace. To write a reply, the text goes to the service that writes it. The privacy page names every company involved, with its country.'];
  const startFaq: Faq = ['How do I start?', `${start.steps.map(esc).join(' ')} ${esc(start.line)}${days && v.pricing?.cardFirst ? ' A sign-up our checks cannot confirm starts without the free days, and is told so before the card is saved.' : ''}`];
  const firstLookFaq: Faq = ['Can I see it answer my own customers first?', 'Yes. Paste up to five messages your customers sent you, and read the replies Nomi would write, before you connect a channel. Nothing is kept or sent.'];
  const booksFaq: Faq = ['Which countries are the books for?', 'The books come with accounts and tax codes for Morocco, the United Kingdom and the United States. Nomi does not file anything with a tax authority.'];

  switch (slug) {
    case 'inbox': return {
      kicker: 'Inbox', title: 'Every customer, in one list.',
      lead: 'WhatsApp, Instagram, Messenger, TikTok, Telegram, e‑mail and the chat on your site arrive in one Inbox. What needs you comes first.',
      description: 'Every customer and every channel in one Inbox, with what needs you first.',
      shot: shot('inbox', 'The Inbox of a clothing shop: Needs you first, with customers on WhatsApp and Instagram, each reply waiting for review.', true),
      tabs: [
        { name: 'Who needs you first', title: 'Needs you, at the top.', text: 'The Inbox opens on what waits for you: a reply for your Send, someone who asked for a person, an order for your tap. Gone quiet shows the customers who stopped writing back.',
          visual: paper('views', '<ul class="vw"><li class="on"><span>Needs you</span><b>8</b></li><li><span>Gone quiet</span><b>1</b></li><li><span>With your assistant</span><b>43</b></li><li><span>With your team</span><b>3</b></li><li><span>Everyone</span><b>61</b></li></ul>', 'The Inbox views: Needs you 8, Gone quiet 1, With your assistant 43, With your team 3, Everyone 61.') },
        { name: 'Notes and snooze', title: 'Notes for your team. Snooze for later.', text: 'Leave a note on a conversation for the people you work with; customers never see it. Snooze a conversation until the day you pick, or mark it done.',
          visual: paper('note', '<p class="nh"><b>Note</b> · Sam, 10:42</p><p class="nt">Layla prefers WhatsApp, not calls.</p><p class="sn">Snoozed until Monday</p>', 'A team note: Layla prefers WhatsApp, not calls. The conversation is snoozed until Monday.') },
        { name: 'One person, every channel', title: 'The same customer, linked.', text: 'When one customer writes from more than one channel, Nomi links them where the WhatsApp number matches, and suggests a link where an e‑mail does. Each channel keeps its own thread.',
          visual: paper('person', '<p class="pp"><span class="a-face">L</span><b>Layla Haddad</b></p><ul class="pch"><li><span>WhatsApp</span><span>2 conversations</span></li><li><span>Instagram</span><span>1 conversation</span></li><li class="sg"><span>E‑mail</span><span>suggested link</span></li></ul>', 'Layla Haddad, linked across WhatsApp and Instagram, with a suggested link to an e-mail address.') },
      ],
      more: MORNING,
      how: [['Connect a channel', 'In Settings, one channel at a time, each with its own sign-in.'], ['Messages arrive', 'Each customer’s messages land in their conversation, and a reply is written for them.'], ['You see what needs you', 'In the Inbox and on Today, and by e‑mail when something waits.']],
      never: ['A conversation you take stays yours.', 'Once a conversation is handed to you, or you take it, Nomi stops answering in it until you hand it back.'],
      faqs: [['Can my team use the Inbox?', 'Yes. Each person has their own sign-in, and notes show who wrote them.'], ['Do customers see my notes?', 'No. Notes stay inside Nomi.'], ['Can I keep using Instagram’s own app?', 'Yes. A reply you type there is kept in the conversation too.'], whereFaq],
      next: 'replies',
    };
    case 'replies': return {
      kicker: 'Replies', title: 'Replies written from what you sell.',
      lead: 'Nomi answers from your own products, prices and notes, in the customer’s own language, and says only what you have recorded.',
      description: 'Replies written from your own products, prices and rules, in the customer’s own language.',
      shot: shot('reply', 'A conversation on WhatsApp: the customer asks for the wrap dress in black, and Nomi’s drafted reply waits above Send, with how Nomi read the message.', true),
      tabs: [
        { name: 'From your products', title: 'Your products, found by their names.', text: 'Add products one by one, paste a list, or read them in from Shopify. A product is found by every name your customers use for it, and its sizes and colours are answered from it.',
          visual: paper('prod', '<p class="pt">Linen shirt</p><p class="row"><span>Also called</span><span>linen top, 亚麻衬衫</span></p><p class="row"><span>Sizes</span><span>S, M, L, XL</span></p><p class="row"><span>Colours</span><span>sand, ink</span></p><p class="row"><span>Price</span><span>$70</span></p>', 'A product: Linen shirt, also called linen top and 亚麻衬衫, sizes S to XL, colours sand and ink, price $70.') },
        { name: 'Prices that hold', title: 'Your prices, never below your lowest.', text: `Discounts come only from your own rules. Emma asked for ${$(S.asked)}; your price for two is ${$(S.offered)}, above your lowest, ${$(S.lowest)}. A reply whose number does not match your figures is stopped.`,
          visual: paper('scl', SCALE, 'The price checked against your figures.') },
        { name: 'Taught your way', title: 'Steps for the situations you know.', text: 'Write a short procedure for a situation, such as a gift order, and Nomi follows its steps. Once you have approved replies, a change you teach is checked against them before it goes live.',
          visual: paper('proc', '<p class="pt">A gift order</p><ol class="pr"><li>Ask for the delivery address.</li><li>Offer gift wrapping.</li><li>Hand to me to confirm.</li></ol>', 'A procedure for a gift order: ask for the delivery address, offer gift wrapping, hand to the owner to confirm.') },
      ],
      more: `<section class="rest" aria-labelledby="rest-h"><div class="wrap">
<p class="tag">Your customers say</p><h2 class="h2" id="rest-h">What else customers write.</h2>
<ul class="say rv">
<li><q lang="zh">这件有大码吗？</q><p><b>In Chinese.</b> Nomi replies in Chinese. A message in a language it does not yet write in comes to you, with nothing sent.</p></li>
<li>${ask('Price?')}<p><b>Under your post.</b> A comment asking the price comes to you with its post and product. You send the reply.</p></li>
<li>${ask('Where is my order #1042?')}<p><b>After the sale.</b> With your Shopify store connected, it is answered from the order itself, once the customer’s e‑mail matches it.</p></li>
<li>${ask('Is it still in stock?')}<p><b>On the shelf.</b> A question about stock comes to you. Only you know what is on the shelf.</p></li>
</ul></div></section>`,
      how: [['Tell it what you sell', 'Your products, your prices, and the notes customers ask about.'], ['Try it in Practice', 'A copy of your workspace that can send to no one.'], ['Let it answer', 'Every reply waits for your Send until you open more.']],
      never: ['It never promises what nobody will do.', 'A reply never says it will check, ask or come back later. When a person is needed, the conversation comes to you.'],
      faqs: [langFaq, firstLookFaq, ['Does it say it is an assistant?', 'When a customer asks, yes, and they can ask for a person. Otherwise it writes as your business. No reply claims to be a person.'], ['Can I choose how it sounds?', 'Yes, once: plain, warm or formal, short or normal replies, and whether it uses emoji.'], practiceFaq],
      next: 'control',
    };
    case 'control': return {
      kicker: 'You decide', title: 'You decide what goes alone.',
      lead: 'Every new workspace starts with every reply waiting for your Send. You open more when you are ready, and some things always come to you.',
      description: 'Choose what Nomi sends alone. Orders, hand-offs and the first price of each product always wait for you.',
      shot: shot('control', 'Settings, Reply permissions: everything waits for me, Nomi talks without me while prices wait for me, or Nomi also handles prices.', true),
      after: DIAL,
      tabs: [
        { name: 'Earned, step by step', title: 'Sending alone is earned.', text: 'The other two choices open once enough of your replies have gone out exactly as you approved them. You can always step back down.',
          visual: paper('ramp', '<ul class="rp"><li class="dn"><b>Everything waits for me</b><span>Where every workspace starts</span></li><li class="dn"><b>Talks without me</b><span>Open: your replies went out as written</span></li><li><b>Also handles prices</b><span>Opens after more of them</span></li></ul>', 'The three choices: everything waits, talks without me (open), also handles prices (opens later).') },
        { name: 'The first price waits', title: 'Each product’s first price is yours.', text: 'Even when prices may go out alone, the first price of each product waits for your word. Change the price, and it waits again.',
          visual: paper('fp', `<p class="nh"><b>Linen shirt</b> · first price</p><p class="nt">…for two I can do ${$(S.offered)} each.</p><p class="chip2">Waits for your Send</p>`, `The first price of the linen shirt, ${$(S.offered)} for two, waits for the owner's Send.`) },
        { name: 'Stop, everywhere', title: 'One Stop, on every channel.', text: 'One Stop holds Nomi on every channel at once. Nothing more goes out without you until you start it again.',
          visual: paper('stop', '<p class="sb"><span class="dot"></span><b>Nomi is stopped</b></p><p class="nt">On WhatsApp, Instagram, Messenger, TikTok, Telegram, e‑mail and your site’s chat.</p><p class="chip">Start again</p>', 'Nomi is stopped on every channel, with a button to start again.') },
      ],
      how: [['Start with everything waiting', 'Each reply is written for you to Send, Edit or hand back to yourself.'], ['Approve as you go', 'Replies that go out as written count toward the next choice.'], ['Open more when you are ready', 'Products first, then prices. Orders and hand-offs stay yours.']],
      never: ['No setting confirms an order.', 'An order always waits for your tap, and a customer who asks for a person always comes to you.'],
      faqs: [['Can I change the setting later?', 'Yes, at any time, up or down.'], ['Will my customers know?', 'If they ask, yes: they are told it is an assistant and can ask for a person. Otherwise it writes as your business.'], ['What if I am away?', 'Whatever waits for you keeps waiting, and you are told by e‑mail.'], practiceFaq],
      next: 'orders',
    };
    case 'orders': return {
      kicker: 'Orders and payments', title: 'From a yes to money in.',
      lead: 'A customer’s yes becomes an order for your tap. Confirming it drafts the invoice in Books, and the payment closes it.',
      description: 'A customer’s yes becomes an order for your tap, its invoice is drafted in Books, and the payment closes it.',
      shot: shot('orders', 'The Orders list: each order with its customer, product, amount and time, confirmed, paid or waiting for payment.', true),
      after: salePapers(),
      more: `<section class="prods" aria-labelledby="prods-h"><div class="wrap"><p class="tag">Products</p><h2 class="h2" id="prods-h">What you sell, with its photos.</h2><p class="lead">Each product with its photo, code and price. Orders, replies and invoices are made from these.</p></div>
${shot('products', 'The Products list of a clothing shop: canvas tote, denim jacket, leather belt, linen shirt and more, each with its photo, code and price.')}</section>`,
      tabs: [
        { name: 'Payment links', title: 'A link to pay, in the chat.', text: 'From an issued invoice, send a payment link into the conversation. It is paid into your own Stripe account, where Stripe serves your country, and the payment is recorded on that invoice.',
          visual: paper('pl', `<p class="nh"><b>Payment link</b> · Stripe</p><p class="row"><span>Order, linen shirt ×2</span><span>${$(S.total, true)}</span></p><p class="chip">Paid</p>`, `A payment link for ${$(S.total)}, paid.`) },
        { name: 'Where is my order?', title: 'Answered from the order itself.', text: 'With your Shopify store connected, a customer asking about an order is answered from that order, once their e‑mail matches it.',
          visual: paper('so', '<p class="bub">Where is my order #1042?</p><p class="rep">It shipped on Tuesday. Here is the tracking link.</p><p class="nh">From Shopify, order #1042</p>', 'A customer asks where order 1042 is, and the reply comes from the Shopify order.') },
        { name: 'Follow-ups', title: 'A follow-up when it goes quiet.', text: 'When a customer has not answered a price, one follow-up in your own words is ready for your Send after the days you choose, one to seven. Nothing goes on its own.',
          visual: paper('fu', '<p class="nh"><b>Follow-up</b> · after 3 days</p><p class="nt">Hi Layla, just checking whether the cardigan is still of interest.</p>', 'A follow-up after three days, in the owner’s own words.') },
      ],
      how: [['A yes', 'The customer agrees in the chat.'], ['Your tap', 'The order waits for you to confirm it, on every setting.'], ['In the books', 'The invoice is drafted for you to check and issue, and turns to Paid when the money is recorded.']],
      never: ['It never moves money.', 'Nomi never charges, refunds or transfers anything. A payment goes to your own account, and anything owed back is shown to you.'],
      faqs: [['Do I need Stripe?', 'No. You can record a payment yourself, and the invoice turns to Paid.'], ['Which countries can use payment links?', 'Those Stripe serves. Nomi offers payment links only where they can be used.'], ['Who is the invoice made out to?', 'To the customer who ordered, as a customer in your books. You can choose one stand-in customer for every order instead, and you can change a draft before you issue it.'], booksFaq],
      next: 'copilot',
    };
    case 'copilot': return {
      kicker: 'Copilot', title: 'Ask about your business.',
      lead: 'Copilot answers your questions about your customers, your sales, your calendar and Nomi’s work. Every figure comes from your own records, and anything not recorded is said plainly.',
      description: 'Copilot answers questions about your customers and your sales from your own records.',
      shot: shot('copilot', 'Copilot answering “Who is waiting for me?” from the shop’s records: eight customers, each with what they wait for.', true),
      tabs: [
        { name: 'Who is waiting', title: 'Who is waiting for you?', text: 'Ask who needs you, and Copilot lists them from your Inbox, with what each one waits for.',
          visual: paper('cq', '<p class="you">Who is waiting for me?</p><p class="nt">Three people: one asked for a person, one price waits for your Send, one order waits for your tap.</p>', 'Who is waiting for me? Three people.') },
        { name: 'What you sold', title: 'How much did you sell?', text: 'Ask about this month’s sales, who has gone quiet, or what is on your calendar. The answer is read from your own records, never guessed.',
          visual: paper('cq', '<p class="you">How much did we sell this month?</p><p class="nt">The answer, from the orders and invoices you recorded.</p>', 'How much did we sell this month? Answered from your recorded orders and invoices.') },
        { name: 'Your history', title: 'Kept only if you want it.', text: 'Keep your Copilot conversations to look back on, or not. No one can read another person’s, and you can delete yours at any time.',
          visual: paper('cq', '<p class="nh"><b>Copilot history</b></p><p class="nt">Keep your Copilot conversations? You can turn it off and delete them at any time.</p>', 'Copilot history: kept only if you allow it.') },
      ],
      how: [['Open Copilot', 'From the rail, or beside a conversation.'], ['Ask in your own words', 'About customers, sales, the calendar or Nomi’s work.'], ['Read the answer', 'Every figure comes from your records.']],
      never: ['Copilot never writes to your customers.', 'Copilot answers you. Nomi is the one that answers customers.'],
      faqs: [['What can I ask?', 'Who is waiting for you, how much you sold this month, who has gone quiet, how fast you reply, and what is on your calendar.'], ['Is what I ask kept?', 'Only if you allow it, and you can delete it at any time.'], whereFaq],
      next: 'books',
    };
    case 'books': return {
      kicker: 'Books', title: 'Every sale in the books.',
      lead: 'Invoices, payments, the bank and reports, kept from the same records as your conversations.',
      description: 'Invoices, payments, bank matching and reports in plain words, kept from the same records as your sales.',
      shot: shot('books', 'Books, Get paid: the invoices list, each with its customer, dates, total, what is still owed, and Open or Paid.', true),
      tabs: [
        { name: 'Invoices and payments', title: 'Invoices that close themselves.', text: 'Numbered invoices and credit notes, payments and receipts. A confirmed order drafts its invoice to the customer who ordered. Issued, it goes to them by e‑mail as a PDF, with your payment terms, and recording the money marks it paid.',
          visual: paper('inv paid', `<p class="pt">Invoice <span>${inv4}</span></p><p class="row"><span>Linen shirt ×2</span><b>${$(S.total, true)}</b></p><p class="sum"><span>Due</span><b>$0.00</b></p><span class="stamp" aria-label="Paid">Paid</span>`, `An invoice for ${$(S.total)}, paid.`) },
        { name: 'Bank and cash', title: 'The bank, matched line by line.', text: 'Bring in a bank statement and match each line to an invoice or a bill. Cash, what is owed and profit stay current to today.',
          visual: paper('bk', `<p class="nh"><b>Bank line</b> · E. Clarke</p><p class="row"><span>Received</span><b>${$(S.total, true)}</b></p><p class="chip">Matched to ${inv4}</p>`, `A bank line of ${$(S.total)} matched to invoice ${inv4}.`) },
        { name: 'Reports in plain words', title: 'What you made, in plain words.', text: 'What you made, money in and out, and tax you owe, each as a page or a spreadsheet. A summary of the month arrives by e‑mail, and ad spend sits beside sales.',
          visual: paper('rpt', '<p class="pt">This month</p><p class="row"><span>Money in</span><span>$1,890</span></p><p class="row"><span>Money out</span><span>$770</span></p><p class="sum"><span>Profit</span><b>$1,120</b></p>', 'This month: money in $1,890, money out $770, profit $1,120.') },
      ],
      more: `<section class="kept2"><div class="wrap"><div class="k2c rv"><div><p class="tag">Countries</p><h2 class="h2">For three countries.</h2><p class="lead">Accounts and tax codes for Morocco, the United Kingdom and the United States. Nomi does not file anything with a tax authority.</p></div>
<ul><li><b>Your accountant</b><span>Their own sign-in. Reads and downloads the books, never posts.</span></li><li><b>QuickBooks, Xero and Odoo</b><span>Books read in and written back.</span></li><li><b>Google Sheets</b><span>Your books kept in a sheet.</span></li><li><b>The year’s close</b><span>Once the year has ended, closed and locked.</span></li></ul></div></div></section>`,
      how: [['Choose your country', 'The accounts and tax codes come with it.'], ['Sell as usual', 'Confirmed orders draft their invoices.'], ['Record and match', 'Payments, receipts and bank lines, each matched once.']],
      never: ['Nothing is filed for you.', 'Nomi keeps the books; filing is yours or your accountant’s. Your accountant reads and downloads, and never posts.'],
      faqs: [booksFaq, ['Can an invoice go to my customer?', 'Yes. An issued invoice goes to the customer by e‑mail as a PDF, with your payment terms and details, or into the order’s chat. An overdue one gets a reminder.'], ['Can my accountant see the books?', 'Yes, with their own sign-in. They read and download the books, and never post.'], ['Can I keep my books in QuickBooks, Xero or Odoo?', 'Yes. Read them in and write them back, or keep them in a Google Sheet.'], dataFaq],
      next: 'channels',
    };
    case 'channels': return {
      kicker: 'Channels', title: 'Where your customers already write.',
      lead: 'Connect the channels you use, one at a time. Every message lands in one Inbox, answered from the same products and rules.',
      description: 'WhatsApp, Instagram, Messenger, TikTok, Telegram, e-mail and your site’s chat, in one Inbox.',
      after: `${switchboard(mark)}
<section class="chs"><div class="wrap"><ul class="chg rv">
<li><b>WhatsApp</b><p>Your own number, connected by you. Text, voice notes and photos come in; replies, and products from your WhatsApp catalogue, go out.</p></li>
<li><b>Instagram</b><p>Direct messages, story replies and shared posts. A comment asking the price comes to you with its post and product.</p></li>
<li><b>Messenger</b><p>Messages to your Facebook Page, in the same Inbox.</p></li>
<li><b>TikTok</b><p>Direct messages to your account.</p></li>
<li><b>Telegram</b><p>Your own start link, for customers who prefer it.</p></li>
<li><b>E‑mail</b><p>From your own mailbox, answered in the same way.</p></li>
<li><b>Chat on your site</b><p>A small widget for your website, with no other service to sign up for.</p></li>
</ul></div></section>`,
      how: [['Open Settings', 'Channels shows every channel and its state.'], ['Connect one', 'Each with its own sign-in. Nomi checks a workspace’s first connection before it goes live.'], ['Messages arrive', 'In the Inbox, every channel in one list.']],
      faqs: [['Can I keep using Instagram’s own app?', 'Yes. A reply you type there is kept in the conversation too.'], ['Do I need a new WhatsApp number?', 'No. You connect your own business number.'], whereFaq],
      next: 'pricing',
    };
    case 'pricing': {
      const extra = plan?.extraAmountMinor ? sitePrice(plan.extraAmountMinor, plan.currency) : null;
      const priceBlock = plan
        ? `${priceSheet(v, mark)}
<section class="howstart"><div class="wrap hs2"><div><p class="tag">How you start</p><h2 class="h2">From sign-up to your first customer.</h2></div><div><ol class="path">${start.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol><p class="note">${esc(start.line)}</p></div></div></section>
<section class="incl"><div class="wrap"><p class="tag">Everything is in it</p><h2 class="h2">One plan, every part.</h2><ul class="kept rv">${PRODUCT_PAGES.map((p) => `<li><b>${esc(p.name)}</b><span>${esc(p.line)}.</span></li>`).join('')}<li><b>Books</b><span>Invoices, payments, bank and reports.</span></li></ul></div></section>`
        : `<section class="price"><div class="wrap"><p class="lead">The price is not published yet. Ask for access, and we will tell you before anything is charged.</p></div></section>`;
      return {
        kicker: 'Pricing', title: 'What it costs.',
        lead: plan ? `One plan, with everything in it. ${esc(sitePrice(plan.amountMinor, plan.currency))} a month.` : 'One plan, with everything in it.',
        description: 'One plan with everything in it.',
        after: priceBlock,
        faqs: [
          ...(plan ? [[`What counts toward the ${plan.customersAMonth}?`, `Each customer who is sent a reply in a month counts once, however many messages they send, whether Nomi sent it alone or you approved it. A draft you throw away never counts. Months are counted in UTC.`] as Faq] : []),
          ...(plan && extra ? [[`What happens after ${plan.customersAMonth}?`, `Once the plan is paid, Nomi keeps answering, and each further customer that month costs ${esc(extra)}, added to your next invoice. You can set a limit on how many, and you are told before you reach the ${plan.customersAMonth}.`] as Faq] : []),
          startFaq, ['Can I stop?', 'Yes. The data page in Settings downloads everything and closes the workspace.'], dataFaq,
        ],
        next: 'trust',
      };
    }
    case 'trust': return {
      kicker: 'What stays yours', title: 'The rules that never move.',
      lead: 'These hold on every setting. They are why it is safe to let Nomi answer.',
      description: 'The rules no setting changes: your word before anything leaves, an assistant that says it is one when asked, and your data yours.',
      after: `<section class="rules6"><div class="wrap"><ol class="six rv">
<li><h2>Nothing leaves without your word, until you allow it.</h2><p>Every new workspace starts with every reply waiting for your Send. Orders always wait for your tap.</p></li>
<li><h2>It says it is an assistant when asked.</h2><p>It writes as your business. Asked what they are talking to, a customer is told the truth and can ask for a person. No reply claims to be a person.</p></li>
<li><h2>Your prices hold.</h2><p>Never below your lowest price. A reply whose number does not match your figures is stopped.</p></li>
<li><h2>A customer can ask for their data to be deleted.</h2><p>The request comes to you with no reply sent, and their data is deleted in one place. <a href="/data-deletion">How it works</a></p></li>
<li><h2>Your data is yours.</h2><p>Download everything as spreadsheets at any time, or close the workspace.</p></li>
<li><h2>Every company involved is named.</h2><p>The privacy page names each company that handles your messages, with its country. <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></p></li>
</ol></div></section>`,
      faqs: [whereFaq, dataFaq, ['Does a customer know they are talking to an assistant?', 'When they ask, yes, and they can ask for a person. Otherwise it writes as your business.']],
      next: 'help',
    };
    case 'help': {
      const groups: [SitePageSlug, readonly Faq[]][] = (['inbox', 'replies', 'control', 'orders', 'copilot', 'books', 'channels', 'pricing'] as const)
        .map((s): [SitePageSlug, readonly Faq[]] => [s, pageContent(s, v, mark).faqs]);
      // A question several pages ask is answered once, under the first page that asks it. The trust page's own
      // questions come last, so the ones no other page asks are kept.
      const asked = new Set<string>();
      const once = groups.concat([['trust', pageContent('trust', v, mark).faqs]])
        .map(([s, f]): [SitePageSlug, readonly Faq[]] => [s, f.filter(([q]) => !asked.has(q) && Boolean(asked.add(q)))])
        .filter(([, f]) => f.length > 0);
      return {
        kicker: 'Help', title: 'Questions, answered.',
        lead: 'Every question from every page, in one place.',
        description: 'Answers to the questions people ask about Nomi.',
        after: `<section class="faq hlp"><div class="wrap">${once.map(([s, f]) => `<div class="hg2"><h2><a href="${esc(hrefOf(v.path === '/' ? '' : '/site', s))}">${esc(pageOf(s).name)}</a></h2><div>${faqList(f)}</div></div>`).join('')}</div></section>`,
        faqs: [],
        next: null,
      };
    }
  }
}

/** V6's price: the figure, and beside it the month's invoice with everything on it. Drawn only from the operator's plan
 * row (rule 75): no figure is typed here. A plan that limits its team or assistants says so on its own line. */
export function priceSheet(v: SiteInput, mark: string, more = ''): string {
  const plan = v.pricing?.plans[0] ?? null;
  if (!plan) return '';
  const days = v.pricing?.trialDays ?? null;
  const amt = sitePrice(plan.amountMinor, plan.currency);
  const extra = plan.extraAmountMinor ? sitePrice(plan.extraAmountMinor, plan.currency) : null;
  const per = plan.period === 'year' ? 'a year' : 'a month';
  const rows: (readonly [string, string])[] = [
    ['Nomi, on every channel you connect', 'Included'],
    ['Inbox, Today, Customers and Products', 'Included'],
    ['Copilot', 'Included'],
    ['Books: invoices, spending, bank matching, reports', 'Included'],
    [plan.seats ? `Your team, up to ${plan.seats} people` : 'Your team, and a sign-in for your accountant', 'Included'],
    [`${plan.customersAMonth} customers a month`, 'Included'],
    ...(extra ? [['Each further customer that month', `${extra} each`] as const] : []),
  ];
  return `<section class="price" id="price" aria-labelledby="price-h"><div class="wrap cols">
<div class="l"><p class="tag">The price</p><h2 class="h2" id="price-h">One price. Everything in it.</h2><p class="amt">${esc(amt)}<small>${per}</small></p>
<p class="pnote">${days ? `${days} days free, counted from the day your first channel can reach your customers. Nothing is charged before they end.` : esc(startOf(v).line)}</p>
<div class="acts"><a class="btn" href="${esc(v.signUp ?? v.request ?? '/request')}">${esc(startLabel(v))}</a>${more}</div></div>
<div class="bill rv"><p class="bh"><b>Invoice</b><span>To your business, ${per === 'a year' ? 'each year' : 'each month'}</span></p>
<ul>${rows.map(([a, b]) => `<li><span>${esc(a)}</span><span>${esc(b)}</span></li>`).join('')}</ul>
<p class="btot"><span>Total</span><b>${esc(amt)}</b></p><p class="bf">In ${esc(plan.currency.toUpperCase())}.${extra ? ' Further customers are added to the next invoice.' : ''}</p><span class="bseal" aria-hidden="true">${mark}</span></div>
</div></section>`;
}

/** The pricing button's words: the same rule as the bar's button. */
function startLabel(v: SiteInput): string {
  const days = v.pricing?.trialDays ?? null;
  if (v.signUp) return days ? 'Try it free' : 'Create your workspace';
  return days ? 'Request a trial' : 'Request access';
}
