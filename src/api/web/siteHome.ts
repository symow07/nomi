import { readdirSync, readFileSync } from 'node:fs';
import { markSmall } from '../../core/owner/brand.js';
import type { SitePricing } from '../../db/billing.js';
import { priceText } from '../../core/billing/status.js';
import { publicFrame, esc } from './layout.js';
import { brandSvg, type BrandLogo } from './brandLogos.js';
import { solarSvg } from './icons.js';

/**
 * THE PUBLIC SITE, REBUILT (finding F45). The owner's brief of 2026-11-27, the inventory approved 2026-11-28 09:46 UTC,
 * the change of direction at 15:12 UTC and the pick at 20:52 UTC:
 *
 *   - English only. Languages are said once, in a feature line and in the questions.
 *   - An Intercom-like order of sections, in Nomi's own words and art: a dark band with the seal's magentas behind the
 *     first screen (headline left, words and buttons right, the Inbox spilling out of it); the demo of a reply being
 *     made; the two products side by side; feature blocks, each a large screenshot on a blush tile with "Learn more";
 *     the one customer record that sales and the books share; the integrations; the price, shown openly; "What stays
 *     yours" in place of testimonials; the questions; a closing call over the dark band again.
 *   - Blush tiles are light tints only: no dark patch, smooth gradients (the owner, 20:52 UTC).
 *
 * Every claim maps to a line of the inventory (docs/SITE-CLAIMS.md). No figure of the product's performance, no
 * invented testimonial, logo or number, nothing "coming soon". The screenshots are the app itself, taken from an
 * invented clothing brand on a local instance (src/demo/siteDemo.ts, tools/site-shots.mjs).
 */

export type SiteHomeInput = {
  /** This page's own address, for the brand link. */
  readonly path: string;
  /** The address a trial request is written to (hello@). Absent, the trial buttons are not drawn. */
  readonly contact: string | null;
  readonly signIn: string;
  readonly noindex: boolean;
  /** The plans on offer, from the operator's `plans` rows. Absent: the price section says how to ask for it. */
  readonly pricing: SitePricing | null;
};

// ── The demo ──────────────────────────────────────────────────────────────────────────────────────────────────────
// One conversation, scripted in the page (no model call). The disclosure is the product's own sentence
// (src/core/conversation/disclosure.ts), as a customer gets it on the first reply sent alone.

const BUSINESS = 'Halden Studio';
const ASSISTANT = 'Lily';
type Line = { readonly who: 'customer' | 'shop'; readonly text: string };
export const DEMO = {
  customer: 'Emma',
  lines: [
    { who: 'customer', text: 'Hi! Is the linen shirt still in sand, size M?' },
    { who: 'shop', text: `Hi, I'm ${ASSISTANT}, ${BUSINESS}'s AI assistant. If you'd like a person from our team, just say so and they'll reply as soon as they can.` },
    { who: 'shop', text: 'Yes, sand in M is in stock. It’s $68.' },
    { who: 'customer', text: 'I’d like two. Could you do $50 each?' },
  ] as readonly Line[],
  draft: 'I can’t go as low as $50, but for two I can do $58 each, so $116 for both. Does that work for you?',
  after: 'Perfect, two please!',
  prices: { asked: 50, floor: 58 },
} as const;

// ── The screenshots ───────────────────────────────────────────────────────────────────────────────────────────────

const SHOT_DIR = new URL('../../../assets/site/', import.meta.url);
const SHOT_NAME = /^[a-z]+\.(wide|phone)\.webp$/;
const SHOTS: ReadonlySet<string> = (() => {
  try { return new Set(readdirSync(SHOT_DIR).filter((f) => SHOT_NAME.test(f))); } catch { return new Set(); }
})();
const shotBytes = new Map<string, Buffer>();
/** A site picture by its exact name, or null. */
export function siteShotAt(file: string): Buffer | null {
  if (!SHOTS.has(file)) return null;
  let b = shotBytes.get(file);
  if (!b) { b = readFileSync(new URL(file, SHOT_DIR)); shotBytes.set(file, b); }
  return b;
}

/**
 * One place in the app: the wide picture, and the phone's on a narrow screen. `first` is the hero's: fetched at once
 * and first (it is the largest thing on the first screen, so it decides the LCP); every other picture waits its turn.
 */
function shot(name: string, alt: string, o: { readonly first?: boolean; readonly phoneToo?: boolean } = {}): string {
  const wide = `${name}.wide.webp`, phone = `${name}.phone.webp`;
  if (!SHOTS.has(wide)) return '';
  const load = o.first ? 'fetchpriority="high"' : 'loading="lazy"';
  return `<picture>${o.phoneToo !== false && SHOTS.has(phone) ? `<source media="(max-width: 40rem)" srcset="/assets/site/${phone}" width="780" height="1688">` : ''}`
    + `<img src="/assets/site/${wide}" alt="${esc(alt)}" width="2880" height="1800" ${load} decoding="async"></picture>`;
}

// ── The page ──────────────────────────────────────────────────────────────────────────────────────────────────────

const GRAIN = `<svg class="grain" aria-hidden="true" focusable="false"><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 0"/></filter><rect width="100%" height="100%" filter="url(#grain)"/></svg>`;
const ARROW = '<span aria-hidden="true">→</span>';

type Block = { readonly id: string; readonly kicker: string; readonly title: string; readonly body: string; readonly shot: string; readonly alt: string; readonly more: string };
const BLOCKS: readonly Block[] = [
  { id: 'today', kicker: 'Sales assistant', title: 'Today shows who needs you, in one look',
    body: 'Replies waiting for your tap come first, each with the draft ready to send. Below them: what your assistant handled, and how sales and the books stand this month.',
    shot: 'today', alt: 'Today: a drafted reply to Emma Clarke waiting for Send, two more replies to review, and this month’s sales and books.', more: 'features#answer' },
  { id: 'prices', kicker: 'Sales assistant', title: 'Your products, your prices, your limits',
    body: 'Add products from a price list, a photo of one, your online store or a file, and tick each line before it is saved. Set the lowest price you accept: no quote goes under it, whatever the customer says.',
    shot: 'products', alt: 'Products: five items of Halden Studio, each with its price per item.', more: 'features#sell' },
  { id: 'customers', kicker: 'Sales assistant', title: 'Everyone who wrote, in one list',
    body: 'Each customer with their conversations, orders, labels and what they asked about, whichever channel they used. Hand a conversation to a teammate, or take it over and hand it back.',
    shot: 'customers', alt: 'Customers: the people who wrote to Halden Studio, with their channel and last message.', more: 'features#team' },
  { id: 'invoices', kicker: 'Books', title: 'An order becomes its invoice in one step',
    body: 'Issue and number invoices, send one in the chat it belongs to, and have an unpaid one reminded. Record payments, refunds and credit notes against it.',
    shot: 'invoices', alt: 'Invoices: paid and open invoices for Halden Studio’s customers.', more: 'features#books' },
  { id: 'books', kicker: 'Books', title: 'Cash, what you are owed and profit, from the entries behind them',
    body: 'Spending with receipts you photograph, a bank statement read in and matched line by line, reports in plain words, and a sign-in for your accountant that reads and downloads the books.',
    shot: 'books', alt: 'Books: cash today, money received and paid out this month, what customers owe and profit this year.', more: 'features#books' },
];

