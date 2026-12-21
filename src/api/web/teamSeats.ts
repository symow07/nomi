import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { SeatAct, SeatCustomer, SeatFigures, SeatHolding, SeatPerson, SeatSeries, TeamFigures, TeamPeriod } from '../../db/teamSeats.js';
import { TITLE_MAX, LANGUAGES_MAX } from '../../db/teamSeats.js';
import { esc, back, deeper, conversationUrl } from './layout.js';
import { tintOf, initialOf, FACE_PX, type FaceSize } from './faces.js';
import { agentMark } from './agentMark.js';
import { channelMark } from './splitInbox.js';
import { channelName } from './inbox.js';
import { icon } from './icons.js';
import { sendingLabel } from './sendingStatus.js';
import { TEAM_PAGE as MANAGE_TEAM, TEAM_INVITE_PAGE } from './people.js';
import { t, tn, assistantName, viewerRole, messagingOff, workspaceFrozen, sendingNow } from './say.js';
import { flashBanner, type Flash } from './flash.js';
import { metric, metrics } from './patterns.js';
import { fieldRow } from './rows.js';
import { setSection } from './settingsPage.js';
import { duration } from './reports.js';
import { withZone, workspaceZone } from './zone.js';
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
 * The rail always draws Team, a shop of one included: alone, the page shows the owner, Nomi and a way to add someone.
 */

export const TEAM_PAGE = '/app/team';
export const TEAM_PROFILE_PAGE = '/app/team/profile';
export const seatHref = (id: string): string => `${TEAM_PAGE}/${encodeURIComponent(id)}`;
export const DESK_PAGE = `${TEAM_PAGE}/desk`;
export const TALK_PAGE = `${TEAM_PAGE}/messages`;
export const talkWith = (personId: string): string => `${TALK_PAGE}?with=${encodeURIComponent(personId)}`;
export const seatPhotoHref = (id: string, at: Date): string => `${seatHref(id)}/photo?v=${at.getTime()}`;


/** Rules 177 and 178 — Team · My desk · Messages. */
export type TeamTab = 'team' | 'desk' | 'messages';
export type TeamCounts = { readonly mentions: number; readonly messages: number };

/** Team · My desk · Messages: one row of tabs on all three, each with what waits there. */
export function teamTabs(locale: Locale, on: TeamTab, counts: TeamCounts): string {
  const tab = (k: TeamTab, href: string, label: string, n: number) =>
    `<a class="tab${k === on ? ' on' : ''}"${k === on ? ' aria-current="page"' : ''} href="${href}">${esc(label)}${n > 0
      ? ` <span class="tm-n" aria-label="${esc(tn(locale, 'talk.new.aria', n, { n: show.count(locale, n) }))}">${esc(show.railFigure(locale, n))}</span>` : ''}</a>`;
  return `<nav class="tabs tm-tabs" aria-label="${esc(t(locale, 'nav.team'))}">${tab('team', TEAM_PAGE, t(locale, 'nav.team'), 0)}${
    tab('desk', DESK_PAGE, t(locale, 'desk.title'), counts.mentions)}${tab('messages', TALK_PAGE, t(locale, 'talk.title'), counts.messages)}</nav>`;
}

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
export const isHere = (p: Pick<SeatPerson, 'lastSeenAt'>, now: Date): boolean =>
  p.lastSeenAt !== null && now.getTime() - p.lastSeenAt.getTime() < ONLINE_MS;
const presence = (locale: Locale, p: Pick<SeatPerson, 'lastSeenAt'>, now: Date): string => isHere(p, now)
  ? `<span class="ts-here">${esc(t(locale, 'people.online'))}</span>`
  : `<span class="muted">${esc(p.lastSeenAt ? t(locale, 'people.lastSeen', { when: show.when(locale, p.lastSeenAt, now) }) : t(locale, 'people.notSeen'))}</span>`;

const periodTabs = (locale: Locale, base: string, period: TeamPeriod): string =>
  `<div class="tabs ts-tabs">${(['today', 'week', 'month'] as const).map((p) =>
    `<a class="tab${p === period ? ' on' : ''}"${p === period ? ' aria-current="page"' : ''} href="${esc(p === 'week' ? base : `${base}?period=${p}`)}">${esc(t(locale, `reports.period.${p}`))}</a>`).join('')}</div>`;

