#!/usr/bin/env node
/**
 * HELP'S VIDEOS: the real pages of a local, seeded Nomi (the beauty demo, Verbena Beauty), recorded, then edited.
 *
 * Two passes, one tool:
 *   1. Record. A browser walks one Help guide on the live pages (1440 x 900, captured at twice the density) and
 *      writes down, beside every frame, what it showed and when: the line of the guide being shown, the part of
 *      the page about to be used, and each change of page.
 *   2. Edit. Those frames are placed on Nomi's own stage (1920 x 1080, 30 a second) with a title card, a camera
 *      that moves onto the part being used, a spotlight on it, a soft dip at each change of page, the guide's line
 *      as an animated caption card, and a closing card with the guide's door. Each language is its own video.
 *
 * The owner's rules for app pictures: no cursor or pointer mark is ever drawn, and the camera never goes past the
 * captured detail (at most 1.6 times, from frames taken at 2 times), so nothing is blown up or blurred.
 *
 * Nothing reaches a customer or Meta: the instance runs with messaging disabled, and no video presses Send.
 *
 *   SK=<scratch dir> PORT=8791 bash .claude/skills/run-nomi/smoke.sh     # once: the seeded app
 *   node tools/record-help.mjs --base http://127.0.0.1:8791                # every guide, every language
 *   node tools/record-help.mjs --guides approve --locales en
 *
 * Output: `assets/help/<guide>.<locale>.mp4` (H.264, plays in every browser) and `<guide>.<locale>.jpg` (its poster).
 */
import { chromium } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const BASE = (opt('base') ?? 'http://127.0.0.1:8787').replace(/\/$/, '');
const CODE = opt('code') ?? process.env.OWNER_ACCESS_CODE ?? 'smoke-code';
const OUT = path.resolve(opt('out') ?? path.join(ROOT, 'assets', 'help'));
const LOCALES = (opt('locales') ?? 'en,zh,ar,es,fr').split(',');
const VIEW = { width: 1440, height: 900 };
const STAGE = { width: 1920, height: 1080 };
const FPS = 30;

const { messages, t } = await import(path.join(ROOT, 'dist/core/owner/i18n/messages.js'));
const say = (locale, key) => {
  if (!messages[locale][key]) throw new Error(`no ${key} in ${locale}`);
  return t(locale, key);
};

const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Pass 1: the walk ─────────────────────────────────────────────────────────────────────────────────────────────

/** What the walk did, on the frames' clock: `line` (a guide line starts), `look` (a part of the page), `page` (a new page). */
let events = [];
let clock0 = 0;
const mark = (e) => events.push({ ...e, at: Date.now() - clock0 });

/** The part about to be used: keyboard focus (so the app draws its own glow), its box written down for the camera. */
async function show(page, selector, hold = 1600) {
  const el = typeof selector === 'string' ? page.locator(selector).first() : selector;
  if (!(await el.count())) throw new Error(`nothing matches ${selector} on ${page.url()}`);
  // Into the middle of the screen, smoothly, as a person scrolls; then the camera has room around it.
  const moved = await el.evaluate((e) => {
    const r = e.getBoundingClientRect();
    if (r.top >= 80 && r.bottom <= innerHeight - 220) return false;
    e.scrollIntoView({ block: 'center', behavior: 'smooth' });
    return true;
  });
  if (moved) await pause(700);
  await el.evaluate((e) => { if (!e.hasAttribute('tabindex') && !e.matches('a,button,input,textarea,select,summary')) e.setAttribute('tabindex', '-1'); });
  await page.keyboard.press('Shift');
  await el.focus();
  await pause(120);
  const box = await el.boundingBox();
  if (box) mark({ kind: 'look', box, hold });
  await pause(hold);
  return el;
}
async function press(page, selector, hold = 900) {
  const el = await show(page, selector, hold);
  mark({ kind: 'page' });
  await Promise.all([page.waitForLoadState('domcontentloaded').catch(() => {}), el.click()]);
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
}
async function type(page, selector, text) {
  const el = await show(page, selector, 600);
  await page.keyboard.type(text, { delay: 55 });
  return el;
}
async function go(page, url) {
  mark({ kind: 'page' });
  await page.goto(`${BASE}${url}`);
  await page.waitForLoadState('networkidle').catch(() => {});
}

