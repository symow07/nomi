import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { personRowsOf } from './persons.js';
import { teamPeople } from './teamGroups.js';

/**
 * Rule 168 (2026-12-11) — WHAT THE CUSTOMER RECORD TELLS, read once. The owner: the page "looks so boring, and you
 * cannot understand what was going on". Two parts, both of the whole PERSON (Block P: every linked record):
 *
 *  - the story, newest first: what they wrote, who answered (the assistant alone, a draft you sent, your own words,
 *    your first message), what did not reach them, what they ordered, and a draft that waits now;
 *  - the facts beside it (the profile column, after the owner's reference card): when they became a customer, their
 *    channels and addresses, who holds their newest conversation and in what state, how many of their messages got an
 *    answer, their recent conversations with their last words.
 *
 * Nothing here is new data: every field is read from rows Nomi already keeps.
 */
export type StoryKind = 'they' | 'alone' | 'approved' | 'edited' | 'you' | 'first' | 'failed' | 'order' | 'pending';
export type StoryEvent = {
  readonly kind: StoryKind;
  readonly at: Date;
  readonly text: string | null;
  readonly channel: string;
  readonly conversationId: string;
  /** An order's reference and id; null otherwise. */
  readonly order: { readonly id: string; readonly reference: string } | null;
};
export type ProfileConversation = {
  readonly id: string; readonly channel: string; readonly done: boolean; readonly at: Date | null; readonly said: string | null;
};
export type CustomerProfile = {
  readonly firstWrote?: Date | null;
  readonly since: Date | null;
  readonly email: string | null;
  readonly phone: string | null;
  readonly handles: readonly { readonly channel: string; readonly handle: string }[];
  /** The newest conversation's holder (`assigned_to`, as `heldByName` reads it) and its shelf. */
  readonly holder: { readonly assignedTo: string | null; readonly snoozed: boolean; readonly done: boolean; readonly active: boolean } | null;
  readonly people: readonly { readonly id: string; readonly name: string; readonly isOwner: boolean }[];
  /** Their messages, and how many of them had an answer after them (a reply in the same conversation). */
  readonly rate: { readonly asked: number; readonly answered: number };
  readonly conversations: readonly ProfileConversation[];
  readonly story: readonly StoryEvent[];
  /** Everyone who ever acted in their conversations: Nomi if it wrote, then each person (a reply, a decision, a note, holding it), latest first. */
  readonly involved: { readonly nomi: boolean; readonly people: readonly { readonly name: string | null; readonly isOwner: boolean; readonly gone: boolean; readonly at: Date }[] };
};

export const STORY_SHOWN = 40;

