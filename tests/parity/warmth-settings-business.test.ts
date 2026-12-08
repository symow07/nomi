import {renderSettingsIndex} from '../../src/api/web/settingsArea.js';
import { describe, it, expect } from 'vitest';
import type { MessageKey } from '../../src/core/owner/i18n/messages.js';
import { readFileSync } from 'node:fs';
import {
  renderFactory, renderBusinessScreen, BUSINESS_SCREEN_PATH, BUSINESS_FACTS_PATH, BUSINESS_PRODUCTS_PATH,
  type BusinessScreen, type FactoryView,
} from '../../src/api/web/factory.js';
import {
  renderSetup, renderProfile, renderHours, renderCurrency, type SetupView,
} from '../../src/api/web/settings.js';
import { renderPriceRules } from '../../src/api/web/priceRules.js';
import { shell, esc, CONTEXTUAL_ROUTES_BY_HUB, BACK_TO, hubFor } from '../../src/api/web/layout.js';
import { renderChannelScreen, CHANNEL_SCREENS } from '../../src/api/web/channels.js';
import { STEP_LINK } from '../../src/api/web/onboarding.js';
import { withWorkspace, t, type RequestScope } from '../../src/api/web/say.js';
import { setupFrom } from '../../src/db/setup.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { usd } from '../../src/core/types/money.js';
import { SET_UP, FIRST_DAY } from './business-view.js';
import { withoutIsolates } from './isolates.js';

/**
 * THE WARMTH RUN (2026-10-03), phase 7 — THE SETTINGS MODEL, for My business
 * and Setup. The owner: "My business and the agent are currently one long
 * scroll of eight to ten sections of prose each. Setup has the right vibe but
 * the same problem. Convert all three to the iPhone/Instagram settings
 * pattern: a short, calm menu of rows, each showing its current value, that
 * you tap into … Pick one home for channels and remove the other."
 *
 * Held here, in every language: each landing screen is a menu, not an essay;
 * every former section is one tap from it; the channels live on My business
 * and nowhere on Setup; every screen a level down starts with its way back;
 * the facts and the products have one door each, which the assistant's page
 * shares; and the map the walk reads is true of what the pages draw.
 */

const SCOPE: RequestScope = {
  name: 'Lily', several: false, outreach: false, business: 'Yiwu Sunrise Housewares',
  setup: setupFrom({ profile: true, products: true, name: false, channels: true, first_success: false }),
};
const inScope = <T>(fn: () => T): T => withWorkspace(SCOPE, fn);
const SETUP: SetupView = {
  people: 2, alerts: { available: true, phones: 1 }, signIn: { email: 'owner@example.test' },
  billing: { configured: true, exempt: false, status: 'trial' }, dataWaiting: 0,
};

const business = (l: Locale, v: FactoryView = SET_UP, viewer = { isOwner: true }) => inScope(() => withoutIsolates(renderFactory(v, l, null, viewer)));
const screen = (s: BusinessScreen, l: Locale, v: FactoryView = SET_UP, viewer = { isOwner: true }) =>
  inScope(() => withoutIsolates(renderBusinessScreen(s, v, l, null, viewer)));
const setup = (l: Locale, v: SetupView = SETUP) => inScope(() => withoutIsolates(renderSetup(v, l, null)));

/** The menu's rows, as the eye reads them: where each goes, its name, and what it says it is set to now. */
const rowsOf = (html: string) => [...html.matchAll(
  /<(a|div) class="srow sr-menu([^"]*)"(?: href="([^"]+)")?>([^]*?)<\/\1><\/li>/g,
)].map((m) => ({
  href: m[3] ?? null, two: m[2]!.includes('sr-two'),
  label: /<span class="sr-label">([^<]+)<\/span>/.exec(m[4]!)?.[1] ?? '',
  value: /<span class="sr-value[^"]*"><bdi>([^<]+)<\/bdi><\/span>/.exec(m[4]!)?.[1] ?? null,
  icon: m[4]!.includes('<svg class="ni'),
}));

/**
 * Sentences in a paragraph: a full stop, a question or exclamation mark —
 * Latin, Chinese or Arabic — ending a run of words. A number's decimal point
 * is not one.
 */
const sentences = (p: string): number =>
  (p.replace(/<[^>]*>/g, '').trim().match(/[.!?。！？؟](?=\s|$)/g) ?? []).length;

