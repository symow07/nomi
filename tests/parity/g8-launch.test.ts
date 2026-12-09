import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { renderSite, renderSitePage } from '../../src/api/site/site.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';

/**
 * G8 — the site says what the first group is (invitation, drafts until
 * earned, read and helped by us) and nothing about a price (rule 12); the
 * go-live and acceptance docs exist and name the tools.
 */
describe('G8 · the site, for the first group (V9: English, one page for every visitor)', () => {
  it('by invitation: the button opens the request, says when it is answered, and every workspace starts with everything waiting', () => {
    const v = (locale: (typeof LOCALES)[number]) => ({ locale, path: '/' as const, contact: 'hello@example.test', signIn: 'https://app.example.test/login', noindex: false });
    const html = renderSite(v('en'));
    expect(html).toContain('href="/request">Request access</a>');
    // Since the site became pages (2026-12-04), the setting is on "You decide" and how to start on Pricing.
    expect(renderSitePage('control', v('en'))).toContain('Every new workspace starts at the first choice.');
    expect(renderSitePage('pricing', v('en'))).toContain('Request an invitation here. We answer within one working day.');
    for (const locale of LOCALES) {
      expect(renderSite(v(locale)), locale).toBe(html);
      expect(renderSitePage('pricing', v(locale)), locale).toBe(renderSitePage('pricing', v('en')));
    }
  });
});

describe('G8 · the operator\'s documents', () => {
  it('the acceptance test, its checker, and the opening sequence', () => {
    const accept = readFileSync(new URL('../../docs/operations/LAUNCH-ACCEPTANCE.md', import.meta.url), 'utf8');
    expect(accept).toContain('tools/acceptance-check.mjs');
    expect(accept).toContain('under **30 minutes**');
    expect(existsSync(new URL('../../tools/acceptance-check.mjs', import.meta.url))).toBe(true);
    const golive = readFileSync(new URL('../../docs/operations/GO-LIVE.md', import.meta.url), 'utf8');
    for (const s of ['SIGNUP_MODE=invite', 'SIGNUP_CAP=20', 'META_APP_REVIEW=approved', 'docs/operations/LAUNCH-ACCEPTANCE.md', 'tools/ops-flags.mjs']) expect(golive, s).toContain(s);
  });
});