type Tile = { readonly name: string; readonly logo?: BrandLogo | 'email' | 'webchat'; readonly line: string };
const INTEGRATIONS: readonly { readonly title: string; readonly tiles: readonly Tile[] }[] = [
  { title: 'Where your customers write', tiles: [
    { name: 'WhatsApp', logo: 'whatsapp', line: 'Text, voice notes and photos' },
    { name: 'Instagram', logo: 'instagram', line: 'Direct messages and comments' },
    { name: 'Messenger', logo: 'messenger', line: 'Through your Facebook Page' },
    { name: 'E-mail', logo: 'email', line: 'From your own mailbox' },
    { name: 'Web chat', logo: 'webchat', line: 'A widget for your website' },
    { name: 'Telegram', logo: 'telegram', line: 'Your own start link' },
    { name: 'TikTok', logo: 'tiktok', line: 'Direct messages' },
  ] },
  { title: 'Where you sell and keep the books', tiles: [
    { name: 'Shopify', logo: 'shopify', line: 'Products in; order status for customers' },
    { name: 'Stripe', line: 'Payment links, where Stripe serves you' },
    { name: 'Odoo', line: 'Books read in and written back' },
    { name: 'Xero', line: 'Books read in and written back' },
    { name: 'QuickBooks', line: 'Books read in and written back' },
    { name: 'Google Sheets', line: 'Your books kept in a sheet' },
  ] },
];

const RULES: readonly [string, string][] = [
  ['Nothing goes out until you allow it', 'Every reply waits for your Send until you choose otherwise, and sending alone is offered only after enough replies went out as written.'],
  ['The price never goes below your floor', 'Prices and totals are worked out from your own rows. A reply whose figure does not match is stopped.'],
  ['An order always waits for you', 'No setting lets the assistant confirm an order. The first quote of each product waits for you too.'],
  ['Only promises you made', 'A refund, warranty or delivery term you did not record is kept out of the reply.'],
  ['Customers are told', 'The first reply sent alone says the customer is talking to an assistant and offers a person. It never claims to be human.'],
  ['One Stop for everything', 'One button stops the assistant on every channel, and the replies waiting are cancelled.'],
];

const FAQ: readonly [string, string][] = [
  ['Which languages does it answer in?', 'Replies are drafted in the customer’s own language, and you can read any draft in yours. Sending alone, without your tap, is possible in English, Chinese and Arabic; in every other language each reply waits for you.'],
  ['Where do payment links work?', 'A payment link takes the customer to your own Stripe account, so it works where Stripe serves your business’s country. Where it does not, you record a payment by hand on the invoice.'],
  ['Does it send anything without me?', 'Not until you choose to let it. You start with every reply waiting for your Send. Later you can let it answer alone, then also handle prices inside your limits; orders always wait for you.'],
  ['Which countries are the books for?', 'The books come with accounts and tax codes for Morocco, the United Kingdom and the United States. Nomi does not file anything with a tax authority.'],
  ['Can I get my data out?', 'Yes. Download everything as spreadsheets at any time, delete one customer’s data at once, or close the workspace.'],
  ['How do I start?', 'Request a trial and tell us your business’s name, what you sell and where your customers write to you. We write back with a way in.'],
];

const FEATURE_LINE = 'Answers in your customer’s language.';

