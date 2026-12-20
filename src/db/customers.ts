import { canonicalCountry, countryVariants } from '../core/owner/business.js';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { customerValues, type CustomerValue } from './customerValue.js';
import { loadCustomerCard, type CustomerCard } from './customerCard.js';
import { sql, type RawBuilder } from 'kysely';
import { needsOwnerFor, searchOf } from './buyersList.js';
import { instagramField } from './customerFields.js';
import { faceVersions } from './faces.js';
import { stageFacts, type StageFacts } from './customerStage.js';
import { customerIdShape, literalLike, readCustomerKeyset, type CustomerPage, type CustomerPageOptions } from './customerPaging.js';
export type { CustomerPage, CustomerPageOptions } from './customerPaging.js';

export type CustomerDirectoryRow = {
  readonly clientId: string; readonly name: string | null; readonly phone: string | null; readonly email: string | null;
  readonly instagram?: string | null; readonly photo: string | null; readonly channels: readonly string[]; readonly lastContactAt: Date | null; readonly lastWrote: Date | null;
  readonly waiting: boolean; readonly conversationId: string | null; readonly value: CustomerValue;
  readonly labels: readonly { readonly id: string; readonly name: string }[];
};
/**
 * Jury fix G4 (DESK-37) — the list's filters and its order. Every value is checked against a closed set here; an
 * unknown one is dropped (an old address keeps working, it is just not filtered).
 */
export const CUSTOMER_SEEN = ['7', '30', '90', 'older', 'never'] as const;
export const CUSTOMER_SORTS = ['contact', 'order', 'new'] as const;
export type CustomerFilters = {
  readonly channel: string | null; readonly country: string | null; readonly language: string | null;
  readonly ordered: 'yes' | 'no' | null; readonly seen: (typeof CUSTOMER_SEEN)[number] | null; readonly sort: (typeof CUSTOMER_SORTS)[number];
};
export const CUSTOMER_FILTER_KEYS = ['channel', 'country', 'language', 'ordered', 'seen', 'sort'] as const;
export function customerFilters(raw: Partial<Record<(typeof CUSTOMER_FILTER_KEYS)[number], string>>): CustomerFilters {
  const pick = <T extends string>(v: string | undefined, set: readonly T[]): T | null => (set as readonly string[]).includes(v ?? '') ? v as T : null;
  const word = (v: string | undefined, re: RegExp): string | null => v && re.test(v) ? v : null;
  return {
    channel: word(raw.channel, /^[a-z_]{2,20}$/), country: word(canonicalCountry(raw.country?.toUpperCase() ?? ''), /^[A-Z]{2}$/),
    language: word(raw.language?.toLowerCase(), /^[a-z]{2}$/), ordered: pick(raw.ordered, ['yes', 'no'] as const),
    seen: pick(raw.seen, CUSTOMER_SEEN), sort: pick(raw.sort, CUSTOMER_SORTS) ?? 'contact',
  };
}
export const NO_FILTERS: CustomerFilters = { channel: null, country: null, language: null, ordered: null, seen: null, sort: 'contact' };
/** How many of the filters are on (the sort is an order, not a filter). */
export const filtersOn = (f: CustomerFilters): number =>
  [f.channel, f.country, f.language, f.ordered, f.seen].filter((v) => v !== null).length;

export type CustomersQuery = CustomerPageOptions & { readonly businessId: BusinessId; readonly viewerId?: string; readonly q?: string; readonly label?: string; readonly filters?: CustomerFilters };
export type CustomersPage = CustomerPage<CustomerDirectoryRow> & { readonly q: string; readonly label: string | null; readonly filters?: CustomerFilters };

