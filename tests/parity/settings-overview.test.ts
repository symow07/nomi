import { describe, it, expect } from 'vitest';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { settingsDirectory, settingsMenu, settingsRowsShown } from '../../src/api/web/sections.js';
import { withWorkspace } from '../../src/api/web/say.js';

describe('Settings overview and quick links', () => {
  for (const viewerRole of ['owner', 'lead', 'team', 'accountant'] as const) {
    for (const books of [true, false]) {
      it(`keeps every allowed destination in its group for ${viewerRole}, Books ${books}`, () => {
        for (const locale of LOCALES) withWorkspace({
          name: 'Mia', several: true, outreach: false, setup: null, books, viewerRole, ads: false,
          business: 'Rose Beauty', channelsHere: { chat: true, telegram: false, tiktok: false },
        }, () => {
          const allowed = [...settingsRowsShown()];
          const sidebar = settingsDirectory(locale);
          // Exercise the most extreme case. No group may disappear even when every item needs attention.
          const html = settingsMenu(locale, Object.fromEntries(allowed.map(path => [path, { mark: 'needs' }])));
          const categories = [...sidebar.matchAll(/href="#([^"]+)"/g)].map(m => m[1]!);
          expect(categories.length).toBeGreaterThan(0);
          const rows = [...html.matchAll(/<section class="sa-menu" id="([^"]+)">([\s\S]*?)<\/section>/g)];
          expect(rows.map(m => m[1])).toEqual(['needs-you', ...categories]);
          const shortcuts = rows.slice(1).flatMap(m => [...m[2]!.matchAll(/href="#(sa-task-\d+)"/g)].map(a => a[1]));
          expect(shortcuts).toHaveLength(allowed.length);
          const direct = [...html.matchAll(/<a href="(\/app\/[^"]+)" id="([^"]+)"/g)];
          expect(direct.map(m => m[1])).toEqual(allowed);
          expect(direct.map(m => m[2])).toEqual(shortcuts);
          expect(html.includes('/app/settings/team')).toBe(viewerRole === 'owner');
          expect(html.includes('/app/settings/channels/chat')).toBe(viewerRole !== 'accountant');
          if (viewerRole === 'accountant') expect(categories).toEqual(['you']);
          expect(new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1])).size).toBe([...html.matchAll(/ id="/g)].length);
        });
      });
    }
  }
});