export function renderSiteHome(v: SiteHomeInput): string {
  const trialHref = v.contact ? `mailto:${v.contact}?subject=${encodeURIComponent('A trial of Nomi')}&body=${encodeURIComponent('Our business:\nWhat we sell:\nWhere our customers write to us:\n')}` : null;
  const trial = (cls: string) => (trialHref ? `<a class="${cls}" href="${esc(trialHref)}">Request a trial</a>` : '');
  const home = esc(v.path);
  const more = (anchor: string, what: string) => `<a class="more" href="${home.replace(/\/$/, '')}/${anchor}">Learn more<span class="vh"> about ${esc(what)}</span> ${ARROW}</a>`;

  const bubble = (l: Line) => `<li class="b ${l.who === 'customer' ? 'mine' : 'theirs'}">${esc(l.text)}</li>`;
  const money = (n: number) => `$${n}`;

  const block = (b: Block, i: number) => `<section class="feat${i % 2 ? ' flip' : ''}" id="${b.id}" aria-labelledby="${b.id}-h">
    <div class="feat-text"><p class="kicker">${esc(b.kicker)}</p><h3 id="${b.id}-h">${esc(b.title)}</h3><p>${esc(b.body)}</p>${more(b.more, b.title)}</div>
    <div class="tile tile-${(i % 3) + 1}">${shot(b.shot, b.alt)}</div>
  </section>`;

  const tile = (t: Tile) => {
    const logo = t.logo === 'email' ? solarSvg('it-logo', 'letter', 26) : t.logo === 'webchat' ? solarSvg('it-logo', 'chat-round-dots', 26)
      : t.logo ? brandSvg('it-logo', t.logo, 26, '-it') : `<span class="it-mono" aria-hidden="true">${esc(t.name.slice(0, 1))}</span>`;
    return `<li>${logo}<span class="it-name">${esc(t.name)}</span><span class="it-line">${esc(t.line)}</span></li>`;
  };

  const plans = v.pricing?.plans ?? [];
  const priceCards = plans.length > 0 ? plans.map((p) => `<div class="price-card">
      <h3>${esc(p.name)}</h3>
      <p class="price"><b>${esc(priceText('en', p.amountMinor, p.currency))}</b> a month</p>
      <ul>
        <li>Up to ${p.customersAMonth} customers a month. A customer counts once a month, the first time your assistant writes them a reply.</li>
        ${p.seats ? `<li>People who can sign in: ${p.seats}</li>` : ''}
        ${p.assistants ? `<li>Assistants: ${p.assistants}</li>` : ''}
        <li>${v.pricing?.trialDays ? `A trial of up to ${v.pricing.trialDays} days before the first payment.` : 'A trial before the first payment, on request.'}</li>
        <li>Renews every month until you cancel; cancel at any time.</li>
      </ul>
      ${trial('go')}
    </div>`).join('') : `<div class="price-card"><h3>Nomi</h3><p class="price">The price is sent with your trial.</p>${trial('go')}</div>`;
  const included = `<div class="price-card price-incl"><h3>Included in every plan</h3><ul>
      <li>The sales assistant on every channel you connect</li>
      <li>The Inbox, Today, Customers and Products</li>
      <li>Books: invoices, spending, bank matching and reports</li>
      <li>Practice: play the customer in a copy that reaches nobody</li>
      <li>Your team, and a read-only sign-in for your accountant</li>
    </ul></div>`;

  const data = JSON.stringify({ lines: DEMO.lines, draft: DEMO.draft, after: DEMO.after }).replace(/</g, '\\u003c');

  return publicFrame({
    locale: 'en', title: 'Nomi · Every customer gets an answer', noindex: v.noindex, mainClass: 'www',
    extraCss: HOME_CSS,
    body: `<a class="skip" href="#hero-h">Skip to the content</a>
<div class="band band-top">${GRAIN}
<header class="top">
  <a class="brand" href="${home}">${markSmall(32, null)}<span>Nomi</span></a>
  <nav class="top-nav" aria-label="The site"><a href="#products">Sales assistant</a><a href="#books">Books</a><a href="#price">Pricing</a><a href="#questions">Questions</a></nav>
  <div class="top-end"><a class="signin" href="${esc(v.signIn)}">Sign in</a>${trial('go go-s go-light')}</div>
</header>
<section class="hero" aria-labelledby="hero-h">
  <h1 id="hero-h">Every customer gets an answer. You keep the last word.</h1>
  <div class="hero-side">
    <p class="lead">Nomi answers your customers on WhatsApp, Instagram, Messenger and e-mail from your own products and prices, then turns each sale into an invoice in your books. Anything that matters waits for your tap.</p>
    <p class="cta">${trial('go go-light')}<a class="go go-ghost" href="#demo">See how a reply is made</a></p>
  </div>
</section>
<div class="spill">${shot('inbox', 'The Inbox: Emma Clarke asks for two linen shirts at $50 each, and Lily’s drafted reply offers $58 each, waiting for Send.', { first: true })}</div>
</div>

<section class="demo-sec" id="demo" aria-labelledby="demo-h">
  <div class="demo-head">
    <p class="kicker">See how a reply is made</p>
    <h2 id="demo-h">A customer pushes on price. Your floor holds. You tap.</h2>
    <ol class="steps">
      <li data-step="draft"><b>The draft.</b> Your assistant writes the reply from your products and prices.</li>
      <li data-step="floor"><b>The floor.</b> The customer asks $${DEMO.prices.asked}; the price stops at your lowest, $${DEMO.prices.floor}.</li>
      <li data-step="approve"><b>Your tap.</b> Nothing goes out until you approve it.</li>
    </ol>
  </div>
  <figure class="demo tile tile-2" aria-label="A reply being made, played in the page">
    <div class="stage">
      <div class="side side-phone"><p class="side-label">Your customer, on WhatsApp</p>
        <div class="phone">
          <div class="phone-top"><span class="phone-face" aria-hidden="true">H</span><span class="phone-who"><b>${BUSINESS}</b><small>WhatsApp</small></span></div>
          <ol class="chat" aria-live="polite">${DEMO.lines.map(bubble).join('')}</ol>
          <div class="phone-bar" aria-hidden="true"><span></span></div>
        </div>
      </div>
      <div class="side side-card"><p class="side-label">You, in Nomi</p>
        <div class="card">
          <p class="card-who">${markSmall(18, null)}<span>${ASSISTANT} drafted</span><span class="card-wait">Waits for you</span></p>
          <p class="card-draft">${esc(DEMO.draft)}</p>
          <div class="floor">
            <dl class="floor-nums">
              <div class="asked"><dt>Asked</dt><dd>${money(DEMO.prices.asked)}</dd></div>
              <div class="low"><dt>Your lowest</dt><dd>${money(DEMO.prices.floor)}</dd></div>
              <div><dt>Offered</dt><dd>${money(DEMO.prices.floor)}</dd></div>
            </dl>
            <div class="track" aria-hidden="true"><span class="below"></span><span class="above"><i class="dot"></i></span></div>
            <p class="floor-say">The price stopped at your lowest.</p>
          </div>
          <p class="card-act"><button type="button" class="approve">Approve</button><span class="card-tap">Try it: tap Approve</span><span class="card-sent" hidden>Sent</span></p>
        </div>
      </div>
    </div>
    <p class="demo-again"><button type="button" class="again" hidden>Play it again</button></p>
  </figure>
</section>

<section class="two" id="products" aria-labelledby="two-h">
  <h2 id="two-h">Two products, one place</h2>
  <p class="lead">The conversations that make a sale and the books that record it, side by side. ${FEATURE_LINE}</p>
  <div class="two-grid">
    <a class="two-card" href="#today"><div class="tile tile-1">${shot('inbox', 'The Inbox with a drafted reply waiting.')}</div>
      <h3>Sales assistant</h3><p>Answers customers on every channel from your catalogue, inside your price limits, and hands you anything that needs a person.</p><span class="more">Learn more ${ARROW}</span></a>
    <a class="two-card" href="#books"><div class="tile tile-3">${shot('books', 'The Books overview.')}</div>
      <h3>Books</h3><p>Invoices, spending, bank matching and reports, kept for Morocco, the United Kingdom and the United States.</p><span class="more">Learn more ${ARROW}</span></a>
  </div>
</section>

${BLOCKS.map(block).join('\n')}

<section class="together" id="together" aria-labelledby="together-h">
  <div class="together-text">
    <p class="kicker">Together</p>
    <h2 id="together-h">One customer, one record</h2>
    <p>Sofia asked about the trousers by e-mail. The conversation, the order she confirmed and the invoice made from it sit on one page, and the books count the same sale.</p>
    <ul class="together-list">
      <li><b>The conversation</b> on the channel she chose</li>
      <li><b>The order</b>, waiting for your tap, then tracked</li>
      <li><b>The invoice</b>, issued from the order, sent in the chat</li>
      <li><b>The books</b>, where the payment lands</li>
    </ul>
  </div>
  <div class="tile tile-1">${shot('together', 'Sofia Martins’s conversation, with her confirmed order HS-1047 and invoice F-2026-0018 beside it.')}</div>
</section>

<section class="integ" id="integrations" aria-labelledby="integ-h">
  <h2 id="integ-h">Works with what you already use</h2>
  ${INTEGRATIONS.map((g) => `<h3>${esc(g.title)}</h3><ul class="integ-grid">${g.tiles.map(tile).join('')}</ul>`).join('')}
</section>

<section class="price-sec" id="price" aria-labelledby="price-h">
  <h2 id="price-h">Price</h2>
  <div class="price-grid">${priceCards}${included}</div>
</section>

<section class="yours" id="yours" aria-labelledby="yours-h">
  <h2 id="yours-h">What stays yours</h2>
  <p class="lead">These are rules the product enforces, not settings you have to remember.</p>
  <ul class="rules">${RULES.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ul>
</section>

<section class="faq" id="questions" aria-labelledby="faq-h">
  <h2 id="faq-h">Questions</h2>
  ${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
</section>

<div class="band band-end">${GRAIN}
<section class="close" aria-labelledby="close-h">
  <h2 id="close-h">Let every customer hear back, and keep the last word.</h2>
  <p class="cta">${trial('go go-light')}<a class="go go-ghost" href="${esc(v.signIn)}">Sign in</a></p>
</section>
<footer class="foot"><span>${markSmall(20, null)} Nomi</span><nav aria-label="Legal"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/data-deletion">Your data</a></nav></footer>
</div>
<script type="application/json" id="demo-data">${data}</script>
<script>${DEMO_JS}</script>`,
  });
}

// ── The features page ("Learn more") ──────────────────────────────────────────────────────────────────────────────
// Every built feature of the inventory, in its seven groups, as the owner approved them (2026-11-28): all on the site,
// each one a launch-checklist item; outreach once, under Sell; Yonyou and Kingdee nowhere. Nothing marked "coming soon".

