import { describe, expect, it } from 'vitest';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { messages } from '../../src/core/owner/i18n/messages.js';
import { SEARCH_ENTRIES, searchSettings, renderSettingsSearch, foldText } from '../../src/api/web/settingsSearch.js';

/** Jury fix S2 (2026-12-04): one field finds every page, field and option, by its label or another word for it. */
const ALL = new Set(SEARCH_ENTRIES.map((e) => e.row));
const ids = (locale: Parameters<typeof searchSettings>[0], q: string, shown: ReadonlySet<string> = ALL) =>
  searchSettings(locale, q, shown).map((e) => e.id);

describe('Settings search (jury fix S2)', () => {
  it('finds a place by another word for it: "opening times" is Hours, "logo" is Business profile', () => {
    expect(ids('en', 'opening times')[0]).toBe('hours');
    expect(ids('en', 'logo')).toContain('profile');
    expect(ids('en', 'opening times for my shop')).toContain('hours');
  });

  it('finds a field by its own label and jumps straight to it', () => {
    const [first] = searchSettings('en', 'time zone', ALL);
    expect(first?.href).toBe('/app/settings/business/hours#pf-zone');
    expect(searchSettings('en', 'password', ALL)[0]?.href).toBe('/app/settings/personal/account#acc-new');
  });

  it('works in all five languages, and English words are found on every page', () => {
    expect(ids('zh', '营业时间')).toContain('hours');
    expect(ids('ar', 'أوقات العمل')).toContain('hours');
    expect(ids('ar', 'اوقات العمل')).toContain('hours'); // one alef: typed without the hamza
    expect(ids('es', 'horario')).toContain('hours');
    expect(ids('fr', 'horaires')).toContain('hours');
    expect(ids('fr', 'logo')).toContain('profile');
    expect(ids('es', 'contrasena')).toContain('password'); // without the accent
    for (const l of LOCALES) expect(ids(l, 'opening times')).toContain('hours');
  });

  it('rule 203: what lives inside another page is found by its own name', () => {
    expect(ids('en', 'openai')).toContain('ownKey');
    expect(ids('en', 'secret key')).toContain('ownKey');
    expect(ids('en', 'kingdee')).toContain('booksTools');
    expect(ids('zh', '金蝶')).toContain('booksTools');
    expect(ids('en', 'spain')).toContain('booksCountry');
    expect(ids('en', 'install')).toContain('install');
    expect(ids('en', 'team groups')).toContain('groups');
    expect(ids('en', 'payment links')).toContain('apps');
    expect(ids('en', 'wordpress')).toContain('chat');
  });

  it('never points a viewer to a page that is not in their menu', () => {
    const shown = new Set([...ALL].filter((r) => r !== '/app/settings/billing'));
    expect(ids('en', 'subscription', shown)).not.toContain('billing');
    expect(ids('en', 'subscription')).toContain('billing');
  });

  it('every place has its other words in every language, and each label exists', () => {
    for (const l of LOCALES) for (const e of SEARCH_ENTRIES) {
      expect(Object.hasOwn(messages[l], `ss.syn.${e.id}`), `${l} ss.syn.${e.id}`).toBe(true);
      expect(Object.hasOwn(messages[l], e.label), `${l} ${e.label}`).toBe(true);
    }
    expect(new Set(SEARCH_ENTRIES.map((e) => e.id)).size).toBe(SEARCH_ENTRIES.length);
  });

  it('draws one labelled field; a query with no match says so and offers the whole menu back', () => {
    const empty = renderSettingsSearch('en', '');
    expect(empty).toContain('role="search"');
    expect(empty).toContain('<label for="ss-q"');
    expect(empty).not.toContain('ss-results');
    const none = renderSettingsSearch('en', 'zzzz');
    expect(none).toContain('Nothing in Settings matches “zzzz”');
    expect(none).toContain('href="/app/settings"');
    const found = renderSettingsSearch('en', '<b>logo</b>');
    expect(found).not.toContain('<b>logo');
    expect(foldText('Éxito  «A»')).toBe('exito a');
  });
});
