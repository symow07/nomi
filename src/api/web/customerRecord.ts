import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import type { CustomerSelection } from '../../db/customers.js';
import type { CustomerProfile, StoryEvent } from '../../db/customerProfile.js';
import type { CustomerDetails } from '../../db/customerEdits.js';
import type { FieldValue } from '../../db/customerFields.js';
import { customerValueNote } from './customerCard.js';
import { withCallingCode } from '../../core/channel/callingCodes.js';
import { heldByName } from '../../core/conversation/people.js';
import { esc, back, deeper, conversationUrl, signalMark, todoMark } from './layout.js';
import { customerReturnHref } from './customerNavigation.js';
import { face } from './faces.js';
import { agentMark } from './agentMark.js';
import { channelMark } from './splitInbox.js';
import { channelName } from './inbox.js';
import { GO, icon } from './icons.js';
import { shape } from './marks.js';
import { t, assistantName } from './say.js';
import { flashBanner, type Flash } from './flash.js';
import * as show from './values.js';
import { workspaceZone } from './zone.js';
import { dayKey } from '../../core/owner/i18n/format.js';

/**
 * Rule 168 (the owner, 2026-12-11: the record "looks so boring, and actually it's not understandable. You cannot
 * understand what was going on") — THE CUSTOMER RECORD, redrawn.
 *
 * In the middle, what happened, newest first and grouped by day: each line says who did it in a few words and shows
 * the words themselves, in the conversation's own voices (their words on sand, the assistant's on blush, yours in ink).
 * Beside it, one profile column built on the owner's reference card: a cover band, their face, name, since when they are
 * a customer, their labels, where they are and the time there; then Information (status, who holds them, stage), the
 * customer's data, the response rate as a bar, and their recent conversations as small cards marked Open or Done.
 * No paragraph explains the page; the folds left are the rare acts (privacy, the same person).
 */
export type RecordView = {
  readonly selection: CustomerSelection;
  readonly profile: CustomerProfile;
  readonly details: CustomerDetails | null;
  /** Jury fix G4 part 2 (0261) — the business's own fields, filled for this customer. */
  readonly own?: readonly FieldValue[];
  readonly labels: readonly { readonly id: string; readonly name: string }[];
  readonly labelsHtml: string;
  readonly personHtml: string;
  readonly privacyHtml: string;
  /** What the open conversation came to, its prices and promises (renderRecordFacts). */
  readonly factsHtml?: string;
  readonly mayEdit: boolean;
  readonly returnHref?: string;
  readonly openedFrom?: string | null;
  readonly flash?: Flash | null;
};

const INTL: Record<Locale, string> = { en: 'en', zh: 'zh-CN', ar: 'ar', es: 'es', fr: 'fr' };
const regionName = (locale: Locale, code: string): string => {
  try { return new Intl.DisplayNames([INTL[locale]], { type: 'region' }).of(code) ?? code; } catch { return code; }
};
const tongueName = (locale: Locale, code: string): string => {
  try { return new Intl.DisplayNames([INTL[locale]], { type: 'language' }).of(code) ?? code; } catch { return code; }
};
/** The time where they are, only where their country keeps ONE time zone: a guess is never drawn as a fact. */
export function localTime(locale: Locale, country: string | null | undefined, now: Date): string | null {
  if (!country || !/^[A-Z]{2}$/.test(country)) return null;
  try {
    const l = new Intl.Locale(`und-${country}`) as unknown as { getTimeZones?: () => string[]; timeZones?: string[] };
    const zones = l.getTimeZones?.() ?? l.timeZones ?? [];
    if (zones.length !== 1) return null;
    return new Intl.DateTimeFormat(INTL[locale], { hour: 'numeric', minute: '2-digit', timeZone: zones[0] }).format(now);
  } catch { return null; }
}

const monthYear = (locale: Locale, d: Date): string =>
  show.month(locale, dayKey(d, workspaceZone()));

function dayHeading(locale: Locale, at: Date, now: Date): string {
  const key = (d: Date) => show.dayLong(locale, d);
  if (key(at) === key(now)) return t(locale, 'rec.today');
  if (key(at) === key(new Date(now.getTime() - 86_400_000))) return t(locale, 'rec.yesterday');
  return key(at);
}

