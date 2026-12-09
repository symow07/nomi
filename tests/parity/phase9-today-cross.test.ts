import { describe, it, expect } from 'vitest';
import { webAppSource } from '../web-app-source.js';
import * as show from '../../src/api/web/values.js';
import { withWorkspace, type RequestScope } from '../../src/api/web/say.js';
import { formatMoney } from '../../src/core/owner/i18n/format.js';
import { setupFrom } from '../../src/db/setup.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { type MessageKey } from '../../src/core/owner/i18n/messages.js';
import { shell, notFoundInside, esc, BACK_TO } from '../../src/api/web/layout.js';
import { linkedCss } from './linked-css.js';
import { renderInsights } from '../../src/api/web/insights.js';
import { STEP_LINK } from '../../src/api/web/onboarding.js';
import { renderPilotTechnical } from '../../src/api/web/pilot.js';
import { renderReady } from '../../src/api/web/ready.js';
import { checklistFor } from '../../src/db/practiceChecklist.js';
import { readFileSync } from 'node:fs';
import { BACK, GO } from '../../src/api/web/icons.js';
import { moneyOf } from '../../src/core/types/money.js';

/**
 * PHASE 9 — the whole product, Today, Getting started, Before going live,
 * Ready, the machine room and Setup: the today-cross list, each finding
 * checked again on the page it was seen on.
 */

const strip = (s: string): string => s.replace(/[\u2066-\u2069]/g, '');
export const scopeOf = (over: Partial<RequestScope> = {}): RequestScope => ({
  name: null, several: false, outreach: false,
  setup: setupFrom({ profile: false, products: true, name: false, channels: true, first_success: true }),
  business: '义乌宏发日用品厂 (demo)', needsYou: 2, zone: 'Asia/Shanghai', country: 'CN', ...over,
});
const inCountry = <T>(country: string | null, fn: () => T): T => withWorkspace(scopeOf({ country }), fn);

describe('Phase 9 · an amount is written the reader\'s way in the workspace\'s country (V1-009, V1-404)', () => {
  const usd = moneyOf('1.05', 'USD');
  const big = moneyOf('1234.05', 'USD');
  it('Spanish in Mexico writes 1.05, in Spain 1,05 — the sign stays the product\'s own', () => {
    expect(inCountry('MX', () => show.money('es', usd))).toBe('$1.05');
    expect(inCountry('ES', () => show.money('es', usd))).toBe('1,05\u00a0$');
    expect(inCountry('AR', () => show.money('es', big))).toBe('$1.234,05');
  });
  it('French writes the comma and the sign after; English and Chinese as before; Arabic as the native reader confirmed', () => {
    expect(inCountry('FR', () => show.money('fr', big)).replace(/\u202f/g, ' ')).toBe('1 234,05\u00a0$');
    expect(inCountry('CA', () => show.money('fr', usd))).toBe('1,05\u00a0$');
    for (const c of ['US', 'CN', 'GB', 'AE', 'MX']) {
      expect(inCountry(c, () => show.money('en', big)), c).toBe('$1,234.05');
      expect(inCountry(c, () => show.money('zh', big)), c).toBe('$1,234.05');
      expect(strip(inCountry(c, () => show.money('ar', big))), c).toBe(strip(show.money('ar', big)));
    }
    expect(inCountry('CN', () => show.money('zh', moneyOf('12', 'CNY')))).toBe('￥12.00');
  });
  it('the products list\'s figures (V1-009) and My business\'s range (V1-404) go through it', () => {
    const range = inCountry('ES', () => t('es', 'factory.promise.floorRange',
      { low: show.money('es', moneyOf('0.3', 'USD')), high: show.money('es', moneyOf('2.4', 'USD')), name: 'Lily' }));
    expect(range).toContain('0,30\u00a0$');
    expect(range).toContain('2,40\u00a0$');
    expect(range).not.toMatch(/\$\d/);
  });
  it('outside a workspace, or with no country on record, an amount is written as it always was; the send path\'s formatter never changes', () => {
    // The warmth run, phase 9 (w4-products-knowledge-08) — except Spanish and French with no country on record,
    // which write their own way ("1,05 $"): "2,000" is two to a French reader.
    for (const l of LOCALES) if (l !== 'es' && l !== 'fr') expect(inCountry(null, () => show.money(l, usd)), l).toBe(show.money(l, usd));
    expect(inCountry(null, () => show.money('es', usd))).toBe(`1,05\u00a0$`);
    expect(inCountry(null, () => show.money('fr', usd))).toBe(`1,05\u00a0$`);
    expect(show.money('es', usd)).toBe('$1.05');
    expect(inCountry('ES', () => formatMoney(usd))).toBe('$1.05');
  });
  it('V1-404 (the fix wave) · a workspace with no country on record: Spanish and French in their language\'s own form; the others as before', () => {
    expect(inCountry(null, () => show.money('es', usd))).toBe('1,05\u00a0$');
    expect(inCountry(null, () => show.money('fr', usd))).toBe('1,05\u00a0$');
    for (const l of ['en', 'zh', 'ar'] as const) expect(inCountry(null, () => show.money(l, usd)), l).toBe(show.money(l, usd));
    const range = inCountry(null, () => t('es', 'factory.promise.floorRange',
      { low: show.money('es', moneyOf('0.3', 'USD')), high: show.money('es', moneyOf('2.4', 'USD')), name: 'Lily' }));
    expect(range).not.toMatch(/\$\d/);
    expect(range).toContain('0,30\u00a0$');
  });
});

