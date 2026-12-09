import {sql} from 'kysely';
import type {Tx} from './client.js';
import {readAssistantPage,type AssistantPage,type AssistantPageOptions} from './assistantKnowledge.js';
export type AssistantActivityKind='promote'|'revoke'|'self_demote'|'spotcheck_pass'|'spotcheck_improve'|'spotcheck_issue'|'learned_edit'|'sent'|'held'|'handed';
/**
 * Jury fix K5 (AGENT-32) — every row says who did it (`who`: a person's name, when a person did) and why (`why`), and
 * opens what it is about: its conversation, or the page where what goes alone is set.
 */
export type AssistantActivityRow={readonly id:string;readonly kind:AssistantActivityKind;readonly capability:string|null;readonly at:Date;readonly why:string|null;readonly language:string|null;readonly conversationId:string|null;readonly who?:string|null;/** The critique's T9: whose conversation it is, so a row names the customer. */readonly customer?:string|null};
/**
 * UI Block 6 · F39 — which events the page shows: all, what the assistant did (K5: sent alone, held, handed over), the
 * sending changes, the reply checks, or the corrections (a check the owner corrected is a correction too).
 */
export type AssistantActivityShow='all'|'work'|'sending'|'checks'|'edits';
export const ACTIVITY_SHOWS:readonly AssistantActivityShow[]=['all','work','sending','checks','edits'];
export const activityShow=(raw:unknown):AssistantActivityShow=>ACTIVITY_SHOWS.includes(raw as AssistantActivityShow)?raw as AssistantActivityShow:'all';
/** The existing growth union, fully paged. IDs stay text, including bigint capability events. */
export async function readAssistantActivity(tx:Tx,businessId:string,o:AssistantPageOptions&{readonly show?:AssistantActivityShow}={}):Promise<AssistantPage<AssistantActivityRow>> {
 const bid=businessId.toLowerCase(),show=o.show??'all';
 // K5 — who did it: a person's name where a person did (the owner's session writes 'owner'); the system's own, nobody.
 const who=(col:string)=>sql.raw(`(select p.name from people p where p.business_id::text='${bid.replace(/[^0-9a-f-]/g,'')}' and (p.id::text=${col} or (${col}='owner' and p.is_owner)) order by p.is_owner desc limit 1)`);
 const sending=sql`
  select 'capability:'||e.id::text as id,case when e.action='promote' then 'promote' when e.actor='system_self_demoted' then 'self_demote' else 'revoke' end as kind,
   e.capability,e.at,e.reasons[1] as why,e.language,null::text as "conversationId",${who('e.actor')} as who from capability_events e where e.business_id::text=${bid}`;
 const checks=sql`
  select 'check:'||s.id::text as id,case when s.verdict='correct' then 'spotcheck_pass' when s.verdict='needs_improvement' then 'spotcheck_improve' else 'spotcheck_issue' end as kind,
   null::text as capability,s.answered_at as at,null::text as why,null::text as language,c.id::text as "conversationId",null::text as who from spot_checks s
   left join conversations c on c.id=s.conversation_id and c.business_id=s.business_id
   where s.business_id::text=${bid} and s.answered_at is not null`;
 const corrected=sql`
  select 'check:'||s.id::text as id,'spotcheck_improve' as kind,null::text as capability,s.answered_at as at,null::text as why,null::text as language,
   c.id::text as "conversationId",null::text as who from spot_checks s
   left join conversations c on c.id=s.conversation_id and c.business_id=s.business_id
   where s.business_id::text=${bid} and s.answered_at is not null and s.verdict='needs_improvement'`;
 const edits=sql`
  select 'edit:'||d.id::text as id,'learned_edit' as kind,d.capability,d.decided_at as at,null::text as why,null::text as language,c.id::text as "conversationId",
   ${who('x.actor')} as who from drafts d
   left join conversations c on c.id=d.conversation_id and c.business_id=d.business_id
   left join lateral (select e.payload->>'actor' as actor from conversation_events e where e.conversation_id=d.conversation_id and e.type='draft_resolved' and e.payload->>'draftId'=d.id::text limit 1) x on true
   where d.business_id::text=${bid} and d.status='edited' and d.decided_at is not null`;
 // K5 — what the assistant did itself: a reply sent alone, a reply a rule held for a person (and which rule), a customer
 // handed over (and why). The owner's own test conversations are not the business's.
 const work=sql`
  select 'event:'||e.id::text as id,case e.type when 'auto_sent' then 'sent' when 'draft_pending' then 'held' else 'handed' end as kind,
   e.payload->>'capability' as capability,e.created_at as at,
   case e.type when 'draft_pending' then e.payload->>'heldBecause'
     when 'handoff' then coalesce(nullif(e.payload->>'reason',''),(select sg.kind from conversation_signals sg where sg.conversation_id=e.conversation_id and sg.created_at=e.created_at limit 1)) end as why,
   null::text as language,c.id::text as "conversationId",null::text as who
   from conversation_events e join conversations c on c.id=e.conversation_id and c.business_id=e.business_id
   where e.business_id::text=${bid} and not c.owner_testing
     and (e.type='auto_sent' or e.type='handoff' or (e.type='draft_pending' and e.payload ? 'heldBecause'))`;
 const parts=show==='work'?[work]:show==='sending'?[sending]:show==='checks'?[checks]:show==='edits'?[edits,corrected]:[work,sending,checks,edits];
 const page=await readAssistantPage<AssistantActivityRow>(tx,sql.join(parts,sql` union all `),sql`at desc,id`,o);
 // T9 — the customer's name for the rows of this page only: one more read, of at most a page of conversations.
 const ids=[...new Set(page.rows.map(r=>r.conversationId).filter((x):x is string=>!!x))];
 if(!ids.length)return page;
 const names=new Map((await sql<{id:string;name:string|null}>`select c.id::text as id,cl.display_name as name from conversations c join clients cl on cl.id=c.client_id
   where c.business_id::text=${bid} and c.id::text in (${sql.join(ids)})`.execute(tx)).rows.map(r=>[r.id,r.name]));
 return {...page,rows:page.rows.map(r=>r.conversationId&&names.get(r.conversationId)?{...r,customer:names.get(r.conversationId)!}:r)};
}