/** A person's own colour (rule 172): one of the eight team hues, by their id, the same on every page of Team. */
export const toneOf = (id: string): string => `tc${tintOf(id)}`;
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;
const isAway = (p: Pick<SeatPerson, 'awayUntil'>, now: Date): boolean => p.awayUntil !== null && p.awayUntil.getTime() > now.getTime();
/** Here, away until a time, or last seen: one short line. */
export const presenceShort = (locale: Locale, p: Pick<SeatPerson, 'lastSeenAt' | 'awayUntil'>, now: Date): string =>
  isAway(p, now) ? t(locale, 'seat.awayUntil', { when: show.until(locale, p.awayUntil!, now) })
    : isHere(p, now) ? t(locale, 'people.online')
      : p.lastSeenAt ? t(locale, 'people.lastSeen', { when: show.when(locale, p.lastSeenAt, now) }) : t(locale, 'people.notSeen');

/** The five figures a person is ranked and told by, in the order the chips show them. */
export const FIGS = ['replies', 'customers', 'first', 'closed', 'changed'] as const;
export type Fig = typeof FIGS[number];
export const FIG_LABEL: Readonly<Record<Fig, MessageKey>> = {
  replies: 'seat.col.replies', customers: 'seat.col.customers', first: 'seat.col.first', closed: 'seat.col.closed', changed: 'seat.col.changed',
};
export const figOf = (f: SeatFigures | undefined, k: Fig): number | null => !f ? null
  : k === 'first' ? f.firstReplySeconds : k === 'replies' ? f.replies : k === 'customers' ? f.customers : k === 'closed' ? f.closed : f.changed;
export const figText = (locale: Locale, k: Fig, v: number | null): string =>
  v === null ? '—' : k === 'first' ? duration(locale, v) : show.count(locale, v);
/** Better than before: more of everything, a shorter first wait. */
const better = (k: Fig, now: number, before: number): boolean => (k === 'first' ? now <= before : now >= before);
export const beforeLine = (locale: Locale, k: Fig, period: TeamPeriod, now: number | null, before: number | null): string =>
  now === null || before === null ? '' : `<span class="ts-delta ${better(k, now, before) ? 'up' : 'down'}">${esc(t(locale, 'seat.before', {
    when: t(locale, `seat.before.${period}`), value: figText(locale, k, before) }))}</span>`;

/** A line of how many replies went out, step by step: a small picture, said in words beside it by the figures. */
function sparkline(values: readonly number[]): string {
  if (values.length < 2) return '';
  const hi = Math.max(1, ...values), W = 100, H = 32;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * W).toFixed(1)},${(H - 3 - (v / hi) * (H - 8)).toFixed(1)}`);
  return `<svg class="ts-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="ts-spark-a" d="M0,${H} L${pts.join(' L')} L${W},${H} Z"/><polyline class="ts-spark-l" points="${pts.join(' ')}"/></svg>`;
}

export type TeamPageView = {
  readonly people: readonly SeatPerson[];
  readonly me: string;
  /** The owner or a team lead: every person's figures. */
  readonly seesAll: boolean;
  /** Rule 174 — this teammate sees only their own customers and the ones nobody holds yet. */
  readonly ownOnly?: boolean;
  readonly period: TeamPeriod;
  /** Figures now and the span before, and replies step by step; for a teammate, their own alone. */
  readonly figures: Pick<TeamFigures, 'byPerson' | 'nomi' | 'before' | 'series' | 'nomiSeries'>;
  readonly holdings: ReadonlyMap<string, SeatHolding>;
  readonly waitingForAnyone: number;
  /** What waits from the team for the reader, on the tabs. */
  readonly counts?: TeamCounts;
  readonly flash: Flash | null;
};