/** The choices the filters offer: what this workspace's customers actually have. */
export async function customerFilterChoices(tx: Tx, businessId: BusinessId): Promise<{ channels: string[]; countries: string[]; languages: string[] }> {
  const r = (await sql<{ channels: string[] | null; countries: string[] | null; languages: string[] | null }>`
    select (select array_agg(distinct c.channel order by c.channel) from conversations c where c.business_id = ${businessId}::uuid and not c.owner_testing) as channels,
           (select array_agg(distinct upper(cl.country) order by upper(cl.country)) from clients cl where cl.business_id = ${businessId}::uuid and cl.country ~ '^[A-Za-z]{2}$') as countries,
           (select array_agg(distinct l order by l) from (select lower(coalesce(cl.preferred_language, cl.stated_language)) as l from clients cl
              where cl.business_id = ${businessId}::uuid) x where l ~ '^[a-z]{2}$') as languages`.execute(tx)).rows[0];
  return { channels: r?.channels ?? [], countries: [...new Set((r?.countries ?? []).map(canonicalCountry))], languages: r?.languages ?? [] };
}
export type CustomerConversation = { readonly id: string; readonly channel: string; readonly active: boolean; readonly lastContactAt: Date | null; readonly waiting: boolean };
export type CustomerSelection = { readonly card: CustomerCard; readonly conversationId: string | null; readonly conversations: CustomerPage<CustomerConversation>; readonly stage?: StageFacts | null };

/** Alias cl is a tenant client, never a contact/prospect. Closed and never-contacted clients remain customers. */
export const realCustomer = sql<boolean>`(not exists (select 1 from conversations c where c.business_id = cl.business_id and c.client_id = cl.id)
  or exists (select 1 from conversations c where c.business_id = cl.business_id and c.client_id = cl.id and not c.owner_testing))`;

function matching(q: string): RawBuilder<boolean> {
  if (!q) return sql<boolean>`true`;
  const pattern = literalLike(q), digits = q.replace(/[\s()+\-./]/g,'');
  const phone = /^[0-9]{4,}$/.test(digits) ? sql`or regexp_replace(coalesce(cl.phone,''),'[^0-9]','','g') like ${`%${digits}%`}
    or exists (select 1 from client_channels cc where cc.client_id = cl.id and regexp_replace(cc.channel_user_id,'[^0-9]','','g') like ${`%${digits}%`})` : sql``;
  return sql<boolean>`(cl.display_name ilike ${pattern} or cl.phone ilike ${pattern} or cl.email ilike ${pattern}
    or exists (select 1 from client_channels cc where cc.client_id = cl.id and cc.channel_user_id ilike ${pattern})
    or ${instagramField(sql`cl.id`)} ilike ${pattern}
    or exists (select 1 from buyer_labels bl join labels l on l.id = bl.label_id where bl.client_id = cl.id
      and bl.removed_at is null and l.archived_at is null and l.name ilike ${pattern})
    or exists (select 1 from conversations c join conversation_state cs on cs.conversation_id = c.id
      join products p on p.id = cs.identified_product_id where c.client_id = cl.id and not c.owner_testing
      and (p.name ilike ${pattern} or p.name_zh ilike ${pattern})) ${phone})`;
}