// ── fixtures ────────────────────────────────────────────────────────────────
const inScope = <T>(fn: () => T, over: Partial<RequestScope> = {}): T => withWorkspace(scopeOf(over), fn);
const page = (l: Locale, path: string, body: string): string =>
  inScope(() => shell({ title: 'T', active: 'home', locale: l, path, bodyHtml: body }));
const css = linkedCss(page('en', '/app', ''));
const bare = (h: string): string => h.replace(/[\u2066-\u2069]/g, '');
const navOf = (h: string): string => h.slice(h.indexOf('<nav class="side"'), h.indexOf('</nav>'));
const readyView = (named: boolean, connected: boolean, earned: boolean) =>
  ({ items: checklistFor('catalogue'), seen: new Set(['quoted'] as const), named, connected, earned });

// ── the whole product ───────────────────────────────────────────────────────
describe('Phase 9 · the shell', () => {
  it('V1-014, V1-098 · on a phone "Inbox" carries the count the rail\'s list carries, said in words to a screen reader', () => {
    for (const l of LOCALES) {
      const nav = navOf(page(l, '/app', ''));
      const entry = nav.slice(nav.indexOf('href="/app/inbox" class="navlink'), nav.indexOf('</a>', nav.indexOf('href="/app/inbox" class="navlink')));
      expect(entry, l).toContain('<span class="navcount" aria-hidden="true">');
      expect(bare(entry), l).toContain(`aria-label="${esc(t(l, 'nav.inbox'))}, ${esc(bare(t(l, `nav.needsYou.${new Intl.PluralRules(l).select(2)}` as MessageKey, { n: 2 })))}"`);
    }
    expect(css).toMatch(/@media \(max-width: 720px\)[\s\S]*nav\.side \{ gap:0; \}/);
  });
  it('V1-099 · a Chinese business name breaks at its space in the rail, not inside a word', () => {
    expect(css).toContain('.brand .brandname bdi { word-break:keep-all; }');
    expect(css).toContain('.brand .brandname { flex:1 1 0; max-width:100%; overflow-wrap:break-word; }');
    expect(css).toContain('.brand { flex-wrap:wrap; }');
  });
  it('V1-105 · on a phone every page says whose workspace it is', () => {
    for (const path of ['/app', '/app/settings', '/app/guide', '/app/assistant/go-live', '/app/settings/channels/technical', '/app/ready'])
      expect(page('zh', path, '<h1 class="page">x</h1>'), path).toContain('<p class="business-name"><bdi>义乌宏发日用品厂 (demo)</bdi></p>');
  });
  // THE WARMTH RUN (2026-10-03) — on a phone the five entries are five tiles,
  // icon over word, a fifth of the screen each: an entry whose word does not
  // fit a fifth (Arabic's, Spanish's and French's Inbox) has its phone form;
  // every other entry keeps one name at every width.
  it('cross-new-02, today-onboarding-new-06 · an entry has one name at every width, unless its word cannot fit a fifth of a phone', () => {
    for (const l of ['en', 'zh', 'ar', 'es'] as const) {
      const nav = navOf(page(l, '/app', ''));
      // (a figure is the waiting count's phone form, not a name)
      const shorts = [...nav.matchAll(/<span class="nl-short">([^<]*)<\/span>/g)].map((m) => m[1]).filter((s) => !/\d/.test(s ?? ''));
      expect(shorts, l).toEqual(t(l, 'nav.short.inbox') === t(l, 'nav.inbox') ? [] : [t(l, 'nav.short.inbox')]);
      expect(nav, l).toContain(`>${t(l, 'nav.settings')}<`);
    }
  });
  it('V1-012, V1-110, V1-151 · a page reached from a hub that drew no way back gets one, to its hub; one that drew its own keeps it alone', () => {
    // THE WARMTH RUN — Setup is a row of Settings (phase 1); phase 7: How you
    // sell's pages lead back to its menu, the products and the channels to the
    // rows of My business that open them.
    // The navigation block (2026-11-25): a page that is its area's own entry draws no way back — the section sidebar
    // is the way — so only a page listed nowhere itself keeps one.
    const cases: [string, string, MessageKey][] = [
      ['/app/settings/channels/technical','/app/settings/channels','settingsArea.channels'],
      ['/app/onboarding/practice','/app/assistant/practice','assistantArea.practice'],
      ['/app/onboarding/activity','/app/results','nav.reports'],
      // Rule 104: a person's Ask Nomi history left the Settings menu; it is reached from Ask Nomi, and leads back to it.
      ['/app/settings/personal/advisor-history','/app/assistant/ask','assistantArea.ask'],
    ];
    const entries = ['/app/settings/business/hours','/app/assistant/words','/app/assistant/permissions','/app/settings/team','/app/settings/business/profile','/app/assistant/knowledge','/app/replies','/app/labels','/app/surveys','/app/guide'];
    for (const path of entries) {
      const h = page('en', path, '<h1 class="page">x</h1>');
      expect(h.slice(h.indexOf('<main'), h.indexOf('</main>')), path).not.toContain('class="back"');
      expect(h, path).toMatch(/<aside class="sect"[\s\S]*aria-current="page"[\s\S]*<\/aside>/);
    }
    for (const l of LOCALES) for (const [path, href, key] of cases) {
      const main = (h: string) => h.slice(h.indexOf('<main'), h.indexOf('</main>'));
      const m = main(page(l, path, '<h1 class="page">x</h1>'));
      expect(m, `${l} ${path}`).toContain(`<a class="back" href="${href}">${BACK}${esc(inScope(() => t(l, key)))}</a><h1 class="page">`);
      expect(main(page(l, path, `<a class="back" href="/x">x</a><h1 class="page">x</h1>`)).match(/class="back"/g), path).toHaveLength(1);
    }
    expect(Object.keys(BACK_TO)).toHaveLength(cases.length);
    // Products is a primary area; its own record renderer supplies the return to the list.
    expect(page('en', '/app/products', '<h1 class="page">x</h1>')).not.toContain('class="back"');
    expect(page('en', '/app/products/abc', '<h1 class="page">x</h1>')).not.toContain('class="back"');
  });
  it('missed-19, missed-21 · a heading that wraps leaves no word alone; nor does a paragraph or a list line', () => {
    expect(css).toContain('h1.page, main h2, main h3 { text-wrap:balance; }');
    expect(css).toContain('main p, main li { text-wrap:pretty; }');
  });
  it('cross-new-03 · a field sent back is marked by its edge on every form — the calendar\'s add form too', () => {
    expect(css).toContain('main input[aria-invalid="true"], main textarea[aria-invalid="true"], main select[aria-invalid="true"] { border-color:var(--color-warn); }');
    const cal = readFileSync(new URL('../../src/api/web/calendar.ts', import.meta.url), 'utf8');
    for (const f of ['title', 'day', 'from', 'to']) expect(cal).toContain(`keptInvalid(kept, '${f}'`);
  });
  it('cross-new-04 · the ask-first dialog keeps Cancel on the going-ahead button\'s row; a long word wraps inside its button', () => {
    expect(css).toContain('.ask-acts { display:flex; gap:var(--space-8); flex-wrap:nowrap; align-items:stretch; }');
    expect(css).toContain('.ask-acts [data-ask-yes] { flex:1 1 auto; }');
    expect(css).toContain('.ask-acts [data-ask-no] { flex:none; }');
  });
  it('V1-158–V1-162 · a mistyped /app address, signed in: the workspace\'s shell and tab, a door with its chevron, no door-page tagline or footer', () => {
    for (const l of LOCALES) {
      const h = page(l, '/app/nope', notFoundInside(l));
      expect(h, l).toContain('<nav class="side"');
      expect(h, l).toContain(`<title>${esc(t(l, 'error.notfound.title'))} · 义乌宏发日用品厂 (demo)</title>`);
      expect(h, l).toContain(`<a class="deeper" href="/app">${esc(t(l, 'error.today'))}${GO}</a>`);
      expect(h, l).toContain('action="/app/search"');
      expect(h, l).not.toContain(esc(t(l, 'login.brandTagline')));
      expect(h, l).not.toContain('<nav class="foot" aria-label="Nomi">');   // the door's foot (since the public batch, three doors)
      expect(h, l).not.toContain('class="langsw"');
    }
    expect(webAppSource()).toContain('bodyHtml: notFoundInside(locale),');
  });
});

