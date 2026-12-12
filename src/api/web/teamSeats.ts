import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { SeatAct, SeatCustomer, SeatFigures, SeatHolding, SeatPerson, TeamPeriod } from '../../db/teamSeats.js';
import { TITLE_MAX, LANGUAGES_MAX } from '../../db/teamSeats.js';
import { esc, back, deeper, conversationUrl } from './layout.js';
import { tintOf, initialOf, FACE_PX, type FaceSize } from './faces.js';
import { agentMark } from './agentMark.js';
import { channelMark } from './splitInbox.js';
import { channelName } from './inbox.js';
import { icon } from './icons.js';
import { t, tn, assistantName } from './say.js';
import { flashBanner, type Flash } from './flash.js';
import { metric, metrics } from './patterns.js';
import { fieldRow } from './rows.js';
import { setSection } from './settingsPage.js';
import { duration } from './reports.js';
import * as show from './values.js';

/**
 * TEAM SEATS (rule 172; the owner, 2026-12-12: "a team page where the owner … can see all of his team members and
 * their contributions … every team member gets a seat … each one of them has a profile").
 *
 * Two pages and a form:
 *   - Team (`/app/team`): everyone on the sales side, Nomi as a row of its own, and who does what. The owner and a
 *     team lead see every person's figures; anyone else sees their own figures and the others' profiles only (the
 *     owner's pick: a teammate's numbers are off by default).
 *   - A seat (`/app/team/:id`): the person's profile card, their figures, what they hold now and what they did.
 *   - Your profile (`/app/team/profile`): what you do, the languages you answer in, a photo.
 *
 * The rail draws Team only at two people or more, so a shop of one never meets it (`teamSize`, say.ts).
 */

export const TEAM_PAGE = '/app/team';
export const TEAM_PROFILE_PAGE = '/app/team/profile';
export const seatHref = (id: string): string => `${TEAM_PAGE}/${encodeURIComponent(id)}`;
export const seatPhotoHref = (id: string, at: Date): string => `${seatHref(id)}/photo?v=${at.getTime()}`;

const words = (text: string): string => `<bdi>${esc(text)}</bdi>`;

/** A person's face: their photo when they chose one, else their initial on their own tint (as a customer's). */
export function seatFace(p: Pick<SeatPerson, 'id' | 'name' | 'photoAt'>, size: FaceSize = 'm', extra = ''): string {
  const initial = initialOf(p.name);
  const ground = `<span class="face-i">${initial ? esc(initial) : icon('person', 'fi')}</span>`;
  const photo = p.photoAt
    ? `<img class="face-p" src="${esc(seatPhotoHref(p.id, p.photoAt))}" alt="" width="${FACE_PX[size]}" height="${FACE_PX[size]}" loading="lazy" decoding="async">`
    : '';
  return `<span class="face face-${size} t${tintOf(p.id)}${extra ? ` ${esc(extra)}` : ''}" aria-hidden="true">${ground}${photo}</span>`;
}

const roleOf = (locale: Locale, p: Pick<SeatPerson, 'isOwner' | 'kind'>): string =>
  t(locale, p.isOwner ? 'team.role.owner' : p.kind === 'accountant' ? 'people.kind.accountant'
    : p.kind === 'lead' ? 'team.role.lead' : 'team.role.team');

const ONLINE_MS = 5 * 60_000;
const isHere = (p: Pick<SeatPerson, 'lastSeenAt'>, now: Date): boolean =>
  p.lastSeenAt !== null && now.getTime() - p.lastSeenAt.getTime() < ONLINE_MS;
const presence = (locale: Locale, p: Pick<SeatPerson, 'lastSeenAt'>, now: Date): string => isHere(p, now)
  ? `<span class="ts-here">${esc(t(locale, 'people.online'))}</span>`
  : `<span class="muted">${esc(p.lastSeenAt ? t(locale, 'people.lastSeen', { when: show.when(locale, p.lastSeenAt, now) }) : t(locale, 'people.notSeen'))}</span>`;

const periodTabs = (locale: Locale, base: string, period: TeamPeriod): string =>
  `<div class="tabs ts-tabs">${(['today', 'week', 'month'] as const).map((p) =>
    `<a class="tab${p === period ? ' on' : ''}"${p === period ? ' aria-current="page"' : ''} href="${esc(p === 'week' ? base : `${base}?period=${p}`)}">${esc(t(locale, `reports.period.${p}`))}</a>`).join('')}</div>`;

