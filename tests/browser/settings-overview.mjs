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
  const go = async (path, tab = page) => {
    const response = await tab.goto(base + path);
    assert.equal(response.status(), 200, path);
    assert.equal(new URL(tab.url()).pathname, path);
    await tab.evaluate(() => document.fonts.ready);
  };
  await go('/app/settings/books/switch');
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  if (await page.locator('#books-switch input[value="on"]').count()) {
    await page.locator('#books-switch button').click();
    await page.waitForURL(base + '/app/books');
  }
  const home = '/app/settings';
  const hours = home + '/business/hours';
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.setDefaultTimeout(6000);
  // Each locale starts with its own session cookies and offline page.
  for (const locale of ['ar', 'zh', 'es', 'fr', 'en']) {
    const localized = await browser.newContext();
    await localized.addCookies([...cookies, { name: 'yf_locale', value: locale, url: base }]);
    await localized.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    const tab = await localized.newPage();
    tab.on('pageerror', error => errors.push(error.message));
    for (const width of [320, 1024]) {
      await tab.setViewportSize({ width, height: 820 });
      for (const path of [home, home + '/team', home + '/channels', hours]) {
        console.log(locale, width, path);
        await go(path, tab);
        if (path === home) await tab.waitForFunction(lang =>
          navigator.serviceWorker.controller?.scriptURL.endsWith('l=' + lang)
            && navigator.serviceWorker.controller.state === 'activated', locale);
        assert.equal(await tab.locator('html').getAttribute('lang'), locale);
        const overflow = await tab.locator('.sa-content').evaluate(el => el.scrollWidth - el.clientWidth);
        assert(overflow <= 1, locale + ' ' + width + ' ' + path + ' overflow ' + overflow);
        if (path === home) {
          assert(await tab.locator('.sa-grid a[href="#plan"]').isVisible());
          assert(await tab.locator('.sa-grid a[href="#reach"]').isVisible());
          assert(await tab.locator('.sa-grid a[href="#business"]').isVisible());
          const hints = tab.locator('.sa-grid small');
          assert(await hints.count() > 0);
          for (const hint of await hints.all()) assert(await hint.isVisible(), locale + ' category examples');
        }
      }
    }
    await localized.close();
  }
  for (const width of [1366, 375]) {
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    await go(home);
    const summary = page.locator('.sa-tasks summary');
    await page.waitForFunction(() => !document.querySelector('.sa-menu a[href^="#sa-task-"]'));
    assert(await summary.isVisible());
    if (width === 375) {
      assert.equal(await page.locator('.sa-tasks').getAttribute('open'), null);
      await summary.click();
      assert(await page.locator('.sa-tasks a').first().isVisible());
      await summary.click();
    }
    const categories = page.locator('.sa-grid a');
    const links = page.locator('.sa-menu a');
    const destinations = await links.evaluateAll(nodes => [...new Set(nodes.map(a => a.origin === location.origin ? a.pathname + a.search + a.hash : a.href))]);
    assert(destinations.length >= 35);
    assert(destinations.every(path => path.startsWith('/app/')), 'Every task opens directly when script is available');
    for (const category of await categories.all()) {
      const hash = await category.getAttribute('href');
      await category.click();
      await page.waitForURL(base + home + hash);
      assert(await page.locator(hash + ' a').count(), hash);
      await page.waitForFunction(id => {
        const heading = document.querySelector(id + ' .sa-menu-h');
        const box = heading.getBoundingClientRect();
        return heading.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
      }, hash, { timeout: 3000 }).catch(() => assert.fail(width + ' hidden heading ' + hash));
    }
    for (const path of destinations) {
      console.log(width, path);
      const link = page.locator('.sa-menu a[href="' + path + '"],.sa-menu a[href="' + base + path + '"]').last();
      assert(await link.isVisible(), path);
      await link.click();
      await page.waitForURL(base + path);
      assert(await page.locator('.sa-content').isVisible(), path);
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(() => Math.max(...[document.documentElement, document.querySelector('.content'),
        document.querySelector('.sa-content')].map(el => el.scrollWidth - el.clientWidth)));
      assert(overflow <= 1, path + ' overflow ' + overflow);
      if (path.includes('#')) assert(await page.locator(new URL(page.url()).hash).count(), path);
      await page.goBack();
      await page.waitForSelector('.sa-grid');
    }
    await go(home);
    const search = page.locator(width > 999 ? '.sa-find input' : '#ss-q');
    await search.fill('opening times');
    await search.press('Enter');
    await page.locator('.ss-results a[href="' + hours + '"]').first().click();
    await page.waitForURL(base + hours);
    const week = page.locator('#hours-form');
    const monday = week.locator('[name=from_mon]');
    const tuesday = week.locator('[name=from_tue]');
    const sat = week.locator('[name=open_sat]');
    const overview = page.locator(width < 961 ? '.sa-back' : '.sect > a.sa-jump');
    assert(await overview.isVisible());
    const closedTime = week.locator('[name=from_sat]');
    assert(await closedTime.isHidden());
    await sat.check();
    await closedTime.fill('11:00');
    await sat.uncheck();
    const old = await monday.inputValue();
    const next = old === '08:15' ? '09:30' : '08:15';
    await monday.fill(next);
    await week.locator('[data-week-copy]').click();
    assert.equal(await tuesday.inputValue(), next);
    assert.equal(await closedTime.inputValue(), '11:00');
    assert.match(await week.locator('[data-week-status]').innerText(), /Save/);
    await sat.check();
    assert.equal(await closedTime.inputValue(), '11:00');
    await overview.click();
    await page.locator('dialog[data-ask][open] [data-ask-no]').click();
    assert.equal(await monday.inputValue(), next);
    await week.locator('[type=reset]').click();
    assert.equal(await week.locator('[data-week-status]').textContent(), '');
    assert.equal(await monday.inputValue(), old);
    assert(await closedTime.isHidden());
    await monday.fill(next);
    await week.locator('[data-week-copy]').click();
    await week.locator('.set-save button:not([type=reset])').click();
    await page.waitForLoadState('load');
    await go(hours);
    assert.equal(await monday.inputValue(), next);
    assert.equal(await tuesday.inputValue(), next);
    assert(await closedTime.isHidden());
    await overview.click();
    await page.waitForURL(base + home);
    assert.deepEqual(errors, []);
  }
  const plain = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  await plain.addCookies(cookies);
  await plain.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
  const noScript = await plain.newPage();
  await noScript.goto(base + home);
  assert.equal(await noScript.locator('.sa-menu a[href^="/app/"]:visible').count(), 35);
  await noScript.locator('.sa-menu a[href="' + hours + '"]').click();
  await noScript.waitForURL(base + hours);
  assert(await noScript.locator('[data-week-copy]').isHidden());
  assert(await noScript.locator('input[name=from_sat]').isHidden());
  await noScript.locator('input[name=open_sat]').check();
  assert(await noScript.locator('input[name=from_sat]').isVisible());
  await noScript.locator('.sa-back').click();
  await noScript.waitForURL(base + home);
  console.log('Settings navigation, locale layouts, search, hours, dirty state, persistence and no-script access passed.');
} finally {
  await browser.close();
}
