import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { PersonEventLine, PersonSide, PersonView, SuggestedPair } from '../../db/persons.js';
import { esc } from './layout.js';
import { channelName } from './inbox.js';
import { stateBlock, stateNext } from './stateBlock.js';
import { t, assistantName } from './say.js';
import * as show from './values.js';

/**
 * Block P (0244) — THE SAME PERSON, ON THE OWNER'S PAGES.
 *
 *   · the customer's page: the person's records (each a door to its own page, each with its channels), "Make main" and
 *     "Unlink"; what may be the same person, with Link and Not the same person; "Link another customer", a search;
 *     the link code; the history, one line per event;
 *   · Customers → Possible same person: each open pair side by side, with Link and Not the same person.
 *
 * Linking moves nothing: each chat stays where it was written. Owner and team; the accountant never reaches these.
 */

const customerHref = (id: string): string => `/app/customers/${encodeURIComponent(id)}`;
const nameOf = (locale: Locale, name: string | null): string => name ?? t(locale, 'common.buyer');
const channelsOf = (locale: Locale, channels: readonly string[]): string => channels.map((c) => channelName(locale, c)).join(' · ');

/** A form that posts one action and comes back to `back`. */
const action = (href: string, label: string, back: string, o: { readonly fields?: Record<string, string>; readonly confirm?: string; readonly cls?: string } = {}): string =>
  `<form class="sm-act" method="post" action="${esc(href)}"><input type="hidden" name="back" value="${esc(back)}">${
    Object.entries(o.fields ?? {}).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('')}<button class="${o.cls ?? 'btn ghost'}" type="submit"${
    o.confirm ? ` data-confirm="${esc(o.confirm)}"` : ''}>${esc(label)}</button></form>`;

/** One customer record: its name (a door to its page), its channels, when it last wrote, its orders. */
function side(locale: Locale, s: PersonSide, now: Date): string {
  const facts = [
    channelsOf(locale, s.channels),
    s.lastContactAt ? t(locale, 'samePerson.lastMessage', { when: show.when(locale, s.lastContactAt, now) }) : t(locale, 'samePerson.noMessages'),
    t(locale, 'samePerson.orders', { n: show.count(locale, s.orders) }),
  ].filter(Boolean);
  return `<div class="sm-side"><a class="sm-name" href="${esc(customerHref(s.clientId))}"><bdi>${esc(nameOf(locale, s.name))}</bdi></a><p class="sm-facts">${
    facts.map((f) => `<span><bdi>${esc(f)}</bdi></span>`).join('')}</p></div>`;
}

function eventLine(locale: Locale, e: PersonEventLine): string {
  const a = nameOf(locale, e.nameA);
  const b = nameOf(locale, e.nameB);
  const who = e.byName ?? t(locale, e.by === 'owner' ? 'samePerson.you' : 'samePerson.someone');
  const key: MessageKey = e.kind === 'linked'
    ? (e.proof === 'same_phone' ? 'samePerson.ev.samePhone' : e.proof === 'same_email' ? 'samePerson.ev.sameEmail'
      : e.proof === 'code' ? 'samePerson.ev.code' : 'samePerson.ev.person')
    : e.kind === 'unlinked' ? 'samePerson.ev.unlinked' : e.kind === 'main' ? 'samePerson.ev.main' : 'samePerson.ev.dismissed';
  return t(locale, key, { a, b, who });
}

