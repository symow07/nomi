import { sql } from 'kysely';
import { emojiMark } from './emojiMark.js';
import type { Tx } from '../../db/client.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { DESK_ALERT_PAGE } from '../../pipeline/notify.js';
import { esc, signalMark, todoMark } from './layout.js';
import { t, tn, needsYouCount, assistantName } from './say.js';
import { GO, icon } from './icons.js';
import type { AlertItem } from '../../db/alertItems.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { face } from './faces.js';
import { channelMark } from './splitInbox.js';
import { channelName } from './inbox.js';
import { conversationUrl } from './layout.js';
import * as show from './values.js';

/**
 * JURY FIX E7 (2026-12-07) — THE PLACE FOR THE ALERTS LIST, at the foot of the rail (`/app/alerts`). Thread C (C4,
 * 0249) made three things leave Nomi as batched alerts — replies waiting for the owner's OK, customers whose
 * channel's 24-hour window closes within three hours, messages that did not reach their customers today — and asked
 * that the rail's list show the same items (docs/history/JURY-FIXES.md, "Shared notes"). This page is that list, read now,
 * with the same conditions as `claim_desk_alerts()` (migrations/0249) minus the parts that only decide when to SEND
 * (quiet hours, "told once", the ten minutes' grace): what is true now is shown now. Each line opens the Inbox view
 * the alert itself opens (`DESK_ALERT_PAGE`).
 */
export type AlertsNow = { readonly replies: number; readonly window: number; readonly failed: number };

export async function readAlertsNow(tx: Tx): Promise<AlertsNow> {
  const r = (await sql<{ replies: number; closing: number; failed: number }>`
    with last_in as (
      select c.id, (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound') as at,
             (select m.direction from messages m where m.conversation_id = c.id order by m.sent_at desc, m.id desc limit 1) as last_dir,
             c.assigned_to
        from conversations c join clients cl on cl.id = c.client_id
       where c.channel in ('whatsapp', 'instagram', 'messenger') and c.is_active and cl.not_customer_at is null and not c.owner_testing
    )
    select
      (select count(*)::int from drafts d join conversations c on c.id = d.conversation_id join clients cl on cl.id = c.client_id
        where d.status = 'pending' and d.created_at > now() - interval '2 days' and cl.not_customer_at is null and not c.owner_testing) as replies,
      (select count(*)::int from last_in l
        where l.at > now() - interval '24 hours' and l.at <= now() - interval '21 hours'
          and (l.last_dir = 'inbound' or l.assigned_to = 'unclaimed'
               or exists (select 1 from drafts d where d.conversation_id = l.id and d.status = 'pending'))) as closing,
      (select count(*)::int from outbound_messages o join conversations c on c.id = o.conversation_id join clients cl on cl.id = c.client_id
        where (o.status = 'failed' or (o.status = 'canceled' and o.cancel_reason is not null))
          and o.created_at > now() - interval '1 day' and cl.not_customer_at is null and not c.owner_testing) as failed`.execute(tx)).rows[0];
  return { replies: Number(r?.replies ?? 0), window: Number(r?.closing ?? 0), failed: Number(r?.failed ?? 0) };
}

/**
 * Rule 168 (the owner, 2026-12-11: "alerts should be alerts. Here there is nothing") — the counts stay as the strip
 * at the top (each opens the Inbox view its batched alert opens), and under them every alert is its own card: who,
 * why, since when, their last words (or the draft that waits), how long the channel still lets you answer, and the one
 * act that settles it. With nothing waiting, one calm "All clear".
 */
