import { sql } from 'kysely';
import type { Tx } from '../../db/client.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import { DESK_ALERT_PAGE } from '../../pipeline/notify.js';
import { esc } from './layout.js';
import { t, tn, needsYouCount } from './say.js';
import { GO } from './icons.js';

/**
 * JURY FIX E7 (2026-12-07) — THE PLACE FOR THE ALERTS LIST, at the foot of the rail (`/app/alerts`). Thread C (C4,
 * 0249) made three things leave Nomi as batched alerts — replies waiting for the owner's OK, customers whose
 * channel's 24-hour window closes within three hours, messages that did not reach their customers today — and asked
 * that the rail's list show the same items (docs/product/JURY-FIXES.md, "Shared notes"). This page is that list, read now,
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

export function renderAlerts(locale: Locale, a: AlertsNow, o: { readonly settings: boolean }): string {
  const line = (n: number, key: string, href: string): string => n === 0 ? ''
    : `<li><a href="${esc(href)}"><span class="sa-menu-words"><span>${esc(tn(locale, key, n))}</span></span><span class="sa-menu-end">${GO}</span></a></li>`;
  // The critique's T1: the first line is the one count Today, the Inbox and the rail show, so "what needs you now"
  // never reads 1 where Today reads 20; the lines under it say which of them are urgent, and why.
  const rows = line(needsYouCount() ?? 0, 'day.lead.waiting', '/app/inbox?filter=pending')
    + line(a.replies, 'deskAlerts.replies', DESK_ALERT_PAGE.replies_waiting)
    + line(a.window, 'deskAlerts.window', DESK_ALERT_PAGE.window_closing)
    + line(a.failed, 'deskAlerts.failed', DESK_ALERT_PAGE.delivery_failed);
  return `<div class="alerts-page"><h1 class="page">${esc(t(locale, 'deskAlerts.title'))}</h1>
    <p class="lede">${esc(t(locale, 'deskAlerts.intro'))}</p>
    ${rows ? `<section class="sa-menu"><ul class="sa-index-list">${rows}</ul></section>` : `<p class="muted" role="status">${esc(t(locale, 'deskAlerts.none'))}</p>`}
    ${o.settings ? `<p><a href="/app/settings/personal/notifications">${esc(t(locale, 'deskAlerts.where'))}${GO}</a></p>` : ''}</div>`;
}
