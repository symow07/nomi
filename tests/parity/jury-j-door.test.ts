import { describe, it, expect } from 'vitest';
import { signupPage, esc } from '../../src/api/web/layout.js';
import { renderLegalTerms, renderPrivacy, renderDataDeletion } from '../../src/api/web/legal.js';
import { TERMS_KEYS } from '../../src/core/legal/terms.js';
import { DEFAULT_PROCESSOR, HOSTING } from '../../src/core/legal/processors.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { asksCurrency } from '../../src/core/owner/currencies.js';
import { linkedCss } from './linked-css.js';

/**
 * Jury fixes, thread J (2026-12-07; docs/history/JURY-FIXES.md).
 *
 * J1 (SELLER-16, SELLER-M11, STRAT-29) — sign-up asks for the business's name, its kind, its country, an e-mail, a
 * password, "18 or older" and the terms: nothing else. The kind says what it changes before it is chosen; an
 * invitation is asked for on the site's request form, never from the privacy address.
 *
 * J5 (STRAT-8, DESIGN-48) — the terms have a section on Books (prepared for the owner to check, never filed, no tax
 * advice); the privacy and deletion pages name Copilot and the Settings pages by the names the product draws today.
 */
const read = (html: string) => html.replace(/[\u2066-\u2069]/g, '');
const facts = { processor: DEFAULT_PROCESSOR, hosting: HOSTING };

describe('J1 · sign-up: six things and two ticks', () => {
  for (const locale of LOCALES) {
    const l = locale as Locale;
    it(`${l} · the fields, in order, and nothing else`, () => {
      const html = signupPage({ locale: l, path: '/signup', mode: 'open', passwordMin: 10 });
      // The zone and currency follow-ups are drawn on every page and shown only once a country needs them (FOLLOW_CSS).
      const names = [...html.matchAll(/<(?:input|select)[^>]*\bname="([^"]+)"/g)].map((m) => m[1])
        .filter((n) => !/^zone_[A-Z]{2}$/.test(n!) && n !== 'currency');
      expect(names).toEqual(['factory', 'kind', 'country', 'email', 'password', 'adult', 'terms']);
      expect(html).not.toMatch(/class="su-follow[^"]*\bon\b/);
      // the kind says what it changes, tied to its box
      expect(html).toContain(esc(t(l, 'signup.kind.hint')));
      // no question about the person's age in years, their name, what they sell, their site, team or channels
      for (const gone of ['signup.age', 'signup.sells', 'signup.website', 'signup.teamSize', 'signup.channels', 'signup.name'] as const)
        expect(html, gone).not.toContain(`>${esc(t(l, gone))}<`);
    });
  }

  it('a country with several zones or an unlisted currency still asks those, and only those', () => {
    const us = signupPage({ locale: 'en', path: '/signup', mode: 'open', passwordMin: 10, values: { country: 'US' } });
    expect(us).toContain('<div class="su-follow su-zone on" data-c="US">');
    const ma = signupPage({ locale: 'en', path: '/signup', mode: 'open', passwordMin: 10, values: { country: 'KE' } });
    expect(ma).toContain('<div class="su-follow on" id="su-currency-box">');
    expect(ma).not.toMatch(/class="su-follow su-zone on"/);
  });

  it('the follow-ups show the moment the country is chosen, with no script (the live test, 2026-12-07: Canada)', () => {
    const html = signupPage({ locale: 'en', path: '/signup', mode: 'open', passwordMin: 10 });
    expect(html).not.toContain('<script');
    expect(html).toContain('<div class="su-follow su-zone" data-c="CA">');
    expect(html).toContain('name="zone_CA"');
    // Nothing hidden is required: a hidden required box would block the form.
    expect(html).not.toMatch(/<select[^>]*name="(?:zone_[A-Z]{2}|currency)"[^>]*\brequired/);
    const css = linkedCss(html);
    expect(css).toContain('form:has(#su-country option[value="CA"]:checked) .su-zone[data-c="CA"]');
    expect(css).toContain('form:has(#su-country option:checked:not([value=""])) #su-currency-box { display:block; }');
    // Canada's dollar is on the list or it is not: either way the CSS agrees with the server.
    expect(css.includes('form:has(#su-country option[value="CA"]:checked) #su-currency-box')).toBe(!asksCurrency('CA'));
  });

  it('invite mode: the code first, and a way to ask for one that is not the privacy address', () => {
    const html = signupPage({ locale: 'en', path: '/signup', mode: 'invite', passwordMin: 10, contact: 'privacy@example.test' });
    expect(html).toContain('href="/request"');
    expect(html).not.toContain('privacy@example.test');
  });
});

describe('J5 · the terms have a section on Books', () => {
  it('its two lines are part of what a sign-up agrees to, so the version moved', () => {
    expect(TERMS_KEYS).toContain('legal.terms.books.title');
    expect(TERMS_KEYS).toContain('legal.terms.books.body');
  });
  for (const locale of LOCALES) {
    const l = locale as Locale;
    it(`${l} · drawn under its own heading, before the fees`, () => {
      const html = read(renderLegalTerms(l, null));
      const at = html.indexOf(`<h2 id="books">${esc(t(l, 'legal.terms.books.title'))}</h2>`);
      expect(at).toBeGreaterThan(0);
      expect(html.indexOf(esc(t(l, 'legal.terms.books.body')))).toBeGreaterThan(at);
      expect(at).toBeLessThan(html.indexOf(`<h2>${esc(t(l, 'legal.terms.fees.title'))}</h2>`));
      // the heading is the name the app gives the area
      expect(t(l, 'legal.terms.books.title')).toBe(t(l, 'nav.books'));
    });
  }
  it('en · prepared for the owner to check, never filed, not advice', () => {
    const body = t('en', 'legal.terms.books.body');
    expect(body).toContain('never files anything');
    expect(body).toContain('nothing in Nomi is tax, legal or accounting advice');
    expect(body).toContain('check every figure');
  });
});

describe('J5 · the privacy and deletion pages use today\'s names', () => {
  for (const locale of LOCALES) {
    const l = locale as Locale;
    it(`${l} · Copilot, Team and Your data, never the advisor or "Who works here"`, () => {
      // the words a reader sees (an anchor may keep its old id, so links to it still land)
      const words = (html: string) => read(html).replace(/<[^>]*>/g, ' ');
      const privacy = words(renderPrivacy(l, null, facts));
      const deletion = words(renderDataDeletion(l, null));
      expect(privacy).toContain('Copilot');
      expect(privacy).toContain(t(l, 'settingsArea.team'));
      expect(privacy).toContain(t(l, 'settingsArea.data'));
      expect(privacy).not.toContain(t(l, 'people.title'));
      const old = ({ en: /\badvisor/i, zh: /顾问/, ar: /مستشار/, es: /Asesoría/, fr: /Conseil/ } as const)[l];
      expect(privacy).not.toMatch(old);
      expect(deletion).not.toMatch(old);
      expect(words(renderLegalTerms(l, null))).not.toMatch(old);
    });
  }
});