type Group = { readonly id: string; readonly title: string; readonly lead: string; readonly items: readonly [string, string][] };
export const FEATURE_GROUPS: readonly Group[] = [
  { id: 'answer', title: 'Answer customers', lead: 'Every message gets a drafted reply from your own products, prices and facts.', items: [
    ['One inbox', 'Every conversation from every channel in one list, the ones that need you first, each with the reason.'],
    ['Drafted replies', 'Your assistant writes the reply; you send, edit, skip or take over.'],
    ['Where each price came from', 'Every figure in a draft opens to show the product, quantity and rule behind it.'],
    ['Today', 'Who needs you now, what happened in the last day, and sales and books at a glance.'],
    ['Take over and hand back', 'Step into a conversation, answer yourself, then return it to your assistant.'],
    ['Hand to a teammate', 'Pass a conversation to a named person, or let hand-offs go round the team in turn.'],
    ['A customer asks for a person', 'The assistant stops and hands you the conversation with its context.'],
    ['Voice notes', 'A WhatsApp voice note is turned into text and answered like a written message.'],
    ['Photos', 'A customer’s photo on WhatsApp is matched to your catalogue and a reply is drafted.'],
    ['Translation', 'A draft or message in a language you do not read is shown in yours.'],
    ['Ask Nomi beside the chat', 'Ask for a suggested reply or a fact about this customer while you answer.'],
    ['Saved replies', 'Your own ready answers, inserted in one tap.'],
    ['Knowledge', 'Teach facts, ready answers and limits, or read a page of your own website and tick what to learn.'],
    ['Questions to answer', 'What customers asked that your assistant could not answer, waiting for you to teach once.'],
    ['Procedures', 'Your own numbered steps for one situation, such as a return or a size exchange.'],
    ['Name, job and tone', 'Name your assistant and choose its tone, length and emoji; have more than one if you need.'],
    ['Hours and closed days', 'Customers are told when you are closed, and no delivery date is promised across a closure.'],
  ] },
  { id: 'sell', title: 'Sell', lead: 'Quotes from your catalogue inside your limits; orders wait for your tap.', items: [
    ['Catalogue', 'Your products with photos, the names customers use, prices and options such as size and colour.'],
    ['Add products fast', 'Paste a price list, photograph a printed one, read your online store or upload a file; tick each line before it is saved.'],
    ['Import from Shopify', 'Read products from your Shopify store, including a password-protected one.'],
    ['Price limits', 'The lowest price you accept, the most that may come off, and the discount above which you are asked.'],
    ['Quantity prices', 'Different prices by quantity, for businesses that sell that way.'],
    ['Quotes and negotiation', 'A price worked out from your figures, never typed by the model; a customer who pushes gets an answer inside your limits.'],
    ['Prices go to me', 'No price list yet: every price question comes to you instead.'],
    ['Stock questions', 'Availability your assistant cannot know is passed to you, not guessed.'],
    ['Product photos in replies', 'Your own product photo goes with the answer.'],
    ['Orders', 'An order is proposed from the conversation and waits for your tap, then is tracked from confirmed to shipped.'],
    ['Order summary link', 'The customer gets a page with what was ordered and the total.'],
    ['Follow-ups after a quote', 'A customer who went quiet gets one follow-up after the days you choose.'],
    ['Calendar', 'Dates promised in replies, follow-ups, deliveries and your own dates on one calendar.'],
    ['Customers', 'Everyone who wrote, with conversations, orders, labels and what they asked about; import a list from a file.'],
    ['Feedback after an order', 'The customer is asked to rate the order from 1 to 5.'],
    ['WhatsApp catalogue', 'Show chosen products in your WhatsApp catalogue; you review every change.'],
    ['Instagram comments', 'Comments asking a price or availability appear with the post and product; you send the reply.'],
    ['Shopify order status', 'A customer who gives their order number and e-mail is told where the order is.'],
    ['Ad spend beside sales', 'What you spent on ads each month next to what you sold.'],
    ['For wholesalers', 'Sample requests, and payment and delivery terms, shown only to businesses that sell that way.'],
    ['Find and write to new customers', 'Keep a contact list and write a first e-mail and follow-ups, with consent recorded and a never-write-again list. Off until you switch it on.'],
  ] },
  { id: 'books', title: 'Get paid and keep the books', lead: 'Invoices, spending, bank matching and reports beside the conversations. Kept for Morocco, the United Kingdom and the United States.', items: [
    ['Books home', 'Cash today, what customers owe you, what you owe and profit this year, each the sum of the entries behind it.'],
    ['Invoices', 'Draft, issue and number an invoice; a confirmed order becomes its invoice in one step.'],
    ['Send the invoice in the chat', 'The invoice goes to the customer as a PDF or a link, on the channel they wrote on.'],
    ['Invoice reminders', 'An unpaid invoice is reminded after 3 and 10 days, once each.'],
    ['Payment links', 'Where Stripe serves your country, the customer pays through your own Stripe account; payment and fee are recorded when Stripe confirms.'],
    ['Payments, refunds, credit notes', 'Record a payment or a refund, and issue a credit note against an invoice.'],
    ['Spending', 'Bills, your own cost categories, and costs that come back each month.'],
    ['Receipts', 'Photograph a receipt or bill; the reading is shown for you to check before anything is saved.'],
    ['Bank matching', 'Read in a bank statement and match each line; Nomi suggests, you decide.'],
    ['Reports', 'What you made, money in and out, tax you owe, top customers, unpaid invoices by age, cash movements and supplier balances.'],
    ['Closing', 'Lock finished months and close a year.'],
    ['Country packs', 'Accounts and tax codes for Morocco, the UK or the USA, Morocco’s accounting file export and US state sales tax. Nothing is filed with a tax authority.'],
    ['Workbook in and out', 'Download the whole books as a spreadsheet, or read a filled-in one in as drafts.'],
    ['Accountant pack', 'One spreadsheet for your accountant, and a sign-in for them that only reads.'],
    ['Odoo, Xero and QuickBooks', 'Read your books in and write entries back.'],
    ['Google Sheets', 'The workbook kept in your own Google Sheets.'],
  ] },
  { id: 'control', title: 'Stay in control', lead: 'Rules the product enforces, each with tests behind it.', items: RULES.concat([
    ['Three levels you choose', 'Everything waits; talks alone but prices wait; or also handles prices inside your limits.'],
    ['Big discounts come to you', 'A discount above your line waits for you.'],
    ['Words never used', 'Your own banned words, and rude words, kept out of every reply.'],
    ['Step back any time', 'Choosing a lower level puts replies back in front of you at once.'],
    ['A mistake takes the permission back', 'A reply that breaks a rule returns that kind of reply to waiting for you.'],
    ['Practice first', 'Play the customer in a copy that reaches nobody, with safety checks you can run.'],
    ['Your data stays yours', 'Download everything as spreadsheets, delete one customer’s data at once, or close the workspace.'],
    ['No first message where a channel forbids it', 'On WhatsApp, Instagram and Messenger the customer writes first, and opt-outs are kept.'],
  ]) },
  { id: 'team', title: 'Your team', lead: 'Three roles; prices and going live stay with the owner.', items: [
    ['Team members', 'People who reply to customers, take conversations over and teach the assistant. Each signs in with a code you hand over.'],
    ['Accountant', 'A sign-in that reads and downloads the books and nothing else.'],
    ['Owner-only decisions', 'Prices, limits, channels, going live, deleting data and billing stay with the owner.'],
    ['Hand-offs in turn', 'Conversations handed to the team go round whoever is available.'],
    ['Notifications', 'An order waiting for you, or a customer handed to you, reaches you by e-mail or WhatsApp; a morning summary with quiet hours.'],
    ['Phone and computer alerts', 'The same two alerts as a notification, with Nomi closed.'],
  ] },
  { id: 'channels', title: 'Channels and languages', lead: 'Where your customers already write.', items: [
    ['WhatsApp', 'Customers write to your business number; text, voice notes and photos are answered.'],
    ['Instagram', 'Direct messages to your business account are answered; photos, voice clips and story mentions come to you.'],
    ['Messenger', 'The same, through your Facebook Page.'],
    ['E-mail', 'Replies leave from your own mailbox and your own domain, with Gmail or Outlook.'],
    ['Web chat', 'Your own chat page and a widget for your website, no app needed.'],
    ['Telegram', 'Customers reach your business through your own start link.'],
    ['TikTok', 'Direct messages to your TikTok account are answered.'],
    ['Your pages', 'English, Chinese, Arabic (right to left), Spanish and French.'],
    ['Replies to customers', 'Drafted in the customer’s language. Sending alone is possible in English, Chinese and Arabic.'],
  ] },
  { id: 'setup', title: 'Set up, see results, get help', lead: 'What you meet first and what you read each week.', items: [
    ['Getting started', 'Five steps from an empty workspace to the first reply.'],
    ['How you sell', 'Plain questions about returns, delivery, payment and more; tick what the assistant may say.'],
    ['Business profile', 'Name, contact details, time zone and one selling currency.'],
    ['Going live checklist', 'What is still missing before the assistant answers a real customer.'],
    ['Sales results', 'Sales, prices given, orders, new customers and replies, for today, the week or the month.'],
    ['Monthly report', 'Customers answered, replies sent alone, drafts you edited and orders, on the page and in your mailbox.'],
    ['Ask Nomi', 'Ask about your own business in plain words and get the answer with a chart.'],
    ['Activity and review', 'A dated record of what the assistant did, and replies picked for you to check.'],
    ['Help on every page', 'A “?” opens short guides for the page you are on.'],
    ['Billing', 'See your plan, save a card and open your invoices.'],
  ] },
];

