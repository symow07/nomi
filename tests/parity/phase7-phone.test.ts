import { describe, it, expect } from 'vitest';
import { shell, esc } from '../../src/api/web/layout.js';
import { withAssistantName } from '../../src/api/web/say.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { linkedCss } from './linked-css.js';

/**
 * PHASE 7 OF THE UI REBUILD (2026-10-02) — THE PHONE. The top nav is one line:
 * no entry breaks in two. "Your assistant" (while it has no name) and "My
 * business" have a shorter phone form, shown only on a phone; on the narrowest
 * phones the five entries come before the small mark. Measured at 360 and 390
 * px in four languages (PROGRESS): every entry one line, nothing wider than
 * the screen. The calendar's half is in calendar-week.test.ts.
 */

const page = (l: (typeof LOCALES)[number]) => shell({ title: 'T', active: 'home', locale: l, path: '/app', bodyHtml: '' });
const nav = (html: string) => html.split('<nav class="side"')[1]?.split('</nav>')[0] ?? '';
const css = linkedCss(page('en')).replace(/\/\*[\s\S]*?\*\//g, '');
/** Every `@media (cond)` block's rules, joined (the phone width has more than one). */
const block = (cond: string): string => {
  const out: string[] = [];
  for (let i = css.indexOf(`@media (${cond})`); i >= 0; i = css.indexOf(`@media (${cond})`, i + 1)) {
    let depth = 0; let j = css.indexOf('{', i);
    const open = j;
    for (; j < css.length; j++) { if (css[j] === '{') depth++; else if (css[j] === '}' && --depth === 0) break; }
    out.push(css.slice(open + 1, j));
  }
  return out.join('\n');
};

describe('phase 7 · the phone nav is one line', () => {
  // THE WARMTH RUN (2026-10-03) — five tiles, icon over word, a fifth of the
  // phone each: Inbox has a phone form where its word does not fit a fifth
  // (ar, es, fr); the assistant's fallback keeps its phone form; nothing else has one.
  // The warmth run's re-audit (cross-new-02, w4-whole-02): ONE name per entry at every width, in every
  // language. Each entry keeps its catalogue label; English fallback is isolated even on a non-English LTR
  // page. Only the waiting count has a phone form (its figure).
  it('one name per entry in every language, with an English isolate exactly when the label is a fallback', () => {
    for (const l of LOCALES) {
      const html = nav(page(l));
      expect(html.match(/nl-short">(?!\d)/g) ?? [], l).toEqual([]);
      expect(html.match(/nl-long">/g) ?? [], l).toEqual([]);
      // Rule 158: the Assistant entry is gone; Customers is the bar's other named entry.
      for (const id of ['inbox', 'customers'] as const) {
        const key = `nav.${id}` as const;
        const label = t(l, key);
        const fallback = l !== 'en' && label === t('en', key);
        const words = fallback ? `<bdi lang="en" dir="ltr">${esc(label)}</bdi>` : esc(label);
        const entries = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
          .filter((m) => m[1]!.includes(`data-nav="${id}"`));
        expect(entries, `${l}/${id}: one entry`).toHaveLength(1);
        const entry = entries[0]![2]!;
        const labels = [...entry.matchAll(/<span class="nl-text">[\s\S]*?<\/span>/g)].map((m) => m[0]);
        expect(labels, `${l}/${id}: exact label markup`).toEqual([`<span class="nl-text">${words}</span>`]);
        expect(entry.replace(/<[^>]*>/g, '').trim(), `${l}/${id}: no second name`).toBe(esc(label));
      }
      expect(t(l, 'nav.short.inbox'), l).toBe(t(l, 'nav.inbox'));
    }
    // Naming the assistant does not replace the navigation's catalogue label.
    const named = withAssistantName('Lily', () => nav(page('fr')));
    expect(named).not.toContain('<span class="nl-text">Lily</span>');
    expect(named).toContain('>Copilot<');
  });

  it('wide: the long label; phone: the short one, every entry on one line; the narrowest: no mark before the entries', () => {
    const phone = block('max-width: 720px');
    expect(phone).toMatch(/nav\.side :is\(a,button\)\.navlink \{[^}]*flex-wrap:nowrap; white-space:nowrap/);
    expect(block('max-width: 379px')).toMatch(/nav\.side \.brand \{ display:none; \}/);
  });
});

describe('Phase 9 (V1-195, inbox-calendar-new-09) · a week or month wider than the phone opens on today', () => {
  it('the one script brings today\'s column into view, and only inside the grid that scrolls', async () => {
    const { LIVE_SCRIPT } = await import('../../src/api/web/liveScript.js');
    expect(LIVE_SCRIPT).toContain("closest('.wk-scroll')");
    expect(LIVE_SCRIPT).toMatch(/box\.scrollWidth <= box\.clientWidth\) return;/);
    expect(LIVE_SCRIPT).toMatch(/toToday\(\);/);
  });
});
