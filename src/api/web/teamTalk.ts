import type { Locale } from '../../core/owner/i18n/locale.js';
import { emojiMark } from './emojiMark.js';
import type { SeatCustomer, SeatFigures, SeatPerson, TeamPeriod } from '../../db/teamSeats.js';
import type { CardChoice, DeskCustomer, MentionRow, RoomRow, TeamMessage } from '../../db/teamTalk.js';
import { EVERYONE, MESSAGE_MAX, otherIn } from '../../db/teamTalk.js';
import { findMentions, type MentionPerson } from '../../core/conversation/mentions.js';
import { esc, conversationUrl } from './layout.js';
import { channelMark } from './splitInbox.js';
import { channelName } from './inbox.js';
import { icon } from './icons.js';
import { t, tn } from './say.js';
import { flashBanner, type Flash } from './flash.js';
import * as show from './values.js';
import {
  TEAM_PAGE, DESK_PAGE, TALK_PAGE, talkWith, teamTabs, type TeamCounts, seatFace, seatHref, isHere, toneOf, firstName, presenceShort, FIGS, FIG_LABEL, figOf, figText, beforeLine,
} from './teamSeats.js';

/**
 * MY DESK AND TEAM MESSAGES (rules 177 and 178; the owner, 2026-12-12: "build team chat too, with @mentions").
 *
 *   - My desk (`/app/team/desk`): what waits on the signed-in person, what waits on nobody (one tap takes it), who
 *     named them, their own week, and who is here.
 *   - Messages (`/app/team/messages`): Everyone, and one room with each teammate. A message may carry one customer as
 *     a card; whoever may not open that customer (rule 174) reads the words and "a customer you can't open".
 *
 * Team, My desk and Messages share one row of tabs, and the rail counts what waits from the team (mentions not seen,
 * messages not read).
 */

export { DESK_PAGE, TALK_PAGE, talkWith, teamTabs, type TeamCounts } from './teamSeats.js';
/** Messages, with this customer chosen as the card ("Send to the team" on a conversation). */
export const talkCard = (conv: string): string => `${TALK_PAGE}?card=${encodeURIComponent(conv)}`;

/** The text of a note or a message, with each "@name" of someone on the team marked. */
export function mentionHtml(text: string, people: readonly MentionPerson[]): string {
  const s = text.normalize('NFKC');
  let out = '', at = 0;
  for (const h of findMentions(s, people)) {
    out += `${esc(s.slice(at, h.start))}<mark class="tm-at">${esc(s.slice(h.start, h.end))}</mark>`;
    at = h.end;
  }
  return out + esc(s.slice(at));
}

const customerOf = (locale: Locale, c: string | null): string => c ?? t(locale, 'common.buyer');

export type DeskView = {
  readonly me: SeatPerson;
  readonly people: readonly SeatPerson[];
  readonly waiting: readonly SeatCustomer[];
  readonly nobody: readonly DeskCustomer[];
  readonly mentions: readonly MentionRow[];
  readonly figures: SeatFigures | null;
  readonly before: SeatFigures | null;
  readonly period: TeamPeriod;
  readonly counts: TeamCounts;
  readonly flash: Flash | null;
};