// ── Today ───────────────────────────────────────────────────────────────────
describe('Phase 9 · Today', () => {
  it('V1-091 · the door to Results is named as the page is', () => {
    for (const l of LOCALES) expect(t(l, 'today.results.link'), l).toBe(t(l, 'analytics.title'));
  });
  it('V1-094, V1-101 · on a phone a line\'s door goes under its sentence; the sentence avoids a lone last word', () => {
    expect(css).toMatch(/@media \(max-width: 560px\) \{\s*\.today-worth \.row \{ flex-direction:column; align-items:flex-start; gap:0; \}/);
    expect(css).toMatch(/\.today-worth \.grow \{ text-wrap:pretty;[^}]*\}/);
    // V1-101 — the Arabic month line (rewritten in #206) no longer ends on "هذا الشهر".
    expect(t('ar', 'insight.monthChange.inquiries.down')).not.toMatch(/الشهر\.$/);
  });
  it('V1-096 · a figure and its measure word stay on one line in Chinese', () => {
    const line = t('zh', 'insight.monthChange.inquiries.down', { days: 9, from: 82, to: 38 });
    expect(line).toContain('82\u00a0个');
    expect(line).toContain('38\u00a0个');
    expect(line).not.toMatch(/\d [个次单天]/);
  });
  it('V1-103 · a Latin name is set off with spaces in Chinese, a Chinese one runs on', () => {
    expect(t('zh', 'insight.quotedNoReply', { buyer: 'Omar Haddad' })).toBe('告诉 Omar Haddad 价格之后，对方就没再回话了。');
    expect(t('zh', 'insight.quotedNoReply', { buyer: '陈莉' })).toBe('告诉陈莉价格之后，对方就没再回话了。');
    const h = inScope(() => renderInsights({ insights: [{ key: 'insight.quotedNoReply', params: { buyer: 'Omar Haddad' }, action: { kind: 'follow_up', href: '/app/inbox/c-2', buyer: 'Omar Haddad' } }], monthChange: null }, 'zh', { bare: true }));
    expect(h).toContain('告诉 Omar Haddad 价格之后');
  });
  it('today-onboarding-new-07 · Arabic "follow up" is not the dialog\'s "continue"', () => {
    expect(t('ar', 'insight.action.follow_up')).not.toBe(t('ar', 'common.goAhead'));
  });
  // The warmth run: "Inbox (rename from 'Customer list')", with its shape.
  it('V1-097 · the rail\'s list entry is Inbox, the page it opens, with no heading repeating it', () => {
    expect(t('en', 'nav.conversations')).toBe('Inbox');
    for (const l of LOCALES) {
      const nav = navOf(page(l, '/app/inbox', ''));
      expect(nav, l).not.toContain('navhead');
      expect(nav, l).toContain(`>${esc(t(l, 'nav.conversations'))}<`);
      expect(t(l, 'nav.conversations'), l).not.toBe(t(l, 'pane.label'));
    }
  });
});

