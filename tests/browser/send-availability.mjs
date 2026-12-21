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
  await context.addCookies([{ name: 'yf_locale', value: 'en', url: base }]);
  const posts = [];
  page.on('request', request => {
    if (request.method() === 'POST' && /\/(act|reply|attach|voice|photo|product-card)$/.test(request.url())) posts.push(request.url());
  });
  await page.goto(base + '/app/inbox?filter=team');
  const links = await page.locator('.si-row .si-door').evaluateAll(rows => rows.map(a => a.href));
  let held;
  for (const link of links) {
    await page.goto(link);
    if (await page.locator('#reply-form').count()) { held = link; break; }
  }
  assert(held, 'The beauty demo has a conversation held by a teammate');
  async function checkBox(selector, id, words) {
    const form = page.locator(selector);
    const send = form.locator('button[aria-describedby="' + id + '"]');
    const note = form.locator('#' + id);
    assert(await send.isDisabled());
    assert(await note.isVisible());
    assert.match(await note.innerText(), /Sending is off.*enable sending/);
    assert.equal(await form.locator('[value="send"]:enabled, [value="cutsend"]').count(), 0);
    const box = form.locator('textarea[data-keep]');
    assert(await box.isEditable());
    await box.fill(words);
    await box.press('Control+Enter');
    await page.reload();
    assert.equal(await box.inputValue(), words);
    assert.deepEqual(posts, []);
  }
  for (const [width, height] of [[1440, 900], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height });
    await page.goto(base + '/app#today-now');
    const words = 'Review before sending ' + width;
    await checkBox('#approve .sp-form', 'send-off', words);
    await page.goto(await page.locator('#approve .sp-name').evaluate(a => a.href));
    assert.equal(await page.locator('#approve #reply').inputValue(), words);
    await checkBox('#approve .approve', 'send-off', words + ' edited');
    await page.evaluate(() => document.fonts.ready);
    for (const selector of width < 721 ? ['.cp-open-name', '.conv-more-name'] : ['.conv-more-name']) {
      const label = page.locator(selector);
      assert.equal(await label.innerText(), selector === '.cp-open-name' ? 'Copilot' : 'Actions');
      assert(await label.evaluate(e => {
        const r = e.getBoundingClientRect();
        return r.width > 1 && r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1;
      }), selector + ' visible at ' + width);
    }
    if (width < 721) {
      await page.locator('.conv-more > summary').click();
      const menu = page.locator('.conv-menu-shortcuts');
      assert.equal(await menu.locator('summary').innerText(), 'Snooze');
      assert.equal(await menu.locator('form[action$="/done"] button').innerText(), 'Done');
      await menu.locator('summary').click();
      assert.equal(await menu.locator('button[name=for]:visible').count(),3);
    }
    await page.goto(held);
    await checkBox('#reply-form', 'reply-off', 'Personal reply ' + width);
    assert.equal(await page.locator('#tk-attach, #tk-voice, .photosend').count(), 0);
  }
} finally {
  await browser.close();
}
