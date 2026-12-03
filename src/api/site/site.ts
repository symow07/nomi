import { markDetail, faviconDataUri } from '../../core/owner/brand.js';
import { esc } from '../web/layout.js';
import { SITE_FACES_CSS } from '../web/type.js';
import { DISCLOSURE_LOCALES, DISCLOSURE_NATIVE_REVIEW } from '../../core/conversation/disclosure.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { SitePricing } from '../../db/billing.js';

/**
 * Phase 5 — nomidoes.com, served by this app. HOMEPAGE V9 (the owner's prompt of 2026-12-03).
 *
 * WHICH HOST IS THE SITE. `SITE_HOSTS` names them (`nomidoes.com,
 * www.nomidoes.com`). On one of those, `/` is this page, the legal pages are
 * served as everywhere, and every address that belongs to the app —
 * `/app…`, `/login`, `/signup`, `/verify` — is sent to `PUBLIC_BASE_URL`, so a
 * session cookie is only ever set on the app's own host. With no
 * `PUBLIC_BASE_URL` there is nowhere to send them, and they are served here
 * exactly as before rather than redirected to themselves. `/site` shows the
 * same page on any host, marked noindex: the preview.
 *
 * WHAT IT MAY SAY (rule 12, as V9 amended it). Every sentence is true of a
 * brand-new workspace on day one. English only. No script: the seal and the
 * setting are drawn with CSS alone, so the page works with scripts off. No
 * performance figure. The only figures are the example sale's (Emma's $50
 * asked, $56 lowest, $63 offered, $70 list, $126 for two: the demo shop in
 * `tools/site-demo.ts` carries the same) and the price, drawn ONLY from the
 * plan row the operator defined from Stripe (`sitePricing`): the price a month,
 * the customers included, and the trial's days — and nothing else. No plan
 * row, no price section, and no "free" anywhere. The languages that may go
 * out alone are read from the disclosure's native sign-offs, never typed.
 *
 * THE BUTTON (rule 76, as V9 amended it): sign-up open → the app's own
 * sign-up; otherwise → the request form (`/request`, rendered by
 * `request.ts`), which keeps the request and tells the operator.
 */

