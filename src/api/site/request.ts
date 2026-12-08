import { markDetail } from '../../core/owner/brand.js';
import { esc } from '../web/layout.js';
import { siteDocument, SITE_CSS } from './site.js';
import { mayLoad } from '../web/thirdParty.js';

/**
 * Homepage V9 (0253) — THE TRIAL REQUEST, while sign-up is by invitation (the owner's prompt of 2026-12-03, part 3).
 *
 * V8's request page was a drawing: nothing received it, and with scripts off its form put the e-mail in the page's
 * address. This one is real:
 *   · the form POSTs (never GET), so nothing typed is ever in an address, a log line or a history entry;
 *   · it is robot-checked: the installation's bot check where one is configured (the sign-up's own, `/request` added
 *     to its host's allowed pages), a field a person never fills, and the sign-up's per-caller limit;
 *   · it is kept (`keep_site_request`) and the operator is told by e-mail at once;
 *   · "Sent" says when the answer comes — within one working day — and leads back to the site.
 * English, as the site is. No script of Nomi's; the bot check's own is the one third-party script, as on sign-up.
 */

export type RequestValues = { readonly email: string; readonly business: string; readonly sells: string; readonly channels: string };
export type RequestError = 'email' | 'business' | 'robot' | 'slow' | 'failed';

const ERROR_TEXT: Record<RequestError, string> = {
  email: 'Please enter an e-mail address we can answer.',
  business: 'Please enter your business’s name.',
  robot: 'The check that you are a person did not pass. Please try again.',
  slow: 'Too many requests from here in the last hour. Please try again later.',
  failed: 'The request could not be kept just now. Please try again in a minute.',
};

/** The form's own checks; null when the values may be kept. */
export function checkRequest(v: RequestValues): 'email' | 'business' | null {
  if (v.email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) return 'email';
  if (!v.business.trim() || v.business.trim().length > 120) return 'business';
  return null;
}

const frame = (home: string, signIn: string, inner: string): string => `<a class="skip" href="#content">Skip to content</a>
<div class="field rqf">
<header class="nav wrap"><a class="brand" href="${esc(home)}" aria-label="Nomi, the home page">${markDetail(200, null)}<span>Nomi</span></a>
<nav class="r" aria-label="Main"><a class="login" href="${esc(signIn)}">Log in</a></nav></header>
<main id="content" tabindex="-1" class="rq wrap">${inner}</main>
</div>`;

const REQUEST_CSS = `
.rqf{min-height:100svh;padding-top:80px}
.rq{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,520px);column-gap:clamp(40px,7vw,110px);align-items:center;padding-top:clamp(28px,5vh,60px);padding-bottom:clamp(64px,10vh,110px)}
.rq h1{font:var(--dw) clamp(40px,4.4vw,64px)/1.02 var(--disp);letter-spacing:var(--dl)}
.rq .lead{margin-top:22px}
.form{display:grid;row-gap:16px}
.form label{display:grid;row-gap:6px;font-weight:500}
.form label span{font-weight:400;font-size:14px;color:var(--ink3)}
.form input{font:inherit;font-weight:400;min-height:48px;padding:10px 14px;border:1.5px solid rgba(29,18,24,.25);border-radius:4px;background:#fff;color:var(--ink)}
.form input:focus-visible{outline:2px solid var(--m);outline-offset:1px;border-color:var(--m)}
.form .err{background:var(--blush);border-left:3px solid var(--m);padding:10px 14px;font-weight:500}
.form .fine{font-size:14px;color:var(--ink3)}.form .fine a{text-decoration:underline;text-underline-offset:3px}
.form .btn{justify-self:start}
.hp{position:absolute;left:-10000px;width:1px;height:1px;overflow:hidden}
.sent h1{max-width:12em}.sent .acts{margin-top:34px}
@media (max-width:1020px){.rq{display:block}.form{margin-top:36px}}
@media (max-width:700px){.rqf{padding-top:54px}.rq{padding-top:12px}.rq h1{font-size:clamp(32px,9vw,40px)}}
`;

export function renderRequestPage(v: {
  readonly home: string; readonly signIn: string; readonly values?: RequestValues | null; readonly error?: RequestError | null;
  readonly botCheck?: { readonly script: string; readonly className: string; readonly siteKey: string } | null;
}): string {
  const val = v.values ?? { email: '', business: '', sells: '', channels: '' };
  const bot = v.botCheck && mayLoad(v.botCheck.script, '/request') ? v.botCheck : null;
  const inner = `<div><p class="for">Request an invitation</p><h1>Tell us about your business.</h1>
<p class="lead">We answer within one working day, by e‑mail. Then you create your account and connect your first channel.</p></div>
<form class="slip form" method="post" action="/request" novalidate>
${v.error ? `<p class="err" role="alert">${esc(ERROR_TEXT[v.error])}</p>` : ''}
<label>Your e‑mail<input type="email" name="email" required maxlength="254" autocomplete="email" value="${esc(val.email)}"${v.error === 'email' ? ' aria-invalid="true" autofocus' : ''}></label>
<label>Your business’s name<input name="business" required maxlength="120" autocomplete="organization" value="${esc(val.business)}"${v.error === 'business' ? ' aria-invalid="true" autofocus' : ''}></label>
<label>What you sell <span>Optional</span><input name="sells" maxlength="300" value="${esc(val.sells)}"></label>
<label>Where your customers write to you <span>Optional, for example Instagram and WhatsApp</span><input name="channels" maxlength="200" value="${esc(val.channels)}"></label>
<div class="hp" aria-hidden="true"><label>Leave this empty<input name="hp_leave_empty" tabindex="-1" autocomplete="off"></label></div>
${bot ? `<div class="${esc(bot.className)}" data-sitekey="${esc(bot.siteKey)}"></div>
<noscript><p class="fine">The check that you are a person needs scripts on in this browser.</p></noscript>
<script src="${esc(bot.script)}" async defer></script>` : ''}
<p class="fine">We use these only to answer you, and delete them after 180 days. <a href="/privacy#site-request">Privacy</a></p>
<button class="btn" type="submit">Send the request</button>
</form>`;
  return siteDocument({ title: 'Request an invitation · Nomi', noindex: true, css: SITE_CSS + REQUEST_CSS, script: false, body: frame(v.home, v.signIn, inner) });
}

export function renderRequestSent(v: { readonly home: string; readonly signIn: string }): string {
  const inner = `<div class="sent"><p class="for">Sent</p><h1>Thank you. Your request is with us.</h1>
<p class="lead">We answer within one working day, by e‑mail.</p>
<div class="acts"><a class="btn w" href="${esc(v.home)}">Back to the home page</a></div></div>`;
  return siteDocument({ title: 'Sent · Nomi', noindex: true, css: SITE_CSS + REQUEST_CSS, script: false, body: frame(v.home, v.signIn, inner) });
}
