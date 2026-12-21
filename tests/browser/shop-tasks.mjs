/** Run only against a disposable beauty fixture from tools/demo.sh. Creates sample products.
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
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: width < 500 });
    await context.addCookies(cookies);
    await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const go = async path => {
      const response = await page.goto(base + path);
      assert.equal(response.status(), 200, path);
      await page.evaluate(() => document.fonts.ready);
    };
    await go('/app/products');
    await page.locator('a[href="/app"]:visible').first().click();
    await page.locator('.fc-note.is-waiting').waitFor();
    assert(await page.locator('.fc-note.is-waiting').boundingBox().then(box => box.y + box.height < 740));
    assert(await page.locator('.fc-notes').evaluate(el => el.scrollWidth <= el.clientWidth + 1));
    assert(await page.locator('.shop-setup .today-next a').count() >= 2);
    if (width === 390) {
      await page.setViewportSize({ width: 320, height: 667 });
      for (const value of ['fr', 'es', 'ar', 'zh', 'en']) {
        await context.addCookies([{ name: 'yf_locale', value, url: base }]);
        await page.reload();
        await page.evaluate(() => document.fonts.ready);
        assert(await page.locator('.fc-tabrow').evaluate(el =>
          document.documentElement.scrollWidth <= innerWidth && el.scrollWidth <= el.clientWidth + 1), value);
        assert(await page.locator('.shop-setup .today-next a').count() >= 2, value);
        if (value === 'ar') {
          // Exercise every possible peak position independently of the current hour.
          const chart = page.locator('.fc-cols:visible').first();
          assert(await chart.evaluate(el => {
            const tag = el.querySelector('.fc-peak');
            if (!tag) return false;
            const slots = [...el.querySelectorAll('li')];
            return slots.every(slot => {
              tag.parentElement.classList.remove('is-peak');
              slot.classList.add('is-peak');
              slot.append(tag);
              const box = tag.getBoundingClientRect();
              return box.left >= 0 && box.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth;
            });
          }));
        }
      }
      await page.setViewportSize({ width, height: 844 });
    }
    await page.locator('.fc-note.is-waiting').click();
    await page.waitForURL('**/app#today-now');
    assert(await page.locator('#approve .shop-request').isVisible());
    assert(await page.locator('#approve label[for=reply]').isVisible());
    assert(await page.locator('.sp-also .shop-caption').isVisible());
    await go('/app/products');
    if (width < 500) {
      assert.match(await page.locator('.shop-sample').innerText(), /WhatsApp/);
      await page.getByText('Product tools', { exact: true }).click();
      assert(await page.locator('.area-chooser a[href="/app/products/whatsapp"]').isVisible());
      await page.locator('.area-chooser summary').click();
    }
    const search = page.locator('.pa-search');
    await search.locator('input').fill('a missing product 71Q');
    await search.locator('button').click();
    await page.getByText('No products match this search.').waitFor();
    await page.getByRole('link', { name: 'Clear search', exact: true }).click();
    await page.getByRole('link', { name: 'Import list', exact: true }).click();
    await page.waitForURL('**/add#pa-choose');
    await page.waitForFunction(() => {
      const box = document.querySelector('#pa-choose').getBoundingClientRect();
      return box.top >= 0 && box.bottom < innerHeight;
    });
    assert(await page.locator('.pa-methods summary').count() >= 4);
    await go('/app/products/add');
    const form = page.locator('.pa-one-form');
    const options = form.locator('[data-options]');
    const name = 'Shirt ' + width;
    await form.locator('[name=name]').fill(name);
    await form.locator('[name=price]').fill('12');
    await options.locator('[data-add]').click();
    assert(await options.locator('input:invalid').count() > 0);
    const preview = form.locator('[name=options]');
    await preview.fill('Size: Small, Large');
    assert.equal(await options.locator('input:invalid').count(), 0);
    await preview.fill('');
    await options.locator('input').first().fill('Size');
    await options.locator('[data-add]').click();
    assert(await options.locator('input:invalid').count() > 0);
    assert.equal(await form.locator('[name=options]').inputValue(), '');
    await options.locator('[data-choices] input').first().fill('Small');
    await options.locator('[data-choices] input').last().fill('Medium');
    await options.locator('[data-more]').click();
    await options.locator('[data-choices] input').last().fill('Large');
    await options.locator('[data-add]').click();
    assert.equal(await form.locator('[name=options]').inputValue(), 'Size: Small, Medium, Large');
    await options.locator('input').first().fill('Colour');
    await options.locator('[data-choices] input').first().fill('Blue');
    await options.locator('[data-choices] input').last().fill('Pink');
    await form.locator('[type=submit]').click();
    await page.locator('.shop-limit').waitFor();
    await page.reload();
    assert.equal(await page.locator('[name=options]').inputValue(), 'Size: Small, Medium, Large\nColour: Blue, Pink');
    assert(await page.getByRole('button', { name:'Save product details' }).isVisible());
    await page.getByRole('link', { name:'Set minimum selling price', exact:true }).click();
    await page.waitForURL('**/assistant/prices?product=*#p-*');
    const own = page.locator('.pr-own');
    const minimum = own.locator('[name=minimum]');
    await minimum.waitFor();
    const previewReady = () => own.locator('[data-preview-ready="true"]').waitFor();
    await previewReady();
    assert.equal(await minimum.inputValue(), '');
    assert(await minimum.evaluate(el => el.closest('[id]').id === location.hash.slice(1)));
    // Stored decimal prices have a known separator. Typed amounts with two plausible readings do not.
    const listPrice = await minimum.getAttribute('data-list-price');
    await minimum.evaluate(el => { el.dataset.listPrice = '12.345'; });
    await minimum.fill('9.8760');
    assert.equal(await own.locator('[data-preview-rate]').innerText(), '20%');
    await minimum.fill('9.876');
    assert.equal(await own.locator('[data-preview-rate]').innerText(), '—');
    await minimum.evaluate((el, price) => { el.dataset.listPrice = price; }, listPrice);
    await minimum.fill('13');
    await own.locator('[type=submit]').click();
    await page.locator('#minimum-error').waitFor();
    assert.equal(await minimum.inputValue(), '13');
    await previewReady();
    await minimum.fill('10.32');
    assert.equal(await own.locator('[data-preview-rate]').innerText(), '14%');
    assert.equal(await page.locator('.pr-switch').count(), 0);
    await Promise.all([page.waitForNavigation(), own.locator('[type=submit]').click()]);
    await page.reload();
    assert.equal(await minimum.inputValue(), '10.32');
    await minimum.fill('9.876');
    await own.locator('[type=submit]').click();
    assert.match(await page.locator('#minimum-error').innerText(), /9.88 or 9,88/);
    await previewReady();
    await minimum.fill('9');
    const rate = own.locator('[data-preview-rate]');
    assert.equal(await rate.innerText(), '14%');
    const permission = own.locator('[name=allowIncrease]');
    await permission.check();
    assert.equal(await rate.innerText(), '25%');
    await permission.uncheck();
    for (const value of ['9', '10.32']) {
      await previewReady();
      await minimum.fill(value);
      assert.equal(await rate.innerText(), '14%');
      await Promise.all([page.waitForNavigation(), own.locator('[type=submit]').click()]);
      await page.reload();
      assert.equal(await minimum.inputValue(), value);
      assert.equal(await rate.innerText(), '14%');
    }
    for (const term of ['edit price', 'change price']) {
      await go('/app/search?q=' + encodeURIComponent(term));
      assert(await page.getByRole('link',{name:/Edit a product price/}).isVisible());
      assert(await page.locator('main a[href="/app/assistant/prices"]').first().isVisible());
      assert.equal(await page.locator('main').getByText('Plan and billing',{exact:true}).count(), 0);
    }
    assert.deepEqual(errors, []);
    await context.close();
    console.log(width, 'Today, product search, import, variants, price limits passed');
  }
} finally { await browser.close(); }
