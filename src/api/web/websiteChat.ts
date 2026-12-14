import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { GREETING_MAX, HELLO_CHOICES, QUESTION_MAX, QUESTIONS_MAX, inkOn, type LookRefusal, type Platform, type WebChatLook } from '../../core/channel/webChatLook.js';
import { SEAL_MARK } from '../../channels/web_chat/widget.js';
import { esc, deeper } from './layout.js';
import { t } from './say.js';
import { setRow, setSection, saveForm, saveActs } from './settingsPage.js';
import { icon } from './icons.js';
import * as show from './values.js';
import type { Clash, SitePageState } from '../../db/siteReading.js';

/**
 * Rule 173 — Settings › Channels › Your website: how the chat looks on the business's own site (black, or the site's
 * colour; the shop's logo and name; a first line and up to three quick questions; the corner; the hello note), the
 * site's address (the button shows only there), the one line to paste with each website builder's steps, and
 * "Check my site". The look's fields are the page's ONE Save (rule 104); the check is its own small form after it.
 */

/** A website builder's own name: the same in every language, so written here and not in the catalogue. */
const BUILDER: Readonly<Record<Platform | 'gtm', string>> = {
  shopify: 'Shopify', wordpress: 'WordPress', wix: 'Wix', squarespace: 'Squarespace', webflow: 'Webflow', gtm: 'Google Tag Manager', other: '',
};
const INSTALL_ORDER: readonly (Platform | 'gtm')[] = ['shopify', 'wordpress', 'wix', 'squarespace', 'webflow', 'gtm', 'other'];

/** The colour box's start when no colour is picked: the window's own black. */
const BLACK = '#'.concat('171717');

export const WEBSITE_SAVE = '/app/settings/channels/chat/look';
export const WEBSITE_CHECK = '/app/settings/channels/chat/check';
/** Rule 175 — the owner's choice between a line read from the site and one taught. */
export const WEBSITE_CLASH = '/app/settings/channels/chat/clash';
/** Rule 182 — the WordPress plugin, made for this workspace. */
export const WEBSITE_WORDPRESS = '/app/settings/channels/chat/wordpress.zip';

/** What was typed when the Save was refused, and why. */
export type WebsiteKept = { readonly values: Readonly<Record<string, string>>; readonly why: LookRefusal };

export type WebsiteParts = {
  readonly look: WebChatLook;
  readonly business: string;
  /** The logo's address for the preview (the chat's own `/chat/<key>/logo`), or null. */
  readonly logo: string | null;
  readonly kept?: WebsiteKept | undefined;
  /** Rule 175 — what the chat knows from the site; absent where pages cannot be read here (no reader). */
  readonly site?: SiteKnowledge | undefined;
  /** Rule 179 — the shop's own connected mailbox, from which replies reach a customer who left; null: none. */
  readonly mailbox?: string | null | undefined;
  /** Rule 182 — the store's theme editor with the chat's embed switched on; null/absent: paste the line by hand. */
  readonly shopifyEmbed?: string | null | undefined;
};

/** Rule 175 — the site's pages that were read, when the site was last looked at, and where it disagrees with her. */
export type SiteKnowledge = {
  readonly pages: readonly SitePageState[];
  readonly lookedAt: Date | null;
  readonly clashes: readonly Clash[];
};

const REFUSAL: Readonly<Record<LookRefusal, { readonly field: string; readonly key: MessageKey }>> = {
  greetingTooLong: { field: 'greeting', key: 'ws.err.greetingTooLong' },
  questionTooLong: { field: 'q', key: 'ws.err.questionTooLong' },
  siteNotAddress: { field: 'site', key: 'ws.err.siteNotAddress' },
  helpdeskNotAddress: { field: 'helpdesk', key: 'ws.err.helpdeskNotAddress' },
};

/** The look as the preview draws it: the tone's colour on the head, the shop's logo or first letter, the lines. */
function preview(locale: Locale, p: WebsiteParts): string {
  const tone = p.look.tone;
  const head = tone ? ` ink-${inkOn(tone)}" style="background:${tone}` : '';
  const chip = tone ? ` style="border-color:${tone}"` : '';
  const letter = esc((p.business.trim()[0] ?? '·').toUpperCase());
  const logo = p.logo ? `<img class="ws-logo" src="${esc(p.logo)}" alt="" />` : `<span class="ws-logo" aria-hidden="true">${letter}</span>`;
  const qs = p.look.questions.map((q) => `<span class="ws-ask"${chip} dir="auto">${esc(q)}</span>`).join('');
  return `<figure class="ws-prev${p.look.corner === 'left' ? ' left' : ''}" aria-label="${esc(t(locale, 'ws.preview'))}">
    <div class="ws-win"><div class="ws-head${head}">${logo}<bdi>${esc(p.business)}</bdi></div>
      <div class="ws-body"><p class="ws-hi" dir="auto">${esc(p.look.greeting ?? t(locale, 'webChat.hello'))}</p>${qs ? `<div class="ws-asks">${qs}</div>` : ''}</div>
      <div class="ws-box">${esc(t(locale, 'webChat.placeholder'))}</div></div>
    <span class="ws-btn" aria-hidden="true">${SEAL_MARK('currentColor', 26)}</span>
    <figcaption class="caption">${esc(t(locale, 'ws.preview.note'))}</figcaption></figure>`;
}