const figureCells = (locale: Locale, f: SeatFigures | undefined, h: SeatHolding | undefined, nomi = false): string => {
  const cell = (k: MessageKey, body: string): string => `<td class="ts-n"><span class="tm-k" aria-hidden="true">${esc(t(locale, k))}</span>${body}</td>`;
  const n = (x: number) => esc(show.count(locale, x));
  const x = f ?? { customers: 0, replies: 0, changed: 0, firstReplySeconds: null, closed: 0 };
  return cell('seat.col.customers', n(x.customers)) + cell('seat.col.replies', n(x.replies))
    + cell('seat.col.changed', nomi ? '—' : n(x.changed))
    + cell('seat.col.first', x.firstReplySeconds === null ? '—' : esc(duration(locale, x.firstReplySeconds)))
    + cell('seat.col.closed', nomi ? '—' : n(x.closed))
    + cell('seat.col.holding', nomi ? '—' : h && h.holding > 0
      ? esc(t(locale, 'seat.holding', { n: show.count(locale, h.holding), w: show.count(locale, h.waiting) })) : '0');
};

export type TeamPageView = {
  readonly people: readonly SeatPerson[];
  readonly me: string;
  /** The owner or a team lead: every person's figures. */
  readonly seesAll: boolean;
  readonly period: TeamPeriod;
  readonly figures: ReadonlyMap<string, SeatFigures>;
  readonly nomi: SeatFigures;
  readonly holdings: ReadonlyMap<string, SeatHolding>;
  readonly waitingForAnyone: number;
  readonly flash: Flash | null;
};