export function renderSiteFeatures(v: Omit<SiteHomeInput, 'pricing'> & { readonly home: string }): string {
  const trialHref = v.contact ? `mailto:${v.contact}?subject=${encodeURIComponent('A trial of Nomi')}` : null;
  const trial = (cls: string) => (trialHref ? `<a class="${cls}" href="${esc(trialHref)}">Request a trial</a>` : '');
  const home = esc(v.home);
  return publicFrame({
    locale: 'en', title: 'Nomi · Everything it does', noindex: v.noindex, mainClass: 'www',
    extraCss: HOME_CSS + FEATURES_CSS,
    body: `<div class="band band-top band-slim">${GRAIN}
<header class="top">
  <a class="brand" href="${home}">${markSmall(32, null)}<span>Nomi</span></a>
  <nav class="top-nav" aria-label="Groups">${FEATURE_GROUPS.slice(0, 4).map((g) => `<a href="#${g.id}">${esc(g.title)}</a>`).join('')}</nav>
  <div class="top-end"><a class="signin" href="${esc(v.signIn)}">Sign in</a>${trial('go go-s go-light')}</div>
</header>
<section class="fhero" aria-labelledby="f-h"><h1 id="f-h">Everything Nomi does</h1>
  <p class="lead">The sales assistant and the books, group by group.</p></section>
</div>
${FEATURE_GROUPS.map((g) => `<section class="fgroup" id="${g.id}" aria-labelledby="${g.id}-h">
  <div class="fgroup-head"><h2 id="${g.id}-h">${esc(g.title)}</h2><p>${esc(g.lead)}</p></div>
  <ul class="flist">${g.items.map(([h, p]) => `<li><h3>${esc(h)}</h3><p>${esc(p)}</p></li>`).join('')}</ul>
</section>`).join('\n')}
<div class="band band-end">${GRAIN}
<section class="close" aria-labelledby="close-h"><h2 id="close-h">Let every customer hear back, and keep the last word.</h2>
  <p class="cta">${trial('go go-light')}<a class="go go-ghost" href="${home}">Back to the start</a></p></section>
<footer class="foot"><span>${markSmall(20, null)} Nomi</span><nav aria-label="Legal"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/data-deletion">Your data</a></nav></footer>
</div>`,
  });
}

const FEATURES_CSS = `
  .band-slim .fhero { padding-block:var(--space-48) clamp(3rem, 6vw, 4.5rem); }
  .fhero h1 { font-size:clamp(2.3rem, 1.2rem + 3.4vw, 4rem); letter-spacing:-0.03em; line-height:1.05; margin:0 0 var(--space-12); }
  .fgroup { display:grid; grid-template-columns:4fr 8fr; gap:var(--space-48); padding-block:clamp(2.5rem, 5vw, 4rem); border-top:1px solid var(--color-border); }
  .fgroup:first-of-type { border-top:0; }
  .fgroup-head { position:sticky; top:var(--space-24); align-self:start; }
  .fgroup h2 { font-size:clamp(1.6rem, 1.1rem + 1.4vw, 2.2rem); }
  .flist { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:1fr 1fr; gap:var(--space-24) var(--space-32); }
  .flist li { margin:0; }
  .flist h3 { font-size:var(--font-size-base); margin:0 0 var(--space-4); }
  .flist p { margin:0; font-size:var(--font-size-small); }
  @media (max-width: 60rem) { .fgroup { grid-template-columns:1fr; gap:var(--space-16); } .fgroup-head { position:static; } }
  @media (max-width: 40rem) { .flist { grid-template-columns:1fr; } }
`;

// ── The page's rules ──────────────────────────────────────────────────────────────────────────────────────────────