/** Caller binds tenant and viewer with withTenantTx; all enrichment is bounded to this page's IDs. */
export async function readCustomersPage(tx: Tx, o: CustomersQuery): Promise<CustomersPage> {
  const q = searchOf(o.q), label = o.label || null, f = o.filters ?? NO_FILTERS;
  // A filter holds when ANY of the person's records holds it (a person is one row: Block P).
  const anyRecord = (cond: RawBuilder<boolean>) => sql<boolean>`exists (select 1 from clients fr where fr.person_id = pm.id and fr.business_id = pm.business_id and ${cond})`;
  const filtered = sql<boolean>`true
    ${f.channel ? sql`and ${anyRecord(sql<boolean>`exists (select 1 from conversations fc where fc.client_id = fr.id and fc.channel = ${f.channel} and not fc.owner_testing)`)}` : sql``}
    ${f.country ? sql`and ${anyRecord(sql<boolean>`upper(fr.country) = any(${countryVariants(f.country)}::text[])`)}` : sql``}
    ${f.language ? sql`and ${anyRecord(sql<boolean>`lower(coalesce(fr.preferred_language, fr.stated_language)) = ${f.language}`)}` : sql``}
    ${f.ordered === 'yes' ? sql`and ${anyRecord(sql<boolean>`exists (select 1 from orders fo where fo.client_id = fr.id and fo.status <> 'cancelled')`)}`
      : f.ordered === 'no' ? sql`and not ${anyRecord(sql<boolean>`exists (select 1 from orders fo where fo.client_id = fr.id and fo.status <> 'cancelled')`)}` : sql``}
    ${f.seen === 'never' ? sql`and a.last_at is null`
      : f.seen === 'older' ? sql`and a.last_at < now() - interval '90 days'`
      : f.seen ? sql`and a.last_at >= now() - make_interval(days => ${Number(f.seen)})` : sql``}`;
  // The order: by the last contact (the list's own), the last order, or the newest customer first.
  const orderAt = f.sort === 'order'
    ? sql`(select max(o2.created_at) from orders o2 join clients oc on oc.id = o2.client_id where oc.person_id = pm.id and o2.status <> 'cancelled')`
    : f.sort === 'new' ? sql`pm.created_at` : sql`a.last_at`;
  const carrying = !label ? sql`true` : !customerIdShape(label) ? sql`false`
    : sql`exists (select 1 from buyer_labels bl join labels l on l.id = bl.label_id where bl.client_id = cl.id
      and bl.label_id = ${label}::uuid and bl.removed_at is null and l.archived_at is null)`;
  type Row = {id:string; name:string|null; phone:string|null; email:string|null; instagram:string|null; order_at:Date|null; last_at:Date|null; last_wrote:Date|null; waiting:boolean; conversation_id:string|null; channels:string[]};
  const page = await readCustomerKeyset<Row>(tx,sql`
    with real_chats as (
      select c.id,c.client_id,c.channel,${needsOwnerFor(o.viewerId)} as waiting,
        max(m.sent_at) as last_at, max(m.sent_at) filter (where m.direction = 'inbound') as last_wrote
      from conversations c left join messages m on m.conversation_id = c.id and not m.is_duplicate
      where c.business_id = ${o.businessId}::uuid and not c.owner_testing group by c.id
    ), activity as (
      -- Block P (0244): one row per PERSON. A person's chats on all their records are its activity.
      select pc.person_id,max(last_at) as last_at,max(last_wrote) as last_wrote,bool_or(waiting) as waiting,
        (array_agg(rc.id order by waiting desc,last_at desc nulls last,rc.id))[1] as conversation_id,
        array_agg(distinct channel order by channel) as channels
      from real_chats rc join clients pc on pc.id = rc.client_id group by pc.person_id
    )
    select pm.id,pm.display_name as name,
      coalesce(pm.phone,(select o2.phone from clients o2 where o2.person_id = pm.id and o2.phone is not null order by o2.created_at,o2.id limit 1)) as phone,
      coalesce(pm.email,(select o2.email from clients o2 where o2.person_id = pm.id and o2.email is not null order by o2.created_at,o2.id limit 1)) as email,
      ${instagramField(sql`pm.id`)} as instagram,
      ${orderAt} as order_at,a.last_at,a.last_wrote,
      coalesce(a.waiting,false) as waiting,a.conversation_id::text,coalesce(a.channels,array[]::text[]) as channels
    from clients pm left join activity a on a.person_id = pm.id
    where pm.business_id = ${o.businessId}::uuid and pm.person_id = pm.id
      -- The person is listed when ANY of its records is a real customer that matches and carries the label.
      and exists (select 1 from clients cl where cl.person_id = pm.id and cl.business_id = pm.business_id
        and ${realCustomer} and ${matching(q)} and ${carrying})
      and ${filtered}`,
  ['customers',o.businessId,o.viewerId ?? null,q,label,f],o);
  const ids = page.rows.map((r) => r.id);
  const [values,faces,labels] = await Promise.all([
    customerValues(tx,ids,new Date(),{realOnly:true}),faceVersions(tx,ids),
    // A person's labels are those on any of its records, each once.
    sql<{client_id:string;id:string;name:string}>`select distinct pc.person_id::text as client_id,l.id::text as id,l.name,lower(l.name) as k
      from buyer_labels bl join labels l on l.id = bl.label_id join clients pc on pc.id = bl.client_id
      where bl.business_id = ${o.businessId}::uuid and pc.person_id = any(${ids}::uuid[]) and bl.removed_at is null and l.archived_at is null
      order by k,id`.execute(tx),
  ]);
  return {...page,q,label,filters:f,rows:page.rows.map((r) => ({clientId:r.id,name:r.name,phone:r.phone,email:r.email,instagram:r.instagram,
    photo:faces.get(r.id) ?? null,channels:r.channels,lastContactAt:r.last_at,lastWrote:r.last_wrote,
    waiting:r.waiting,conversationId:r.conversation_id,value:values.get(r.id)!,labels:labels.rows.filter((l) => l.client_id === r.id).map(({id,name}) => ({id,name}))}))};
}

