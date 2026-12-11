import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { AREAS, currentItem, settingsMenu } from '../../src/api/web/sections.js';
import { NAV, hubFor } from '../../src/api/web/layout.js';
import { assistantWorkBlock } from '../../src/api/web/splitToday.js';
import { settingsRowStates, type SettingsMenuFacts } from '../../src/api/web/settingsArea.js';
import { ASSISTANT_PAGE_NOW } from '../../src/api/web/settingsNavigation.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Rule 158 (the owner, 2026-12-10): "the assistant's setup belongs in Settings, not on the sidebar; it looks like a
 * duplicate of Copilot". The rail has no Assistant entry; every setup page is a row of the Settings window's three
 * assistant groups and is drawn in that window; its day-to-day work (sent replies to check, questions to teach) is
 * on Today; the old address opens Settings at those groups.
 */
const SETUP = ['/app/assistant/go-live', '/app/assistant/permissions', '/app/assistant/name', '/app/assistant/activity',
  '/app/assistant/knowledge', '/app/assistant/first-look', '/app/assistant/selling', '/app/assistant/promises', '/app/assistant/prices',
  '/app/assistant/knowledge/procedures', '/app/assistant/knowledge/to-you', '/app/assistant/knowledge/checks', '/app/assistant/practice'];

describe('rule 158 · the assistant has no rail entry and no area', () => {
  it('the rail holds Copilot and no Assistant', () => {
    expect(NAV.map((n) => n.id)).not.toContain('assistant');
    expect(NAV.map((n) => n.id)).toContain('ask');
    expect(Object.keys(AREAS)).not.toContain('assistant');
  });
  it('every setup page belongs to Settings, lights its own row there, and Copilot stays its own', () => {
    for (const href of SETUP) {
      expect(hubFor(href, ''), href).toBe('settings');
      expect(currentItem('settings', href)?.href, href).toBe(href);
    }
    expect(hubFor('/app/assistant/ask', '')).toBe('ask');
    // E13 holds: the reply checks are no sidebar entry; Today counts them and leads there, and their way back is Today.
    expect(hubFor('/app/assistant/review', '')).toBe('home');
    expect(currentItem('home', '/app/assistant/review')).toBe(null);
  });
  it('the old address opens Settings at the assistant\'s groups', () => {
    expect(ASSISTANT_PAGE_NOW).toBe('/app/settings#assistant');
    expect(readFileSync('src/api/web/routesCustomers.ts', 'utf8')).toContain("app.get('/app/assistant', movedPage(ASSISTANT_PAGE_NOW));");
  });
});

describe('rule 158 · the Settings menu lists the assistant\'s pages, each with its line', () => {
  it('three groups, in every language, every row with a line', () => {
    for (const l of LOCALES) {
      const html = settingsMenu(l, settingsRowStates(l, null));
      for (const id of ['assistant', 'teach', 'try']) expect(html, `${l} ${id}`).toContain(`<section class="sa-menu" id="${id}">`);
      const states = settingsRowStates(l, null);
      for (const href of SETUP) {
        expect(html, `${l} ${href}`).toContain(`href="${href}"`);
        expect(states[href]?.desc, `${l} ${href}`).toBeTruthy();
      }
    }
  });
  it('Going live carries the mark the one assistant row carried: Off when stopped, Needs you until set up', () => {
    const facts: SettingsMenuFacts = { sells: true, country: true, hours: true, channels: 1, stopped: false, setupDone: false, billingNeeds: false, alertsReach: true, named: true };
    expect(settingsRowStates('en', facts)['/app/assistant/go-live']?.mark).toBe('needs');
    expect(settingsRowStates('en', { ...facts, setupDone: true })['/app/assistant/go-live']?.mark).toBe('done');
    expect(settingsRowStates('en', { ...facts, stopped: true })['/app/assistant/go-live']?.mark).toBe('off');
  });
});

describe('rule 158 · Today holds the assistant\'s day-to-day work', () => {
  it('sent replies to check: a door with how many; none, no door', () => {
    for (const l of LOCALES) {
      const html = assistantWorkBlock({ checks: 3, questions: [] }, l);
      expect(html, l).toContain('href="/app/assistant/review"');
      expect(html, l).toContain(esc(t(l, 'assistantArea.checks')));
    }
    expect(assistantWorkBlock({ checks: 0, questions: [] }, 'en')).toBe('');
  });
  it('recent questions to teach: at most three, each opening Knowledge with the question ready to teach', () => {
    const html = assistantWorkBlock({ checks: 0, questions: ['Do you ship to Canada?', 'Is it vegan?', 'Black <tote>?', 'A fourth'] }, 'en');
    expect(html).toContain(esc(t('en', 'assistantArea.recentQuestions')));
    expect(html).toContain('href="/app/assistant/knowledge?view=needs-answer&amp;range=month&amp;teach=Do%20you%20ship%20to%20Canada%3F#teach"');
    expect(html).toContain('Black &lt;tote&gt;?');
    expect(html).not.toContain('A fourth');
  });
  it('the route reads them for everyone but the accountant', () => {
    const src = readFileSync('src/api/web/routesAccount.ts', 'utf8');
    expect(src).toContain("viewerRole() === 'accountant'");
    expect(src).toContain('loadPendingSpotChecks');
    expect(src).toContain("loadKnowledgeOps(deps.db, s.businessId, 'month')");
  });
});

describe('rule 158 · no other sidebar shows an Assistant with the bubble', () => {
  it('Reports names its section of the assistant\'s figures "Nomi\'s replies", with a tick', () => {
    for (const l of LOCALES) expect(t(l, 'area1.results.assistant'), l).toContain('Nomi');
    const item = AREAS.reports.flatMap((g) => g.items).find((i) => i.href === '/app/results#assistant');
    expect(item?.label).toBe('area1.results.assistant');
    expect(readFileSync('src/api/web/sections.ts', 'utf8')).toContain("'/app/results#assistant': 'check-circle'");
  });
});

describe('rule 158 · Settings search finds every row of the assistant\'s groups', () => {
  it('each row of Assistant, Teach and Try it is a search entry of its own', async () => {
    const { SEARCH_ENTRIES } = await import('../../src/api/web/settingsSearch.js');
    const hrefs = new Set(SEARCH_ENTRIES.map((e) => e.href));
    for (const g of AREAS.settings.filter((x) => ['assistant', 'teach', 'try'].includes(x.id ?? '')))
      for (const i of g.items) expect(hrefs.has(i.href) || hrefs.has('/app/assistant/permissions') && i.href.startsWith('/app/assistant/permissions'), i.href).toBe(true);
  });
});
