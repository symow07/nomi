import { describe, it, expect } from 'vitest';
import { shell } from '../../src/api/web/layout.js';
import { withWorkspace } from '../../src/api/web/say.js';
import { renderTeamPage, renderSeatPage, renderSeatProfile } from '../../src/api/web/teamSeats.js';
import type { SeatPerson, SeatFigures } from '../../src/db/teamSeats.js';
import { unisolatedFigures } from './isolates.js';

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
  const rail = () => withWorkspace({ name: null, several: false, outreach: false, setup: null }, () =>
    shell({ title: 'x', active: 'inbox', locale: 'en', path: '/app/inbox', bodyHtml: '' }));
  it('is always on the rail, a shop of one included (the owner, 2026-12-12)', () => {
    expect(rail()).toContain('href="/app/team"');
  });
  it('lights on a seat', () => {
    const html = withWorkspace({ name: null, several: false, outreach: false, setup: null }, () => shell({ title: 'x', active: 'team', locale: 'en', path: '/app/team/abc', bodyHtml: '' }));
    expect(html).toMatch(/href="\/app\/team" class="navlink[^"]* active"/);
  });
});

const team = (byPerson: [string, SeatFigures][], o: { before?: [string, SeatFigures][] } = {}) => ({
  byPerson: new Map(byPerson), nomi: figs(40), before: { byPerson: new Map(o.before ?? []), nomi: figs(30) },
  series: new Map(byPerson.map(([id]) => [id, { typed: [1, 2, 3], drafts: [0, 1, 0] }] as const)), nomiSeries: [3, 4, 5],
});
const seatBase = { period: 'week' as const, before: null, series: null, unit: 'day' as const, steps: [], show: 'all' as const, flash: null };

const base = { people: [OWNER, AMINA, BOOKS], period: 'week' as const, holdings: new Map(), waitingForAnyone: 0, flash: null };