// ── Getting started ────────────────────────────────────────────────────────
describe('Phase 9 · Getting started', () => {
  it('V1-108 · each step has one name: the task on the guide and Today, the item in the checklists, and the two say the same thing', () => {
    // Per step and language, the words the task and the checklist's item share.
    const SHARED: Record<Locale, Record<'profile' | 'products' | 'name' | 'channels', string>> = {
      en: { profile: 'business profile', products: 'products', name: 'the name customers see', channels: 'where customers reach you' },
      zh: { profile: '商家资料', products: '产品和价格', name: '客户看到的名字', channels: '找你' },
      ar: { profile: 'ملف النشاط', products: 'المنتجات والأسعار', name: 'الاسم الذي يراه العملاء', channels: 'يصل إليك' },
      es: { profile: 'perfil del negocio', products: 'productos y precios', name: 'el nombre que ven tus clientes', channels: 'te escriben tus clientes' },
      fr: { profile: 'profil de l’activité', products: 'produits et prix', name: 'le nom que voient vos clients', channels: 'où vos clients vous écrivent' },
    };
    const ITEM = { profile: 'pilot.item.profile', products: 'pilot.item.products', name: 'pilot.attest.assistant_named', channels: 'pilot.item.channel' } as const;
    for (const l of LOCALES) for (const step of ['profile', 'products', 'name', 'channels'] as const) {
      const shared = SHARED[l][step].toLocaleLowerCase();
      expect(t(l, `factory.next.${step}` as MessageKey).toLocaleLowerCase(), `${l} ${step} task`).toContain(shared);
      expect(t(l, ITEM[step]).toLocaleLowerCase(), `${l} ${step} item`).toContain(shared);
    }
    for (const l of LOCALES) {
      // Ready names them as the checklists do; Setup's row is the page Where customers reach you.
      const ready = renderReady(readyView(false, false, false), l);
      expect(ready, l).toContain(esc(t(l, 'pilot.attest.assistant_named')));
      expect(ready, l).toContain(esc(t(l, 'nav.channels')));
      expect(t(l, 'pilot.item.channel'), l).toBe(t(l, 'nav.channels').replace(/^./, (c) => c));
    }
  });
  it('V1-111 · the captions name the way there from the nav', () => {
    for (const l of LOCALES) {
      expect(t(l, 'guide.products.cap.1'), l).toContain(t(l, 'nav.factory'));
      expect(t(l, 'guide.name.cap.1'), l).toContain(t(l, 'nav.settings'));
      expect(t(l, 'guide.channels.cap.1'), l).toContain(t(l, 'nav.settings'));
      expect(t(l, 'guide.profile.cap.1'), l).toContain(t(l, 'nav.settings'));
    }
  });
  it('V1-113 · until the name is confirmed every reply waits — nothing is promised after', () => {
    expect(t('en', 'guide.name.cap.3')).toBe('Confirm it. Until you do, every reply waits for your OK.');
    for (const l of LOCALES) expect(t(l, 'guide.name.cap.3'), l).not.toMatch(/Nothing is sent without|没有你的同意什么都不会发出|no se envía nada sin/);
  });
  it('V1-115, V1-116, extra-guide-css · one .guide rule — the cards start at the heading\'s edge — and a gap before what follows the steps', () => {
    const rules = [...css.matchAll(/(?<![\w-])\.guide \{([^}]*)\}/g)].map((m) => m[1]!);
    expect(rules).toHaveLength(1);
    expect(rules[0]).toContain('padding:0;');
    expect(rules[0]).toContain('margin:var(--space-16) 0 var(--space-32);');
    expect(css).not.toContain('line-height:2;');
    expect(css).not.toMatch(/\.guide li \{/);
  });
  it('today-onboarding-new-10 · Spanish writes vídeo one way on the page', () => {
    expect(t('es', 'guide.lede')).toContain('vídeo');
    expect(t('es', 'guide.lede')).not.toMatch(/\bvideo\b/);
    expect(t('es', 'guide.length', { length: '20 s' })).toMatch(/^Vídeo/);
  });
});

