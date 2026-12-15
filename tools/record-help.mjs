#!/usr/bin/env node
/**
 * HELP'S VIDEOS: the course in tools/help-lessons.mjs, filmed on the real pages of a local, seeded Nomi (the beauty
 * demo, Verbena Beauty) and edited into a tutorial.
 *
 * Two passes, one tool:
 *   1. Record. A browser plays each lesson's beats on the live pages (1440 x 900, captured at twice the density). Each
 *      beat lasts as long as its spoken line (assets/help/voice, made by tools/help-voice.mjs; estimated from its
 *      words until then), and the tool writes down what was shown and when: the beat, the part of the page pointed
 *      at with its callout, each change of page.
 *   2. Edit. The frames are placed on Nomi's stage (1920 x 1080, 30 a second): a title card with the lesson's
 *      number, length and what it teaches; a chapter bar; a camera that moves onto each part, a spotlight and a
 *      callout beside it; subtitles of the voice; a soft dip at each change of page; and a recap card that names the
 *      next lesson. The voice is laid under it.
 *
 * The owner's rules for app pictures: no cursor or pointer mark is drawn, and the camera never goes past the captured
 * detail (at most 1.6 times, from frames taken at 2 times).
 *
 * Nothing reaches a customer or Meta: the instance runs with messaging disabled, and no lesson presses Send.
 *
 *   PORT=8791 bash tools/demo.sh                                           # once: the seeded app
 *   node tools/record-help.mjs --base http://127.0.0.1:8791                # every lesson
 *   node tools/record-help.mjs --lessons welcome --locales en
 *
 * Output: `assets/help/<lesson>.<locale>.mp4` (H.264 + AAC) and `<lesson>.<locale>.jpg` (its poster).
 */
import { chromium } from 'playwright';
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { LESSONS, COURSE } from './help-lessons.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const BASE = (opt('base') ?? 'http://127.0.0.1:8787').replace(/\/$/, '');
const CODE = opt('code') ?? process.env.OWNER_ACCESS_CODE ?? 'smoke-code';
const OUT = path.resolve(opt('out') ?? path.join(ROOT, 'assets', 'help'));
const VOICES = path.resolve(opt('voice') ?? path.join(ROOT, 'assets', 'help', 'voice'));
const LOCALES = (opt('locales') ?? 'en').split(',');
const VIEW = { width: 1440, height: 900 };
const STAGE = { width: 1920, height: 1080 };
const FPS = 30;
const BRAND = '#9A0F5E';
const INK = '#171717';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const easeInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const exists = (f) => access(f).then(() => true, () => false);

/** How long each spoken line lasts: its voice file's length, or an estimate from its words until the voice is made. */
async function lineLengths(id, locale) {
  const out = [];
  let n = 0;
  for (const beat of LESSONS[id].beats) {
    if (!beat.say) { out.push({ secs: 1.6, file: null }); continue; }
    n++;
    const file = path.join(VOICES, `${id}.${locale}.${n}.mp3`);
    if (await exists(file)) {
      const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
      out.push({ secs: Number(r.stdout.toString().trim()), file });
    } else {
      out.push({ secs: beat.say[locale].split(/\s+/).length / 2.6 + 0.3, file: null });
    }
  }
  return out;
}

// ── Pass 1: the walk ─────────────────────────────────────────────────────────────────────────────────────────────

let events = [];
let clock0 = 0;
const mark = (e) => events.push({ ...e, at: Date.now() - clock0 });