const HOME_CSS = `
  main.www { max-width:none; margin:0; padding:0; }
  .www { --wrap:75rem; --gut:clamp(1.25rem, 4vw, 2.5rem); }
  .www section, .www .top, .www .spill, .www .foot { max-width:var(--wrap); margin-inline:auto; padding-inline:var(--gut); box-sizing:border-box; }
  .www h1, .www h2, .www h3 { color:var(--color-ink); text-wrap:balance; }
  .www h2 { font-size:clamp(1.9rem, 1.2rem + 2.2vw, 2.9rem); line-height:1.08; letter-spacing:-0.02em; margin:0 0 var(--space-16); }
  .www p { color:var(--color-ink-secondary); }
  .www .lead { font-size:var(--font-size-title); line-height:1.5; }
  .skip { position:absolute; inset-inline-start:-999px; }
  .skip:focus { inset-inline-start:var(--space-16); top:var(--space-16); z-index:9; background:var(--color-surface); padding:var(--space-8); }
  .vh { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  .kicker { font-size:var(--font-size-small); font-weight:700; color:var(--color-cue) !important; margin:0 0 var(--space-8); }

  /* Doors */
  .go { display:inline-flex; align-items:center; justify-content:center; min-height:48px; padding:0 var(--space-24); border-radius:var(--radius-chip);
    background:var(--color-ink); color:var(--color-surface); font-weight:600; text-decoration:none; white-space:nowrap; }
  .go:hover { background:var(--color-ink-secondary); }
  .go-s { min-height:44px; padding:0 var(--space-16); }
  .go-light { background:var(--color-surface); color:var(--color-ink); }
  .go-light:hover { background:var(--color-sand); }
  .go-ghost { background:transparent; color:var(--color-surface); box-shadow:inset 0 0 0 1px currentColor; }
  .go-ghost:hover { background:transparent; text-decoration:underline; }
  .more { display:inline-flex; gap:var(--space-8); align-items:center; font-weight:600; color:var(--color-ink); text-decoration:none;
    border-bottom:1px solid currentColor; min-height:44px; box-sizing:border-box; }

  /* The dark band: the first screen and the closing call */
  .band { position:relative; overflow:hidden; color:var(--color-surface);
    background:radial-gradient(55% 60% at 82% 12%, var(--color-art-night-glow) 0, transparent 62%),
      radial-gradient(45% 55% at 8% 0%, var(--color-art-night-wine) 0, transparent 70%),
      radial-gradient(60% 50% at 50% 110%, var(--color-brand) 0, transparent 70%), var(--color-art-night); }
  .grain { position:absolute; inset:0; width:100%; height:100%; mix-blend-mode:soft-light; opacity:.5; pointer-events:none; }
  .band > :not(.grain) { position:relative; }
  .band h1, .band h2, .band p, .band a:not(.go) { color:var(--color-surface); }
  .band .lead { color:var(--color-surface); opacity:.82; }
  .top { display:flex; align-items:center; gap:var(--space-24); min-height:72px; }
  .brand { display:inline-flex; align-items:center; gap:var(--space-8); min-height:44px; font-weight:700; font-size:var(--font-size-title); text-decoration:none; }
  .band .brand .mark { background:var(--color-surface); border-radius:3px; --color-brand:var(--color-cue); }
  .top-nav { display:flex; gap:var(--space-24); margin-inline-start:var(--space-16); }
  .top-nav a, .signin { text-decoration:none; min-height:44px; display:inline-flex; align-items:center; }
  .top-nav a:hover, .signin:hover { text-decoration:underline; }
  .top-end { display:flex; align-items:center; gap:var(--space-16); margin-inline-start:auto; }
  .hero { display:grid; grid-template-columns:7fr 5fr; gap:var(--space-48); align-items:end; padding-block:clamp(3rem, 7vw, 5.5rem) var(--space-48); }
  .hero h1 { font-size:clamp(2.5rem, 1rem + 4.6vw, 4.6rem); line-height:1.03; letter-spacing:-0.03em; margin:0; font-weight:750; }
  .hero .lead { margin:0 0 var(--space-24); }
  .cta { display:flex; flex-wrap:wrap; gap:var(--space-12); margin:0; }
  .spill img { display:block; width:100%; height:auto; border-radius:var(--radius-panel) var(--radius-panel) 0 0;
    box-shadow:0 -10px 80px var(--color-art-night-glow); background:var(--color-surface); }

  /* Blush tiles: light tints, smooth, no dark patch */
  .tile { position:relative; overflow:hidden; border-radius:1.5rem; }
  .tile-1 { background:radial-gradient(70% 90% at 0% 0%, var(--color-art-blush-peach) 0, transparent 65%),
      radial-gradient(80% 90% at 100% 100%, var(--color-art-blush-rose) 0, transparent 65%), var(--color-art-blush); }
  .tile-2 { background:radial-gradient(70% 90% at 100% 0%, var(--color-art-blush-lilac) 0, transparent 65%),
      radial-gradient(80% 90% at 0% 100%, var(--color-art-blush-peach) 0, transparent 65%), var(--color-art-blush); }
  .tile-3 { background:radial-gradient(70% 90% at 50% 0%, var(--color-art-blush-rose) 0, transparent 65%),
      radial-gradient(80% 90% at 100% 100%, var(--color-art-blush-lilac) 0, transparent 65%), var(--color-art-blush); }
  .tile picture { display:block; }
  .tile img { display:block; height:auto; background:var(--color-surface); box-shadow:var(--shadow-lift2); }

  /* The demo */
  .demo-sec { display:grid; grid-template-columns:4fr 7fr; gap:var(--space-48); align-items:center; padding-block:clamp(4rem, 8vw, 6.5rem); }
  .steps { list-style:none; margin:var(--space-24) 0 0; padding:0; display:grid; gap:var(--space-12); counter-reset:s; }
  .steps li { position:relative; padding-inline-start:2.5rem; color:var(--color-ink-secondary); transition:color var(--motion-normal); }
  .steps li::before { counter-increment:s; content:counter(s); position:absolute; inset-inline-start:0; top:0; width:1.75rem; height:1.75rem; border-radius:50vh;
    display:grid; place-items:center; font-size:var(--font-size-caption); font-weight:700; background:var(--color-sand); color:var(--color-ink); }
  .steps li.on { color:var(--color-ink); }
  .steps li.on::before { background:var(--color-ink); color:var(--color-surface); }
  .steps b { color:var(--color-ink); }
  .demo { margin:0; padding:var(--space-48) var(--space-32) var(--space-32); }
  html:not(.js) .card-act, html:not(.js) .demo-again { display:none; }
  .stage { display:flex; align-items:flex-end; justify-content:center; }
  .side-label { font-size:var(--font-size-caption); margin:0 0 var(--space-8); padding-inline-start:var(--space-4); color:var(--color-ink) !important; }
  .side-phone { flex:none; width:19rem; position:relative; z-index:1; }
  .side-card { flex:none; width:21rem; margin-inline-start:-2.5rem; margin-bottom:var(--space-32); position:relative; z-index:2; }
  .side-card .side-label { padding-inline-start:3.25rem; }
  .phone { height:33rem; display:flex; flex-direction:column; border-radius:2.4rem; background:var(--color-surface); border:8px solid var(--color-ink);
    overflow:hidden; box-shadow:var(--shadow-lift2); }
  .phone-top { display:flex; align-items:center; gap:var(--space-8); padding:var(--space-16) var(--space-12) var(--space-8); border-bottom:1px solid var(--color-border); }
  .phone-face { width:32px; height:32px; border-radius:50vh; display:grid; place-items:center; background:var(--color-sand); font-weight:700; font-size:var(--font-size-small); }
  .phone-who { display:flex; flex-direction:column; line-height:1.2; }
  .phone-who b { font-size:var(--font-size-small); color:var(--color-ink); }
  .phone-who small { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .chat { flex:1; list-style:none; margin:0; padding:var(--space-12); display:flex; flex-direction:column; justify-content:flex-end; gap:var(--space-8);
    overflow:hidden; background:var(--color-demo-whatsapp-ground); }
  .b { max-width:16rem; padding:var(--space-8) var(--space-12); border-radius:14px; font-size:var(--font-size-small); line-height:1.4; margin:0; color:var(--color-ink); }
  .b.mine { align-self:flex-end; background:var(--color-demo-whatsapp-mine); border-start-end-radius:4px; }
  .b.theirs { align-self:flex-start; background:var(--color-surface); border-start-start-radius:4px; }
  .b.typing { display:inline-flex; gap:4px; padding:12px 14px; }
  .b.typing i { width:6px; height:6px; border-radius:50vh; background:var(--color-ink-secondary); opacity:.5; animation:blink 1s infinite; }
  .b.typing i:nth-child(2) { animation-delay:.15s; } .b.typing i:nth-child(3) { animation-delay:.3s; }
  @keyframes blink { 50% { opacity:1; } }
  .b.new { animation:rise var(--motion-normal) var(--motion-ease) both; }
  @keyframes rise { from { opacity:0; transform:translateY(8px); } }
  .phone-bar { padding:var(--space-8) var(--space-12) var(--space-16); }
  .phone-bar span { display:block; height:36px; border-radius:50vh; border:1px solid var(--color-border); }
  .card { background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-panel); padding:var(--space-16); box-shadow:var(--shadow-lift2); }
  .card p { margin:0; }
  .card-who { display:flex; align-items:center; gap:var(--space-8); font-size:var(--font-size-caption); color:var(--color-ink) !important; font-weight:600; }
  .card-who .mark { --color-brand:var(--color-cue); }
  .card-wait { margin-inline-start:auto; font-weight:500; color:var(--color-ink-secondary); }
  .card-wait::before { content:""; display:inline-block; width:7px; height:7px; border-radius:50vh; background:var(--color-cue); margin-inline-end:6px; vertical-align:1px; }
  .card-draft { margin-block:var(--space-12) !important; padding:var(--space-12); border:1px solid var(--color-control-line); border-radius:var(--radius-control);
    color:var(--color-ink) !important; font-size:var(--font-size-small); line-height:1.45; }
  .floor { margin-bottom:var(--space-12); }
  .floor-nums { display:grid; grid-template-columns:repeat(3, 1fr); gap:var(--space-8); margin:0 0 var(--space-8); }
  .floor-nums dt { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .floor-nums dd { margin:0; font-weight:700; color:var(--color-ink); }
  .floor-nums .asked dd { text-decoration:line-through; color:var(--color-ink-secondary); font-weight:500; }
  .floor-nums .low dd { color:var(--color-cue); }
  .track { display:flex; height:8px; border-radius:50vh; }
  .track .below { flex:8; border-radius:50vh 0 0 50vh; background:repeating-linear-gradient(135deg, var(--color-border) 0 4px, var(--color-surface) 4px 8px); }
  .track .above { flex:10; position:relative; background:var(--color-sand); border-radius:0 50vh 50vh 0; border-inline-start:2px solid var(--color-cue); container-type:inline-size; }
  .dot { position:absolute; top:-5px; inset-inline-start:-9px; width:16px; height:16px; border-radius:50vh; background:var(--color-ink);
    border:3px solid var(--color-surface); box-shadow:0 0 0 1px var(--color-ink); }
  .demo.sliding .dot { animation:to-floor 1.4s var(--motion-ease) both; }
  @keyframes to-floor { 0% { transform:translateX(100cqi); } 72% { transform:translateX(-6px); } 86% { transform:translateX(2px); } 100% { transform:none; } }
  .floor-say { font-size:var(--font-size-caption); margin-top:var(--space-8) !important; }
  .card-act { display:flex; align-items:center; gap:var(--space-12); }
  .approve { min-height:44px; padding:0 var(--space-24); border-radius:var(--radius-chip); }
  .demo.waiting .approve { animation:nudge 1.6s var(--motion-ease) infinite; }
  @keyframes nudge { 0%, 100% { box-shadow:0 0 0 0 var(--color-rail-shadow); } 50% { box-shadow:0 0 0 6px var(--color-rail-shadow); } }
  .card-tap, .card-sent { font-size:var(--font-size-caption); color:var(--color-ink-secondary); }
  .card-sent { color:var(--color-ok) !important; font-weight:600; }
  .demo.sent .approve, .demo.sent .card-tap { display:none; }
  .demo.before .side-card { visibility:hidden; }
  .demo-again { text-align:center; margin:var(--space-12) 0 0; min-height:44px; }
  .again { background:var(--color-surface); color:var(--color-ink); box-shadow:inset 0 0 0 1px var(--color-control-line); border-radius:var(--radius-chip); }

  /* Two products */
  .two { padding-block:var(--space-48) clamp(3rem, 6vw, 5rem); }
  .two .lead { max-width:44rem; margin:0 0 var(--space-32); }
  .two-grid { display:grid; grid-template-columns:1fr 1fr; gap:var(--space-24); }
  .two-card { display:block; text-decoration:none; color:inherit; }
  .two-card .tile { aspect-ratio:16 / 11; padding:var(--space-32) 0 0 var(--space-32); margin-bottom:var(--space-20); }
  .two-card .tile img { width:150%; max-width:none; border-radius:0.75rem 0 0 0; }
  .two-card h3 { font-size:var(--font-size-display); margin:0 0 var(--space-8); }
  .two-card p { margin:0 0 var(--space-8); max-width:34rem; }
  .two-card:hover .more { text-decoration:none; opacity:.7; }

  /* Feature blocks */
  .feat { display:grid; grid-template-columns:5fr 7fr; gap:var(--space-48); align-items:center; padding-block:clamp(2.5rem, 5vw, 4rem); }
  .feat.flip .feat-text { order:2; }
  .feat h3 { font-size:clamp(1.6rem, 1.1rem + 1.4vw, 2.3rem); line-height:1.12; letter-spacing:-0.015em; margin:0 0 var(--space-12); }
  .feat p:not(.kicker) { font-size:var(--font-size-base); margin:0 0 var(--space-16); }
  .feat .tile { padding:var(--space-48) 0 0 var(--space-48); }
  .feat .tile img { width:145%; max-width:none; border-radius:0.75rem 0 0 0; }

  /* Together */
  .together { display:grid; grid-template-columns:5fr 7fr; gap:var(--space-48); align-items:center; padding-block:clamp(4rem, 8vw, 6rem);
    border-top:1px solid var(--color-border); }
  .together-list { list-style:none; padding:0; margin:var(--space-24) 0 0; display:grid; gap:var(--space-8); }
  .together-list li { padding:var(--space-12) var(--space-16); border:1px solid var(--color-border); border-radius:var(--radius-card); background:var(--color-surface); color:var(--color-ink-secondary); }
  .together-list b { color:var(--color-ink); }
  .together .tile { padding:var(--space-48) 0 0 var(--space-48); }
  .together .tile img { width:150%; max-width:none; margin-inline-start:-38%; border-radius:0; }

  /* Integrations */
  .integ { padding-block:clamp(3rem, 6vw, 5rem); border-top:1px solid var(--color-border); }
  .integ h3 { font-size:var(--font-size-base); color:var(--color-ink-secondary); font-weight:600; margin:var(--space-32) 0 var(--space-12); }
  .integ-grid { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:repeat(auto-fill, minmax(9.25rem, 1fr)); gap:var(--space-12); }
  .integ-grid li { display:grid; grid-template-columns:28px 1fr; gap:2px var(--space-12); align-items:center; padding:var(--space-16);
    background:var(--color-surface); border:1px solid var(--color-border); border-radius:var(--radius-card); margin:0; }
  .it-logo, .it-mono { width:26px; height:26px; grid-row:span 2; color:var(--color-ink); }
  .it-mono { display:grid; place-items:center; border-radius:6px; background:var(--color-sand); font-weight:700; }
  .it-name { font-weight:600; color:var(--color-ink); }
  .it-line { font-size:var(--font-size-caption); color:var(--color-ink-secondary); line-height:1.3; }

  /* Price */
  .price-sec { padding-block:clamp(3rem, 6vw, 5rem); border-top:1px solid var(--color-border); }
  .price-grid { display:grid; grid-template-columns:1fr 1fr; gap:var(--space-24); margin-top:var(--space-24); }
  .price-card { padding:var(--space-32); border-radius:1.5rem; background:var(--color-surface); border:1px solid var(--color-border); box-shadow:var(--shadow-lift2); }
  .price-card h3 { margin:0 0 var(--space-8); font-size:var(--font-size-title); }
  .price { font-size:var(--font-size-title); margin:0 0 var(--space-16); }
  .price b { font-size:clamp(2.2rem, 1.6rem + 1.6vw, 3rem); color:var(--color-ink); letter-spacing:-0.02em; }
  .price-card ul { margin:0 0 var(--space-24); padding-inline-start:1.1rem; color:var(--color-ink-secondary); display:grid; gap:var(--space-8); }
  .price-incl { background:var(--color-art-blush); border-color:transparent; box-shadow:none; }

  /* What stays yours */
  .yours { padding-block:clamp(3rem, 6vw, 5rem); border-top:1px solid var(--color-border); }
  .rules { list-style:none; padding:0; margin:var(--space-32) 0 0; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:var(--space-16); }
  .rules li { margin:0; padding:var(--space-24); border-radius:var(--radius-card); background:var(--color-surface); border:1px solid var(--color-border);
    border-top:3px solid var(--color-cue); }
  .rules h3 { font-size:var(--font-size-base); margin:0 0 var(--space-8); }
  .rules p { margin:0; font-size:var(--font-size-small); }

  /* Questions */
  .faq { padding-block:clamp(3rem, 6vw, 5rem); border-top:1px solid var(--color-border); max-width:56rem !important; }
  .faq details { border-bottom:1px solid var(--color-border); }
  .faq summary { cursor:pointer; min-height:56px; display:flex; align-items:center; font-weight:600; color:var(--color-ink); font-size:var(--font-size-base); }
  .faq details p { margin:0 0 var(--space-20); }

  /* The closing band */
  .band-end { margin-top:var(--space-48); }
  .close { text-align:center; padding-block:clamp(4.5rem, 10vw, 8rem); }
  .close h2 { max-width:20ch; margin-inline:auto; margin-bottom:var(--space-32); font-size:clamp(2rem, 1.2rem + 3vw, 3.6rem); }
  .close .cta { justify-content:center; }
  .foot { display:flex; justify-content:space-between; align-items:center; gap:var(--space-16); flex-wrap:wrap; padding-block:var(--space-24);
    border-top:1px solid var(--color-art-night-wine); font-size:var(--font-size-small); }
  .foot span { display:inline-flex; align-items:center; gap:var(--space-8); }
  .foot .mark { background:var(--color-surface); border-radius:2px; }
  .foot nav { display:flex; gap:var(--space-16); }
  .foot a { min-height:44px; display:inline-flex; align-items:center; text-decoration:none; }

  @media (max-width: 60rem) {
    .hero, .demo-sec, .feat, .together { grid-template-columns:1fr; gap:var(--space-24); }
    .feat.flip .feat-text { order:0; }
    .rules { grid-template-columns:1fr 1fr; }
  }
  @media (max-width: 40rem) {
    .top-nav, .signin { display:none; }
    .hero { padding-block:var(--space-32) var(--space-24); }
    .hero h1 { font-size:2.6rem; }
    .cta .go { flex:1 1 auto; }
    .spill { padding-inline:var(--space-32); }
    .spill img { border-radius:1.75rem 1.75rem 0 0; border:6px solid var(--color-surface); border-bottom:0; box-sizing:border-box; }
    .demo { padding:var(--space-24) var(--space-12) var(--space-16); }
    .stage { flex-direction:column; align-items:stretch; }
    .side-phone { width:auto; }
    .side-card { width:auto; margin:-2.5rem var(--space-8) 0; }
    .side-card .side-label { display:none; }
    .phone { height:26rem; }
    .two-grid, .price-grid, .rules { grid-template-columns:1fr; }
    .feat .tile, .together .tile { padding:var(--space-24) 0 0 var(--space-24); }
    .feat .tile img, .together .tile img { width:78%; margin:0 auto; border-radius:1.25rem 1.25rem 0 0; }
    .feat .tile picture, .together .tile picture { padding-inline-end:var(--space-24); }
    .two-card .tile { aspect-ratio:auto; height:18rem; padding:var(--space-24) 0 0; }
    .two-card .tile img { width:78%; margin:0 auto; border-radius:1.25rem 1.25rem 0 0; }
    .integ-grid { grid-template-columns:1fr 1fr; }
    .integ-grid li { grid-template-columns:1fr; }
    .it-logo, .it-mono { grid-row:auto; }
  }
  @media (prefers-reduced-motion: reduce) {
    .b.new, .demo.sliding .dot, .demo.waiting .approve, .b.typing i { animation:none; }
  }
`;

