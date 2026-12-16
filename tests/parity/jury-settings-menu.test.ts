/**
 * Jury fixes, thread S, item S1 (2026-12-01; docs/history/JURY-FIXES.md "Settings map") — the Settings menu grouped by the
 * seller's jobs. §3 targets 1, 2 and 9: at most 12 entries with Books off and 17 with it on; every row says in one line
 * what it holds and how it stands (Needs you / Done / Off), the rows that need the seller first; the menu page is never
 * drawn beside a sidebar that repeats it. Closes SELLER-6, SELLER-33, SELLER-M3 (marks and lines; search is S2), IA-12,
 * IA-36.
 */
import { describe, expect, it } from 'vitest';
import { AREAS, hasSections, sectionSidebar, settingsMenu, currentItem } from '../../src/api/web/sections.js';
import { renderSettingsIndex, settingsRowStates, type SettingsMenuFacts } from '../../src/api/web/settingsArea.js';
import { withWorkspace, type RequestScope } from '../../src/api/web/say.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { OWNER_VIEW } from '../../src/core/conversation/people.js';

const OWNER: RequestScope = { name: 'Lily', several: false, outreach: false, setup: null, books: false, viewerRole: 'owner', ads: false, business: 'Rose Beauty' };
const as = <T>(facts: Partial<RequestScope>, fn: () => T): T => withWorkspace({ ...OWNER, ...facts }, fn);
const entries = (html: string): string[] => [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]!);

const ALL_GOOD: SettingsMenuFacts = {
  sells: true, country: true, hours: true, channels: 2, stopped: false, setupDone: true, billingNeeds: false, alertsReach: true, named: true,
};