/** The customer page's "Same person" section. `back` is the page to come back to after an action. */
export function renderPersonSection(v: PersonView, clientId: string, locale: Locale, now: Date, back: string): string {
  const many = v.records.length > 1;
  const records = v.records.map((r) => `<li class="sm-record${r.clientId === clientId ? ' is-here' : ''}"><div class="sm-side"><a class="sm-name" href="${esc(customerHref(r.clientId))}"${
    r.clientId === clientId ? ' aria-current="page"' : ''}><bdi>${esc(nameOf(locale, r.name))}</bdi></a>${
    r.isMain && many ? `<span class="sm-main">${esc(t(locale, 'samePerson.main'))}</span>` : ''}<p class="sm-facts"><span><bdi>${esc(channelsOf(locale, r.channels))}</bdi></span>${
    r.lastContactAt ? `<span>${esc(t(locale, 'samePerson.lastMessage', { when: show.when(locale, r.lastContactAt, now) }))}</span>` : ''}</p></div>${
    many ? `<div class="sm-acts">${r.isMain ? '' : action(`${customerHref(r.clientId)}/person/main`, t(locale, 'samePerson.makeMain'), back)}${
      action(`${customerHref(r.clientId)}/person/unlink`, t(locale, 'samePerson.unlink'), back,
        { confirm: t(locale, 'samePerson.unlinkConfirm', { name: nameOf(locale, r.name) }) })}</div>` : ''}</li>`).join('');
  const hints = v.hints.length ? `<h3 class="sm-cap">${esc(t(locale, 'samePerson.maybe'))}</h3><ul class="sm-list">${v.hints.map((h) =>
    `<li class="sm-record">${side(locale, h.other, now)}<p class="sm-why">${esc(t(locale, `samePerson.reason.${h.reason}` as MessageKey))}</p><div class="sm-acts">${
      action('/app/customers/same-person/link', t(locale, 'samePerson.link'), back, { fields: { a: h.mine, b: h.other.clientId }, cls: 'btn',
        confirm: t(locale, 'samePerson.linkConfirm', { name: nameOf(locale, h.other.name) }) })}${
      action('/app/customers/same-person/dismiss', t(locale, 'samePerson.dismiss'), back, { fields: { a: h.mine, b: h.other.clientId } })}</div></li>`).join('')}</ul>` : '';
  const found = v.q
    ? v.matches.length
      ? `<ul class="sm-list">${v.matches.map((m) => `<li class="sm-record">${side(locale, m, now)}<div class="sm-acts">${
        action('/app/customers/same-person/link', t(locale, 'samePerson.link'), back, { fields: { a: clientId, b: m.clientId }, cls: 'btn',
          confirm: t(locale, 'samePerson.linkConfirm', { name: nameOf(locale, m.name) }) })}</div></li>`).join('')}</ul>`
      : `<p class="muted">${esc(t(locale, 'samePerson.noMatches'))}</p>`
    : '';
  const search = `<form class="sm-search" method="get" action="${esc(customerHref(clientId))}#person"><label><span>${esc(t(locale, 'samePerson.linkAnother'))}</span><input type="search" name="link" value="${
    esc(v.q)}" placeholder="${esc(t(locale, 'samePerson.searchHint'))}" maxlength="80"></label><button class="btn ghost" type="submit">${esc(t(locale, 'verb.search'))}</button></form>`;
  const code = `<div class="sm-code"><h3 class="sm-cap">${esc(t(locale, 'samePerson.code.h'))}</h3><p>${esc(t(locale, 'samePerson.code.p'))}</p>${
    v.code ? `<p class="sm-the-code"><bdi>${esc(v.code.code)}</bdi></p><p class="muted">${esc(t(locale, 'samePerson.code.until', { when: show.when(locale, v.code.expiresAt, now) }))}</p>` : ''}${
    action(`${customerHref(clientId)}/person/code`, t(locale, v.code ? 'samePerson.code.again' : 'samePerson.code.make'), back)}</div>`;
  const history = v.history.length
    ? `<details class="sm-history"><summary>${esc(t(locale, 'samePerson.history'))}</summary><ul>${v.history.map((e) =>
      `<li><bdi>${esc(eventLine(locale, e))}</bdi> <span class="muted">${esc(show.when(locale, e.at, now))}</span></li>`).join('')}</ul></details>`
    : '';
  return `<details class="record-section sm-person" id="person"${many || v.hints.length || v.q || v.code ? ' open' : ''}><summary>${esc(t(locale, many ? 'samePerson.section.many' : 'customerTasks.link'))}</summary><span id="link-account"></span>
    ${many ? `<ul class="sm-list">${records}</ul><p class="muted sm-note">${esc(t(locale, 'samePerson.assistantNote', { assistant: assistantName(locale) }))}</p>` : `<p class="muted">${esc(t(locale, 'samePerson.only'))}</p>`}
    <p class="sm-note">${esc(t(locale, 'customerTasks.verify'))}</p>
    ${code}${hints}${search}${found}${history}</details>`;
}

/** Customers → Possible same person. */
export function renderSamePersonPage(pairs: readonly SuggestedPair[], locale: Locale, now: Date, notice = ''): string {
  const back = '/app/customers/same-person';
  const rows = pairs.map((p) => `<li class="sm-pair"><div class="sm-two">${side(locale, p.a, now)}${side(locale, p.b, now)}</div><p class="sm-why">${
    esc(t(locale, `samePerson.reason.${p.reason}` as MessageKey))}</p><div class="sm-acts">${
    action('/app/customers/same-person/link', t(locale, 'samePerson.link'), back, { fields: { a: p.a.clientId, b: p.b.clientId }, cls: 'btn' })}${
    action('/app/customers/same-person/dismiss', t(locale, 'samePerson.dismiss'), back, { fields: { a: p.a.clientId, b: p.b.clientId } })}</div></li>`).join('');
  return `<section class="customers-page same-person"><header class="ca-heading"><h1>${esc(t(locale, 'samePerson.title'))}</h1><p>${esc(t(locale, 'samePerson.intro'))}</p></header>${notice}${
    rows ? `<ul class="sm-pairs">${rows}</ul>` : stateBlock('empty', { heading: t(locale, 'samePerson.none.h'), body: t(locale, 'samePerson.none.p'), nextHtml: stateNext('/app/customers', t(locale, 'customers.back')) })}</section>`;
}

/** Where a same-person action comes back to: a customer's page or the suggestions page, never anywhere else. */
export function samePersonBack(raw: unknown): string {
  if (typeof raw !== 'string') return '/app/customers/same-person';
  if (raw === '/app/customers/same-person') return raw;
  const m = /^\/app\/customers\/([0-9a-f-]{36})(\?[^#]*)?$/i.exec(raw.split('#')[0]!);
  return m ? `/app/customers/${m[1]}#person` : '/app/customers/same-person';
}