export function renderAlerts(locale: Locale, a: AlertsNow, o: { readonly queues?: { readonly personal?: number; readonly drafts: number; readonly expired: number }; readonly settings: boolean; readonly items?: readonly AlertItem[]; readonly now?: Date }): string {
  // Rule 168: each state says itself with the app's own shapes (● waits for you, ✕ did not go, ○ held).
  const mark = (tone: string): string => tone === 'is-failed' ? signalMark('failed') : tone === 'is-held' ? todoMark() : signalMark('waiting');
  const countLink = (href: string, tone: string, labelHtml: string) =>
    `<li><a class="al-count ${tone}" href="${esc(href)}">${mark(tone)}<span>${labelHtml}</span>${GO}</a></li>`;
  const chip = (n: number, key: string, href: string, tone: string): string => n === 0 ? ''
    : countLink(href, tone, esc(tn(locale, key, n).replace(/[.。]\s*$/u, '')));
  // A count is a label, not a sentence: Today's line ends in a full stop, the chips beside it do not (rule 187).
  // The critique's T1: the first line is the one count Today, the Inbox and the rail show, so "what needs you now"
  // never reads 1 where Today reads 20; the lines under it say which of them are urgent, and why.
  const counts = (o.queues?.expired ? countLink('/app/inbox?filter=pending','is-needs', `${esc(t(locale,'discover.total'))} · <bdi>${esc(show.count(locale,needsYouCount() ?? 0))}</bdi>`)
    : chip(needsYouCount() ?? 0, 'day.lead.waiting', '/app/inbox?filter=pending', 'is-needs'))
    + (o.queues ? (['drafts', 'personal', 'expired'] as const).map((filter) => o.queues?.[filter]
      ? countLink(`/app/inbox?filter=${filter}`, 'is-needs', `${esc(t(locale, filter === 'personal' ? 'discover.action' : filter === 'drafts' ? 'queue.drafts' : 'discover.wait'))} · <bdi>${esc(show.count(locale, o.queues[filter]!))}</bdi>`) : '').join('')
      : chip(a.replies, 'deskAlerts.replies', DESK_ALERT_PAGE.replies_waiting, 'is-needs'))
    + chip(a.window, 'deskAlerts.window', DESK_ALERT_PAGE.window_closing, 'is-soon')
    + chip(a.failed, 'deskAlerts.failed', DESK_ALERT_PAGE.delivery_failed, 'is-failed');
  const now = o.now ?? new Date();
  const name = assistantName(locale);
  const card = (i: AlertItem): string => {
    const tone = i.why === 'failed' ? 'is-failed' : i.closesAt ? 'is-soon' : i.why === 'held' ? 'is-held' : 'is-needs';
    const closed = i.windowExpired && i.why !== 'order' && i.why !== 'deletion';
    const go = closed ? 'queue.open' : i.why === 'draft' || i.why === 'order' || i.why === 'deletion' ? `alerts.go.${i.why}` : 'alerts.go.other';
    const who = i.name ?? t(locale, 'common.buyer');
    const said = i.said?.trim() ? `<bdi>${esc(i.said.trim().slice(0, 280))}</bdi>` : `<span class="al-none">${esc(t(locale, 'alerts.noText'))}</span>`;
    const saidBy = i.why === 'draft' ? `<span class="al-by">${esc(t(locale, 'alerts.draftBy', { name }))}</span>`
      : i.why === 'failed' ? `<span class="al-by">${esc(t(locale, 'alerts.notSent'))}</span>` : '';
    const soon = i.closesAt ? `<span class="al-soon">${icon('reply-window', 'al-ic')}${esc(t(locale, 'alerts.closes', { left: show.timeLeftShort(locale, i.closesAt.getTime() - now.getTime()) }))}</span>` : '';
    return `<li class="al-card ${tone}">
      <div class="al-top"><span class="al-why">${mark(tone)}${esc(t(locale, closed ? 'queue.next' : `alerts.why.${i.why}` as MessageKey))}</span>
        <span class="al-age">${esc(t(locale, 'alerts.waited', { age: show.waited(locale, i.since, now) }))}</span></div>
      <div class="al-who">${face({ clientId: i.clientId, name: who, photo: i.photo }, 'm')}<div><bdi class="al-name">${esc(who)}</bdi>
        <span class="al-ch">${channelMark(i.channel, 'al-chm')}${esc(channelName(locale, i.channel))}</span></div>
        <a class="al-go" href="${esc(conversationUrl(i.conversationId))}">${esc(t(locale, go as MessageKey))}${GO}</a></div>
      <p class="al-said${i.why === 'draft' ? ' is-draft' : ''}">${saidBy}${said}</p>
      ${soon}
    </li>`;
  };
  // The most pressing kind first (a deletion, an order, a draft, a hand-over), and within a kind the longest wait.
  const RANK: readonly AlertItem['why'][] = ['failed', 'deletion', 'order', 'draft', 'handover', 'held', 'unanswered'];
  const urgent = (i: AlertItem): number => i.windowExpired && i.why !== 'order' && i.why !== 'deletion' && i.why !== 'failed'
    ? RANK.length : (i.closesAt ? -1 : RANK.indexOf(i.why));
  const items = [...(o.items ?? [])].sort((x, y) => urgent(x) - urgent(y) || x.since.getTime() - y.since.getTime());
  const where = o.settings ? `<a class="al-where" href="/app/settings/personal/notifications">${icon('alerts', 'al-ic')}<span>${esc(t(locale, 'deskAlerts.where'))}</span></a>` : '';
  const body = counts || items.length
    ? `${counts ? `<ul class="al-counts">${counts}</ul>${o.queues?.expired ? `<p class="caption muted">${esc(t(locale,'discover.groups'))}</p>` : ''}` : ''}${items.length ? `<ol class="al-cards">${items.map(card).join('')}</ol>` : ''}`
    : `<div class="empty al-clear" role="status"><p class="ok-line">${emojiMark('empty.calm')}${esc(t(locale, 'alerts.clear'))}</p><p class="muted">${esc(t(locale, 'deskAlerts.none'))}</p></div>`;
  return `<div class="alerts-page al-page"><header class="al-head"><div><h1 class="page">${esc(t(locale, 'deskAlerts.title'))}</h1>
    <p class="lede">${esc(t(locale, 'deskAlerts.intro'))}</p></div>${where}</header>${body}</div>`;
}