export async function readCustomerSelection(tx: Tx, o: CustomerPageOptions & { readonly businessId: BusinessId; readonly clientId: string; readonly conversationId?: string; readonly viewerId?: string }): Promise<CustomerSelection | null> {
  if (!customerIdShape(o.clientId) || (o.conversationId !== undefined && !customerIdShape(o.conversationId))) return null;
  const authorised = (await sql<{id:string}>`select cl.id from clients cl where cl.business_id = ${o.businessId}::uuid
    and cl.id = ${o.clientId}::uuid and ${realCustomer}
    ${o.conversationId === undefined ? sql`` : sql`and exists (select 1 from conversations c where c.id = ${o.conversationId}::uuid
      and c.client_id = cl.id and c.business_id = cl.business_id and not c.owner_testing)`}`.execute(tx)).rows[0];
  if (!authorised) return null;
  const card = await loadCustomerCard(tx,authorised.id,o.viewerId,{realOnly:true});
  if (!card) return null;
  type Row = {id:string;channel:string;active:boolean;order_at:Date|null;waiting:boolean};
  const page = await readCustomerKeyset<Row>(tx,sql`select c.id,c.channel,c.is_active as active,${needsOwnerFor(o.viewerId)} as waiting,
      (select max(m.sent_at) from messages m where m.conversation_id = c.id and not m.is_duplicate) as order_at
    from conversations c where c.business_id = ${o.businessId}::uuid and c.client_id = ${o.clientId}::uuid and not c.owner_testing`,
  ['customer-conversations',o.businessId,authorised.id,o.viewerId ?? null],o);
  // Block P (0244) — the card reads the whole person, so its conversation may be another record's: this page opens
  // one of THIS record's own conversations (the person's other records each have their own page).
  const cardOwn = card.conversationId && (await sql<{ id: string }>`select id::text as id from conversations
    where id = ${card.conversationId}::uuid and client_id = ${authorised.id}::uuid and not owner_testing`.execute(tx)).rows[0]
    ? card.conversationId : page.rows[0]?.id ?? null;
  const conversationId = o.conversationId?.toLowerCase() ?? cardOwn;
  // F15: the same recorded stage as Inbox/Today, scoped to the already validated selection.
  const stage = conversationId ? (await stageFacts(tx, [conversationId])).get(conversationId) ?? null : null;
  return {card,conversationId,stage,conversations:{...page,
    rows:page.rows.map((r) => ({id:r.id,channel:r.channel,active:r.active,lastContactAt:r.order_at,waiting:r.waiting}))}};
}
