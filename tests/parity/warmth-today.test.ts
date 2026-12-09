import { describe, it, expect } from 'vitest';
import { webAppSource } from '../web-app-source.js';
import { withWorkspace, t, type RequestScope } from '../../src/api/web/say.js';
import { shell } from '../../src/api/web/layout.js';
import { LOCALES, type Locale } from '../../src/core/owner/i18n/locale.js';
import { messages as MESSAGES } from '../../src/core/owner/i18n/messages.js';
import { linkedCss } from './linked-css.js';
import { renderInsights, type InsightsData } from '../../src/api/web/insights.js';
const ZONE = 'Asia/Dubai';

const scope = (name: string | null): RequestScope => ({ name, several: false, outreach: false, setup: null, zone: ZONE });
const css = linkedCss(withWorkspace(scope(null), () => shell({ title: 'T', active: 'home', locale: 'en', path: '/app', bodyHtml: '' })));
const ruleOf = (sel: string): string => css.match(new RegExp(`(^|\\n)\\s*${sel.replace(/[.>+()*]/g, (c) => `\\${c}`)} \\{[^}]*\\}`))?.[0] ?? '';

describe('the home run · the rename: Today is Home, the home base, in every language', () => {
  const HOME: Readonly<Record<Locale, string>> = { en: 'Home', zh: '首页', ar: 'الرئيسية', es: 'Inicio', fr: 'Accueil' };

  it('the nav, the page\'s name and the way back say it — never the building (家, منزل, بيت)', () => {
    for (const l of LOCALES) {
      expect(t(l, 'nav.home'), l).toBe(HOME[l]);
      expect(t(l, 'ops.title'), l).toBe(HOME[l]);
      expect(t(l, 'error.home'), l).toContain(HOME[l]);
    }
    expect(MESSAGES.zh['nav.home']).not.toMatch(/家/);
    expect(MESSAGES.ar['nav.home']).not.toMatch(/منزل|بيت/);
  });

  it('no message names the page by its old name; "today" the time stays where it means the day', () => {
    const page: Readonly<Record<Locale, RegExp>> = {
      en: /\b(on|to|at) Today\b|Today says|Back to Today/, zh: /「今天」/, ar: /«اليوم»(?! أيضاً)/, es: /\b(en|a) Hoy\b/, fr: /(dans|à|page) Aujourd’hui/,
    };
    for (const l of LOCALES) {
      // Jury fix E6 (DESIGN-40): the rail names the page Today, so the 404's one door says so (`error.today`).
      const said = Object.entries(MESSAGES[l] as Record<string, string>).filter(([k, v]) => k !== 'error.today' && page[l].test(v)).map(([, v]) => v);
      expect(said, l).toEqual([]);
    }
    // the day itself keeps its word: the calendar's "Today", the handled headline
    expect(t('en', 'calendar.this.day')).toBe('Today');
    expect(MESSAGES.en['today.handled.title.other']).toMatch(/^Today /);
  });

  it('the page keeps its address; the live line asks at Home\'s, and the old one still answers', () => {
    const app = webAppSource();
    expect(app).toContain("app.get('/app', authed('home'");
    expect(app).toContain("app.get('/app/live/home', quiet, liveAsk('today'));");
    expect(app).toContain("app.get('/app/live/today', quiet, liveAsk('today'));");
  });
});

describe('1 · the greeting', () => {

  it('never a pronoun for the assistant, and in Arabic, Spanish and French no word that takes its gender', () => {
    for (const k of ['home.ready', 'home.notYet.live', 'home.notYet.channel'] as const) {
      expect(MESSAGES.en[k]).not.toMatch(/\b(she|her|he|him|his|it)\b/i);
      // "Todo listo" agrees with todo; an adjective after the name would agree with the assistant
      expect(MESSAGES.es[k]).not.toMatch(/\{name\}[^.]*\b(list[ao]s?|preparad[ao]s?)\b/);
      expect(MESSAGES.fr[k]).not.toMatch(/\{name\}[^.]*\b(prête?s?)\b/);
      expect(MESSAGES.ar[k]).not.toMatch(/جاهزة|تبدأ {name}|يبدأ {name}/);
    }
  });
});

