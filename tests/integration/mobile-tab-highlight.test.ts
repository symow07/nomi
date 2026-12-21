import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { expect, it } from 'vitest';
import { shell } from '../../src/api/web/layout.js';
import { TABS_SCRIPT } from '../../src/api/web/tabsScript.js';
import { linkedCss } from '../parity/linked-css.js';

it.skipIf(!existsSync(chromium.executablePath()))('Today keeps the highlight on its tab after layout shifts, scrolling and rotation', async () => {
  const browser = await chromium.launch();
  try {
    for (const locale of ['en', 'ar'] as const) {
      const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
      const html = shell({ title: 'Today', active: 'home', locale, path: '/app', bodyHtml: '<div style="height:3000px"></div>' });
      await page.route('**/*', (route) => route.abort());
      await page.setContent(html);
      await page.addStyleTag({ content: linkedCss(html) });
      // Simulate a layout change without a window resize before the tab bar settles.
      const temporary = await page.addStyleTag({ content: 'nav.side { bottom:140px !important } nav.side a.active { min-block-size:18px !important; height:18px !important }' });
      await page.addScriptTag({ content: TABS_SCRIPT });
      await temporary.evaluate((el) => el.remove());
      await page.evaluate('window.scrollTo(0, 600)');
      const aligned = async (selector: string) => {
        await expect.poll(async () => {
          const tab = await page.locator(selector).boundingBox();
          const pill = await page.locator('.tab-pill[data-on]').boundingBox({ timeout: 1000 });
          return tab && pill && Math.max(Math.abs(tab.x - pill.x), Math.abs(tab.y - pill.y),
            Math.abs(tab.width - pill.width), Math.abs(tab.height - pill.height));
        }).toBeLessThan(1);
      };
      await aligned('nav.side a.active');
      // Moving the bar alone must not invalidate the origin for the next tap.
      const offset = await page.addStyleTag({ content: 'nav.side { bottom:140px !important }' });
      const inbox = 'nav.side a[data-nav="inbox"]';
      await page.locator(inbox).dispatchEvent('pointerdown');
      await page.locator(inbox).dispatchEvent('pointercancel');
      await aligned('nav.side a.active');
      await page.locator(inbox).dispatchEvent('pointerdown');
      await page.locator(inbox).dispatchEvent('pointerup');
      await aligned(inbox);
      await offset.evaluate((el) => el.remove());
      await aligned(inbox);
      const outside = await page.addStyleTag({ content: 'nav.side a.active { transition:none !important; position:relative !important; top:-140px !important }' });
      await page.locator('nav.side a.active').dispatchEvent('pointerdown');
      await page.locator('nav.side a.active').dispatchEvent('pointerup');
      await expect.poll(() => page.locator('.tab-pill[data-on]').count()).toBe(0);
      await outside.evaluate((el) => el.remove());
      await page.setViewportSize({ width: 1280, height: 800 });
      await expect.poll(() => page.locator('.tab-pill').isVisible()).toBe(false);
      await page.setViewportSize({ width: 390, height: 844 });
      await aligned('nav.side a.active');
      await page.close();
    }
  } finally {
    await browser.close();
  }
}, 20000);