function helpers(page, locale) {
  return {
    page,
    wait: pause,
    /** The card around a text: the largest box holding it that is at most `max` px tall. */
    async near(text, _sel, max = 320) {
      const handle = await page.locator('main').getByText(text, { exact: false }).first().evaluateHandle((e, m) => {
        let n = e;
        while (n.parentElement && n.parentElement.tagName !== 'MAIN' && n.parentElement.getBoundingClientRect().height <= m) n = n.parentElement;
        return n;
      }, max);
      return handle.asElement();
    },
    async go(url) {
      mark({ kind: 'page' });
      await page.goto(`${BASE}${url}`);
      await page.waitForLoadState('networkidle').catch(() => {});
      await pause(250);
    },
    async press(selector) {
      const el = page.locator(selector).first();
      await el.focus().catch(() => {});
      await pause(350);
      mark({ kind: 'page' });
      await Promise.all([page.waitForLoadState('domcontentloaded').catch(() => {}), el.click()]);
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
      await pause(250);
    },
    /** Point at a part of the page: scrolled into the middle if need be, given focus where it takes it (the app's own
     * glow), its box and callout written down for the edit. */
    async look(target, callout) {
      if (target && target.rows) {
        // The first few rows of a long list: their box together, nothing scrolled or focused.
        const box = await page.locator(target.rows).first().evaluate((list, n) => {
          const kids = [...list.children].filter((k) => k.getBoundingClientRect().height > 0).slice(0, n);
          const rs = kids.map((k) => k.getBoundingClientRect());
          const x = Math.min(...rs.map((r) => r.left)); const y = Math.min(...rs.map((r) => r.top));
          return { x, y, width: Math.max(...rs.map((r) => r.right)) - x, height: Math.max(...rs.map((r) => r.bottom)) - y };
        }, target.n ?? 3);
        mark({ kind: 'look', box, callout: callout?.[locale] ?? callout?.en });
        return;
      }
      const resolved = await target;
      const el = typeof resolved === 'string' ? page.locator(resolved).first() : resolved;
      if (!(await el.boundingBox())) throw new Error(`nothing to point at for "${callout?.en?.[0]}" on ${page.url()}`);
      const moved = await el.evaluate((e) => {
        const r = e.getBoundingClientRect();
        if (r.top >= 60 && r.bottom <= innerHeight - 200) return false;
        e.scrollIntoView({ block: 'center', behavior: 'smooth' });
        return true;
      });
      if (moved) await pause(700);
      await el.evaluate((e) => { if (e.matches('a,button,input,textarea,select,summary')) e.focus({ preventScroll: true }); });
      mark({ kind: 'look', box: await el.boundingBox(), callout: callout?.[locale] ?? callout?.en });
    },
  };
}

async function signedIn(context) {
  const login = await context.request.post(`${BASE}/login`, { form: { code: CODE }, maxRedirects: 0 });
  if (login.status() !== 302) throw new Error(`sign-in refused: ${login.status()}`);
}

async function record(browser, id, locale, lengths) {
  const lesson = LESSONS[id];
  const context = await browser.newContext({ viewport: VIEW, deviceScaleFactor: 2, locale: locale === 'zh' ? 'zh-CN' : locale });
  await context.addCookies([{ name: 'yf_locale', value: locale, url: BASE }]);
  await signedIn(context);
  const page = await context.newPage();
  await page.goto(`${BASE}/app`);
  await page.waitForLoadState('networkidle').catch(() => {});
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push({ data: Buffer.from(data, 'base64'), at: Date.now() - clock0 });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  events = [];
  clock0 = Date.now();
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: VIEW.width * 2, maxHeight: VIEW.height * 2, everyNthFrame: 1 });
  await pause(300);
  const h = helpers(page, locale);
  const last = lesson.beats.length - 1;
  const start = Date.now() - clock0;
  for (let i = 1; i < last; i++) {
    const began = Date.now();
    mark({ kind: 'beat', i });
    if (lesson.beats[i].act) await lesson.beats[i].act(h);
    // The beat lasts as long as its line, and a breath after it.
    const left = lengths[i].secs * 1000 + 450 - (Date.now() - began);
    if (left > 0) await pause(left);
  }
  await pause(300);
  const end = Date.now() - clock0;
  await cdp.send('Page.stopScreencast').catch(() => {});
  const css = await page.evaluate(() => [...document.styleSheets].map((s) => s.href).filter((x) => x && /\/type\./.test(x)));
  await context.close();
  return { frames, events, start, end, css };
}

// ── Pass 2: the edit ─────────────────────────────────────────────────────────────────────────────────────────────

