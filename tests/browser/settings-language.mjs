/** Run with SK and PORT from tools/demo.sh. Exercise real language changes with the offline worker enabled. */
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
  const home = base + '/app/settings';
  const team = home + '/team';
  await page.goto(home);
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  for (const locale of ['ar', 'zh', 'en', 'es', 'fr']) {
    await context.addCookies([{ name: 'yf_locale', value: locale, url: base }]);
    await page.goto(home);
    // Follow a real link immediately, while the offline page in the new language is being installed.
    await page.locator('.sa-menu a[href="/app/settings/team"]').click({ timeout: 6000 });
    await page.waitForURL(team, { timeout: 6000 });
    assert.equal(await page.locator('html').getAttribute('lang'), locale);
    assert(await page.locator('#people').isVisible());
  }
  await page.waitForFunction(async () => {
    const reg = await navigator.serviceWorker.ready;
    return reg.waiting?.scriptURL.endsWith('?l=fr') && reg.waiting.state === 'installed';
  });
  const worker = context.serviceWorkers().find(w => w.url().endsWith('?l=fr'));
  assert(worker);
  await page.close();
  await worker.evaluate(async () => {
    const r = self.registration;
    if (r.active?.state === 'activated' && r.active.scriptURL === self.location.href) return;
    const next = r.waiting ?? r.active;
    await new Promise(resolve => next.addEventListener('statechange', () => {
      if (next.state === 'activated') resolve();
    }));
  });
  const tab = await context.newPage();
  await context.setOffline(true);
  const response = await tab.goto(team);
  assert(response.fromServiceWorker());
  assert.equal(await tab.locator('html').getAttribute('lang'), 'fr');
  assert.equal(await tab.locator('#people').count(), 0);
  console.log('Five live language changes and the next session’s offline page passed.');
} finally {
  await browser.close();
}
