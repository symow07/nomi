/** Read-only against the local beauty fixture from tools/demo.sh, with the same SK and PORT. */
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
  for (const javaScriptEnabled of [true, false]) {
    const context = await browser.newContext({ javaScriptEnabled });
    await context.addCookies(cookies);
    await context.route('**/*', route => route.request().url().startsWith(base + '/') &&
      route.request().method() === 'GET' ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const list = base + '/app/customers';
    await context.addCookies([{ name: 'yf_locale', value: 'en', url: base }]);
    await page.goto(list + '?sort=new');
    const query = page.locator('.ca-search input');
    const search = page.locator('.ca-filters').getByRole('button', { name: 'Search', exact: true });
    assert(await search.isVisible());
    const download = async (value, expected) => {
      await query.fill(value);
      assert(await page.locator('[data-export-count]').isHidden());
      if (javaScriptEnabled) assert(await page.locator('[data-filter-notice]').isVisible());
      const [file] = await Promise.all([page.waitForEvent('download'), page.locator('.ca-export').click()]);
      const params = new URL(file.url()).searchParams;
      assert.equal(params.get('q'), value);
      assert.equal(params.get('sort'), 'new');
      const lines = (await readFile(await file.path(), 'utf8')).trim().split(/\r?\n/);
      assert.equal(lines.length, expected + 1);
      if (expected) assert.match(lines[1], /Emma/i);
    };
    if (javaScriptEnabled) assert.equal(await page.locator('[data-export-count]').innerText(), '68');
    await download('Emma', 1);
    await Promise.all([page.waitForURL(url => url.searchParams.get('q') === 'Emma'), search.click()]);
    assert.equal(await page.locator('.ca-results bdi').textContent(), '1');
    if (javaScriptEnabled) assert.equal(await page.locator('[data-export-count]').innerText(), '1');
    assert.equal(await page.locator('.ca-customer').count(), 1);
    await download('NobodyInThisFixture123', 0);
    await page.locator('.ca-person').click();
    const panel = page.locator('.rc-person:has(.rc-chs) #person');
    await panel.locator('summary').waitFor();
    await page.locator('.rc-link-account').click();
    assert(await panel.evaluate(el => el.open));
    if (await panel.getAttribute('open') === null) await panel.locator('summary').click();
    assert(await panel.locator('.sm-code button').isVisible());
    assert.match(await panel.innerText(), /shared name or topic/i);
    if (javaScriptEnabled) {
      // At desktop widths the area menu gives way to direct links.
      for (const width of [1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        for (const destination of ['orders', 'feedback', 'import']) {
          await page.goto(list);
          const link = page.locator(`a[href="/app/customers/${destination}"]:visible`).first();
          await link.focus();
          assert(await link.evaluate(el => el === document.activeElement), destination);
          await page.keyboard.press('Enter');
          await page.waitForURL(list + '/' + destination);
        }
      }
      for (const locale of ['en', 'ar', 'fr', 'es', 'zh']) {
        await context.addCookies([{ name: 'yf_locale', value: locale, url: base }]);
        await page.setViewportSize({ width: 360, height: 800 });
        await page.goto(list);
        await page.evaluate(() => document.fonts.ready);
        const menu = page.locator('.area-chooser');
        assert(await menu.locator('.shop-browse').isVisible());
        const sample = await menu.locator('.shop-sample').innerText();
        await menu.locator('summary').click();
        for (const destination of ['orders', 'feedback', 'import']) {
          const item = menu.locator(`a[href="/app/customers/${destination}"]`);
          assert(await item.isVisible());
          assert(sample.includes((await item.innerText()).trim()), sample);
        }
        await menu.locator('summary').click();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, locale);
      }
    }
    await context.close();
  }
  console.log('Customer downloads, search, verified linking and phone tools passed.');
} finally {
  await browser.close();
}
