import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { webAppSource } from '../web-app-source.js';
import { findMentions, mentionedIds } from '../../src/core/conversation/mentions.js';
import { renderDesk, renderTalk, mentionHtml, teamTabs, DESK_PAGE, TALK_PAGE } from '../../src/api/web/teamTalk.js';
import type { SeatPerson } from '../../src/db/teamSeats.js';
import { roomOf, otherIn } from '../../src/db/teamTalk.js';
import { LOCALES } from '../../src/core/owner/i18n/locale.js';
import { t } from '../../src/api/web/say.js';

/**
 * Rules 177 and 178 (0282) — who "@name" names, My desk and team messages as drawn, and their routes. What the
 * database holds (two people's room, a mention's readers, the card under rule 174, erasure) is proven over Postgres
 * in tests/integration/team-talk.test.ts.
 */
const NOW = new Date('2026-12-14T09:00:00Z');
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c', D = '00000000-0000-4000-8000-00000000000d';
const team = [{ id: A, name: 'Amina Haddad' }, { id: B, name: 'Ana Lima' }, { id: C, name: 'Ana Ruiz' }, { id: D, name: 'Lucía Romero' }];
const seat = (id: string, name: string, isOwner = false): SeatPerson => ({
  id, name, isOwner, kind: 'team', title: null, languages: null, photoAt: null, lastSeenAt: NOW, awayUntil: null, addedAt: NOW,
});
const people = [seat(A, 'Amina Haddad', true), seat(D, 'Lucía Romero')];

describe('rule 177 · who "@name" names', () => {
  const who = (text: string, writer: string | null = null) => mentionedIds(findMentions(text, team, writer));
  it('the whole name, or a first word no one else shares; the longest wins; any case and width', () => {
    expect(who('@amina can you look?')).toEqual([A]);
    expect(who('@Ana Lima and @ana ruiz')).toEqual([B, C]);
    expect(who('@Ana alone')).toEqual([]);
    expect(who('@LUCÍA!')).toEqual([D]);
    expect(who('＠Amina Haddad.')).toEqual([A]);
    expect(who('@lucía and @Lucía Romero again')).toEqual([D]);
  });
  it('an e-mail address names nobody, a name run on into a word names nobody, nobody names themselves', () => {
    expect(who('write to me@amina.com')).toEqual([]);
    expect(who('@aminah')).toEqual([]);
    expect(who('@Amina says hi', A)).toEqual([]);
  });
  it('the text is drawn with each mention marked, and escaped', () => {
    expect(mentionHtml('<b>@Lucía</b> see this', team)).toBe('&lt;b&gt;<mark class="tm-at">@Lucía</mark>&lt;/b&gt; see this');
  });
});

describe('rule 178 · rooms', () => {
  it('two people open the same room, whoever opens it; Everyone has no other person', () => {
    expect(roomOf(D, A)).toBe(roomOf(A, D));
    expect(otherIn(roomOf(A, D), A)).toBe(D);
    expect(otherIn(roomOf(A, D), B)).toBeNull();
    expect(otherIn('everyone', A)).toBeNull();
  });
});

describe('rules 177, 178 · the pages', () => {
  it('in every language: Team, My desk and Messages as one row of tabs, each with what waits', () => {
    for (const l of LOCALES) {
      const tabs = teamTabs(l, 'desk', { mentions: 2, messages: 0 });
      expect(tabs, l).toContain(`href="${DESK_PAGE}"`);
      expect(tabs, l).toContain(`href="${TALK_PAGE}"`);
      expect(tabs, l).toContain('aria-current="page" href="/app/team/desk"');
      expect(tabs.match(/class="tm-n"/g)?.length, l).toBe(1);
    }
  });

  it('My desk: waiting on me, nobody holds (each with Take it), mentions marked new, and here now', () => {
    for (const l of LOCALES) {
      const html = renderDesk({
        me: people[1]!, people, period: 'week', counts: { mentions: 1, messages: 0 }, flash: null, figures: null, before: null,
        waiting: [{ conv: 'c1', customer: 'Ruby Walker', channel: 'whatsapp', lastAt: NOW, waiting: true }],
        nobody: [{ conv: 'c2', customer: 'Freya Morgan', channel: 'instagram', since: NOW }],
        mentions: [{ id: 'm1', at: NOW, byName: 'Amina Haddad', excerpt: '@Lucía she prefers voice notes', seen: false, conv: 'c1', customer: 'Ruby Walker', room: null }],
      }, l, NOW);
      expect(html, l).toContain(t(l, 'desk.waiting.h'));
      expect(html, l).toContain('<form method="post" action="/app/team/take" class="tm-take"><input type="hidden" name="conv" value="c2">');
      expect(html, l).toContain('class="tm-men new"');
      expect(html, l).toContain('<mark class="tm-at">@Lucía</mark>');
      expect(html, l).toContain(`href="${TALK_PAGE}?with=${A}"`);
    }
  });

  it("Messages: a card the reader may open links to it; one they may not says so, without the customer's name", () => {
    const html = renderTalk({
      me: people[1]!, people, room: 'everyone', card: 'c9', counts: { mentions: 0, messages: 0 }, flash: null,
      rooms: [{ room: 'everyone', with: null, lastAt: NOW, last: 'hi', lastBy: 'Amina Haddad', unread: 0 },
        { room: roomOf(A, D), with: A, lastAt: null, last: null, lastBy: null, unread: 2 }],
      messages: [
        { id: '1', at: NOW, authorId: A, author: 'Amina Haddad', body: 'Look @Lucía', card: { conv: 'c9', customer: 'Ruby Walker', channel: 'whatsapp' }, cardHidden: false },
        { id: '2', at: NOW, authorId: A, author: 'Amina Haddad', body: 'And this one', card: null, cardHidden: true },
      ],
      choices: [{ conv: 'c9', customer: 'Ruby Walker', channel: 'whatsapp' }],
    }, 'en', NOW);
    expect(html).toContain('<a class="tm-card" href="/app/inbox/c9#latest">');
    expect(html).toContain(t('en', 'talk.card.hidden'));
    expect(html).toContain('<option value="c9" selected>');
    expect(html).toContain('<input type="hidden" name="room" value="everyone">');
    expect(html).toContain('class="tm-n"');
  });

  it('the routes: desk and messages for anyone on the sales side; Take it checks the customer is still nobody\'s', () => {
    const app = webAppSource();
    expect(app).toContain('app.get(DESK_PAGE,');
    expect(app).toContain('app.get(TALK_PAGE,');
    expect(app).toContain('app.post(TALK_PAGE,');
    expect(app).toContain('isUnclaimed(tx, bid, asked)');
    const migration = readFileSync('migrations/0282_team_talk.sql', 'utf8');
    expect(migration).toContain('team_messages_private');
    expect(migration).toContain("revoke update, delete, truncate on %I from nomi_app");
  });

  it('a conversation names someone in a note, and sends its customer to the team', () => {
    const inbox = readFileSync('src/api/web/inbox.ts', 'utf8');
    expect(inbox).toContain('${mentionHtml(n.text, d.people ?? [])}');
    expect(inbox).toContain("t(locale, 'conv.note.hint')");
    expect(inbox).toContain('href="${esc(talkCard(d.conversationId))}"');
  });
});
