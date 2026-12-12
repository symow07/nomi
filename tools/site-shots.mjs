#!/usr/bin/env node
/**
 * Take the public site's pictures of Nomi from the real app (rule 171, the owner 2026-12-12: "take the dashboard the
 * way it is… the sizes of everything should be the same"). Each picture is a page of a running local Nomi, signed in
 * to the site demo (Halden Studio), at a desk window and a phone's, twice the pixels for sharp screens and once for the
 * rest. The site shows them at their own size: one pixel of the app is one pixel of the page.
 *
 *   bash .claude/skills/run-nomi/smoke.sh, then tools/seed-site-demo.mjs, tools/seed-site-demo-books.mjs and
 *   tools/site-shots-prep.mjs into its database; start the app with PILOT_BUSINESS_ID set to the demo, then:
 *   node tools/site-shots.mjs [--base http://127.0.0.1:8787] [--code smoke-code] [--only today,inbox]
 *
 * Writes assets/site/<name>.<desk|phone>[.1x].webp. LOCAL ONLY: it refuses any address that is not this machine.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'assets', 'site');
mkdirSync(out, { recursive: true });
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback; };
const BASE = arg('base', 'http://127.0.0.1:8787');
const CODE = arg('code', 'smoke-code');
const ONLY = arg('only', '')?.split(',').filter(Boolean) ?? [];
if (!['127.0.0.1', 'localhost'].includes(new URL(BASE).hostname)) throw new Error('a local Nomi only: the pictures are of the demo');

const DEMO = '5d0e0000-0000-4000-8000-';
/** The site's sizes: the desk window the site shows at 1:1 on a wide screen, and a phone's, inside the page's margins. */
export const SITE_SHOT_SIZES = { desk: { width: 1280, height: 800 }, phone: { width: 350, height: 720 } };

/** Scrolls whatever holds the first element with this text so that it sits `gap` pixels below the window's top. */
const toTop = (p, text, gap) => p.getByText(text).first().evaluate((el, gap) => {
  for (let box = el.parentElement; box; box = box.parentElement) {
    const scrolls = box.scrollHeight > box.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(box).overflowY);
    if (scrolls || box === document.scrollingElement) { box.scrollTop += el.getBoundingClientRect().top - gap; if (scrolls) return; }
  }
  window.scrollBy(0, el.getBoundingClientRect().top - gap);
}, gap);

/** name → the page, and what to do there before the picture. */
const SHOTS = {
  sale: { path: `/app/conversations/${DEMO}e00000000001` },
  today: { path: '/app' },
  inbox: { path: '/app/inbox', phone: async (p) => { await toTop(p, 'Amara Nwosu', 150); } },
  reply: {
    path: `/app/inbox/${DEMO}e00000000002`,
    before: async (p) => { if (p.viewportSize().width > 700) await p.getByText('How Nomi read this').first().click().catch(() => {}); },
    phone: async (p) => { await toTop(p, 'Hi, does the wrap dress come in black', 210); },
  },
  control: { path: '/app/assistant/permissions' },
  orders: { path: '/app/customers/orders' },
  products: { path: '/app/products' },
  copilot: { path: '/app/assistant/ask', before: async (p) => { await p.getByText('Who is waiting for me?').first().click(); await p.waitForLoadState('networkidle'); } },
  books: { path: '/app/books/invoices' },
};

const browser = await chromium.launch();
const encoder = await (await browser.newContext()).newPage();
/** PNG → WebP by the browser's own encoder, at its size and at half (the 1x picture). */
const webp = async (png, w, h) => encoder.evaluate(async ({ b64, w, h }) => {
  const img = new Image();
  img.src = `data:image/png;base64,${b64}`;
  await img.decode();
  const at = (cw, ch) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, cw, ch); return c.toDataURL('image/webp', 0.86).split(',')[1]; };
  return { x2: at(w * 2, h * 2), x1: at(w, h) };
}, { b64: png.toString('base64'), w, h });

for (const [form, size] of Object.entries(SITE_SHOT_SIZES)) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: form === 'phone', hasTouch: form === 'phone' });
  const page = await ctx.newPage();
  const login = await page.request.post(`${BASE}/login`, { form: { code: CODE } });
  if (!login.ok()) throw new Error(`login: ${login.status()}`);
  for (const [name, shot] of Object.entries(SHOTS)) {
    if (ONLY.length && !ONLY.includes(name)) continue;
    await page.goto(`${BASE}${shot.path}`, { waitUntil: 'networkidle' });
    if (shot.before) await shot.before(page);
    if (form === 'phone' && shot.phone) await shot.phone(page);
    await page.waitForTimeout(700);
    const png = await page.screenshot({ type: 'png' });
    const { x2, x1 } = await webp(png, size.width, size.height);
    writeFileSync(join(out, `${name}.${form}.webp`), Buffer.from(x2, 'base64'));
    writeFileSync(join(out, `${name}.${form}.1x.webp`), Buffer.from(x1, 'base64'));
    console.log(`${name}.${form}.webp ${(Buffer.from(x2, 'base64').length / 1024).toFixed(0)} KB · 1x ${(Buffer.from(x1, 'base64').length / 1024).toFixed(0)} KB`);
  }
  await ctx.close();
}
await browser.close();
