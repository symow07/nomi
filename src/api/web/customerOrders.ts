import type { Locale } from '../../core/owner/i18n/locale.js';
import { filterBar } from './filterBar.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { ORDER_STATES } from '../../core/commerce/orderState.js';
import type { CustomerOrdersPage } from '../../db/customerOrders.js';
import { customerPager, customerReturnHref } from './customers.js';
import { productName } from './inbox.js';
import { unitFor } from './products.js';
import { esc } from './layout.js';
import { stateBlock, stateNext } from './stateBlock.js';
import { listDate } from './listPager.js';
import { t } from './say.js';
import { payTone, stateTone } from './orders.js';
import * as show from './values.js';

export function renderCustomerOrders(data:CustomerOrdersPage,locale:Locale,now:Date,opts:{readonly customerName?:string;readonly returnHref?:string;readonly folds?:string}={}):string {
 const query=new URLSearchParams();if(data.q)query.set('q',data.q);if(data.clientId)query.set('client',data.clientId);if(data.state)query.set('state',data.state);
 const base='/app/customers/orders'+(query.size?'?'+query:'');
 const source=customerReturnHref(opts.returnHref??base).split('#')[0]!;
 const stateName=(state:string)=>t(locale,`order.state.${state}` as MessageKey);
 const rows=data.rows.map(o=>`<li class="ca-order" id="order-${esc(o.id)}"><div class="ca-order-title"><a href="/app/orders/${encodeURIComponent(o.id)}?from=${encodeURIComponent(source+'#order-'+o.id)}">${esc(show.orderNumber(locale,o.reference))}</a><a class="ca-order-customer" href="/app/customers/${encodeURIComponent(o.clientId)}?from=${encodeURIComponent(source+'#order-'+o.id)}"><bdi>${esc(o.customerName??t(locale,'common.buyer'))}</bdi></a><span class="ca-order-marks">${/* Jury fix G3 (DESIGN-42) — the stage and the payment as marks, not plain text. */''}<span class="pill ${o.state?stateTone(o.state):'muted'}">${esc(o.state?stateName(o.state):t(locale,'customers.unknownState'))}</span><span class="pill ${payTone(o.payment??'unpaid')}">${esc(t(locale,`juryG.order.pay.${o.payment??'unpaid'}` as MessageKey))}</span></span></div><dl class="ca-order-facts"><div><dt>${esc(t(locale,'customers.product'))}</dt><dd><bdi>${esc(productName(locale,{name:o.productName,nameZh:o.productNameZh})??t(locale,'pcard.unnamedProduct'))}</bdi><span>${esc(show.quantityOf(locale,o.quantity,unitFor(locale,o.unit,o.quantity)))}${(o.lineCount??1)>1?` · ${esc(t(locale,'juryG.order.moreLines',{n:String((o.lineCount??1)-1)}))}`:''}</span></dd></div><div class="ca-of-amount"><dt>${esc(t(locale,'customers.amount'))}</dt><dd><bdi>${esc(o.total?show.money(locale,o.total):t(locale,'customers.noAmount'))}</bdi></dd></div><div><dt>${esc(t(locale,'customers.created'))}</dt><dd>${esc(listDate(locale,o.createdAt,now))}</dd></div>${o.stateAt?`<div><dt>${esc(t(locale,'customers.stateAt'))}</dt><dd>${esc(listDate(locale,o.stateAt,now))}</dd></div>`:''}</dl></li>`).join('');
 const pageHref=(direction:'after'|'before',cursor:string)=>{const q=new URLSearchParams(query);q.set(direction,cursor);return '/app/customers/orders?'+q;};
 const pager=customerPager(data,locale,pageHref,'below');const pagerAbove=customerPager(data,locale,pageHref,'above');
 // UI Block 9 (F09): the columns are named once, above the list; each row keeps its keys (read aloud, and shown on a phone).
 const three=!data.rows.some(o=>o.stateAt);
 const listHead=`<div class="ca-order-head${three?' ca-of3':''}" aria-hidden="true"><span>${esc(t(locale,'inbox.ctx.order'))}</span><span class="ca-oh-facts"><span>${esc(t(locale,'customers.product'))}</span><span class="num">${esc(t(locale,'customers.amount'))}</span><span>${esc(t(locale,'customers.created'))}</span>${three?'':`<span>${esc(t(locale,'customers.stateAt'))}</span>`}</span></div>`;
 return `<section class="customer-orders"><header class="ca-heading"><h1>${esc(t(locale,'customers.orders'))}</h1>${opts.customerName?`<p><bdi>${esc(opts.customerName)}</bdi></p>`:''}</header>${opts.folds??''}${/* Jury fixes A5 (DESIGN-23): no filters over a list of none. */''}${!rows&&!data.q&&!data.state&&!data.clientId?'':filterBar({locale,action:'/app/customers/orders',cls:'ca-filters',name:t(locale,'customers.searchOrders'),hidden:data.clientId?`<input type="hidden" name="client" value="${esc(data.clientId)}">`:'',search:{label:t(locale,'customers.searchOrders'),cls:'ca-search',control:`<input type="search" name="q" value="${esc(data.q)}" placeholder="${esc(t(locale,'customers.orderSearchHint'))}">`},fields:[{label:t(locale,'customers.state'),control:`<select name="state"><option value="">${esc(t(locale,'customers.allStates'))}</option>${['pending_confirmation',...ORDER_STATES].map(state=>`<option value="${state}"${state===data.state?' selected':''}>${esc(stateName(state))}</option>`).join('')}</select>`}],submit:t(locale,'verb.apply'),clear:data.q||data.state||data.clientId?{href:'/app/customers/orders',label:t(locale,'customers.clear')}:null,active:data.state?1:0})}${rows?`${pagerAbove}${listHead}<ul class="ca-orders${three?' ca-of3':''}">${rows}</ul>${pager}`:data.q||data.state||data.clientId?stateBlock('nomatch',{heading:t(locale,'state.orders.none.h'),body:t(locale,'state.orders.none.p'),nextHtml:stateNext('/app/customers/orders',t(locale,'state.clearFilters'))}):stateBlock('empty',{heading:t(locale,'state.orders.h'),body:t(locale,'state.orders.p'),nextHtml:stateNext('/app/inbox',t(locale,'nav.inbox'))})}</section>`;
}