export function renderDesk(v: DeskView, locale: Locale, now: Date): string {
  const people = v.people.filter((p) => p.kind !== 'accountant');
  const row = (conv: string, customer: string | null, channel: string, at: Date | null, tail: string) =>
    `<li class="tm-row"><a class="ts-hold" href="${esc(conversationUrl(conv))}">${channelMark(channel, 'rc-chm')}<span class="ts-hold-n"><bdi>${esc(customerOf(locale, customer))}</bdi><span class="caption muted">${esc(channelName(locale, channel))}${
      at ? ` · ${esc(show.shortWhen(locale, at, now))}` : ''}</span></span></a>${tail}</li>`;

  const waiting = `<section class="ts-panel tm-sec" aria-labelledby="tm-wait-h"><h2 id="tm-wait-h" class="rc-h2">${esc(t(locale, 'desk.waiting.h'))}${v.waiting.length
    ? ` <span class="ts-count">${esc(show.count(locale, v.waiting.length))}</span>` : ''}</h2>${v.waiting.length
    ? `<ul class="ts-holds-list">${v.waiting.map((c) => row(c.conv, c.customer, c.channel, c.lastAt, `<span class="ts-wait">${esc(t(locale, 'seat.holds.waiting'))}</span>`)).join('')}</ul>`
    : `<p class="muted">${esc(t(locale, 'desk.waiting.none'))}</p>`}</section>`;

  const take = (conv: string) => `<form method="post" action="${TEAM_PAGE}/take" class="tm-take"><input type="hidden" name="conv" value="${esc(conv)}"><button class="btn" type="submit">${esc(t(locale, 'desk.take'))}</button></form>`;
  const nobody = `<section class="ts-panel tm-sec" aria-labelledby="tm-nobody-h"><h2 id="tm-nobody-h" class="rc-h2">${esc(t(locale, 'desk.nobody.h'))}${v.nobody.length
    ? ` <span class="ts-count">${esc(show.count(locale, v.nobody.length))}</span>` : ''}</h2>${v.nobody.length
    ? `<ul class="ts-holds-list">${v.nobody.map((c) => row(c.conv, c.customer, c.channel, c.since, take(c.conv))).join('')}</ul>`
    : `<p class="muted">${esc(t(locale, 'desk.nobody.none'))}</p>`}</section>`;

  const where = (m: MentionRow): { text: string; href: string } => {
    if (m.room) {
      const other = otherIn(m.room, v.me.id);
      return m.room === EVERYONE
        ? { text: t(locale, 'desk.mention.everyone', { by: m.byName }), href: TALK_PAGE }
        : { text: t(locale, 'desk.mention.toYou', { by: m.byName }), href: other ? talkWith(other) : TALK_PAGE };
    }
    return m.conv
      ? { text: t(locale, 'desk.mention.note', { by: m.byName, customer: customerOf(locale, m.customer) }), href: conversationUrl(m.conv) }
      : { text: t(locale, 'desk.mention.hidden', { by: m.byName }), href: DESK_PAGE };
  };
  const mentions = `<section class="ts-panel tm-sec" aria-labelledby="tm-men-h"><h2 id="tm-men-h" class="rc-h2">${esc(t(locale, 'desk.mentions.h'))}</h2>${v.mentions.length
    ? `<ol class="tm-mentions">${v.mentions.map((m) => { const w = where(m); return `<li class="tm-men${m.seen ? '' : ' new'}"><a href="${esc(w.href)}"><span class="tm-men-h">${
      m.seen ? '' : `<span class="tm-new">${esc(t(locale, 'desk.mention.new'))}</span>`}<span>${esc(w.text)}</span><time class="rc-time" datetime="${m.at.toISOString()}">${esc(show.shortWhen(locale, m.at, now))}</time></span><span class="tm-men-x"><bdi>${mentionHtml(m.excerpt, people)}</bdi></span></a></li>`; }).join('')}</ol>`
    : `<p class="muted">${esc(t(locale, 'desk.mentions.none'))}</p>`}</section>`;

  const f = v.figures, b = v.before;
  const tile = (k: typeof FIGS[number]) => `<div class="ts-kp"><p class="ts-kp-l">${esc(t(locale, FIG_LABEL[k]))}</p><p class="ts-kp-v">${esc(figText(locale, k, figOf(f ?? undefined, k)))}</p>${beforeLine(locale, k, v.period, figOf(f ?? undefined, k), figOf(b ?? undefined, k))}</div>`;
  const week = f ? `<section class="ts-figs tm-week ${toneOf(v.me.id)}" aria-labelledby="tm-week-h"><div class="ts-sh"><h2 id="tm-week-h">${esc(t(locale, 'desk.week.h'))}</h2><a class="ts-in-go" href="${esc(seatHref(v.me.id))}">${esc(t(locale, 'desk.week.more'))}</a></div>
    <div class="ts-kpis">${FIGS.map(tile).join('')}</div></section>` : '';

  const here = people.filter((p) => p.id !== v.me.id && isHere(p, now));
  const herePanel = `<section class="ts-panel tm-sec" aria-labelledby="tm-here-h"><h2 id="tm-here-h" class="rc-h2">${esc(t(locale, 'desk.here.h'))}</h2>${here.length
    ? `<ul class="tm-here">${here.map((p) => `<li class="${toneOf(p.id)}">${seatFace(p, 's', 'ts-face')}<span class="ts-hold-n"><bdi>${esc(p.name)}</bdi><span class="caption muted">${esc(presenceShort(locale, p, now))}</span></span><a class="tm-say" href="${esc(talkWith(p.id))}">${esc(t(locale, 'talk.write.to', { person: firstName(p.name) }))}</a></li>`).join('')}</ul>`
    : `<p class="muted">${esc(t(locale, 'desk.here.none'))}</p>`}</section>`;

  const top = `<header class="results-header ts-header"><div class="ts-title"><h1 class="page"><bdi>${esc(t(locale, 'desk.title'))}</bdi></h1>
    <p class="caption muted"><bdi>${esc(t(locale, 'desk.lead'))}</bdi></p></div></header>`;
  return `<div class="results-page team-page tm-desk">${teamTabs(locale, 'desk', v.counts)}${top}${flashBanner(v.flash)}${week}
    <div class="tm-cols"><div class="tm-col">${waiting}${nobody}</div><div class="tm-col">${mentions}${herePanel}</div></div></div>`;
}

