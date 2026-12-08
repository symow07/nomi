import { describe, it, expect } from 'vitest';
import { validateSignup } from '../../src/core/owner/signup.js';
import { TERMS_KEYS } from '../../src/core/legal/terms.js';
import { renderLegalTerms } from '../../src/api/web/legal.js';
import { signupPage, esc } from '../../src/api/web/layout.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * AGE (docs/PRE-LAUNCH.md item 1, 2026-10-08; jury fix J1, 2026-12-07) — sign-up asks for one tick, "I am 18 or
 * older", and refuses the sign-up by name without it: the terms are agreed for a business, and every child under
 * COPPA's thirteen is kept out with them. The number asked before was personal data with no reason given
 * (SELLER-16, STRAT-29). Only that it was ticked is kept. Over Postgres: tests/integration/g1-signup.test.ts.
 */

const good = {
  factory: 'Oud House', name: '', email: 'rana@oud.example', password: 'correct horse battery', invite: '',
  kind: 'retail', sells: '', country: 'AE', website: '', teamSize: '', channels: [], terms: 'on', adult: 'on',
};
const opts = { mode: 'open' as const, passwordMin: 10, passwordMax: 200 };
/** A page as read: Arabic pages set each figure apart with direction isolates, which the words themselves lack. */
const read = (html: string) => html.replace(/[\u2066-\u2069]/g, '');
const problemOf = (adult: string) => {
  const v = validateSignup({ ...good, adult }, opts);
  return v.ok ? null : v.problems.adult ?? null;
};

describe('AGE · "I am 18 or older" at sign-up', () => {
  it('the youngest who may sign a business up is 18, and the tick says so in every language', () => {
    for (const l of LOCALES) expect(t(l, 'signup.adult'), l).toContain('18');
  });

  it('only a ticked box passes; anything else is refused by name', () => {
    expect(problemOf('on')).toBeNull();
    for (const a of ['', 'off', 'yes', '34', 'true']) expect(problemOf(a), a).toBe('adult_missing');
  });

  for (const locale of LOCALES) {
    const l = locale as Locale;
    it(`${l} · the form asks it as one labelled tick that names the age, never a number`, () => {
      const form = read(signupPage({ locale: l, path: '/signup', mode: 'open', passwordMin: 10 }));
      expect(form).toMatch(/<input id="su-adult" type="checkbox" name="adult" required/);
      expect(form).toContain(esc(t(l, 'signup.adult')));
      expect(t(l, 'signup.adult')).toContain('18');
      expect(form).not.toContain('name="age"');
      // a form sent back for another reason keeps the tick
      expect(signupPage({ locale: l, path: '/signup', mode: 'open', passwordMin: 10, values: { adult: true } }))
        .toMatch(/name="adult" required checked/);
    });

    it(`${l} · refused without it: the sentence under the box, and the form to tick it`, () => {
      const page = read(signupPage({ locale: l, path: '/signup', mode: 'open', passwordMin: 10, problems: { adult: t(l, 'signup.problem.adult_missing') } }));
      expect(page).toContain(`id="su-adult-err" role="alert">${esc(t(l, 'signup.problem.adult_missing'))}</div>`);
      expect(page).toContain('action="/signup"');
    });

    it(`${l} · the terms say it, first of what the business undertakes`, () => {
      const terms = read(renderLegalTerms(l, null));
      expect(terms).toContain(esc(t(l, 'legal.terms.yours.you0')));
      expect(terms.indexOf(esc(t(l, 'legal.terms.yours.you0')))).toBeLessThan(terms.indexOf(esc(t(l, 'legal.terms.yours.you1'))));
    });
  }

  it('the terms\' version moved with the words: the new line is one of the keys it is digested from', () => {
    expect(TERMS_KEYS).toContain('legal.terms.yours.you0');
  });
});
