import type { Locale } from '../../core/owner/i18n/locale.js';
import { catalogueOperation, type CatalogueRow,type CatalogueReview } from '../../db/waCatalogue.js';
import type { Flash } from './flash.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { esc, labelLang, back } from './layout.js';
import { rowStatus, type RowState } from './patterns.js';
import { t } from './say.js';
import { flashBanner } from './flash.js';
import { moneyFromRow } from '../../core/types/money.js';
import * as show from './values.js';
import { WA_CATALOGUE_EN } from '../../core/owner/i18n/waCatalogue.js';
/** Rule 121 — in the page's language; marked English only while a key still falls back to it. */
const en=(locale:Locale,key:MessageKey)=>labelLang(locale,key)?' lang="en" dir="ltr"':'';
const words=(locale:Locale,key:MessageKey)=>`<bdi${en(locale,key)} class="wc-words">${esc(t(locale,key))}</bdi>`;
/** Each line its own field: the app's form reader keeps one value per name, so one shared name lost every tick but the last. */
export const LINE='line:';
/** The value a ticked box posts: the form draws it on every box, and only this value counts as a tick. */
export const TICKED='on';
/** An English sentence of this area, its {n} a whole number (isolated, as every figure is, on a right-to-left page). */
const ENGLISH=Object.values(WA_CATALOGUE_EN).map(v=>new RegExp('^'+v.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace('\\{n\\}','\\u2068?[0-9]+\\u2069?')+'$'));
const banner=(f:Flash|null)=>f?flashBanner(f).replace(esc(f.text),ENGLISH.some(v=>v.test(f.text))
  ?`<bdi lang="en" dir="ltr" class="wc-words">${esc(f.text)}</bdi>`:`<bdi dir="auto">${esc(f.text)}</bdi>`):'';
const errorWords=(locale:Locale,error:string):string=>{
  const key=({image_expired:'waCatalog.imageExpired',changed:'waCatalog.flash.changed',unknown:'waCatalog.unknown',
    not_accepted:'waCatalog.itemRefused',not_ingested:'waCatalog.flash.failed',connection:'waCatalog.flash.connection',
    too_large:'waCatalog.flash.tooLarge',empty:'waCatalog.flash.empty'} as Record<string,MessageKey>)[error];
  return key?words(locale,key):`${words(locale,'waCatalog.metaSaid')}: <bdi dir="auto">${esc(error)}</bdi>`;
};
const field=(locale:Locale,key:MessageKey,name:string,value:string,max:number,type='text')=>`<label class="pq">${words(locale,key)}<input type="${type}" name="${name}" value="${esc(value)}" maxlength="${max}" dir="auto"></label>`;
const price=(locale:Locale,p:CatalogueRow)=>{const m=p.amount===null?null:moneyFromRow(p.amount,p.currency);return m?show.money(locale,m):'';};
const reasons=(locale:Locale,p:CatalogueRow)=>p.reasons.map(r=>`<li>${words(locale,`waCatalog.reason.${r}` as MessageKey)}</li>`).join('');
/** The text audit (2026-11-26): what a product still needs is counted on its row and listed behind one tap. It was up to
 * six sentences under every product, the same six down the whole page. Nothing is dropped: the list is one tap away. */
const missing=(locale:Locale,p:CatalogueRow)=>`<details class="wc-why"><summary><bdi${en(locale,'waCatalog.toFix.other')} class="wc-words">${
  esc(t(locale,p.reasons.length===1?'waCatalog.toFix.one':'waCatalog.toFix.other',{n:p.reasons.length}))}</bdi></summary><ul>${reasons(locale,p)}</ul></details>`;
const status=(p:CatalogueRow):MessageKey=>p.state==='pending'?'waCatalog.pending':p.state==='unknown'?'waCatalog.unknown':
  p.acceptedFingerprint&&p.reasons.length?'waCatalog.removal':p.acceptedFingerprint&&(p.fingerprint!==p.acceptedFingerprint||p.state!=='synced')?'waCatalog.changed':
    p.state==='synced'?'waCatalog.synced':p.state==='error'?'waCatalog.error':p.state==='removed'?'waCatalog.removed':p.reasons.length?'waCatalog.notPushed':'waCatalog.ready';
/** Jury fix G6 (DESIGN-12) — where a product stands, in the list's three states (pattern 6). */
const ROW_STATE:Partial<Record<MessageKey,RowState>>={'waCatalog.synced':'done','waCatalog.ready':'done','waCatalog.removed':'off',
  'waCatalog.pending':'off','waCatalog.unknown':'off'};
/** The ticked boxes of the list: each product its own field, as the review's lines are (C04). */
export const PRODUCT='product:';
const productDoor=(id:string)=>`/app/products/${encodeURIComponent(id)}/whatsapp`;
const options=(locale:Locale,pairs:readonly (readonly [string,MessageKey])[],current:string)=>pairs.map(([value,key])=>
  `<option value="${esc(value)}"${current===value?' selected':''}>${esc(t(locale,key))}</option>`).join('');