describe('phase 7 · each landing screen is a menu, not an essay', () => {
  for (const l of LOCALES) {
    it(`${l} · My business: two cards of rows, each with its shape and where it stands; no paragraph longer than a sentence`, () => {
      const html = business(l);
      const rows = rowsOf(html);
      expect(rows).toHaveLength(8);
      expect(html.match(/<ul class="scard">/g), l).toHaveLength(2);
      expect(html.match(/<h2 class="sgroup-h"/g), l).toHaveLength(2);
      for (const r of rows) {
        expect(r.icon, `${l} ${r.label}`).toBe(true);
        expect(r.value, `${l} ${r.label}`).not.toBeNull();
      }
      for (const p of html.match(/<p\b[^>]*>[^]*?<\/p>/g) ?? []) expect(sentences(p), `${l}: ${p}`).toBeLessThanOrEqual(1);
      // nothing of the old scroll: no section of prose, no sub-heading, no form
      for (const gone of ['class="fblock"', '<h3', '<form', 'class="fnever"', 'class="frules"']) expect(html, `${l} ${gone}`).not.toContain(gone);
    });

    it(`${l} · Setup: two cards of rows, values and no lines under them; no search, no switch, no log out`, () => {
      const html = setup(l);
      const rows = rowsOf(html);
      expect(rows).toHaveLength(9);                // 0130: the advisor's history joined Yours
      expect(html.match(/<ul class="scard">/g), l).toHaveLength(2);
      for (const r of rows) {
        expect(r.icon, `${l} ${r.label}`).toBe(true);
        expect(r.two, `${l} ${r.label}: a line under a row its value already says`).toBe(false);
        expect(r.value, `${l} ${r.label}`).not.toBeNull();
      }
      expect(html).not.toMatch(/<p\b/);
      for (const gone of ['role="search"', 'class="langsw"', 'action="/logout"']) expect(html, `${l} ${gone}`).not.toContain(gone);
    });
  }

  it('a row is 56 px, 64 px with a line under its name; the value stays on its line on a phone', () => {
    const css = readFileSync(new URL('../../src/api/web/layout.ts', import.meta.url), 'utf8');
    expect(css).toMatch(/\.srow \{ display:flex; align-items:center; gap:var\(--space-12\); min-height:56px;/);
    expect(css).toContain('.srow.sr-two { min-height:64px; }');
    // a row with a line carries the class; one without does not
    const rows = rowsOf(business('en', FIRST_DAY));
    expect(rows.find((r) => r.href === BUSINESS_PRODUCTS_PATH)?.two).toBe(true);
    expect(rows.find((r) => r.href === BUSINESS_SCREEN_PATH.how)?.two).toBe(false);
  });
});

describe('phase 7 · every former section is one tap from the landing', () => {
  // My business's eight sections (and the profile's, products' and price
  // limits' pages, which were its doors): each is a row's destination now.
  const FORMER_BUSINESS: readonly [string, string][] = [
    ['factory.about.title', BUSINESS_FACTS_PATH], ['business.kind.label', '/app/settings/business'],
    ['factory.sell.title', BUSINESS_PRODUCTS_PATH], ['factory.promise.title', BUSINESS_SCREEN_PATH.promises],
    ['factory.prices.title', '/app/assistant/prices'], ['factory.sellhow.title', BUSINESS_SCREEN_PATH.how],
    ['factory.reach.title', BUSINESS_SCREEN_PATH.channels], ['business.row.live', BUSINESS_SCREEN_PATH.ready],
  ];
  // Rule 104 — the language is a section of You › Account (one select, saved with the page's Save).
  const FORMER_SETUP = ['/app/get-started', '/app/assistant/name', '/app/settings/personal/notifications', '/app/settings/personal/account#language',
    '/app/settings/team', '/app/settings/personal/account', '/app/settings/billing', '/app/settings/business/data'];

  for (const l of LOCALES) {
    it(`${l} · My business and Setup`, () => {
      const b = rowsOf(business(l)).map((r) => r.href);
      for (const [section, href] of FORMER_BUSINESS) expect(b, `${l} ${section}`).toContain(href);
      const s = rowsOf(setup(l)).map((r) => r.href);
      for (const href of FORMER_SETUP) expect(s, `${l} ${href}`).toContain(href);
    });
  }

  it('the prose and the controls moved a level down, unchanged in substance', () => {
    for (const l of LOCALES) {
      const say = (k: Parameters<typeof t>[1], p?: Record<string, string | number>) => inScope(() => esc(withoutIsolates(t(l, k, p))));
      // promises: the guard's allowlist and the rule that holds without it
      expect(screen('promises', l), l).toContain(say('factory.promise.never'));
      // going live: the answer (Instagram answers already), the Stop on every
      // channel, WhatsApp's switch, what answers elsewhere, the checks
      const ready = screen('ready', l);
      for (const k of ['factory.ready.answer.live', 'assistant.stop.running', 'activation.stillDrafts', 'golive.other.stopHow'] as const)
        expect(ready, `${l} ${k}`).toContain(say(k));
      expect(ready).toContain('action="/app/business/stop-assistant"');
      expect(ready).toContain('action="/app/business/activate"');
      // the channels: each place, its state, the alerts
      const reach = screen('channels', l);
      // The switchboard (2026-12-01): the board says the state in its own word; its meaning is on WhatsApp's own page.
      expect(reach, l).toContain(`<span class="sb-st ok"><bdi>${say('connect.state.connected')}</bdi></span>`);
      // the alert number, as it stands (its own screen holds the form)
      expect(reach, l).toContain('971500001111');
      expect(reach, l).toContain('href="/app/settings/personal/notifications#whatsapp"');
      // who may be messaged: the note, the list, the form
      const list = screen('allowlist', l);
      expect(list, l).toContain(say('allowlist.note'));
      expect(list).toContain('action="/app/business/allowlist/add"');
      // how you sell: the questions, then the same facts directly
      expect(screen('how', l), l).toContain(say('factory.sellhow.direct'));
    }
  });

  it('rule 13 · the Stop is one tap from the landing, which says when it is pulled', () => {
    const stopped: FactoryView = { ...SET_UP, readiness: { ...SET_UP.readiness, assistantStop: { stoppedAt: new Date('2026-10-01T09:00:00Z'), stoppedBy: 'owner' } } };
    for (const l of LOCALES) {
      const row = rowsOf(business(l, stopped)).find((r) => r.href === BUSINESS_SCREEN_PATH.ready)!;
      expect(row.value, l).toBe(inScope(() => t(l, 'business.live.stopped')));
      const ready = screen('ready', l, stopped);
      expect(ready).toContain('action="/app/business/start-assistant"');
      expect(ready, l).toContain(inScope(() => esc(withoutIsolates(t(l, 'assistant.stop.stopped')))));
    }
  });

  it('rule 11 · a sales assistant reads every value, and is offered no form that refuses them', () => {
    const staff = { isOwner: false };
    for (const l of LOCALES) {
      const rows = rowsOf(business(l, SET_UP, staff));
      expect(rows, l).toHaveLength(8);
      const prices = rows.find((r) => r.label === inScope(() => esc(t(l, 'factory.prices.title'))))!;
      expect(prices.href, l).toBeNull();
      expect(prices.value, l).not.toBeNull();
      const all = [business(l, SET_UP, staff), ...(['channels', 'allowlist', 'ready', 'promises', 'how'] as const).map((s) => screen(s, l, SET_UP, staff))].join('');
      expect(all, l).not.toMatch(/action="\/app\/business\/(activate|deactivate|stop-assistant|start-assistant|allowlist\/add|allowlist\/remove|pilot\/end|pilot\/resume)"/);
      expect(all, l).not.toContain('href="/app/assistant/prices"');
      expect(all, l).not.toContain('href="/app/assistant/selling/price"');
      expect(all, l).toContain(inScope(() => esc(t(l, 'staff.ownerDecides'))));
    }
  });
});

describe('phase 7 · the channels have ONE home: My business', () => {
  for (const l of LOCALES) {
    it(`${l} · on My business, a row with the places that answer, opening their screen; on Setup, nothing`, () => {
      const row = rowsOf(business(l)).find((r) => r.href === BUSINESS_SCREEN_PATH.channels)!;
      expect(row.label).toBe(inScope(() => esc(t(l, 'factory.reach.title'))));
      expect(row.value).toBe(`${inScope(() => t(l, 'reach.channel.whatsapp'))} · ${inScope(() => t(l, 'reach.channel.instagram'))}`);
      // Phase 9 (w4-business-assistant-05) — a row per channel, each opening its own screen once.
      // Rule 104 (the owner's condition 3) — a channel this installation cannot connect is a row that says so and
      // opens nothing: no door to an empty page. Every other channel's row opens its screen once.
      const cannot = ['chat', 'telegram', 'tiktok'];
      for (const s of CHANNEL_SCREENS) expect(screen('channels', l).split(`href="${s==='alerts'?'/app/settings/personal/notifications#whatsapp':'/app/settings/channels/'+s}"`).length - 1, `${l} ${s}`).toBe(cannot.includes(s) ? 0 : 1); // jury fix S4: only Instagram is offered in this workspace; Messenger is "Coming soon"
      // Jury fix S4 — and is no tile at all: it is named once under the board, "Coming soon".
      for (const k of ['reach.channel.web_chat', 'reach.channel.telegram', 'reach.channel.tiktok'] as const) {
        expect(screen('channels', l), `${l} ${k}`).not.toContain(`<span class="sb-name">${inScope(() => esc(t(l, k)))}</span>`);
        expect(screen('channels', l), `${l} ${k}`).toContain(`<bdi>${inScope(() => esc(t(l, k)))}</bdi>`);
      }
      const s = setup(l);
      for (const gone of ['href="/app/channels"', `href="${BUSINESS_SCREEN_PATH.channels}"`, `>${inScope(() => esc(t(l, 'nav.channels')))}<`])
        expect(s, `${l} ${gone}`).not.toContain(gone);
    });
  }

  it('Setup’s channels step, Getting started’s and Today’s open the same screen', () => {
    expect(STEP_LINK.channels).toBe(BUSINESS_SCREEN_PATH.channels);
    // w4-business-assistant-03 — on My business itself the step is its row, never a second door above it.
    expect(business('en', { ...FIRST_DAY, nextStep: 'channels' })).not.toContain('class="deeper next"');
    expect(business('en', { ...FIRST_DAY, nextStep: 'channels' })).toContain(`href="${BUSINESS_SCREEN_PATH.channels}"`);
  });
});

describe('phase 7 · every screen a level down starts with its way back', () => {
  // Rule 104 — "Promises and words" and Channels are pages of the Settings menu now: each opens on its heading (the
  // menu is its way back, drawn by the shell), as every settings page on the template does.
  const backs: Partial<Record<BusinessScreen, string>> = {
    allowlist: BUSINESS_SCREEN_PATH.channels, how: '/app/settings/business',
  };
  for (const l of LOCALES) {
    it(`${l} · My business's screens, and the pages its rows open`, () => {
      for (const [s, href] of Object.entries(backs) as [BusinessScreen, string][]) {
        const html = screen(s, l).trimStart();
        expect(html.startsWith(`<a class="back" href="${href}">`), `${l} ${s}`).toBe(true);
        expect(html.indexOf('<h1 class="page">'), `${l} ${s}: the heading under it`).toBeGreaterThan(0);
        expect(html.match(/<h1 /g), `${l} ${s}: one heading`).toHaveLength(1);
      }
      expect(screen('promises', l).trimStart().startsWith('<h1 class="page">'), `${l} promises`).toBe(true);
      // Jury fix D3 — Go live is a page of the assistant's own sidebar: it opens on its heading too.
      expect(screen('ready', l).trimStart().startsWith('<h1 class="page">'), `${l} ready`).toBe(true);
      expect(screen('promises', l).match(/<h1 /g), `${l} promises: one heading`).toHaveLength(1);
      const from = (html: string, href: string) => expect(withoutIsolates(html).trimStart().startsWith(`<a class="back" href="${href}">`), `${l} → ${href}`).toBe(true);
      inScope(() => {
        // Rule 104 — a page of the Settings menu has the menu beside it (and the chooser on a phone): it draws no
        // "back" of its own, and starts with its title, the menu's label, once.
        const menuPage = (html: string, title: MessageKey) => {
          expect(html.trimStart().startsWith(`<h1 class="page">${esc(t(l, title))}</h1>`), `${l} ${title}`).toBe(true);
          expect(html, `${l} ${title}`).not.toContain('class="back"');
          expect(html.match(/<h1 /g), `${l} ${title}: one heading`).toHaveLength(1);
        };
        menuPage(renderProfile(SET_UP.profile, l, null, {}, {}, null, null, undefined, {}, { view: { kind: 'manufacturer', country: 'CN', website: null } }), 'settingsArea.profile');
        menuPage(renderHours({ workingHours: null, zone: null, closures: [] }, l, null), 'settingsArea.hours');
        menuPage(renderCurrency({ current: null, previous: [], pair: { from: 'USD', to: 'CNY' }, currency: 'USD' }, null, l, null), 'settingsArea.currency');
        // Price limits now belong to Products; the wrapper preserves a first-child back link.
        const limits = renderPriceRules(SET_UP.prices, l);
        expect(limits).toMatch(/^<section class="product-limits"><a class="back" href="\/app\/assistant">/);
        expect(limits.match(/<h1 /g)).toHaveLength(1);
        // Rule 104 — Channels is a page of the Settings menu, in the one template: its title first (the menu is the
        // way back), one heading. The language is a section of You › Account, not a screen of its own.
        expect(screen('channels', l).trimStart().startsWith('<h1 class="page">'), `${l} channels`).toBe(true);
        expect(screen('channels', l).match(/<h1 /g), `${l} channels: one heading`).toHaveLength(1);
      });
    });
  }

  it('primary Products has no legacy business breadcrumb; channel screens return to their own home', () => {
    expect(BACK_TO['/app/products']).toBeUndefined();
    const html = inScope(() => shell({ title: 'x', active: 'products', locale: 'en', path: '/app/products', bodyHtml: '<h1 class="page">x</h1>' }));
    expect(html).not.toContain('<a class="back" href="/app/settings/business">');
    // Phase 9 (w4-business-assistant-07) — no screen is named like the one above it.
    expect(BACK_TO['/app/channels']).toBeUndefined();
    for (const s of CHANNEL_SCREENS) {
      const page = inScope(() => renderChannelScreen(s, { whatsapp: { kind: 'whatsapp', connected: false, status: 'not_connected', healthOk: false,
        displayId: null, lastActivityAt: null, problem: null, activated: false }, ownerPhone: null, templateState: 'none', outreach: new Map(), domain: null }, 'en', null));
      // Rule 104 — each channel's page starts with its own title, the menu's label; the sidebar is the way back.
      expect(page.startsWith('<h1 class="page">'), s).toBe(true);
      expect(page, s).not.toContain(`<h1 class="page">${esc(t('en', 'factory.reach.title'))}</h1>`);
    }
  });
});

describe('phase 7 · two doors, one data', () => {
  it('the business’s facts and its products are edited in ONE place each, which the assistant’s page links to', () => {
    expect(BUSINESS_FACTS_PATH).toBe('/app/settings/business/profile');
    expect(BUSINESS_PRODUCTS_PATH).toBe('/app/products');
    const rows = rowsOf(business('en'));
    expect(rows[0]!.href).toBe(BUSINESS_FACTS_PATH);
    expect(rows.find((r) => r.label === 'Products')!.href).toBe(BUSINESS_PRODUCTS_PATH);
    // the profile page is the only form for the facts: no screen of My business repeats a field of it
    for (const s of ['channels', 'allowlist', 'ready', 'promises', 'how'] as const)
      expect(screen(s, 'en'), s).not.toMatch(/name="(description|location|working_hours|contact_email|contact_phone)"/);
    // Product records have their own area; every setting is in Settings, the assistant's too (the settings overhaul,
    // 2026-11-27, rule 104); Going live, a checklist, stays in the assistant's area.
    for (const path of [BUSINESS_FACTS_PATH, BUSINESS_PRODUCTS_PATH, '/app/products/abc', ...Object.values(BUSINESS_SCREEN_PATH)])
      // The jury fixes (Q8): the assistant's own settings, How you sell and Go live are in its area.
      expect(hubFor(path, 'none'), path).toBe(path.startsWith('/app/products') ? 'products'
        : path.startsWith('/app/assistant') ? 'assistant' : 'settings');
    expect(Object.values(BUSINESS_SCREEN_PATH)).toContain('/app/assistant/go-live');
  });
});

describe('phase 7 · the map the walk reads is true of what the pages draw', () => {
  // The integration walk (boot.test.ts) opens each hub and asserts it links to
  // every route the map names under it. The same, for the hubs this phase drew,
  // without a database: the owner's view of a business that sells in dollars
  // from China (so the rate has something to convert, as the walk's tenant).
  // The settings overhaul (2026-11-27, rule 104): ONE hub, the Settings menu page, which lists every settings page
  // in five groups (it was three menus: Settings' groups, a Business page and a Personal page).
  const menu = (facts: Partial<RequestScope> = {}) => withWorkspace({...SCOPE,books:true,viewerRole:'owner',...facts},()=>renderSettingsIndex('en',null,{isOwner:true}));
  const menuHrefs = (html: string) => [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]!);
  const drawn: Record<string, string> = { '/app/settings': menu() };
  for (const [hub, html] of Object.entries(drawn)) {
    it(`${hub} links to every route the map names under it`, () => {
      const routes = CONTEXTUAL_ROUTES_BY_HUB.find((g) => g.hub === hub)?.routes ?? [];
      // The jury fixes (S1): sixteen pages of its own (E8 added Apps and connections) and the door to the assistant's area.
      expect(routes).toHaveLength(16);
      for (const r of routes) expect(html, `${r} must stay linked from ${hub}`).toContain(`href="${r}"`);
      // ...and nothing else, under the jobs' groups (the assistant's door has no heading of its own).
      expect([...menuHrefs(html)].sort()).toEqual([...routes, '/app/assistant'].sort());
      expect([...html.matchAll(/<section class="sa-menu" id="([a-z]+)">/g)].map((m) => m[1])).toEqual(['business', 'reach', 'assistant', 'plan', 'books', 'you']);
      // Sign out is on Account only.
      expect(html).not.toContain('action="/logout"');
    });
  }

  it('the menu page keeps who-sees-what: an accountant only You; a team member no owner-only page; Books only where it is on', () => {
    expect(menuHrefs(menu({ viewerRole: 'accountant' }))).toEqual(['/app/settings/personal/account']);
    const team = menuHrefs(menu({ viewerRole: 'team' }));
    for (const h of ['/app/settings/team', '/app/settings/billing', '/app/settings/business/data', '/app/settings/business/shopify']) expect(team, h).not.toContain(h);
    expect(team.filter((h) => h.startsWith('/app/settings/books'))).toEqual([]);
    expect(team).toContain('/app/assistant');
    // Jury fix I5 (rule 144): with Books off, only its switch — and only for the owner
    expect(menuHrefs(menu({ books: false })).filter((h) => h.startsWith('/app/settings/books'))).toEqual(['/app/settings/books/switch']);
    expect(menuHrefs(menu({ books: false, viewerRole: 'team' })).filter((h) => h.startsWith('/app/settings/books'))).toEqual([]);
  });

  it('web chat, Telegram and TikTok are never on the menu (jury fixes, S1): each is a place on the Channels board', () => {
    const three = ['/app/settings/channels/chat', '/app/settings/channels/telegram', '/app/settings/channels/tiktok'];
    for (const facts of [{}, { channelsHere: { chat: true, telegram: true, tiktok: true } }]) for (const h of three) expect(menuHrefs(menu(facts)), h).not.toContain(h);
  });

  it('Channels still opens the three channels every installation offers', () => {
    const html = screen('channels', 'en');
    for (const r of ['whatsapp', 'meta', 'email']) expect(html).toContain(`href="/app/settings/channels/${r}"`);
  });

  it('the rate row is there only where something converts, as before', () => {
    expect(screen('how', 'en', { ...SET_UP, connection: { ...SET_UP.connection, country: 'US' } })).not.toContain('href="/app/settings/business/currency"');
    expect(screen('how', 'en', { ...SET_UP, prices: { ...SET_UP.prices, currency: 'CNY' } })).not.toContain('href="/app/settings/business/currency"');
  });

  it('How you sell says what each of its rows is set to now', () => {
    const rows = rowsOf(screen('how', 'en'));
    expect(rows.map((r) => r.value)).toEqual([
      'Not finished', 'FOB · 30% deposit, balance before shipping', 'Free',
      `Spring Festival · ${inScope(() => t('en', 'closures.range', { from: 'Mon, Feb 1', to: 'Wed, Feb 10' }))}`, '1 USD = 7.1 CNY',
    ]);
    const empty = rowsOf(screen('how', 'en', FIRST_DAY, { isOwner: true }));
    expect(empty.map((r) => r.value)).toEqual(['Not finished', 'Not set up', 'Not set up', 'None planned']);
    const waiting = rowsOf(screen('how', 'en', { ...SET_UP, menu: { ...SET_UP.menu!, samples: { price: usd('5'), waiting: 2 } } }));
    expect(waiting.find((r) => r.href === '/app/assistant/selling#samples')!.value).toBe('2 requests waiting');
  });
});
