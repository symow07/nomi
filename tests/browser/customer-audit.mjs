/** Run against a fresh beauty fixture from tools/demo.sh with the same SK and PORT.
 * The fixture is local and disposable. This test switches on Books if needed.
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
try {
  const context = await browser.newContext();
  await context.addCookies(cookies);
  await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
  const page = await context.newPage();
  const go = async path => {
    const response = await page.goto(base + path);
    assert.equal(response.status(), 200, path);
    assert.equal(new URL(page.url()).pathname, path);
    await page.evaluate(() => document.fonts.ready);
  };
  await go('/app/settings/books/switch');
  if (await page.locator('#books-switch input[value="on"]').count()) {
    await page.locator('#books-switch button').click();
    await page.waitForURL(base + '/app/books');
  }
  for (const [width, locale] of [[320,'en'], [375,'en'], [390,'fr'], [390,'es'], [375,'ar'], [390,'zh'], [1366,'en']]) {
    await page.setViewportSize({ width, height: 844 });
    await context.addCookies([{ name: 'yf_locale', value: locale, url: base }]);
    for (const path of ['/app/team', '/app/settings/team', '/app/assistant/go-live', '/app/books/customers/new', '/site', '/site/pricing']) {
      await go(path);
      if (path.startsWith('/app/')) assert.equal(await page.locator('html').getAttribute('lang'), locale);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.equal(overflow, 0, `${locale} ${width}px ${path}`);
      if (path === '/app/team') {
        await page.locator('.ts-tabs a').last().click();
        await page.waitForURL('**/app/team?period=month');
      }
    }
  }
  await go('/app/books/reports/suppliers/entries');
  await page.getByText('Choose accounts', { exact: true }).click();
  await page.locator('#figure-accounts summary').waitFor();
  assert.equal(new URL(page.url()).hash, '#figure-accounts');
  await go('/app/assistant/knowledge');
  await page.fill('main input[name=question]', 'Unrelated question');
  const button = page.locator('main [data-confirm]').first();
  const question = await button.getAttribute('data-confirm');
  assert(question);
  await button.click();
  await page.getByRole('dialog', { name: question, exact: true }).waitFor();
  await page.keyboard.press('Escape');
  for (const path of ['/app', '/app/assistant/knowledge']) {
    await go(path);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[id]')]
      .filter(node => document.getElementById(node.id) !== node).map(node => node.id)), []);
  }
  console.log('42 layout checks, Team navigation, Books setup, dialog name and unique IDs passed');
} finally {
  await browser.close();
}
