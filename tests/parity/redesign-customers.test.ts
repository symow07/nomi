import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { sectionSidebar, sectionChooser } from '../../src/api/web/sections.js';
import { renderCustomers, customerArea, customerReturnHref } from '../../src/api/web/customers.js';
import { renderRecord } from '../../src/api/web/customerRecord.js';
import { renderRecordPrivacy } from '../../src/api/web/conversations.js';
import type { CustomerProfile } from '../../src/db/customerProfile.js';
import type { Viewer } from '../../src/core/conversation/people.js';
import { renderCustomerOrders } from '../../src/api/web/customerOrders.js';
import { renderOrder, type OrderView } from '../../src/api/web/orders.js';
import { moneyFromRow } from '../../src/core/types/money.js';
import type { CustomerSelection, CustomersPage } from '../../src/db/customers.js';
import type { CustomerFile } from '../../src/api/web/conversations.js';
import { withWorkspace } from '../../src/api/web/say.js';
import { buttonsAndDoors } from './buttons-and-doors.js';
const id='00000000-0000-0000-0000-000000000001', cid='00000000-0000-0000-0000-000000000002';
const now=new Date('2026-11-06T09:00:00Z');
const value={clientId:id,spent:moneyFromRow('50','EUR')!,orders:3,lastOrderAt:now,regular:true,quietSince:null,omittedCurrencyOrders:1,unknownAmountOrders:1};
const page:CustomersPage={rows:[{clientId:id,name:'A <shop>',phone:null,email:null,photo:null,channels:['email'],lastContactAt:null,lastWrote:null,waiting:true,conversationId:null,value,labels:[{id:'label-id',name:'VIP <local>'}]}],total:1,from:1,to:1,next:'next-cursor',prev:null,q:'A & B',label:'label-id'};
const selection:CustomerSelection={card:{clientId:id,name:'A <shop>',photo:null,channels:['email'],lastWrote:null,bought:[],askedAbout:[],value,waiting:true,conversationId:cid},conversationId:cid,conversations:{rows:[{id:cid,channel:'email',active:true,lastContactAt:now,waiting:true}],total:1,from:1,to:1,next:null,prev:null}};
const file:CustomerFile={conversationId:cid,buyer:'A <shop>',country:null,channel:'email',status:{t:'talking'},statusTone:'muted',needsOwner:false,profile:{firstContact:null,products:[],quoteCount:0,orderCount:0},timeline:[],context:{products:[],latestQuote:null,order:null,corrections:[]},customer:{clientId:id,photo:null,value}};
describe('Customers area presents the stored records without changing commands',()=>{
 for (const locale of ['en','ar'] as const) {
  it(`${locale}: the text audit (2026-11-26): the way to import is the section menu's (owners only), not a second door beside search`,()=>{
   const empty:CustomersPage={...page,rows:[],total:0,from:0,to:0,next:null,prev:null,q:'',label:null};
   for (const data of [page,empty]) {
    const draw=(viewerRole:'owner'|'team'|'accountant')=>withWorkspace({name:null,several:false,outreach:false,setup:null,viewerRole},()=>renderCustomers(data,locale,now));
    const owner=draw('owner');
    const search=owner.match(/<form\b[^>]*action="\/app\/customers"[^>]*>[\s\S]*?<\/form>/)?.[0]??'';
    // Jury fixes A5 (DESIGN-23): with no customer at all the page is its empty state alone — no search over none.
    if (data === empty) expect(search).toBe(''); else expect(search).not.toBe('');
    expect(owner).not.toContain('/app/customers/import');
    expect(readFileSync(new URL('../../src/api/web/sections.ts', import.meta.url), 'utf8')).toContain("{ label: 'side.import', href: '/app/customers/import', show: owner }");
    expect(buttonsAndDoors(owner)).toEqual([]);
    for (const role of ['team','accountant'] as const) expect(draw(role)).not.toContain('/app/customers/import');
   }
  });
 }
 it('submits the current search and label for owner downloads, with the total across pages',()=>{
  const list=renderCustomers({...page,total:68},'en',now,{owner:true});
  const form=list.match(/<form method="get" action="\/app\/customers"[^>]*>[\s\S]*?<\/form>/)?.[0]??'';
  expect(form).toContain('name="q" value="A &amp; B"');
  expect(form).toContain('name="label" value="label-id"');
  expect(form).toContain('formaction="/app/customers/export.csv"');
  expect(form).not.toContain('name="after"');
  expect(list).toContain('List results <bdi>68</bdi>');
  expect(renderCustomers(page,'en',now,{owner:false})).not.toContain('/app/customers/export.csv');
  const menu=(viewerRole:'owner'|'team'|'accountant')=>withWorkspace({name:null,several:false,outreach:false,setup:null,viewerRole},
    ()=>sectionChooser('en','customers','/app/customers','body').match(/<small class="shop-sample">([^<]*)/)?.[1]??'');
  expect(menu('owner')).toContain('Import');
  for (const role of ['team','accountant'] as const) {
    expect(menu(role)).toContain('Orders');
    expect(menu(role)).not.toContain('Import');
  }
 });
 it('keeps directory search, filter, pagination and row return anchor, and qualifies monetary totals',()=>{
  const html=renderCustomers(page,'en',now,{returnHref:'/app/customers?q=A%20%26%20B&label=label-id&after=previous'});
  expect(html).toContain('A &lt;shop&gt;');expect(html).toContain('VIP &lt;local&gt;');expect(html).toContain(`id="customer-${id}"`);
  expect(html).toContain('name="label"');expect(html).toContain('next-cursor');expect(html).toContain('from=');expect(html).toContain('after%3Dprevious%23customer-');
  expect(html).toContain('other currencies');expect(html).toContain('without a recorded amount');expect(html).toContain('No contact recorded');
  expect(html).not.toContain('method="post"');expect(html).not.toContain('/app/books/');
 });
 it('allows only local customer-list return addresses',()=>{
  expect(customerReturnHref('https://evil.test/app/customers')).toBe('/app/customers');
  expect(customerReturnHref('/app/customers/orders?state=shipped&x=bad#order-00000000-0000-0000-0000-000000000001')).toBe('/app/customers/orders?state=shipped#order-00000000-0000-0000-0000-000000000001');
 });
 // Rule 168 (2026-12-11) — the record redrawn (customerRecord.ts).
 const profile:CustomerProfile={since:now,email:null,phone:null,handles:[],holder:null,people:[],rate:{asked:0,answered:0},conversations:[],story:[],involved:{nomi:false,people:[]}};
 const record=(sel:CustomerSelection,f:CustomerFile|null,viewer?:Viewer,returnHref?:string)=>renderRecord({selection:sel,profile,details:null,labels:[],labelsHtml:'',personHtml:'',
  privacyHtml:f&&f.conversationId===sel.conversationId?renderRecordPrivacy(f,'en',now,viewer,returnHref):'',mayEdit:viewer?.isOwner!==false,...(returnHref?{returnHref}:{})},'en',now);
 it('one heading, the history, the profile column and the privacy acts',()=>{
  const html=record(selection,file);
  expect(html.match(/<h1\b/g)).toHaveLength(1);expect(html).toContain('History');expect(html).toContain('Information');
  expect(html).toContain('id="copy"');expect(html).toContain('id="deletion"');expect(html).toContain(`href="/app/inbox/${cid}#latest"`);
 });
 it('carries only explicit safe list return context through the stop-contact form and the way back',()=>{
  const href='/app/customers?q=A&after=cursor#customer-'+id;
  const html=record(selection,file,undefined,href);
  const form=html.split(`action="/app/conversations/${cid}/opt-out/record"`)[1]?.split('</form>')[0];
  expect(form).toContain(`name="from" value="/app/customers?q=A&amp;after=cursor#customer-${id}"`);
  expect(record(selection,file)).not.toContain('name="from"');
  expect(html.slice(html.indexOf('id="deletion"'))).not.toContain('name="from"');
 });
 it('keeps staff controls scoped and omits owner-only copy, erasure and edit',()=>{
  const html=record(selection,file,{isOwner:false});
  expect(html).not.toContain('id="copy"');expect(html).not.toContain('/erase');expect(html).not.toContain('/details"');
  expect(html).toContain(`/app/conversations/${cid}/opt-out/record`);
 });
 it('never invents conversation commands',()=>{
  const none={...selection,conversationId:null,card:{...selection.card,conversationId:null},conversations:{...selection.conversations,rows:[],total:0,from:0,to:0}};
  const html=record(none,file);
  expect(html).toContain('No conversations yet');expect(html).not.toContain('method="post"');expect(html).not.toContain('id="deletion"');
 });
 it('keeps outreach absent when unavailable and offers native section selection',()=>{
  // The navigation block (2026-11-25): the area's sections are the shell's sidebar and chooser, drawn from one map.
  expect(customerArea('body','en','all')).toBe('<div class="customer-area">body</div>');
  const html=sectionChooser('en','customers','/app/customers','body');expect(html).not.toContain('/app/customers/outreach');expect(html).toContain('area-chooser');expect(html).toContain('href="/app/customers" aria-current="page"');
  expect(sectionSidebar('en','customers','/app/customers')).not.toContain('/app/customers/outreach');
 });
 it('shows pending confirmation in operational list and detail without adding a writable state',()=>{
  const html=renderCustomerOrders({rows:[{id:'o-1',clientId:id,customerName:'A <shop>',conversationId:cid,reference:'REF-1',productId:null,productName:null,productNameZh:null,quantity:4,unit:'pcs',unitPrice:null,total:null,state:'pending_confirmation',stateAt:now,createdAt:now,confirmedAt:null}],total:1,from:1,to:1,next:null,prev:null,q:'',clientId:null,state:null},'en',now);
  expect(html).toContain('Waiting to be confirmed');expect(html).toContain('Amount not recorded');expect(html).not.toContain('method="post"');
  const order:OrderView={orderId:'o-1',reference:'REF-1',conversationId:cid,buyer:'A',productName:null,productSku:'',quantity:4,unit:'pcs',unitPriceAmount:null,totalAmount:null,currency:'EUR',email:null,paymentTerms:null,sellerName:'Shop',confirmedAt:null,history:[{state:'pending_confirmation',at:now,note:null,trackingReference:null,by:'owner'}]};
  const contextual=renderOrder(order,'en',null,{returnHref:'/app/customers/orders?state=shipped&after=cursor'});
  expect(contextual.split('action="/app/orders/o-1/update"')[1]?.split('</form>')[0]).toContain('name="from" value="/app/customers/orders?state=shipped&amp;after=cursor"');
  const detail=renderOrder(order,'en',null);expect(detail).not.toContain('name="from"');expect(detail).toContain('Waiting to be confirmed');expect(detail).not.toContain('value="pending_confirmation"');
  expect(renderOrder({...order,history:[],recordedState:'pending_confirmation',confirmedAt:now},'en',null)).toContain('<span class="pill warn">Waiting to be confirmed</span>');
 });
});