const EMMA = '/app/inbox/bea70000-0000-4000-8000-00000000c23d';

/** Each guide: what is shown under each of its lines. `line(n)` marks the moment line n starts. */
const SCRIPTS = {
  approve: {
    async walk(page, line) {
      await go(page, '/app/inbox'); await pause(1200);
      await type(page, 'main input[type="search"]', 'Emma');
      mark({ kind: 'page' });
      await page.keyboard.press('Enter'); await page.waitForLoadState('networkidle').catch(() => {});
      await page.locator(`main a[href^="${EMMA}"]`).first().waitFor({ state: 'visible', timeout: 8000 });
      await pause(500);
      await press(page, `main a[href^="${EMMA}"]`, 1400);
      line(1); await pause(900);
      await show(page, page.locator('main .bubble').first(), 2000);
      await show(page, 'main #approve', 2400);
      const how = page.locator('main summary', { hasText: /read this/i }).first();
      if (await how.count()) {
        await how.click(); await pause(300);
        await show(page, page.locator('main summary', { hasText: /read this/i }).locator('xpath=..'), 2800);
      }
      line(2);
      await show(page, 'main textarea[name="edit"]', 1800);
      await show(page, 'main button:has-text("Send")', 1800);
      await show(page, 'main button:has-text("No reply needed")', 1900);
      await show(page, 'main button:has-text("Hand to me")', 2200);
      line(3);
      await go(page, '/app/inbox'); await pause(700);
      await show(page, page.locator('main').getByText(/Replies wait for you/i).first(), 3800);
    },
  },
};

async function signedIn(context) {
  const login = await context.request.post(`${BASE}/login`, { form: { code: CODE }, maxRedirects: 0 });
  if (login.status() !== 302) throw new Error(`sign-in refused: ${login.status()}`);
}

async function record(browser, guide, locale) {
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, locale: locale === 'zh' ? 'zh-CN' : locale });
  await context.addCookies([{ name: 'yf_locale', value: locale, url: BASE }]);
  await signedIn(context);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push({ data: Buffer.from(data, 'base64'), at: Date.now() - clock0 });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  events = [];
  await page.goto(`${BASE}/app`);
  clock0 = Date.now();
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: VIEW.width * 2, maxHeight: VIEW.height * 2, everyNthFrame: 1 });
  await SCRIPTS[guide].walk(page, (n) => mark({ kind: 'line', n }));
  await pause(500);
  const end = Date.now() - clock0;
  await cdp.send('Page.stopScreencast').catch(() => {});
  const css = await page.evaluate(() => [...document.styleSheets].map((s) => s.href).filter((h) => h && /\/type\./.test(h)));
  await context.close();
  // The first frames are the page before the walk: the walk's own first page, once drawn, starts the film.
  const firstPage = events.find((e) => e.kind === 'page')?.at ?? 0;
  const start = firstPage + 700;
  return { frames, events, start, end, css };
}

// ── Pass 2: the edit ─────────────────────────────────────────────────────────────────────────────────────────────

const INTRO = 2.6;   // seconds of title card before the app
const OUTRO = 2.4;   // seconds of closing card
const IN = 0.9;      // the window's rise, overlapping the title's leave
const BRAND = '#9A0F5E';
const INK = '#171717';

const easeInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The camera, per output frame: where the window sits and how large, eased towards each look. */
function cameraPath(film, total) {
  const wide = 0.84; const most = 1.6;
  const frames = Math.round(total * FPS);
  const looks = film.events.filter((e) => e.kind === 'look').map((e) => ({ ...e, t: (e.at - film.start) / 1000 }));
  const pages = film.events.filter((e) => e.kind === 'page').map((e) => (e.at - film.start) / 1000);
  const whole = { s: wide, cx: VIEW.width / 2, cy: VIEW.height / 2 };
  const targetAt = (time) => {
    // The look that is on now (started up to 0.45 s ahead, so the camera arrives with it), unless a page has
    // changed since: then the whole window.
    let current = null;
    for (const l of looks) if (l.t - 0.45 <= time) current = l;
    if (!current) return whole;
    if (pages.some((p) => p > current.t + 0.05 && p <= time)) return whole;
    const b = current.box;
    const s = clamp(Math.min(1050 / Math.max(b.width, 1), 520 / Math.max(b.height, 1)), wide, most);
    return { s, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  };
  const out = [];
  let cam = { ...whole };
  const k = 1 - Math.exp(-1 / FPS / 0.42);
  for (let f = 0; f < frames; f++) {
    const time = f / FPS - INTRO;
    const want = time < 0 ? whole : targetAt(time);
    cam = { s: Math.exp(Math.log(cam.s) + (Math.log(want.s) - Math.log(cam.s)) * k), cx: cam.cx + (want.cx - cam.cx) * k, cy: cam.cy + (want.cy - cam.cy) * k };
    // Where the window's corner lands so that (cx, cy) sits near the stage's centre, never leaving a gap at an edge
    // the window could cover.
    const w = VIEW.width * cam.s; const h = VIEW.height * cam.s;
    const centreY = STAGE.height * 0.42;
    let x = STAGE.width / 2 - cam.cx * cam.s; let y = centreY - cam.cy * cam.s;
    x = w <= STAGE.width - 120 ? (STAGE.width - w) / 2 : clamp(x, STAGE.width - 60 - w, 60);
    y = h <= STAGE.height - 150 ? centreY - h / 2 : clamp(y, STAGE.height - 40 - h, 40);
    out.push({ x, y, s: cam.s });
  }
  return out;
}

const MARK = `<svg class="mark" viewBox="0 0 400 400"><path fill="#fff" fill-rule="evenodd" d="M12 12h376v376H12zM35 35v330h330V35zM58 60H196V192H161V95H93V192H58zM58 213H257V345H222V248H175V345H140V248H93V345H58zM299 213h35v35h-35zM299 263h35v82h-35z"/><path fill="rgba(255,255,255,.72)" fill-rule="evenodd" d="M217 126a66 66 0 1 0 132 0a66 66 0 1 0-132 0zM227 126a56 56 0 1 0 112 0a56 56 0 1 0-112 0zM236.5 126a46.5 46.5 0 1 0 93 0a46.5 46.5 0 1 0-93 0zM251.5 94.5h63v63h-63zM259 102h48v48h-48zM264 107h38v38h-38z"/></svg>`;

function composerHtml(locale, film, text) {
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const font = (f) => `${BASE}/__help/font/${f}`;
  return `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8">
${film.css.map((h) => `<link rel="stylesheet" href="${h}">`).join('')}
<style>
@font-face { font-family:"Stage Serif"; src:url(${font('newsreader-site-latin-opsz-normal.8fabadd1df9aed5c.woff2')}) format("woff2"); font-weight:200 800; }
html,body { margin:0; width:${STAGE.width}px; height:${STAGE.height}px; overflow:hidden; background:${INK}; }
body { font-family:"Inter","Noto Sans","Noto Sans SC","Vazirmatn","Noto Sans Arabic",system-ui,sans-serif; -webkit-font-smoothing:antialiased; }
#stage { position:absolute; inset:0; overflow:hidden; }
.field { position:absolute; inset:-10%; }
#dark { background:
  radial-gradient(60% 70% at 18% 20%, rgba(154,15,94,.95), transparent 70%),
  radial-gradient(50% 60% at 85% 85%, rgba(90,10,46,.9), transparent 70%),
  radial-gradient(40% 40% at 70% 20%, rgba(214,60,140,.35), transparent 70%), ${INK}; }
#light { background:
  radial-gradient(55% 60% at 12% 10%, rgba(154,15,94,.16), transparent 70%),
  radial-gradient(50% 60% at 92% 95%, rgba(154,15,94,.14), transparent 70%),
  linear-gradient(160deg, #fbf3f7 0%, #f4e6ee 55%, #fbf6f9 100%); }
#win { position:absolute; left:0; top:0; width:${VIEW.width}px; height:${VIEW.height}px; transform-origin:0 0; overflow:hidden; background:#fff;
  box-shadow:0 50px 120px -30px rgba(60,6,34,.45), 0 18px 40px -18px rgba(23,23,23,.35), 0 0 0 1px rgba(23,23,23,.07); }
#shot { position:absolute; inset:0; width:100%; height:100%; display:block; }
#veil { position:absolute; inset:0; background:#fff; opacity:0; }
#spot { position:absolute; border-radius:14px; pointer-events:none; opacity:0;
  box-shadow:0 0 0 2px ${BRAND}, 0 0 0 7px rgba(154,15,94,.16), 0 0 34px 6px rgba(154,15,94,.28), 0 0 0 4000px rgba(23,23,23,.2); }
#title { position:absolute; inset:0; display:flex; flex-direction:column; justify-content:center; padding:0 180px; color:#fff; }
#title .mark { width:84px; height:84px; margin-bottom:44px; transform-origin:0 50%; }
#title .eyebrow { font-size:26px; letter-spacing:.18em; text-transform:uppercase; font-weight:600; margin-bottom:22px; }
#title h1 { font-family:"Stage Serif","Noto Serif SC","Noto Naskh Arabic",serif; font-weight:400; font-size:116px; line-height:1.04; letter-spacing:-.02em; margin:0; max-width:1500px; }
.w { display:inline-block; }
#cap { position:absolute; left:50%; bottom:56px; width:max-content; max-width:1240px; display:flex; gap:22px; align-items:flex-start;
  padding:24px 36px 30px 26px; border-radius:22px; background:rgba(23,23,23,.88); color:#fff;
  box-shadow:0 30px 60px -20px rgba(23,23,23,.5); opacity:0; }
#cap .n { flex:none; width:44px; height:44px; border-radius:50%; background:${BRAND}; display:grid; place-items:center; font-weight:700; font-size:21px; margin-top:2px; }
#cap .tx { font-size:31px; line-height:1.38; font-weight:500; }
#cap .bar { position:absolute; left:26px; right:26px; bottom:11px; height:3px; border-radius:2px; background:rgba(255,255,255,.14); overflow:hidden; }
#cap .bar i { position:absolute; inset:0; transform-origin:${dir === 'rtl' ? '100%' : '0'} 50%; background:linear-gradient(90deg, ${BRAND}, #e05aa6); }
#end { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#fff; gap:40px; opacity:0; }
#end .mark { width:120px; height:120px; }
#end .door { font-size:34px; font-weight:600; padding:20px 40px; border-radius:999px; background:#fff; color:${INK}; display:flex; gap:16px; align-items:center; }
#end .door b { color:${BRAND}; font-size:30px; }
</style></head><body><div id="stage">
<div class="field" id="dark"></div><div class="field" id="light" style="opacity:0"></div>
<div id="win"><img id="shot" alt=""><div id="spot"></div><div id="veil"></div></div>
<div id="title">${MARK}<div class="eyebrow"></div><h1></h1></div>
<div id="cap"><div class="n"></div><div class="tx"></div><div class="bar"><i></i></div></div>
<div id="end">${MARK}<div class="door"><span></span><b>${dir === 'rtl' ? '←' : '→'}</b></div></div>
</div>
<script>
const words = (el, text) => {
  // Latin and Arabic break at spaces; Chinese has none, so each character is a word.
  const parts = /\\s/.test(text) ? text.split(/(\\s+)/) : [...text];
  el.innerHTML = '';
  for (const p of parts) { if (/^\\s+$/.test(p)) { el.append(p); continue; } const s = document.createElement('span'); s.className = 'w'; s.textContent = p; el.append(s); }
  return [...el.querySelectorAll('.w')];
};
const T = ${JSON.stringify(text)};
const $ = (q) => document.querySelector(q);
$('#title .eyebrow').textContent = T.eyebrow;
const titleWords = words($('#title h1'), T.title);
$('#end .door span').textContent = T.door;
let capN = 0; let capWords = [];
window.setCap = (n, text) => { if (n === capN) return; capN = n; $('#cap .n').textContent = n; capWords = words($('#cap .tx'), text); };
window.paint = (s) => {
  $('#dark').style.opacity = s.dark; $('#light').style.opacity = 1 - s.dark;
  $('#dark').style.transform = 'translate(' + s.drift * 50 + 'px,' + s.drift * -30 + 'px) scale(' + (1 + s.drift * .05) + ')';
  $('#title').style.opacity = s.titleO; $('#title').style.transform = 'translateY(' + s.titleY + 'px)';
  titleWords.forEach((w, i) => { const p = s.tw[i] ?? 1; w.style.opacity = p; w.style.transform = 'translateY(' + (1 - p) * 60 + 'px)'; w.style.filter = p < .99 ? 'blur(' + (1 - p) * 10 + 'px)' : 'none'; });
  $('#title .eyebrow').style.opacity = s.eyebrow * .72;
  $('#title .mark').style.opacity = s.eyebrow; $('#title .mark').style.transform = 'scale(' + (0.7 + 0.3 * s.eyebrow) + ')';
  const win = $('#win');
  win.style.opacity = s.winO; win.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + s.s + ')';
  win.style.filter = s.blur > 0.05 ? 'blur(' + s.blur + 'px)' : 'none';
  win.style.borderRadius = (16 / s.s) + 'px';
  $('#veil').style.opacity = s.veil;
  const sp = $('#spot'); sp.style.opacity = s.spotO;
  if (s.spot) { const p = 10; sp.style.left = (s.spot.x - p) + 'px'; sp.style.top = (s.spot.y - p) + 'px'; sp.style.width = (s.spot.width + 2 * p) + 'px'; sp.style.height = (s.spot.height + 2 * p) + 'px'; }
  const cap = $('#cap'); cap.style.opacity = s.capO; cap.style.transform = 'translateX(-50%) translateY(' + (s.capY + (1 - s.capO) * 30) + 'px)';
  capWords.forEach((w, i) => { const p = s.cw[i] ?? 1; w.style.opacity = .12 + .88 * p; w.style.transform = 'translateY(' + (1 - p) * 10 + 'px)'; });
  $('#cap .bar i').style.transform = 'scaleX(' + s.capBar + ')';
  $('#end').style.opacity = s.endO; $('#end').style.transform = 'scale(' + (0.94 + 0.06 * s.endO) + ')';
};
</script></body></html>`;
}

async function edit(browser, film, guide, locale) {
  const main = (film.end - film.start) / 1000;
  const total = INTRO + main + OUTRO;
  const cams = cameraPath(film, total);
  const looks = film.events.filter((e) => e.kind === 'look').map((e) => ({ ...e, t: (e.at - film.start) / 1000 }));
  const pages = film.events.filter((e) => e.kind === 'page').map((e) => (e.at - film.start) / 1000);
  const lines = film.events.filter((e) => e.kind === 'line').map((e) => ({ n: e.n, t: (e.at - film.start) / 1000 }));
  const text = { title: say(locale, `help.g.${guide}.title`), eyebrow: say(locale, 'help.title'), door: say(locale, `help.g.${guide}.door`) };

  const fonts = path.join(ROOT, 'assets', 'fonts');
  const context = await browser.newContext({ viewport: STAGE, deviceScaleFactor: 1 });
  await signedIn(context);
  await context.route(`${BASE}/__help/**`, async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/__help/stage') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: composerHtml(locale, film, text) });
    if (u.pathname.startsWith('/__help/font/')) return route.fulfill({ contentType: 'font/woff2', body: await readFile(path.join(fonts, path.basename(u.pathname))) });
    if (u.pathname.startsWith('/__help/frame/')) return route.fulfill({ contentType: 'image/jpeg', body: film.frames[Number(path.basename(u.pathname))].data });
    return route.fulfill({ status: 404, body: '' });
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/__help/stage`);
  await page.evaluate(() => document.fonts.ready);

  const file = path.join(OUT, `${guide}.${locale}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file]);
  let ffErr = ''; ff.stderr.on('data', (d) => { ffErr += d; });
  const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg: ${ffErr}`)))));

  let frameAt = 0; let shown = -1; let poster = null; let capUp = 0;
  for (let f = 0; f < cams.length; f++) {
    const T = f / FPS;
    const tm = T - INTRO; // time on the film
    const at = film.start + clamp(tm, 0, main) * 1000;
    while (frameAt + 1 < film.frames.length && film.frames[frameAt + 1].at <= at) frameAt++;
    if (frameAt !== shown) {
      await page.evaluate((src) => new Promise((r) => { const img = document.getElementById('shot'); img.onload = () => r(); img.onerror = () => r(); img.src = src; }), `${BASE}/__help/frame/${frameAt}`);
      shown = frameAt;
    }
    const leave = easeInOut((T - (INTRO - IN)) / IN);
    const rise = easeOut((T - (INTRO - IN)) / (IN + 0.4));
    const fall = easeInOut((T - (INTRO + main - 0.2)) / 0.9);
    const dark = Math.max(1 - leave, fall);
    const cam = cams[f];
    // A soft dip at each change of page: the window blurs and lifts a little for half a second.
    let dip = 0;
    for (const p of pages) { const d = tm - p; if (d > -0.05 && d < 0.55) dip = Math.max(dip, Math.sin(clamp((d + 0.05) / 0.6, 0, 1) * Math.PI)); }
    // The spotlight on the look that is on, until the next look or page.
    let spot = null; let spotO = 0;
    for (let i = 0; i < looks.length; i++) {
      const l = looks[i];
      const next = Math.min(looks[i + 1]?.t ?? Infinity, ...pages.filter((p) => p > l.t + 0.05), l.t + l.hold / 1000 + 0.2);
      if (tm >= l.t - 0.1 && tm < next) { spot = l.box; spotO = Math.min(easeOut((tm - l.t + 0.1) / 0.35), easeOut((next - tm) / 0.25)); }
    }
    // The caption: the line on now, its words lit in turn, a bar for how long it stays.
    let cur = null; for (const l of lines) if (l.t <= tm) cur = l;
    // The caption sits at the foot, or at the top while the spotlight is where the foot's card would cover it.
    const spotFoot = spot && spotO > 0 ? cam.y + (spot.y + spot.height + 14) * cam.s : 0;
    capUp += ((spotFoot > STAGE.height - 210 ? 1 : 0) - capUp) * (1 - Math.exp(-1 / FPS / 0.18));
    let capO = 0; let capBar = 0; let lineStart = 0;
    if (cur) {
      const nextLine = lines.find((l) => l.t > cur.t);
      lineStart = cur.t; const lineEnd = nextLine ? nextLine.t : main + 0.2;
      capO = Math.min(easeOut((tm - lineStart) / 0.45), easeOut((lineEnd - tm) / 0.3));
      capBar = clamp((tm - lineStart) / (lineEnd - lineStart), 0, 1);
      await page.evaluate(([k, words]) => window.setCap(k, words), [cur.n, say(locale, `help.g.${guide}.${cur.n}`)]);
    }
    await page.evaluate((s) => window.paint(s), {
      dark, drift: T / total,
      titleO: 1 - leave, titleY: -leave * 120, eyebrow: easeOut((T - 0.15) / 0.6),
      tw: Array.from({ length: 60 }, (_, i) => easeOut((T - 0.35 - i * 0.11) / 0.7)),
      cw: Array.from({ length: 120 }, (_, i) => easeOut((tm - lineStart - 0.15 - i * 0.06) / 0.35)),
      winO: Math.min(rise, 1 - fall),
      x: cam.x, y: cam.y + (1 - rise) * 260 + fall * 140 - dip * 6,
      s: cam.s * (0.92 + 0.08 * rise) * (1 - 0.06 * fall),
      blur: (1 - rise) * 14 + fall * 10 + dip * 2.2, veil: dip * 0.16,
      spot, spotO: spotO * (1 - dip),
      capO, capBar, capY: capUp * -(STAGE.height - 56 * 2 - 150),
      endO: easeOut((T - (INTRO + main + 0.25)) / 0.8),
    });
    const jpg = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!poster && lines[0] && tm > lines[0].t + 1.5) poster = jpg;
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  await writeFile(path.join(OUT, `${guide}.${locale}.jpg`), poster ?? (await page.screenshot({ type: 'jpeg', quality: 90 })));
  await context.close();
  return total;
}

const GUIDES = (opt('guides') ?? Object.keys(SCRIPTS).join(',')).split(',');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
for (const locale of LOCALES) {
  for (const guide of GUIDES) {
    const film = await record(browser, guide, locale);
    const total = await edit(browser, film, guide, locale);
    console.log(`${guide}.${locale}: ${total.toFixed(1)} s, ${film.frames.length} frames recorded`);
  }
}
await browser.close();
