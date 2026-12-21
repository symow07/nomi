/** Run against the local beauty fixture with Books enabled. No outgoing messages. */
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
  for (const width of [320, 390, 1440]) {
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 500 });
    await ctx.addCookies(cookies);
    await ctx.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    const go = async path => {
      const res = await page.goto(base + '/app' + path);
      assert.equal(res.status(), 200, path);
      await page.evaluate(() => document.fonts.ready);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path);
    };
    for (const [query, target] of [
      ['drafts','/inbox?filter=drafts'], ['closed windows','/inbox?filter=expired'],
      ['import customers','/customers/import'], ['orders','/customers/orders'], ['export customers','/customers#customer-download'],
      ['turn on sending','/assistant/go-live'], ['merge contacts','/customers'], ['make an invoice','/books/invoices/new'],
      ['upload a receipt','/books/spending#bill'], ['price limits', '/assistant/prices'], ['new invoice', '/books/invoices/new'],
      ['saved replies', '/inbox/replies'], ['receipts', '/books/spending#bill'],
      ['import', '/products/add#pa-choose'], ['add product', '/products/add'], ['merge', '/customers'],
    ]) {
      await go('/search');
      await page.fill('#gs-q', query);
      await page.press('#gs-q', 'Enter');
      const link = page.locator('.gs-group a').first();
      await link.waitFor();
      assert.equal(await link.getAttribute('href'), '/app' + target, query);
      await link.click();
      await page.waitForURL(base + '/app' + target);
      if (target.includes('#')) assert(await page.locator('#' + target.split('#')[1]).isVisible());
    }
    await go('/settings?q=quick+replies');
    await page.locator('.ss-results a[href*="/app/search?q="]').click();
    await page.locator('.gs-group a[href="/app/inbox/replies"]').waitFor();
    await go('/team');
    assert.equal(await page.locator('.ts-pf-nomi .ts-pf-s').innerText(), 'Sending is off');
    assert(await page.locator('.ts-head-acts .ts-tabs').evaluate(el => el.scrollWidth <= el.clientWidth), 'All three English time ranges fit');
    for (const path of ['/settings/team', '/settings/team/invite']) {
      await page.locator('.ts-head-acts a[href="/app' + path + '"]').click();
      await page.waitForURL(base + '/app' + path);
      await go('/team');
    }
    await go('/products');
    await page.locator('main a').filter({hasText:'Barrier Repair Moisturiser'}).first().click();
    const edit = page.locator('.pd-head a[href*="/app/assistant/prices?product="]');
    await edit.waitFor();
    assert.equal(await edit.innerText(), 'Edit minimum selling price');
    assert(await edit.evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
    await edit.click();
    await page.waitForURL('**/assistant/prices?product=*#p-*');
    await go('/books/invoices/new');
    assert(await page.getByText('Choose an existing customer',{exact:true}).isVisible());
    await page.getByText('Add a new customer',{exact:true}).click();
    assert(await page.locator('#customer form').isVisible());
    await ctx.close();
    console.log('Task search, team, product pricing and invoice choices passed at', width);
  }
} finally { await browser.close(); }
