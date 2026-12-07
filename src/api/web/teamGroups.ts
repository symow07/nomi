import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc, back } from './layout.js';
import { t } from './say.js';
import { fieldRow } from './rows.js';
import { pageHead, setSection, setNotice, rowSwitch, dangerZone } from './settingsPage.js';
import { flashBanner, type Flash } from './flash.js';
import { button, plainRows } from './patterns.js';
import * as show from './values.js';
import type { GroupView } from '../../db/teamGroups.js';
import { CODE_MINUTES, SESSION_HOURS } from '../../db/teamGroups.js';

/**
 * Block G (0255) — SETTINGS → TEAM GROUPS: the owner's page for the assistant in the team's own Telegram groups
 * (src/teamGroups/handle.ts says what it does there). Owner only, like Team. On it: how to link a group and its
 * one-time code; each linked group with the level it is answered at, money on or off, the members the assistant has
 * met and who each is, the recaps of its notes sessions, its history; and Unlink, last.
 *
 * A code is shown once, on the page the POST answers with: never in an address, never stored but as its hash.
 */
export const TEAM_GROUPS_PAGE = '/app/settings/team/groups';
const TEAM_PAGE = '/app/settings/team';

export type TeamGroupsView = {
  readonly bot: { readonly username: string } | null;
  readonly groups: readonly GroupView[];
  readonly people: readonly { readonly id: string; readonly name: string; readonly isOwner: boolean; readonly accountant: boolean }[];
  /** A code just made: the group's link code, or one person's own. */
  readonly code?: { readonly purpose: 'group' | 'member'; readonly code: string; readonly who?: string } | null;
  readonly now: Date;
};

const EVENT_KEYS: Readonly<Record<string, MessageKey>> = {
  linked: 'tgPage.ev.linked', unlinked: 'tgPage.ev.unlinked', access: 'tgPage.ev.access', money: 'tgPage.ev.money',
  matched: 'tgPage.ev.matched', unmatched: 'tgPage.ev.unmatched', trusted: 'tgPage.ev.trusted',
  session_started: 'tgPage.ev.sessionStarted', session_ended: 'tgPage.ev.sessionEnded', recap: 'tgPage.ev.recap',
  write_asked: 'tgPage.ev.writeAsked', write_done: 'tgPage.ev.writeDone', write_declined: 'tgPage.ev.writeDeclined',
  answered: 'tgPage.ev.answered',
};

