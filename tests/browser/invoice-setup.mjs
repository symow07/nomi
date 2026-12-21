/** On a fresh local demo or after books-form, complete setup with an invoice in progress. */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const { SK, PORT } = process.env;
assert(SK && PORT && /^\d+$/.test(PORT), 'Supply the local demo directory and port');
const base = `http://127.0.0.1:${PORT}`;
const jar = await readFile(join(SK, 'cookies.txt'), 'utf8');
const cookies = jar.split('\n').filter(line => line.includes('127.0.0.1')).map(line => {
  const [, , , , , name, value] = line.split('\t');
  return { name, value, url: base };
});
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
  await ctx.addCookies(cookies);
  await ctx.route('**/*', r => r.request().url().startsWith(base + '/') ? r.continue() : r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  ctx.setDefaultTimeout(7000);
  await page.goto(base + '/app/search?q=make+an+invoice');
  const enable = page.locator('main a[href="/app/settings/books/switch?from=invoice"]');
  if (await enable.count()) {
    await enable.click();
    await page.locator('#books-switch button').click();
    await page.waitForURL(base + '/app/books/invoices/new');
  } else await page.locator('main .gs-group a[href="/app/books/invoices/new"]').click();
  const editor = page.locator('#invoice-form');
  await editor.locator('[name=label0]').fill('Sample item');
  await editor.locator('[name=quantity0]').fill('2');
  await editor.locator('[name=price0]').fill('5');
  const setup = page.locator('[data-setup]');
  await setup.locator('[data-reload]').waitFor();
  const [country] = await Promise.all([ctx.waitForEvent('page'),setup.locator('a').click()]);
  await country.waitForLoadState();
  const form = country.locator('form[action="/app/books/country"]');
  await form.locator('[name=from][value=invoice]').waitFor({state:'attached'});
  await form.locator('button[type=submit]').last().click();
  await country.waitForURL('**/country?from=invoice&saved=1');
  await Promise.all([
    country.waitForEvent('close'),
    country.getByRole('link',{name:'Return to invoice'}).click()
  ]);
  await page.bringToFront();
  await page.waitForFunction(() => !document.querySelector('[data-setup]') || !document.querySelector('[data-reload]').disabled);
  if (await setup.isVisible()) await setup.locator('[data-reload]').click();
  await setup.waitFor({state:'detached'});
  assert.equal(await editor.locator('[name=label0]').inputValue(),'Sample item');
  assert.equal(await editor.locator('[name=quantity0]').inputValue(),'2');
  assert.equal(await editor.locator('[name=price0]').inputValue(),'5');
  assert(await editor.locator('[name=account0]').inputValue());
  assert.deepEqual(errors, []);
  console.log('Invoice entries preserved through country setup');
} finally { await browser.close(); }