function lookForm(locale: Locale, p: WebsiteParts): string {
  const k = p.kept;
  const v = (name: string, now: string): string => esc(k ? k.values[name] ?? '' : now);
  const bad = k ? REFUSAL[k.why] : null;
  const err = (field: string): { error?: string } => bad?.field === field ? { error: `<p class="perr" role="alert">${esc(t(locale, bad.key))}</p>` } : {};
  const inv = (field: string): string => bad?.field === field ? ' aria-invalid="true"' : '';
  const own = k ? k.values['toneChoice'] === 'own' : p.look.tone !== null;
  const radio = (name: string, value: string, on: boolean, label: string): string =>
    `<label class="ws-opt"><input type="radio" name="${name}" value="${value}"${on ? ' checked' : ''} /><span>${esc(label)}</span></label>`;
  const corner = k ? k.values['corner'] ?? 'right' : p.look.corner;
  const hello = k ? k.values['hello'] ?? '' : p.look.helloAfter === null ? '' : String(p.look.helloAfter);
  const rows = [
    setRow(locale, { label: t(locale, 'ws.tone'), desc: t(locale, 'ws.tone.desc'), control: `<div class="ws-opts" role="radiogroup" aria-label="${esc(t(locale, 'ws.tone'))}">
      ${radio('toneChoice', 'black', !own, t(locale, 'ws.tone.black'))}${radio('toneChoice', 'own', own, t(locale, 'ws.tone.own'))}
      <input type="color" name="tone" class="ws-color" value="${v('tone', p.look.tone ?? BLACK)}" aria-label="${esc(t(locale, 'ws.tone.pick'))}" /></div>` }),
    setRow(locale, { label: t(locale, 'ws.greeting'), forId: 'ws-greeting', desc: t(locale, 'ws.greeting.desc'), ...err('greeting'),
      control: `<input id="ws-greeting" name="greeting" maxlength="${GREETING_MAX + 40}" dir="auto" value="${v('greeting', p.look.greeting ?? '')}" placeholder="${esc(t(locale, 'webChat.hello'))}"${inv('greeting')} />` }),
    setRow(locale, { label: t(locale, 'ws.questions'), desc: t(locale, 'ws.questions.desc'), ...err('q'),
      control: `<div class="ws-qs">${Array.from({ length: QUESTIONS_MAX }, (_, i) =>
        `<input name="q${i}" maxlength="${QUESTION_MAX + 20}" dir="auto" value="${v(`q${i}`, p.look.questions[i] ?? '')}" aria-label="${esc(t(locale, 'ws.question', { i: String(i + 1) }))}"${inv('q')} />`).join('')}</div>` }),
    setRow(locale, { label: t(locale, 'ws.corner'), control: `<div class="ws-opts" role="radiogroup" aria-label="${esc(t(locale, 'ws.corner'))}">
      ${radio('corner', 'right', corner !== 'left', t(locale, 'ws.corner.right'))}${radio('corner', 'left', corner === 'left', t(locale, 'ws.corner.left'))}</div>` }),
    setRow(locale, { label: t(locale, 'ws.hello'), forId: 'ws-hello', desc: t(locale, 'ws.hello.desc'),
      control: `<select id="ws-hello" name="hello">${HELLO_CHOICES.map((n) => {
        const val = n === null ? '' : String(n);
        return `<option value="${val}"${val === hello ? ' selected' : ''}>${esc(n === null ? t(locale, 'ws.hello.never') : t(locale, 'ws.hello.after', { s: String(n) }))}</option>`;
      }).join('')}</select>` }),
    setRow(locale, { label: t(locale, 'ws.site'), forId: 'ws-site', desc: t(locale, 'ws.site.desc'), ...err('site'),
      control: `<input id="ws-site" name="site" maxlength="300" dir="ltr" inputmode="url" autocomplete="url" value="${v('site', p.look.siteUrl ?? '')}"${inv('site')} />` }),
    // Rule 182 — where a customer handed to the team also goes, as a ticket.
    setRow(locale, { label: t(locale, 'ws.helpdesk'), forId: 'ws-helpdesk', desc: t(locale, 'ws.helpdesk.desc'), ...err('helpdesk'),
      control: `<input id="ws-helpdesk" name="helpdesk" type="email" maxlength="254" dir="ltr" autocomplete="off" placeholder="support@" value="${v('helpdesk', p.look.helpdesk ?? '')}"${inv('helpdesk')} />` }),
  ];
  return `<section class="set-sec" id="look"><h2 class="set-h">${esc(t(locale, 'ws.look.h'))}</h2><p class="set-help">${esc(t(locale, 'ws.look.help'))}</p>
    <div class="ws-grid">${saveForm(WEBSITE_SAVE, `<div class="set-rows">${rows.join('')}</div>${saveActs(locale)}`, { id: 'ws-look' })}${preview(locale, p)}</div></section>`;
}