export function renderTeamGroups(v: TeamGroupsView, locale: Locale, flash: Flash | null): string {
  const bot = v.bot ? `@${v.bot.username}` : '';
  const up = `<div class="dhead">${back(TEAM_PAGE, t(locale, 'settingsArea.team'))}</div>`;
  const head = pageHead(t(locale, 'tgPage.title'), t(locale, 'tgPage.lede'));
  if (!v.bot) {
    return `${up}${head}${flashBanner(flash)}${setSection({ title: t(locale, 'tgPage.how.title'), rows: [setNotice({ text: t(locale, 'tgPage.noBot') })] })}`;
  }

  const issued = v.code ? `<div class="card issued" role="status" id="code" tabindex="-1" autofocus>
      <h3 class="rf-h">${esc(t(locale, v.code.purpose === 'group' ? 'tgPage.code.groupTitle' : 'tgPage.code.memberTitle', { who: v.code.who ?? '' }))}</h3>
      <p class="code"><bdi>${esc(v.code.purpose === 'group' ? `/link@${v.bot.username} ${v.code.code}` : `/me@${v.bot.username} ${v.code.code}`)}</bdi></p>
      <p class="muted">${esc(t(locale, 'tgPage.code.once', { minutes: show.count(locale, CODE_MINUTES) }))}</p>
    </div>` : '';

  const how = setSection({ id: 'link', title: t(locale, 'tgPage.how.title'), rows: [
    plainRows([
      esc(t(locale, 'tgPage.how.add', { bot })),
      esc(t(locale, 'tgPage.how.admin', { bot })),
      esc(t(locale, 'tgPage.how.send', { command: `/link@${v.bot.username}` })),
    ]),
    `<form method="post" action="${TEAM_GROUPS_PAGE}/code#code" class="set-act">${button({ kind: 'primary', label: t(locale, 'tgPage.code.make') })}</form>`,
    v.code?.purpose === 'group' ? issued : '',
  ] });

  const team = v.people.filter((p) => !p.accountant);
  const memberCode = setSection({ id: 'member-code', title: t(locale, 'tgPage.member.title'), help: t(locale, 'tgPage.member.help', { command: `/me@${v.bot.username}` }), rows: [
    fieldRow({
      label: t(locale, 'tgPage.member.who'), forId: 'tg-member-who',
      control: `<form method="post" action="${TEAM_GROUPS_PAGE}/member-code#code" class="set-act tg-pick"><select id="tg-member-who" name="person" required>${
        team.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>${button({ kind: 'secondary', label: t(locale, 'tgPage.member.make') })}</form>`,
    }),
    v.code?.purpose === 'member' ? issued : '',
  ] });

  const rules = setSection({ id: 'rules', title: t(locale, 'tgPage.rules.title'), rows: [plainRows([
    esc(t(locale, 'tgPage.rules.tag', { bot })),
    esc(t(locale, 'tgPage.rules.level')),
    esc(t(locale, 'tgPage.rules.notes', { hours: show.count(locale, SESSION_HOURS) })),
    esc(t(locale, 'tgPage.rules.writes')),
    esc(t(locale, 'tgPage.rules.customers')),
  ])] });

  const groups = v.groups.length === 0
    ? setSection({ id: 'groups', title: t(locale, 'tgPage.groups.title'), rows: [`<p class="muted">${esc(t(locale, 'tgPage.groups.none'))}</p>`] })
    : v.groups.map((g) => groupSection(g, v, locale)).join('');

  const danger = dangerZone(locale, v.groups.map((g) => ({
    title: t(locale, 'tgPage.unlink.title', { group: g.title ?? t(locale, 'tgPage.untitled') }), what: t(locale, 'tgPage.unlink.what'),
    action: `${TEAM_GROUPS_PAGE}/${g.id}/unlink`, verb: t(locale, 'tgPage.unlink.verb'),
    confirm: t(locale, 'tgPage.unlink.confirm', { group: g.title ?? t(locale, 'tgPage.untitled') }), id: `unlink-${g.id}`,
  })));

  return `${up}${head}${flashBanner(flash)}${groups}${how}${memberCode}${rules}${danger}`;
}

