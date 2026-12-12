/**
 * Rule 170: no word is cut. Signs in to a running local Nomi (bash .claude/skills/run-nomi/smoke.sh), switches Books on,
 * walks every owner page reachable from /app (one per kind of address), and in each language at each width lists every
 * place where words do not fit: a list whose chosen value or longest choice is wider than its box, a field whose hint
 * is cut, and any element that hides or ends with "…" what it holds (screen-reader-only text and message previews
 * aside). Every fold on the page is opened too, so a menu's contents count.
 *
 *   node tools/clip-scan.mjs [outdir] [--paths file.json] [--locales en,fr,es,ar,zh] [--widths 1440,390] [--css extra.css]
 *
 * Writes <outdir>/paths.json and <outdir>/issues.json (default outdir: clip-scan/, git-ignored). It reads only a local
 * app; it never fails a build.
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.NOMI_BASE_URL ?? 'http://127.0.0.1:8787';
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'clip-scan';
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const CSS = arg('css') ? fs.readFileSync(arg('css'), 'utf8') : '';
const LOCALES = (arg('locales') ?? 'en,fr,es,ar,zh').split(',');
const WIDTHS = (arg('widths') ?? '1440,390').split(',').map(Number);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx0 = await browser.newContext();
const p0 = await ctx0.newPage();
await p0.goto(`${BASE}/login?with=code`);
await p0.fill('input[name="code"]', process.env.CODE ?? 'smoke-code');
await Promise.all([p0.waitForURL((u) => !u.pathname.startsWith('/login')), p0.click('form button[type="submit"]')]);
// Books on, so its pages are reachable.
await p0.goto(`${BASE}/app/settings/books/switch`);
const on = await p0.$('form[action$="/books/switch"] button[name="state"][value="on"], form[action$="/books/switch"] [value="on"]');
if (on) { await Promise.all([p0.waitForLoadState('load'), on.click()]).catch(() => {}); }
const state = await ctx0.storageState();

let paths;
if (arg('paths')) paths = JSON.parse(fs.readFileSync(arg('paths'), 'utf8'));
else {
  const seen = new Map(); const queue = ['/app'];
  const norm = (h) => h.split('#')[0].split('?')[0].replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id').replace(/\/\d+(?=\/|$)/g, '/:n');
  seen.set(norm('/app'), '/app');
  while (queue.length && seen.size < 260) {
    const at = queue.shift();
    try { await p0.goto(BASE + at, { timeout: 15000 }); } catch { continue; }
    const hrefs = await p0.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
    for (const h of hrefs) {
      if (!h || !h.startsWith('/app') || /logout|\.(csv|pdf|xlsx|zip|png)|export|download|\/print/i.test(h)) continue;
      const k = norm(h); if (seen.has(k)) continue;
      seen.set(k, h.split('#')[0]); queue.push(h.split('#')[0]);
    }
  }
  paths = [...seen.values()];
  fs.writeFileSync(`${out}/paths.json`, JSON.stringify(paths, null, 1));
}
console.log('pages', paths.length);

const probe = () => {
  const cv = document.createElement('canvas').getContext('2d');
  const tw = (el, text) => { const cs = getComputedStyle(el); cv.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    return cv.measureText(text).width + (parseFloat(cs.letterSpacing) || 0) * text.length; };
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); const cd = el.parentElement && el.parentElement.closest('details:not([open])'); if (cd && !(el.closest('summary') && el.closest('summary').parentElement === cd)) return false; return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !el.closest('[hidden],[aria-hidden="true"]'); };
  const avail = (el) => { const cs = getComputedStyle(el); return el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); };
  const name = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '') + (el.name ? `[name=${el.name}]` : '');
  const ctx = (el) => { const p = el.closest('form,section,nav,header,aside,main,dialog,details'); return p ? name(p) : ''; };
  const res = [];
  for (const el of document.querySelectorAll('select:not([multiple])')) {
    if (!vis(el)) continue; const a = avail(el);
    const shown = el.selectedOptions[0]?.text ?? '';
    const w = tw(el, shown);
    const widest = [...el.options].reduce((m, o) => Math.max(m, tw(el, o.text)), 0);
    const fsz = getComputedStyle(el).fieldSizing === 'content';
    if (w > a + 1) res.push({ kind: 'select', el: name(el), in: ctx(el), text: shown, need: Math.ceil(w), have: Math.floor(a) });
    else if (!fsz && widest > a + 1) res.push({ kind: 'select-option', el: name(el), in: ctx(el), text: [...el.options].map((o) => o.text).find((t) => tw(el, t) === widest), need: Math.ceil(widest), have: Math.floor(a) });
  }
  for (const el of document.querySelectorAll('input[placeholder]:not([type=hidden]), textarea[placeholder]')) {
    if (!vis(el) || el.value) continue; const a = avail(el); const w = tw(el, el.placeholder);
    if (el.tagName === 'INPUT' && w > a + 1) res.push({ kind: 'placeholder', el: name(el), in: ctx(el), text: el.placeholder, need: Math.ceil(w), have: Math.floor(a) });
  }
  for (const el of document.querySelectorAll('body *')) {
    if (/^(SELECT|INPUT|TEXTAREA|SCRIPT|STYLE|svg|path|HTML|BODY|MAIN|TABLE|TBODY|IMG|CANVAS|VIDEO)$/i.test(el.tagName)) continue;
    const cs = getComputedStyle(el);
    const ox = cs.overflowX; const ell = cs.textOverflow === 'ellipsis';
    if (!(ox === 'hidden' || ox === 'clip' || ell)) continue;
    if (!vis(el) || el.closest('.find-quiet,.sr,.sa-vh,.si-last,.si-said,.rc-conv-t')) continue;
    if (el.scrollWidth <= el.clientWidth + 1) continue;
    const txt = (el.innerText || '').trim().replace(/\s+/g, ' ');
    if (!txt || el.clientWidth > 900 || el.clientWidth <= 2) continue;
    // whole containers that only hide a scroller's spill are not text clipping
    if (el.children.length > 6) continue;
    res.push({ kind: ell ? 'ellipsis' : 'clipped', el: name(el), in: ctx(el), text: txt.slice(0, 80), need: el.scrollWidth, have: el.clientWidth });
  }
  return res;
};

const all = [];
for (const width of WIDTHS) for (const locale of LOCALES) {
  const ctx = await browser.newContext({ storageState: state, viewport: { width, height: width < 600 ? 844 : 900 } });
  await ctx.addCookies([{ name: 'yf_locale', value: locale, url: BASE }]);
  const page = await ctx.newPage();
  for (const path of paths) {
    try { const r = await page.goto(BASE + path, { timeout: 15000 }); if (!r || r.status() !== 200) continue; } catch { continue; }
    if (CSS) await page.addStyleTag({ content: CSS });
    await page.evaluate(() => document.fonts.ready);
    const found = await page.evaluate(probe);
    for (const f of found) all.push({ path, width, locale, ...f });
    const n = await page.evaluate(() => { const ds = [...document.querySelectorAll('details:not([open])')]; ds.forEach((d) => { d.open = true; }); return ds.length; });
    if (n) { const more = await page.evaluate(probe); const k = (f) => f.kind + f.el + f.text;
      const had = new Set(found.map(k)); for (const f of more) if (!had.has(k(f))) all.push({ path, width, locale, opened: true, ...f }); }
  }
  await ctx.close();
  console.log(width, locale, all.length);
}
fs.writeFileSync(`${out}/issues.json`, JSON.stringify(all, null, 1));
await browser.close();
const byPlace = new Map();
for (const i of all) { const k = `${i.kind} ${i.el} ${i.path.replace(/[0-9a-f-]{36}/g, ':id')}`; byPlace.set(k, (byPlace.get(k) ?? 0) + 1); }
for (const [k, n] of byPlace) console.log(`${n}\t${k}`);
console.log(`${all.length} cut words in ${byPlace.size} places → ${out}/issues.json`);
