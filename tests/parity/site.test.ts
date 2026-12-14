import { describe, it, expect } from 'vitest';
import {
  renderSite, renderSitePage, SITE_SALE, sitePrice, siteButton, languagesAlone,
  parseSiteHosts, SITE_HOSTS_SHAPE, hostOf, isAppPath, appAddress, siteHostsInForce,
} from '../../src/api/site/site.js';
import { SITE_SLUGS, PRODUCT_PAGES, type SitePageSlug } from '../../src/api/site/shell.js';
import { SITE_SCRIPT } from '../../src/api/site/siteScript.js';
import { SCENES_CSS } from '../../src/api/site/scenes.js';
import { PAGES_CSS } from '../../src/api/site/pagesStyle.js';
import { SITE_JS } from '../../src/api/web/layout.js';
import { renderRequestPage, renderRequestSent, checkRequest } from '../../src/api/site/request.js';
import { validateEnv } from '../../src/main.js';

/**
 * The public site (V9, 2026-12-03; pages since 2026-12-04, the owner: "like intercom they have different pages that it
 * explains each feature", and the playing screens and V8's micro motions back). Home and ten pages under one bar,
 * English only, one stylesheet each, ONE script (the site's own, deferred, never needed), no "%". Every sentence true of
 * a brand-new workspace on day one. The price and the trial are on the Pricing page exactly as the operator's plan row
 * and billing settings say them (rules 12 and 76 as amended for V9). The button follows sign-up as it stands: open goes
 * to sign-up, anything else to /request.
 */

const plan = { id: 'nomi', name: 'Nomi', amountMinor: 4900, currency: 'usd', period: 'month' as const, customersAMonth: 300,
  seats: null, assistants: 1, stripePriceId: 'price_launch01', extraAmountMinor: 20 };
type Over = { trialDays?: number | null; cardFirst?: boolean; signUp?: string | null; contact?: string | null; priced?: boolean; noindex?: boolean; extra?: boolean; priceShown?: boolean };
const input = (o: Over = {}) => ({
  locale: 'en' as const, path: (o.noindex ? '/site' : '/') as '/site' | '/', contact: o.contact === undefined ? 'hello@example.test' : o.contact,
  signIn: 'https://app.example.test/login', signUp: o.signUp ?? null, request: '/request', noindex: o.noindex ?? false,
  // The price tests below read the figures as shown; rule 188's own tests pass false (the default in production).
  priceShown: o.priceShown ?? true,
  pricing: o.priced === false ? null : {
    plans: [{ ...plan, extraAmountMinor: o.extra === false ? null : plan.extraAmountMinor }],
    trialDays: o.trialDays === undefined ? 14 : o.trialDays, cardFirst: o.cardFirst ?? true,
  },
});
const site = (o: Over = {}) => renderSite(input(o));
const page = (slug: SitePageSlug, o: Over = {}) => renderSitePage(slug, input(o));
/** Home and every page, for one set of settings. */
/** The scenes on a page, by name, in order (rule 183): each one picture to a screen reader, described in words. */
const scenes = (html: string): string[] => [...html.matchAll(/<figure class="sc sc-([a-z]+)" role="img" aria-label="[^"]{80,}"/g)].map((m) => m[1]!);
const all = (o: Over = {}): [string, string][] => [['home', site(o)], ...SITE_SLUGS.map((s): [string, string] => [s, page(s, o)])];
const OPEN = { signUp: 'https://app.example.test/signup' };
const body = (html: string) => html.includes('<body') ? html.slice(html.indexOf('<body')) : html;
/** What a reader reads: the text, and the screens' descriptions (`aria-label`), which a screen reader says. */
const text = (html: string) => body(html).replace(/<svg[\s\S]*?<\/svg>/g, ' ')
  .replace(/aria-label="([^"]*)"/g, ' $1. ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ');
const section = (html: string, id: string) => {
  const at = html.indexOf(`id="${id}"`);
  return at < 0 ? '' : html.slice(html.lastIndexOf('<section', at), html.indexOf('</section>', at) + '</section>'.length);
};