export async function loadCustomerProfile(tx: Tx, businessId: BusinessId, clientId: string, conversationId: string | null): Promise<CustomerProfile> {
  const rows = personRowsOf(clientId);
  const who = (await sql<{ since: Date | null; email: string | null; phone: string | null }>`
    select min(cl.created_at) as since,
           (array_agg(cl.email order by cl.id = ${clientId}::uuid desc) filter (where cl.email is not null))[1] as email,
           (array_agg(cl.phone order by cl.id = ${clientId}::uuid desc) filter (where cl.phone is not null))[1] as phone
      from clients cl where cl.id in ${rows}`.execute(tx)).rows[0];
  const handles = (await sql<{ channel: string; handle: string }>`
    select cc.channel, cc.channel_user_id as handle from client_channels cc
     where cc.client_id in ${rows} order by cc.created_at`.execute(tx)).rows;
  const holder = conversationId ? (await sql<{ assigned_to: string | null; snoozed: boolean; done: boolean; active: boolean }>`
    select c.assigned_to, coalesce(c.snoozed_until > now(), false) as snoozed, c.done_at is not null as done, c.is_active as active
      from conversations c where c.id = ${conversationId}::uuid`.execute(tx)).rows[0] ?? null : null;
  const rate = (await sql<{ first_wrote: Date | null; asked: number; answered: number }>`
    select min(m.sent_at) as first_wrote, count(*)::int as asked,
           count(*) filter (where exists (select 1 from messages o where o.conversation_id = m.conversation_id
             and o.direction = 'outbound' and o.sent_at >= m.sent_at))::int as answered
      from messages m join conversations c on c.id = m.conversation_id
     where c.client_id in ${rows} and not c.owner_testing and m.direction = 'inbound' and not m.is_duplicate`.execute(tx)).rows[0];
  const conversations = (await sql<{ id: string; channel: string; done: boolean; at: Date | null; said: string | null }>`
    select c.id::text as id, c.channel, (c.done_at is not null or not c.is_active) as done,
           (select max(m.sent_at) from messages m where m.conversation_id = c.id and not m.is_duplicate) as at,
           (select coalesce(nullif(m.text_content, ''), m.transcription) from messages m where m.conversation_id = c.id and not m.is_duplicate
             order by m.sent_at desc, m.id desc limit 1) as said
      from conversations c where c.client_id in ${rows} and not c.owner_testing
     order by at desc nulls last, c.id limit 4`.execute(tx)).rows;
  // The story: three sources, merged and cut here, newest first.
  const story = (await sql<{ kind: StoryKind; at: Date; text: string | null; channel: string; conversation_id: string; order_id: string | null; reference: string | null }>`
    (select 'they' as kind, m.sent_at as at, coalesce(nullif(m.text_content, ''), m.transcription) as text, c.channel,
            c.id::text as conversation_id, null::text as order_id, null::text as reference
       from messages m join conversations c on c.id = m.conversation_id
      where c.client_id in ${rows} and not c.owner_testing and m.direction = 'inbound' and not m.is_duplicate
      order by m.sent_at desc limit ${STORY_SHOWN})
    union all
    (select case when o.status = 'failed' or (o.status = 'canceled' and o.cancel_reason is not null) then 'failed'
                 when o.origin = 'owner' then 'you'
                 when o.origin = 'outreach' then 'first'
                 when exists (select 1 from drafts d where d.conversation_id = o.conversation_id and d.status = 'edited' and d.sent_text = o.body) then 'edited'
                 when exists (select 1 from drafts d where d.conversation_id = o.conversation_id and d.status = 'approved' and d.sent_text = o.body) then 'approved'
                 else 'alone' end as kind,
            coalesce(o.sent_at, o.created_at) as at, o.body as text, c.channel, c.id::text, null, null
       from outbound_messages o join conversations c on c.id = o.conversation_id
      where c.client_id in ${rows} and not c.owner_testing and o.status in ('sent', 'delivered', 'read', 'failed', 'canceled')
        and (o.status <> 'canceled' or o.cancel_reason is not null)
      order by coalesce(o.sent_at, o.created_at) desc limit ${STORY_SHOWN})
    union all
    (select 'order', o.created_at, null, c.channel, c.id::text, o.id::text, o.order_reference
       from orders o join conversations c on c.id = o.conversation_id
      where o.client_id in ${rows} order by o.created_at desc limit 10)
    union all
    (select 'pending', d.created_at, d.draft_text, c.channel, c.id::text, null, null
       from drafts d join conversations c on c.id = d.conversation_id
      where c.client_id in ${rows} and not c.owner_testing and d.status = 'pending' order by d.created_at desc limit 1)
    order by at desc limit ${STORY_SHOWN}`.execute(tx)).rows;
  // The owner, 2026-12-11: "anybody that ever interacted with the conversation", not the assignee alone.
  const actors = (await sql<{ name: string | null; is_owner: boolean; gone: boolean; at: Date }>`
    with acts as (
      select e.payload->>'actor' as actor, e.created_at as at from conversation_events e join conversations c on c.id = e.conversation_id
       where c.client_id in ${rows} and not c.owner_testing and e.payload ? 'actor'
      union all
      select n.written_by, n.created_at from conversation_notes n join conversations c on c.id = n.conversation_id
       where c.client_id in ${rows} and not c.owner_testing and n.written_by is not null
      union all
      select c.assigned_to, coalesce(c.assigned_at, c.updated_at) from conversations c
       where c.client_id in ${rows} and not c.owner_testing and c.assigned_to is not null)
    select p.name, p.is_owner, p.archived_at is not null as gone, max(a.at) as at
      from acts a join people p on p.business_id = ${businessId}::uuid
       and (p.id::text = a.actor or (a.actor = 'owner' and p.is_owner))
     group by p.id, p.name, p.is_owner, p.archived_at order by max(a.at) desc limit 12`.execute(tx)).rows;
  const nomi = (await sql<{ wrote: boolean }>`
    select exists (select 1 from outbound_messages o join conversations c on c.id = o.conversation_id
      where c.client_id in ${rows} and not c.owner_testing and o.origin is distinct from 'owner')
        or exists (select 1 from drafts d join conversations c on c.id = d.conversation_id
      where c.client_id in ${rows} and not c.owner_testing) as wrote`.execute(tx)).rows[0]?.wrote ?? false;
  const emailHandle = handles.find((h) => h.channel === 'email')?.handle ?? null;
  return {
    involved: { nomi, people: actors.map((a) => ({ name: a.name, isOwner: a.is_owner, gone: a.gone, at: a.at })) },
    firstWrote: rate?.first_wrote ?? null, since: who?.since ?? null, email: who?.email ?? emailHandle, phone: who?.phone ?? null, handles,
    holder: holder ? { assignedTo: holder.assigned_to, snoozed: holder.snoozed, done: holder.done, active: holder.active } : null,
    people: (await teamPeople(tx, businessId)).map((p) => ({ id: p.id, name: p.name, isOwner: p.isOwner })),
    rate: { asked: rate?.asked ?? 0, answered: rate?.answered ?? 0 },
    conversations,
    story: story.map((r) => ({ kind: r.kind, at: r.at, text: r.text, channel: r.channel, conversationId: r.conversation_id,
      order: r.order_id && r.reference ? { id: r.order_id, reference: r.reference } : null })),
  };
}