/** The camera, per film frame: where the window sits and how large, eased towards each look. */
function cameraOver(film, filmSecs) {
  const wide = 0.8; const most = 1.6;
  const looks = film.events.filter((e) => e.kind === 'look').map((e) => ({ ...e, t: (e.at - film.start) / 1000 }));
  const pages = film.events.filter((e) => e.kind === 'page').map((e) => (e.at - film.start) / 1000);
  const whole = { s: wide, cx: VIEW.width / 2, cy: VIEW.height / 2 };
  const want = (time) => {
    let cur = null;
    for (const l of looks) if (l.t - 0.35 <= time) cur = l;
    if (!cur || pages.some((p) => p > cur.t + 0.05 && p <= time)) return whole;
    const b = cur.box;
    const s = clamp(Math.min(980 / Math.max(b.width, 1), 560 / Math.max(b.height, 1)), wide, most);
    return { s, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  };
  const out = [];
  let cam = { ...whole };
  const k = 1 - Math.exp(-1 / FPS / 0.45);
  for (let f = 0; f <= Math.ceil(filmSecs * FPS); f++) {
    const w = want(f / FPS);
    cam = { s: Math.exp(Math.log(cam.s) + (Math.log(w.s) - Math.log(cam.s)) * k), cx: cam.cx + (w.cx - cam.cx) * k, cy: cam.cy + (w.cy - cam.cy) * k };
    const W = VIEW.width * cam.s; const H = VIEW.height * cam.s;
    // The part sits a little left of centre, so its callout has room on the right.
    let x = STAGE.width * 0.42 - cam.cx * cam.s; let y = STAGE.height * 0.5 - cam.cy * cam.s;
    x = W <= STAGE.width - 160 ? (STAGE.width - W) / 2 : clamp(x, STAGE.width - 80 - W, 80);
    y = H <= STAGE.height - 200 ? (STAGE.height - H) / 2 + 14 : clamp(y, STAGE.height - 60 - H, 110);
    out.push({ x, y, s: cam.s });
  }
  return out;
}

const MARK = `<svg class="mark" viewBox="0 0 400 400"><path fill="currentColor" fill-rule="evenodd" d="M12 12h376v376H12zM35 35v330h330V35zM58 60H196V192H161V95H93V192H58zM58 213H257V345H222V248H175V345H140V248H93V345H58zM299 213h35v35h-35zM299 263h35v82h-35z"/><path fill="currentColor" opacity=".72" fill-rule="evenodd" d="M217 126a66 66 0 1 0 132 0a66 66 0 1 0-132 0zM227 126a56 56 0 1 0 112 0a56 56 0 1 0-112 0zM236.5 126a46.5 46.5 0 1 0 93 0a46.5 46.5 0 1 0-93 0zM251.5 94.5h63v63h-63zM259 102h48v48h-48zM264 107h38v38h-38z"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" width="30" height="30"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.2 3.2L17 9" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function stageHtml(locale, film, text) {
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const font = (f) => `${BASE}/__help/font/${f}`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  return `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8">
${film.css.map((x) => `<link rel="stylesheet" href="${x}">`).join('')}
<style>
@font-face { font-family:"Stage Serif"; src:url(${font('newsreader-site-latin-opsz-normal.8fabadd1df9aed5c.woff2')}) format("woff2"); font-weight:200 800; }
html,body { margin:0; width:${STAGE.width}px; height:${STAGE.height}px; overflow:hidden; background:${INK}; }
body { font-family:"Inter","Noto Sans","Noto Sans SC","Vazirmatn","Noto Sans Arabic",system-ui,sans-serif; -webkit-font-smoothing:antialiased; color:${INK}; }
.serif { font-family:"Stage Serif","Noto Serif SC","Noto Naskh Arabic",serif; font-weight:400; letter-spacing:-.02em; }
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
#spot { position:absolute; border-radius:14px; opacity:0;
  box-shadow:0 0 0 2px ${BRAND}, 0 0 0 7px rgba(154,15,94,.16), 0 0 34px 6px rgba(154,15,94,.28), 0 0 0 4000px rgba(23,23,23,.24); }
#title { position:absolute; inset:0; display:grid; grid-template-columns:1.25fr 1fr; align-items:center; gap:80px; padding:0 150px; color:#fff; }
#title .mark { width:64px; height:64px; color:#fff; margin-bottom:40px; display:block; }
#title .eyebrow { font-size:24px; letter-spacing:.16em; text-transform:uppercase; font-weight:600; margin-bottom:22px; }
#title h1 { font-size:112px; line-height:1.02; margin:0 0 26px; }
#title .sub { font-size:34px; line-height:1.3; }
#title .learn { background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.16); border-radius:28px; padding:40px 44px; }
#title .learn h2 { font-size:22px; letter-spacing:.14em; text-transform:uppercase; margin:0 0 20px; opacity:.7; font-weight:600; }
#title .learn li { list-style:none; display:flex; gap:18px; align-items:center; font-size:30px; line-height:1.3; padding:16px 0; border-top:1px solid rgba(255,255,255,.12); }
#title .learn li:first-child { border-top:0; }
#title .learn li i { flex:none; width:38px; height:38px; border-radius:50%; background:rgba(255,255,255,.14); display:grid; place-items:center; font-style:normal; font-size:18px; font-weight:700; }
ul { margin:0; padding:0; }
.w { display:inline-block; }
#chapters { position:absolute; top:34px; left:50%; display:flex; gap:6px; padding:7px; border-radius:999px;
  background:rgba(23,23,23,.84); box-shadow:0 18px 40px -16px rgba(23,23,23,.5); opacity:0; }
