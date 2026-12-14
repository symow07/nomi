import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import type { HelpdeskLine } from '../core/channel/helpdesk.js';
import { loadHandoffBrief, type HandoffBrief } from './handoffBrief.js';

/**
 * Rule 182 (0284) — what one hand-off sends the shop's outside helpdesk, and the conversation a reply names (the address
 * itself is on the website chat's look: db/webChatLook.ts).
 */
export type HelpdeskCase = {
  readonly helpdesk: string;
  readonly shop: string;
  readonly customer: string | null;
  readonly locale: string;
  readonly brief: HandoffBrief | null;
  readonly lines: readonly HelpdeskLine[];
};

const LINES = 30;

/**
 * The case one hand-off sends, or null: not the website chat, no helpdesk set, still not handed (or taken back by the
 * assistant), or already sent since the newest hand-off (one mail per hand-off, however often the job runs).
 */
export async function helpdeskCase(tx: Tx, businessId: BusinessId, conversationId: string): Promise<HelpdeskCase | null> {
  const head = (await sql<{ helpdesk: string | null; shop: string; customer: string | null; locale: string; assigned: string | null; due: boolean }>`
    select l.helpdesk, b.name as shop, cl.display_name as customer, b.owner_locale as locale, c.assigned_to as assigned,
           (select max(e.created_at) from conversation_events e where e.conversation_id = c.id and e.type = 'handoff')
             > coalesce((select max(e.created_at) from conversation_events e where e.conversation_id = c.id and e.type = 'helpdesk_sent'),
                        '-infinity') as due
      from conversations c
      join businesses b on b.id = c.business_id
      join clients cl on cl.id = c.client_id
      left join web_chat_look l on l.business_id = c.business_id
     where c.id = ${conversationId}::uuid and c.business_id = ${businessId}::uuid and c.channel = 'web_chat'`.execute(tx)).rows[0];
  if (!head?.helpdesk || !head.due || head.assigned === null) return null;
  const lines = (await sql<{ d: string; t: string }>`
    select m.direction as d, m.text_content as t from messages m
     where m.conversation_id = ${conversationId}::uuid and coalesce(m.text_content, '') <> ''
     order by m.sent_at desc, m.id desc limit ${LINES}`.execute(tx)).rows.reverse();
  return {
    helpdesk: head.helpdesk, shop: head.shop, customer: head.customer, locale: head.locale,
    brief: await loadHandoffBrief(tx, businessId, conversationId),
    lines: lines.map((r) => ({ from: r.d === 'inbound' ? 'customer' as const : 'shop' as const, text: r.t })),
  };
}

/** The web-chat conversation a reference names, with who holds it now; null: not this workspace's website chat. */
export async function helpdeskConversation(tx: Tx, businessId: BusinessId, conversationId: string): Promise<{ readonly assigned: string | null } | null> {
  const r = (await sql<{ a: string | null }>`select assigned_to as a from conversations
     where id = ${conversationId}::uuid and business_id = ${businessId}::uuid and channel = 'web_chat'`.execute(tx)).rows[0];
  return r ? { assigned: r.a } : null;
}
