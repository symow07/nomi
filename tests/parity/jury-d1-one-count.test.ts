import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { goLiveFrom, GO_LIVE_STEPS, GO_LIVE_MINUTES, type GoLiveFacts } from '../../src/db/goLive.js';
import { renderGoLiveList } from '../../src/api/web/goLive.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/core/owner/i18n/messages.js';
import { OWNER_VIEW } from '../../src/core/conversation/people.js';
import * as show from '../../src/api/web/values.js';

/**
 * Jury fix D1 (SELLER-2, IA-3, IA-M3, AGENT-7, DESIGN-31, SELLER-M2): one readiness list with one count, on one page;
 * every other page links to it and repeats no number.
 */
const none: GoLiveFacts = { profile: false, products: false, prices: false, knowledge: false, claims: false, 
  channel: false, practice: false, outside: false, start: false };
const all: GoLiveFacts = Object.fromEntries(Object.keys(none).map((k) => [k, true])) as unknown as GoLiveFacts;

describe('D1 · the one list', () => {
  it('counts every step, says the owner\'s minutes left, and names the first open step of the owner\'s', () => {
    const l = goLiveFrom({ ...none, profile: true, outside: false }, false);
    expect(l.total).toBe(GO_LIVE_STEPS.length);
    // a workspace that signed itself up is never shown the operator's checks (G6)
    expect(goLiveFrom(none).steps.map((s) => s.key)).not.toContain('outside');
    expect(l.done).toBe(1);
    expect(l.next).toBe('products');
    // the operator's checks cost the owner no time and are never "to do"
    expect(l.steps.find((s) => s.key === 'outside')!.state).toBe('waiting');
    expect(l.minutesLeft).toBe(GO_LIVE_STEPS.filter((k) => k !== 'profile').reduce((n, k) => n + GO_LIVE_MINUTES[k], 0));
    expect(goLiveFrom(all).complete).toBe(true);
    expect(goLiveFrom(all).next).toBeNull();
  });
  it('a step is done only on the fact the gate reads: nothing is "Done" while its fact is false', () => {
    for (const k of GO_LIVE_STEPS) {
      const l = goLiveFrom({ ...all, [k]: false }, false);
      expect(l.steps.find((s) => s.key === k)!.state, k).not.toBe('done');
      expect(l.complete, k).toBe(false);
    }
  });
  it('drawn with its count once, a time per open step, in every language', () => {
    for (const l of LOCALES) {
      const html = renderGoLiveList({ list: goLiveFrom({ ...none, profile: true }), viewer: OWNER_VIEW }, l, 'Lily');
      expect(html.match(/data-readiness-count/g), l).toHaveLength(1);
      expect(html, l).toContain(t(l, 'goLive.minutes', { n: show.count(l, 10) }));
      expect(html.match(/data-first-step/g), l).toHaveLength(1);
    }
  });
});

describe('D1 · no other page counts readiness', () => {
  // The counters the jury found, as the catalogue spells them. Only the one list may say a readiness count.
  const COUNTERS = ['nav.setup.progress', 'today.setup.line', 'guide.progress', 'hs.count', 'hs.progress', 'pilot.ready.count',
    'practice.checklist.count', 'practice.scripted.count', 'runbook.practice.count', 'setupList.progress'];
  // Waiting on their owners, named so the list can only shrink: Settings' home rows (thread S rebuilds them, S1);
  // pilot.ts and guide.ts hold the old renderers that no route calls (deleted with D3, tools/symbol-baseline.json).
  const PENDING = new Set(['settings.ts', 'pilot.ts', 'guide.ts']);
  it('no page but Getting started uses a readiness count', () => {
    const dir = new URL('../../src/api/web/', import.meta.url);
    const users = readdirSync(dir).filter((f) => f.endsWith('.ts') && !PENDING.has(f)).filter((f) => {
      const src = readFileSync(new URL(f, dir), 'utf8');
      return COUNTERS.some((k) => src.includes(`'${k}'`));
    });
    expect(users).toEqual([]);
  });
  it('PR 507 review · with no number to message, Start is not done, opens where the first one is added, and the list is never complete', () => {
    const l = goLiveFrom({ ...all, numbersNeeded: true });
    expect(l.complete).toBe(false);
    expect(l.next).toBe('start');
    expect(l.steps.find((s) => s.key === 'start')).toMatchObject({ state: 'todo', href: '/app/settings/channels/whatsapp/test-numbers' });
    expect(l.steps.find((s) => s.key === 'channel')!.state).toBe('done');
    expect(goLiveFrom({ ...all }).complete).toBe(true);
  });
});

it('counts only actionable steps, keeps the outside gate, and directs missing numbers to the list', () => {
  const list = goLiveFrom({ ...all, outside: false, numbersNeeded: true }, false);
  const html = renderGoLiveList({ list, viewer: OWNER_VIEW }, 'en', 'Lily');
  expect(html).toContain('7 of 8 done');
  expect(html.indexOf('id="step-outside"')).toBeGreaterThan(html.indexOf('</ol>'));
  expect(html).toContain('href="/app/settings/channels/whatsapp/test-numbers"');
  expect(html).not.toContain('value="owner_ready"');
  expect(html).not.toContain(t('en', 'pilot.allReady'));
  const first = renderGoLiveList({ list: goLiveFrom(none), viewer: OWNER_VIEW }, 'en', 'Lily');
  expect(first).toContain('href="/app/settings/business/profile?from=setup"');
  expect(first).toContain('Start practice');
  expect(first).not.toContain('Do it now');
});