const AVAILABILITY=[['in stock','waCatalog.available'],['out of stock','waCatalog.unavailable'],['available for order','waCatalog.toOrder'],['discontinued','waCatalog.discontinued']] as const;
const CONDITION=[['new','waCatalog.new'],['refurbished','waCatalog.refurbished'],['used','waCatalog.used']] as const;
/**
 * Jury fix G6 (DESIGN-12: "3,700px of identical blocks, all forced into English and left-to-right") — the catalogue is
 * a list: one row per product with its box to tick, its price and where it stands; what a product still needs is
 * counted on its row and listed behind one tap. The fields most products share are filled once for the ticked rows;
 * each product's own details are on its own page. The update button is drawn disabled until an update would do
 * something, and says why. Every word is in the page's language (rule 121).
 */
export function renderCatalogue(locale:Locale,rows:CatalogueRow[],owner:boolean,practice:boolean,flash:Flash|null,latest?:string):string {
  const editable=owner&&!practice;
  const ready=rows.filter(p=>catalogueOperation(p)!==null).length;
  const issues=rows.filter(p=>p.reasons.length&&!p.reasons.includes('inactive')&&!catalogueOperation(p)).length;
  const counts=rows.length?`<p class="wc-counts"><span>${esc(t(locale,'juryG.wa.ready',{n:show.count(locale,ready)}))}</span>${issues?`<span>${esc(t(locale,'juryG.wa.issues',{n:show.count(locale,issues)}))}</span>`:''}</p>`:'';
  const update=editable?`<form class="wc-update" method="post" action="/app/products/whatsapp/preview"><button class="btn send" type="submit"${ready?'':' disabled aria-describedby="wc-none"'}>${words(locale,'waCatalog.update')}</button>${
    ready?'':`<p class="muted" id="wc-none">${esc(t(locale,'juryG.wa.nothingReady'))}</p>`}</form>`:'';
  const list=rows.map(p=>{
    const word=status(p),state=ROW_STATE[word]??'needs';
    const thumb=p.photoToken?`<img class="pa-thumb" src="/media/${esc(encodeURIComponent(p.photoToken))}" alt="" loading="lazy" width="40" height="40">`:`<span class="pa-thumb pa-initial" aria-hidden="true">${esc([...p.name.trim()][0]??'')}</span>`;
    return `<li class="wc-row">${editable?`<label class="wc-tick"><input type="checkbox" name="${PRODUCT}${esc(p.id)}" value="${TICKED}"><span class="sr">${esc(t(locale,'juryG.wa.tick',{name:p.name}))}</span></label>`:''}${thumb}
      <span class="wc-m"><a class="wc-open" href="${esc(productDoor(p.id))}"><b><bdi>${esc(p.name)}</bdi></b></a><span class="muted wc-price">${price(locale,p)}</span>
      ${p.reasons.length?missing(locale,p):''}${p.error?`<span class="wc-error">${errorWords(locale,p.error)}</span>`:''}</span>${rowStatus(state,t(locale,word))}</li>`;
  }).join('');
  const shared=`<fieldset class="wc-shared"><legend>${esc(t(locale,'juryG.wa.shared'))}</legend><p class="muted">${esc(t(locale,'juryG.wa.sharedHint'))}</p>
    <div class="wc-shared-fields"><label class="pq">${words(locale,'waCatalog.brand')}<input type="text" name="brand" value="" maxlength="100" dir="auto"></label>
    <label class="pq">${words(locale,'waCatalog.availability')}<select name="availability"><option value="">${esc(t(locale,'juryG.wa.keep'))}</option>${options(locale,AVAILABILITY,'')}</select></label>
    <label class="pq">${words(locale,'waCatalog.condition')}<select name="condition"><option value="">${esc(t(locale,'juryG.wa.keep'))}</option>${options(locale,CONDITION,'')}</select></label></div>
    <button class="btn" type="submit">${esc(t(locale,'juryG.wa.apply'))}</button></fieldset>`;
  const body=!rows.length?`<p class="pa-empty">${words(locale,'waCatalog.empty')}</p>`
    :editable?`<form class="wc-list-form" method="post" action="/app/products/whatsapp/shared">${shared}<ul class="wc-list">${list}</ul></form>`
    :`<ul class="wc-list">${list}</ul>`;
  return `<div class="wa-catalogue"><h1 class="page">${words(locale,'waCatalog.title')}</h1>${banner(flash)}
    <p>${words(locale,'waCatalog.intro')}</p>${practice?`<p>${words(locale,'waCatalog.practice')}</p>`:owner?'':`<p>${words(locale,'waCatalog.staff')}</p>`}
    ${counts}${update}
    ${latest?`<p><a href="/app/products/whatsapp/review/${esc(latest)}">${words(locale,'waCatalog.latest')}</a></p>`:''}
    ${body}</div>`;
}
/** One product's own WhatsApp details, on its own page (they were a fold under every block of the list). */
export function renderCatalogueItem(locale:Locale,p:CatalogueRow,owner:boolean,practice:boolean,flash:Flash|null):string {
  const editable=owner&&!practice;
  const form=editable?`<form class="wc-form" method="post" action="${esc(productDoor(p.id))}">
        <label class="pq">${words(locale,'waCatalog.description')}<textarea name="description" rows="3" maxlength="5000" dir="auto">${esc(p.description)}</textarea></label>
        ${field(locale,'waCatalog.link','link',p.link,2000,'url')}${field(locale,'waCatalog.brand','brand',p.brand,100)}
        <label class="pq">${words(locale,'waCatalog.availability')}<select name="availability">${options(locale,[['','waCatalog.choose'],...AVAILABILITY],p.availability)}</select></label>
        <label class="pq">${words(locale,'waCatalog.condition')}<select name="condition">${options(locale,CONDITION,p.condition)}</select></label>
        ${p.photoId?`${p.photoToken?`<img class="pa-thumb" src="/media/${esc(p.photoToken)}" alt="${esc(p.name)}" width="56" height="56">`:''}<label class="wc-check"><input type="checkbox" name="imageId" value="${esc(p.photoId)}"${p.imageId===p.photoId?' checked':''}>${words(locale,'waCatalog.photo')}</label>`:`<p>${words(locale,'waCatalog.photoNeeded')}</p>`}
        <button class="btn send" type="submit">${esc(t(locale,'autonomy.save'))}</button></form>`:'';
  return `<div class="wa-catalogue wc-one">${back('/app/products/whatsapp',t(locale,'waCatalog.back'))}<h1 class="page"><bdi>${esc(p.name)}</bdi></h1>${banner(flash)}
    ${practice?`<p>${words(locale,'waCatalog.practice')}</p>`:owner?'':`<p>${words(locale,'waCatalog.staff')}</p>`}
    <p class="muted">${price(locale,p)} · ${words(locale,status(p))}</p>
    ${p.reasons.length?`<ul class="wc-reasons">${reasons(locale,p)}</ul>`:''}${p.error?`<p>${errorWords(locale,p.error)}</p>`:''}
    <p><a class="deeper" href="/app/products/${esc(encodeURIComponent(p.id))}">${words(locale,'waCatalog.product')}</a></p>
    ${editable?`<h2>${words(locale,'waCatalog.details')}</h2>${form}`:''}</div>`;
}
export function renderCatalogueReview(locale:Locale,review:CatalogueReview,owner:boolean,flash:Flash|null=null):string {
  const preview=review.state==='preview',lines=review.items.filter(i=>preview||i.selected);
  const rows=lines.map(row=>`<div class="wc-review-row">${preview&&owner?`<label class="wc-check"><input type="checkbox" name="${LINE}${esc(row.id)}" value="${TICKED}"><bdi>${esc(row.snapshot.name)}</bdi></label>`:`<h2><bdi>${esc(row.snapshot.name)}</bdi></h2>`}
    <p>${words(locale,row.operation==='CREATE'?'waCatalog.create':row.operation==='UPDATE'?'waCatalog.updateItem':'waCatalog.delete')} · ${price(locale,row.snapshot)}</p>
    ${row.snapshot.reasons.length?`<ul>${reasons(locale,row.snapshot)}</ul>`:''}
    ${row.result==='synced'?`<p>${words(locale,'waCatalog.synced')}</p>`:row.error?`<p>${errorWords(locale,row.error)}</p>`:''}
    ${row.warning?`<p>${words(locale,'waCatalog.metaSaid')}: <bdi dir="auto">${esc(row.warning)}</bdi></p>`:''}</div>`).join('');
  return `<div class="wa-catalogue"><h1 class="page">${words(locale,'waCatalog.review')}</h1>${banner(flash)}
    <p><a href="/app/products/whatsapp">${words(locale,'waCatalog.back')}</a></p>
    ${!lines.length?`<p>${words(locale,'waCatalog.noChanges')}</p>`:preview?`<p>${words(locale,'waCatalog.tick')}</p><p>${words(locale,'waCatalog.photoNotice')}</p>`:
      review.state==='pending'||review.state==='submitting'?`<p>${words(locale,'waCatalog.pending')}</p>`:review.state==='unknown'?`<p>${words(locale,'waCatalog.unknown')}</p>`:''}
    ${preview&&owner&&lines.length?`<form method="post" action="/app/products/whatsapp/review/${esc(review.id)}">${rows}<button class="btn send" type="submit">${words(locale,'waCatalog.confirm')}</button></form>`:rows}
    ${owner&&review.handle&&['pending','unknown'].includes(review.state)?`<form method="post" action="/app/products/whatsapp/batches/${esc(review.id)}/check"><button class="btn" type="submit">${words(locale,'waCatalog.check')}</button></form>`:''}</div>`;
}