export function renderTeamPage(v: TeamPageView, locale: Locale, now: Date): string {
  const name = assistantName(locale);
  const state = sendingNow();
  const blocked = messagingOff() || workspaceFrozen();
  const status = esc(blocked ? t(locale, 'launch.blocked') : state ? sendingLabel(state, locale) : t(locale, 'nav.assistant'));
  const active = !blocked && state === 'alone';
  const management = viewerRole() === 'owner'
    ? deeper(MANAGE_TEAM, t(locale, 'discover.manage')) + deeper(TEAM_INVITE_PAGE, t(locale, 'team.invite')) : '';
  const sales = v.people.filter((p) => p.kind !== 'accountant');
  const others = v.people.filter((p) => p.kind === 'accountant');
  const F = v.figures;
  const sees = (id: string) => v.seesAll || id === v.me;

  const top = `${teamTabs(locale, 'team', v.counts ?? { mentions: 0, messages: 0 })}<header class="results-header ts-header"><div class="ts-title"><h1 class="page">${words(t(locale, 'nav.team'))}</h1>
    <p class="caption muted">${words(t(locale, v.seesAll ? 'seat.caption.all' : v.ownOnly ? 'seat.caption.ownOnly' : 'seat.caption.own'))}</p></div>
    <div class="ts-head-acts">${periodTabs(locale, TEAM_PAGE, v.period)}${deeper(TEAM_PROFILE_PAGE, t(locale, 'seat.edit'))}${management}</div></header>${flashBanner(v.flash)}`;

  // ── Right now: who is here, what waits on each, and what waits on nobody ──
  const waitingAll = v.seesAll ? [...v.holdings.values()].reduce((n, h) => n + h.waiting, 0) + v.waitingForAnyone : v.waitingForAnyone;
  const face = (p: SeatPerson) => {
    const w = sees(p.id) ? v.holdings.get(p.id)?.waiting ?? 0 : 0;
    const state = isHere(p, now) ? 'here' : 'away';
    return `<li><a class="ts-pf ${toneOf(p.id)} ${state}" href="${esc(seatHref(p.id))}"><span class="ts-ring">${seatFace(p, 'l', 'ts-face')}${w > 0
      ? `<span class="ts-badge">${esc(show.railFigure(locale, w))}</span>` : ''}</span><span class="ts-pf-n"><bdi>${esc(firstName(p.name))}</bdi></span><span class="ts-pf-s">${esc(presenceShort(locale, p, now))}</span></a></li>`;
  };
  const nowBand = `<section class="ts-nowband" aria-labelledby="ts-now-h"><div class="ts-now-people"><h2 id="ts-now-h" class="ts-kicker">${esc(t(locale, 'seat.now.h'))}</h2>
    <ul class="ts-faces">${sales.map(face).join('')}<li><a class="ts-pf ts-pf-nomi${active ? ' here' : ''}" href="/app/assistant/activity"><span class="ts-ring"><span class="ts-nomi-face">${agentMark(30, 'ts-am')}</span></span><span class="ts-pf-n"><bdi>${esc(name)}</bdi></span><span class="ts-pf-s">${status}</span></a></li></ul></div>
    <div class="ts-queue"><p class="ts-big">${esc(show.count(locale, waitingAll))}</p><p class="ts-queue-l">${esc(tn(locale, v.seesAll ? 'seat.now.waiting' : 'seat.now.anyone', waitingAll))}${
      v.seesAll && v.waitingForAnyone > 0 ? ` · ${esc(tn(locale, 'seat.now.nobody', v.waitingForAnyone, { n: show.count(locale, v.waitingForAnyone) }))}` : ''}</p>${
      v.waitingForAnyone > 0 ? `<form method="post" action="${TEAM_PAGE}/take"><button class="btn ts-take" type="submit">${esc(t(locale, 'seat.now.take'))}</button></form>` : ''}</div></section>`;

  // ── At a glance: three things worth acting on ──
  let glance = '';
  if (v.seesAll) {
    const cards: string[] = [];
    const firsts = sales.map((p) => ({ p, s: F.byPerson.get(p.id)?.firstReplySeconds ?? null })).filter((x) => x.s !== null).sort((a, b) => a.s! - b.s!);
    const quick = firsts[0];
    if (quick) cards.push(`<div class="ts-in ${toneOf(quick.p.id)}"><p class="ts-in-k">${esc(t(locale, 'seat.ins.fastest'))}</p><p class="ts-in-v">${seatFace(quick.p, 's', 'ts-face')}<span><bdi>${esc(firstName(quick.p.name))}</bdi> · ${esc(duration(locale, quick.s!))}</span></p><p class="ts-in-p">${esc(t(locale, 'seat.ins.fastest.p'))}</p></div>`);
    const edits = sales.map((p) => ({ p, n: F.byPerson.get(p.id)?.changed ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    const most = edits[0];
    if (most) cards.push(`<div class="ts-in ts-in-learn"><p class="ts-in-k">${esc(t(locale, 'seat.ins.learn', { name }))}</p><p class="ts-in-v">${seatFace(most.p, 's', `ts-face ${toneOf(most.p.id)}`)}<span>${esc(tn(locale, 'seat.ins.learn.v', most.n, { person: firstName(most.p.name), n: show.count(locale, most.n) }))}</span></p><p class="ts-in-p">${esc(t(locale, 'seat.ins.learn.p', { name }))}</p><a class="ts-in-go" href="${esc(`${seatHref(most.p.id)}?show=drafts`)}">${esc(t(locale, 'seat.ins.learn.go'))}</a></div>`);
    const total = sales.reduce((n, p) => n + (F.byPerson.get(p.id)?.replies ?? 0), 0) + F.nomi.replies;
    if (total > 0) cards.push(`<div class="ts-in ts-in-nomi"><p class="ts-in-k">${esc(t(locale, 'seat.ins.alone', { name }))}</p><p class="ts-in-v"><span class="ts-nomi-face sm">${agentMark(20, 'ts-am')}</span><span>${esc(t(locale, 'seat.ins.alone.v', { p: show.percent(locale, Math.round((F.nomi.replies / total) * 100)) }))}</span></p><p class="ts-in-p">${esc(tn(locale, 'seat.ins.alone.p', F.nomi.replies, { n: show.count(locale, F.nomi.replies) }))}</p></div>`);
    if (cards.length) glance = `<section class="ts-glance" aria-label="${esc(t(locale, 'seat.ins.h'))}">${cards.join('')}</section>`;
  }

  // ── Who is carrying what: open and waiting, each in their colour; one hand-on the page suggests ──
  let load = '';
  if (v.seesAll) {
    const hold = (id: string) => v.holdings.get(id) ?? { holding: 0, waiting: 0 };
    const hi = Math.max(1, v.waitingForAnyone, ...sales.map((p) => hold(p.id).holding));
    const pct = (n: number) => `${((n / hi) * 100).toFixed(1)}%`;
    const row = (p: SeatPerson) => { const h = hold(p.id); return `<li class="ts-lrow ${toneOf(p.id)}"><a class="ts-lwho" href="${esc(seatHref(p.id))}">${seatFace(p, 'xs', 'ts-face')}<bdi>${esc(firstName(p.name))}</bdi></a>
      <span class="ts-bar" aria-hidden="true">${h.waiting ? `<span class="ts-bw" style="inline-size:${pct(h.waiting)}"></span>` : ''}${h.holding - h.waiting > 0 ? `<span class="ts-bo" style="inline-size:${pct(h.holding - h.waiting)}"></span>` : ''}</span>
      <span class="ts-lnum">${esc(t(locale, 'seat.holding', { n: show.count(locale, h.holding), w: show.count(locale, h.waiting) }))}</span></li>`; };
    const nobody = v.waitingForAnyone > 0 ? `<li class="ts-lrow ts-nobody"><span class="ts-lwho"><span class="ts-dot-nobody" aria-hidden="true"></span>${esc(t(locale, 'seat.load.nobody'))}</span>
      <span class="ts-bar" aria-hidden="true"><span class="ts-bw" style="inline-size:${pct(v.waitingForAnyone)}"></span></span><span class="ts-lnum">${esc(tn(locale, 'seat.now.nobodyWaiting', v.waitingForAnyone, { n: show.count(locale, v.waitingForAnyone) }))}</span></li>` : '';
    // Someone not here with customers waiting, and someone here who can take them: one tap hands them on.
    const away = sales.filter((p) => !isHere(p, now) && hold(p.id).waiting > 0).sort((a, b) => hold(b.id).waiting - hold(a.id).waiting)[0];
    const here = away ? sales.filter((p) => p.id !== away.id && isHere(p, now) && !isAway(p, now)).sort((a, b) => hold(a.id).waiting - hold(b.id).waiting)[0] : undefined;
    const suggest = away && here ? `<div class="ts-suggest"><p>${esc(tn(locale, 'seat.move.say', hold(away.id).waiting, { from: firstName(away.name), to: firstName(here.name), n: show.count(locale, hold(away.id).waiting) }))}</p>
      <form method="post" action="${TEAM_PAGE}/move"><input type="hidden" name="person" value="${esc(away.id)}"><input type="hidden" name="to" value="${esc(here.id)}"><button class="btn send" type="submit">${esc(t(locale, 'seat.move.do', { to: firstName(here.name) }))}</button></form></div>` : '';
    load = `<section class="ts-load" aria-labelledby="ts-load-h"><div class="ts-sh"><h2 id="ts-load-h">${esc(t(locale, 'seat.load.h'))}</h2><p class="caption muted">${esc(t(locale, 'seat.load.lead'))}</p></div>
      <div class="ts-panel"><ul class="ts-lrows">${sales.map(row).join('')}${nobody}</ul>
      <p class="ts-legend caption muted"><span><i class="ts-key-w"></i>${esc(t(locale, 'seat.load.waiting'))}</span><span><i class="ts-key-o"></i>${esc(t(locale, 'seat.load.open'))}</span>${v.waitingForAnyone > 0 ? `<span><i class="ts-key-n"></i>${esc(t(locale, 'seat.load.nobody'))}</span>` : ''}</p>${suggest}</div></section>`;
  }

  // ── The team as cards, ranked by the figure picked: one list per figure, the chip picked shows its own (a radio
  // each, so ranking needs no script and no reload) ──
  type Card = { readonly id: string; readonly fig: (k: Fig) => number | null; readonly html: (k: Fig, rank: number | null) => string };
  const langsOf = (p: SeatPerson) => (p.languages ?? '').split(/[,،、/]+/).map((x) => x.trim()).filter(Boolean);
  const personCard = (p: SeatPerson): Card => {
    const f = F.byPerson.get(p.id), b = F.before.byPerson.get(p.id), sr = F.series.get(p.id);
    const open = sees(p.id);
    const tags = `<span class="ts-tag${isHere(p, now) ? ' here' : ''}">${esc(presenceShort(locale, p, now))}</span>${langsOf(p).slice(0, 2).map((l) => `<span class="ts-tag"><bdi>${esc(l)}</bdi></span>`).join('')}`;
    return {
      id: p.id, fig: (k) => (open ? figOf(f, k) : null),
      html: (k, rank) => `<li class="ts-card ${toneOf(p.id)}"><a class="ts-card-a" href="${esc(seatHref(p.id))}">
        <span class="ts-cover" aria-hidden="true">${open && rank !== null ? `<span class="ts-rank">${esc(show.count(locale, rank))}</span>` : ''}</span>
        <span class="ts-card-b">${seatFace(p, 'l', 'ts-face')}<span class="ts-card-n"><bdi>${esc(p.name)}</bdi>${p.id === v.me ? ` <span class="ts-you">${esc(t(locale, 'seat.you'))}</span>` : ''}</span>
        <span class="ts-card-r">${esc(p.title ? `${p.title} · ${roleOf(locale, p)}` : roleOf(locale, p))}</span>
        ${open ? `<span class="ts-fig"><b>${esc(figText(locale, k, figOf(f, k)))}</b><span>${esc(t(locale, FIG_LABEL[k]))}</span></span>${beforeLine(locale, k, v.period, figOf(f, k), figOf(b, k))}`
          + sparkline((sr?.typed ?? []).map((x, i) => x + (sr?.drafts[i] ?? 0)))
          : `<span class="ts-lock caption muted">${esc(t(locale, 'seat.card.private'))}</span>`}
        <span class="ts-tags">${tags}</span></span></a></li>`,
    };
  };
  const nomiFig = (k: Fig, s: SeatFigures) => (k === 'closed' || k === 'changed' ? null : figOf(s, k));
  const nomiCard: Card = {
    id: 'nomi', fig: (k) => nomiFig(k, F.nomi),
    html: (k, rank) => `<li class="ts-card tcn"><a class="ts-card-a" href="/app/assistant/activity">
        <span class="ts-cover" aria-hidden="true">${rank !== null ? `<span class="ts-rank">${esc(show.count(locale, rank))}</span>` : ''}</span>
        <span class="ts-card-b"><span class="ts-nomi-face lg">${agentMark(30, 'ts-am')}</span><span class="ts-card-n"><bdi>${esc(name)}</bdi></span>
        <span class="ts-card-r">${esc(t(locale, 'nav.assistant'))}</span>
        <span class="ts-fig"><b>${esc(figText(locale, k, nomiFig(k, F.nomi)))}</b><span>${esc(t(locale, FIG_LABEL[k]))}</span></span>${beforeLine(locale, k, v.period, nomiFig(k, F.nomi), nomiFig(k, F.before.nomi))}
        ${sparkline(F.nomiSeries)}
        <span class="ts-tags"><span class="ts-tag${active ? ' here' : ''}">${status}</span></span></span></a></li>`,
  };
  const all: Card[] = [...sales.map(personCard), nomiCard];
  /** The cards in order for one figure: the best first (the shortest first wait), no figure last, ties as the team is listed. */
  const ranked = (k: Fig): string => {
    const scored = all.filter((c) => c.fig(k) !== null).sort((a, b) => (k === 'first' ? a.fig(k)! - b.fig(k)! : b.fig(k)! - a.fig(k)!));
    const rest = all.filter((c) => c.fig(k) === null);
    return `<ul class="ts-grid ts-by-${k}">${scored.map((c, i) => c.html(k, v.seesAll ? i + 1 : null)).join('')}${rest.map((c) => c.html(k, null)).join('')}</ul>`;
  };
  const chips = v.seesAll ? `<fieldset class="ts-chips"><legend class="sa-vh">${esc(t(locale, 'seat.cards.by'))}</legend>${FIGS.map((k, i) =>
    `<input class="sa-vh ts-by" type="radio" name="ts-by" id="ts-by-${k}" value="${k}"${i === 0 ? ' checked' : ''}><label class="ts-chip" for="ts-by-${k}">${esc(t(locale, FIG_LABEL[k]))}</label>`).join('')}</fieldset>` : '';
  const team = `<section class="ts-cards${v.seesAll ? ' ranked' : ''}" aria-labelledby="ts-cards-h"><div class="ts-sh"><h2 id="ts-cards-h">${esc(t(locale, 'seat.cards.h'))}</h2>${chips}</div>
    ${v.seesAll ? FIGS.map(ranked).join('') : `<ul class="ts-grid">${all.map((c) => c.html('replies', null)).join('')}</ul>`}</section>`;

  // Alone (the owner, 2026-12-12): the page still opens, with the owner and Nomi, and a way to add someone.
  const alone = sales.length < 2 && v.seesAll ? `<section class="ts-alone" aria-labelledby="ts-alone-h"><div><h2 id="ts-alone-h">${esc(t(locale, 'seat.alone.h', { name }))}</h2>
    <p class="muted">${esc(t(locale, 'seat.alone.p'))}</p></div><a class="ts-in-go ts-alone-go" href="/app/settings/team">${esc(t(locale, 'seat.alone.go'))}</a></section>` : '';
  const also = others.length ? `<section class="ts-also" aria-labelledby="ts-also-h"><h2 id="ts-also-h">${esc(t(locale, 'seat.others'))}</h2><ul class="ts-also-list">${others.map((p) =>
    `<li>${seatFace(p, 's')}<span class="ts-id"><span class="ts-name"><bdi>${esc(p.name)}</bdi></span><span class="caption muted">${esc(roleOf(locale, p))} · ${esc(t(locale, 'seat.accountant.books'))}</span></span></li>`).join('')}</ul></section>` : '';
  return `<div class="results-page team-page">${top}${nowBand}${glance}${load}${team}${alone}${also}
    <p class="caption muted ts-private">${esc(t(locale, 'seat.private'))}</p></div>`;
}

export type SeatPageView = {
  readonly person: SeatPerson;
  readonly me: string;
  /** Their figures, activity and customers: the person themselves, the owner, a team lead. */
  readonly full: boolean;
  readonly period: TeamPeriod;
  readonly figures: SeatFigures | null;
  readonly before: SeatFigures | null;
  readonly series: SeatSeries | null;
  readonly unit: 'hour' | 'day';
  readonly steps: readonly Date[];
  readonly holding: SeatHolding | null;
  readonly acts: readonly SeatAct[];
  readonly customers: readonly SeatCustomer[];
  /** Which part of Activity to open on (`?show=`), from a link such as "See the changes". */
  readonly show: SeatShow;
  readonly flash: Flash | null;
};

/** How many held conversations a seat lists before folding the rest. */
const HOLDS_SHOWN = 6;

export const SEAT_SHOWS = ['all', 'replies', 'drafts', 'done', 'notes'] as const;
export type SeatShow = typeof SEAT_SHOWS[number];
export const seatShowOf = (raw: unknown): SeatShow => (SEAT_SHOWS as readonly unknown[]).includes(raw) ? raw as SeatShow : 'all';
const showOfAct = (a: SeatAct): SeatShow | null =>
  a.kind === 'replied' || a.kind === 'draft_sent' ? 'replies' : a.kind === 'draft_changed' || a.kind === 'draft_dropped' ? 'drafts'
    : a.kind === 'closed' ? 'done' : a.kind === 'note' ? 'notes' : null;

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
    ? agentMark(24, 'rc-am') : seatFace(p, 'xs', 'ts-face');
  const said = (text: string | null) => text?.trim() ? `<p class="rc-said"><bdi>${esc(text.trim().slice(0, 600))}</bdi></p>` : '';
  const extra = (a: SeatAct): string => a.kind === 'draft_changed' && (a.before || a.after)
    ? `<div class="ts-diff"><div class="ts-was"><p class="ts-diff-h">${esc(t(locale, 'seat.act.before', { name }))}</p>${said(a.before)}</div><div class="ts-now"><p class="ts-diff-h">${esc(t(locale, 'seat.act.after'))}</p>${said(a.after)}</div></div>`
    : a.kind === 'note' ? said(a.text) : '';
  const event = (a: SeatAct): string => `<li class="rc-ev"${showOfAct(a) ? ` data-k="${showOfAct(a)}"` : ''}><span class="rc-mark">${mark(a)}</span><div class="rc-ev-b"><p class="rc-ev-h"><a href="${esc(conversationUrl(a.conv))}">${esc(actText(a))}</a><time class="rc-time" datetime="${a.at.toISOString()}">${esc(show.time(locale, a.at))}</time></p>${extra(a)}</div></li>`;
  const days: { head: string; acts: SeatAct[] }[] = [];
  for (const a of v.acts) {
    const today = show.dayLong(locale, now), yesterday = show.dayLong(locale, new Date(now.getTime() - 86_400_000));
    const d = show.dayLong(locale, a.at);
    const head = d === today ? t(locale, 'rec.today') : d === yesterday ? t(locale, 'rec.yesterday') : d;
    const last = days[days.length - 1];
    if (last && last.head === head) last.acts.push(a); else days.push({ head, acts: [a] });
  }
  const kinds = (acts: readonly SeatAct[]) => [...new Set(acts.map(showOfAct).filter(Boolean))].map((k) => ` has-${k}`).join('');
  const filters = `<fieldset class="ts-chips ts-show"><legend class="sa-vh">${esc(t(locale, 'seat.show.label'))}</legend>${SEAT_SHOWS.map((k) =>
    `<input class="sa-vh" type="radio" name="ts-show" id="ts-show-${k}" value="${k}"${k === v.show ? ' checked' : ''}><label class="ts-chip" for="ts-show-${k}">${esc(t(locale, `seat.show.${k}`))}</label>`).join('')}</fieldset>`;
  const activity = days.length
    ? `${filters}<ol class="rc-days">${days.map((d) => `<li class="rc-day${kinds(d.acts)}"><h3 class="rc-day-h">${esc(d.head)}</h3><ol class="rc-evs">${d.acts.map(event).join('')}</ol></li>`).join('')}</ol>
       <p class="muted ts-none">${esc(t(locale, 'seat.activity.noneHere'))}</p>`
    : `<p class="muted">${esc(t(locale, 'seat.activity.none'))}</p>`;

  const f = v.figures, b = v.before;
  const tile = (k: Fig) => `<div class="ts-kp"><p class="ts-kp-l">${esc(t(locale, FIG_LABEL[k]))}</p><p class="ts-kp-v">${esc(figText(locale, k, figOf(f ?? undefined, k)))}</p>${beforeLine(locale, k, v.period, figOf(f ?? undefined, k), figOf(b ?? undefined, k))}</div>`;
  // Replies step by step, typed and Nomi's drafts sent, in the person's colour; every step named when there are few.
  const sr = v.series;
  const chart = sr && sr.typed.length > 0 ? (() => {
    const tot = sr.typed.map((x, i) => x + (sr.drafts[i] ?? 0)), hi = Math.max(1, ...tot);
    const label = (d: Date) => withZone(workspaceZone(), () => v.unit === 'hour' ? show.time(locale, d)
      : new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: workspaceZone() }).format(d));
    const few = v.steps.length <= 8;
    return `<div class="ts-week" role="img" aria-label="${esc(t(locale, 'seat.chart.aria', { n: show.count(locale, tot.reduce((a, x) => a + x, 0)) }))}"><ol class="ts-bars">${tot.map((n, i) =>
      `<li><span class="ts-stk" style="block-size:${n > 0 ? Math.max((n / hi) * 100, 6).toFixed(1) : '0'}%">${(sr.drafts[i] ?? 0) > 0 ? `<span class="ts-sd" style="flex:${sr.drafts[i]}"></span>` : ''}${(sr.typed[i] ?? 0) > 0 ? `<span class="ts-st" style="flex:${sr.typed[i]}"></span>` : ''}</span>${
        few || i === 0 || i === tot.length - 1 ? `<span class="ts-bl">${esc(label(v.steps[i]!))}</span>` : '<span class="ts-bl"></span>'}</li>`).join('')}</ol></div>
      <p class="ts-legend caption muted"><span><i class="ts-key-t"></i>${esc(t(locale, 'seat.chart.typed'))}</span><span><i class="ts-key-d"></i>${esc(t(locale, 'seat.chart.drafts', { name }))}</span></p>`;
  })() : '';
  const figures = v.full && f ? `<section class="ts-figs" aria-labelledby="ts-figs-h"><div class="ts-sh"><h2 id="ts-figs-h">${esc(t(locale, `reports.period.${v.period}`))}</h2>${periodTabs(locale, seatHref(p.id), v.period)}</div>
    <div class="ts-kpis">${FIGS.map(tile).join('')}</div>${chart}</section>` : '';
  const h = v.holding;
  const holdList = (list: readonly SeatCustomer[]) => `<ul class="ts-holds-list">${list.map((c) => `<li><a class="ts-hold" href="${esc(conversationUrl(c.conv))}">${channelMark(c.channel, 'rc-chm')}<span class="ts-hold-n"><bdi>${esc(customer(c.customer))}</bdi><span class="caption muted">${esc(channelName(locale, c.channel))}${c.lastAt ? ` · ${esc(show.shortWhen(locale, c.lastAt, now))}` : ''}</span></span>${
    c.waiting ? `<span class="ts-wait">${esc(t(locale, 'seat.holds.waiting'))}</span>` : ''}</a></li>`).join('')}</ul>`;
  // The first few, waiting first; the rest folded, so Activity is never pushed far down the page.
  const holds = v.full ? `<section class="ts-holds" aria-labelledby="ts-holds-h"><h2 id="ts-holds-h" class="rc-h2">${esc(t(locale, 'seat.holds'))}${h && h.holding > 0 ? ` <span class="ts-count">${esc(show.count(locale, h.holding))}</span>` : ''}</h2>${v.customers.length
    ? holdList(v.customers.slice(0, HOLDS_SHOWN)) + (v.customers.length > HOLDS_SHOWN
      ? `<details class="ts-more"><summary>${esc(t(locale, 'seat.holds.more', { n: show.count(locale, v.customers.length - HOLDS_SHOWN) }))}</summary>${holdList(v.customers.slice(HOLDS_SHOWN))}</details>` : '')
    : `<p class="muted">${esc(t(locale, 'seat.holds.none'))}</p>`}</section>` : '';

  const langs = (p.languages ?? '').split(/[,،、/]+/).map((x) => x.trim()).filter(Boolean);
  const tags = [
    `<span class="ts-tag${isHere(p, now) ? ' here' : ''}">${esc(presenceShort(locale, p, now))}</span>`,
    `<span class="ts-tag">${esc(p.title ? `${p.title} · ${roleOf(locale, p)}` : roleOf(locale, p))}</span>`,
    ...langs.map((l) => `<span class="ts-tag">${icon('language', 'ts-tag-ic')}<bdi>${esc(l)}</bdi></span>`),
    `<span class="ts-tag">${esc(t(locale, 'seat.since', { date: show.date(locale, p.addedAt) }))}</span>`,
  ].join('');
  const hero = `<header class="ts-hero"><span class="ts-cover" aria-hidden="true"></span><div class="ts-hero-id">${seatFace(p, 'xl', 'ts-face')}
    <div class="ts-hero-t"><h1 class="page"><bdi>${esc(p.name)}</bdi></h1><p class="ts-tags">${tags}</p></div>
    <p class="ts-hero-acts">${p.id === v.me ? deeper(TEAM_PROFILE_PAGE, t(locale, 'seat.edit')) : deeper(talkWith(p.id), t(locale, 'talk.write.to', { person: firstName(p.name) }))}</p></div></header>`;
  const main = v.full
    ? `${figures}<div class="ts-cols"><section class="rc-story ts-acts" aria-labelledby="ts-act-h"><h2 id="ts-act-h" class="rc-h2">${esc(t(locale, 'seat.activity'))}</h2>${activity}</section>${holds}</div>`
    : `<p class="ts-panel ts-private-note">${esc(t(locale, 'seat.figuresPrivate'))}</p>`;
  return `<div class="seat-page ts-seat ${toneOf(p.id)}"><div class="dhead">${back(TEAM_PAGE, t(locale, 'seat.back'))}</div>${flashBanner(v.flash)}${hero}${main}</div>`;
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
  return `<div class="results-page seat-profile"><div class="dhead">${back(seatHref(p.id), p.name, '', 'own')}</div>
    <header class="results-header"><h1 class="page">${words(t(locale, 'seat.profile.title'))}</h1><p class="caption muted">${words(t(locale, 'seat.profile.lead'))}</p></header>${flashBanner(flash)}
    ${setSection({ title: t(locale, 'seat.profile.photo'), rows: [photo] })}
    ${setSection({ title: t(locale, 'seat.profile.about'), rows: [form] })}</div>`;
}
