import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { messages, t as plainT } from '../../src/core/owner/i18n/messages.js';
import { shell, hubFor, NAV, CONTEXTUAL_ROUTES_BY_HUB } from '../../src/api/web/layout.js';
import { withAssistantName } from '../../src/api/web/say.js';
import { defaultAssistantName, DEFAULT_ASSISTANT_NAME } from '../../src/core/owner/assistants.js';

/**
 * B · the shell reads the hub map it already had (audit A7)
 * C · Results gets a door (CC-05), and a name comes from the table (CC-16)
 */

const read = (rel: string) => readFileSync(fileURLToPath(new URL(`../../${rel}`, import.meta.url)), 'utf8');
const page = (path: string, active = 'home') =>
  shell({ title: 'x', active, locale: 'en', path, avatar: '·', bodyHtml: '' });

describe('B · every page knows which hub it belongs to', () => {
  it('the four hubs light themselves', () => {
    for (const n of NAV) expect(hubFor(n.href, 'nonsense'), n.href).toBe(n.id);
  });

  it('EVERY contextual route lights something — this is the bug', () => {
    // Before this change the shell compared `active` to the four nav ids, and
    // pages pass eleven different values. Seven matched nothing.
    const ids = new Set(NAV.map((n) => n.id));
    for (const group of CONTEXTUAL_ROUTES_BY_HUB) {
      for (const route of group.routes) {
        const lit = hubFor(route, 'nonsense');
        expect(ids.has(lit), `${route} lit "${lit}", which is not a nav entry`).toBe(true);
      }
    }
  });

  it('the map CHAINS, and the chain is followed to a nav entry', () => {
    // /app/sequences is reached from /app/contacts, which is reached from
    // Buyers. Only Buyers is in the nav, so stopping at the first hop would
    // light nothing. (A, 2026-09-28: contacts hung off Customers, which was
    // reached from Today; Customers merged into Buyers, and the chain with it.)
    expect(hubFor('/app/sequences', 'nonsense')).toBe('customers');
    expect(hubFor('/app/contacts', 'nonsense')).toBe('customers');
    expect(hubFor('/app/prospects', 'nonsense')).toBe('customers');
  });

  it('legacy customer-file addresses resolve to the Customers hub', () => {
    expect(hubFor('/app/conversations/abc-123', 'nonsense')).toBe('customers');
    expect(hubFor('/app/conversations', 'nonsense')).toBe('customers');
    expect(page('/app/conversations/abc-123')).toMatch(/href="\/app\/customers"[^>]*aria-current="page"/);
  });

  it('a page BELOW a contextual route belongs to the same hub', () => {
    // D — /app/settings is Setup's own entry now; its sub-pages light Setup
    // unless the map sends them elsewhere (terms, samples… → My business).
    expect(hubFor('/app/settings/data', 'nonsense')).toBe('settings');
    // The warmth run: My business is a row of Settings, so what sits under it lights Settings.
    // The jury fixes (Q8): the payment terms are a part of How you sell, one of the assistant's settings.
    expect(hubFor('/app/settings/terms', 'nonsense')).toBe('assistant');
    expect(hubFor('/app/products/abc-123', 'nonsense')).toBe('products');
    expect(hubFor('/app/sequences/abc-123', 'nonsense')).toBe('customers');
    expect(hubFor('/app/inbox/abc-123', 'nonsense')).toBe('inbox');
  });

  it('longest match wins — /app is a prefix of everything', () => {
    // A plain startsWith would light Today on every page in the product.
    expect(hubFor('/app/knowledge', 'nonsense')).toBe('assistant');   // D — what it knows sits under the assistant, a row of Settings since the advisor run
    // The navigation block (2026-11-25): Reports is its own area, and the older address of its first page lights it.
    expect(hubFor('/app/analytics', 'nonsense')).toBe('reports');
  });

  it('a query string and a trailing slash change nothing', () => {
    expect(hubFor('/app/products?flash=1', 'nonsense')).toBe('products');
    expect(hubFor('/app/products/', 'nonsense')).toBe('products');
    expect(hubFor('/app/', 'nonsense')).toBe('home');
  });

  it('a route nobody mapped falls back to what the page said, not to nothing', () => {
    expect(hubFor('/app/something-new', 'employee')).toBe('employee');
  });

  it('the page tells a screen reader where it is, exactly once', () => {
    const html = page('/app/settings/data');
    expect(html.match(/class="navlink[^"]*" data-nav="settings" aria-current="page"/g)?.length).toBe(1);
    // …and it is on Setup, the entry Your data sits under (D).
    const setup = NAV.find((n) => n.href === '/app/settings')!;
    expect(html).toMatch(new RegExp(`href="${setup.href}"[^>]*aria-current="page"`));
    // a page that MOVED lights its new entry: the payment terms are How you sell's, in the Assistant area (Q8)
    const terms = page('/app/settings/terms');
    expect(terms).toMatch(/data-nav="assistant" aria-current="page"/);
  });
});

describe('C · Results has a door', () => {
  it('the link is OUTSIDE any quiet branch', () => {
    const src = read('src/api/web/operations.ts');
    // THE HOME RUN: the door closes the wins' tile, drawn on every day,
    // whatever it held — never inside a branch that can hide it.
    const at = src.indexOf('const wins = `');
    const block = src.slice(at, src.indexOf('</section>`;', at));
    expect(block).toMatch(/\n    \$\{deeper\('\/app\/analytics', t\(locale, 'today\.results\.link'\)\)\}\n/);
    expect(src).toContain('<div class="home-grid">${schedule}${wins}</div>');
  });
});

describe('the advisor run · the rail\'s slot is the advisor\'s; the assistant is a row of Settings', () => {
  /** The rail's entries (the brand block above them names the workspace, not an entry). */
  const rail = (html: string): string => [...html.matchAll(/<a href="[^"]*" class="navlink[\s\S]*?<\/a>/g)].map((m) => m[0]).join('\n');
  for (const several of [false, true]) {
    it(`${several ? 'several assistants' : 'one assistant'}: the rail names the advisor, never the assistant`, () => {
      const html = withAssistantName('Sara', () => page('/app'), several);
      expect(rail(html).match(/class="navlink/g)).toHaveLength(11); // the navigation block: Reports and Ask Nomi joined the rail; jury fixes E5–E7: Search, Alerts, Help
      expect(rail(html)).toContain('href="/app/assistant"');
      expect(rail(html)).toContain(`<span class="nl-text">${plainT('en', 'nav.assistant')}</span>`);
      expect(rail(html)).not.toContain('Sara');
      expect(rail(html)).not.toContain('data-mark="agent"');
      expect(rail(html)).not.toContain('/app/employee');
    });
  }

  it('the owner\'s words for the advisor, in all five languages — the service, never a gendered person', () => {
    // The text cleanup (2026-11-26, the owner's approval): in English the page has one name, the one on its rail entry.
    // The conversation redrawn (the owner, 2026-11-29): "call the agent Copilot" — one name, in every language.
    const CHOSEN = { en: 'Copilot', zh: 'Copilot', ar: 'Copilot', es: 'Copilot', fr: 'Copilot' } as const;
    for (const locale of LOCALES) {
      expect(messages[locale]['nav.advisor'], locale).toBe(CHOSEN[locale]);
      expect(plainT(locale, 'nav.advisor')).not.toContain('{name}');
    }
    expect(messages.es['nav.advisor']).not.toMatch(/^Asesor(a)?$/);
    expect(messages.fr['nav.advisor']).not.toMatch(/^Conseill(er|ère)$/);
  });
});

describe('C · what she is called at the start comes from the signup language', () => {
  it('Chinese keeps 小雅; English and Arabic both take Lily', () => {
    expect(defaultAssistantName('zh')).toBe('小雅');
    expect(defaultAssistantName('en')).toBe('Lily');
    // Deliberate: a name is STORED once and then shown to everyone, whatever
    // language the page is in, so it is not a translation. CC-16.
    expect(defaultAssistantName('ar')).toBe('Lily');
    expect(defaultAssistantName('pt'), 'a locale this build does not know').toBe('Lily');
    expect(Object.keys(DEFAULT_ASSISTANT_NAME).sort()).toEqual(['ar', 'en', 'zh']);
  });

  it('it is NOT the catalogue constant — the two say different things for Arabic', () => {
    expect(defaultAssistantName('ar')).not.toBe(messages.ar['nav.employee']);
    // 2026-09-23 — the catalogue no longer holds a name at all. The row's name
    // at birth is `defaultAssistantName`; what `{name}` says before the owner
    // confirms one is a phrase, "your assistant". Different jobs, still.
    const cat = read('src/core/owner/i18n/messages.ts');
    expect(cat).not.toContain('EMPLOYEE_NAME');
    expect(cat).toContain("ar: 'مساعدك'");
  });

  it('the READER\'s page language no longer decides a stored name', () => {
    // Both write sites used to pass EMPLOYEE_NAME[locale] — the language of
    // whoever happened to open the team page first.
    const web = read('src/api/web/assistants.ts');
    // It may still be NAMED in a comment explaining why it went; what must be
    // gone is the import and the use.
    expect(web).not.toMatch(/import[^;]*EMPLOYEE_NAME[^;]*;/);
    expect(web).not.toMatch(/EMPLOYEE_NAME\s*\[/);
    expect(web).toMatch(/ensureDefaultAssistant\(tx, bid\.value\)/);
    expect(web).toMatch(/addAssistant\(tx, bid\.value, v\.value, actor\)/);
    // …and the business's own locale is what the db layer reads instead.
    const db = read('src/db/assistants.ts');
    expect(db).toContain('defaultAssistantName(parseLocale(b?.owner_locale');
    expect(db).not.toContain('EMPLOYEE_NAME');
  });
});