export function renderTeamPage(v: TeamPageView, locale: Locale, now: Date): string {
  const name = assistantName(locale);
  const sales = v.people.filter((p) => p.kind !== 'accountant');
  const others = v.people.filter((p) => p.kind === 'accountant');
  const who = (p: SeatPerson): string => `<th scope="row"><a class="ts-who" href="${esc(seatHref(p.id))}">${seatFace(p, 's')}<span class="ts-id"><span class="ts-name"><bdi>${esc(p.name)}</bdi>${
    p.id === v.me ? ` <span class="ts-you">${esc(t(locale, 'seat.you'))}</span>` : ''}</span><span class="caption muted">${esc(p.title ?? roleOf(locale, p))}</span></span></a></th>`;
  const nomiWho = `<th scope="row"><a class="ts-who" href="/app/assistant/activity" aria-label="${esc(t(locale, 'seat.nomi.open', { name }))}"><span class="ts-agent">${agentMark(32, 'ts-am')}</span><span class="ts-id"><span class="ts-name"><bdi>${esc(name)}</bdi></span><span class="caption muted">${esc(t(locale, 'seat.nomi.role'))}</span></span></a></th>`;
  const head = (k: MessageKey) => `<th scope="col">${esc(t(locale, k))}</th>`;

  const top = `<header class="results-header ts-header"><h1 class="page">${words(t(locale, 'nav.team'))}</h1>
    ${v.seesAll ? periodTabs(locale, TEAM_PAGE, v.period) : ''}
    <p class="caption muted">${words(t(locale, v.seesAll ? 'seat.caption.all' : 'seat.caption.own'))}</p></header>${flashBanner(v.flash)}`;
  const anyone = v.waitingForAnyone > 0
    ? `<p class="set-note ts-anyone"><span>${esc(tn(locale, 'seat.waiting.anyone', v.waitingForAnyone, { n: show.count(locale, v.waitingForAnyone) }))}</span><a href="/app/inbox?filter=unassigned">${esc(t(locale, 'seat.waiting.open'))}</a></p>` : '';

  let table: string;
  let mine = '';
  if (v.seesAll) {
    table = `<table class="team-table ts-table"><caption class="sa-vh">${esc(t(locale, 'nav.team'))}</caption>
      <thead><tr>${head('seat.col.person')}${head('seat.col.customers')}${head('seat.col.replies')}${head('seat.col.changed')}${head('seat.col.first')}${head('seat.col.closed')}${head('seat.col.holding')}</tr></thead>
      <tbody>${sales.map((p) => `<tr class="tm">${who(p)}${figureCells(locale, v.figures.get(p.id), v.holdings.get(p.id))}</tr>`).join('')}
      <tr class="tm ts-nomi">${nomiWho}${figureCells(locale, v.nomi, undefined, true)}</tr></tbody></table>`;
  } else {
    // A teammate: their own figures, then the team's profiles without figures (the owner's pick, 2026-12-12).
    const f = v.figures.get(v.me), h = v.holdings.get(v.me);
    const row = (k: MessageKey, value: string) => metric(t(locale, k), esc(value));
    mine = f ? `<section class="ts-mine" aria-labelledby="ts-mine-h"><div class="ts-mine-h"><h2 id="ts-mine-h">${esc(t(locale, 'seat.yours'))}</h2>${periodTabs(locale, TEAM_PAGE, v.period)}</div>${metrics([
      row('seat.col.customers', show.count(locale, f.customers)), row('seat.col.replies', show.count(locale, f.replies)),
      row('seat.col.changed', show.count(locale, f.changed)),
      row('seat.col.first', f.firstReplySeconds === null ? '—' : duration(locale, f.firstReplySeconds)),
      row('seat.col.closed', show.count(locale, f.closed)),
      row('seat.col.holding', h && h.holding > 0 ? t(locale, 'seat.holding', { n: show.count(locale, h.holding), w: show.count(locale, h.waiting) }) : '0'),
    ])}</section>` : '';
    const cell = (k: MessageKey, body: string) => `<td><span class="tm-k" aria-hidden="true">${esc(t(locale, k))}</span>${body}</td>`;
    table = `<table class="team-table ts-table ts-plain"><caption class="sa-vh">${esc(t(locale, 'nav.team'))}</caption>
      <thead><tr>${head('seat.col.person')}${head('seat.col.role')}${head('seat.col.here')}</tr></thead>
      <tbody>${sales.map((p) => `<tr class="tm">${who(p)}${cell('seat.col.role', esc(roleOf(locale, p)))}${cell('seat.col.here', `<span class="caption">${presence(locale, p, now)}</span>`)}</tr>`).join('')}
      <tr class="tm ts-nomi">${nomiWho}${cell('seat.col.role', esc(t(locale, 'seat.nomi.role')))}${cell('seat.col.here', '')}</tr></tbody></table>`;
  }
  const also = others.length ? `<section class="ts-also" aria-labelledby="ts-also-h"><h2 id="ts-also-h">${esc(t(locale, 'seat.others'))}</h2><ul class="ts-also-list">${others.map((p) =>
    `<li>${seatFace(p, 's')}<span class="ts-id"><span class="ts-name"><bdi>${esc(p.name)}</bdi></span><span class="caption muted">${esc(roleOf(locale, p))} · ${esc(t(locale, 'seat.accountant.books'))}</span></span></li>`).join('')}</ul></section>` : '';
  return `<div class="results-page team-page">${top}${anyone}${mine}<section class="ts-people">${table}</section>${also}
    <p class="caption muted ts-private">${esc(t(locale, 'seat.private'))}</p>
    <p class="ts-doors">${deeper(TEAM_PROFILE_PAGE, t(locale, 'seat.edit'))}</p></div>`;
}

export type SeatPageView = {
  readonly person: SeatPerson;
  readonly me: string;
  /** Their figures, activity and customers: the person themselves, the owner, a team lead. */
  readonly full: boolean;
  readonly period: TeamPeriod;
  readonly figures: SeatFigures | null;
  readonly holding: SeatHolding | null;
  readonly acts: readonly SeatAct[];
  readonly customers: readonly SeatCustomer[];
  readonly flash: Flash | null;
};

/** How many held conversations a seat lists before folding the rest. */
const HOLDS_SHOWN = 6;