describe('4 · the wins — what the assistant handled, then the figures', () => {

  it('the row scrolls sideways and snaps, fades at its end — from the right in Arabic', () => {
    const rule = css.match(/\.td-row \{ list-style[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('overflow-x:auto');
    expect(rule).toContain('scroll-snap-type:inline proximity');
    expect(rule).toContain('mask-image:linear-gradient(to right, var(--color-ink) calc(100% - var(--space-48)), transparent)');
    expect(css).toMatch(/\[dir="rtl"\] \.td-row \{[^}]*mask-image:linear-gradient\(to left,/);
  });
});

/**
 * THE QUIET-DAY RUN (2026-10-05) — the owner: "A tile's HEADLINE must never be a negative sentence. Never
 * 'X has not happened', 'Nothing yet', 'No conversations'. A headline states what IS." And: "if anything is
 * waiting, it is NOT caught up. 'All caught up' appears only when the count is genuinely zero."
 */
const NEGATIVE: Readonly<Record<Locale, RegExp>> = {
  en: /(?<!\p{L})(no|not|nothing|none|never|nobody|yet|without)(?!\p{L})|n['’]t(?!\p{L})/iu,
  zh: /[没不无未尚]/u,
  ar: /(?<!\p{L})(لا|لم|لن|ليس|ليست|بعد|بلا|دون|أي|أيّ)(?!\p{L})/u,
  es: /(?<!\p{L})(no|nada|nunca|ningún|ninguna|ninguno|nadie|todavía|aún|sin)(?!\p{L})/iu,
  fr: /(?<!\p{L})(ne|pas|rien|jamais|aucun|aucune|personne|encore|sans)(?!\p{L})|(?<!\p{L})n['’](?=\p{L})/iu,
};
const FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
/** Every string Home draws as a tile's headline: the schedule's, the wins', and the figures'. */
const TILE_HEADLINES = [
  'home.schedule.today', 'home.schedule.next', 'home.schedule.title', 'home.wins.title',
  'today.tally.title', 'home.tally.week', 'home.tally.since',
  ...['today.handled.title', 'home.wins.week', 'home.wins.since'].flatMap((b) => FORMS.map((f) => `${b}.${f}`)),
] as const;

describe('the quiet-day run · a tile\'s headline states what IS, never an absence', () => {
  it('the check catches the headlines it replaced, in every language (the known bad ones)', () => {
    const OLD: Readonly<Record<Locale, readonly string[]>> = {
      en: ['Today Lily has not handled a conversation yet.', 'Nothing on the calendar yet.', 'No customer can reach Lily yet'],
      zh: ['今天Lily还没有处理过对话。', '日程上还没有安排。', '客户现在还找不到Lily'],
      ar: ['لا ردود من Lily اليوم بعد.', 'لا شيء في التقويم بعد.', 'لا يستطيع أي عميل الوصول إلى Lily بعد'],
      es: ['Hoy Lily todavía no ha atendido ninguna conversación.', 'Todavía no hay nada en el calendario.', 'Todavía nadie puede escribir a Lily'],
      fr: ['Aujourd’hui, Lily n’a encore pris en charge aucune conversation.', 'Rien dans le calendrier pour l’instant.', 'Aucun client ne peut encore écrire à Lily'],
    };
    for (const l of LOCALES) for (const o of OLD[l]) expect(NEGATIVE[l].test(o), `${l}: ${o}`).toBe(true);
  });

  it('the check reads every negative word on its own (one control per word, so none can be dropped unseen)', () => {
    const ONE: Readonly<Record<Locale, readonly string[]>> = {
      en: ['Lily has not replied', 'Nothing today', 'No replies', 'None so far', 'Never answered', 'Nobody wrote',
        'Is it done yet', 'A day without replies', 'Lily hasn’t replied'],
      zh: ['没有对话', '不在线', '无安排', '未处理', '尚在等'],
      ar: ['لا ردود', 'لم يصل', 'لن يصل', 'ليس هنا', 'ليست هنا', 'الردود بعد', 'يوم بلا ردود', 'دون ردود', 'أي رد', 'أيّ رد'],
      es: ['no hay', 'nada hoy', 'nunca respondió', 'ningún mensaje', 'ninguna conversación', 'ninguno hoy', 'nadie escribió',
        'todavía hoy', 'aún hoy', 'sin respuestas'],
      fr: ['ne répond', 'pas de réponse', 'rien aujourd’hui', 'jamais répondu', 'aucun message', 'aucune conversation',
        'personne ici', 'encore là', 'sans réponse', 'n’a répondu'],
    };
    for (const l of LOCALES) for (const o of ONE[l]) expect(NEGATIVE[l].test(o), `${l}: ${o}`).toBe(true);
    // and the headlines Home draws now read as what they are
    expect(NEGATIVE.en.test('What Lily handles for you')).toBe(false);
    expect(NEGATIVE.fr.test('Ce que Lily règle pour vous')).toBe(false);
  });

  it('no string Home draws as a tile headline is a negative construction, in any language', () => {
    for (const l of LOCALES) {
      for (const k of TILE_HEADLINES) {
        const v = (MESSAGES[l] as Record<string, string>)[k];
        expect(v, `${l} ${k}`).toBeDefined();
        expect(NEGATIVE[l].test(v!), `${l} ${k}: ${v}`).toBe(false);
      }
    }
  });
});

describe('the quiet-day run · the card never says "caught up" over its own contents', () => {
  const FOLLOW_UP: InsightsData = { insights: [{
    key: 'insight.quotedNoReply', params: { buyer: 'Nadia' }, action: { kind: 'follow_up', href: '/app/inbox/x#latest', buyer: 'Nadia' },
  }], monthChange: null };
  const ONLY_DRAFTS: InsightsData = { insights: [{
    key: 'insight.draftsWaiting', params: { count: 2 }, action: { kind: 'review_drafts', href: '/app/inbox' },
  }], monthChange: null };
  const LEAD = renderInsights(FOLLOW_UP, 'en', { bare: true });

  it('the lead the cases use is a real line (the control): a bare list with nothing in it is nothing', () => {
    expect(LEAD).toContain('class="row');
    // Home's card names everyone whose reply waits for a review, so this line is left out — and nothing is left.
    expect(renderInsights(ONLY_DRAFTS, 'en', { bare: true })).toBe('');
  });
});

describe('the home run · composed from the system: the card raised, the tiles lighter, two up then stacked', () => {
  it('the tiles: the same warm white and radius as the card, resting flat on the hairline — no lift (the owner\'s A)', () => {
    const tile = ruleOf('.home-tile');
    expect(tile).toContain('background:var(--color-surface)');
    expect(tile).toContain('border:1px solid var(--color-border)');
    expect(tile).toContain('border-radius:var(--radius-card)');
    expect(tile).not.toContain('box-shadow');
    expect(ruleOf('.home-card')).toContain('border-radius:var(--radius-card)');
  });

  it('two up on a wide screen, stacked on a phone', () => {
    expect(ruleOf('.home-grid')).toContain('grid-template-columns:repeat(2, minmax(0, 1fr))');
    expect(css).toMatch(/@media \(max-width: 720px\) \{\s*\.home-grid \{ grid-template-columns:minmax\(0, 1fr\);/);
  });

  it('nothing new: every Home rule draws from the tokens — no raw colour, no new shadow, no literal size, logical sides', () => {
    const ours = css.split('\n').filter((line) => /\.(tw|td|tt|home)[-.\s{,]/.test(line)).join('\n');
    expect(ours.length).toBeGreaterThan(0);
    expect(ours).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(ours).not.toMatch(/rgba?\(|hsla?\(/);
    expect(ours).not.toMatch(/box-shadow:(?!var\(--shadow-lift1\)|none)/);
    expect(ours).not.toMatch(/font-size:(?!var\(--font-size-)/);
    expect(ours).not.toMatch(/(margin|padding|border)-(left|right)|(^|[^-])\b(left|right)\s*:/);
  });

  // UI Block 9 (F44) — pin turned round: Today is the page an owner opens most, and its card, schedule and faces rose
  // in on every arrival (a repeated page entrance). Today now arrives still; what rises is what completes.
  it('Today arrives still: its card, schedule and faces do not rise on every arrival; a notice after a save still does', () => {
    const blocks: string[] = [];
    for (let at0 = css.indexOf('@media (prefers-reduced-motion: no-preference)'); at0 >= 0;
      at0 = css.indexOf('@media (prefers-reduced-motion: no-preference)', at0 + 1)) {
      let depth = 0; let j = css.indexOf('{', at0);
      for (; j < css.length; j++) { if (css[j] === '{') depth++; else if (css[j] === '}' && --depth === 0) break; }
      blocks.push(css.slice(at0, j));
    }
    expect(blocks.some((b) => b.includes('.flash, main[data-drawn-again] #approve { animation:nomi-rise var(--motion-normal) var(--motion-ease) both; }'))).toBe(true);
    for (const still of ['.home-card', '.home-schedule', '.td-row > li', '.td {', '.sgroup {'])
      expect(blocks.some((b) => new RegExp(`${still.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^}]*animation:nomi-rise`).test(b)), still).toBe(false);
  });
});
