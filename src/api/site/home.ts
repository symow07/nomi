import { esc } from '../web/layout.js';
import { siteBar, siteEnd, hrefOf, type Chrome, type SitePageSlug } from './shell.js';
import { shot } from './pictures.js';
import { SITE_SALE, languagesAlone, listed, startOf } from './facts.js';
import { faqSection, switchboard, dialBox, TODAY_SHOT, priceSheet } from './pages.js';
import type { SiteInput } from './site.js';

/**
 * HOME, IN V6'S SHAPE (the owner, 2026-12-08: "the best version that I see so far was V6, but what I wanted to have is
 * all the additional informations … and also the multiple page thing"). V6's order, section by section: the seal slip;
 * the rest of that sale, playing; the other half, the books; everything one sale could not show, and who is on your
 * side; the switchboard; six rules beside the setting; one price; the questions; the last word. What the later
 * versions added is in it: the sale's true figures ($50 asked, $56 lowest, $63 offered), the app's own pictures (rule
 * 171) in place of a recording, the setting a reader can try, Today, the price read from the operator's plan with the
 * further customers and the trial's clock, the free first look, invoices to the customer who ordered, and a door from
 * each section to the page that tells the rest.
 *
 * Every sentence is true of a brand-new workspace on day one (rule 12 as V9 amended it), as on the other pages.
 */

type Faq = readonly [question: string, answer: string];
const S = SITE_SALE;
const $ = (n: number): string => `$${n}`;

/** The steps under Emma's record, lit one after another on a sixteen-second clock. */
const STEPS: readonly (readonly [name: string, on: string, text: string])[] = [
  ['Written', '0 6.9', `Emma asks for two at ${$(S.asked)}. The reply is written from your prices, above your lowest, ${$(S.lowest)}.`],
  ['Sent', '6.9 10.2', 'You tap Send. It leaves as written, and Emma says yes.'],
  ['Ordered', '10.2 13.4', 'Emma’s yes becomes an order. It waits for your tap, on every setting.'],
  ['Invoiced', '13.4 16', 'Confirming drafts the invoice in Books, made out to Emma. You check it and issue it.'],
];