export type TalkView = {
  readonly me: SeatPerson;
  readonly people: readonly SeatPerson[];
  readonly rooms: readonly RoomRow[];
  readonly room: string;
  readonly messages: readonly TeamMessage[];
  readonly choices: readonly CardChoice[];
  /** A customer to show, from "Send to the team" on a conversation. */
  readonly card: string | null;
  readonly counts: TeamCounts;
  readonly flash: Flash | null;
};

export function renderTalk(v: TalkView, locale: Locale, now: Date): string {
  const byId = new Map(v.people.map((p) => [p.id, p]));
  const people = v.people.filter((p) => p.kind !== 'accountant');
  const roomName = (r: string) => { const o = otherIn(r, v.me.id); const p = o ? byId.get(o) : undefined; return p ? p.name : t(locale, 'talk.room.everyone'); };
  const roomHref = (r: string) => { const o = otherIn(r, v.me.id); return o ? talkWith(o) : TALK_PAGE; };

  const roomFace = (r: RoomRow) => {
    const p = r.with ? byId.get(r.with) : undefined;
    return p ? seatFace(p, 's', 'ts-face') : `<span class="tm-all" aria-hidden="true">${icon('people', 'tm-all-ic')}</span>`;
  };
  const list = `<nav class="tm-rooms" aria-label="${esc(t(locale, 'talk.rooms'))}"><ul>${v.rooms.map((r) => {
    const p = r.with ? byId.get(r.with) : undefined;
    const sub = r.last ? `${r.lastBy ? `${firstName(r.lastBy)}: ` : ''}${r.last.replace(/\s+/g, ' ').slice(0, 80)}`
      : p ? presenceShort(locale, p, now) : t(locale, 'talk.room.everyone.p');
    return `<li><a class="tm-room${r.room === v.room ? ' on' : ''}${p ? ` ${toneOf(p.id)}` : ''}"${r.room === v.room ? ' aria-current="page"' : ''} href="${esc(roomHref(r.room))}">${roomFace(r)}<span class="ts-hold-n"><bdi>${esc(roomName(r.room))}</bdi><span class="caption muted"><bdi>${esc(sub)}</bdi></span></span>${
      r.unread > 0 ? `<span class="tm-n" aria-label="${esc(tn(locale, 'talk.new.aria', r.unread, { n: show.count(locale, r.unread) }))}">${esc(show.railFigure(locale, r.unread))}</span>` : ''}</a></li>`;
  }).join('')}</ul></nav>`;

  const card = (m: TeamMessage) => m.card
    ? `<a class="tm-card" href="${esc(conversationUrl(m.card.conv))}">${channelMark(m.card.channel, 'rc-chm')}<span class="ts-hold-n"><bdi>${esc(customerOf(locale, m.card.customer))}</bdi><span class="caption muted">${esc(channelName(locale, m.card.channel))} · ${esc(t(locale, 'talk.card.open'))}</span></span></a>`
    : m.cardHidden ? `<p class="tm-card tm-card-off caption muted"><span>${esc(t(locale, 'talk.card.hidden'))}</span></p>` : '';
  const said = (m: TeamMessage) => {
    const p = byId.get(m.authorId);
    const mine = m.authorId === v.me.id;
    return `<li class="tm-msg${mine ? ' mine' : ''} ${toneOf(m.authorId)}">${p ? seatFace(p, 's', 'ts-face') : ''}<div class="tm-b"><p class="tm-h"><bdi>${esc(mine ? t(locale, 'seat.you') : m.author)}</bdi><time class="rc-time" datetime="${m.at.toISOString()}">${esc(show.shortWhen(locale, m.at, now))}</time></p>
      <p class="tm-text" dir="auto">${mentionHtml(m.body, people)}</p>${card(m)}</div></li>`;
  };
  const thread = v.messages.length ? `<ol class="tm-thread">${v.messages.map(said).join('')}</ol>` : `<p class="muted tm-empty">${emojiMark('empty.talk')}${esc(t(locale, 'talk.empty'))}</p>`;

  const other = otherIn(v.room, v.me.id);
  const otherP = other ? byId.get(other) : undefined;
  const options = [`<option value="">${esc(t(locale, 'talk.card.none'))}</option>`, ...v.choices.map((c) =>
    `<option value="${esc(c.conv)}"${c.conv === v.card ? ' selected' : ''}>${esc(`${customerOf(locale, c.customer)} · ${channelName(locale, c.channel)}`)}</option>`)].join('');
  const write = `<form class="tm-write" method="post" action="${TALK_PAGE}"><input type="hidden" name="room" value="${esc(v.room)}">
    <label class="sa-vh" for="tm-body">${esc(t(locale, 'talk.write.label'))}</label>
    <textarea id="tm-body" name="body" rows="3" maxlength="${MESSAGE_MAX}" required placeholder="${esc(otherP ? t(locale, 'talk.write.placeholder.one', { person: firstName(otherP.name) }) : t(locale, 'talk.write.placeholder.all'))}"></textarea>
    <div class="tm-write-row"><label class="tm-pick"><span class="caption muted">${esc(t(locale, 'talk.card.label'))}</span><select name="conv">${options}</select></label><button class="btn send" type="submit">${esc(t(locale, 'talk.send'))}</button></div></form>`;

  const head = `<div class="tm-room-h">${otherP ? `<a class="tm-who ${toneOf(otherP.id)}" href="${esc(seatHref(otherP.id))}">${seatFace(otherP, 's', 'ts-face')}<span class="ts-hold-n"><bdi>${esc(otherP.name)}</bdi><span class="caption muted">${esc(presenceShort(locale, otherP, now))}</span></span></a>`
    : `<span class="tm-who"><span class="tm-all" aria-hidden="true">${icon('people', 'tm-all-ic')}</span><span class="ts-hold-n"><bdi>${esc(t(locale, 'talk.room.everyone'))}</bdi><span class="caption muted">${esc(tn(locale, 'talk.room.people', people.length, { n: show.count(locale, people.length) }))}</span></span></span>`}</div>`;

  const top = `<header class="results-header ts-header"><div class="ts-title"><h1 class="page"><bdi>${esc(t(locale, 'talk.title'))}</bdi></h1>
    <p class="caption muted"><bdi>${esc(t(locale, 'talk.lead'))}</bdi></p></div></header>`;
  return `<div class="results-page team-page tm-talk">${teamTabs(locale, 'messages', v.counts)}${top}${flashBanner(v.flash)}
    <div class="tm-split">${list}<section class="ts-panel tm-room-p" aria-label="${esc(roomName(v.room))}">${head}${thread}${write}</section></div></div>`;
}