/** The one line, each builder's steps (the one the site was found built with first, and open), and the check. */
function install(locale: Locale, p: WebsiteParts, line: string, tools: (code: string) => string, url: string, owner: boolean): string {
  const guess = p.look.platform;
  const order = guess && guess !== 'other' ? [guess, ...INSTALL_ORDER.filter((x) => x !== guess)] : INSTALL_ORDER;
  // Rule 182 — one step where one exists: the theme's embed switched on (Shopify, where the app is here), the plugin
  // made for this shop (WordPress, the owner's file); the line by hand stays below each.
  const extra = (b: Platform | 'gtm'): string => {
    if (b === 'shopify' && p.shopifyEmbed) {
      return `<p>${esc(t(locale, 'ws.install.shopify.embedHow'))}</p><div class="ch-code"><p class="issued"><span class="code" dir="ltr">${esc(url)}</span></p>${tools(url)}</div>
        <p><a class="dl-get" href="${esc(p.shopifyEmbed)}" target="_blank" rel="noopener noreferrer">${icon('external')}<span>${esc(t(locale, 'ws.install.shopify.embed'))}</span></a></p>`;
    }
    if (b === 'wordpress' && owner) {
      return `<p><a class="dl-get" href="${WEBSITE_WORDPRESS}" download>${icon('download')}<span>${esc(t(locale, 'ws.install.wordpress.get'))}</span></a></p>`;
    }
    return '';
  };
  const steps = order.map((b) => `<details class="sa-subject ch-fold ws-how"${b === guess && b !== 'other' ? ' open' : ''}><summary><span class="sa-sum"><span class="sa-sname">${
    esc(b === 'other' ? t(locale, 'ws.install.otherName') : BUILDER[b])}</span></span></summary><div class="sa-body">${b === 'shopify' ? extra(b) : ''}<p>${esc(t(locale, `ws.install.${b}` as MessageKey))}</p>${b === 'wordpress' ? extra(b) : ''}</div></details>`).join('');
  const look = p.look;
  const site = look.siteUrl ? look.siteUrl.replace(/^https:\/\//, '') : null;
  const result = !site ? `<p class="caption">${esc(t(locale, 'ws.check.needsSite'))}</p>`
    : look.checkedAt && look.checkFound !== null
      ? `<p class="ws-said"><span class="pill${look.checkFound ? ' ok' : ' warn'}">${esc(t(locale, look.checkFound ? 'channels.chat.on' : 'channels.chat.off'))}</span> ${esc(t(locale, look.checkFound ? 'ws.check.found' : 'ws.check.missing', { site, date: show.date(locale, look.checkedAt) }))}</p>`
      : '';
  const check = site ? `<form method="post" action="${WEBSITE_CHECK}" class="inline"><button class="btn" type="submit">${icon('external')}<span>${esc(t(locale, 'ws.check'))}</span></button></form>` : '';
  return `<section class="set-sec" id="install"><h2 class="set-h">${esc(t(locale, 'ws.install.h'))}</h2><p class="set-help">${esc(t(locale, 'ws.install.help'))}</p>
    <div class="ch-code"><p class="issued"><span class="code" dir="ltr">${esc(line)}</span></p>${tools(line)}</div>
    ${guess && guess !== 'other' ? `<p class="caption">${esc(t(locale, 'ws.install.guess', { platform: BUILDER[guess] }))}</p>` : ''}
    <div class="ws-steps">${steps}</div>
    <div class="ws-check">${result}${check}</div></section>`;
}

const READING = '/app/assistant/knowledge/readings/';
const pagePath = (url: string): string => { try { const u = new URL(url); return u.pathname === '/' ? u.host : u.pathname; } catch { return url; } };

/**
 * Rule 175 — WHAT YOUR CHAT KNOWS FROM YOUR SITE: each page read from the site (its state, opening its reading), the
 * door to choose pages (the existing site reading, free until pages are read), when the weekly look last ran, and a
 * card for every line of the site that disagrees with what the owner taught: she keeps one, the other is archived.
 */
function siteSection(locale: Locale, p: WebsiteParts, owner: boolean): string {
  const k = p.site;
  if (!k) return '';
  const site = p.look.siteUrl;
  const rows = k.pages.map((g) => {
    const [href, label, tone] = g.rereadWaiting ? [READING + g.rereadWaiting, t(locale, 'site.state.changed'), 'warn']
      : !g.decided ? [READING + g.id, t(locale, 'site.state.waiting'), 'warn']
      : [READING + g.id, t(locale, 'site.state.learned', { n: show.count(locale, g.written ?? 0) }), 'ok'];
    return `<li class="row ws-page"><a href="${esc(href)}"><span class="ws-path" dir="ltr">${esc(pagePath(g.source))}</span></a><span class="pill ${tone}">${esc(label)}</span></li>`;
  }).join('');
  const choose = site ? `<p>${deeper(`/app/assistant/knowledge/site?address=${encodeURIComponent(site)}`, t(locale, 'site.choose'))}</p>` : '';
  const looked = site ? `<p class="caption">${esc(k.lookedAt ? t(locale, 'site.looked', { date: show.date(locale, k.lookedAt) }) : t(locale, 'site.notLooked'))}</p>` : '';
  const clashes = k.clashes.length === 0 ? '' : `<div class="ws-clashes" id="clashes"><h3 class="set-h">${esc(t(locale, 'site.clash.h'))}</h3><p class="set-help">${esc(t(locale, 'site.clash.help'))}</p>
    ${k.clashes.map((c) => `<div class="ws-clash"><div class="ws-said2"><span class="caption muted">${esc(t(locale, 'site.clash.site'))} <span dir="ltr">${esc(pagePath(c.site.source))}</span></span><p dir="auto">${esc(c.site.content)}</p></div>
      <div class="ws-said2"><span class="caption muted">${esc(t(locale, 'site.clash.taught'))}</span><p dir="auto">${esc(c.taught.content)}</p></div>
      ${owner ? `<form method="post" action="${WEBSITE_CLASH}" class="ws-keep"><input type="hidden" name="site" value="${esc(c.site.id)}" /><input type="hidden" name="taught" value="${esc(c.taught.id)}" />
        <button class="btn send" type="submit" name="keep" value="taught">${esc(t(locale, 'site.clash.keepTaught'))}</button>
        <button class="btn" type="submit" name="keep" value="site">${esc(t(locale, 'site.clash.keepSite'))}</button></form>` : ''}</div>`).join('')}</div>`;
  return `<section class="set-sec" id="site"><h2 class="set-h">${esc(t(locale, 'site.h'))}</h2><p class="set-help">${esc(t(locale, 'site.help'))}</p>
    ${!site ? `<p class="caption">${esc(t(locale, 'site.needsSite'))}</p>` : rows ? `<ul class="rows ws-pages">${rows}</ul>` : `<p class="caption">${esc(t(locale, 'site.none'))}</p>`}
    ${choose}${looked}${clashes}</section>`;
}

/**
 * Rule 179 — whether a reply reaches a customer who left: from the shop's own mailbox only (the owner, 2026-12-14).
 * With none connected the section says replies stay in the chat, and offers the way to connect one.
 */
function mailSection(locale: Locale, p: WebsiteParts): string {
  if (p.mailbox === undefined) return '';
  const body = p.mailbox
    ? `<p class="set-help">${esc(t(locale, 'ws.mail.on', { address: p.mailbox }))}</p>`
    : `<p class="set-help">${esc(t(locale, 'ws.mail.off'))}</p><p>${deeper('/app/settings/channels/email', t(locale, 'ws.mail.connect'))}</p>`;
  // Rule 182 — where hand-offs also go, and from which mailbox: only the shop's own.
  const desk = p.look.helpdesk
    ? `<p class="set-help">${esc(t(locale, p.mailbox ? 'ws.helpdesk.on' : 'ws.helpdesk.noMailbox', { address: p.look.helpdesk, mailbox: p.mailbox ?? '' }))}</p>`
    : '';
  return `<section class="set-sec" id="mail"><h2 class="set-h">${esc(t(locale, 'ws.mail.h'))}</h2>${body}${desk}</section>`;
}

/** The page's sections while the chat is on: how it looks, then putting it on the site. */
export function websiteSections(locale: Locale, p: WebsiteParts, url: string, tools: (code: string) => string, owner: boolean): string {
  const line = `<script src="${url}/widget.js" async></script>`;
  return `${owner ? lookForm(locale, p) : `<section class="set-sec" id="look"><h2 class="set-h">${esc(t(locale, 'ws.look.h'))}</h2>${preview(locale, p)}</section>`}${install(locale, p, line, tools, url, owner)}${siteSection(locale, p, owner)}${mailSection(locale, p)}`;
}