/** `SITE_HOSTS` → lower-cased host names. Empty entries are dropped. */
export function parseSiteHosts(raw: string | undefined | null): readonly string[] {
  return (raw ?? '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
}

/** The shape the boot accepts: a comma list of plain host names, no scheme, no port. */
export const SITE_HOSTS_SHAPE = (v: string): boolean =>
  parseSiteHosts(v).length > 0
  && parseSiteHosts(v).every((h) => /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(h));

/** The request's host, lower-cased, port stripped. */
export const hostOf = (header: string | string[] | undefined): string =>
  String(Array.isArray(header) ? header[0] : header ?? '').trim().toLowerCase().replace(/:\d+$/, '');

/**
 * The site hosts in force: the configured ones, minus the app's own host. If
 * both named the same host, `/app` there would redirect to itself forever.
 */
export function siteHostsInForce(hosts: readonly string[], publicBaseUrl: string | null | undefined): ReadonlySet<string> {
  let app: string | null = null;
  try { app = publicBaseUrl ? new URL(publicBaseUrl).hostname.toLowerCase() : null; } catch { app = null; }
  return new Set(hosts.filter((h) => h !== app));
}

/** The addresses that belong to the app, never to the site. */
const APP_PATH = /^\/(app|login|signup|verify)(?=[/?#]|$)/;
export const isAppPath = (url: string): boolean => APP_PATH.test(url);

/**
 * Where an app address asked of the site host goes: the same path and query on
 * `PUBLIC_BASE_URL`. Null when there is no base to send it to.
 */
export function appAddress(publicBaseUrl: string | null | undefined, url: string): string | null {
  if (!publicBaseUrl) return null;
  return `${publicBaseUrl.replace(/\/+$/, '')}${url}`;
}


export type SiteInput = {
  /** The visitor's language. The site is English only (V9); kept so the callers' shape does not change. */
  readonly locale: Locale;
  /** The address this page was asked at. */
  readonly path: '/' | '/site';
  /** `LEGAL_CONTACT_EMAIL`: the footer's Contact. Absent, no Contact link. */
  readonly contact: string | null;
  /** Where "Log in" goes: the app's own login. */
  readonly signIn: string;
  /** Sign-up is open on this installation (the operator's switch, a sender, a bot check): its address. */
  readonly signUp?: string | null;
  /** Otherwise the button opens the request form here. Absent (a test), the form's own address, `/request`. */
  readonly request?: string | null;
  /** The preview on the app host is not for search engines. */
  readonly noindex: boolean;
  /** The plan on offer, as the operator defined it from Stripe, with the trial and the card rule. Null: no price. */
  readonly pricing?: SitePricing | null;
};

/** The example sale, the same on every object of the page and in the demo shop (`tools/site-demo.ts`). */
export const SITE_SALE = { asked: 50, lowest: 56, offered: 63, list: 70, qty: 2, total: 126 } as const;

/** A whole price without its cents ("$49"), a price with cents as it is ("$49.50"). */
export function sitePrice(amountMinor: number, currency: string): string {
  const cur = currency.toUpperCase();
  const digits = new Intl.NumberFormat('en', { style: 'currency', currency: cur }).resolvedOptions().maximumFractionDigits ?? 2;
  const value = amountMinor / 10 ** digits;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, minimumFractionDigits: Number.isInteger(value) ? 0 : digits })
    .format(value);
}

const LANGUAGE_NAME: Record<(typeof DISCLOSURE_LOCALES)[number], string> = {
  en: 'English', zh: 'Chinese', ar: 'Arabic', es: 'Spanish', fr: 'French', pt: 'Portuguese',
};
/** The languages a reply may go out in without the owner's tap: those whose disclosure a native reader signed off. */
export const languagesAlone = (): string[] => DISCLOSURE_LOCALES.filter((l) => DISCLOSURE_NATIVE_REVIEW[l]).map((l) => LANGUAGE_NAME[l]);
const listed = (xs: readonly string[]): string =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

/** What the main button says and where it goes, from the sign-up mode and the trial. */
export function siteButton(v: Pick<SiteInput, 'signUp' | 'request' | 'pricing'>): { readonly href: string; readonly label: string; readonly short: string } {
  const days = v.pricing?.trialDays ?? null;
  if (v.signUp) return days ? { href: v.signUp, label: 'Try it free', short: 'Try it free' } : { href: v.signUp, label: 'Create your workspace', short: 'Start' };
  return { href: v.request ?? '/request', label: days ? 'Request a trial' : 'Request access', short: days ? 'Request a trial' : 'Request access' };
}

const mark = (): string => markDetail(200, null);
const FILTERS = `<svg class="defs" width="0" height="0" aria-hidden="true" focusable="false"><filter id="ink2" x="-4" y="-4" width="108" height="108" filterUnits="userSpaceOnUse"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="4" result="big"/><feColorMatrix in="big" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 5.1" result="worn"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="9" result="fine"/><feColorMatrix in="fine" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 2.25" result="grain"/><feComposite in="SourceGraphic" in2="worn" operator="in" result="a"/><feComposite in="a" in2="grain" operator="in" result="b"/><feDisplacementMap in="b" in2="fine" scale="1.3"/></filter><filter id="ink3"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="9" result="fine"/><feColorMatrix in="fine" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2 2.25" result="grain"/><feComposite in="SourceGraphic" in2="grain" operator="in" result="b"/><feDisplacementMap in="b" in2="fine" scale="1.8"/></filter></svg>`;

/** The switchboard's wires, drawn once: the lists' rows have a fixed height (`.sw li`), so the curves are known. */
const ROW = 68, HEAD = 33, ROWS = 7, H = HEAD + ROW * ROWS;
const wires = (side: 'l' | 'r'): string => {
  const hub = H / 2;
  let d = '';
  for (let i = 0; i < ROWS; i++) {
    const y = HEAD + ROW * i + 21;
    const at = hub + (i - (ROWS - 1) / 2) * 9;
    d += side === 'l' ? `<path d="M0 ${y}C50 ${y} 50 ${at} 100 ${at}"/>` : `<path d="M0 ${at}C50 ${at} 50 ${y} 100 ${y}"/>`;
  }
  return `<div class="wire w${side}" aria-hidden="true"><svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" focusable="false">${d}</svg></div>`;
};

export function renderSite(v: SiteInput): string {
  const go = siteButton(v);
  const signIn = esc(v.signIn);
  const plan = v.pricing?.plans[0] ?? null;
  const days = v.pricing?.trialDays ?? null;
  const card = v.pricing?.cardFirst === true;
  const year = new Date().getUTCFullYear();
  const inv = `F-${year}-0001`;
  const S = SITE_SALE;
  const $ = (n: number, cents = false) => `$${cents ? n.toFixed(2) : n}`;
  const btn = (cls: string) => `<a class="btn${cls}" href="${esc(go.href)}">${esc(go.label)}</a>`;
  const alone = listed(languagesAlone());

  // How a workspace starts, as it is today: the steps are the app's, in its order.
  const steps = [
    ...(v.signUp ? [] : ['Request an invitation here. We answer within one working day.']),
    'Create your account and accept the terms.',
    ...(card ? ['Save a card.'] : []),
    'Connect your first channel.',
  ];
  const startLine = days
    ? `The ${days} days start when your first channel is connected, and nothing is charged before they end.`
    : 'Nothing is charged before your first channel is connected.';

  const priceSection = plan ? `
<section class="price" id="price" aria-labelledby="price-h"><div class="wrap"><div class="cols">
<div class="l"><h2 class="h2" id="price-h">What it costs.</h2><p class="amt">${esc(sitePrice(plan.amountMinor, plan.currency))}<small>a month</small></p>
<ul class="terms"><li>${plan.customersAMonth} customers included</li>${days ? `<li>${days} days free</li>` : ''}</ul></div>
<div class="r"><h3>How you start</h3><ol class="path">${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p class="note">${esc(startLine)}</p><div class="acts">${btn('')}</div></div>
</div></div></section>` : '';

  const body = `<a class="skip" href="#content">Skip to content</a>
${FILTERS}
<header class="nav wrap"><a class="brand" href="#top" aria-label="Nomi, back to the top">${mark()}<span>Nomi</span></a>
<nav class="r" aria-label="Main"><a href="#sale">How it works</a><a href="#alone">Your setting</a>${plan ? '<a href="#price">Price</a>' : ''}<a href="#questions">Questions</a><a class="login" href="${signIn}">Log in</a><a class="btn w s" href="${esc(go.href)}">${esc(go.short)}</a></nav></header>
<main id="content" tabindex="-1">
<section class="hero field" id="top" aria-labelledby="hero-h"><div class="wrap hg">
<div class="hl"><p class="for">For businesses that sell over social media</p><h1 id="hero-h"><span>Every message <br><u>answered.</u></span> <span>Every sale <br>in the books.</span></h1></div>
<div class="pile"><input class="seal-in" type="checkbox" id="seal" aria-label="Send this reply">
<div class="slip">
<div class="sh"><b>Emma</b><span>on Instagram</span><span class="tm">16:44</span></div>
<p class="ask">I’d like two. Could you do ${$(S.asked)} each?</p>
<p class="lab"><span class="l1">Written for you</span><span class="l2">Sent, on your word</span></p>
<p class="draft">I can’t go as low as ${$(S.asked)}, but for two I can do ${$(S.offered)} each, so ${$(S.total)} for both. Does that work for you?</p>
<div class="scale" role="img" aria-label="They asked for ${$(S.asked)}. Your lowest price is ${$(S.lowest)}. The reply offers ${$(S.offered)}, your price for two. Your list price is ${$(S.list)}."><i class="no"></i><i class="ok"></i><span class="t a"><b>${$(S.asked)}</b>asked</span><span class="t f"><b>${$(S.lowest)}</b>lowest</span><span class="t o"><b>${$(S.offered)}</b>offered</span><span class="t li"><b>${$(S.list)}</b>list price</span></div>
<div class="act"><div class="txt"><div class="wait"><b>This reply waits for your word.</b><span class="hint">Tap the seal</span></div>
<div class="after"><p class="yes bub">Perfect, two please!</p><p class="nxt">The order waits for your tap too. <a href="#sale">See the rest of this sale</a></p></div></div>
<label class="sealb" for="seal"><span class="tg"></span><span class="mk">${mark()}</span></label></div>
</div></div>
<div class="hs"><p class="sub">Your assistant writes the replies. You decide which kinds may go out without you, and anything that needs a decision always comes to you.</p>
<div class="acts">${btn(' w')}</div></div>
</div></section>

<section class="sale" id="sale" aria-labelledby="sale-h"><div class="wrap">
<div class="top"><h2 class="h2" id="sale-h">One sale, start to finish.</h2><p class="lead">The same Emma, the same ${$(S.total)}, from the first message to your Books.</p></div>
<ol class="papers">
<li class="po p1"><div class="paper msg"><p class="ph"><b>Emma</b> · Instagram</p><p class="bub">I’d like two. Could you do ${$(S.asked)} each?</p><p class="rep">…for two I can do ${$(S.offered)} each, so ${$(S.total)} for both.</p><p class="bub">Perfect, two please!</p></div>
<div class="pc"><small>1</small><b>Sent</b><p>You tap the seal, the reply leaves as written, and Emma says yes.</p></div></li>
<li class="po p2"><div class="paper ord"><p class="pt">Order</p><p class="row"><span>Emma</span><span>Instagram</span></p><p class="row"><span>Linen shirt, sand</span><span>${S.qty} × ${$(S.offered, true)}</span></p><p class="sum"><span>Total</span><b>${$(S.total, true)}</b></p><p class="chip">Confirmed by you</p></div>
<div class="pc"><small>2</small><b>Ordered</b><p>Emma’s yes becomes an order, ready for your tap.</p></div></li>
<li class="po p3"><div class="paper inv"><p class="pt">Invoice <span>${inv}</span></p><p class="to">To Emma</p><p class="row"><span>Linen shirt, sand<br>${S.qty} × ${$(S.offered, true)}</span><b>${$(S.total, true)}</b></p><p class="sum"><span>Due</span><b>${$(S.total, true)}</b></p></div>
<div class="pc"><small>3</small><b>Invoiced</b><p>Confirming drafts the invoice in Books. You check it, then issue it.</p></div></li>
<li class="po p4"><div class="paper inv paid"><p class="pt">Invoice <span>${inv}</span></p><p class="to">To Emma</p><p class="row"><span>Linen shirt, sand<br>${S.qty} × ${$(S.offered, true)}</span><b>${$(S.total, true)}</b></p><p class="sum"><span>Due</span><b>$0.00</b></p><span class="stamp" aria-label="Paid">Paid</span></div>
<div class="pc"><small>4</small><b>Paid</b><p>When the ${$(S.total)} arrives, you record it and the invoice turns to Paid.</p></div></li>
<li class="po p5"><div class="paper led"><p class="lh">Received this month</p><p class="lr"><span>Today</span><span>Emma · ${inv}</span><b>+${$(S.total, true)}</b></p></div>
<div class="pc"><small>5</small><b>In the books</b><p>Books counts it in what you received this month.</p></div></li>
</ol></div></section>

<section class="rules" id="alone" aria-labelledby="alone-h"><div class="wrap">
<div class="rh"><h2 class="h2" id="alone-h">How much should it do alone?</h2><p class="lead">You choose, and you can change it at any time. Try it here.</p></div>
<div class="dial">
<fieldset><legend>How much your assistant does alone</legend><div class="ch"><label><input type="radio" name="lv" value="1" checked><span><b>Everything waits for me</b></span></label><label><input type="radio" name="lv" value="2"><span><b>Your assistant talks without me; prices wait for me</b></span></label><label><input type="radio" name="lv" value="3"><span><b>Your assistant also handles prices without me</b><i>The first price for each product still waits for you.</i></span></label></div></fieldset>
<div class="out"><h3>Then, when a customer writes</h3><ul>
<li class="k1"><q>Is the linen shirt in sand?</q><span class="st"><b class="w">Waits for your Send</b><b class="g">Goes out alone</b></span></li>
<li class="k2"><q>How much for two?</q><span class="st"><b class="w">Waits for your Send</b><b class="g">Goes out alone, after that product’s first price</b></span></li>
<li><q>Perfect, two please!</q><span class="st"><b class="x">Waits for your tap, on every setting</b></span></li>
<li><q>Can I talk to a person?</q><span class="st"><b class="x">Comes to you, on every setting</b></span></li></ul></div>
<p class="cap">Every new workspace starts at the first choice. The other two open once enough of your replies have gone out exactly as written. No setting confirms an order.</p></div>
<h3 class="r4">Four things no setting changes</h3>
<ol><li><h4>The price never goes below your lowest price.</h4><p>Prices and totals are worked out from your own figures. A reply whose number does not match is stopped.</p></li><li><h4>Only the promises you made.</h4><p>A refund, a warranty or a delivery term you did not record is kept out of the reply.</p></li><li><h4>Your customers are told.</h4><p>The first reply sent without you says they are talking to an assistant and offers a person. No reply claims to be a person.</p></li><li><h4>What your assistant cannot answer comes to you.</h4><p>Someone asking for a person is told a person will reply. A message that could not be read, or a request to delete their data, gets no reply at all. Either way you are told at once.</p></li></ol>
</div></section>

<section class="morning field" id="morning" aria-labelledby="morning-h"><div class="wrap mg">
<div class="mt"><p class="for">The next morning</p><h2 class="h2" id="morning-h">At 8 a.m., after a night of messages.</h2><p class="lead">Replies were written as the messages came in. Today shows what waits for you, in one list.</p></div>
<div class="paper today" role="img" aria-label="Today at 8:00: four waiting for you, the longest for nine hours. Send Maya the price. Send Noor this reply. Sofia asked for a person. Liam’s order of three linen shirts waits for your tap.">
<div class="th"><b>Today</b><span>8:00</span></div>
<p class="tw"><b>4 waiting for you</b><span>longest 9 h</span></p>
<p class="tc"><span>Instagram 2</span><span>WhatsApp 1</span><span>E‑mail 1</span></p>
<ul class="tl"><li><span class="q">Send Maya the price?</span><span class="m">written 23:12</span></li><li><span class="q">Send Noor this reply?</span><span class="m">written 01:40</span></li><li><span class="q">Sofia asked for a person</span><span class="m x">needs you</span></li><li><span class="q">Liam: 3 linen shirts</span><span class="m o">order to confirm</span></li></ul>
</div></div></section>

<section class="rest" aria-labelledby="rest-h"><div class="wrap">
<h2 class="h2" id="rest-h">What else customers write.</h2>
<ul class="say">
<li><q lang="zh">这件有大码吗？</q><p><b>In Chinese.</b> Your assistant replies in Chinese. A message in a language it does not yet write in comes to you, with nothing sent.</p></li>
<li><q>Price?</q><p><b>Under your post.</b> A comment asking the price comes to you with its post and product. You send the reply.</p></li>
<li><q>Where is my order #1042?</q><p><b>After the sale.</b> With your Shopify store connected, it is answered from the order itself, once the customer’s e‑mail matches it.</p></li>
<li><q>Is it still in stock?</q><p><b>On the shelf.</b> A question about stock comes to you. Only you know what is on the shelf.</p></li>
</ul></div></section>

<section class="where" aria-labelledby="where-h"><div class="wrap">
<div class="hd"><p class="tag">Where it works</p><h2 class="h2" id="where-h">It joins what you already use.</h2></div>
<div class="sw">
<div class="l"><h3>Where your customers write</h3><ul><li><b>WhatsApp</b><br><span>text, voice notes, photos</span></li><li><b>Instagram</b><br><span>direct messages</span></li><li><b>Messenger</b><br><span>through your Facebook Page</span></li><li><b>TikTok</b><br><span>direct messages</span></li><li><b>Telegram</b><br><span>your own start link</span></li><li><b>E‑mail</b><br><span>from your own mailbox</span></li><li><b>Chat on your site</b><br><span>a widget for your website</span></li></ul></div>
${wires('l')}<div class="hub">${mark()}</div>${wires('r')}
<div class="r"><h3>Where you sell and keep the books</h3><ul><li><b>Shopify</b><br><span>your products, read in</span></li><li><b>WhatsApp catalogue</b><br><span>your products, shown there</span></li><li><b>Stripe</b><br><span>payments, on your own account</span></li><li><b>Xero</b><br><span>books read in and written back</span></li><li><b>QuickBooks</b><br><span>books read in and written back</span></li><li><b>Odoo</b><br><span>books read in and written back</span></li><li><b>Google Sheets</b><br><span>your books kept in a sheet</span></li></ul></div></div>
</div></section>

<section class="books" id="books" aria-labelledby="books-h"><div class="wrap">
<div class="top"><h2 class="h2" id="books-h">What Books keeps for you.</h2><p class="lead">Emma’s invoice is one line in these pages, with the money it brought in.</p></div>
<ul class="kept">
<li><b>Invoices</b><span>Numbered, issued, and marked paid when you record the money. Credit notes too.</span></li>
<li><b>Cash, owed, profit</b><span>One page, current to today. Receipts and bank statements feed it.</span></li>
<li><b>Reports in plain words</b><span>What you made, money in and out, tax you owe. Each opens as a page or a spreadsheet.</span></li>
<li><b>The month, by e‑mail</b><span>A summary of the month arrives in your inbox.</span></li>
<li><b>Ad spend beside sales</b><span>What you spent on ads each month, next to what you sold.</span></li>
<li><b>Your accountant</b><span>Their own sign-in. Reads and downloads the books, never posts.</span></li>
</ul></div></section>
${priceSection}
<section class="faq" id="questions" aria-labelledby="faq-h"><div class="wrap"><h2 class="h2" id="faq-h">Questions</h2><div class="q2"><div>
<details><summary>Which languages does it answer in?</summary><p>Your assistant writes replies in ${esc(alone)}, in the customer’s own language. A message in any other language comes to you with nothing written or sent, and you answer it yourself.</p></details>
<details><summary>Where do my customers’ messages go?</summary><p>They stay in your Nomi workspace. To write a reply, the text goes to the service that writes it. The privacy page names every company involved, with its country.</p></details>
<details><summary>Which countries are the books for?</summary><p>The books come with accounts and tax codes for Morocco, the United Kingdom and the United States. Nomi does not file anything with a tax authority.</p></details></div><div>
<details><summary>Can I try it where nobody is reached?</summary><p>Yes. Practice is a copy of your workspace that can send to no one. Try anything there first.</p></details>
<details><summary>Can I get my data out?</summary><p>Yes. Download everything as spreadsheets at any time, delete any one customer’s data, or close the workspace.</p></details>
<details><summary>How do I start?</summary><p>${steps.map(esc).join(' ')} ${esc(startLine)}${days && card ? ' A sign-up our checks cannot confirm starts without the free days, and is told so before the card is saved.' : ''}</p></details></div></div></div></section>

<section class="end field" aria-labelledby="end-h"><div class="wrap"><div class="cols">
<div><h2 id="end-h">The last word<br>is <em>yours.</em></h2><div class="acts">${btn(' w')}<a class="lnk" href="${signIn}">Log in</a></div></div>
<div class="big">${mark()}</div></div>
<footer class="foot"><span>Nomi. Answers your customers. Keeps your books.</span><nav class="links" aria-label="Nomi"><a href="#questions">Help</a>${v.contact ? `<a href="mailto:${esc(v.contact)}">Contact</a>` : ''}<a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/cookies">Cookies</a><a href="/refunds">Refunds</a><a href="/data-deletion">Your data</a></nav></footer>
</div></section>
</main>`;

  return siteDocument({
    title: 'Nomi. Every message answered, every sale in the books.',
    description: 'Nomi answers your customers on social media and keeps the books for every sale. You choose what goes out without you.',
    noindex: v.noindex, css: SITE_CSS, body,
  });
}

/** The one writer of a site page: everything inside it but the three font files; no script. */
export function siteDocument(d: { readonly title: string; readonly description?: string; readonly noindex: boolean; readonly css: string; readonly body: string }): string {
  return `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${d.noindex ? '<meta name="robots" content="noindex, nofollow">\n' : ''}<title>${esc(d.title)}</title>
${d.description ? `<meta name="description" content="${esc(d.description)}">\n` : ''}<meta name="theme-color" content="#9A0F5E">
<link rel="icon" href="${faviconDataUri()}">
<style>${SITE_FACES_CSS}
${d.css}</style>
</head><body data-surface="site">${d.body}</body></html>`;
}

/** The field's grain: an SVG noise, as base64 (a percent-encoded URI would put "%" in the page). */
const GRAIN = `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .55 0"/></filter><rect width="220" height="220" filter="url(#n)"/></svg>`).toString('base64')}`;

/**
 * The site's rules (V8's theme, kept: the seal's magentas, paper and blush, Newsreader and Hanken Grotesk, five text
 * sizes — 14, 16, 18, 22, 28 — and the display sizes of the headings and the price). No "%" anywhere on the page:
 * proportions are container units (cqw), lengths or fractions.
 */
export const SITE_CSS = `
:root{
 --m:#9A0F5E;
 --m2:#B31B6E;
 --m3:#7C0A4B;
 --paper:#fff;
 --blush:#FBF2F6;
 --blush2:#F4E2EA;
 --ink:#1D1218;
 --ink2:#54474D;
 --ink3:#6E6066;
 --line:rgba(29,18,24,.13);
 --color-brand:var(--m);
 --color-coin:var(--m);
 --pad:max(28px,calc((100vw - 1200px)/2));
 --disp:NR,Georgia,serif;
 --dw:400;
 --dl:-.032em;
}
*{box-sizing:border-box}html,body{margin:0}html{scroll-behavior:smooth}
body{font:400 16px/1.5 HK,system-ui,sans-serif;color:var(--ink);background:var(--paper);-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:hidden}
a{color:inherit;text-decoration:none}
h1,h2,h3,h4,p,ul,ol,figure{margin:0}ul,ol{padding:0;list-style:none}
.defs{position:absolute;width:0;height:0;overflow:hidden}
:focus-visible{outline:2px solid var(--m);outline-offset:3px;border-radius:3px}.field :focus-visible{outline-color:#fff}
main:focus{outline:none}
.skip{position:absolute;left:12px;top:-80px;z-index:10;background:#fff;color:var(--ink);padding:12px 18px;border-radius:4px;font-weight:500}
.skip:focus{top:12px}
.wrap{padding:0 var(--pad)}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 24px;border-radius:99px;background:var(--m);color:#fff;font-size:16px;font-weight:500;border:0;cursor:pointer;transition:background .2s;text-align:center}
.btn:hover{background:var(--m3)}.btn.w{background:#fff;color:var(--ink)}.btn.w:hover{background:var(--blush)}.btn.s{min-height:44px;padding:0 20px}
.lnk{display:inline-flex;align-items:center;min-height:44px;font-size:16px;font-weight:500;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:6px}
.tag,.for{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:500;color:var(--ink2);margin-bottom:18px}.tag:before,.for:before{content:"";width:7px;height:7px;background:var(--m);flex:none}
.field .for{color:#fff;font-size:16px;opacity:.92;margin-bottom:22px}.field .for:before{background:#fff}
.h2{font:var(--dw) clamp(34px,3.7vw,54px)/1.04 var(--disp);letter-spacing:var(--dl);text-wrap:balance}
.lead{font-size:18px;line-height:1.5;color:var(--ink2);max-width:30em;margin-top:18px}
.acts{display:flex;gap:28px;align-items:center;margin-top:30px;flex-wrap:wrap}
/* the field: the seal's magentas, with grain */
.field{position:relative;color:#fff;background:radial-gradient(1700px 900px at 160px 0,var(--m2) 0,var(--m) 760px,var(--m3) 1600px);isolation:isolate}
.field:before{content:"";position:absolute;inset:0;z-index:-1;opacity:.5;mix-blend-mode:soft-light;background-image:url(${GRAIN})}
.field ::selection{background:#fff;color:var(--m)}
.field .lead{color:#fff;opacity:.94}
/* the bar */
.nav{position:absolute;top:0;left:0;right:0;z-index:3;display:flex;align-items:center;height:80px;color:#fff}
.brand{display:flex;align-items:center;gap:11px;min-height:44px;font:500 22px/1 HK,sans-serif;letter-spacing:-.02em}.brand svg{width:30px;height:30px;--color-brand:#fff;--color-coin:#fff}
.nav .r{margin-left:auto;display:flex;gap:30px;align-items:center;font-size:16px}.nav .r a:not(.btn){display:inline-flex;align-items:center;min-height:44px;opacity:.92}.nav .r a:not(.btn):hover{opacity:1}
/* the first screen */
.hero{padding-top:80px}
.hg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,560px);grid-template-areas:"hl st" "hs st";column-gap:clamp(40px,6vw,96px);align-content:center;min-height:calc(100svh - 80px);padding-top:clamp(28px,5vh,60px);padding-bottom:clamp(64px,10vh,110px)}
.hl{grid-area:hl;align-self:end}.hs{grid-area:hs;align-self:start}.pile{grid-area:st;align-self:center}
.hero h1{font:var(--dw) clamp(46px,5.35vw,80px)/1.0 var(--disp);letter-spacing:var(--dl)}
.hero h1 span{display:block}.hero h1 span+span{margin-top:.2em}
.hero h1 u{text-decoration:underline 2px transparent;text-underline-offset:.12em;transition:text-decoration-color .9s}
.hg:has(.seal-in:checked) h1 u{text-decoration-color:#fff}
.hero .sub{font-size:18px;line-height:1.5;max-width:28em;margin-top:30px;opacity:.96}
/* the slip */
.pile{position:relative}
.pile:before{content:"";position:absolute;inset:14px -14px -16px 18px;background:#F6DCE8;transform:rotate(2.2deg);border-radius:5px;box-shadow:0 30px 60px -30px rgba(50,0,28,.6)}
.seal-in{position:absolute;opacity:0;width:1px;height:1px;margin:0;pointer-events:none}
.slip{position:relative;background:#fff;color:var(--ink);border-radius:5px;padding:28px 34px;box-shadow:0 44px 80px -36px rgba(50,0,28,.75)}
.sh{display:flex;gap:8px;align-items:center;font-size:14px;color:var(--ink3);padding-bottom:16px;border-bottom:1px solid var(--line);margin-bottom:20px}.sh b{color:var(--ink);font-weight:500}.sh .tm{margin-left:auto}
.ask,.bub{display:inline-block;background:var(--blush);border-radius:18px 18px 18px 5px;padding:11px 17px;font-size:16px;line-height:1.35}
.lab{font-size:14px;color:var(--ink3);margin:22px 0 9px;display:flex;align-items:center;gap:8px}.lab:before{content:"";width:7px;height:7px;background:var(--m);flex:none}
.lab .l2{display:none}
.draft{font:400 22px/1.2 NR,Georgia,serif;letter-spacing:-.018em;color:var(--ink2);transition:color .8s}
.scale{position:relative;height:62px;margin:20px 2px 0;container-type:inline-size}
.scale i{position:absolute;top:9px;height:0}.scale .no{left:0;width:30cqw;border-top:1.5px dashed rgba(29,18,24,.34)}.scale .ok{left:30cqw;right:0;border-top:2px solid var(--m);top:8.5px}
.scale .t{position:absolute;top:0;font-size:14px;line-height:1.25;color:var(--ink3);padding-top:24px;white-space:nowrap}
.scale .t:before{content:"";position:absolute;top:5px;width:9px;height:9px;background:#fff;border:1.5px solid rgba(29,18,24,.45)}
.scale .t b{display:block;font:500 16px/1.2 HK,sans-serif;color:var(--ink)}
.scale .a{left:0}.scale .a:before{left:0}.scale .li{right:0;text-align:right}.scale .li:before{right:0;border-color:var(--m)}
.scale .f,.scale .o{width:96px;margin-left:-48px;text-align:center}
.scale .f{left:30cqw}.scale .f:before{left:43.5px;border-color:var(--m)}
.scale .o{left:65cqw;color:var(--m);font-weight:500}.scale .o b{color:var(--m)}
.scale .o:before{left:39.5px;top:1px;width:17px;height:17px;background:var(--m);border:0;box-shadow:0 0 0 4px #fff,0 0 0 5px rgba(154,15,94,.3)}
.act{display:grid;grid-template-columns:minmax(0,1fr) 124px;column-gap:22px;align-items:center;margin-top:18px;padding-top:18px;border-top:1px dashed rgba(154,15,94,.35);min-height:142px}
.txt{position:relative;min-height:104px;display:grid;align-items:center}
.wait,.after{grid-area:1/1;transition:opacity .5s,transform .5s}
.wait b{display:block;font:500 22px/1.2 HK,sans-serif;letter-spacing:-.015em}
.hint{display:flex;align-items:center;gap:8px;font-size:16px;color:var(--m);font-weight:500;margin-top:8px}
.hint:after{content:"";width:22px;height:1.5px;background:var(--m);animation:nudge .8s ease-in-out infinite alternate}
@keyframes nudge{to{transform:translateX(7px)}}
.after{display:flex;flex-direction:column;justify-content:center;gap:10px;visibility:hidden}
.yes{align-self:flex-start;opacity:0;transform:translateY(8px);transition:opacity .5s 1s,transform .5s 1s}
.nxt{font-size:16px;color:var(--ink2);opacity:0;transition:opacity .6s 2s}
.nxt a{color:var(--m);font-weight:500;text-decoration:underline;text-underline-offset:4px;display:inline-block;padding:12px 0;margin:-12px 0}
.sealb{position:relative;display:block;width:124px;height:124px;cursor:pointer;-webkit-tap-highlight-color:transparent}
.sealb .tg{position:absolute;inset:6px;border:1.5px dashed rgba(154,15,94,.45);border-radius:3px}
.sealb .mk{position:absolute;inset:6px;display:block;transform:translate(-9px,-15px) rotate(-8deg);filter:drop-shadow(9px 16px 9px rgba(90,0,50,.3));animation:hov 2.8s ease-in-out infinite alternate}
.sealb .mk svg{width:112px;height:112px;display:block}
@keyframes hov{to{transform:translate(-7px,-21px) rotate(-6deg);filter:drop-shadow(11px 22px 12px rgba(90,0,50,.24))}}
.sealb:hover .mk{animation-play-state:paused}
.sealb:active .mk{animation:none;transform:rotate(-5deg) scale(.93);filter:none}
.seal-in:focus-visible + .slip .sealb .tg{outline:2px solid var(--m);outline-offset:4px}
.seal-in:checked + .slip .sealb{cursor:default;pointer-events:none}
.seal-in:checked + .slip .sealb .mk{animation:none;transform:rotate(-5deg);filter:url(#ink2);transition:transform .35s cubic-bezier(.2,1.6,.4,1)}
.seal-in:checked + .slip .sealb .tg{border-style:solid;border-color:var(--m);animation:bloom .7s ease-out forwards}
@keyframes bloom{from{opacity:.55;transform:rotate(-5deg) scale(1)}to{opacity:0;transform:rotate(-5deg) scale(1.22)}}
.seal-in:checked + .slip .wait{opacity:0;transform:translateY(-6px);visibility:hidden}
.seal-in:checked + .slip .after{visibility:visible}
.seal-in:checked + .slip :is(.yes,.nxt){opacity:1;transform:none}
.seal-in:checked + .slip .draft{color:var(--ink)}
.seal-in:checked + .slip .lab .l1{display:none}.seal-in:checked + .slip .lab .l2{display:inline}
/* one sale, as paper */
.sale{padding:clamp(64px,7vw,104px) 0;background:var(--blush)}
.top{display:flex;justify-content:space-between;align-items:flex-end;gap:40px}.top .lead{margin:0 0 6px;max-width:22em}
.papers{position:relative;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));column-gap:clamp(16px,2vw,28px);align-items:start;margin-top:clamp(40px,5vw,64px)}
.papers:before{content:"";position:absolute;left:0;right:0;top:88px;border-top:1.5px dashed rgba(154,15,94,.45)}
.po{position:relative;display:flex;flex-direction:column;gap:22px}
.p2{margin-top:36px}.p3{margin-top:12px}.p4{margin-top:48px}.p5{margin-top:96px}
.paper{position:relative;background:#fff;color:var(--ink);border-radius:4px;padding:18px 18px 20px;font-size:14px;line-height:1.4;box-shadow:0 0 0 1px rgba(60,10,40,.07),0 2px 4px rgba(60,10,40,.05),0 30px 60px -34px rgba(90,10,55,.5)}
.p1 .paper{transform:rotate(-1.4deg)}.p2 .paper{transform:rotate(1.1deg)}.p3 .paper{transform:rotate(-.6deg)}.p4 .paper{transform:rotate(1.6deg)}.p5 .paper{transform:rotate(-.8deg)}
.paper .ph{font-size:14px;color:var(--ink3);padding-bottom:10px;border-bottom:1px solid var(--line);margin-bottom:12px}.paper .ph b{color:var(--ink);font-weight:500}
.paper .bub{font-size:14px;padding:8px 12px}
.paper .rep{font:400 16px/1.25 NR,Georgia,serif;margin:10px 0}
.pt{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font:400 22px/1.1 NR,Georgia,serif;letter-spacing:-.02em;padding-bottom:10px;border-bottom:1px solid var(--ink);margin-bottom:10px}
.pt span{font:500 14px/1 HK,sans-serif;letter-spacing:0;color:var(--ink3)}
.paper .row{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--line)}.paper .row span:first-child{color:var(--ink2)}
.paper .to{color:var(--ink3);margin-bottom:4px}
.paper .sum{display:flex;justify-content:space-between;align-items:baseline;padding-top:10px}.paper .sum b{font:400 22px/1 NR,Georgia,serif;letter-spacing:-.02em}
.chip{display:inline-flex;margin-top:12px;padding:4px 10px;border-radius:3px;background:var(--ink);color:#fff;font-weight:500;font-size:14px}
.paid .to{padding-bottom:30px}.paid .stamp{position:absolute;right:14px;top:50px;display:grid;place-items:center;width:96px;height:52px;border:3px solid var(--m);border-radius:3px;color:var(--m);font:600 22px/1 HK,sans-serif;letter-spacing:.14em;text-transform:uppercase;transform:rotate(-11deg);filter:url(#ink2);opacity:.92}
.led{padding:14px 16px}.led .lh{font-size:14px;color:var(--ink3);margin-bottom:8px}
.led .lr{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:10px;row-gap:2px;padding-top:8px;border-top:1px solid var(--ink)}
.led .lr span:first-child{color:var(--ink3)}.led .lr b{grid-column:1/-1;font:400 22px/1.1 NR,Georgia,serif;color:var(--m)}
.pc small{display:block;font:500 14px/1 HK,sans-serif;color:var(--m);margin-bottom:6px}
.pc b{display:block;font:var(--dw) 28px/1.1 var(--disp);letter-spacing:-.02em}
.pc p{font-size:16px;color:var(--ink2);margin-top:6px}
/* the setting */
.rules{padding:clamp(64px,7vw,104px) 0 clamp(56px,6vw,88px);background:#fff}
.rh{display:flex;justify-content:space-between;align-items:flex-end;gap:40px}.rh .lead{margin:0 0 6px;max-width:20em}
.dial{margin-top:36px;background:#fff;border-radius:8px;padding:26px 30px 22px;box-shadow:0 0 0 1px rgba(60,10,40,.09),0 2px 4px rgba(60,10,40,.05),0 34px 70px -40px rgba(90,10,55,.42)}
.dial fieldset{border:0;margin:0;padding:0;min-width:0}.dial legend{padding:0;font:500 14px/1.3 HK,sans-serif;color:var(--ink3);margin-bottom:10px}
.dial .ch{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:30px}
.dial label{display:grid;grid-template-columns:20px minmax(0,1fr);column-gap:12px;align-items:start;padding:15px 0 18px;border-top:1px solid var(--line);cursor:pointer;min-height:48px}
.dial input{appearance:none;-webkit-appearance:none;width:18px;height:18px;margin:1px 0 0;border:1.5px solid var(--m);border-radius:999px;background:#fff;cursor:pointer}
.dial input:checked{background:var(--m);box-shadow:inset 0 0 0 4px #fff}
.dial label b{display:block;font:500 16px/1.25 HK,sans-serif;letter-spacing:-.008em;color:var(--ink2)}.dial label:has(input:checked) b{color:var(--ink)}
.dial label i{display:block;font-style:normal;font-size:14px;line-height:1.35;color:var(--ink3);margin-top:4px}
.out{margin-top:10px}.out h3{font:500 14px/1.3 HK,sans-serif;color:var(--ink3);margin-bottom:10px}
.out ul{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:30px}
.out li{padding:11px 0 13px;border-top:1px solid var(--line)}
.out q,.say q{quotes:"\\201C" "\\201D"}
.out q{display:block;font:400 22px/1.2 NR,Georgia,serif;letter-spacing:-.015em}
.st{display:block;margin-top:7px;min-height:28px}
.st b{display:inline-flex;align-items:center;min-height:28px;padding:5px 11px;font:500 14px/1.25 HK,sans-serif;border-radius:3px}
.st .w{border:1.5px dashed rgba(154,15,94,.55);color:var(--m)}.st .g{display:none;background:var(--m);color:#fff}.st .x{background:var(--ink);color:#fff}
.dial:has(input[value="2"]:checked) .k1 .w,.dial:has(input[value="3"]:checked) :is(.k1,.k2) .w{display:none}
.dial:has(input[value="2"]:checked) .k1 .g,.dial:has(input[value="3"]:checked) :is(.k1,.k2) .g{display:inline-flex}
.dial .cap{margin-top:14px;padding-top:14px;border-top:1px solid var(--line);font-size:14px;color:var(--ink3);max-width:38em;text-wrap:balance}
.r4{font:500 16px/1.3 HK,sans-serif;color:var(--ink3);margin-top:clamp(40px,4.4vw,60px)}
.rules ol{counter-reset:r;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));column-gap:clamp(28px,4vw,56px);margin-top:16px}
.rules ol li{counter-increment:r;padding:18px 0 6px;border-top:1px solid var(--line)}
.rules ol li:before{content:counter(r);display:block;font:400 28px/1 NR,Georgia,serif;color:var(--m);margin-bottom:10px}
.rules ol h4{font:500 18px/1.25 HK,sans-serif;letter-spacing:-.012em}.rules ol p{font-size:16px;color:var(--ink2);margin-top:6px;max-width:27em}
/* the morning: magenta and paper in the middle of the page */
.morning{padding:clamp(72px,8vw,116px) 0}
.mg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,520px);column-gap:clamp(40px,7vw,110px);align-items:center}
.today{padding:24px 28px 18px;transform:rotate(-1.2deg);font-size:16px}
.th{display:flex;justify-content:space-between;align-items:baseline;padding-bottom:12px;border-bottom:1px solid var(--ink)}.th b{font:400 28px/1 NR,Georgia,serif;letter-spacing:-.02em}.th span{color:var(--ink3);font-size:14px}
.tw{display:flex;gap:12px;align-items:baseline;margin-top:14px}.tw b{font-weight:500;font-size:18px}.tw span{color:var(--ink3);font-size:14px}
.tc{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 12px}.tc span{font-size:14px;padding:3px 10px;border:1px solid var(--line);border-radius:99px;color:var(--ink2)}
.tl li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}
.tl .q{font-weight:500}.tl .m{flex:none;font-size:14px;color:var(--ink3)}
.tl .x{color:#fff;background:var(--ink);padding:3px 9px;border-radius:3px}.tl .o{color:var(--m);border:1.5px dashed rgba(154,15,94,.55);padding:2px 9px;border-radius:3px}
/* what else customers write: fewer, larger lines */
.rest{padding:clamp(64px,7vw,104px) 0 clamp(56px,6vw,88px)}
.say{margin-top:clamp(30px,3.6vw,48px)}
.say li{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);column-gap:clamp(30px,5vw,80px);align-items:baseline;padding:26px 0 28px;border-top:1px solid var(--line)}
.say li:last-child{border-bottom:1px solid var(--line)}
.say q{display:block;font:var(--dw) clamp(30px,3.2vw,46px)/1.08 var(--disp);letter-spacing:var(--dl)}
.say p{font-size:18px;color:var(--ink2);max-width:26em}.say p b{display:block;font-weight:500;color:var(--m);font-size:16px;margin-bottom:4px}
/* where it works (the switchboard) */
.where{padding:clamp(70px,8vw,110px) 0;background:var(--blush);font-size:17px}
.where .hd{text-align:center;margin-bottom:clamp(40px,5vw,64px)}.where .tag{justify-content:center;font-size:14.5px}.where .h2{margin:0 auto;max-width:13em}
.sw{display:grid;grid-template-columns:minmax(0,1fr) clamp(60px,9vw,150px) 150px clamp(60px,9vw,150px) minmax(0,1fr);align-items:center}
.sw .l{grid-column:1;text-align:right}.sw .r{grid-column:5}
.wire{align-self:stretch;container-type:size}.wl{grid-column:2;margin-left:14px}.wr{grid-column:4;margin-right:14px}
.wire svg{display:block;width:100cqw;height:100cqh;overflow:visible}
.wire path{fill:none;stroke:var(--m);stroke-width:1.2;opacity:.42;vector-effect:non-scaling-stroke}
.sw h3{height:33px;margin:0;font:500 14.5px/19px HK,sans-serif;color:var(--ink2)}
.sw li{height:68px;padding:9px 0;white-space:nowrap}.sw li b{display:inline-block;font:500 21px/24px HK,sans-serif;letter-spacing:-.015em}.sw li span{display:inline-block;font-size:14.5px;line-height:26px;color:var(--ink3)}
.hub{grid-column:3;position:relative;width:150px;height:150px;background:#fff;border-radius:6px;display:grid;place-items:center;box-shadow:0 0 0 1px rgba(154,15,94,.16),0 30px 60px -30px rgba(90,10,55,.5);z-index:1}.hub svg{width:104px;height:104px}
/* books */
.books{padding:clamp(64px,7vw,104px) 0 clamp(56px,6vw,88px)}
.kept{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:clamp(28px,4vw,56px);row-gap:34px;margin-top:clamp(36px,4.4vw,56px)}
.kept li{border-top:1px solid var(--ink);padding-top:16px}.kept b{display:block;font:500 18px/1.25 HK,sans-serif;letter-spacing:-.01em}.kept span{display:block;font-size:16px;color:var(--ink2);margin-top:4px;max-width:22em}
/* price */
.price{padding:clamp(64px,7vw,96px) 0;background:var(--blush)}
.price .cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,480px);column-gap:clamp(40px,7vw,110px);align-items:center}
.amt{display:flex;align-items:baseline;gap:16px;margin-top:30px;font:400 clamp(104px,11vw,164px)/.86 NR,Georgia,serif;letter-spacing:-.055em}
.amt small{font:500 16px/1 HK,sans-serif;letter-spacing:0;color:var(--ink2)}
.terms{margin-top:28px}.terms li{font-size:22px;line-height:1.3;padding:10px 0;border-top:1px solid var(--line)}.terms li:last-child{border-bottom:1px solid var(--line)}
.price .r{background:#fff;border-radius:4px;padding:30px 32px 32px;box-shadow:0 0 0 1px rgba(60,10,40,.07),0 40px 70px -40px rgba(90,10,55,.5)}
.price .r h3{font:400 28px/1.1 NR,Georgia,serif;letter-spacing:-.02em;padding-bottom:14px;border-bottom:1px solid var(--ink)}
.path{counter-reset:p}.path li{counter-increment:p;display:grid;grid-template-columns:28px minmax(0,1fr);padding:12px 0;border-bottom:1px solid var(--line);font-size:16px}
.path li:before{content:counter(p);font:500 14px/1.6 HK,sans-serif;color:var(--m)}
.price .note{font-size:16px;color:var(--ink2);margin-top:14px}
.price .acts{margin-top:22px}
/* questions */
.faq{padding:clamp(64px,7vw,104px) 0 clamp(56px,6vw,88px)}
.q2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:clamp(40px,6vw,96px);align-items:start;margin-top:clamp(28px,3.4vw,44px)}
.faq details{border-top:1px solid var(--line)}.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:20px;min-height:68px;font:500 18px/1.3 HK,sans-serif;letter-spacing:-.01em}
.faq summary::-webkit-details-marker{display:none}
.faq summary:after{content:"";flex:none;width:11px;height:11px;border-right:1.5px solid var(--m);border-bottom:1.5px solid var(--m);transform:rotate(45deg) translate(-3px,-3px);transition:transform .3s}
.faq details[open] summary:after{transform:rotate(-135deg) translate(-3px,-3px)}
.faq details p{font-size:16px;color:var(--ink2);max-width:36em;padding:0 40px 24px 0}
/* the end */
.end{padding:clamp(64px,7.4vw,108px) 0 0}
.end .cols{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;column-gap:60px}
.end h2{font:var(--dw) clamp(54px,8.4vw,132px)/.94 var(--disp);letter-spacing:calc(var(--dl) - .012em)}
.end h2 em{font-style:italic;font-weight:400;letter-spacing:-.04em}
.end .acts{margin-top:44px}
.big{width:clamp(150px,19vw,280px);transform:rotate(-7deg);--color-brand:#fff;--color-coin:#fff;opacity:.96}.big svg{width:clamp(150px,19vw,280px);height:auto;display:block;filter:url(#ink3)}
.foot{margin-top:clamp(60px,7vw,100px);border-top:1px solid rgba(255,255,255,.28);padding:22px 0 36px;display:flex;gap:6px 34px;font-size:16px;flex-wrap:wrap;align-items:center}.foot span{margin-right:auto;opacity:.92}.links{display:flex;flex-wrap:wrap;gap:0 34px}.foot a{display:inline-flex;align-items:center;min-height:44px;opacity:.92}.foot a:hover{opacity:1}
@media (min-width:1700px){.field .wrap,.nav{--pad:calc((100vw - 1440px)/2)}.hg{grid-template-columns:minmax(0,1fr) minmax(0,640px)}.hero h1{font-size:96px}.pile{zoom:1.12}.hero .sub{font-size:22px}}
@media (max-width:1020px){
 .hg{display:block;min-height:0;padding-top:26px;padding-bottom:72px}
 .hero h1{font-size:clamp(46px,7.3vw,66px)}.hero h1 br{display:none}
 .pile{max-width:640px;margin:40px auto 0}
 .hs{margin-top:50px;display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:36px;align-items:center}.hero .sub{margin-top:0}.hs .acts{margin-top:0}
 .h2{font-size:clamp(40px,5.6vw,54px)}
 .top,.rh{display:block}.top .lead,.rh .lead{margin-top:16px}
 .papers{grid-template-columns:minmax(0,1fr);row-gap:30px}.papers:before{display:none}
 .po{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);column-gap:40px;align-items:center;margin-top:0}
 .p2 .paper,.p4 .paper{order:0}
 .out ul{grid-template-columns:repeat(2,minmax(0,1fr))}.rules ol{grid-template-columns:repeat(2,minmax(0,1fr))}
 .mg{grid-template-columns:minmax(0,1fr) minmax(0,400px);column-gap:40px}
 .kept{grid-template-columns:repeat(2,minmax(0,1fr))}
 .price .cols{grid-template-columns:minmax(0,1fr) minmax(0,400px);column-gap:40px}
 .sw{grid-template-columns:minmax(0,1fr) clamp(30px,5vw,60px) 120px clamp(30px,5vw,60px) minmax(0,1fr)}.hub{width:120px;height:120px}.hub svg{width:82px;height:82px}
 .say li{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
}
@media (max-width:1020px) and (max-height:480px){.nav{height:56px}.hero{padding-top:56px}.hg{padding-top:6px}.hero h1{font-size:36px}.pile{margin-top:18px}}
@media (max-width:700px){
 :root{--pad:20px}
 .nav{height:54px}.nav .r{gap:14px}.nav .r a:not(.btn):not(.login){display:none}.brand{font-size:22px}.brand svg{width:27px;height:27px}.nav .btn.s{min-height:44px;padding:0 16px}
 .hero{padding-top:54px}
 .hg{padding-top:2px;padding-bottom:40px}
 .field .for{display:none}
 .hero h1{font-size:clamp(28px,8.2vw,34px);line-height:1.04}.hero h1 br{display:none}.hero h1 span+span{margin-top:0}
 .pile{margin:10px 0 0;max-width:none}.pile:before{inset:8px -6px -8px 8px}
 .slip{padding:10px 14px 10px}.sh{padding-bottom:6px;margin-bottom:8px}.ask{font-size:16px;padding:6px 12px}.lab{margin:8px 0 4px}
 .draft{font-size:18px;line-height:1.2}
 .scale{margin-top:8px;height:50px}.scale .t{padding-top:19px;line-height:1.15}.scale .t b{font-size:16px}
 .act{grid-template-columns:minmax(0,1fr) 72px;column-gap:12px;min-height:0;margin-top:6px;padding-top:8px}.txt{min-height:66px}
 .sealb{width:72px;height:72px}.sealb .mk{inset:4px;transform:translate(-4px,-7px) rotate(-8deg)}.sealb .mk svg{width:64px;height:64px}.sealb .tg{inset:4px}
 @keyframes hov{to{transform:translate(-3px,-10px) rotate(-6deg)}}
 .wait b{font-size:18px}.hint{margin-top:4px}.nxt{font-size:14px}
 .hs{margin-top:12px;display:block}.hero .sub{font-size:16px;margin-top:0}.hs .acts{margin-top:10px}
 .h2{font-size:clamp(32px,9vw,38px)}.lead{font-size:16px}
 .sale,.rules,.rest,.books,.faq,.price{padding:44px 0}.morning,.where{padding:48px 0}
 .papers{margin-top:28px;row-gap:22px}
 .po{grid-template-columns:minmax(0,1fr);row-gap:12px}
 .paper{padding:14px 16px 16px}.p1 .paper,.p2 .paper,.p3 .paper,.p4 .paper,.p5 .paper{transform:none}
 .pc{display:grid;grid-template-columns:22px minmax(0,1fr);column-gap:6px}.pc small{grid-row:1/3;margin:6px 0 0}.pc b{font-size:22px}.pc p{margin-top:2px}
 .dial{padding:14px 16px 12px;margin:20px -4px 0}.dial .ch,.out ul{display:block}.dial label{padding:10px 0 11px;min-height:44px}.out{margin-top:12px}.out li{padding:8px 0}.out q{font-size:18px}.st{margin-top:4px}
 .rules ol{display:block;margin-top:10px}.rules ol li{display:grid;grid-template-columns:30px minmax(0,1fr);padding:10px 0}.rules ol li:before{font-size:22px;margin:0}.rules ol h4{font-size:16px}.rules ol p{display:none}
 .mg{display:block}.today{margin-top:30px;padding:18px 18px 12px;transform:rotate(-.8deg)}.tl li{padding:10px 0}
 .say li{display:block;padding:18px 0 20px}.say q{font-size:30px}.say p{margin-top:8px;font-size:16px}
 .sw{display:block}.wire{display:none}.sw .l{text-align:left}
 .sw .l,.sw .r{position:relative;padding-left:74px}.sw .l:before,.sw .r:before{content:"";position:absolute;left:47px;width:1.2px;background:var(--m);opacity:.45}
 .sw .l:before{top:44px;bottom:-30px}.sw .r:before{top:-30px;bottom:28px}
 .sw h3{height:auto;margin-bottom:6px}.sw li{position:relative;height:auto;padding:10px 0;white-space:normal}.sw li:before{content:"";position:absolute;left:-26px;top:22px;width:18px;height:1.2px;background:var(--m);opacity:.45}
 .sw li br{display:none}.sw li b{display:block;font-size:18.5px}.sw li span{display:block;line-height:1.4}
 .hub{margin:22px 0;width:96px;height:96px}.hub svg{width:66px;height:66px}
 .where .hd{text-align:left}.where .tag{justify-content:flex-start}.where .h2{margin:0}
 .kept{display:block;margin-top:24px}.kept li{margin-top:18px}
 .price .cols{display:block}.amt{font-size:92px;margin-top:20px}.terms li{font-size:18px}.price .r{margin-top:32px;padding:22px 20px 24px}
 .q2{display:block}.q2>div+div details:first-child{border-top:0}.q2>div:first-child details:last-child{border-bottom:0}
 .faq summary{min-height:60px}.faq details p{padding-right:0}
 .end .cols{display:block}.end h2{font-size:clamp(52px,15.5vw,68px)}.big{width:120px;margin-top:40px}.big svg{width:120px}
 .foot{gap:0 26px;margin-top:56px}.links{gap:0 22px}.foot span{flex:0 1 100vw;margin-bottom:8px}
}
@media (max-width:380px){.nav .login{display:none}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.sealb .mk,.hint:after{animation:none}.yes,.nxt,.wait,.after{transition:none}}
`;