export function renderRecord(v: RecordView, locale: Locale, now: Date): string {
  const card = v.selection.card, p = v.profile, name = assistantName(locale);
  const who = card.name ?? t(locale, 'common.buyer');
  const me = { clientId: card.clientId, name: card.name, photo: card.photo };
  const main = card.conversationId;
  const backHref = v.returnHref ? customerReturnHref(v.returnHref) : v.openedFrom ? conversationUrl(v.openedFrom) : '/app/customers';

  // ── The story ──
  const said = (text: string | null) => text?.trim() ? `<p class="rc-said"><bdi>${esc(text.trim().slice(0, 600))}</bdi></p>` : '';
  const event = (e: StoryEvent): string => {
    const time = `<time class="rc-time" datetime="${e.at.toISOString()}">${esc(show.time(locale, e.at))}</time>`;
    const ch = `<a class="rc-ev-ch" href="${esc(conversationUrl(e.conversationId))}">${channelMark(e.channel, 'rc-chm')}<bdi>${esc(channelName(locale, e.channel))}</bdi></a>`;
    switch (e.kind) {
      case 'they': return `<li class="rc-ev is-they"><span class="rc-mark">${face(me, 'xs')}</span><div class="rc-ev-b"><p class="rc-ev-h"><span>${esc(t(locale, 'rec.they', { who }))}</span>${ch}${time}</p>${said(e.text)}</div></li>`;
      case 'alone': case 'approved': case 'edited':
        return `<li class="rc-ev is-agent"><span class="rc-mark">${agentMark(24, 'rc-am')}</span><div class="rc-ev-b"><p class="rc-ev-h"><span>${esc(t(locale, `rec.${e.kind}` as MessageKey, { name }))}</span>${ch}${time}</p>${said(e.text)}</div></li>`;
      case 'you': case 'first':
        return `<li class="rc-ev is-you"><span class="rc-mark rc-you">${icon('person', 'rc-ic')}</span><div class="rc-ev-b"><p class="rc-ev-h"><span>${esc(t(locale, `rec.${e.kind}` as MessageKey))}</span>${ch}${time}</p>${said(e.text)}</div></li>`;
      case 'failed':
        return `<li class="rc-ev is-failed"><span class="rc-mark rc-warn">${icon('nope', 'rc-ic')}</span><div class="rc-ev-b"><p class="rc-ev-h"><span>${esc(t(locale, 'rec.failed'))}</span>${ch}${time}</p>${said(e.text)}</div></li>`;
      case 'order':
        return `<li class="rc-ev is-order"><span class="rc-mark rc-ok">${icon('products', 'rc-ic')}</span><div class="rc-ev-b"><p class="rc-ev-h"><span>${e.order
          ? `<a href="/app/orders/${encodeURIComponent(e.order.id)}">${esc(t(locale, 'rec.order', { ref: show.orderNumber(locale, e.order.reference) }))}</a>` : ''}</span>${ch}${time}</p></div></li>`;
      case 'pending':
        return `<li class="rc-ev is-pending"><span class="rc-mark">${agentMark(24, 'rc-am')}</span><div class="rc-ev-b"><p class="rc-ev-h"><span class="rc-draft-h">${esc(t(locale, 'rec.pending', { name }))}</span>${ch}${time}</p>${said(e.text)}<a class="rc-review" href="${esc(conversationUrl(e.conversationId))}">${esc(t(locale, 'alerts.go.draft'))}${GO}</a></div></li>`;
    }
  };
  const days: { head: string; events: StoryEvent[] }[] = [];
  for (const e of p.story) {
    const head = dayHeading(locale, e.at, now);
    const last = days[days.length - 1];
    if (last && last.head === head) last.events.push(e); else days.push({ head, events: [e] });
  }
  const story = days.length
    ? `<ol class="rc-days">${days.map((d) => `<li class="rc-day"><h3 class="rc-day-h">${esc(d.head)}</h3><ol class="rc-evs">${d.events.map(event).join('')}</ol></li>`).join('')}</ol>`
    : `<p class="muted">${esc(t(locale, p.conversations.length ? 'rec.story.none' : 'customers.noConversations'))}</p>`;

  // ── The profile column ──
  const status = !p.holder ? { key: 'rec.status.none', tone: 'is-none' }
    : card.waiting ? { key: 'rec.status.needs', tone: 'is-needs' }
    : p.holder.done || !p.holder.active ? { key: 'rec.status.done', tone: 'is-done' }
    : p.holder.snoozed ? { key: 'rec.status.snoozed', tone: 'is-none' }
    : p.holder.assignedTo === null ? { key: 'rec.status.ai', tone: 'is-ai' }
    : p.holder.assignedTo === 'unclaimed' ? { key: 'rec.status.waitingPerson', tone: 'is-needs' }
    : { key: 'rec.status.held', tone: 'is-held' };
  const holderName = p.holder ? heldByName(p.holder.assignedTo, p.people, {
    ai: name, waiting: t(locale, 'people.held.waiting'), owner: t(locale, 'people.held.owner'), gone: t(locale, 'people.held.gone') }) : null;
  const statusHtml = `<span class="rc-status ${status.tone}">${status.tone === 'is-needs' ? signalMark('waiting') : status.tone === 'is-done' || status.tone === 'is-ai' ? signalMark('ok') : todoMark()}${esc(t(locale, status.key as MessageKey, { name, who: holderName ?? '' }))}</span>`;
  const row = (label: string, value: string): string => `<div class="rc-row"><dt>${esc(label)}</dt><dd>${value}</dd></div>`;
  const assignee = p.holder ? (p.holder.assignedTo === null
    ? `<span class="rc-who">${agentMark(16, 'rc-am-s')}<bdi>${esc(name)}</bdi></span>`
    : `<span class="rc-who"><bdi>${esc(holderName ?? '')}</bdi></span>`) : '—';
  const info = [
    row(t(locale, 'rec.status'), statusHtml),
    row(t(locale, 'rec.assignee'), assignee),
    p.involved.nomi || p.involved.people.length ? row(t(locale, 'rec.involved'), `<span class="rc-team">${[
      ...(p.involved.nomi ? [`<span class="rc-who">${agentMark(16, 'rc-am-s')}<bdi>${esc(name)}</bdi></span>`] : []),
      ...p.involved.people.map((x) => `<span class="rc-who${x.gone ? ' is-gone' : ''}"><span class="rc-init" aria-hidden="true">${esc((x.name ?? '?').trim().charAt(0).toUpperCase())}</span><bdi>${esc(x.name ?? t(locale, 'people.held.gone'))}</bdi></span>`),
    ].join('')}</span>`) : '',
    v.selection.stage ? row(t(locale, 'rec.stage'), `<span class="rc-stage">${icon('next', 'rc-ic')}${esc(t(locale, `split.stage.${v.selection.stage.stage}` as MessageKey))}</span>`) : '',
  ].join('');
  const email = v.details?.email || p.email, phone = v.details?.phone || p.phone;
  const lang = v.details?.language ? tongueName(locale, v.details.language) : null;
  // The channels they write on, by their marks (an Instagram or Messenger id is a number nobody reads: not drawn).
  const channels = card.channels.length ? `<span class="rc-chs">${[...new Set(card.channels)].map((c) =>
    `<span class="rc-who">${channelMark(c, 'rc-chm')}${esc(channelName(locale, c))}</span>`).join('')}</span>` : '';
  const bought = [...new Set(card.bought.map((b) => b.name ?? b.nameZh).filter((x): x is string => !!x))];
  const asked = card.askedAbout.map((a) => a.name ?? a.nameZh).filter((x): x is string => !!x);
  const data = [
    email ? row(t(locale, 'rec.email'), `<bdi dir="ltr">${esc(email)}</bdi>`) : '',
    phone ? row(t(locale, 'rec.phone'), `<bdi dir="ltr">${esc(/^\+?\d+$/.test(phone) ? withCallingCode(phone.replace(/^\+/, '')) : phone)}</bdi>`) : '',
    lang ? row(t(locale, 'rec.language'), esc(lang)) : '',
    p.firstWrote ? row(t(locale, 'conv.file.firstContact'), esc(show.date(locale, p.firstWrote))) : '',
    row(t(locale, 'rec.orders'), (card.value.orders > 1
      ? `<a href="/app/customers/orders?client=${encodeURIComponent(card.clientId)}">${esc(show.count(locale, card.value.orders))}</a>`
      : esc(show.count(locale, card.value.orders))) + (card.value.regular ? ` <span class="rc-regular">${esc(t(locale, 'pcard.regular'))}</span>` : '')),
    card.value.spent ? row(t(locale, 'rec.spent'), `<bdi>${esc(show.money(locale, card.value.spent))}</bdi>${customerValueNote(card.value, locale)}`) : '',
    bought.length ? row(t(locale, 'pcard.bought'), bought.slice(0, 3).map((a) => `<bdi>${esc(a)}</bdi>`).join(', ')) : '',
    asked.length ? row(t(locale, 'rec.asked'), asked.slice(0, 3).map((a) => `<bdi>${esc(a)}</bdi>`).join(', ')) : '',
    ...(v.own ?? []).map((f) => `<div class="rc-row"><dt><bdi>${esc(f.name)}</bdi></dt><dd><bdi>${esc(f.value)}</bdi></dd></div>`),
  ].join('');
  const notes = v.details?.notes ? `<p class="rc-notes">${esc(v.details.notes)}</p>` : '';
  const inbound = p.rate.asked;
  const pct = inbound ? Math.round((p.rate.answered / inbound) * 100) : null;
  const BARS = 24, filled = pct === null ? 0 : Math.round((pct / 100) * BARS);
  const rate = pct === null ? '' : `<section class="rc-sec rc-rate"><h3 class="rc-sec-h">${esc(t(locale, 'rec.rate'))}<span class="rc-pct">${esc(show.percent(locale, pct))}</span></h3>
      <div class="rc-bars" role="img" aria-label="${esc(t(locale, 'rec.rate.of', { answered: show.count(locale, p.rate.answered), total: show.count(locale, inbound) }))}">${
        Array.from({ length: BARS }, (_, i) => `<span${i < filled ? ' class="on"' : ''}></span>`).join('')}</div>
      <p class="rc-cap">${esc(t(locale, 'rec.rate.of', { answered: show.count(locale, p.rate.answered), total: show.count(locale, inbound) }))}</p></section>`;
  const convs = p.conversations.length ? `<section class="rc-sec"><h3 class="rc-sec-h">${esc(t(locale, 'rec.recent'))}</h3><ul class="rc-convs">${p.conversations.map((c) =>
    `<li><a class="rc-conv${c.id === main ? ' is-main' : ''}" href="${esc(conversationUrl(c.id))}"><span class="rc-conv-h">${channelMark(c.channel, 'rc-chm')}<span class="rc-conv-t">${
      c.said?.trim() ? `<bdi>${esc(c.said.trim().slice(0, 90))}</bdi>` : esc(channelName(locale, c.channel))}</span></span><span class="rc-conv-f"><span>${
      esc(c.at ? show.shortWhen(locale, c.at, now) : '—')}</span><span class="rc-badge ${c.done ? 'is-done' : 'is-open'}">${shape(c.done ? 'ok' : 'chore')}${esc(t(locale, c.done ? 'rec.done' : 'rec.open'))}</span></span></a></li>`).join('')}</ul></section>` : '';
  const there = localTime(locale, card.country, now);
  const where = [card.country ? `<span>${icon('place', 'rc-ic')}${esc(regionName(locale, card.country))}</span>` : '',
    there ? `<span>${icon('reply-window', 'rc-ic')}${esc(t(locale, 'rec.localTime', { time: there }))}</span>` : ''].filter(Boolean).join('');
  const chips = v.labels.length ? `<div class="rc-chips">${v.labels.slice(0, 3).map((l, i) =>
    `<a class="rc-chip${i === 0 ? ' is-first' : ''}" href="/app/customers?label=${encodeURIComponent(l.id)}">${esc(l.name)}</a>`).join('')}</div>` : '';
  const side = `<aside class="ca-side" aria-label="${esc(t(locale, 'panel.label'))}"><div class="rc-card">
      <div class="rc-cover" aria-hidden="true"></div>
      <div class="rc-id">${face(me, 'xl', 'rc-face')}<h2 class="rc-name"><bdi>${esc(who)}</bdi></h2>
        ${p.since ? `<p class="rc-role">${esc(t(locale, 'rec.since', { date: monthYear(locale, p.since) }))}</p>` : ''}
        ${chips}${where ? `<p class="rc-where">${where}</p>` : ''}</div>
      <section class="rc-sec"><h3 class="rc-sec-h">${esc(t(locale, 'rec.info'))}</h3><dl class="rc-dl">${info}</dl></section>
      ${channels || v.personHtml ? `<section class="rc-sec rc-person"><h3 class="rc-sec-h">${esc(t(locale, 'rec.channels'))}</h3>${channels}${v.personHtml}</section>` : ''}
      <section class="rc-sec"><h3 class="rc-sec-h">${esc(t(locale, 'rec.data'))}${v.mayEdit
        ? `<a class="rc-edit" href="/app/customers/${encodeURIComponent(card.clientId)}/details">${esc(t(locale, 'rec.edit'))}</a>` : ''}</h3><dl class="rc-dl">${data}</dl>${notes}</section>
      ${rate}${convs}
      <section class="rc-sec rc-labels">${v.labelsHtml}</section>
    </div></aside>`;

  const open = main ? `<a class="rc-open" href="${esc(conversationUrl(main))}">${esc(t(locale, card.waiting ? 'alerts.go.draft' : 'customers.openConversation'))}${GO}</a>` : '';
  return `<div class="customer-record rc-page"><div class="dhead">${back(backHref, t(locale, v.openedFrom && !v.returnHref ? 'pcard.back' : 'customers.back'))}</div>
    ${flashBanner(v.flash ?? null)}
    <div class="rc-grid"><div class="rc-main">
      <header class="rc-head"><div class="rc-head-t"><h1 class="rc-h1"><bdi>${esc(who)}</bdi></h1>${statusHtml}${v.personHtml ? `<a class="deeper rc-link-account" href="#link-account">${esc(t(locale,'customerTasks.link'))}</a>` : ''}</div>${open}</header>
      <section class="rc-story" aria-labelledby="rc-story-h"><h2 id="rc-story-h" class="rc-h2">${esc(t(locale, 'conv.tl.title'))}</h2>${story}
        ${main ? `<p class="rc-whole">${deeper(conversationUrl(main), t(locale, 'conv.tl.whole'))}</p>` : ''}</section>
      ${v.factsHtml ?? ''}
      ${v.privacyHtml}
    </div>${side}</div></div>`;
}
