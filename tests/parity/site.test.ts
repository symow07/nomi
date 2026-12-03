import { describe, it, expect } from 'vitest';
import {
  renderSite, SITE_SALE, sitePrice, siteButton, languagesAlone,
  parseSiteHosts, SITE_HOSTS_SHAPE, hostOf, isAppPath, appAddress, siteHostsInForce,
} from '../../src/api/site/site.js';
import { renderRequestPage, renderRequestSent, checkRequest } from '../../src/api/site/request.js';
import { validateEnv } from '../../src/main.js';

/**
 * Homepage V9 (the owner, 2026-12-03). English only, no script, one stylesheet, no "%". Every sentence true of a
 * brand-new workspace on day one. The price and the trial are on the page exactly as the operator's plan row and
 * billing settings say them (rules 12 and 76 as amended for V9): the price a month, the customers included, the free
 * days, and nothing more. The button follows sign-up as it stands: open goes to sign-up, anything else to /request.
 */

const plan = { id: 'nomi', name: 'Nomi', amountMinor: 4900, currency: 'usd', period: 'month' as const, customersAMonth: 300,
  seats: null, assistants: 1, stripePriceId: 'price_launch01', extraAmountMinor: 20 };
type Over = { trialDays?: number | null; cardFirst?: boolean; signUp?: string | null; contact?: string | null; priced?: boolean; noindex?: boolean };
const site = (o: Over = {}) => renderSite({
  locale: 'en', path: o.noindex ? '/site' : '/', contact: o.contact === undefined ? 'hello@example.test' : o.contact,
  signIn: 'https://app.example.test/login', signUp: o.signUp ?? null, request: '/request', noindex: o.noindex ?? false,
  pricing: o.priced === false ? null : { plans: [plan], trialDays: o.trialDays === undefined ? 14 : o.trialDays, cardFirst: o.cardFirst ?? true },
});
const OPEN = { signUp: 'https://app.example.test/signup' };
const body = (html: string) => html.includes('<body>') ? html.slice(html.indexOf('<body>')) : html;
const text = (html: string) => body(html).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ');
const section = (html: string, id: string) => {
  const at = html.indexOf(`id="${id}"`);
  return at < 0 ? '' : html.slice(html.lastIndexOf('<section', at), html.indexOf('</section>', at) + '</section>'.length);
};

describe('V9 · the page', () => {
  it('English, left to right, one stylesheet, no script, no "%", marked for the production gate', () => {
    for (const html of [site(), site(OPEN), site({ priced: false }), site({ noindex: true })]) {
      expect(html).toContain('<html lang="en" dir="ltr">');
      expect(html.match(/<style/g)?.length).toBe(1);
      expect(html).not.toMatch(/<script/);
      expect(html.replace(/href="mailto:[^"]*"/g, '')).not.toContain('%');
    }
    expect(site({ noindex: true })).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(site()).not.toContain('name="robots"');
  });

  it('a skip link to the content, and the mark leads to the top', () => {
    const html = site();
    expect(html).toMatch(/<body data-surface="site"><a class="skip" href="#content">Skip to content<\/a>/);
    expect(html).toContain('<main id="content"');
    expect(html).toMatch(/<a class="brand" href="#top"/);
    expect(html).toContain('id="top"');
  });

  it('every link goes somewhere real: an anchor on the page, a page the app serves, Log in, or the contact address', () => {
    const PAGES = new Set(['/privacy', '/terms', '/cookies', '/refunds', '/data-deletion', '/request',
      'https://app.example.test/login', 'https://app.example.test/signup', 'mailto:hello@example.test']);
    for (const html of [site(), site(OPEN), site({ priced: false })]) {
      const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]!));
      for (const [, href] of html.matchAll(/<a [^>]*href="([^"]*)"/g)) {
        if (href!.startsWith('#')) expect(ids.has(href!.slice(1)), href).toBe(true);
        else expect(PAGES.has(href!), href).toBe(true);
      }
    }
    // Log in twice (the header and the ending), Help, Contact, the policies and "Your data" in the foot.
    expect(site().match(/href="https:\/\/app\.example\.test\/login"/g)?.length).toBe(2);
    for (const a of ['<a href="#questions">Help</a>', '<a href="mailto:hello@example.test">Contact</a>', '<a href="/privacy">Privacy</a>',
      '<a href="/terms">Terms</a>', '<a href="/data-deletion">Your data</a>']) expect(site()).toContain(a);
    expect(site({ contact: null })).not.toContain('mailto:');
  });

  it('escapes the address it is given', () => {
    expect(site({ contact: 'a"b@example.test' })).toContain('mailto:a&quot;b@example.test');
  });

  it('the old film and its captions are gone', () => {
    for (const gone of ['site-reel', 'site-draft', 'site-go', '<video', 'film']) expect(site(), gone).not.toContain(gone);
  });
});

