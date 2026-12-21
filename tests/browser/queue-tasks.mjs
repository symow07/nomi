/** Read-only queue navigation against the beauty fixture from tools/demo.sh. */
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
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 500 });
    await context.addCookies(cookies);
    await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const filter of ['drafts', 'personal', 'expired']) {
      await page.goto(base + '/app');
      const selector = `a[href="/app/inbox?filter=${filter}"]`;
      const link = page.locator('.dy-main ' + selector);
      const count = Number(await link.locator('bdi').innerText());
      assert(count > 0);
      if (filter === 'drafts') assert.equal(count, 1);
      await link.click();
      assert.equal(await page.locator('.si-door').count(), count);
      assert.equal(await page.locator('select[name=filter]').first().inputValue(), filter);
      if (filter === 'expired') {
        assert.equal(await page.locator('.si-row').filter({ hasText: 'Waiting for your reply' }).count(), 0);
        assert.equal(await page.locator('.si-row').filter({ hasText: 'Window closed' }).count(), count);
      }
      if (filter === 'personal') assert.equal(await page.locator('.si-row').filter({hasText:'Window closed'}).count(), 0);
      const door = page.locator('.si-door').first();
      assert(new URL(await door.getAttribute('href'), base).searchParams.get('from').includes('filter=' + filter));
      await door.click();
      await page.waitForURL(url => url.pathname !== '/app/inbox');
      if (filter === 'expired') {
        const status = page.locator('.dock-state .pill');
        await status.waitFor();
        assert.equal(await status.innerText(), 'Window closed. Wait for a new message.');
        assert(await status.evaluate(e => e.getBoundingClientRect().right <= e.closest('.dock-words').getBoundingClientRect().right + 1));
      }
      await page.goto(base + '/app/alerts');
      const alert = page.locator('.al-counts ' + selector);
      assert.equal(Number(await alert.locator('bdi').innerText()), count);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await alert.click();
      assert.equal(await page.locator('.si-door').count(), count);
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log('Queue navigation passed at', width);
  }
} finally {
  await browser.close();
}