export function renderSeatPage(v: SeatPageView, locale: Locale, now: Date): string {
  const p = v.person, name = assistantName(locale);
  const customer = (c: string | null) => c ?? t(locale, 'common.buyer');
  const actText = (a: SeatAct): string => {
    const base = { customer: customer(a.customer), name };
    switch (a.kind) {
      case 'replied': return tn(locale, 'seat.act.replied', a.n, { ...base, n: show.count(locale, a.n) });
      case 'handed': return a.to ? t(locale, 'seat.act.handed', { ...base, to: a.to }) : t(locale, 'seat.act.handed_someone', base);
      case 'note': return t(locale, 'seat.act.note', base);
      default: return t(locale, `seat.act.${a.kind}` as MessageKey, base);
    }
  };
  const mark = (a: SeatAct): string => a.kind === 'draft_sent' || a.kind === 'draft_changed' || a.kind === 'draft_dropped' || a.kind === 'handed_back'
    ? agentMark(24, 'rc-am') : seatFace(p, 'xs');
  const said = (text: string | null) => text?.trim() ? `<p class="rc-said"><bdi>${esc(text.trim().slice(0, 600))}</bdi></p>` : '';
  const extra = (a: SeatAct): string => a.kind === 'draft_changed' && (a.before || a.after)
    ? `<div class="ts-diff"><div class="ts-was"><p class="ts-diff-h">${esc(t(locale, 'seat.act.before', { name }))}</p>${said(a.before)}</div><div class="ts-now"><p class="ts-diff-h">${esc(t(locale, 'seat.act.after'))}</p>${said(a.after)}</div></div>`
    : a.kind === 'note' ? said(a.text) : '';
  const event = (a: SeatAct): string => `<li class="rc-ev"><span class="rc-mark">${mark(a)}</span><div class="rc-ev-b"><p class="rc-ev-h"><a href="${esc(conversationUrl(a.conv))}">${esc(actText(a))}</a><time class="rc-time" datetime="${a.at.toISOString()}">${esc(show.time(locale, a.at))}</time></p>${extra(a)}</div></li>`;
  const days: { head: string; acts: SeatAct[] }[] = [];
  for (const a of v.acts) {
    const today = show.dayLong(locale, now), yesterday = show.dayLong(locale, new Date(now.getTime() - 86_400_000));
    const d = show.dayLong(locale, a.at);
    const head = d === today ? t(locale, 'rec.today') : d === yesterday ? t(locale, 'rec.yesterday') : d;
    const last = days[days.length - 1];
    if (last && last.head === head) last.acts.push(a); else days.push({ head, acts: [a] });
  }
  const activity = days.length
    ? `<ol class="rc-days">${days.map((d) => `<li class="rc-day"><h3 class="rc-day-h">${esc(d.head)}</h3><ol class="rc-evs">${d.acts.map(event).join('')}</ol></li>`).join('')}</ol>`
    : `<p class="muted">${esc(t(locale, 'seat.activity.none'))}</p>`;

  const f = v.figures, h = v.holding;
  const row = (k: MessageKey, value: string) => metric(t(locale, k), esc(value));
  const figures = v.full && f ? `<section class="ts-figs" aria-labelledby="ts-figs-h"><div class="ts-mine-h"><h2 id="ts-figs-h" class="rc-h2">${esc(t(locale, `reports.period.${v.period}`))}</h2>${periodTabs(locale, seatHref(p.id), v.period)}</div>${metrics([
    row('seat.col.customers', show.count(locale, f.customers)), row('seat.col.replies', show.count(locale, f.replies)),
    row('seat.col.changed', show.count(locale, f.changed)),
    row('seat.col.first', f.firstReplySeconds === null ? '—' : duration(locale, f.firstReplySeconds)),
    row('seat.col.closed', show.count(locale, f.closed)),
    row('seat.col.holding', h && h.holding > 0 ? t(locale, 'seat.holding', { n: show.count(locale, h.holding), w: show.count(locale, h.waiting) }) : '0'),
  ])}</section>` : '';
  const holdList = (list: readonly SeatCustomer[]) => `<ul class="ts-holds-list">${list.map((c) => `<li><a class="ts-hold" href="${esc(conversationUrl(c.conv))}">${channelMark(c.channel, 'rc-chm')}<span class="ts-hold-n"><bdi>${esc(customer(c.customer))}</bdi><span class="caption muted">${esc(channelName(locale, c.channel))}${c.lastAt ? ` · ${esc(show.shortWhen(locale, c.lastAt, now))}` : ''}</span></span>${
    c.waiting ? `<span class="ts-wait">${esc(t(locale, 'seat.holds.waiting'))}</span>` : ''}</a></li>`).join('')}</ul>`;
  // The first few, waiting first; the rest folded, so Activity is never pushed far down the page.
  const holds = v.full ? `<section class="ts-holds" aria-labelledby="ts-holds-h"><h2 id="ts-holds-h" class="rc-h2">${esc(t(locale, 'seat.holds'))}</h2>${v.customers.length
    ? holdList(v.customers.slice(0, HOLDS_SHOWN)) + (v.customers.length > HOLDS_SHOWN
      ? `<details class="ts-more"><summary>${esc(t(locale, 'seat.holds.more', { n: show.count(locale, v.customers.length - HOLDS_SHOWN) }))}</summary>${holdList(v.customers.slice(HOLDS_SHOWN))}</details>` : '')
    : `<p class="muted">${esc(t(locale, 'seat.holds.none'))}</p>`}</section>` : '';

  const facts = [
    p.languages ? `<span>${icon('language', 'rc-ic')}${esc(t(locale, 'seat.languages', { languages: p.languages }))}</span>` : '',
    `<span>${icon('calendar', 'rc-ic')}${esc(t(locale, 'seat.since', { date: show.date(locale, p.addedAt) }))}</span>`,
  ].filter(Boolean).join('');
  const side = `<aside class="ca-side ts-side"><div class="rc-card">
      <div class="rc-cover" aria-hidden="true"></div>
      <div class="rc-id">${seatFace(p, 'xl', 'rc-face')}<h2 class="rc-name"><bdi>${esc(p.name)}</bdi></h2>
        <p class="rc-role">${esc(p.title ? `${p.title} · ${roleOf(locale, p)}` : roleOf(locale, p))}</p>
        <p class="rc-where ts-facts">${facts}</p>
        <p class="caption">${presence(locale, p, now)}</p>
        ${p.id === v.me ? `<p class="ts-edit">${deeper(TEAM_PROFILE_PAGE, t(locale, 'seat.edit'))}</p>` : ''}</div></div></aside>`;
  const main = v.full
    ? `${figures}${holds}<section class="rc-story" aria-labelledby="ts-act-h"><h2 id="ts-act-h" class="rc-h2">${esc(t(locale, 'seat.activity'))}</h2>${activity}</section>`
    : `<p class="muted">${esc(t(locale, 'seat.figuresPrivate'))}</p>`;
  return `<div class="rc-page seat-page"><div class="dhead">${back(TEAM_PAGE, t(locale, 'seat.back'))}</div>${flashBanner(v.flash)}
    <div class="rc-grid"><div class="rc-main"><header class="rc-head"><div class="rc-head-t"><h1 class="rc-h1 page"><bdi>${esc(p.name)}</bdi></h1></div></header>${main}</div>${side}</div></div>`;
}