describe('V9 · true sentences', () => {
  const words = text(site());
  it('the product\'s words: never "AI", never a gender for the assistant, a customer is a customer', () => {
    expect(words).not.toMatch(/\bAI\b|artificial intelligence|\bbot\b/i);
    expect(words).not.toMatch(/\b(she|her|hers|he|him|his)\b/i);
    expect(words).not.toMatch(/\bbuyers?\b|\bMOQ\b|minimum order|\bfactory\b|\bwholesale\b|lead time/i);
  });

  it('no number nobody measured: no percentage, no "times faster", no count of businesses', () => {
    expect(words).not.toMatch(/\d\s*percent|times faster|\b\d[\d,.]*\s*(businesses|brands|shops) (use|trust)/i);
  });

  it('"at once" is said of hand-offs only', () => {
    const uses = [...words.matchAll(/[^.]*\bat once\b[^.]*/g)].map((m) => m[0]);
    expect(uses).toHaveLength(1);
    expect(uses[0]).toMatch(/Either way you are told at once/);
  });

  it('the first screen says the assistant writes every reply and decisions come to the owner', () => {
    expect(words).toMatch(/Your assistant writes the replies/);
    expect(words).toMatch(/anything that needs a decision always comes to you/i);
  });

  it('the third setting says the first price for each product still waits', () => {
    expect(section(site(), 'alone')).toContain('The first price for each product still waits for you.');
    expect(section(site(), 'alone')).toContain('Every new workspace starts at the first choice.');
  });

  it('a payment is one story: recorded by the owner, then the invoice is paid', () => {
    // In the sale; the switchboard (unchanged by the owner's word) lists Stripe as a connection, not as this story.
    const sale = text(section(site(), 'sale'));
    expect(sale).toMatch(/you record it and the invoice turns to Paid/);
    expect(sale).not.toMatch(/payment link|paid online|Stripe/i);
  });

  it('the languages written in are the ones whose disclosure a native reader signed; any other goes to the owner unwritten', () => {
    const alone = languagesAlone();
    expect(alone.length).toBeGreaterThan(0);
    for (const l of alone) expect(words).toContain(l);
    expect(words).toContain('A message in any other language comes to you with nothing written or sent');
    // The example customer writes in a language the assistant does write in (the language gate, turn.ts).
    expect(alone).toContain('Chinese');
    expect(words).not.toMatch(/Your assistant replies in (French|Spanish|Portuguese)/);
  });

  it('a request for a person is told a person will reply; only the unreadable and deletion requests get nothing', () => {
    expect(words).toContain('Someone asking for a person is told a person will reply.');
    expect(words).not.toMatch(/request for a person[^.]*nothing is sent/i);
  });

  it('the request page promises an answer, never an invitation (closed mode has none to give)', () => {
    const req = text(renderRequestPage({ home: '/', signIn: '/login' })) + text(renderRequestSent({ home: '/', signIn: '/login' }));
    expect(req).toContain('We answer within one working day');
    expect(req).not.toContain('with your invitation');
  });
});

