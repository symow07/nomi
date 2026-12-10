/**
 * The page-by-page critique of 2026-12-09, bundle 1 (rule 150): the pages stop contradicting each other and themselves.
 * Source-level pins: each of these went wrong once without any test noticing.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALIGN_CSS } from '../../src/api/web/alignStyle.js';
import { LIFT_CSS, DOOR_LIFT_CSS } from '../../src/api/web/liftStyle.js';
import { SENDING_PAGES } from '../../src/api/web/sendingStatus.js';
import { t } from '../../src/api/web/say.js';

const src = (p: string): string => readFileSync(p, 'utf8');

describe('UI critique bundle 1 · one truth per fact', () => {
  it('an empty action column is hidden only in a table that has one: no other table loses its last heading', () => {
    expect(ALIGN_CSS).toContain('table:has(td.bk-act):not(:has(td.bk-act > *)) :is(th:last-child, td.bk-act)');
    expect(ALIGN_CSS).not.toMatch(/main table:not\(:has\(td\.bk-act > \*\)\) :is\(th:last-child/);
  });

  // Rule 157: the Assistant overview is gone; Alerts still counts with the one number.
  it('Alerts counts who needs the owner with the one number the rail and Today use', () => {
    for (const p of ['src/api/web/alertsList.ts']) expect(src(p), p).toContain('needsYouCount()');
  });

  it('Going live carries the sending mark beside its answer, and is given the state to draw it from', () => {
    expect(src('src/api/web/factory.ts')).toContain("'factory.ready.answer.live', { name }))} ${sendingMarkHere(locale)}");
    expect(SENDING_PAGES.test('/app/assistant/go-live')).toBe(true);
    expect(SENDING_PAGES.test('/app/assistant/go-live?x=1')).toBe(true);
    expect(SENDING_PAGES.test('/app/assistant')).toBe(false);
  });

  it('Prices ticks no answer the owner has not given', () => {
    const s = src('src/api/web/priceRules.ts');
    expect(s).toContain('required');
    expect(s).toContain('rulePct === null');
  });

  it('"Country and tax" is done only once the accounts are there', () => {
    expect(src('src/api/web/booksSetup.ts')).toContain('s.chart === undefined || s.chart > 0');
  });

  it('a follow-up is said to follow a price, not a quote, in every language', () => {
    for (const l of ['en', 'zh', 'ar', 'es', 'fr'] as const) {
      for (const k of ['followUp.title', 'followUp.intro', 'followUp.enabled', 'followUp.clock', 'followUp.source'] as const) {
        expect(t(l, k), `${l} ${k}`).not.toMatch(/quote|报价|presupuesto|devis|عرض السعر/);
      }
    }
  });
});

describe('UI critique · the lift (rule 151)', () => {
  it('one state mark: every word for a state shares one pill', () => {
    expect(LIFT_CSS).toContain(':is(.pill, .set-need, .ca-wait, .pc-wait, .sa-mark, .sb-st) { display:inline-flex;');
  });

  it('a sentence is not dressed as a pill', () => {
    expect(src('src/api/web/booksInvoices.ts')).not.toMatch(/class="pill warn">\$\{esc\(t\(locale, 'books\.invoice\.noCustomer'/);
    expect(src('src/api/web/booksEntries.ts')).toContain(`<p role="status" class="muted">\${esc(t(locale, 'books.orders.setFirst'))}`);
  });

  it('no fold for a short choice: the Inbox, the Calendar and Customers show their filters, where the browser can', () => {
    expect(LIFT_CSS).toContain('@supports selector(::details-content)');
    for (const fold of ['details.il-filter', 'details.cal-tools:not(.cal-add-own)', 'form.ca-filters details.fbar-more']) expect(LIFT_CSS, fold).toContain(fold);
  });

  it('a settings section is parted by a rule, not boxed: cards are for the Settings menu', () => {
    const sec = LIFT_CSS.split('\n').filter(l => l.includes('section.set-sec') && l.includes('{'));
    expect(sec.length).toBeGreaterThan(0);
    for (const l of sec) expect(l, l).not.toMatch(/box-shadow:var\(--shadow-lift1\)/);
  });

  it('Settings is a board; the door wears the shell\'s field; no capitals for a heading and nothing that moves', () => {
    expect(LIFT_CSS).toContain('ul.sa-index-list { display:grid;');
    expect(DOOR_LIFT_CSS).toContain('var(--color-rail-top)');
    expect(LIFT_CSS + DOOR_LIFT_CSS).not.toMatch(/uppercase|transition|animation/);
  });
});

describe('UI critique · Settings is a window (rule 152)', () => {
  it('the profile pop-up opens Settings, and every settings page carries its way out', () => {
    expect(src('src/api/web/profileMenu.ts')).toContain("row('/app/settings', 'settings', t(locale, 'nav.settings'))");
    expect(src('src/api/web/settingsArea.ts')).toContain('<a class="sa-close" href="/app"');
    expect(LIFT_CSS).toContain('a.navlink.nav-desktop[data-nav="settings"] { display:none; }');
  });

  it('the window is drawn from 1000 px only: a phone keeps the page as the screen', () => {
    const at = LIFT_CSS.indexOf('.owner-shell .layout:has(.navfoot > a[data-nav="settings"][aria-current="page"]) > .content { position:fixed;');
    expect(at).toBeGreaterThan(-1);
    expect(LIFT_CSS.lastIndexOf('@media (min-width:1000px)', at)).toBeGreaterThan(-1);
    expect(LIFT_CSS).toContain('.owner-shell main .sa-close { display:none; }');
    // One theme (the owner, 19:38 UTC): the window is Settings' alone; every search is the one bubble; every form is stacked.
    expect(LIFT_CSS).not.toContain('.layout:has(.settings-area)');
    expect(LIFT_CSS).toContain('.setrow:not(.wk-day):has(> .fr-c > :is(input:not([type=checkbox],[type=radio]), select, textarea, .langs, fieldset.choices))');
    expect(LIFT_CSS).toContain('form.search-form');
    // The owner, 21:31 UTC ("this plus nine thing looks so bad"): the Inbox mark is a dot, its figure not drawn.
    expect(LIFT_CSS).toMatch(/nav\.side \.navcount\.navcount \{[^}]*inline-size:8px; block-size:8px;[^}]*font-size:0;/);
  });

  it('Business profile: languages are chips over their own tick boxes; the menu has no frames', () => {
    expect(LIFT_CSS).toContain('#profile-form .langs .chkbox:has(input:checked)');
    expect(LIFT_CSS).toContain('ul.sa-index-list.sa-index-list > li { border:0;');
  });
});
