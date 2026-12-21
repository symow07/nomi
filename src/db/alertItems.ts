import { sql } from 'kysely';
import type { Tx } from './client.js';
import { WINDOW_EXPIRED, needsOwnerFor, DELETION_WAITING, ORDER_WAITING, WAITING_SINCE } from './buyersList.js';
import { faceVersions } from './faces.js';

/**
 * Rule 168 (2026-12-11) — THE ALERTS, ONE BY ONE. The owner: "alerts should be alerts. Here there is nothing" (the page
 * said only "2 people are waiting for you"). Each alert names who, why, since when and what they last said, and opens
 * the conversation it is about. The same reading as the "Needs you" count (`needsOwnerFor`, this reader), so the page
 * can never list more or fewer people than the rail's figure; plus the messages that did not reach their customer in the
 * last day (`delivery_failed`, as `readAlertsNow` counts them).
 */
export type AlertWhy = 'deletion' | 'order' | 'draft' | 'handover' | 'held' | 'unanswered' | 'failed';
export type AlertItem = {
  readonly conversationId: string;
  readonly clientId: string;
  readonly name: string | null;
  readonly photo: string | null;
  readonly channel: string;
  readonly why: AlertWhy;
  /** Since when it waits: their first unanswered message, else when the alert began. */
  readonly since: Date;
  /** Their newest words (or the draft's, for a reply waiting for an OK); null for a photo or nothing. */
  readonly said: string | null;
  /** WhatsApp, Instagram or Messenger: the 24-hour window to answer closes within three hours. */
  readonly windowExpired?: boolean;
  readonly closesAt: Date | null;
};

export const ALERTS_SHOWN = 30;

export async function readAlertItems(tx: Tx, viewerId?: string): Promise<readonly AlertItem[]> {
  const rows = (await sql<{ id: string; client_id: string; person_id: string; name: string | null; channel: string; why: AlertWhy;
    since: Date | null; said: string | null; expired: boolean; last_in: Date | null }>`
    select ${WINDOW_EXPIRED} as expired, c.id::text as id, cl.id::text as client_id, cl.person_id::text as person_id,
           coalesce((select m.display_name from clients m where m.id = cl.person_id), cl.display_name) as name, c.channel,
           case when ${DELETION_WAITING} then 'deletion'
                when ${ORDER_WAITING} then 'order'
                when exists (select 1 from drafts d where d.conversation_id = c.id and d.status = 'pending') then 'draft'
                when c.assigned_to = 'unclaimed' then 'handover'
                when c.assigned_to is not null then 'held'
                else 'unanswered' end as why,
           coalesce(${WAITING_SINCE},
             (select min(d.created_at) from drafts d where d.conversation_id = c.id and d.status = 'pending'),
             c.assigned_at,
             (select max(m.sent_at) from messages m where m.conversation_id = c.id)) as since,
           (select coalesce(nullif(m.text_content, ''), m.transcription) from messages m
             where m.conversation_id = c.id and m.direction = 'inbound' order by m.sent_at desc, m.id desc limit 1) as said,
           (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound') as last_in
      from conversations c join clients cl on cl.id = c.client_id
     where ${needsOwnerFor(viewerId)}
     order by since asc nulls last limit ${ALERTS_SHOWN * 2}`.execute(tx)).rows;
  // Of persons, as the count is (Block P): one person on two linked records is one alert, their longest wait.
  const seen = new Set<string>();
  const waiting = rows.filter((r) => !seen.has(r.person_id) && seen.add(r.person_id)).slice(0, ALERTS_SHOWN);
  const failed = (await sql<{ id: string; client_id: string; name: string | null; channel: string; since: Date; said: string | null }>`
    select distinct on (c.id) c.id::text as id, cl.id::text as client_id,
           coalesce((select m.display_name from clients m where m.id = cl.person_id), cl.display_name) as name, c.channel,
           o.created_at as since, o.body as said
      from outbound_messages o join conversations c on c.id = o.conversation_id join clients cl on cl.id = c.client_id
     where (o.status = 'failed' or (o.status = 'canceled' and o.cancel_reason is not null))
       and o.created_at > now() - interval '1 day' and cl.not_customer_at is null and not c.owner_testing
     order by c.id, o.created_at desc limit ${ALERTS_SHOWN}`.execute(tx)).rows;
  const drafts = waiting.filter((r) => r.why === 'draft').map((r) => r.id);
  const draftText = drafts.length === 0 ? new Map<string, string>() : new Map((await sql<{ id: string; text: string }>`
    select distinct on (d.conversation_id) d.conversation_id::text as id, d.draft_text as text from drafts d
     where d.conversation_id in (${sql.join(drafts.map((id) => sql`${id}::uuid`))}) and d.status = 'pending'
     order by d.conversation_id, d.created_at desc`.execute(tx)).rows.map((r) => [r.id, r.text] as const));
  const faces = await faceVersions(tx, [...waiting, ...failed].map((r) => r.client_id));
  const DAY = 24 * 3600_000, NEAR = 3 * 3600_000, now = Date.now();
  const windowed = new Set(['whatsapp', 'instagram', 'messenger']);
  return [
    ...failed.map((r): AlertItem => ({ conversationId: r.id, clientId: r.client_id, name: r.name, photo: faces.get(r.client_id) ?? null,
      channel: r.channel, why: 'failed', since: r.since, said: r.said, closesAt: null })),
    ...waiting.map((r): AlertItem => {
      const closes = r.last_in && windowed.has(r.channel) ? new Date(r.last_in.getTime() + DAY) : null;
      return { conversationId: r.id, clientId: r.client_id, name: r.name, photo: faces.get(r.client_id) ?? null, channel: r.channel,
        windowExpired: r.expired, why: r.why, since: r.since ?? new Date(now), said: r.why === 'draft' ? draftText.get(r.id) ?? r.said : r.said,
        closesAt: closes && closes.getTime() > now && closes.getTime() - now <= NEAR ? closes : null };
    }),
  ];
}