describe('V9 · one sale, one set of figures', () => {
  it('the reply slip, the order, the invoice, the paid invoice and the ledger line carry the same sale', () => {
    const html = site();
    const S = SITE_SALE;
    expect(S.offered * S.qty).toBe(S.total);
    expect(S.asked).toBeLessThan(S.lowest);
    expect(S.lowest).toBeLessThan(S.offered);
    expect(S.offered).toBeLessThan(S.list);
    expect(html).toContain(`I can’t go as low as $${S.asked}, but for two I can do $${S.offered} each, so $${S.total} for both.`);
    const sale = section(html, 'sale');
    expect(sale.match(/<li class="po/g)?.length).toBe(5);
    for (const cap of ['Sent', 'Ordered', 'Invoiced', 'Paid', 'In the books']) expect(sale, cap).toContain(cap);
    expect(sale).toContain(`${S.total}.00`);
    // V8's demo figures are nowhere.
    for (const old of ['$58', '$116']) expect(html, old).not.toContain(old);
  });
});

describe('V9 · the price: the plan row\'s, or nothing (rule 12 as amended)', () => {
  it('no plan: no price section, no figure of a price, no trial, nothing "free"', () => {
    const html = site({ priced: false });
    expect(html).not.toContain('id="price"');
    expect(html).not.toContain('href="#price"');
    const words = text(html);
    expect(words).not.toMatch(/\$49|a month|customers included|days free|\bfree\b|\btrial\b/i);
  });

  it('a plan: $49 a month, 300 customers included, 14 days free, and nothing else: no rate past 300, no total', () => {
    const sec = section(site(), 'price');
    expect(sec).toContain('What it costs.');
    expect(sec).toContain('<p class="amt">$49<small>a month</small></p>');
    expect(sec).toContain('<li>300 customers included</li>');
    expect(sec).toContain('<li>14 days free</li>');
    const words = text(sec);
    expect(words).not.toMatch(/\$0\.20|after 300|each further|\btotal\b/i);
    // The section's own figures are the row's and the trial's, nothing more.
    expect(new Set(words.match(/\d+(?:\.\d+)?/g))).toEqual(new Set(['49', '300', '14']));
    // Outside the section the price and its counts are not repeated.
    const rest = text(site().replace(sec, ''));
    expect(rest).not.toMatch(/\$49|300 customers|days free/);
  });

  it('no trial stored: no free days anywhere, and the button does not promise one', () => {
    const html = site({ trialDays: null });
    expect(text(html)).not.toMatch(/days free|\bfree\b|\btrial\b/i);
    expect(html).toContain('Request access');
    expect(site({ trialDays: null, ...OPEN })).toContain('Create your workspace');
  });

  it('how a workspace starts: account and terms, a card when the switch is on, the first channel; the days start then', () => {
    const sec = text(section(site(OPEN), 'price'));
    expect(sec).toContain('Create your account and accept the terms. Save a card. Connect your first channel.');
    expect(sec).toContain('The 14 days start when your first channel is connected, and nothing is charged before they end.');
    expect(text(section(site({ ...OPEN, cardFirst: false }), 'price'))).not.toContain('Save a card.');
  });

  it('whole prices without cents, other prices as they are', () => {
    expect(sitePrice(4900, 'usd')).toBe('$49');
    expect(sitePrice(4950, 'usd')).toBe('$49.50');
    expect(sitePrice(2500, 'eur')).toBe('€25');
  });
});

describe('V9 · the button follows sign-up as it stands (rule 76 as amended)', () => {
  it('open: straight to sign-up, no request page anywhere', () => {
    expect(siteButton({ signUp: '/signup', pricing: { plans: [plan], trialDays: 14, cardFirst: true } })).toMatchObject({ href: '/signup', label: 'Try it free' });
    const html = site(OPEN);
    expect(html).toContain('href="https://app.example.test/signup"');
    expect(html).not.toContain('/request');
  });

  it('by invitation or closed: the request page, never sign-up', () => {
    const html = site();
    expect(html).toContain('<a class="btn w s" href="/request">Request a trial</a>');
    expect(html).not.toContain('/signup');
    expect(text(section(html, 'price'))).toContain('Request an invitation here. We answer within one working day.');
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