// ── Before going live ───────────────────────────────────────────────────────
describe('Phase 9 · Before going live', () => {
  it('V1-126 · the two counts of corrections say what each counts', () => {
    for (const l of LOCALES) expect(t(l, 'ops.activity.corrections'), l).not.toBe(t(l, 'knowledge.report.corrected'));
    expect(t('en', 'ops.activity.corrections')).toBe('Drafts you changed before sending');
  });
  it('V1-132, V1-137 · the name in the box is a suggestion; the page to change it later is named as it is', () => {
    for (const l of LOCALES) {
      // D2 (jury fix) — no page is named in the line (a retired one was); the name's page is a door elsewhere.
      expect(t(l, 'pilot.assistant.hint'), l).not.toContain(t(l, 'people.title'));
      expect(t(l, 'pilot.assistant.hint'), l).not.toMatch(/team page|团队页面|صفحة الفريق|página del equipo|page de l’équipe/);
    }
    expect(t('en', 'pilot.assistant.hint')).toContain('Keep the one in the box or write your own');
  });
  it('V1-136 · Arabic joins لـ to the assistant\'s Arabic name', () => {
    const s = inScope(() => t('ar', 'runbook.after.promotion'));
    expect(s).toContain('لمساعدك');
    expect(s).not.toContain('لـ مساعدك');
  });
  it('V1-138 · Chinese says 开启 (turn on), not 打开 (open)', () => {
    expect(t('zh', 'pilot.blocker.claims')).toContain('开启');
    expect(t('zh', 'pilot.blocker.claims')).not.toContain('打开');
  });
});