export function homeBody(c: Chrome, v: SiteInput, mark: string, filters: string): string {
  const to = (slug: SitePageSlug): string => esc(hrefOf(c.base, slug));
  const btn = (cls = ''): string => `<a class="btn${cls}" href="${esc(c.go.href)}">${esc(c.go.label)}</a>`;
  const days = v.pricing?.trialDays ?? null;
  const plan = v.pricing?.plans[0] ?? null;
  const start = startOf(v);
  const alone = listed(languagesAlone());

  const hero = `<section class="hero field" id="top" aria-labelledby="hero-h"><div class="wrap hg">
<div class="hl"><h1 id="hero-h"><span>Every message <br><u>answered.</u></span> <span>Every sale <br>in the books.</span></h1></div>
<div class="pile"><input class="seal-in" type="checkbox" id="seal" aria-label="Send this reply">
<div class="slip">
<div class="sh"><b>Emma</b><span>on Instagram</span><span class="tm">16:44</span></div>
<p class="ask">I’d like two. Could you do ${$(S.asked)} each?</p>
<p class="lab"><span class="l1">Written for you, from your prices</span><span class="l2">Sent, on your word</span></p>
<p class="draft">I can’t go as low as ${$(S.asked)}, but for two I can do ${$(S.offered)} each, so ${$(S.total)} for both. Does that work for you?</p>
<div class="scale" role="img" aria-label="They asked for ${$(S.asked)}. Your lowest price is ${$(S.lowest)}. The reply offers ${$(S.offered)}, your price for two. Your list price is ${$(S.list)}."><i class="no"></i><i class="ok"></i><span class="t a"><b>${$(S.asked)}</b>asked</span><span class="t f"><b>${$(S.lowest)}</b>lowest</span><span class="t o"><b>${$(S.offered)}</b>offered</span><span class="t li"><b>${$(S.list)}</b>list price</span></div>
<div class="act"><div class="txt"><div class="wait"><b>Nothing leaves without your word.</b><span class="hint">Tap the seal to send it</span></div>
<div class="after"><p class="yes bub">Perfect, two please!</p><p class="nxt">The order waits for your tap too. <a href="#sale">See the rest of this sale</a></p></div></div>
<label class="sealb" for="seal"><span class="tg"></span><span class="mk">${mark}</span></label></div>
</div></div>
<div class="hs"><p class="sub">Nomi is the assistant for businesses that sell over social media. It answers your customers from your own products and prices, sends nothing you have not allowed, and keeps the books for every sale.</p>
<div class="acts">${btn(' w')}<a class="lnk" href="#sale">Watch the sale</a></div>${days ? `<p class="hnote">${days} days free, from your first channel that reaches customers.</p>` : ''}</div>
</div></section>`;

  const film = `<section class="film" id="sale" aria-labelledby="sale-h"><div class="wrap">
<div class="top"><div><p class="tag">Inside Nomi</p><h2 class="h2" id="sale-h">The rest of that sale.</h2></div><p class="lead">A demo shop, Halden Studio, in the app as it is.</p></div>
</div>
<div class="fl2" data-loop="16">${shot('sale', 'Emma Clarke’s record in Nomi: her questions on Instagram, Nomi’s replies, and the reply for two at $63 each waiting for you, beside her details.')}
<div class="wrap">
<ol class="fsteps">${STEPS.map(([name, on, text], i) => `<li><span class="fb"><i${i === STEPS.length - 1 ? ' class="z"' : ''} data-on="${on}"></i></span><small>${i + 1}</small><b>${esc(name)}</b><p>${esc(text)}</p></li>`).join('')}</ol></div></div>
<div class="wrap"><div class="acts">${btn()}<a class="lnk" href="${to('orders')}">Orders and payments</a><a class="lnk" href="${to('replies')}">How replies are written</a></div>
</div></section>`;

  const books = `<section class="bk6" id="books" aria-labelledby="bk-h"><div class="wrap bkg">
<div class="bt"><p class="tag">Books</p><h2 class="h2" id="bk-h">The other half: your books.</h2><p class="lead">Every sale is already in these pages. Nothing is typed in twice.</p>
<ul class="bl3"><li><b>Invoices</b><span>Numbered, issued, and sent to your customer by e‑mail as a PDF, with your payment terms. Marked paid when the money lands. Credit notes too.</span></li>
<li><b>Cash, owed, profit</b><span>One page, current to today. Bank statements are matched line by line to invoices and bills.</span></li>
<li><b>Reports in plain words</b><span>What you made. Money in and out. Tax you owe. Each opens as a page or a spreadsheet.</span></li></ul></div>
</div>
${shot('books', 'Books, Get paid: the invoices list, each with its customer, dates, total, what is still owed, and Open or Paid.')}
<div class="wrap"><ul class="b4 rv"><li><b>The month, by e‑mail</b><span>A summary of the month arrives in your inbox.</span></li><li><b>Ad spend beside sales</b><span>What you spent on ads each month, next to what you sold.</span></li><li><b>Your accountant</b><span>Their own sign-in. Reads and downloads the books, never posts.</span></li><li><b>Three countries</b><span>Accounts and tax codes for Morocco, the United Kingdom and the United States.</span></li></ul>
<div class="acts"><a class="lnk" href="${to('books')}">Learn more about Books</a></div></div></section>`;

  const say: readonly (readonly [string, string, string, string, string?])[] = [
    ['In Chinese', '这件有大码吗？', 'Your customer’s language', `Replies are written in ${esc(alone)}, in the language the customer wrote in. Any other language comes to you, with nothing sent.`, 'zh'],
    ['Under your post', 'Price?', 'Instagram comments', 'A comment asking the price comes to you with its post and product. You send the reply.'],
    ['In the chat', 'Can I pay by card?', 'Payment links', 'From an issued invoice, a link into the chat, paid into your own Stripe account where Stripe serves your country. The payment finds its invoice.'],
    ['After the sale', 'Where is my order?', 'Shopify orders', 'With your store connected, answered from the order itself, once the customer’s e‑mail matches it.'],
    ['Three days of silence', 'Let me think about it.', 'Follow-ups', 'One follow-up in your own words, ready for your Send after the days you choose. Nothing goes on its own.'],
    ['On the shelf', 'Is it still in stock?', 'Stock', 'A question about stock comes to you. Only you know what is on the shelf.'],
  ];
  const side: readonly (readonly [string, string, string, string])[] = [
    ['In the evening', 'A customer is waiting for you.', 'Told by e‑mail', 'Whatever waits for you, you hear about by e‑mail, with Nomi closed.'],
    ['Someone on your team', 'I’ll take this one.', 'Your team, each with a sign-in', 'Anyone on the team can take a conversation over, and hand it back.'],
    ['You', 'Stop.', 'One Stop', 'Every channel goes quiet at once. Nothing more goes out until you start it again.'],
  ];
  const rest = `<section class="rest6" aria-labelledby="rest-h"><div class="wrap">
<p class="tag">The rest</p><h2 class="h2" id="rest-h">And everything one sale could not show.</h2>
<h3 class="sub6">Your customers say</h3>
<ul class="g6 rv">${say.map(([ctx, q, title, text, lang]) => `<li><small>${esc(ctx)}</small><q${lang ? ` lang="${lang}"` : ''}>${esc(q)}</q><b>${esc(title)}</b><p>${text}</p></li>`).join('')}</ul>
<div class="ys"><div class="ysl"><h3 class="sub6">On your side</h3><ul class="g6">${side.map(([ctx, q, title, text]) => `<li><small>${esc(ctx)}</small><q>${esc(q)}</q><b>${esc(title)}</b><p>${esc(text)}</p></li>`).join('')}</ul></div>
</div></div>
${TODAY_SHOT}<div class="wrap"><p class="cap2 shotcap">Today: what Nomi answered, the orders that came in, and who waits for you.</p>
<div class="acts"><a class="lnk" href="${to('inbox')}">The Inbox</a><a class="lnk" href="${to('copilot')}">Copilot</a></div>
</div></section>`;

  const where = `${switchboard(mark).replace('</div>\n</div></section>', `</div>\n<div class="acts mid"><a class="lnk" href="${to('channels')}">See every channel</a></div>\n</div></section>`)}`;

  const SIX: readonly (readonly [string, string])[] = [
    ['Nothing goes out until you allow it.', 'Every reply waits for your Send until you choose otherwise. Sending alone opens only after enough replies went out exactly as written.'],
    ['The price never goes below your lowest.', 'Prices and totals are worked out from your own figures. A reply whose number does not match is stopped.'],
    ['An order always waits for you.', 'No setting lets Nomi confirm an order. The first price of each product waits for you too.'],
    ['Only the promises you made.', 'A refund, a warranty or a delivery term you did not record is kept out of the reply.'],
    ['Asked, your customers are told.', 'It writes as your business. A customer who asks what they are talking to is told it is an assistant and can ask for a person. No reply claims to be a person.'],
    ['When it cannot answer, it hands over.', 'Someone asking for a person is told a person will reply. A message that could not be read, or a request to delete their data, gets no reply at all. Either way you are told at once.'],
  ];
  const rules = `<section class="rl6" id="rules" aria-labelledby="rules-h"><div class="wrap">
<div class="r6"><div class="r6t"><p class="tag">What stays yours</p><h2 class="h2" id="rules-h">Six rules Nomi keeps.</h2><p class="lead">They are built into the product. You do not have to remember to switch them on.</p></div>
${dialBox(' v')}</div>
<ol class="six rv">${SIX.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ol>
<div class="acts"><a class="lnk" href="${to('control')}">How you decide</a><a class="lnk" href="${to('trust')}">What stays yours</a></div>
</div></section>`;

  const price = plan ? priceSheet(v, mark, `<a class="lnk" href="${to('pricing')}">See pricing</a>`) : '';

  const faqs: readonly Faq[] = [
    ['Does it send anything without me?', 'Not until you choose to let it. You start with every reply waiting for your Send. Later you can let it answer alone, then also handle prices inside your limits. Orders always wait for you.'],
    ['Which languages does it answer in?', `Nomi writes replies in ${esc(alone)}, in the customer’s own language. A message in any other language comes to you with nothing written or sent, and you answer it yourself.`],
    ['Can I see it answer my own customers first?', 'Yes. Paste up to five messages your customers sent you, and read the replies Nomi would write, before you connect a channel. Nothing is kept or sent.'],
    ['Where do my customers’ messages go?', 'They stay in your Nomi workspace. To write a reply, the text goes to the service that writes it. The privacy page names every company involved, with its country.'],
    ['Which countries are the books for?', 'The books come with accounts and tax codes for Morocco, the United Kingdom and the United States. Nomi does not file anything with a tax authority.'],
    ['Can I try it where nobody is reached?', 'Yes. Practice is a copy of your workspace that can send to no one. Try anything there first.'],
    ['Can I get my data out?', 'Yes. Download everything as spreadsheets at any time, delete any one customer’s data, or close the workspace.'],
    ['How do I start?', `${start.steps.map(esc).join(' ')} ${esc(start.line)}`],
  ];
  const questions = faqSection(faqs, `<div class="acts"><a class="lnk" href="${to('help')}">Every question, on Help</a></div>`);

  return `${filters}${siteBar(c)}
<main id="content" tabindex="-1">
${hero}
${film}
${books}
${rest}
${where}
${rules}
${price}
${questions}
${siteEnd(c, null)}
</main>`;
}

