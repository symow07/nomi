/** Run against a fresh beauty fixture from tools/demo.sh with the same SK and PORT.
 * The fixture is local and disposable. This test switches on Books if needed and links two demo customers.
 */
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
const mobileLinks = new Map();
try {
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 820 }, hasTouch: width < 500 });
    await context.addCookies(cookies);
    await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const go = async path => {
      const response = await page.goto(base + path);
      assert.equal(response.status(), 200, path);
      assert.equal(new URL(page.url()).pathname, path);
    };
    await go('/app/settings/books/switch');
    if (await page.locator('#books-switch input[value="on"]').count()) {
      await page.click('#books-switch button');
      await page.waitForURL(base + '/app/books');
    }
    for (const path of ['/app/products', '/app/books']) {
      await go(path);
      const menu = page.locator('.area-chooser');
      if (width === 390) {
        await menu.locator('summary').click();
        const links = await menu.locator('a:visible').evaluateAll(items => items.map(a => a.href));
        assert(links.length >= (path === '/app/products' ? 4 : 13), path);
        mobileLinks.set(path, links);
        await menu.locator('summary').click();
      } else {
        const visible = await page.locator('nav a:visible, aside a:visible').evaluateAll(items => items.map(a => a.href));
        for (const link of mobileLinks.get(path)) assert(visible.includes(link), link);
      }
    }
    await page.locator('.ba-overview a[href="/app/books/spending#bill"]').waitFor();
    await page.locator('.ba-overview a[href="/app/books/invoices/new"]').click();
    await page.waitForURL(base + '/app/books/invoices/new');
    await page.waitForLoadState('load');
    const product = page.locator('[name=product0]');
    await product.selectOption({ label: 'Barrier Repair Moisturiser' });
    assert.equal(await page.inputValue('[name=label0]'), 'Barrier Repair Moisturiser');
    assert.equal(await page.inputValue('[name=price0]'), '36');
    assert.equal(await page.inputValue('[name=quantity0]'), '1');
    assert.equal(await page.inputValue('[name=tax0]'), '');
    await page.fill('[name=quantity0]', '4');
    await page.fill('[name=price0]', '77');
    await product.selectOption({ label: 'Cloud Blush Stick' });
    assert.equal(await page.inputValue('[name=price0]'), '77');
    await page.fill('[name=dueDate]', '2035-06-10');
    await page.click('.bd-more-details summary');
    await page.fill('[name=terms]', 'Local draft terms');
    if (!await page.locator('[data-picker]').isVisible()) await page.click('#customer summary');
    await page.click('[data-picker]');
    const query = page.locator('.bp-from-sales input[type=search]');
    await query.fill('Delayed search');
    let release;
    const held = new Promise(resolve => { release = resolve; });
    const searchUrl = url => url.origin === base && url.pathname === '/app/books/customers/new' && !!url.search;
    await page.route(searchUrl, async route => {
      await held;
      await route.continue().catch(() => {});
    }, { times: 1 });
    const started = page.waitForRequest(req => searchUrl(new URL(req.url())));
    await query.press('Enter');
    await started;
    const cancelled = page.waitForEvent('requestfailed', req => searchUrl(new URL(req.url())));
    await page.click('[data-cancel]');
    release();
    await cancelled;
    assert(await page.locator('[data-sales]').isHidden());
    assert.equal(await page.inputValue('[name=quantity0]'), '4');
    await page.click('[data-picker]');
    await page.locator('.bp-from-sales form[method=post] button').first().click();
    await page.waitForFunction(() => document.querySelector('select[name=party]').value);
    assert.equal(page.url(), base + '/app/books/invoices/new');
    assert.equal(await page.inputValue('[name=quantity0]'), '4');
    assert.equal(await page.inputValue('[name=dueDate]'), '2035-06-10');
    assert.equal(await page.inputValue('[name=terms]'), 'Local draft terms');
    await page.locator('[data-total-out]').getByText(/308\.00/).first().waitFor();
    assert.match(await page.locator('[data-total-out]').innerText(), /No tax code selected/);
    assert.equal(await page.locator('.bd-save button').innerText(), 'Save draft');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await go('/app/books');
    await page.locator('.ba-overview a[href="/app/books/spending#bill"]').click();
    await page.waitForURL(base + '/app/books/spending#bill');
    await page.locator('#bill').waitFor();
    await page.waitForLoadState('load');
    for (const id of ['receipt-file', 'receipt-camera']) {
      await page.setInputFiles('#' + id + ' input', { name: id + '.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('sample') });
      assert.equal(await page.locator('button[form="' + id + '"]').innerText(), 'Add a receipt');
      assert.equal(await page.locator('.bs-upload output').textContent(), id + '.jpg');
      assert.equal(await page.locator('.bs-upload button[type=submit]').count(), 1);
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Books forms passed at', width);
  }
} finally {
  await browser.close();
}
