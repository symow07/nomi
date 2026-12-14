import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { webAppSource } from '../web-app-source.js';
import { renderPeople, type PeopleView, type TeamMember } from '../../src/api/web/people.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';

/**
 * Rule 174 (0279) — who sees what: the owner's switch on Team, sent at once, in every language; its route is the
 * owner's alone; the hand-off names the conversation it gives away, so a member held to their own can still give it.
 * What the switch holds is proven over Postgres (tests/integration/who-sees-what.test.ts).
 */
const NOW = new Date('2026-12-14T09:00:00Z');
const person = (id: string, name: string, isOwner = false): TeamMember => ({
  id, name, isOwner, kind: 'team', addedAt: NOW, lastSeenAt: null, signsInWithEmail: false,
});
const view = (teamSees: 'everyone' | 'assigned'): PeopleView => ({
  people: [person('o', 'Sam', true), person('a', 'Amina')], justIssued: null, teamSees,
});

describe('rule 174 · who sees what', () => {
  it('in every language: a switch of its own, off for everyone, on for assigned', () => {
    for (const l of LOCALES) {
      const off = renderPeople(view('everyone'), l, null, NOW);
      const sees = off.slice(off.indexOf('id="sees"'));
      expect(off.indexOf('id="sees"'), l).toBeGreaterThan(0);
      expect(sees, l).toContain(t(l, 'sees.title'));
      expect(sees, l).toContain('<form method="post" action="/app/settings/people/sees" class="set-act"><input type="hidden" name="on" value="1" /><button class="set-switch" type="submit" role="switch" aria-checked="false"');
      const on = renderPeople(view('assigned'), l, null, NOW);
      expect(on, l).toContain('<form method="post" action="/app/settings/people/sees" class="set-act"><input type="hidden" name="on" value="0" /><button class="set-switch" type="submit" role="switch" aria-checked="true"');
    }
  });

  it('a page that does not say what the team sees draws no switch', () => {
    expect(renderPeople({ people: [person('o', 'Sam', true)], justIssued: null }, 'en', null, NOW)).not.toContain('id="sees"');
  });

  it("the route is the owner's alone, and says which way it went", () => {
    const app = webAppSource();
    const r = "app.post('/app/settings/people/sees'";
    const body = app.slice(app.indexOf(r), app.indexOf(r) + 600);
    expect(app.indexOf(r)).toBeGreaterThan(0);
    expect(body).toContain("ownerOnly(req, reply, 'people'");
    expect(body).toContain("on ? 'assigned' : 'everyone'");
    expect(body).toContain("on ? 'sees.flash.on' : 'sees.flash.off'");
  });

  it('a hand-off names the conversation it gives away before it moves it', () => {
    const src = readFileSync(new URL('../../src/conversations/takeover.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/await handingAway\(tx, input\.conversationId\);\s+const repos = tenantRepos\(tx, input\.businessId\);\s+await repos\.conversations\.assign\(cid, to\.id\);/);
  });
});
