import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loginPage, signupPage, setPasswordPage, errorPage, esc, inviteMailto, gapAfter, FACE_CSS } from '../../src/api/web/layout.js';
import { renderSite, SITE_CSS } from '../../src/api/site/site.js';
import { renderPrivacy, renderDataDeletion, renderLegalTerms } from '../../src/api/web/legal.js';
import { notFoundPage } from '../../src/api/web/proof.js';
import { DEFAULT_PROCESSOR, HOSTING } from '../../src/core/legal/processors.js';
import { initialOf, tintOf } from '../../src/api/web/faces.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { t, type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { linkedCss } from './linked-css.js';

/**
 * The fix wave (2026-10-03) — the public pages against the re-audit's list
 * (docs/UI-AUDIT.md §2, w4-public-03 to -14). Each block names the finding it
 * holds; each assertion fails on the pages as they were at 8482b10.
 */

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');
const site = (l: Locale) => renderSite({ locale: l, path: '/', contact: 'hello@example.test', signIn: '/login', noindex: false });
const rule = (css: string, selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at) + 1);
};

/* Homepage V9 (2026-12-03) replaced the site these findings were about (its example card, its buttons, its cards, its
   prepared mail): tests/parity/site.test.ts holds the page now. The door's and sign-up's halves stay below. */

describe('w4-public-04 · a field, a list and a button have a control\'s corner, not a card\'s', () => {
  it('on the door', () => {
    const css = linkedCss(loginPage({ locale: 'en', path: '/login' }));
    for (const sel of ['input', 'button', 'select']) {
      const r = css.match(new RegExp(`\\n  ${sel} \\{[^}]*\\}`))?.[0] ?? '';
      expect(r, sel).toContain('border-radius:var(--radius-control)');
      expect(r, sel).not.toContain('--radius-card');
    }
  });
});

describe('w4-public-05, -06 · no space after a full-width stop or question mark', () => {
  it('the rule: none after 。？！：, one after anything else', () => {
    for (const s of ['已经有工作台？', '在发给你的邀请链接里。', '我们的地址：', '好！']) expect(gapAfter(s), s).toBe('');
    for (const s of ['Already have a workspace?', 'لديك مساحة عمل بالفعل؟', 'Vous avez déjà un espace de travail ?']) expect(gapAfter(s), s).toBe(' ');
  });
  it('zh: the sign-up hint; en keeps its space', () => {
    const ask = (l: Locale) => esc(t(l, 'signup.inviteAsk', { email: '\u0000' })).split('\u0000')[0]!;
    const hint = (l: Locale) => signupPage({ locale: l, path: '/signup', mode: 'invite', passwordMin: 10, contact: 'hello@example.test' });
    expect(hint('zh')).toContain(`${esc(t('zh', 'signup.inviteHint'))}${ask('zh')}`);
    expect(hint('en')).toContain(`${esc(t('en', 'signup.inviteHint'))} ${ask('en')}`);
  });
});

describe('w4-public-10 · the door\'s heading leaves no word alone', () => {
  it('balanced, in the door\'s sheet', () => {
    expect(linkedCss(loginPage({ locale: 'es', path: '/login?with=code', withCode: true }))).toContain('.login h1 { text-wrap:balance; text-align:center; margin-bottom:var(--space-24); }');
  });
});

describe('w4-public-11 · ar: the access code card says «الدخول» once', () => {
  it('the heading, the label, the lead and the door to it call the code رمز الوصول', () => {
    expect(t('ar', 'login.code.title')).toBe('تسجيل الدخول برمز الوصول');
    expect(t('ar', 'login.code.title').match(/الدخول/g)?.length).toBe(1);
    expect(t('ar', 'login.passwordLabel')).toBe('رمز الوصول');
    expect(t('ar', 'login.code.lead')).not.toContain('رمز الدخول');
    expect(t('ar', 'login.code.lead')).toContain('رمز الوصول');
    expect(t('ar', 'login.codeToggle')).toBe('لديّ رمز وصول');
  });
});

describe('w4-public-12 · ar: no «لـ» left before a Latin name', () => {
  it('the not-found door\'s link to the site', () => {
    expect(t('ar', 'error.toSite')).toBe('الانتقال إلى صفحة Nomi الرئيسية');
    expect(t('ar', 'error.toSite')).not.toMatch(/لـ\s*[A-Za-z]/);
    expect(errorPage({ locale: 'ar', path: '/x', kind: 'notfound' })).toContain(esc(t('ar', 'error.toSite')));
  });
});

describe('w4-public-13 · sign-up asks for an invitation with the same prepared mail as the site', () => {
  it('the same subject and questions, in every locale', () => {
    for (const l of LOCALES) {
      const href = `href="${esc(inviteMailto(l, 'hello@example.test'))}"`;
      expect(href, l).toContain('?subject=');
      expect(href, l).toContain('&amp;body=');
      expect(signupPage({ locale: l, path: '/signup', mode: 'invite', passwordMin: 10, contact: 'hello@example.test' }), l).toContain(href);
    }
  });
});

describe('w4-public-14 · every public tab says the page first, then Nomi; the home page is Nomi itself', () => {
  const title = (html: string) => /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
  it('the doors, the policies and the dead links, in every locale', () => {
    const facts = { processor: DEFAULT_PROCESSOR, hosting: HOSTING };
    for (const l of LOCALES) {
      const pages: Record<string, string> = {
        login: loginPage({ locale: l, path: '/login' }),
        code: loginPage({ locale: l, path: '/login?with=code', withCode: true }),
        signup: signupPage({ locale: l, path: '/signup', mode: 'open', passwordMin: 10 }),
        setpw: setPasswordPage({ locale: l, path: '/login/set-password', passwordMin: 10, passwordMax: 200, link: null }),
        notFound: errorPage({ locale: l, path: '/x', kind: 'notfound' }),
        privacy: renderPrivacy(l, null, facts),
        deletion: renderDataDeletion(l, null),
        terms: renderLegalTerms(l, null),
        unsubscribeBad: notFoundPage(l, 'unsubscribe'),
        proofBad: notFoundPage(l, 'proof'),
      };
      for (const [name, html] of Object.entries(pages)) {
        expect(title(html), `${l} ${name}`).toMatch(/^.+ · Nomi$/);
        expect(title(html), `${l} ${name}`).not.toMatch(/^Nomi ·/);
      }
      // The site's front page is Nomi's own: its name, then what it is (V9: English, whatever the visitor's language).
      expect(title(site(l)), l).toMatch(/^Nomi\. /);
    }
  });
});
