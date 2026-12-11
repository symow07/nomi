import { describe, expect, it } from 'vitest';
import { renderRecord } from '../../src/api/web/customerRecord.js';
import { renderRecordPrivacy } from '../../src/api/web/conversations.js';
import type { CustomerProfile } from '../../src/db/customerProfile.js';
import type { Viewer } from '../../src/core/conversation/people.js';
import { renderOrder, type OrderView } from '../../src/api/web/orders.js';
import type { CustomerSelection } from '../../src/db/customers.js';
import type { CustomerFile } from '../../src/api/web/conversations.js';
import { decimal } from '../../src/core/types/decimal.js';
import { moneyFromRow } from '../../src/core/types/money.js';

const clientId='00000000-0000-0000-0000-000000000001', conversationId='00000000-0000-0000-0000-000000000002';
const now=new Date('2026-11-16T08:00:00Z');
const value={clientId,spent:moneyFromRow('120','EUR'),orders:1,lastOrderAt:now,regular:false,quietSince:null,omittedCurrencyOrders:1,unknownAmountOrders:1};
const selection:CustomerSelection={card:{clientId,name:'نور <Co>',photo:null,channels:['email'],lastWrote:now,bought:[{name:'Canvas bag',nameZh:'帆布袋',quantity:10,unit:'pcs'}],askedAbout:[],value,waiting:true,conversationId},conversationId,conversations:{rows:[{id:conversationId,channel:'email',active:true,lastContactAt:now,waiting:true}],total:1,from:1,to:1,next:null,prev:null}};
const file:CustomerFile={conversationId,buyer:'نور <Co>',country:null,channel:'email',status:{t:'talking'},statusTone:'muted',needsOwner:true,profile:{firstContact:now,products:[],quoteCount:1,orderCount:1},timeline:[],context:{products:[],latestQuote:null,order:null,corrections:[]},customer:{clientId,photo:null,value}};
const order:OrderView={orderId:'order-1',reference:'ORDER-2026-1',conversationId,buyer:'نور <Co>',clientId,productName:'Canvas bag',productSku:'BAG-01',quantity:10,unit:'pcs',unitPriceAmount:decimal('12'),totalAmount:decimal('120'),currency:'EUR',email:null,paymentTerms:'Before dispatch',incoterm:'DAP',sellerName:'Example shop',confirmedAt:now,history:[{state:'shipped',at:now,note:'Keep this note',trackingReference:'TRACK-123',by:'owner'}]};

describe('Block 3 F15 — compact records retain their scoped work',()=>{
 // Rule 168 (2026-12-11) — the record redrawn (customerRecord.ts): the same facts and the same privacy acts.
 const profile:CustomerProfile={since:now,email:null,phone:null,handles:[],holder:{assignedTo:null,snoozed:false,done:false,active:true},people:[],
  rate:{asked:2,answered:1},conversations:[{id:conversationId,channel:'email',done:false,at:now,said:'Hello'}],story:[],involved:{nomi:true,people:[{name:'Sara Lee',isOwner:false,gone:false,at:now},{name:'Omar',isOwner:false,gone:true,at:now}]}};
 const record=(sel:CustomerSelection,f:CustomerFile,locale:'en'|'ar'|'zh'|'es'|'fr'='en',viewer?:Viewer)=>renderRecord({selection:sel,profile,details:null,labels:[],labelsHtml:'',personHtml:'',
  privacyHtml:renderRecordPrivacy(f,locale,now,viewer),mayEdit:true},locale,now);
 it('shows the newest conversation\'s stage as its own fact, never guessed from an order',()=>{
  const html=record({...selection,stage:{stage:'price',value:null,product:null,thumb:null}},file);
  expect(html).toContain('Stage');expect(html).toContain('Price given');
  expect(record(selection,file)).not.toContain('>Stage<');
 });
 // The owner, 2026-12-11: everyone who ever acted in their conversations, not the assignee alone.
 it('names everyone who took part: Nomi, then each person, a former one too',()=>{
  const html=record(selection,file);
  expect(html).toContain('In the conversation');
  expect(html).toContain('<bdi>Sara Lee</bdi>');
  expect(html).toMatch(/<span class="rc-who is-gone">[^]*?<bdi>Omar<\/bdi>/);
 });
 it('counts orders, opens the list only for several, and qualifies the money spent',()=>{
  for(const locale of ['en','ar','zh','es','fr'] as const)for(const count of [0,1,2]){
   const card={...selection.card,value:{...value,orders:count}};
   const html=record({...selection,card},file,locale);
   expect(html.includes(`/app/customers/orders?client=${clientId}`),`${locale}/${count}`).toBe(count>1);
  }
  const html=record(selection,file);
  expect(html).toContain('other currencies');expect(html).toContain('without a recorded amount');
  expect(html.match(/<h1\b/g)).toHaveLength(1);
 });
 it('keeps a waiting deletion request open and preserves the owner/staff distinction',()=>{
  const asked={...file,deletionAsk:{id:'ask-1',askedAt:now,asks:1,conversationId,buyer:file.buyer,words:'Delete my details'}};
  const owner=record(selection,asked);
  expect(owner).toMatch(/<details\b[^>]*id="record-privacy"[^>]*\bopen\b/);
  expect(owner).toContain('Delete my details');
  expect(owner).toContain('/deletion/erase');expect(owner).toContain('/deletion/dismiss');
  const staff=record(selection,asked,'en',{isOwner:false});
  expect(staff).not.toContain('/deletion/erase');expect(staff).not.toContain('/copy.csv');
  expect(staff).toContain('/opt-out/record');expect(staff).toContain('Delete my details');
 });
 it('keeps the order editor and proforma on request, with the same update and document controls',()=>{
  const html=renderOrder(order,'en',null);
  // Jury fix G3 (DESIGN-42) — the stage is recorded on the page, by buttons, not in a fold.
  expect(html).toMatch(/<section\b[^>]*id="order-update"[^>]*>/);
  expect(html).not.toMatch(/<details\b[^>]*id="order-update"/);
  expect(html).toContain('action="/app/orders/order-1/update"');
  for(const name of ['state','tracking','note'])expect(html).toContain(`name="${name}"`);
  expect(html).toContain('maxlength="200"');
  expect(html).toContain('id="order-document"');
  expect(html).toContain('/app/orders/order-1/proforma.txt');
  expect(html).toContain('/app/orders/order-1/proforma-link');
  expect(html).toContain('TRACK-123');expect(html).toContain('Keep this note');
  expect(html).not.toContain('value="pending_confirmation"');
  const progression=html.match(/<ol class="order-progress"[\s\S]*?<\/ol>/)?.[0]??'';
  expect(progression).toContain('Confirmed');expect(progression).toContain('Shipped');
  expect(progression).not.toContain('Being prepared');
 });
});
