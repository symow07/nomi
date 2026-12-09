import type { Locale } from '../../core/owner/i18n/locale.js';
import { capabilityName,languageDisplay,messages,type MessageKey } from '../../core/owner/i18n/messages.js';
import { ACTIVITY_SHOWS,type AssistantActivityRow,type AssistantActivityShow } from '../../db/assistantActivity.js';
import type { AssistantPage } from '../../db/assistantKnowledge.js';
import { esc,conversationUrl } from './layout.js';
import { t } from './say.js';
import * as show from './values.js';
import { dayKey, formatList } from '../../core/owner/i18n/format.js';
import { workspaceZone } from './zone.js';
import { assistantName } from './say.js';
/** UI Block 6 (F30, F39) — the same pages above a list and below it; each its own named landmark. */
export function assistantPager<T>(page:AssistantPage<T>,locale:Locale,href:(n:number)=>string,where:'above'|'below'='below'):string {
 // The text pass (2026-11-26): a list that fits on one page has no pager ("1–7 of 7" said nothing).
 if(!page.prev&&!page.next)return '';
 return `<nav class="aa-pager aa-pager-${where}" aria-label="${esc(t(locale,where==='above'?'assistantArea.pagesAbove':'assistantArea.pagesBelow'))}">${page.prev?`<a href="${esc(href(page.prev))}">${esc(t(locale,'assistantArea.previous'))}</a>`:''}<span class="caption">${esc(t(locale,'assistantArea.range',{from:page.from,to:page.to,total:page.total}))}</span>${page.next?`<a href="${esc(href(page.next))}">${esc(t(locale,'assistantArea.next'))}</a>`:''}</nav>`;
}
/**
 * UI Block 6 · F39 — COMPACT DATED EVENTS: the day once, then each event on its own row — its time, who did it (your
 * team, or the assistant by name when it went back to waiting on its own), what happened, and its conversation. The
 * filters and the pages sit above the list and below it; a page keeps its filter.
 */
export function renderAssistantActivity(page:AssistantPage<AssistantActivityRow>,locale:Locale,only:AssistantActivityShow='all'):string {
 const base='/app/assistant/activity',href=(n:number)=>`${base}?${only==='all'?'':`show=${only}&`}page=${n}`;
 const filters=`<nav class="aa-filter" aria-label="${esc(t(locale,'aaActivity.filter.label'))}">${ACTIVITY_SHOWS.map(k=>
  `<a href="${k==='all'?base:`${base}?show=${k}`}"${k===only?' aria-current="page"':''}>${esc(t(locale,`aaActivity.filter.${k}` as MessageKey,{name:assistantName(locale)}))}</a>`).join('')}</nav>`;
 const zone=workspaceZone();
 const groups:{key:string;at:Date;rows:AssistantActivityRow[]}[]=[];
 for(const g of page.rows){const key=dayKey(g.at,zone);const last=groups.at(-1);if(last&&last.key===key)last.rows.push(g);else groups.push({key,at:g.at,rows:[g]});}
 // The text audit (2026-11-26): the actor is said only when it is the assistant (the rest is the team's, as the page's lede
 // says); kinds set or taken back in the same minute are ONE row naming them all.
 type Shown={first:AssistantActivityRow;caps:string[]};
 const same=(a:AssistantActivityRow,b:AssistantActivityRow)=>(a.kind==='promote'||a.kind==='revoke')&&a.kind===b.kind&&!a.conversationId&&!b.conversationId&&!a.language&&!b.language&&Math.floor(a.at.getTime()/60000)===Math.floor(b.at.getTime()/60000);
 const merged=(rows:AssistantActivityRow[]):Shown[]=>{const out:Shown[]=[];for(const g of rows){const last=out.at(-1);if(last&&g.capability&&last.first.capability&&same(last.first,g))last.caps.push(g.capability);else out.push({first:g,caps:g.capability?[g.capability]:[]});}return out;};
 const row=({first:g,caps}:Shown)=>{
  const cap=capabilityName(locale,g.capability??''),why=t(locale,`demote.why.${g.why??'repeated_corrections'}` as MessageKey),name=assistantName(locale);
  const has=(key:string)=>Object.hasOwn(messages.en,key);
  // K5 — what the assistant did itself, each with its reason in the owner's words.
  const reason=g.kind==='held'?(has(`reports.held.${g.why}`)?t(locale,`reports.held.${g.why}` as MessageKey):''):g.kind==='handed'
   ?(g.why&&has(`takeover.reason.${g.why}`)?t(locale,`takeover.reason.${g.why}` as MessageKey):t(locale,'monthReport.handed.other')):'';
  const text=caps.length>1?t(locale,g.kind==='promote'?'employee.growth.promote.many':'employee.growth.revoke.many',{caps:formatList(locale,caps.map(c=>capabilityName(locale,c)))})
   :g.kind==='sent'?t(locale,'aaActivity.sent',{name}):g.kind==='held'?t(locale,'aaActivity.held',{why:reason}):g.kind==='handed'?t(locale,'aaActivity.handed',{name,why:reason})
   :g.kind==='self_demote'?t(locale,g.language?'employee.growth.self_demote.inLanguage':'employee.growth.self_demote',{cap,why,...(g.language?{language:languageDisplay(locale,g.language)}:{})}):t(locale,`employee.growth.${g.kind}` as MessageKey,g.capability?{cap}:{});
  // A person's change says who made it and why; it opens the page where what goes alone is set.
  const revokeWhy=g.kind==='revoke'&&g.why&&has(`demote.why.${g.why}`)?`<p class="aa-why">${esc(why)}</p>`:'';
  const by=g.who?`<span class="aa-actor">${esc(t(locale,'aaActivity.by',{who:g.who}))}</span>`:'';
  const door=g.conversationId?`<a href="${esc(conversationUrl(g.conversationId))}">${g.customer?`<bdi>${esc(g.customer)}</bdi>`:esc(t(locale,'assistantArea.conversation'))}</a>`
   :g.kind==='promote'||g.kind==='revoke'||g.kind==='self_demote'?`<a href="/app/assistant/permissions">${esc(t(locale,'aaActivity.change'))}</a>`:'';
  return `<li class="aa-event" id="event-${esc(g.id)}"><time datetime="${esc(g.at.toISOString())}">${esc(show.time(locale,g.at))}</time><div class="aa-body">${g.kind==='self_demote'?`<span class="aa-actor">${esc(name)}</span>`:by}<p class="aa-what">${esc(text)}</p>${revokeWhy}${door}</div></li>`;
 };
 const list=page.rows.length?groups.map(d=>`<section class="aa-dayset"><h2 class="aa-day">${esc(show.dateYear(locale,d.at))}</h2><ol class="aa-events">${merged(d.rows).map(row).join('')}</ol></section>`).join('')
  :`<p>${esc(t(locale,'assistantArea.activityEmpty'))}</p>`;
 return `<h1 class="page">${esc(t(locale,'assistantArea.activity'))}</h1><p class="lede">${esc(t(locale,'assistantArea.activityIntro'))}</p>${filters}${
  page.total>0?assistantPager(page,locale,href,'above'):''}${list}${assistantPager(page,locale,href)}`;
}