#chapters span { position:relative; overflow:hidden; font-size:19px; font-weight:600; color:rgba(255,255,255,.5); padding:10px 20px; border-radius:999px; white-space:nowrap; }
#chapters span i { position:absolute; inset:0; background:${BRAND}; transform-origin:${dir === 'rtl' ? '100%' : '0'} 50%; transform:scaleX(0); }
#chapters span b { position:relative; font-weight:600; }
#chapters span.on { color:#fff; background:rgba(255,255,255,.1); }
#chapters span.done { color:rgba(255,255,255,.85); }
#chapters .count { color:rgba(255,255,255,.5); padding:10px 12px 10px 18px; }
#callout { position:absolute; width:400px; box-sizing:border-box; padding:26px 30px 28px; border-radius:22px; background:#fff; opacity:0;
  box-shadow:0 30px 70px -24px rgba(60,6,34,.45), 0 0 0 1px rgba(154,15,94,.12); }
#callout .k { display:flex; align-items:center; gap:12px; font-size:15px; letter-spacing:.14em; text-transform:uppercase; color:${BRAND}; font-weight:700; margin-bottom:12px; }
#callout .k::before { content:""; width:10px; height:10px; border-radius:50%; background:${BRAND}; box-shadow:0 0 0 5px rgba(154,15,94,.18); }
#callout h3 { margin:0 0 8px; font-size:36px; line-height:1.12; }
#callout p { margin:0; font-size:24px; line-height:1.35; color:#4a4a4a; }
#line { position:absolute; height:2px; background:${BRAND}; transform-origin:0 50%; opacity:0; }
#sub { position:absolute; left:50%; bottom:44px; max-width:1320px; width:max-content; text-align:center;
  font-size:30px; line-height:1.4; font-weight:500; color:#fff; padding:14px 28px; border-radius:16px; background:rgba(23,23,23,.84); opacity:0; }
#recap { position:absolute; inset:0; display:grid; grid-template-columns:1fr 1fr; gap:80px; align-items:center; padding:0 150px; color:#fff; opacity:0; }
#recap .done { font-size:24px; letter-spacing:.16em; text-transform:uppercase; font-weight:600; opacity:.75; margin-bottom:24px; }
#recap h1 { font-size:88px; line-height:1.04; margin:0 0 40px; }
#recap li { list-style:none; display:flex; gap:18px; align-items:center; font-size:30px; padding:12px 0; }
#recap li svg circle { fill:#fff; } #recap li svg path { stroke:${BRAND}; }
#recap .next { background:#fff; color:${INK}; border-radius:30px; padding:46px 50px; box-shadow:0 40px 90px -30px rgba(0,0,0,.6); }
#recap .next .k { font-size:20px; letter-spacing:.14em; text-transform:uppercase; color:${BRAND}; font-weight:700; margin-bottom:16px; }
#recap .next h2 { font-size:58px; line-height:1.08; margin:0 0 34px; }
#recap .next .go { display:inline-flex; gap:14px; align-items:center; font-size:26px; font-weight:600; padding:16px 30px; border-radius:999px; background:${INK}; color:#fff; }
#recap .course { position:absolute; left:150px; top:70px; display:flex; align-items:center; gap:16px; font-size:22px; opacity:.6; }
#recap .course .mark { width:34px; height:34px; color:#fff; }
</style></head><body><div id="stage">
<div class="field" id="dark"></div><div class="field" id="light" style="opacity:0"></div>
<div id="win"><img id="shot" alt=""><div id="spot"></div><div id="veil"></div></div>
<div id="line"></div>
<div id="callout"><div class="k"></div><h3></h3><p></p></div>
<div id="chapters"><span class="count"></span>${text.chapters.map((c) => `<span><i></i><b>${esc(c)}</b></span>`).join('')}</div>
<div id="title"><div>${MARK}<div class="eyebrow">${esc(text.eyebrow)}</div><h1 class="serif"></h1><div class="sub">${esc(text.subtitle)}</div></div>
  <div class="learn"><h2>${esc(text.learnTitle)}</h2><ul>${text.learn.map((l, i) => `<li><i>${i + 1}</i><span>${esc(l)}</span></li>`).join('')}</ul></div></div>
