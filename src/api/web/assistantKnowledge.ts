import type {Locale} from '../../core/owner/i18n/locale.js';
import type {MessageKey} from '../../core/owner/i18n/messages.js';
import type {AssistantPage,KnowledgeProductRow,KnowledgeFactRow,KnowledgeReadingRow} from '../../db/assistantKnowledge.js';
import {esc} from './layout.js';
import { filterBar } from './filterBar.js';
import {t,tn} from './say.js';
import {assistantPager} from './assistantActivity.js';
import {renderKnowledgeIndex,businessTeachForm} from './knowledge.js';
import {flashBanner,type Flash} from './flash.js';
import * as show from './values.js';
import {menuGroup,menuRow} from './settings.js';
import {TOPICS_PATH} from './askAsCustomer.js';
export type KnowledgeView='needs-answer'|'facts'|'products'|'readings';
export const knowledgeView=(raw:unknown):KnowledgeView=>raw==='facts'||raw==='products'||raw==='readings'?raw:'needs-answer';
/** UI Block 6 (F30) — which of the page's two add actions a link asks open (`?open=teach|page`); the script opens a `#hash` too. */
export type KnowledgeOpen=''|'teach'|'page';
export const knowledgeOpen=(raw:unknown):KnowledgeOpen=>raw==='teach'||raw==='page'?raw:'';
/**
 * UI Block 6 (F30) — the knowledge lists. Adding comes first, above every list: teach a fact, read a page of the
 * site, add products — each a disclosure (or a door) at the top, so adding never means scrolling past what is
 * known. Each list is rows with its columns named (type, source, status; taught, status; lines, status, date), a
 * search row, and the pages above the list and below it. Every form, field and door the page had is kept.
 */