// ── The machine room ────────────────────────────────────────────────────────
describe('Phase 9 · Technical details', () => {
  it('V1-141 · the tab is named by the page\'s heading', () => {
    const h = page('en', '/app/settings/channels/technical', inScope(() => renderPilotTechnical('en')));
    expect(h).toContain(`<title>${t('en', 'pilot.technical.title')} · 义乌宏发日用品厂 (demo)</title>`);
  });
  it('V1-143 · an Arabic value is in the page\'s face, at its labels\' size', () => {
    expect(css).toContain(':lang(ar) .rbrow .mono { font-family:inherit; font-size:var(--font-size-small); line-height:inherit; }');
  });
  it('V1-144 · the safety checks say what was checked', () => {
    expect(t('en', 'runbook.engine.ok', { n: 13 })).toContain('lowest price you set');
    for (const l of LOCALES) expect(t(l, 'runbook.engine.ok', { n: 13 }).length, l).toBeGreaterThan(60);
  });
  it('today-onboarding-missed-18 · the re-opening limit in plain words, and whose it is to ask for', () => {
    for (const l of LOCALES) expect(t(l, 'meta.template.none'), l).toContain('Nomi');
    expect(t('en', 'meta.template.none')).not.toContain('cannot be re-opened');
  });
});

// ── Ready for customers ─────────────────────────────────────────────────────
describe('Phase 9 · Ready for customers', () => {
  it('V1-147 · each thing that must be in place is named positively, its state in words beside the mark', () => {
    for (const l of LOCALES) {
      const h = bare(renderReady(readyView(false, true, false), l));
      expect(h, l).toContain(`<span class="lbl">${esc(t(l, 'pilot.attest.assistant_named'))}</span>\n      <span class="rd-state">${esc(t(l, 'ready.name.todo'))}</span>`);
      expect(h, l).toContain(`<span class="rd-state">${esc(t(l, 'ready.channel.done'))}</span>`);
    }
    expect(t('en', 'ready.name.todo')).toBe('Not confirmed yet');
  });
  it('V1-148 · the intro says plainly that a thing seen once stays ticked', () => {
    expect(t('en', 'ready.intro')).toContain('it stays ticked');
    for (const l of LOCALES) expect(t(l, 'ready.intro'), l).not.toMatch(/Seen once is seen|Lo visto una vez cuenta como visto|يبقى مشاهدًا|看过一次就算看过|c’est vu/);
  });
  it('V1-150 · each open item has its own door — the step\'s own words', () => {
    const h = renderReady(readyView(false, false, false), 'en');
    expect(h).toContain(`<a class="deeper" href="${STEP_LINK.name}">${esc(t('en', 'factory.next.name'))}`);
    expect(h).toContain(`<a class="deeper" href="${STEP_LINK.channels}">${esc(t('en', 'factory.next.channels'))}`);
    expect(h).toContain(`<a class="deeper" href="/app/assistant/permissions">${esc(t('en', 'ready.alone.go'))}`);
    expect(h).toContain('href="/app/assistant/practice"');
    expect(renderReady(readyView(true, true, true), 'en')).not.toContain(`href="${STEP_LINK.name}"`);
  });
  it('today-onboarding-missed-20 · the Spanish lines read as Spanish', () => {
    for (const k of ['handed_over', 'discount_held', 'stop_handoff', 'person_handoff', 'price_handed'])
      expect(t('es', `practice.check.${k}` as MessageKey), k).not.toMatch(/pasada a ti|retenido para ti|pasado a ti/);
  });
});

// ── Setup ───────────────────────────────────────────────────────────────────
describe('Phase 9 · Setup', () => {
  it('today-onboarding-new-22 · a row\'s line does not repeat its label', () => {
    for (const l of LOCALES) expect(t(l, 'setup.desc.kind').toLocaleLowerCase(), l).not.toContain(t(l, 'business.kind.label').toLocaleLowerCase());
  });
  it('today-onboarding-new-24 · alerts not on here say so as the alerts page does — no unexplained "here"', () => {
    expect(t('en', 'setup.value.unavailable')).toBe('Not switched on yet');
    for (const l of LOCALES) expect(t(l, 'setup.value.unavailable'), l).not.toMatch(/\bhere\b|这里|هنا|aquí|ici/);
  });
  it('V1-157 · Chinese names the people page and the billing group for what they are', () => {
    expect(t('zh', 'people.title')).not.toBe('这里有谁');
    expect(t('zh', 'setup.group.account')).not.toContain('付款');
  });
  it('the language switch wraps inside Setup\'s card on a phone (five languages; it ran past the card)', () => {
    expect(css).toContain('.scard .langsw { flex-wrap:wrap; }');
  });
});