<div id="sub"></div>
<div id="recap"><div><div class="done">${esc(text.doneTitle)}</div><h1 class="serif">${esc(text.title)}</h1>
  <ul>${text.learn.map((l) => `<li>${CHECK}<span>${esc(l)}</span></li>`).join('')}</ul></div>
  <div class="next"><div class="k">${esc(text.nextKicker)}</div><h2 class="serif">${esc(text.next)}</h2><span class="go">${esc(text.nextGo)} <b>${dir === 'rtl' ? '←' : '→'}</b></span></div>
  <div class="course">${MARK}<span>${esc(text.course)}</span></div></div>
</div>
<script>
const $ = (q) => document.querySelector(q);
const words = (el, t) => { const parts = /\\s/.test(t) ? t.split(/(\\s+)/) : [...t]; el.innerHTML = '';
  for (const p of parts) { if (/^\\s+$/.test(p)) { el.append(p); continue; } const s = document.createElement('span'); s.className = 'w'; s.textContent = p; el.append(s); }
  return [...el.querySelectorAll('.w')]; };
const titleWords = words($('#title h1'), ${JSON.stringify(text.title)});
const learnItems = [...document.querySelectorAll('#title .learn li')];
const recapItems = [...document.querySelectorAll('#recap li')];
const chapterEls = [...document.querySelectorAll('#chapters span:not(.count)')];
let subText = null; let subWords = []; let callKey = null;
window.paint = (s) => {
  $('#dark').style.opacity = s.dark; $('#light').style.opacity = 1 - s.dark;
  $('#dark').style.transform = 'translate(' + s.drift * 50 + 'px,' + s.drift * -30 + 'px) scale(' + (1 + s.drift * .05) + ')';
  const ti = $('#title'); ti.style.opacity = s.titleO; ti.style.transform = 'translateY(' + s.titleY + 'px)';
  titleWords.forEach((w, i) => { const p = s.tw[i] ?? 1; w.style.opacity = p; w.style.transform = 'translateY(' + (1 - p) * 60 + 'px)'; w.style.filter = p < .99 ? 'blur(' + (1 - p) * 10 + 'px)' : 'none'; });
  ti.querySelector('.mark').style.opacity = s.eyebrow; ti.querySelector('.eyebrow').style.opacity = s.eyebrow * .75; ti.querySelector('.sub').style.opacity = s.subO * .8;
  ti.querySelector('.learn').style.opacity = s.learnO; ti.querySelector('.learn').style.transform = 'translateX(' + (1 - s.learnO) * 60 + 'px)';
  learnItems.forEach((li, i) => { const p = s.li[i] ?? 0; li.style.opacity = .2 + .8 * p; li.style.transform = 'translateX(' + (1 - p) * 24 + 'px)'; });
  const win = $('#win'); win.style.opacity = s.winO;
  win.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + s.s + ')';
  win.style.filter = s.blur > 0.05 ? 'blur(' + s.blur + 'px)' : 'none'; win.style.borderRadius = (16 / s.s) + 'px';
  $('#veil').style.opacity = s.veil;
  const sp = $('#spot'); sp.style.opacity = s.spotO;
  if (s.spot) { const p = 10; Object.assign(sp.style, { left: (s.spot.x - p) + 'px', top: (s.spot.y - p) + 'px', width: (s.spot.width + 2 * p) + 'px', height: (s.spot.height + 2 * p) + 'px' }); }
  const co = $('#callout'); const ln = $('#line');
  if (s.call && s.call.key !== callKey) { callKey = s.call.key; co.querySelector('.k').textContent = s.call.kicker; co.querySelector('h3').textContent = s.call.title; co.querySelector('p').textContent = s.call.body; }
  co.style.opacity = s.callO; ln.style.opacity = s.call ? s.callO : 0;
  if (s.call) { co.style.left = s.call.x + 'px'; co.style.top = s.call.y + 'px'; co.style.transform = 'translateY(' + (1 - s.callO) * 18 + 'px) scale(' + (.96 + .04 * s.callO) + ')';
    ln.style.left = s.call.lx + 'px'; ln.style.top = s.call.ly + 'px'; ln.style.width = s.call.lw + 'px'; ln.style.transform = 'rotate(' + s.call.la + 'rad) scaleX(' + s.callO + ')'; }
  const ch = $('#chapters'); ch.style.opacity = s.chapO; ch.style.transform = 'translateX(-50%) translateY(' + (1 - s.chapO) * -20 + 'px)';
  ch.querySelector('.count').textContent = s.chapLabel;
  chapterEls.forEach((el, i) => { el.className = i === s.chap ? 'on' : i < s.chap ? 'done' : ''; const bar = el.querySelector('i'); bar.style.transform = 'scaleX(' + (i < s.chap ? 1 : i === s.chap ? s.chapP : 0) + ')'; bar.style.opacity = i === s.chap ? .55 : i < s.chap ? .25 : 0; });
  const sub = $('#sub');
  if (s.sub !== subText) { subText = s.sub; subWords = s.sub ? words(sub, s.sub) : []; }
  sub.style.opacity = s.sub ? s.subtO : 0; sub.style.transform = 'translateX(-50%) translateY(' + (1 - s.subtO) * 12 + 'px)';
  subWords.forEach((w, i) => { w.style.opacity = i < s.subLit ? 1 : .5; });
  const rc = $('#recap'); rc.style.opacity = s.recapO; rc.style.transform = 'scale(' + (.97 + .03 * s.recapO) + ')';
  recapItems.forEach((li, i) => { const p = s.ri[i] ?? 0; li.style.opacity = p; li.style.transform = 'translateX(' + (1 - p) * 24 + 'px)'; });
  const nx = rc.querySelector('.next'); nx.style.transform = 'translateY(' + (1 - s.nextO) * 40 + 'px)'; nx.style.opacity = s.nextO;
};
</script></body></html>`;
}

async function edit(browser, film, id, locale, lengths) {
  const lesson = LESSONS[id];
  const L = (o) => (o?.[locale] ?? o?.en);
  const last = lesson.beats.length - 1;
  const INTRO = Math.max(6, lengths[0].secs + 1.8);
  const filmSecs = (film.end - film.start) / 1000;
  const OUTRO = Math.max(6, lengths[last].secs + 2);
  const total = INTRO + filmSecs + OUTRO;
  const cams = cameraOver(film, filmSecs);

  const at = (e) => (e.at - film.start) / 1000;
  const beats = film.events.filter((e) => e.kind === 'beat').map((e) => ({ i: e.i, t: at(e) }));
  const looks = film.events.filter((e) => e.kind === 'look').map((e) => ({ ...e, t: at(e) }));
  const pages = film.events.filter((e) => e.kind === 'page').map(at);
  const chapters = lesson.beats.map((b, i) => ({ i, name: L(b.chapter) })).filter((c) => c.name);
  const chapterOf = (beatIndex) => chapters.reduce((k, c, j) => (c.i <= beatIndex ? j : k), 0);
  const chapterStart = chapters.map((c) => beats.find((b) => b.i === c.i)?.t ?? 0);
  // When each spoken line plays, on the video's clock.
  const voiceAt = lesson.beats.map((_, i) => (i === 0 ? 0.9 : i === last ? INTRO + filmSecs + 0.8 : INTRO + (beats.find((b) => b.i === i)?.t ?? 0) + 0.25));

  const text = {
    title: L(lesson.title), subtitle: L(lesson.subtitle), learn: L(lesson.learn), next: L(lesson.next), course: L(COURSE),
    eyebrow: `Lesson ${lesson.n} of ${lesson.of} · ${lesson.minutes} min`, learnTitle: 'In this lesson', doneTitle: `Lesson ${lesson.n} done`,
    nextKicker: `Next · Lesson ${lesson.n + 1}`, nextGo: 'Watch next', chapters: chapters.map((c) => c.name),
  };

  const fonts = path.join(ROOT, 'assets', 'fonts');
  const context = await browser.newContext({ viewport: STAGE, deviceScaleFactor: 1 });
  await signedIn(context);
  await context.route(`${BASE}/__help/**`, async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/__help/stage') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: stageHtml(locale, film, text) });
    if (u.pathname.startsWith('/__help/font/')) return route.fulfill({ contentType: 'font/woff2', body: await readFile(path.join(fonts, path.basename(u.pathname))) });
    if (u.pathname.startsWith('/__help/frame/')) return route.fulfill({ contentType: 'image/jpeg', body: film.frames[Number(path.basename(u.pathname))].data });
    return route.fulfill({ status: 404, body: '' });
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/__help/stage`);
  await page.evaluate(() => document.fonts.ready);

  const silent = path.join(OUT, `.${id}.${locale}.video.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-tune', 'animation', '-pix_fmt', 'yuv420p', silent]);
  let ffErr = ''; ff.stderr.on('data', (d) => { ffErr += d; });
  const done = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg: ${ffErr}`)))));

  let frameAt = 0; let shown = -1; let poster = null;
  for (let f = 0; f < Math.round(total * FPS); f++) {
    const T = f / FPS;
    const tm = T - INTRO;
    const filmMs = film.start + clamp(tm, 0, filmSecs) * 1000;
    while (frameAt + 1 < film.frames.length && film.frames[frameAt + 1].at <= filmMs) frameAt++;
    if (frameAt !== shown) {
      await page.evaluate((src) => new Promise((r) => { const img = document.getElementById('shot'); img.onload = () => r(); img.onerror = () => r(); img.src = src; }), `${BASE}/__help/frame/${frameAt}`);
      shown = frameAt;
    }
    const leave = easeInOut((T - (INTRO - 0.9)) / 0.9);
    const rise = easeOut((T - (INTRO - 0.9)) / 1.3);
    const fall = easeInOut((T - (INTRO + filmSecs - 0.3)) / 0.9);
    const cam = cams[clamp(Math.round(tm * FPS), 0, cams.length - 1)];
    let dip = 0;
    for (const p of pages) { const d = tm - p; if (d > -0.05 && d < 0.55) dip = Math.max(dip, Math.sin(clamp((d + 0.05) / 0.6, 0, 1) * Math.PI)); }
    // The look on now: its spotlight and callout stay until the next look, page or beat.
    let cur = null; let curEnd = 0;
    for (let i = 0; i < looks.length; i++) {
      const l = looks[i];
      const end = Math.min(looks[i + 1]?.t ?? filmSecs, ...pages.filter((p) => p > l.t + 0.05), ...beats.filter((b) => b.t > l.t + 0.05).map((b) => b.t));
      if (tm >= l.t - 0.1 && tm < end) { cur = l; curEnd = end; }
    }
    const lookO = cur ? Math.min(easeOut((tm - cur.t + 0.1) / 0.4), easeOut((curEnd - tm) / 0.3)) * (1 - dip) : 0;
    let call = null; let callO = 0;
    if (cur && cur.callout) {
      const s = cam.s; const bx = cam.x + cur.box.x * s; const by = cam.y + cur.box.y * s; const bw = cur.box.width * s; const bh = cur.box.height * s;
      const cw = 400; const chH = 190;
      let side = 1; let cx = bx + bw + 64;
      if (cx + cw > STAGE.width - 40) { side = -1; cx = bx - 64 - cw; }
      if (cx < 40) side = 0;
      let cy;
      if (side === 0) {
        cx = clamp(bx + bw / 2 - cw / 2, 40, STAGE.width - 40 - cw);
        cy = by + bh + 50 + chH < STAGE.height - 150 ? by + bh + 50 : clamp(by - 50 - chH, 110, STAGE.height - 160 - chH);
      } else cy = clamp(by + bh / 2 - chH / 2, 110, STAGE.height - 160 - chH);
      const ax = side === 1 ? bx + bw + 14 : side === -1 ? bx - 14 : bx + bw / 2;
      const ay = side === 0 ? (cy > by ? by + bh + 14 : by - 14) : clamp(by + bh / 2, 0, STAGE.height);
      const tx = side === 1 ? cx : side === -1 ? cx + cw : cx + cw / 2;
      const ty = side === 0 ? (cy > by ? cy : cy + chH) : cy + chH / 2;
      const beatOfLook = beats.filter((b) => b.t <= cur.t + 0.01).pop();
      call = { key: `${cur.t}`, kicker: chapters[chapterOf(beatOfLook?.i ?? 1)]?.name ?? '', title: cur.callout[0], body: cur.callout.slice(1).join(' '),
        x: cx, y: cy, lx: ax, ly: ay, lw: Math.hypot(tx - ax, ty - ay), la: Math.atan2(ty - ay, tx - ax) };
      callO = easeOut((tm - cur.t - 0.25) / 0.45) * easeOut((curEnd - tm) / 0.3) * (1 - dip);
    }
    const beatNow = beats.filter((b) => b.t <= tm).pop();
    const chap = beatNow ? chapterOf(beatNow.i) : 0;
    const chapEnd = chapterStart[chap + 1] ?? filmSecs;
    const chapP = clamp((tm - chapterStart[chap]) / Math.max(0.1, chapEnd - chapterStart[chap]), 0, 1);
    let sub = null; let subtO = 0; let subLit = 0;
    for (let i = 0; i <= last; i++) {
      if (!lesson.beats[i].say) continue;
      const a = voiceAt[i]; const b = a + lengths[i].secs;
      if (T >= a - 0.2 && T < b + 0.5) {
        sub = L(lesson.beats[i].say); subtO = Math.min(easeOut((T - a + 0.2) / 0.3), easeOut((b + 0.5 - T) / 0.3));
        subLit = Math.ceil(clamp((T - a) / lengths[i].secs, 0, 1) * sub.split(/\s+/).length);
      }
    }
    const outroT = T - (INTRO + filmSecs);
    await page.evaluate((s) => window.paint(s), {
      dark: Math.max(1 - leave, fall), drift: T / total,
      titleO: 1 - leave, titleY: -leave * 100, eyebrow: easeOut((T - 0.15) / 0.6), subO: easeOut((T - 1.1) / 0.7),
      tw: Array.from({ length: 40 }, (_, i) => easeOut((T - 0.35 - i * 0.11) / 0.7)),
      learnO: easeOut((T - 1.4) / 0.8),
      li: text.learn.map((_, i) => easeOut((T - 1.9 - i * ((INTRO - 3.6) / Math.max(1, text.learn.length))) / 0.5)),
      winO: Math.min(rise, 1 - fall), x: cam.x, y: cam.y + (1 - rise) * 240 + fall * 140 - dip * 6,
      s: cam.s * (0.92 + 0.08 * rise) * (1 - 0.06 * fall), blur: (1 - rise) * 14 + fall * 10 + dip * 2.2, veil: dip * 0.16,
      spot: cur?.box ?? null, spotO: lookO, call, callO,
      chapO: Math.min(easeOut((tm - 0.3) / 0.5), 1 - fall), chap, chapP, chapLabel: `${chap + 1}/${chapters.length}`,
      sub, subtO, subLit,
      recapO: easeOut((outroT - 0.2) / 0.8),
      ri: text.learn.map((_, i) => easeOut((outroT - 0.7 - i * 0.25) / 0.45)),
      nextO: easeOut((outroT - 1.6) / 0.7),
    });
    const jpg = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!poster && T > INTRO - 1.4) poster = jpg;
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  await writeFile(path.join(OUT, `${id}.${locale}.jpg`), poster);
  await context.close();

  // The voice, each line at its moment, under the picture.
  const file = path.join(OUT, `${id}.${locale}.mp4`);
  const voiced = lengths.map((l, i) => ({ ...l, at: voiceAt[i] })).filter((l) => l.file);
  const args = ['-y', '-loglevel', 'error', '-i', silent];
  if (voiced.length) {
    voiced.forEach((v) => args.push('-i', v.file));
    const parts = voiced.map((v, k) => `[${k + 1}:a]adelay=${Math.round(v.at * 1000)}|${Math.round(v.at * 1000)}[a${k}]`);
    args.push('-filter_complex', `${parts.join(';')};${voiced.map((_, k) => `[a${k}]`).join('')}amix=inputs=${voiced.length}:normalize=0,apad[a]`,
      '-map', '0:v', '-map', '[a]', '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '96k');
  } else args.push('-c', 'copy');
  args.push('-movflags', '+faststart', file);
  const r = spawnSync('ffmpeg', args);
  if (r.status !== 0) throw new Error(`ffmpeg could not lay the voice: ${r.stderr}`);
  spawnSync('rm', ['-f', silent]);
  return { total, voiced: voiced.length };
}

const ids = (opt('lessons') ?? Object.keys(LESSONS).join(',')).split(',');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
for (const locale of LOCALES) {
  for (const id of ids) {
    const lengths = await lineLengths(id, locale);
    const film = await record(browser, id, locale, lengths);
    const { total, voiced } = await edit(browser, film, id, locale, lengths);
    console.log(`${id}.${locale}: ${total.toFixed(1)} s, ${voiced ? `${voiced} spoken lines` : 'no voice yet (lines timed from their words)'}`);
  }
}
await browser.close();