export function renderAssistantKnowledge(locale:Locale,v:{view:KnowledgeView;q:string;state:string;range:string;prefill:string;returnHref:string;flash:Flash|null;gaps:string;starter?:string;suggestions:string;period:string;readingForm:string;readingOpen?:boolean;open?:KnowledgeOpen;products:AssistantPage<KnowledgeProductRow>;facts:AssistantPage<KnowledgeFactRow>;readings:AssistantPage<KnowledgeReadingRow>;ask?:string}):string {
 const text=(k:MessageKey)=>esc(t(locale,k));
 const href=(view:KnowledgeView,page?:number)=>'/app/assistant/knowledge?'+new URLSearchParams({view,...(v.q?{q:v.q}:{}),...(v.range?{range:v.range}:{}),...(v.state?{state:v.state}:{}),...(page?{page:String(page)}:{})}).toString();
 const tabs:readonly [KnowledgeView,MessageKey][]=[['needs-answer','assistantKnowledge.needsAnswer'],['facts','assistantKnowledge.facts'],['products','nav.products'],['readings','assistantKnowledge.readings']];
 const openTeach=v.prefill!==''||v.open==='teach'||(v.view==='facts'&&v.facts.total===0&&!v.q);
 const openPage=v.readingOpen===true||v.open==='page';
 const actions=`<div class="ak-actions" id="add"><details class="ak-add" id="add-fact"${openTeach?' open':''}><summary class="btn">${text('knowledgeList.teach')}</summary>${businessTeachForm(locale,v.prefill,v.returnHref)}</details><details class="ak-add" id="add-page"${openPage?' open':''}><summary class="btn">${text('knowledgeList.readPage')}</summary>${v.readingForm}</details><a class="deeper ak-addproduct" href="/app/products/add">${text('knowledgeList.addProduct')}</a></div>`;
 const page=v.view==='facts'?v.facts:v.view==='products'?v.products:v.readings;
 const filter=v.view==='needs-answer'?'':filterBar({locale,action:'/app/assistant/knowledge',cls:'ak-search',name:t(locale,'assistantKnowledge.search'),hidden:`<input type="hidden" name="view" value="${v.view}">`,search:{label:t(locale,'assistantKnowledge.search'),control:`<input id="knowledge-search" type="search" name="q" value="${esc(v.q)}" maxlength="200">`},fields:v.view==='products'||v.view==='readings'?[{label:t(locale,'assistantKnowledge.show'),control:`<select id="knowledge-state" name="state">${(v.view==='products'?[['active','assistantKnowledge.active'],['inactive','assistantKnowledge.inactive'],['all','assistantKnowledge.all']]:[['all','assistantKnowledge.all'],['pending','assistantKnowledge.pending'],['approved','assistantKnowledge.approved'],['replaced','assistantKnowledge.replaced']]).map(([value,label])=>`<option value="${value}"${v.state===value?' selected':''}>${text(label as MessageKey)}</option>`).join('')}</select>`}]:[],submit:t(locale,'assistantKnowledge.search'),active:(v.view==='products'&&v.state&&v.state!=='active')||(v.view==='readings'&&v.state&&v.state!=='all')?1:0,extra:v.q?`<p class="caption ak-found" role="status">${esc(t(locale,'knowledgeList.found',{n:show.count(locale,page.total)}))}</p>`:''});
 const head=(keys:readonly MessageKey[],num:readonly MessageKey[]=[])=>`<div class="ak-head" aria-hidden="true">${keys.map(k=>`<span${num.includes(k)?' class="num"':''}>${text(k)}</span>`).join('')}</div>`;
 const cell=(k:MessageKey,value:string,cls='')=>`<span class="ak-cell${cls}"><span class="ak-k">${text(k)}</span> <span class="ak-v">${value}</span></span>`;
 const above=(p:AssistantPage<unknown>,view:KnowledgeView)=>p.total>0?assistantPager(p,locale,n=>href(view,n),'above'):'';
 const below=(p:AssistantPage<unknown>,view:KnowledgeView)=>assistantPager(p,locale,n=>href(view,n),'below');
 const body=v.view==='needs-answer'?`${v.gaps}${v.starter??''}${v.suggestions}<p><a class="aa-go" href="/app/assistant/knowledge?view=facts&amp;open=teach#teach">${text('assistantArea.teach')}</a></p>${v.period}`
 :v.view==='facts'?`${v.facts.total===0?`<p>${text('assistantArea.noFacts')}</p>`:''}${above(v.facts,'facts')}${v.facts.total?head(['knowledgeList.fact','knowledgeList.type','knowledgeList.source','knowledgeList.status']):''}${renderKnowledgeIndex({products:[],business:v.facts.rows},locale,v.prefill,{only:'facts',from:v.returnHref})}${below(v.facts,'facts')}`
 :v.view==='products'?`${v.products.total===0?`<p>${text('assistantKnowledge.noProducts')}</p><a href="/app/products/add">${text('products.add')}</a>`:`${above(v.products,'products')}${head(['knowledgeList.product','knowledgeList.taught','knowledgeList.status'])}<ul class="ak-rows ak-products">${v.products.rows.map(p=>`<li class="ak-row"><div class="ak-main"><a class="ak-name" href="/app/assistant/knowledge/products/${esc(p.id)}?from=${encodeURIComponent(v.returnHref)}"><bdi>${esc(p.name??p.nameZh??t(locale,'assistantKnowledge.unnamed'))}</bdi></a></div>${cell('knowledgeList.taught',esc(p.count?tn(locale,'knowledge.product.facts',p.count):t(locale,'knowledge.product.none')))}${cell('knowledgeList.status',text(p.isActive?'assistantKnowledge.active':'assistantKnowledge.inactive'),' ak-state')}</li>`).join('')}</ul>`}${below(v.products,'products')}`
 :`${v.readings.total===0?`<p>${text('assistantKnowledge.noReadings')}</p>`:`${above(v.readings,'readings')}${head(['knowledgeList.page','knowledgeList.lines','knowledgeList.status','knowledgeList.read'],['knowledgeList.lines'])}<ul class="ak-rows ak-readings">${v.readings.rows.map(r=>`<li class="ak-row ak-${r.state}"><div class="ak-main"><a class="ak-name" href="/app/assistant/knowledge/readings/${esc(r.id)}?from=${encodeURIComponent(v.returnHref)}"><bdi>${esc(r.source)}</bdi></a></div>${cell('knowledgeList.lines',esc(show.count(locale,r.lineCount)),' ak-num')}${cell('knowledgeList.status',text(('assistantKnowledge.'+r.state) as MessageKey),' ak-state')}${cell('knowledgeList.read',esc(show.dateYear(locale,r.createdAt)))}</li>`).join('')}</ul>`}${below(v.readings,'readings')}`;
 return `<div class="assistant-knowledge"><h1 class="page">${text('assistantArea.knowledge')}</h1>${flashBanner(v.flash)}${v.ask??''}${actions}<nav class="ak-tabs" aria-label="${text('assistantKnowledge.views')}">${tabs.map(([key,label])=>`<a href="${esc(href(key))}"${key===v.view?' aria-current="page"':''}>${text(label)}</a>`).join('')}</nav>${filter}${body}${menuGroup('more-teach',t(locale,'d9.doors.title'),[
   menuRow({href:'/app/assistant/first-look',icon:'reach',label:t(locale,'j4.title')}),
   menuRow({href:'/app/assistant/knowledge/procedures',icon:'setup',label:t(locale,'procedures.title')}),
   menuRow({href:TOPICS_PATH,icon:'reach',label:t(locale,'d9.topics.title')}),
   menuRow({href:'/app/assistant/knowledge/checks',icon:'check',label:t(locale,'cases.title')})])}<details id="sources" class="ak-sources"><summary>${text('assistantKnowledge.sources')}</summary><p>${text('assistantKnowledge.sourcesHint')}</p><ul class="aa-doors">${[['/app/settings/profile','settings.profile.title'],['/app/products','nav.products'],['/app/business/how-you-sell','factory.sellhow.title'],['/app/business/promises','factory.promise.title']].map(([url,key])=>`<li><a href="${url}">${text(key as MessageKey)}</a></li>`).join('')}</ul></details></div>`;
}