describe('The site · every page', () => {
  it('English, left to right, one stylesheet, the one script, no "%", marked for the production gate', () => {
    for (const o of [{}, OPEN, { priced: false }, { noindex: true }]) {
      for (const [name, html] of all(o)) {
        expect(html, name).toContain('<html lang="en" dir="ltr">');
        expect(html.match(/<style/g)?.length, name).toBe(1);
        expect(html.match(/<script/g)?.length, name).toBe(1);
        expect(html, name).toContain(`<script src="${SITE_JS}" defer></script>`);
        expect(html.replace(/href="mailto:[^"]*"/g, ''), name).not.toContain('%');
      }
    }
    expect(SITE_JS).toMatch(/^\/assets\/site\.[a-z0-9]+\.js$/);
    expect(SITE_SCRIPT).not.toContain('%');
    // The script reads no address, fetches nothing and stores nothing.
    expect(SITE_SCRIPT).not.toMatch(/fetch\(|XMLHttpRequest|localStorage|sessionStorage|document\.cookie|location\b|sendBeacon/);
    for (const [name, html] of all({ noindex: true })) expect(html, name).toContain('<meta name="robots" content="noindex, nofollow">');
    for (const [name, html] of all()) expect(html, name).not.toContain('name="robots"');
  });

  it('a skip link to the content, one h1, and the mark leads home', () => {
    for (const [name, html] of all()) {
      // The first link of the page, after nothing but the screens' invisible ink filter.
      expect(body(html).match(/<a [^>]*>[^<]*/)?.[0], name).toBe('<a class="skip" href="#content">Skip to content');
      expect(html, name).toContain('<main id="content"');
      expect(html.match(/<h1[ >]/g)?.length, name).toBe(1);
      expect(html, name).toMatch(/<a class="brand" href="\/" aria-label="Nomi, home"/);
    }
    for (const [name, html] of all({ noindex: true })) expect(html, name).toMatch(/<a class="brand" href="\/site" aria-label="Nomi, home"/);
  });

  it('the bar and the foot reach every page; the page you are on is marked', () => {
    for (const [name, html] of all()) {
      for (const s of SITE_SLUGS) expect(html, `${name} → ${s}`).toContain(`href="/${s}"`);
      const current = [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*aria-current="page"/g)].map((m) => m[1]);
      expect(new Set(current), name).toEqual(new Set([name === 'home' ? '/' : `/${name}`]));
    }
    // The preview under /site links the preview's own pages.
    for (const s of SITE_SLUGS) expect(page('inbox', { noindex: true })).toContain(`href="/site/${s}"`);
    expect(page('inbox', { noindex: true })).not.toMatch(/href="\/(inbox|replies|pricing)"/);
  });

  it('every link goes somewhere real: an anchor on the page, a site page, a page the app serves, Log in, or the contact address', () => {
    const PAGES = new Set(['/', '/privacy', '/terms', '/cookies', '/refunds', '/data-deletion', '/request', ...SITE_SLUGS.map((s) => `/${s}`),
      'https://app.example.test/login', 'https://app.example.test/signup', 'mailto:hello@example.test']);
    for (const o of [{}, OPEN, { priced: false }]) {
      for (const [name, html] of all(o)) {
        const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
        for (const [, href] of html.matchAll(/<a [^>]*href="([^"]*)"/g)) {
          if (href!.startsWith('#')) expect(ids.has(href!.slice(1)), `${name} ${href}`).toBe(true);
          else expect(PAGES.has(href!), `${name} ${href}`).toBe(true);
        }
      }
    }
    for (const a of ['<a href="mailto:hello@example.test">Contact</a>', '<a href="/privacy">Privacy</a>', '<a href="/terms">Terms</a>',
      '<a href="/data-deletion">Your data</a>', '<a href="/cookies">Cookies</a>', '<a href="/refunds">Refunds</a>']) expect(site()).toContain(a);
    expect(site({ contact: null })).not.toContain('mailto:');
  });

  it('escapes the address it is given', () => {
    expect(site({ contact: 'a"b@example.test' })).toContain('mailto:a&quot;b@example.test');
  });

  it('Home is V6\'s page (the owner, 2026-12-08): its sections in V6\'s order, each with a door to its page', () => {
    const html = site();
    // Rule 183: two scenes in V6's order: one sale on both sides, then the order and its invoice. Today is no longer pictured.
    expect(scenes(html)).toEqual(['sale', 'inv']);
    for (const p of PRODUCT_PAGES) expect(html, p.slug).toContain(`href="/${p.slug}"`);
    const w = text(html);
    const order = ['Every message answered.', 'The rest of that sale.', 'The other half: your books.', 'And everything one sale could not show.',
      'It joins what you already use.', 'Six rules Nomi keeps.', 'One price. Everything in it.', 'Questions.', 'The last word is yours.'];
    const at = order.map((h) => w.indexOf(h));
    for (const [i, h] of order.entries()) expect(at[i], h).toBeGreaterThan(i === 0 ? -1 : at[i - 1]!);
    // Every section but the first and the last opens a page that tells the rest.
    for (const door of ['/orders', '/books', '/inbox', '/channels', '/control', '/trust', '/pricing', '/help']) expect(html, door).toContain(`class="lnk" href="${door}"`);
    // The old film and its captions are gone.
    for (const gone of ['site-reel', 'site-draft', 'site-go', '<video']) expect(html, gone).not.toContain(gone);
  });

  it('each feature page: an opening, its one scene under it, then its parts, its questions and the page after it', () => {
    const want: Record<string, string[]> = { inbox: ['box'], replies: ['read'], control: [], orders: ['flow'], copilot: ['cop'], books: ['inv'] };
    for (const s of PRODUCT_PAGES.map((p) => p.slug).concat(['books'])) {
      const html = page(s);
      // Rule 183: one scene, in a band right under the opening; You decide has the setting to try instead.
      expect(scenes(html), s).toEqual(want[s]);
      if (want[s]!.length) expect(html, s).toMatch(/<\/section>\n<section class="sceneband"[^>]*><div class="wrap"><figure class="sc /);
      else expect(html, s).not.toContain('<section class="sceneband"');
      expect(html, s).toContain('class="tabs');
      expect(html, s).toContain('Questions');
      expect(html, s).toContain('class="nx"');
    }
  });
});

describe('The site · scenes in place of screenshots, and the parts that play (rule 183)', () => {
  /** What plays: Home's steps under the sale, and the Orders scene, each on its own clock. */
  const loops = (html: string): string[] => [
    ...(html.match(/<div class="fl2[^"]*" data-loop="\d+">[\s\S]*?<\/ol><\/div>/g) ?? []),
    ...(html.match(/<figure class="sc [^"]*"[^>]* data-loop="\d+">[\s\S]*?<\/figure>/g) ?? []),
  ];
  it('a few scenes, each told once in words, and no picture of the app anywhere', () => {
    const every = all().flatMap(([, html]) => scenes(html));
    // The owner, 2026-12-14: "not thousands of screenshots". Six scenes in all, the order and its invoice on two pages.
    expect(new Set(every)).toEqual(new Set(['sale', 'inv', 'box', 'read', 'flow', 'cop']));
    expect(every.length).toBe(7);
    for (const [name, html] of all()) {
      expect(html, name).not.toContain('/assets/site/');
      expect(html, name).not.toMatch(/<picture|<img /);
      expect(html, name).not.toContain('class="shot');
      // Every scene is one picture to a screen reader: what is inside it is drawn, not read twice.
      expect(html.match(/<figure class="sc /g)?.length ?? 0, name).toBe(scenes(html).length);
    }
    for (const [name, html] of all()) expect(loops(html).length, name).toBe(name === 'home' || name === 'orders' ? 1 : 0);
    const film = loops(site())[0]!;
    expect(film).toContain('data-loop="16"');
    expect(film).toContain('class="sc sc-sale"');
    expect(film.match(/<li><span class="fb"><i/g)?.length).toBe(4);
    expect(film.match(/class="z" data-on/g)?.length).toBe(1);
  });

  it('a scene shows its last moment whole until it plays', () => {
    expect(SCENES_CSS).toContain('[data-loop]:not(.playing) .scp{display:none}');
    // A moment before the last lives only inside something that plays.
    for (const [name, html] of all()) {
      const inLoops = loops(html).join('');
      expect((html.match(/class="[^"]*\bscp\b/g) ?? []).length, name).toBe((inLoops.match(/class="[^"]*\bscp\b/g) ?? []).length);
    }
  });

  it('the scenes tell the one sale with the shop\'s own figures', () => {
    expect(site()).toContain(`$${SITE_SALE.offered} each, so $${SITE_SALE.total} for both`);
    expect(page('orders')).toContain(`F-${new Date().getUTCFullYear()}-0004`);
    // The shop's invoice carries the shop's own mark, never Nomi's.
    const inv = /<figure class="sc sc-inv"[\s\S]*?<\/figure>/.exec(page('books'))![0];
    expect(inv).toContain('<span class="pmk"><i>H</i><b>Halden Studio</b></span>');
  });

  it('every mark of time is a number of seconds inside its loop', () => {
    for (const [name, html] of all()) {
      for (const fig of loops(html)) {
        const loop = Number(/data-loop="(\d+)"/.exec(fig)![1]);
        for (const [, k, v] of fig.matchAll(/data-(in|out|grow|tap|on)="([^"]*)"/g)) {
          const ns = v!.trim().split(/\s+/).map(Number);
          for (const n of ns) { expect(Number.isFinite(n), `${name} ${k}=${v}`).toBe(true); expect(n, `${name} ${k}=${v}`).toBeLessThanOrEqual(loop); }
          if (k === 'on') expect(ns.length % 2, `${name} on=${v}`).toBe(0);
        }
      }
    }
  });

  it('no cursor, no device', () => {
    for (const [name, html] of all()) expect(html, name).not.toMatch(/class="[^"]*\b(cursor|phone-frame|device|iphone|bezel)\b/i);
  });
});

describe('The site · true sentences', () => {
  const words = all().map(([name, html]): [string, string] => [name, text(html)]);
  const every = words.map(([, w]) => w).join(' ');
  it('the product\'s words: never "AI", nobody gendered, a customer is a customer', () => {
    for (const [name, w] of words) {
      expect(w, name).not.toMatch(/\bAI\b|artificial intelligence|\bbot\b/i);
      expect(w, name).not.toMatch(/\b(she|her|hers|he|him|his)\b/i);
      expect(w, name).not.toMatch(/\bbuyers?\b|\bMOQ\b|minimum order|\bfactory\b|\bwholesale\b|lead time|\bquotes?\b/i);
    }
  });

  it('no number nobody measured: no percentage, no "times faster", no count of businesses', () => {
    expect(every).not.toMatch(/\d\s*percent|times faster|\b\d[\d,.]*\s*(businesses|brands|shops) (use|trust)/i);
  });

  it('"at once" is said of hand-offs and of Stop only', () => {
    const uses = [...every.matchAll(/[^.]*\bat once\b[^.]*/g)].map((m) => m[0].trim());
    for (const u of uses) expect(u).toMatch(/Either way you are told at once|One Stop holds Nomi on every channel at once|Every channel goes quiet at once/);
  });

  it('the opening says V6\'s sentence: from your own products and prices, nothing you have not allowed, the books for every sale', () => {
    const w = text(site());
    expect(w).toContain('Nomi is the assistant for businesses that sell over social media. It answers your customers from your own products and prices, sends nothing you have not allowed, and keeps the books for every sale.');
  });

  it('the third setting says the first price for each product still waits; every workspace starts at the first', () => {
    const html = page('control');
    expect(html).toContain('The first price for each product still waits for you.');
    expect(html).toContain('Every new workspace starts at the first choice.');
  });

  it('an order is confirmed by the owner\'s tap and drafts its invoice to the customer who ordered (rule 142, the default for new books)', () => {
    const html = page('orders');
    expect(text(html)).toContain('Confirmed by you');
    expect(html).toContain('To Emma Clarke');
    for (const [name, h] of all()) expect(h, name).not.toContain('Order customer');
    expect(text(html)).toContain('To the customer who ordered, as a customer in your books. You can choose one stand-in customer for every order instead');
    expect(text(site())).toContain('Confirming drafts the invoice in Books, made out to Emma.');
  });

  it('a follow-up waits for the owner\'s Send; nothing goes on its own', () => {
    expect(text(page('orders'))).toMatch(/one follow-up in your own words is ready for your Send[^.]*\. Nothing goes on its own\./);
  });

  it('the languages written in are the ones whose disclosure a native reader signed; any other goes to the owner unwritten', () => {
    const alone = languagesAlone();
    expect(alone.length).toBeGreaterThan(0);
    const w = text(page('replies'));
    for (const l of alone) expect(w).toContain(l);
    expect(w).toContain('A message in any other language comes to you with nothing written or sent');
    // The example customer writes in a language the assistant does write in (the language gate, turn.ts).
    expect(alone).toContain('Chinese');
    expect(every).not.toMatch(/Your assistant replies in (French|Spanish|Portuguese)/);
  });

  it('a request for a person is told a person will reply; only the unreadable and deletion requests get nothing', () => {
    expect(every).toContain('Someone asking for a person is told a person will reply.');
    expect(every).not.toMatch(/request for a person[^.]*nothing is sent/i);
  });

  it('Help answers each question once', () => {
    const qs = [...page('help').matchAll(/<summary>([^<]*)/g)].map((m) => m[1]);
    expect(qs.length).toBeGreaterThan(10);
    expect(new Set(qs).size).toBe(qs.length);
  });

  it('the request page promises an answer, never an invitation (closed mode has none to give)', () => {
    const req = text(renderRequestPage({ home: '/', signIn: '/login' })) + text(renderRequestSent({ home: '/', signIn: '/login' }));
    expect(req).toContain('We answer within one working day');
    expect(req).not.toContain('with your invitation');
  });
});

describe('The site · one sale, one set of figures', () => {
  it('the reply, the order, the invoice, the payment and the books carry the same sale', () => {
    const S = SITE_SALE;
    expect(S.offered * S.qty).toBe(S.total);
    expect(S.asked).toBeLessThan(S.lowest);
    expect(S.lowest).toBeLessThan(S.offered);
    expect(S.offered).toBeLessThan(S.list);
    const reply = `I can’t go as low as $${S.asked}, but for two I can do $${S.offered} each, so $${S.total} for both.`;
    expect(site()).toContain(reply);
    const orders = page('orders');
    const sale = section(orders, 'sale');
    expect(sale.match(/<li class="po/g)?.length).toBe(5);
    for (const cap of ['Sent', 'Ordered', 'Invoiced', 'Paid', 'In the books']) expect(sale, cap).toContain(cap);
    for (const [name, html] of all()) {
      // Every invoice is numbered as Books numbers it, and Emma's is the same one everywhere.
      for (const [, n] of html.matchAll(/\bF-(\d{4})-(\d{4})\b/g)) expect(Number(n), name).toBe(new Date().getUTCFullYear());
      expect(html, name).not.toMatch(/\bF-\d{4}\b(?!-)/);
      // V8's demo figures are nowhere.
      for (const old of ['$58', '$116']) expect(html, `${name} ${old}`).not.toContain(old);
    }
  });
});

describe('The site · the price: the plan row\'s, or nothing (rule 12 as amended)', () => {
  it('no plan: no figure of a price, no trial, nothing "free", on any page', () => {
    for (const [name, html] of all({ priced: false })) {
      expect(text(html), name).not.toMatch(/\$49|a month|customers included|days free|\bfree\b|\btrial\b/i);
    }
  });

  it('a plan: $49 a month as V6\'s invoice, 300 customers, 14 days free, on Home and on Pricing alike', () => {
    for (const html of [site(), page('pricing')]) {
      const sec = section(html, 'price');
      expect(sec).toContain('<p class="amt">$49<small>a month</small></p>');
      expect(sec).toContain('<li><span>300 customers a month</span><span>Included</span></li>');
      expect(sec).toContain('<li><span>Each further customer that month</span><span>$0.20 each</span></li>');
      expect(text(sec)).toContain('14 days free, counted from the day your first channel can reach your customers. Nothing is charged before they end.');
      expect(text(sec)).toMatch(/Total \$49 In USD\./);
    }
    expect(section(page('pricing', { extra: false }), 'price')).not.toMatch(/further customer/i);
    // Other pages carry no price.
    for (const [name, html] of all().filter(([n]) => n !== 'home' && n !== 'pricing' && n !== 'help')) {
      expect(text(html), name).not.toMatch(/\$49|300 customers|days free/);
    }
  });

  it('past the plan\'s count: said only when the operator set a price for it, and as the plan row says it', () => {
    expect(text(page('pricing'))).toContain('each further customer that month costs $0.20, added to your next invoice');
    expect(text(page('pricing', { extra: false }))).not.toMatch(/each further|after 300/i);
  });

  it('no trial stored: no free days anywhere, and the button does not promise one', () => {
    for (const [name, html] of all({ trialDays: null })) expect(text(html), name).not.toMatch(/days free|\bfree\b|\btrial\b/i);
    expect(site({ trialDays: null })).toContain('Request access');
    expect(site({ trialDays: null, ...OPEN })).toContain('Create your workspace');
  });

  it('how a workspace starts: account and terms, a card when the switch is on, the first channel; the days start then', () => {
    const sec = text(page('pricing', OPEN));
    expect(sec).toContain('Create your account and accept the terms. Save a card. Connect your first channel.');
    expect(sec).toContain('The 14 days start when your first channel can reach your customers, and nothing is charged before they end.');
    expect(text(page('pricing', { ...OPEN, cardFirst: false }))).not.toContain('Save a card.');
  });

  it('whole prices without cents, other prices as they are', () => {
    expect(sitePrice(4900, 'usd')).toBe('$49');
    expect(sitePrice(4950, 'usd')).toBe('$49.50');
    expect(sitePrice(2500, 'eur')).toBe('€25');
  });
});

describe('The site · the button follows sign-up as it stands (rule 76 as amended)', () => {
  it('open: straight to sign-up, no request page anywhere', () => {
    expect(siteButton({ signUp: '/signup', pricing: { plans: [plan], trialDays: 14, cardFirst: true } })).toMatchObject({ href: '/signup', label: 'Try it free' });
    for (const [name, html] of all(OPEN)) {
      expect(html, name).toContain('href="https://app.example.test/signup"');
      expect(html, name).not.toContain('/request');
    }
  });

  it('by invitation or closed: the request page, never sign-up', () => {
    for (const [name, html] of all()) {
      expect(html, name).toContain('<a class="btn w s" href="/request">Request a trial</a>');
      expect(html, name).not.toContain('/signup');
    }
    expect(text(page('pricing'))).toContain('Request an invitation here. We answer within one working day.');
  });
});

describe('V9 · the request page (invitation mode)', () => {
  const home = 'https://nomi.example.test/';
  it('a form that POSTs, so nothing a visitor types is ever in an address', () => {
    const html = renderRequestPage({ home, signIn: '/login' });
    expect(html).toContain('<form class="slip form" method="post" action="/request"');
    expect(html).not.toMatch(/method="get"/i);
    expect(html).toContain('name="hp_leave_empty"');
    expect(html).not.toMatch(/<script/);
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
  });

  it('the bot check is drawn only from the allow-list', () => {
    const allowed = { script: 'https://challenges.cloudflare.com/turnstile/v0/api.js', className: 'cf-turnstile', siteKey: 'k' };
    expect(renderRequestPage({ home, signIn: '/login', botCheck: allowed })).toContain(`<script src="${allowed.script}"`);
    expect(renderRequestPage({ home, signIn: '/login', botCheck: { ...allowed, script: 'https://elsewhere.example/api.js' } })).not.toMatch(/<script/);
  });

  it('keeps what was typed, escaped, and says what is wrong', () => {
    const html = renderRequestPage({ home, signIn: '/login', values: { email: 'x', business: '<b>', sells: '', channels: '' }, error: 'email' });
    expect(html).toContain('role="alert"');
    expect(html).toContain('value="&lt;b&gt;"');
  });

  it('checks the e-mail and the business name, nothing else is required', () => {
    expect(checkRequest({ email: 'a@b.co', business: 'Shop', sells: '', channels: '' })).toBeNull();
    expect(checkRequest({ email: 'nope', business: 'Shop', sells: '', channels: '' })).toBe('email');
    expect(checkRequest({ email: 'a@b.co', business: '  ', sells: '', channels: '' })).toBe('business');
  });

  it('"Sent" says one working day and leads back', () => {
    const html = renderRequestSent({ home, signIn: '/login' });
    expect(html).toContain('We answer within one working day');
    expect(html).toContain(`href="${home}">Back to the home page</a>`);
  });
});

describe('Phase 5 · which host is the site', () => {
  it('parses SITE_HOSTS: trimmed, lower-cased, empties dropped', () => {
    expect(parseSiteHosts(' NomiDoes.com, www.nomidoes.com ,')).toEqual(['nomidoes.com', 'www.nomidoes.com']);
    expect(parseSiteHosts(undefined)).toEqual([]);
  });

  it('the boot accepts host names only', () => {
    expect(SITE_HOSTS_SHAPE('nomidoes.com,www.nomidoes.com')).toBe(true);
    for (const bad of ['https://nomidoes.com', 'nomidoes.com:443', 'nomidoes.com/x', 'localhost', ',', 'a b.com'])
      expect(SITE_HOSTS_SHAPE(bad), bad).toBe(false);
  });

  it('validateEnv refuses a malformed SITE_HOSTS and carries a good one', () => {
    const base = {
      DATABASE_URL: 'postgres://x', WEBHOOK_VERIFY_TOKEN: 'v'.repeat(16), CREDENTIAL_KEY: 'a'.repeat(64),
      ANTHROPIC_API_KEY: 'k'.repeat(24), LEGAL_CONTACT_EMAIL: 'privacy@example.com',
    };
    const bad = validateEnv({ ...base, SITE_HOSTS: 'https://nomidoes.com' });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.problems.join(' ')).toContain('SITE_HOSTS');
    const good = validateEnv({ ...base, SITE_HOSTS: 'nomidoes.com,www.nomidoes.com' });
    expect(good.ok && good.cfg.SITE_HOSTS).toBe('nomidoes.com,www.nomidoes.com');
    const none = validateEnv(base);
    expect(none.ok && none.cfg.SITE_HOSTS).toBeUndefined();
  });

  it('reads the host without its port, in any case', () => {
    expect(hostOf('WWW.NomiDoes.com:443')).toBe('www.nomidoes.com');
    expect(hostOf(undefined)).toBe('');
  });

  it('never counts the app’s own host as the site', () => {
    expect([...siteHostsInForce(['nomidoes.com', 'app.nomidoes.com'], 'https://app.nomidoes.com')]).toEqual(['nomidoes.com']);
    expect([...siteHostsInForce(['nomidoes.com'], null)]).toEqual(['nomidoes.com']);
  });

  it('knows the app’s addresses, and nothing that merely starts like one', () => {
    for (const u of ['/app', '/app/', '/app/inbox?x=1', '/login', '/login?next=/app', '/signup', '/verify', '/verify/resend'])
      expect(isAppPath(u), u).toBe(true);
    for (const u of ['/', '/apple', '/privacy', '/site', '/locale?set=zh&next=/app', '/loginx', '/p/abc'])
      expect(isAppPath(u), u).toBe(false);
  });

  it('builds the app address from PUBLIC_BASE_URL, or gives none', () => {
    expect(appAddress('https://app.nomidoes.com/', '/app?x=1')).toBe('https://app.nomidoes.com/app?x=1');
    expect(appAddress(null, '/app')).toBeNull();
  });
});


describe('The site · Coming soon stickers (rule 188)', () => {
  const sticker = /<p class="soon at-(hero|head|bill)"><span class="snk"><b>Coming<\/b><i>soon<\/i><\/span><\/p>/g;
  const at = (html: string) => [...html.matchAll(sticker)].map((m) => m[1]);

  it('Home carries one by its headline and one on the price\'s invoice', () => {
    expect(at(site())).toEqual(['hero', 'bill']);
    // The sticker sits after the headline, never inside it: the h1 still reads as the two lines alone.
    expect(site()).toMatch(/in the books\.<\/span><\/h1><p class="soon at-hero">/);
    // No published price: no invoice, so only the headline's.
    expect(at(site({ priced: false }))).toEqual(['hero']);
  });

  it('Pricing carries one by its title, with or without a published price, and one on the invoice when there is one', () => {
    expect(at(page('pricing'))).toEqual(['head', 'bill']);
    expect(at(page('pricing', { priced: false }))).toEqual(['head']);
    expect(page('pricing')).toContain('<div class="ttl"><h1 id="ph-h">What it costs.</h1><p class="soon at-head">');
  });

  it('no other page carries one', () => {
    for (const s of SITE_SLUGS.filter((x) => x !== 'pricing')) expect(at(page(s)), s).toEqual([]);
  });

  it('is drawn in CSS alone: tape and ring are pseudo-elements, its class names clash with no other site rule', () => {
    expect(PAGES_CSS).toMatch(/\.soon:after\{[^}]*clip-path:polygon\(/);
    expect(PAGES_CSS).toMatch(/\.soon:before\{[^}]*dashed/);
    expect(PAGES_CSS).toContain('@media (prefers-reduced-motion:reduce){.soon{animation:none}}');
    // Each of the sticker's classes is defined only for the sticker itself.
    const css = `${PAGES_CSS}\n${SCENES_CSS}`;
    for (const c of ['snk', 'at-hero', 'at-head', 'at-bill', 'ttl']) {
      const uses = [...css.matchAll(new RegExp(`\\.${c}(?![\\w-])`, 'g'))].length;
      const own = [...css.matchAll(new RegExp(`\\.soon(?:\\.| \\.)${c}(?![\\w-])|^\\.${c}\\{|[ ,}]\\.${c}\\{`, 'gm'))].length;
      expect(uses, c).toBe(own);
    }
  });

  it('until the owner shows the price, no figure is anywhere: "Coming soon" stands where the amount was', () => {
    const hidden = { priceShown: false };
    for (const html of [site(hidden), page('pricing', hidden)]) {
      const sec = section(html, 'price');
      expect(sec).toContain('<p class="amt tbd">Coming soon</p>');
      expect(sec).toContain('<span>Total</span><b class="tbd">Coming soon</b>');
      expect(sec).toContain('<li><span>300 customers a month</span><span>Included</span></li>');
      expect(sec).not.toMatch(/further customer/i);
    }
    // The demo shop's own prices ($50, $63) stay in its scenes; Nomi's own ($49, $0.20 each) are nowhere.
    for (const [name, html] of all(hidden)) expect(text(html), name).not.toMatch(/\$49|\$0\.20|\bIn USD\b|\$\d+ a month/);
    expect(text(page('pricing', hidden))).toContain('each further customer that month is added to your next invoice');
    // Production passes nothing: hidden is the default.
    const { priceShown: _, ...bare } = input();
    expect(renderSitePage('pricing', bare)).toContain('<p class="amt tbd">Coming soon</p>');
  });
});
