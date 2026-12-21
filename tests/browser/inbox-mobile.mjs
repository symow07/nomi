/** Run with SK and PORT from a local beauty demo started by tools/demo.sh. */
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
  const context = await browser.newContext();
  await context.addCookies(cookies);
  await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
  const page = await context.newPage();
  for (const [width, height, visibleRows] of [[320, 568, 1], [360, 667, 2], [390, 844, 3]]) {
    await page.setViewportSize({ width, height });
    await page.goto(base + '/app/inbox');
    const rows = page.locator('.si-row');
    const last = await rows.nth(visibleRows - 1).boundingBox();
    assert(last && last.y + last.height < height - 64, 'Customers clear the bottom navigation');
    assert((await page.locator('.si-search button').boundingBox()).width > 40);
    for (const selector of ['.il-tools-fold', '.il-filter']) {
      const fold = page.locator(selector);
      await fold.locator('summary').click();
      assert(await fold.locator('a').first().isVisible());
      await fold.locator('summary').click();
      await fold.locator('a').first().waitFor({ state: 'hidden' });
    }
    const filters = page.locator('.il-filter');
    await filters.locator('summary').click();
    await filters.locator('a[href*="channel="]').first().click();
    await page.locator('.il-chip').click();
    await page.locator('.il-chip').waitFor({ state:'hidden' });
    await rows.first().locator('a[href*="/app/inbox/"]').first().click();
    const opener = page.locator('.cp-open');
    await opener.waitFor();
    for (const selector of ['.cu-details', '.conv-more-name', '.cu-window', '.cu-line']) {
      assert(await page.locator(selector).evaluate(e => e.clientWidth > 1 && e.scrollWidth <= e.clientWidth + 1), selector);
    }
    const position = () => page.locator('.conv-thread').evaluate(e => e.scrollTop);
    const before = await position();
    await opener.click();
    await page.locator('#copilot-title').waitFor();
    for (const selector of ['[data-close-tool]', '#copilot-title', '.cp-question']) {
      const box = await page.locator(selector).first().boundingBox();
      assert(box && box.y >= 0 && box.y + box.height <= height, selector);
    }
    await page.locator('[data-close-tool]').first().click();
    assert(await opener.evaluate(e => document.activeElement === e));
    assert.equal(await position(), before);
  }
} finally {
  await browser.close();
}
