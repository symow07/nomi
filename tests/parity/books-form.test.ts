import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';
import { assetAt, BOOKS_FORM_JS } from '../../src/api/web/layout.js';
import { BOOKS_FORM_SCRIPT } from '../../src/api/web/booksFormScript.js';
import { renderNewInvoice } from '../../src/api/web/booksInvoices.js';

it('loads the registered Books script and offers a draft without silently selecting a customer or account', () => {
  expect(assetAt(BOOKS_FORM_JS.slice('/assets/'.length))?.body).toBe(BOOKS_FORM_SCRIPT);
  const page = renderNewInvoice('en', {
    parties: [{id:'a',name:'One',code:'A'}], accounts:[{id:'b',name:'Sales',code:'B'}], salesAccountId:null,
    bookCurrency:'GBP', taxCodes:[], products:[{id:'p',name:'A & B',price:'36',currency:'GBP'}],
  }, {}, [], '2026-04-01');
  expect(page).toContain(`data-ap-src="${BOOKS_FORM_JS}"`);
  expect(page).toContain('name="party" form="invoice-form" required><option value=""></option>');
  expect(page).toMatch(/name="account0"[^>]*><option value=""><\/option>/);
  expect(page).toContain('data-price="36" data-currency="GBP">A &amp; B');
  expect(page).toContain('Save draft');
});

it('suggests only compatible catalogue prices, clears stale suggestions and preserves edits', () => {
  const field = (value = '') => ({value, dataset:{}});
  const fields = {label0:field(), quantity0:field(), price0:field(), currency:field('GBP'), tax0:field()};
  const events = new Map<string,(e:unknown)=>void>();
  const stub = {querySelector:()=>stub, addEventListener:()=>{}, dataset:{missing:'missing',mismatch:'mismatch'}};
  const note = {textContent:''};
  const option = {textContent:'Shirt',dataset:{currency:'GBP',price:'36'}};
  const select = {value:'p',name:'product0',selectedOptions:[option],matches:()=>true,parentNode:{querySelector:()=>note}};
  const invoice = {
    closest:()=>stub, elements:{namedItem:(key:keyof typeof fields)=>fields[key]},
    querySelectorAll:()=>[select], addEventListener:(name:string,fn:(e:unknown)=>void)=>events.set(name,fn),
  };
  runInNewContext(BOOKS_FORM_SCRIPT,{document:{getElementById:()=>invoice,querySelector:()=>null}});
  const pick = () => events.get('change')!({target:select});
  pick();
  expect(Object.values(fields).map(f=>f.value)).toEqual(['Shirt','1','36','GBP','']);
  fields.quantity0.value='3';
  option.dataset.price='';
  pick();
  expect(fields.price0.value).toBe('');
  expect(note.textContent).toBe('missing');
  option.dataset.price='25';
  option.dataset.currency='EUR';
  pick();
  expect(fields.price0.value).toBe('');
  expect(note.textContent).toBe('mismatch');
  fields.currency.value='EUR';
  events.get('change')!({target:{name:'currency',matches:()=>false}});
  expect(fields.price0.value).toBe('25');
  fields.price0.value='19';
  fields.label0.value='Custom';
  option.textContent='Shoes';
  option.dataset.price='70';
  pick();
  expect(Object.values(fields).map(f=>f.value)).toEqual(['Custom','3','19','EUR','']);
});