describe('S1 · the Settings menu', () => {
  // Jury fix E8 adds Apps and connections; E12 merges the group of one (Team) into Your plan.
  // Jury fix I5 (rule 144): with Books off, the Books group holds its switch alone — twelve entries, the target.
  // Rule 158 (the owner, 2026-12-10): the assistant's one row became its fourteen pages, in three groups of their own —
  // twenty-five entries with Books off, thirty with Books on. Rule 160 adds What Nomi knows: twenty-six and thirty-one.
  it('thirty entries with Books off, thirty-five with Books on, in the jobs\' groups (rule 203 added four)', () => {
    const menu = (books: boolean) => as({ books }, () => sectionSidebar('en', 'settings', '/app/settings/business/profile'));
    expect(entries(menu(false))).toHaveLength(30);
    expect(entries(menu(false))).toContain('/app/settings/books/switch');
    expect(entries(menu(true))).not.toContain('/app/settings/books/switch');
    expect(entries(menu(true))).toHaveLength(35);
    expect([...menu(false).matchAll(/<p class="sect-head">([^<]+)<\/p>/g)].map((m) => m[1]))
      .toEqual(['Your business', 'Assistant', 'Teach', 'Try it', 'Where customers reach you', 'Your plan', 'Books', 'You']);
    expect(entries(menu(false))).toEqual([
      '/app/settings/business/profile', '/app/settings/business/hours', '/app/settings/business/currency',
      '/app/assistant/go-live', '/app/assistant/permissions', '/app/assistant/name', '/app/assistant/activity', '/app/assistant/feedback',
      '/app/assistant/knowledge', '/app/assistant/knows', '/app/assistant/first-look', '/app/assistant/selling', '/app/assistant/promises', '/app/assistant/prices',
      '/app/assistant/knowledge/procedures', '/app/assistant/knowledge/to-you', '/app/assistant/knowledge/checks',
      '/app/assistant/practice', '/app/assistant/knowledge#ask-q',
      '/app/settings/channels', '/app/settings/business/shopify', '/app/settings/apps',
      '/app/settings/team', '/app/settings/billing', '/app/settings/billing#own-key', '/app/settings/business/data',
      '/app/settings/books/switch', '/app/settings/personal/account', '/app/settings/personal/notifications', '/app/install',
    ]);
  });

  it('the assistant\'s pages are Settings\' own rows (rule 158), none of them a shortcut', () => {
    const items = AREAS.settings.flatMap((g) => g.items);
    expect(items.find((i) => i.href === '/app/assistant')).toBe(undefined);
    expect(items.filter((i) => i.href.startsWith('/app/assistant/')).every((i) => !i.shortcut)).toBe(true);
    expect(currentItem('settings', '/app/assistant/permissions')?.href).toBe('/app/assistant/permissions');
  });

  it('each place on the Channels board is a sub-page of Channels, not a menu entry', () => {
    for (const p of ['/app/settings/channels/whatsapp', '/app/settings/channels/meta', '/app/settings/channels/email'])
      expect(currentItem('settings', p)?.href, p).toBe('/app/settings/channels');
    // Rule 203: Shopify is not a channel; its page has its own row (it was Apps and connections' since jury fix E8).
    expect(currentItem('settings', '/app/settings/business/shopify')?.href).toBe('/app/settings/business/shopify');
  });

  it('the Settings home page draws no sidebar beside it (target 9); every other settings page does', () => {
    expect(as({}, () => hasSections('settings', '/app/settings'))).toBe(false);
    expect(as({}, () => hasSections('settings', '/app/settings/team'))).toBe(true);
  });

  it('every row has one line saying what it holds, in every language', () => {
    for (const locale of LOCALES) {
      const html = as({ books: true }, () => settingsMenu(locale, settingsRowStates(locale, ALL_GOOD)));
      const rows = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]!);
      expect(rows.length, locale).toBe(35);
      for (const r of rows) expect(r, locale).toMatch(/class="sa-menu-desc">[^<]{4,}</);
    }
  });

  it('a row that needs the seller is drawn first, once, under "Needs you"; the others say Done or Off', () => {
    const facts: SettingsMenuFacts = { ...ALL_GOOD, hours: false, channels: 0, stopped: true };
    const html = as({}, () => renderSettingsIndex('en', null, OWNER_VIEW, facts));
    expect(html).toMatch(/^<h1 class="page">Settings<\/h1>/);
    const needs = /<section class="sa-menu" id="needs-you">([\s\S]*?)<\/section>/.exec(html)?.[1] ?? '';
    expect(entries(needs)).toEqual(['/app/settings/business/hours', '/app/settings/channels']);
    // Drawn once: not again in its own group.
    expect(entries(html).filter((h) => h === '/app/settings/business/hours')).toHaveLength(1);
    expect(html.indexOf('id="needs-you"')).toBeLessThan(html.indexOf('id="business"'));
    // The stopped assistant says Off, on Going live (rule 158); a settled row says Done.
    expect(html).toMatch(/href="\/app\/assistant\/go-live"[\s\S]*?<span class="sr-value sa-mark"><bdi>Off<\/bdi>/);
    expect(html).toMatch(/href="\/app\/settings\/team"[\s\S]*?<span class="sr-value sa-mark ok"><bdi>Done<\/bdi>/);
    // Sign out is on Account only.
    expect(html).not.toContain('action="/logout"');
  });

  it('Books rows carry marks too: the three setup steps say Needs you until done, the optional pages say Done', () => {
    const f: SettingsMenuFacts = { ...ALL_GOOD, books: { country: true, opening: false, accounts: true } };
    const st = settingsRowStates('en', f);
    expect(st['/app/settings/books/country']?.mark).toBe('done');
    expect(st['/app/settings/books/starting-balances']?.mark).toBe('needs');
    expect(st['/app/settings/books/accounts']?.mark).toBe('done');
    for (const h of ['/app/settings/books/invoices-out', '/app/settings/books/connections', '/app/settings/books/fields'])
      expect(st[h]?.mark, h).toBe('done');
    // Without the books' facts, no Books mark is guessed.
    expect(settingsRowStates('en', ALL_GOOD)['/app/settings/books/country']?.mark).toBeUndefined();
  });

  it('with nothing needing the seller there is no "Needs you" group, and without facts no mark is guessed', () => {
    expect(as({}, () => renderSettingsIndex('en', null, OWNER_VIEW, ALL_GOOD))).not.toContain('id="needs-you"');
    const none = as({}, () => renderSettingsIndex('en', null, OWNER_VIEW, null));
    expect(none).not.toContain('sa-mark');
    expect(none).toContain('sa-menu-desc');
  });

  it('a teammate sees no Team, plan or data rows; an accountant sees only You', () => {
    const team = as({ viewerRole: 'team' }, () => entries(sectionSidebar('en', 'settings', '/app/settings/personal/account')));
    expect(team).not.toEqual(expect.arrayContaining(['/app/settings/team']));
    expect(team).not.toContain('/app/settings/billing');
    expect(team).not.toContain('/app/settings/business/data');
    const accountant = as({ viewerRole: 'accountant', books: true }, () => entries(sectionSidebar('en', 'settings', '/app/settings/personal/account')));
    expect(accountant).toEqual(['/app/settings/personal/account', '/app/install']); // rule 203: Install Nomi too
  });
});