describe('rule 172 · who sees whose figures', () => {
  it('the owner sees every person and Nomi as cards, ranked, the accountant apart', () => {
    const html = renderTeamPage({ ...base, me: OWNER.id, seesAll: true, figures: team([[OWNER.id, figs(11)], [AMINA.id, figs(17)]], { before: [[AMINA.id, figs(9)]] }) }, 'en', at);
    expect(html).toContain('Rank by');
    expect(html).toContain('<b>17</b>');
    expect(html).toContain('<b>11</b>');
    expect(html).toContain('<b>40</b>');
    expect(html).toContain('Last week by now: 9');
    expect(html).toContain('Right now');
    expect(html).toContain('Also on the team');
    expect(html).toContain('/app/team/00000000-0000-4000-8000-000000000002');
    // Ranked by replies: Nomi (40), then Amina (17), then Sam (11).
    const byReplies = /<ul class="ts-grid ts-by-replies">([\s\S]*?)<\/ul>/.exec(html)![1]!;
    expect(byReplies.indexOf('Nomi')).toBeLessThan(byReplies.indexOf('Amina'));
    expect(byReplies.indexOf('Amina')).toBeLessThan(byReplies.indexOf('Sam'));
  });
  it('a teammate sees their own figures and no one else’s', () => {
    const html = renderTeamPage({ ...base, me: AMINA.id, seesAll: false, figures: team([[AMINA.id, figs(17)]]) }, 'en', at);
    expect(html).toContain('<b>17</b>');
    expect(html).not.toContain('<b>11</b>');
    expect(html).toContain('Figures: for them, the owner and team leads.');
    expect(html).not.toContain('Who is carrying what');
    expect(html).not.toContain('Rank by');
  });
  it('the owner is told who carries what, and offered one hand-on when someone away has customers waiting', () => {
    const here = { ...AMINA, lastSeenAt: new Date(at.getTime() - 60_000) };
    const html = renderTeamPage({ ...base, people: [OWNER, here, BOOKS], me: OWNER.id, seesAll: true, figures: team([]),
      holdings: new Map([[OWNER.id, { holding: 6, waiting: 4 }], [AMINA.id, { holding: 2, waiting: 0 }]]), waitingForAnyone: 2 }, 'en', at);
    expect(html).toContain('Who is carrying what');
    expect(html).toContain('6 open · 4 waiting');
    expect(html).toContain('Sam is not here, and 4 customers wait on them. Amina is here.');
    expect(html).toContain('action="/app/team/move"');
    expect(html).toContain(`name="person" value="${OWNER.id}"`);
    expect(html).toContain('action="/app/team/take"');
    expect(html).toContain('2 with nobody');
  });
  it('a teammate opening another seat sees the profile only', () => {
    const html = renderSeatPage({ ...seatBase, person: OWNER, me: AMINA.id, full: false, figures: null, holding: null, acts: [], customers: [] }, 'en', at);
    expect(html).toContain('Their figures are seen by them, the owner and team leads.');
    expect(html).not.toContain('Activity');
  });
  it('a changed draft shows what Nomi wrote beside what was sent, and Activity filters by kind', () => {
    const html = renderSeatPage({ ...seatBase, person: AMINA, me: AMINA.id, full: true, figures: figs(3), before: figs(5), holding: { holding: 2, waiting: 1 }, customers: [],
      series: { typed: [1, 0], drafts: [0, 2] }, steps: [new Date('2026-12-07T00:00:00Z'), new Date('2026-12-08T00:00:00Z')], show: 'drafts',
      acts: [{ kind: 'draft_changed', at, conv: 'c1', customer: 'Dana', before: 'It costs 20.', after: 'It costs 18 today.' }] }, 'en', at);
    expect(html).toContain('It costs 20.');
    expect(html).toContain('It costs 18 today.');
    expect(html).toContain('Edit your profile');
    expect(html).toContain('data-k="drafts"');
    expect(html).toMatch(/id="ts-show-drafts" value="drafts" checked/);
    expect(html).toContain('Last week by now: 5');
    expect(html).toContain('class="ts-week"');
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
      const html = renderTeamPage({ ...base, me: OWNER.id, seesAll: true, figures: team([[OWNER.id, figs(2)]]), holdings: new Map([[OWNER.id, { holding: 3, waiting: 2 }]]), waitingForAnyone: 1 }, l, at);
      expect(html).not.toMatch(/seat\.[a-z]/);
      const seat = renderSeatPage({ ...seatBase, person: AMINA, me: AMINA.id, full: true, figures: figs(3), holding: null, customers: [],
        acts: [{ kind: 'note', at, conv: 'c1', customer: 'Dana', text: 'x' }] }, l, at);
      expect(seat).not.toMatch(/seat\.[a-z]/);
    }
  });
  it('isolates every figure in Arabic, on the Team page and on a seat', () => {
    const html = renderTeamPage({ ...base, people: [OWNER, AMINA, BOOKS], me: OWNER.id, seesAll: true,
      figures: team([[OWNER.id, figs(11)], [AMINA.id, figs(0)]], { before: [[AMINA.id, figs(9)]] }),
      holdings: new Map([[OWNER.id, { holding: 3, waiting: 2 }], [AMINA.id, { holding: 0, waiting: 0 }]]), waitingForAnyone: 4 }, 'ar', at);
    expect(unisolatedFigures(html)).toEqual([]);
    const seat = renderSeatPage({ ...seatBase, person: AMINA, me: OWNER.id, full: true, figures: figs(0), before: figs(5),
      holding: { holding: 2, waiting: 0 }, customers: [], acts: [{ kind: 'note', at, conv: 'c1', customer: 'Dana', text: 'x' }] }, 'ar', at);
    expect(unisolatedFigures(seat)).toEqual([]);
  });
  it('alone, the page still opens with the owner and Nomi, and a way to add someone', () => {
    const html = renderTeamPage({ ...base, people: [OWNER], me: OWNER.id, seesAll: true, figures: team([[OWNER.id, figs(2)]]) }, 'en', at);
    expect(html).toContain('class="ts-alone"');
    expect(html).toContain('href="/app/settings/team"');
    const two = renderTeamPage({ ...base, me: OWNER.id, seesAll: true, figures: team([[OWNER.id, figs(2)]]) }, 'en', at);
    expect(two).not.toContain('class="ts-alone"');
  });
});

it('shows the current sending state separately from historical figures and reserves management for owners', () => {
  for (const viewerRole of ['owner','lead','team'] as const) {
    for (const [sending, messagingEnabled, words] of [
      ['alone', false, 'Sending is off'], ['waits', true, 'Replies wait for you'],
      ['stopped', true, 'Replies are stopped'], ['alone', true, 'Replies go out alone'],
    ] as const) withWorkspace({name:null, several:false, outreach:false, setup:null, viewerRole, sending, messagingEnabled}, () => {
      const html = renderTeamPage({...base, me:OWNER.id, seesAll:viewerRole !== 'team', figures:team([])}, 'en', at);
      expect(html).toContain(words);
      expect(html).not.toContain('Answers on its own');
      for (const url of ['/app/settings/team', '/app/settings/team/invite']) {
        expect(html.includes('href="' + url + '"')).toBe(viewerRole === 'owner');
      }
    });
  }
});