// ── The demo's player ─────────────────────────────────────────────────────────────────────────────────────────────
// Small and plain: it redraws the chat step by step and lights the step it is on. Reduced motion: drawn whole, up to
// the moment that waits for the visitor. It starts when the demo is first seen, and again from "See how a reply is made".

const DEMO_JS = `(function(){
document.documentElement.classList.add('js');
var D=JSON.parse(document.getElementById('demo-data').textContent);
var fig=document.querySelector('.demo');if(!fig)return;
var chat=fig.querySelector('.chat'),sent=fig.querySelector('.card-sent'),again=fig.querySelector('.again');
var steps=document.querySelectorAll('.steps li');
var calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var timers=[];
function clear(){timers.forEach(clearTimeout);timers=[];}
function later(ms,f){timers.push(setTimeout(f,calm?0:ms));}
function li(who,text,cls){var e=document.createElement('li');e.className='b '+(who==='customer'?'mine':'theirs')+(cls||'');e.textContent=text;return e;}
function typing(who){var e=li(who,'',' typing');e.setAttribute('aria-label','Writing');for(var i=0;i<3;i++)e.appendChild(document.createElement('i'));return e;}
function add(e){var t=chat.querySelector('.typing');if(t)t.remove();if(!calm)e.classList.add('new');chat.appendChild(e);}
function state(s){fig.classList.remove('before','sliding','waiting','sent');s.forEach(function(c){fig.classList.add(c);});}
function on(n){steps.forEach(function(x){x.classList.toggle('on',x.dataset.step===n);});}
function play(){
  clear();chat.innerHTML='';sent.hidden=true;again.hidden=true;state(['before']);on('');
  if(calm){D.lines.forEach(function(x){add(li(x.who,x.text));});state(['waiting']);on('approve');return;}
  var t=300;
  D.lines.forEach(function(x,i){
    later(t,function(){add(typing(x.who));});t+=x.who==='customer'?900:1200;
    later(t,function(){add(li(x.who,x.text));});t+=i===0?500:700;
  });
  later(t,function(){add(typing('shop'));});t+=900;
  later(t,function(){var e=chat.querySelector('.typing');if(e)e.remove();state(['sliding']);on('draft');});t+=900;
  later(t,function(){on('floor');});t+=1300;
  later(t,function(){state(['waiting']);on('approve');});
}
function approve(){
  if(!fig.classList.contains('waiting'))return;
  clear();state(['sent']);sent.hidden=false;add(li('shop',D.draft));
  later(900,function(){add(typing('customer'));});
  later(2000,function(){add(li('customer',D.after));again.hidden=false;});
}
fig.querySelector('.approve').addEventListener('click',approve);
again.addEventListener('click',play);
document.querySelectorAll('a[href="#demo"]').forEach(function(a){a.addEventListener('click',function(){play();});});
if('IntersectionObserver' in window&&!calm){var seen=false;new IntersectionObserver(function(es,o){if(!seen&&es[0].isIntersecting){seen=true;o.disconnect();play();}},{threshold:.4}).observe(fig);}else{play();}
})();`;