export function renderSeatProfile(p: SeatPerson, locale: Locale, flash: Flash | null): string {
  const photo = `<div class="ts-photo">${seatFace(p, 'l')}<div class="ts-photo-acts">
      <form method="post" action="${TEAM_PROFILE_PAGE}/photo" enctype="multipart/form-data" class="ts-upload">
        <label class="sa-vh" for="ts-photo-file">${esc(t(locale, 'seat.profile.photo'))}</label>
        <input id="ts-photo-file" name="photo" type="file" accept="image/jpeg,image/png" aria-describedby="ts-photo-hint">
        <span id="ts-photo-hint" class="fr-desc">${esc(t(locale, 'seat.profile.photoHint'))}</span>
        <button class="btn" type="submit">${esc(t(locale, 'seat.profile.upload'))}</button></form>
      ${p.photoAt ? `<form method="post" action="${TEAM_PROFILE_PAGE}/photo/remove"><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'seat.profile.removeAsk'))}">${esc(t(locale, 'seat.profile.removePhoto'))}</button></form>` : ''}
    </div></div>`;
  const form = `<form method="post" action="${TEAM_PROFILE_PAGE}" class="set-form">${
    fieldRow({ label: t(locale, 'seat.profile.job'), forId: 'ts-title', desc: t(locale, 'seat.profile.jobHint'),
      control: `<input id="ts-title" name="title" maxlength="${TITLE_MAX}" value="${esc(p.title ?? '')}" autocomplete="organization-title">` })}${
    fieldRow({ label: t(locale, 'seat.profile.languages'), forId: 'ts-languages', desc: t(locale, 'seat.profile.languagesHint'),
      control: `<input id="ts-languages" name="languages" maxlength="${LANGUAGES_MAX}" value="${esc(p.languages ?? '')}">` })}
    <div class="set-save"><button class="btn send" type="submit">${esc(t(locale, 'seat.profile.save'))}</button></div></form>`;
  return `<div class="results-page seat-profile"><div class="dhead">${back(seatHref(p.id), p.name)}</div>
    <header class="results-header"><h1 class="page">${words(t(locale, 'seat.profile.title'))}</h1><p class="caption muted">${words(t(locale, 'seat.profile.lead'))}</p></header>${flashBanner(flash)}
    ${setSection({ title: t(locale, 'seat.profile.photo'), rows: [photo] })}
    ${setSection({ title: t(locale, 'seat.profile.about'), rows: [form] })}</div>`;
}
