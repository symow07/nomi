import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { readOrderAsk } from '../core/commerce/shopifyOrders.js';
import { pageOf } from './webChatVisits.js';

/**
 * RULE 179 — THE BRIEF A PERSON READS WHEN A CONVERSATION IS HANDED TO THEM: what the customer asked, the order they
 * named and whether it was checked, whether an e-mail can reach them, and the shop's page they wrote from (website
 * chat). Read when the page is drawn, from what is already on record: no model writes it, so it is there when every
 * provider is down, and it can say nothing that did not happen.
 */
export type HandoffBrief = {
  /** The customer's message the hand-off answered (clipped). */
  readonly asked: string | null;
  /** An order the customer named: checked = it matched its e-mail in the store. */
  readonly order: { readonly name: string; readonly checked: boolean } | null;
  readonly emailGiven: boolean;
  /** On the website chat: the e-mail and the page are said (elsewhere the channel itself is the way back). */
  readonly web: boolean;
  readonly page: string | null;
};

const CLIP = 280;

export async function loadHandoffBrief(tx: Tx, businessId: BusinessId, conversationId: string): Promise<HandoffBrief | null> {
  const head = (await sql<{ at: Date; channel: string; email: string | null }>`
    select e.created_at as at, c.channel, cl.email
      from conversation_events e
      join conversations c on c.id = e.conversation_id and c.business_id = ${businessId}::uuid
      join clients cl on cl.id = c.client_id
     where e.conversation_id = ${conversationId}::uuid and e.type = 'handoff'
     order by e.created_at desc limit 1`.execute(tx)).rows[0];
  if (!head) return null;
  const asked = (await sql<{ t: string }>`
    select m.text_content as t from messages m
     where m.conversation_id = ${conversationId}::uuid and m.direction = 'inbound' and coalesce(m.text_content, '') <> ''
       and m.sent_at <= ${head.at}::timestamptz + interval '5 seconds'
     order by m.sent_at desc, m.id desc limit 1`.execute(tx)).rows[0]?.t ?? null;
  const verified = (await sql<{ n: string }>`
    select order_name as n from shopify_order_lookups
     where conversation_id = ${conversationId}::uuid and outcome = 'verified' and order_name is not null
     order by asked_at desc limit 1`.execute(tx)).rows[0]?.n ?? null;
  const named = asked ? readOrderAsk(asked)?.orderName ?? null : null;
  const order = verified ? { name: verified, checked: true } : named ? { name: named, checked: false } : null;
  const text = asked?.trim() ?? null;
  return {
    asked: text ? ([...text].length > CLIP ? `${[...text].slice(0, CLIP - 1).join('')}…` : text) : null,
    order,
    emailGiven: head.email !== null,
    web: head.channel === 'web_chat',
    page: head.channel === 'web_chat' ? await pageOf(tx, businessId, conversationId) : null,
  };
}
