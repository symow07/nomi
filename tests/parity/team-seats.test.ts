import { describe, it, expect } from 'vitest';
import { shell } from '../../src/api/web/layout.js';
import { withWorkspace } from '../../src/api/web/say.js';
import { renderTeamPage, renderSeatPage, renderSeatProfile } from '../../src/api/web/teamSeats.js';
import type { SeatPerson, SeatFigures } from '../../src/db/teamSeats.js';

/** Rule 172 — Team and each person's seat (docs/team/rules/workspaces.md). */
const at = new Date('2026-12-12T10:00:00Z');
const person = (id: string, name: string, o: Partial<SeatPerson> = {}): SeatPerson => ({
  id, name, isOwner: false, kind: 'team', title: null, languages: null, photoAt: null, lastSeenAt: null, awayUntil: null,
  addedAt: new Date('2026-11-01T00:00:00Z'), ...o,
});
const OWNER = person('00000000-0000-4000-8000-000000000001', 'Sam', { isOwner: true });
const AMINA = person('00000000-0000-4000-8000-000000000002', 'Amina', { title: 'Orders', languages: 'English, Arabic' });
const BOOKS = person('00000000-0000-4000-8000-000000000003', 'Lee', { kind: 'accountant' });
const figs = (replies: number): SeatFigures => ({ customers: 1, replies, changed: 2, firstReplySeconds: 300, closed: 1 });

describe('rule 172 · Team on the rail', () => {
  const rail = (teamSize: number) => withWorkspace({ name: null, several: false, outreach: false, setup: null, teamSize }, () =>
    shell({ title: 'x', active: 'inbox', locale: 'en', path: '/app/inbox', bodyHtml: '' }));
  it('a shop of one never meets it; two people or more do', () => {
    expect(rail(1)).not.toContain('href="/app/team"');
    expect(rail(2)).toContain('href="/app/team"');
  });
  it('lights on a seat', () => {
    const html = withWorkspace({ name: null, several: false, outreach: false, setup: null, teamSize: 2 }, () => shell({ title: 'x', active: 'team', locale: 'en', path: '/app/team/abc', bodyHtml: '' }));
    expect(html).toMatch(/href="\/app\/team" class="navlink[^"]* active"/);
  });
});

describe('rule 172 · who sees whose figures', () => {
  const base = {
    people: [OWNER, AMINA, BOOKS], period: 'week' as const, nomi: figs(40), holdings: new Map(), waitingForAnyone: 0, flash: null,
  };
  it('the owner sees every person and Nomi, the accountant apart', () => {
    const html = renderTeamPage({ ...base, me: OWNER.id, seesAll: true, figures: new Map([[OWNER.id, figs(11)], [AMINA.id, figs(17)]]) }, 'en', at);
    expect(html).toContain('Replies sent');
    expect(html).toContain('>17<');
    expect(html).toContain('>11<');
    expect(html).toContain('>40<');
    expect(html).toContain('Also on the team');
    expect(html).toContain('/app/team/00000000-0000-4000-8000-000000000002');
  });
  it('a teammate sees their own figures and no one else’s', () => {
    const html = renderTeamPage({ ...base, me: AMINA.id, seesAll: false, figures: new Map([[AMINA.id, figs(17)]]) }, 'en', at);
    expect(html).toContain('Your figures');
    expect(html).toContain('17');
    expect(html).not.toContain('>11<');
    expect(html).not.toContain('Replies sent</th>');
  });
  it('a teammate opening another seat sees the profile only', () => {
    const html = renderSeatPage({ person: OWNER, me: AMINA.id, full: false, period: 'week', figures: null, holding: null, acts: [], customers: [], flash: null }, 'en', at);
    expect(html).toContain('Their figures are seen by them, the owner and team leads.');
    expect(html).not.toContain('Activity');
  });
  it('a changed draft shows what Nomi wrote beside what was sent', () => {
    const html = renderSeatPage({ person: AMINA, me: AMINA.id, full: true, period: 'week', figures: figs(3), holding: { holding: 2, waiting: 1 }, customers: [], flash: null,
      acts: [{ kind: 'draft_changed', at, conv: 'c1', customer: 'Dana', before: 'It costs 20.', after: 'It costs 18 today.' }] }, 'en', at);
    expect(html).toContain('It costs 20.');
    expect(html).toContain('It costs 18 today.');
    expect(html).toContain('Edit your profile');
    expect(html).toContain('2 open · 1 waiting');
  });
  it('the profile form is the person’s own: what they do, languages, a photo', () => {
    const html = renderSeatProfile(AMINA, 'en', null);
    expect(html).toContain('name="title"');
    expect(html).toContain('name="languages"');
    expect(html).toContain('enctype="multipart/form-data"');
    expect(html).toContain('value="Orders"');
  });
  it('draws in every language with no missing words', () => {
    for (const l of ['en', 'zh', 'ar', 'es', 'fr'] as const) {
      const html = renderTeamPage({ ...base, me: OWNER.id, seesAll: true, figures: new Map() }, l, at);
      expect(html).not.toMatch(/seat\.[a-z]/);
    }
  });
});