function groupSection(g: GroupView, v: TeamGroupsView, locale: Locale): string {
  const name = g.title ?? t(locale, 'tgPage.untitled');
  const base = `${TEAM_GROUPS_PAGE}/${g.id}`;
  const level = fieldRow({ label: t(locale, 'tgPage.level.label'), desc: t(locale, 'tgPage.level.desc'),
    control: `<form method="post" action="${base}/access" class="set-act tg-pick"><select name="access" aria-label="${esc(t(locale, 'tgPage.level.label'))}">
      <option value="public"${g.access === 'public' ? ' selected' : ''}>${esc(t(locale, 'tgPage.level.public'))}</option>
      <option value="team"${g.access === 'team' ? ' selected' : ''}>${esc(t(locale, 'tgPage.level.team'))}</option>
    </select>${button({ kind: 'secondary', label: t(locale, 'tgPage.level.set') })}</form>` });
  const money = fieldRow({ label: t(locale, 'tgPage.money.label'), desc: t(locale, 'tgPage.money.desc'),
    control: rowSwitch(locale, { action: `${base}/money`, on: g.money, label: `${t(locale, 'tgPage.money.label')}: ${name}`,
      ...(g.money ? {} : { confirm: t(locale, 'tgPage.money.confirm') }) }) });
  const open = g.open ? setNotice({ text: t(locale, 'tgPage.open', { time: show.time(locale, g.open.endsAt) }) }) : '';

  const options = (sel: string | null): string => [`<option value=""${sel === null ? ' selected' : ''}>${esc(t(locale, 'tgPage.guest'))}</option>`,
    ...v.people.filter((p) => !p.accountant).map((p) => `<option value="${esc(p.id)}"${sel === p.id ? ' selected' : ''}>${esc(p.name)}</option>`)].join('');
  const th = (k: MessageKey): string => `<th scope="col">${esc(t(locale, k))}</th>`;
  const members = g.members.length === 0 ? `<p class="muted">${esc(t(locale, 'tgPage.members.none'))}</p>` : `<table class="team-table">
    <caption class="sa-vh">${esc(t(locale, 'tgPage.members.title'))}</caption>
    <thead><tr>${th('tgPage.members.col.name')}${th('tgPage.members.col.who')}${th('tgPage.members.col.trusted')}</tr></thead>
    <tbody>${g.members.map((m) => `<tr class="tm">
      <th scope="row"><bdi>${esc(m.displayName)}</bdi></th>
      <td><span class="tm-k" aria-hidden="true">${esc(t(locale, 'tgPage.members.col.who'))}</span><form method="post" action="${TEAM_GROUPS_PAGE}/members/${esc(m.id)}/match" class="set-act tg-pick">
        <select name="person" aria-label="${esc(`${t(locale, 'tgPage.members.col.who')}: ${m.displayName}`)}">${options(m.personId)}</select>${button({ kind: 'secondary', label: t(locale, 'tgPage.members.match') })}</form></td>
      <td><span class="tm-k" aria-hidden="true">${esc(t(locale, 'tgPage.members.col.trusted'))}</span>${m.personId && m.isTeam
        ? rowSwitch(locale, { action: `${TEAM_GROUPS_PAGE}/members/${m.id}/trusted`, on: m.trusted, label: `${t(locale, 'tgPage.members.col.trusted')}: ${m.displayName}` })
        : `<span class="muted">${esc(t(locale, 'tgPage.members.guestNoTrust'))}</span>`}</td>
    </tr>`).join('')}</tbody></table>`;

  const recaps = g.recaps.length === 0 ? '' : `<div class="tg-recaps">${g.recaps.map((r) => `<details class="tg-recap"><summary>${esc(
    t(locale, 'tgPage.recap.when', { day: show.date(locale, r.endedAt), from: show.time(locale, r.startedAt), to: show.time(locale, r.endedAt) }))}${
    r.phrased ? '' : ` <span class="muted">· ${esc(t(locale, 'tgPage.recap.asSaid'))}</span>`}</summary><p class="tg-recap-text" dir="auto">${esc(r.recap).replace(/\n/g, '<br />')}</p></details>`).join('')}</div>`;

  const history = g.events.length === 0 ? '' : plainRows(g.events.map((e) => {
    const k = EVENT_KEYS[e.kind];
    const what = k ? t(locale, k) : e.kind;
    return `<span>${esc(show.when(locale, e.at, v.now))} · <bdi>${esc(e.actor)}</bdi> · ${esc(what)}</span>`;
  }));

  return `${setSection({ id: `group-${g.id}`, title: name, help: t(locale, 'tgPage.group.linked', { when: show.date(locale, g.linkedAt), by: g.linkedBy }), rows: [level, money, open] })}
    ${setSection({ id: `members-${g.id}`, title: t(locale, 'tgPage.members.title'), help: t(locale, 'tgPage.members.help'), rows: [members] })}
    ${recaps ? setSection({ id: `recaps-${g.id}`, title: t(locale, 'tgPage.recaps.title'), help: t(locale, 'tgPage.recaps.help'), rows: [recaps] }) : ''}
    ${history ? setSection({ id: `history-${g.id}`, title: t(locale, 'tgPage.history.title'), rows: [history] }) : ''}`;
}


