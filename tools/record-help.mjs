#!/usr/bin/env node
/**
 * HELP'S VIDEOS: the course in tools/help-lessons.mjs, filmed on the real pages of a local, seeded Nomi (the beauty
 * demo, Verbena Beauty) and edited into a tutorial.
 *
 * Two passes, one tool:
 *   1. Record. A browser plays each lesson's beats on the live pages (1440 x 900, captured at twice the density). Each
 *      beat lasts as long as its spoken line (assets/help/voice, made by tools/help-voice.mjs; estimated from its
 *      words until then), and the tool writes down what was shown and when: the beat, the part of the page pointed
 *      at with its callout, each press, each change of page, each new chapter.
 *   2. Edit. The frames are placed on Nomi's stage (1920 x 1080, 30 a second). A title card opens the lesson. The
 *      window sits at a slight angle until the camera moves onto a part; that part is lifted out sharp, with a
 *      turning ring, while the rest of the page softens behind it, and a glass callout names it. The highlight glides
 *      from part to part. A press dips the part pressed. A new chapter sweeps across with its number and name; a
 *      change of page inside a chapter gets a sheen. Captions follow the voice word by word. A recap card names the
 *      next lesson. The voice is laid under it, with a soft whoosh at each sweep.
 *
 * The owner's rules for app pictures: no cursor or pointer mark is drawn, and the camera never goes past the captured
 * detail (at most 1.6 times, from frames taken at 2 times).
 *
 * Nothing reaches a customer or Meta: the instance runs with messaging disabled, and no lesson presses Send.
 *
 *   PORT=8791 bash tools/demo.sh                                           # once: the seeded app
 *   node tools/record-help.mjs --base http://127.0.0.1:8791                # every lesson
 *   node tools/record-help.mjs --lessons welcome --locales en
 *   node tools/record-help.mjs --lessons profile --dry /tmp/walk           # the walk only: a picture of each part
 *
 * Output: `assets/help/lessons/<lesson>.<locale>.mp4` (H.264 + AAC) and `<lesson>.<locale>.jpg` (its poster).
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
const OUT = path.resolve(opt('out') ?? path.join(ROOT, 'assets', 'help', 'lessons'));
const VOICES = path.resolve(opt('voice') ?? path.join(ROOT, 'assets', 'help', 'voice'));
const LOCALES = (opt('locales') ?? 'en').split(',');
const DRY = opt('dry');
const VIEW = { width: 1440, height: 900 };
const STAGE = { width: 1920, height: 1080 };
const FPS = 30;
const BRAND = '#9A0F5E';
const INK = '#171717';

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const c01 = (x) => clamp(x, 0, 1);
const easeInOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOut = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 4));
const easeIn = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x);
/** Out past the end and back: the small overshoot of something that lands. */
const easeBack = (x) => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const mix = (a, b, p) => a + (b - a) * p;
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
      out.push({ secs: beat.say[locale].split(/\s+/).length / 2.7 + 0.3, file: null });
    }
  }
  return out;
}

// ── Pass 1: the walk ─────────────────────────────────────────────────────────────────────────────────────────────

let events = [];
let clock0 = 0;
let dryShot = 0;
const mark = (e) => events.push({ ...e, at: Date.now() - clock0 });

function helpers(page, context, locale, id) {
  const one = async (target) => { const r = await target; return typeof r === 'string' ? page.locator(r).first() : r; };
  const settle = async () => {
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()).catch(() => {});
    await pause(250);
  };
  /** Into the middle of the window if it is not comfortably in view. The highlight lets go first. */
  const bring = async (el, room = true) => {
    const off = await el.evaluate((e, room) => { const r = e.getBoundingClientRect(); 
      // What floats over the page (a menu, a pop-up) does not move with it.
      for (let n = e; n && n !== document.body; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (n !== e && /(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 4) break;
        if (cs.position === 'fixed') return false;
      }
      return room ? !(r.top >= 60 && r.bottom <= innerHeight - 170) : r.top < 0 || r.bottom > innerHeight; }, room);
    if (!off) return;
    mark({ kind: 'cut' });
    await pause(180);
    // Scrolled here, step by step: a browser without a screen does not always play its own smooth scroll.
    const by = await el.evaluate((e) => {
      const r = e.getBoundingClientRect();
      let box = e.parentElement;
      while (box && !(/(auto|scroll)/.test(getComputedStyle(box).overflowY) && box.scrollHeight > box.clientHeight + 4)) box = box.parentElement;
      box = box ?? document.scrollingElement;
      window.__helpScroller = box;
      const want = r.height > innerHeight - 260 ? r.top - 90 : r.top + r.height / 2 - (innerHeight - 110) / 2;
      const room = box.scrollHeight - box.clientHeight;
      const to = Math.max(0, Math.min(room, box.scrollTop + want));
      return { from: box.scrollTop, to };
    });
    const steps = 22;
    for (let i = 1; i <= steps; i++) {
      const p = easeInOut(i / steps);
      await page.evaluate((y) => { window.__helpScroller.scrollTop = y; }, by.from + (by.to - by.from) * p);
      await pause(30);
    }
    await pause(200);
  };
  return {
    page,
    base: BASE,
    wait: pause,
    /** Something done before the film starts, without a page: a form sent as the signed-in owner. */
    async post(url, form) { await context.request.post(`${BASE}${url}`, { form, maxRedirects: 0 }); },
    async go(url) {
      // The film opens on the lesson's first page: going there again would only blink.
      if (page.url() === `${BASE}${url}` && Date.now() - clock0 < 2500) return;
      mark({ kind: 'page' });
      await page.goto(`${BASE}${url}`);
      await settle();
    },
    /** Press something that opens another page. The part dips first, as a finger would make it. */
    async press(target) {
      const el = await one(target);
      await bring(el, false);
      mark({ kind: 'press', box: await el.boundingBox() });
      await pause(430);
      mark({ kind: 'page' });
      await Promise.all([page.waitForLoadState('domcontentloaded').catch(() => {}), el.click()]);
      await settle();
    },
    /** Press something that changes this page: a choice, a part that opens. */
    async tap(target) {
      const el = await one(target);
      await bring(el, false);
      mark({ kind: 'press', box: await el.boundingBox() });
      await pause(430);
      await el.click();
      await pause(350);
    },
    /** Write into a field, key by key, over whatever was there. */
    async type(target, text) {
      const el = await one(target);
      await el.focus();
      await el.evaluate((e) => { e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); });
      await pause(200);
      await el.pressSequentially(text, { delay: 48 });
      await pause(250);
    },
    /** Write on at the end of what a field already holds. */
    async add(target, text) {
      const el = await one(target);
      await el.focus();
      await el.evaluate((e) => { e.selectionStart = e.selectionEnd = e.value.length; });
      await el.pressSequentially(text, { delay: 48 });
      await pause(250);
    },
    async choose(target, value) { await (await one(target)).selectOption(value); await pause(300); },
    /** Point at a part of the page: its box and callout written down for the edit. `{ rows, n }` is the first rows
     * of a long list together; `{ around: [a, b] }` is one box around several parts. */
    async look(target, callout) {
      const said = callout?.[locale] ?? callout?.en;
      let box;
      if (target && target.rows) {
        box = await page.locator(target.rows).first().evaluate((list, n) => {
          const rs = [...list.children].map((k) => k.getBoundingClientRect()).filter((r) => r.height > 0).slice(0, n);
          const x = Math.min(...rs.map((r) => r.left)); const y = Math.min(...rs.map((r) => r.top));
          return { x, y, width: Math.max(...rs.map((r) => r.right)) - x, height: Math.max(...rs.map((r) => r.bottom)) - y };
        }, target.n ?? 3);
      } else if (target && target.around) {
        const els = []; for (const t of target.around) els.push(await one(t));
        await bring(els[0]);
        const bs = []; for (const e of els) bs.push(await e.boundingBox());
        const x = Math.min(...bs.map((b) => b.x)); const y = Math.min(...bs.map((b) => b.y));
        box = { x, y, width: Math.max(...bs.map((b) => b.x + b.width)) - x, height: Math.max(...bs.map((b) => b.y + b.height)) - y };
      } else {
        const el = await one(target);
        if (!(await el.boundingBox())) throw new Error(`nothing to point at for "${said?.[0]}" on ${page.url()}`);
        await bring(el);
        box = await el.boundingBox();
      }
      // Only what is inside the window can be lifted out of it.
      const y0 = Math.max(box.y, 8); const y1 = Math.min(box.y + box.height, VIEW.height - 8);
      box = { x: Math.max(box.x, 8), y: y0, width: Math.min(box.width, VIEW.width - 16), height: y1 - y0 };
      mark({ kind: 'look', box, callout: said });
      if (DRY) {
        await page.evaluate((b) => { const d = document.createElement('div'); d.id = 'dry-box';
          d.style.cssText = `position:fixed;z-index:99999;left:${b.x}px;top:${b.y}px;width:${b.width}px;height:${b.height}px;outline:4px solid #e0007a;pointer-events:none`;
          document.body.append(d); }, box);
        await page.screenshot({ path: path.join(DRY, `${id}-${String(++dryShot).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 50, scale: 'css' });
        await page.evaluate(() => document.getElementById('dry-box')?.remove());
      }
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
  const h = helpers(page, context, locale, id);
  if (lesson.before) await lesson.before(h);
  await page.goto(`${BASE}${lesson.start ?? '/app'}`);
  await page.waitForLoadState('networkidle').catch(() => {});
  const cdp = await context.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push({ data: Buffer.from(data, 'base64'), at: Date.now() - clock0 });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  events = [];
  dryShot = 0;
  clock0 = Date.now();
  if (!DRY) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: VIEW.width * 2, maxHeight: VIEW.height * 2, everyNthFrame: 1 });
  await pause(300);
  const last = lesson.beats.length - 1;
  const start = Date.now() - clock0;
  const until = async (when) => { const left = when - Date.now(); if (left > 0 && !DRY) await pause(left); };
  for (let i = 1; i < last; i++) {
    const beat = lesson.beats[i];
    const began = Date.now();
    mark({ kind: 'beat', i });
    // A new chapter sweeps across the picture; the page changes under it, and the line starts as it clears.
    const sweep = Boolean(beat.chapter) && i > 1;
    if (sweep) { mark({ kind: 'chapter', i }); await until(began + 560); }
    let spoke = Date.now();
    if (!sweep) mark({ kind: 'voice', i });
    if (beat.act) await beat.act(h);
    if (sweep) { await until(began + 1350); mark({ kind: 'voice', i }); spoke = Date.now(); }
    await until(spoke + lengths[i].secs * 1000 + 380);
  }
  await pause(300);
  const end = Date.now() - clock0;
  await cdp.send('Page.stopScreencast').catch(() => {});
  const css = await page.evaluate(() => [...document.styleSheets].map((s) => s.href).filter((x) => x && /\/type\./.test(x)));
  if (lesson.after) await lesson.after(h);
  await context.close();
  return { frames, events, start, end, css };
}

// ── Pass 2: the edit ─────────────────────────────────────────────────────────────────────────────────────────────

/** What the film points at, in order, each with the moment it lets go. A press is a short look of its own. */
function looksOf(film, filmSecs) {
  const at = (e) => (e.at - film.start) / 1000;
  const ends = film.events.filter((e) => ['page', 'cut', 'chapter'].includes(e.kind)).map(at);
  const list = film.events.filter((e) => e.kind === 'look' || e.kind === 'press').map((e) => ({ ...e, t: at(e), press: e.kind === 'press' }));
  list.forEach((l, i) => {
    const stops = [list[i + 1]?.t ?? filmSecs, ...ends.filter((p) => p > l.t + 0.02)];
    l.end = Math.min(...stops, l.press ? l.t + 0.46 : Infinity);
  });
  // A look that begins the instant the last one ends, on the same page, is a glide: the highlight travels.
  list.forEach((l, i) => { const p = list[i - 1]; l.from = p && Math.abs(p.end - l.t) < 0.02 ? p : null; if (l.from) p.on = true; });
  return list;
}

/** The camera, per film frame: where the window sits and how large, eased towards each look. */
function cameraOver(looks, pages, filmSecs) {
  const wide = 0.8; const most = 1.6;
  const whole = { s: wide, cx: VIEW.width / 2, cy: VIEW.height / 2 };
  const real = looks.filter((l) => !l.press);
  const want = (time) => {
    let cur = null;
    for (let i = 0; i < real.length; i++) {
      const l = real[i]; const next = real[i + 1];
      // Held through a short gap to the next part of the same page, so the camera does not bob out and in.
      const held = next && next.t - l.end < 1.5 && !pages.some((p) => p >= l.end - 0.02 && p <= next.t) ? next.t - 0.35 : l.end;
      if (time >= l.t - 0.35 && time < held) cur = l;
    }
    if (!cur) return whole;
    const b = cur.box;
    const s = clamp(Math.min(940 / Math.max(b.width, 1), 520 / Math.max(b.height, 1)), wide, most);
    return { s, cx: b.x + b.width / 2, cy: b.y + b.height / 2 };
  };
  const out = [];
  let a = { ...whole }; let cam = { ...whole };
  const k = 1 - Math.exp(-1 / FPS / 0.2);
  const step = (from, to) => ({ s: Math.exp(mix(Math.log(from.s), Math.log(to.s), k)), cx: mix(from.cx, to.cx, k), cy: mix(from.cy, to.cy, k) });
  for (let f = 0; f <= Math.ceil(filmSecs * FPS); f++) {
    // Two eases in a row: the camera gathers speed, then settles.
    a = step(a, want(f / FPS)); cam = step(cam, a);
    const W = VIEW.width * cam.s; const H = VIEW.height * cam.s;
    // The part sits a little left of centre, so its callout has room on the right.
    let x = STAGE.width * 0.42 - cam.cx * cam.s; let y = STAGE.height * 0.5 - cam.cy * cam.s;
    x = W <= STAGE.width - 160 ? (STAGE.width - W) / 2 : clamp(x, STAGE.width - 80 - W, 80);
    y = H <= STAGE.height - 200 ? (STAGE.height - H) / 2 + 16 : clamp(y, STAGE.height - 70 - H, 116);
    out.push({ x, y, s: cam.s });
  }
  return out;
}

/** A spoken line as captions: a few words at a time, each word with its moment. */
function captionsOf(line, secs) {
  const words = line.split(/\s+/);
  const groups = []; let cur = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.join(' ').length;
    if ((/[.!?:;]$/.test(w) && len >= 16) || (/,$/.test(w) && len >= 20) || len >= 40) { groups.push(cur); cur = []; }
  }
  if (cur.length) { if (groups.length && cur.join(' ').length < 12) groups[groups.length - 1].push(...cur); else groups.push(cur); }
  const weight = (w) => w.length + 2 + (/[.!?]$/.test(w) ? 7 : /[,:;]$/.test(w) ? 3 : 0);
  const sum = words.reduce((n, w) => n + weight(w), 0);
  let t = 0; let n = 0;
  return groups.map((g) => ({ key: `${n}:${g.join(' ')}`, words: g.map((w) => { const a = t; t += (weight(w) / sum) * secs; n++; return { w, a, b: t }; }) }));
}

const MARK = `<svg class="mark" viewBox="0 0 400 400"><path fill="currentColor" fill-rule="evenodd" d="M12 12h376v376H12zM35 35v330h330V35zM58 60H196V192H161V95H93V192H58zM58 213H257V345H222V248H175V345H140V248H93V345H58zM299 213h35v35h-35zM299 263h35v82h-35z"/><path fill="currentColor" opacity=".72" fill-rule="evenodd" d="M217 126a66 66 0 1 0 132 0a66 66 0 1 0-132 0zM227 126a56 56 0 1 0 112 0a56 56 0 1 0-112 0zM236.5 126a46.5 46.5 0 1 0 93 0a46.5 46.5 0 1 0-93 0zM251.5 94.5h63v63h-63zM259 102h48v48h-48zM264 107h38v38h-38z"/></svg>`;
const CHECK = `<svg viewBox="0 0 24 24" width="30" height="30"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.2 3.2L17 9" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function stageHtml(locale, film, text) {
  const dir = locale === 'ar' ? 'rtl' : 'ltr';
  const font = (f) => `${BASE}/__help/font/${f}`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const two = (n) => String(n).padStart(2, '0');
  return `<!doctype html><html lang="${locale}" dir="${dir}"><head><meta charset="utf-8">
${film.css.map((x) => `<link rel="stylesheet" href="${x}">`).join('')}
<style>
@font-face { font-family:"Stage Serif"; src:url(${font('newsreader-site-latin-opsz-normal.8fabadd1df9aed5c.woff2')}) format("woff2"); font-weight:200 800; }
html,body { margin:0; width:${STAGE.width}px; height:${STAGE.height}px; overflow:hidden; background:${INK}; }
body { font-family:"Inter","Noto Sans","Noto Sans SC","Vazirmatn","Noto Sans Arabic",system-ui,sans-serif; -webkit-font-smoothing:antialiased; color:${INK}; }
.serif { font-family:"Stage Serif","Noto Serif SC","Noto Naskh Arabic",serif; font-weight:400; letter-spacing:-.02em; }
ul { margin:0; padding:0; }
.w { display:inline-block; }
#stage { position:absolute; inset:0; overflow:hidden; }
.field { position:absolute; inset:0; overflow:hidden; }
.blob { position:absolute; border-radius:50%; filter:blur(90px); will-change:transform; }
#dark { background:linear-gradient(135deg, #2a0619 0%, ${INK} 60%, #1d0512 100%); }
#dark .b1 { left:-10%; top:-20%; width:900px; height:900px; background:rgba(154,15,94,.95); }
#dark .b2 { right:-8%; bottom:-30%; width:1000px; height:1000px; background:rgba(110,10,62,.9); }
#dark .b3 { left:52%; top:-12%; width:560px; height:560px; background:rgba(236,72,153,.42); }
#light { background:linear-gradient(160deg, #fcf5f9 0%, #f5e8f0 55%, #fbf6f9 100%); }
#light .b1 { left:-12%; top:-25%; width:900px; height:900px; background:rgba(154,15,94,.2); }
#light .b2 { right:-10%; bottom:-35%; width:1000px; height:1000px; background:rgba(214,60,140,.18); }
#light .b3 { left:55%; top:-20%; width:600px; height:600px; background:rgba(255,170,210,.3); }

#win { position:absolute; left:0; top:0; width:${VIEW.width}px; height:${VIEW.height}px; transform-origin:0 0; }
#tilt { position:absolute; inset:0; transform-origin:50% 50%; }
#clip { position:absolute; inset:0; overflow:hidden; background:#fff;
  box-shadow:0 60px 130px -34px rgba(60,6,34,.5), 0 20px 44px -18px rgba(23,23,23,.32), 0 0 0 1px rgba(23,23,23,.07); }
#shot { position:absolute; inset:0; width:100%; height:100%; display:block; }
#tint { position:absolute; inset:0; background:rgba(72,10,44,1); opacity:0; }
#sheen { position:absolute; top:-50%; left:0; width:34%; height:200%; opacity:0;
  background:linear-gradient(90deg, transparent, rgba(255,255,255,.75) 45%, rgba(255,214,235,.5) 60%, transparent); }
#glow { position:absolute; opacity:0;
  box-shadow:0 0 0 1px rgba(154,15,94,.22), 0 0 54px 6px rgba(226,70,150,.5), 0 40px 90px -26px rgba(60,6,34,.6); }
#lift { position:absolute; overflow:hidden; opacity:0; background:#fff; }
#lift img { position:absolute; width:${VIEW.width}px; height:${VIEW.height}px; display:block; }
#ring { position:absolute; opacity:0; box-sizing:border-box;
  -webkit-mask:linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite:xor; mask-composite:exclude; }

#brand { position:absolute; left:44px; top:40px; display:flex; align-items:center; gap:14px; font-size:20px; font-weight:600; color:${INK}; opacity:0; }
#brand .mark { width:34px; height:34px; color:${BRAND}; }
#brand span { opacity:.62; }
#chapters { position:absolute; top:30px; left:50%; display:flex; gap:4px; padding:6px; border-radius:999px; opacity:0;
  background:rgba(255,255,255,.72); backdrop-filter:blur(18px) saturate(1.4); box-shadow:0 18px 44px -18px rgba(60,6,34,.35), 0 0 0 1px rgba(154,15,94,.1); }
#chapters span { position:relative; overflow:hidden; font-size:18px; font-weight:600; color:rgba(23,23,23,.46); padding:10px 18px; border-radius:999px; white-space:nowrap; }
#chapters span i { position:absolute; inset:0; background:linear-gradient(90deg, ${BRAND}, #d1338a); transform-origin:${dir === 'rtl' ? '100%' : '0'} 50%; transform:scaleX(0); border-radius:999px; }
#chapters span b { position:relative; font-weight:600; }
#chapters span.on { color:#fff; background:#c9739f; }
#chapters span.done { color:${BRAND}; }
#callout { position:absolute; width:420px; box-sizing:border-box; padding:24px 28px 26px; border-radius:24px; opacity:0; color:#fff; transform-origin:0 50%;
  background:linear-gradient(145deg, rgba(34,10,24,.9), rgba(23,23,23,.86)); backdrop-filter:blur(22px) saturate(1.5);
  box-shadow:0 34px 80px -24px rgba(40,4,24,.7), inset 0 0 0 1px rgba(255,255,255,.12), inset 0 1px 0 rgba(255,255,255,.22); }
#callout .k { display:inline-flex; align-items:center; gap:10px; font-size:14px; letter-spacing:.12em; text-transform:uppercase; font-weight:700; margin-bottom:14px;
  padding:7px 14px 7px 10px; border-radius:999px; background:linear-gradient(90deg, ${BRAND}, #d1338a); }
#callout .k::before { content:""; width:8px; height:8px; border-radius:50%; background:#fff; }
#callout h3 { margin:0 0 8px; font-size:35px; line-height:1.12; font-weight:650; letter-spacing:-.015em; }
#callout p { margin:0; font-size:23px; line-height:1.36; color:rgba(255,255,255,.76); }
#sub { position:absolute; left:50%; bottom:52px; max-width:1500px; width:max-content; text-align:center; white-space:nowrap; opacity:0;
  font-size:36px; line-height:1.3; font-weight:650; letter-spacing:-.01em; color:#fff; padding:14px 22px; border-radius:22px;
  background:rgba(23,23,23,.8); backdrop-filter:blur(20px) saturate(1.4); box-shadow:0 24px 60px -22px rgba(23,23,23,.6), inset 0 0 0 1px rgba(255,255,255,.1); }
#sub .w { padding:3px 9px; margin:0 -1px; border-radius:11px; color:rgba(255,255,255,.5); }
#sub .w.said { color:#fff; }
#sub .w.now { color:#fff; background:linear-gradient(90deg, ${BRAND}, #d1338a); }
#bar { position:absolute; left:0; bottom:0; height:6px; width:100%; transform-origin:${dir === 'rtl' ? '100%' : '0'} 50%; transform:scaleX(0);
  background:linear-gradient(90deg, ${BRAND}, #ff7dbd); }

#title { position:absolute; inset:0; display:grid; grid-template-columns:1.25fr 1fr; align-items:center; gap:80px; padding:0 150px; color:#fff; }
#title .big, #sweep .big { position:absolute; font-size:760px; line-height:.8; font-weight:800; letter-spacing:-.05em; color:transparent; -webkit-text-stroke:2px rgba(255,255,255,.13); }
#title .big { right:-30px; bottom:-90px; }
#title .mark { width:64px; height:64px; color:#fff; margin-bottom:40px; display:block; }
#title .eyebrow { display:inline-flex; gap:14px; align-items:center; font-size:21px; letter-spacing:.14em; text-transform:uppercase; font-weight:650; margin-bottom:26px;
  padding:11px 22px; border-radius:999px; background:rgba(255,255,255,.1); box-shadow:inset 0 0 0 1px rgba(255,255,255,.2); }
#title h1 { font-size:116px; line-height:1.02; margin:0 0 26px; }
#title .sub { font-size:34px; line-height:1.3; }
#title .learn { position:relative; background:rgba(255,255,255,.08); backdrop-filter:blur(24px); box-shadow:inset 0 0 0 1px rgba(255,255,255,.16), 0 40px 90px -40px rgba(0,0,0,.6); border-radius:30px; padding:40px 44px; }
#title .learn h2 { font-size:21px; letter-spacing:.14em; text-transform:uppercase; margin:0 0 18px; opacity:.7; font-weight:650; }
#title .learn li { list-style:none; display:flex; gap:18px; align-items:center; font-size:30px; line-height:1.3; padding:16px 0; border-top:1px solid rgba(255,255,255,.12); }
#title .learn li:first-child { border-top:0; }
#title .learn li i { flex:none; width:40px; height:40px; border-radius:50%; background:linear-gradient(135deg, #e04a9c, ${BRAND}); display:grid; place-items:center; font-style:normal; font-size:18px; font-weight:700; }

#sweepA, #sweep { position:absolute; inset:0; clip-path:polygon(0 0, 0 0, 0 100%, 0 100%); }
#sweepA { background:linear-gradient(120deg, #ff8cc6, #e04a9c 50%, #ff7dbd); }
#sweep { background:radial-gradient(70% 90% at 15% 20%, rgba(154,15,94,1), transparent 70%), radial-gradient(60% 80% at 90% 90%, rgba(120,12,70,.95), transparent 70%), linear-gradient(135deg, #2a0619, ${INK}); color:#fff; }
#sweep .big { right:60px; top:50%; margin-top:-330px; -webkit-text-stroke:2px rgba(255,255,255,.2); }
#sweep .in { position:absolute; left:170px; top:50%; transform:translateY(-50%); }
#sweep .k { font-size:24px; letter-spacing:.18em; text-transform:uppercase; font-weight:650; opacity:.75; margin-bottom:22px; }
#sweep h2 { font-size:150px; line-height:1; margin:0; }

#recap { position:absolute; inset:0; display:grid; grid-template-columns:1fr 1fr; gap:80px; align-items:center; padding:0 150px; color:#fff; opacity:0; }
#recap .done { font-size:24px; letter-spacing:.16em; text-transform:uppercase; font-weight:600; opacity:.75; margin-bottom:24px; }
#recap h1 { font-size:88px; line-height:1.04; margin:0 0 40px; }
#recap li { list-style:none; display:flex; gap:18px; align-items:center; font-size:30px; padding:12px 0; }
#recap li svg circle { fill:#fff; } #recap li svg path { stroke:${BRAND}; }
#recap .next { background:#fff; color:${INK}; border-radius:32px; padding:46px 50px; box-shadow:0 50px 110px -34px rgba(0,0,0,.7); }
#recap .next .k { font-size:20px; letter-spacing:.14em; text-transform:uppercase; color:${BRAND}; font-weight:700; margin-bottom:16px; }
#recap .next h2 { font-size:58px; line-height:1.08; margin:0 0 34px; }
#recap .next .go { display:inline-flex; gap:14px; align-items:center; font-size:26px; font-weight:600; padding:16px 30px; border-radius:999px; background:linear-gradient(90deg, ${BRAND}, #d1338a); color:#fff; }
#recap .course { position:absolute; left:150px; top:70px; display:flex; align-items:center; gap:16px; font-size:22px; opacity:.7; }
#recap .course .mark { width:34px; height:34px; color:#fff; }
#recap .steps { position:absolute; left:150px; right:150px; bottom:170px; display:flex; gap:10px; }
#recap .steps i { flex:1; height:6px; border-radius:6px; background:rgba(255,255,255,.18); overflow:hidden; }
#recap .steps i b { display:block; height:100%; background:#fff; transform-origin:${dir === 'rtl' ? '100%' : '0'} 50%; transform:scaleX(0); }
</style></head><body><div id="stage">
<div class="field" id="dark"><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div></div>
<div class="field" id="light" style="opacity:0"><div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div></div>
<div id="win"><div id="tilt"><div id="clip"><img id="shot" alt=""><div id="tint"></div><div id="sheen"></div></div>
  <div id="glow"></div><div id="lift"><img id="shot2" alt=""></div><div id="ring"></div></div></div>
<div id="brand">${MARK}<span>${esc(text.brand)}</span></div>
<div id="chapters">${text.chapters.map((c) => `<span><i></i><b>${esc(c)}</b></span>`).join('')}</div>
<div id="callout"><div class="k"></div><h3></h3><p></p></div>
<div id="sub"></div>
<div id="bar"></div>
<div id="title"><div class="big">${two(text.n)}</div><div>${MARK}<div class="eyebrow">${esc(text.eyebrow)}</div><h1 class="serif"></h1><div class="sub">${esc(text.subtitle)}</div></div>
  <div class="learn"><h2>${esc(text.learnTitle)}</h2><ul>${text.learn.map((l, i) => `<li><i>${i + 1}</i><span>${esc(l)}</span></li>`).join('')}</ul></div></div>
<div id="recap"><div><div class="done">${esc(text.doneTitle)}</div><h1 class="serif">${esc(text.title)}</h1>
  <ul>${text.learn.map((l) => `<li>${CHECK}<span>${esc(l)}</span></li>`).join('')}</ul></div>
  <div class="next"><div class="k">${esc(text.nextKicker)}</div><h2 class="serif">${esc(text.next)}</h2><span class="go">${esc(text.nextGo)} <b>${dir === 'rtl' ? '←' : '→'}</b></span></div>
  <div class="course">${MARK}<span>${esc(text.course)}</span></div>
  <div class="steps">${Array.from({ length: text.of }, () => '<i><b></b></i>').join('')}</div></div>
<div id="sweepA"></div>
<div id="sweep"><div class="big"></div><div class="in"><div class="k"></div><h2 class="serif"></h2></div></div>
</div>
<script>
const $ = (q) => document.querySelector(q);
const words = (el, t) => { const parts = /\\s/.test(t) ? t.split(/(\\s+)/) : [...t]; el.innerHTML = '';
  for (const p of parts) { if (/^\\s+$/.test(p)) { el.append(p); continue; } const s = document.createElement('span'); s.className = 'w'; s.textContent = p; el.append(s); }
  return [...el.querySelectorAll('.w')]; };
const titleWords = words($('#title h1'), ${JSON.stringify(text.title)});
const learnItems = [...document.querySelectorAll('#title .learn li')];
const recapItems = [...document.querySelectorAll('#recap li')];
const stepBars = [...document.querySelectorAll('#recap .steps b')];
const chapterEls = [...document.querySelectorAll('#chapters span')];
const blobs = [...document.querySelectorAll('.blob')];
let subKey = null; let subWords = []; let callKey = null; let sweepKey = null; let sweepWords = [];
const band = (el, a, b) => { el.style.clipPath = 'polygon(' + a + '% 0, ' + b + '% 0, ' + (b - 16) + '% 100%, ' + (a - 16) + '% 100%)'; };
window.paint = (s) => {
  $('#dark').style.opacity = s.dark; $('#light').style.opacity = 1 - s.dark;
  blobs.forEach((b, i) => { const a = s.T * (.22 + (i % 3) * .07) + i * 2.1; b.style.transform = 'translate(' + Math.cos(a) * 70 + 'px,' + Math.sin(a * 1.3) * 50 + 'px) scale(' + (1 + Math.sin(a * .7) * .08) + ')'; });
  const ti = $('#title'); ti.style.opacity = s.titleO; ti.style.display = s.titleO > .002 ? 'grid' : 'none';
  ti.style.transform = 'scale(' + (1 + s.leave * .22) + ')'; ti.style.filter = s.leave > .01 ? 'blur(' + s.leave * 16 + 'px)' : 'none';
  titleWords.forEach((w, i) => { const p = s.tw[i] ?? 1; w.style.opacity = p; w.style.transform = 'translateY(' + (1 - p) * 70 + 'px) rotate(' + (1 - p) * 4 + 'deg)'; w.style.filter = p < .99 ? 'blur(' + (1 - p) * 12 + 'px)' : 'none'; });
  ti.querySelector('.big').style.transform = 'translateY(' + (1 - s.bigO) * 120 + 'px)'; ti.querySelector('.big').style.opacity = s.bigO;
  ti.querySelector('.mark').style.opacity = s.eyebrow; ti.querySelector('.mark').style.transform = 'scale(' + (.6 + .4 * s.markP) + ') rotate(' + (1 - s.markP) * -20 + 'deg)';
  ti.querySelector('.eyebrow').style.opacity = s.eyebrow; ti.querySelector('.sub').style.opacity = s.subO * .82;
  ti.querySelector('.sub').style.transform = 'translateY(' + (1 - s.subO) * 20 + 'px)';
  ti.querySelector('.learn').style.opacity = s.learnO; ti.querySelector('.learn').style.transform = 'translateY(' + (1 - s.learnP) * 70 + 'px) scale(' + (.94 + .06 * s.learnP) + ')';
  learnItems.forEach((li, i) => { const p = s.li[i] ?? 0; li.style.opacity = .22 + .78 * p; li.style.transform = 'translateX(' + (1 - p) * 26 + 'px)'; li.querySelector('i').style.transform = 'scale(' + (.6 + .4 * p) + ')'; });

  const win = $('#win'); win.style.opacity = s.winO; win.style.display = s.winO > .002 ? 'block' : 'none';
  win.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px) scale(' + s.s + ')';
  win.style.filter = s.blur > 0.05 ? 'blur(' + s.blur + 'px)' : 'none';
  $('#tilt').style.transform = 'perspective(2400px) rotateY(' + s.ry + 'deg) rotateX(' + s.rx + 'deg)';
  const rad = 18 / s.s; $('#clip').style.borderRadius = rad + 'px';
  const f = s.focus;
  $('#shot').style.filter = f > .01 ? 'blur(' + (f * 2.6 / s.s) + 'px) saturate(' + (1 - .3 * f) + ')' : 'none';
  $('#tint').style.opacity = f * .13;
  const sh = $('#sheen'); sh.style.opacity = s.sheen > 0 && s.sheen < 1 ? 1 : 0; sh.style.transform = 'translateX(' + (-120 + s.sheen * 520) + '%) skewX(-18deg)';
  const lift = $('#lift'); const glow = $('#glow'); const ring = $('#ring');
  lift.style.opacity = f > .01 ? 1 : 0; glow.style.opacity = f; ring.style.opacity = f;
  if (s.rect) {
    const p = 10 / s.s; const r = s.rect; const lr = 14 / s.s;
    const box = { left: (r.x - p) + 'px', top: (r.y - p) + 'px', width: (r.width + 2 * p) + 'px', height: (r.height + 2 * p) + 'px', borderRadius: lr + 'px', transform: 'scale(' + s.liftS + ')' };
    Object.assign(lift.style, box); Object.assign(glow.style, box);
    const img = $('#shot2'); img.style.left = (-(r.x - p)) + 'px'; img.style.top = (-(r.y - p)) + 'px';
    const t = 3.5 / s.s;
    Object.assign(ring.style, { left: (r.x - p - t) + 'px', top: (r.y - p - t) + 'px', width: (r.width + 2 * p + 2 * t) + 'px', height: (r.height + 2 * p + 2 * t) + 'px', borderRadius: (lr + t) + 'px', padding: t + 'px', transform: 'scale(' + s.liftS + ')',
      background: 'conic-gradient(from ' + (s.T * 140) + 'deg, #9A0F5E, #ff7dbd, #ffe3f1, #d1338a, #9A0F5E, #ff9fd0, #9A0F5E)' });
  }
  const co = $('#callout');
  if (s.call && s.call.key !== callKey) { callKey = s.call.key; co.querySelector('.k').textContent = s.call.kicker; co.querySelector('h3').textContent = s.call.title; co.querySelector('p').textContent = s.call.body; co.querySelector('p').style.display = s.call.body ? 'block' : 'none'; }
  co.style.opacity = s.call ? s.callO : 0;
  if (s.call) { co.style.left = s.call.x + 'px'; co.style.top = s.call.y + 'px'; co.style.transformOrigin = s.call.origin;
    co.style.transform = 'scale(' + (.8 + .2 * s.callP) + ') translateY(' + (1 - s.callP) * 14 + 'px)'; }
  const br = $('#brand'); br.style.opacity = s.chapO;
  const ch = $('#chapters'); ch.style.opacity = s.chapO; ch.style.transform = 'translateX(-50%) translateY(' + (1 - s.chapO) * -24 + 'px)';
  chapterEls.forEach((el, i) => { el.className = i === s.chap ? 'on' : i < s.chap ? 'done' : ''; const bar = el.querySelector('i'); bar.style.transform = 'scaleX(' + (i === s.chap ? s.chapP : 0) + ')'; });
  const sub = $('#sub');
  if (s.sub && s.sub.key !== subKey) { subKey = s.sub.key; subWords = words(sub, s.sub.text); }
  sub.style.opacity = s.sub ? s.sub.o : 0;
  if (s.sub) { sub.style.transform = 'translateX(-50%) translateY(' + (1 - s.sub.p) * 16 + 'px) scale(' + (.94 + .06 * s.sub.p) + ')';
    subWords.forEach((w, i) => { w.className = 'w' + (i === s.sub.now ? ' now' : i < s.sub.now ? ' said' : ''); }); }
  $('#bar').style.transform = 'scaleX(' + s.prog + ')'; $('#bar').style.opacity = s.chapO;

  const sw = $('#sweep'); const swA = $('#sweepA');
  if (s.sweep) {
    if (s.sweep.key !== sweepKey) { sweepKey = s.sweep.key; sw.querySelector('.big').textContent = s.sweep.num; sw.querySelector('.k').textContent = s.sweep.kicker; sweepWords = words(sw.querySelector('h2'), s.sweep.name); }
    band(swA, s.sweep.a0, s.sweep.a1); band(sw, s.sweep.b0, s.sweep.b1);
    sweepWords.forEach((w, i) => { const p = Math.max(0, Math.min(1, (s.sweep.text - i * .12) / .6)); const e = 1 - Math.pow(1 - p, 4); w.style.opacity = e; w.style.transform = 'translateY(' + (1 - e) * 80 + 'px)'; });
    sw.querySelector('.k').style.opacity = Math.min(1, s.sweep.text * 2) * .75; sw.querySelector('.big').style.transform = 'translateX(' + (1 - s.sweep.text) * 160 + 'px)';
  } else { band(swA, 0, 0); band(sw, 0, 0); }

  const rc = $('#recap'); rc.style.opacity = s.recapO; rc.style.display = s.recapO > .002 ? 'grid' : 'none'; rc.style.transform = 'scale(' + (1.06 - .06 * s.recapO) + ')';
  recapItems.forEach((li, i) => { const p = s.ri[i] ?? 0; li.style.opacity = p; li.style.transform = 'translateX(' + (1 - p) * 26 + 'px)'; });
  const nx = rc.querySelector('.next'); nx.style.transform = 'translateY(' + (1 - s.nextP) * 60 + 'px) scale(' + (.92 + .08 * s.nextP) + ')'; nx.style.opacity = s.nextO;
  stepBars.forEach((b, i) => { b.style.transform = 'scaleX(' + (i < s.stepsDone ? 1 : i === s.stepsDone ? s.stepP : 0) + ')'; });
};
</script></body></html>`;
}

async function edit(browser, film, id, locale, lengths) {
  const lesson = LESSONS[id];
  const L = (o) => (o?.[locale] ?? o?.en);
  const last = lesson.beats.length - 1;
  const INTRO = Math.max(6.5, lengths[0].secs + 2.2);
  const filmSecs = (film.end - film.start) / 1000;
  const OUTRO = Math.max(6.5, lengths[last].secs + 2.4);
  const total = INTRO + filmSecs + OUTRO;

  const at = (e) => (e.at - film.start) / 1000;
  const beats = film.events.filter((e) => e.kind === 'beat').map((e) => ({ i: e.i, t: at(e) }));
  const pages = film.events.filter((e) => e.kind === 'page').map(at);
  const sweeps = film.events.filter((e) => e.kind === 'chapter').map((e) => ({ i: e.i, t: at(e) }));
  const spoken = new Map(film.events.filter((e) => e.kind === 'voice').map((e) => [e.i, at(e)]));
  const looks = looksOf(film, filmSecs);
  const cams = cameraOver(looks, pages, filmSecs);
  const chapters = lesson.beats.map((b, i) => ({ i, name: L(b.chapter) })).filter((c) => c.name);
  const chapterOf = (beatIndex) => chapters.reduce((k, c, j) => (c.i <= beatIndex ? j : k), 0);
  const chapterStart = chapters.map((c) => beats.find((b) => b.i === c.i)?.t ?? 0);
  // When each spoken line plays, on the video's clock, and its captions.
  const voiceAt = lesson.beats.map((_, i) => (i === 0 ? 1.0 : i === last ? INTRO + filmSecs + 0.9 : INTRO + (spoken.get(i) ?? 0) + 0.12));
  const captions = lesson.beats.map((b, i) => (b.say ? captionsOf(L(b.say), lengths[i].secs) : null));
  // A page that changes under a sweep needs no sheen of its own.
  const sheens = pages.filter((p) => !sweeps.some((c) => p >= c.t && p <= c.t + 1.4));

  const text = {
    n: lesson.n, of: lesson.of, title: L(lesson.title), subtitle: L(lesson.subtitle), learn: L(lesson.learn), next: L(lesson.next), course: L(COURSE),
    brand: `${L(COURSE)} · ${lesson.n}/${lesson.of}`,
    eyebrow: `Lesson ${lesson.n} of ${lesson.of} · ${lesson.minutes} min`, learnTitle: 'In this lesson', doneTitle: `Lesson ${lesson.n} done`,
    nextKicker: lesson.n < lesson.of ? `Next · Lesson ${lesson.n + 1}` : 'You are ready', nextGo: lesson.n < lesson.of ? 'Watch next' : 'Open Nomi', chapters: chapters.map((c) => c.name),
  };

  const fonts = path.join(ROOT, 'assets', 'fonts');
  const context = await browser.newContext({ viewport: STAGE, deviceScaleFactor: 1 });
  await signedIn(context);
  await context.route(`${BASE}/__help/**`, async (route) => {
    const u = new URL(route.request().url());
    if (u.pathname === '/__help/stage') return route.fulfill({ contentType: 'text/html; charset=utf-8', body: stageHtml(locale, film, text) });
    if (u.pathname.startsWith('/__help/font/')) return route.fulfill({ contentType: 'font/woff2', body: await readFile(path.join(fonts, path.basename(u.pathname))) });
    if (u.pathname.startsWith('/__help/frame/')) return route.fulfill({ contentType: 'image/jpeg', headers: { 'cache-control': 'max-age=600' }, body: film.frames[Number(path.basename(u.pathname))].data });
    return route.fulfill({ status: 404, body: '' });
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/__help/stage`);
  await page.evaluate(() => document.fonts.ready);

  const silent = path.join(OUT, `.${id}.${locale}.video.mp4`);
  const only = opt('stills');   // --stills 3,12.5,40: those moments as pictures, no film
  const ff = only ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-tune', 'animation', '-pix_fmt', 'yuv420p', silent]);
  let ffErr = ''; ff?.stderr.on('data', (d) => { ffErr += d; });
  const done = ff ? new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg: ${ffErr}`))))) : null;
  // `--stills auto`: the title, each sweep, each part pointed at, each press and the recap.
  const moments = only === 'auto'
    ? [3, INTRO + 0.2, ...sweeps.flatMap((c) => [INTRO + c.t + 0.3, INTRO + c.t + 0.8, INTRO + c.t + 1.5]), ...looks.map((l) => INTRO + l.t + (l.press ? 0.2 : Math.min(1.1, (l.end - l.t) * 0.7))), ...sheens.map((p) => INTRO + p + 0.25), INTRO + filmSecs + 4.5]
    : only ? only.split(',').map(Number) : null;
  const wanted = moments ? moments.map((x) => Math.round(x * FPS)) : null;

  let frameAt = 0; let shown = -1; let poster = null;
  for (let f = 0; f < Math.round(total * FPS); f++) {
    if (wanted && !wanted.includes(f)) continue;
    const T = f / FPS;
    const tm = T - INTRO;
    const filmMs = film.start + clamp(tm, 0, filmSecs) * 1000;
    if (wanted) frameAt = 0;
    while (frameAt + 1 < film.frames.length && film.frames[frameAt + 1].at <= filmMs) frameAt++;
    if (frameAt !== shown) {
      await page.evaluate((src) => Promise.all(['shot', 'shot2'].map((q) => new Promise((r) => { const img = document.getElementById(q); img.onload = () => r(); img.onerror = () => r(); img.src = src; }))), `${BASE}/__help/frame/${frameAt}`);
      shown = frameAt;
    }
    const leave = easeInOut((T - (INTRO - 0.95)) / 0.8);
    const rise = easeOut((T - (INTRO - 0.85)) / 1.35);
    const fall = easeInOut((T - (INTRO + filmSecs - 0.25)) / 0.8);
    const cam = cams[clamp(Math.round(tm * FPS), 0, cams.length - 1)];

    // The part in the light now: its box (gliding in from the last one), how far it is lifted, its callout.
    const cur = looks.find((l) => tm >= l.t && tm < l.end) ?? null;
    let focus = 0; let rect = null; let liftS = 1; let call = null; let callO = 0; let callP = 0;
    if (cur) {
      const glide = cur.from ? easeInOut((tm - cur.t) / (cur.press ? 0.22 : 0.5)) : 1;
      const b0 = cur.from?.box ?? cur.box;
      rect = { x: mix(b0.x, cur.box.x, glide), y: mix(b0.y, cur.box.y, glide), width: mix(b0.width, cur.box.width, glide), height: mix(b0.height, cur.box.height, glide) };
      const arrive = cur.from ? 1 : easeOut((tm - cur.t) / 0.5);
      const go = cur.on ? 1 : 1 - easeInOut((tm - (cur.end - 0.24)) / 0.24);
      focus = Math.min(arrive, go);
      liftS = 1 + 0.034 * (cur.from ? 1 : easeBack((tm - cur.t) / 0.55)) * go;
      if (cur.press) liftS = 1.034 - 0.075 * Math.sin(c01((tm - cur.t) / 0.43) * Math.PI);
      if (cur.callout) {
        const s = cam.s; const bx = cam.x + rect.x * s; const by = cam.y + rect.y * s; const bw = rect.width * s; const bh = rect.height * s;
        const cw = 420; const chH = cur.callout.length > 1 ? 186 : 128; const gap = 44;
        let side = 1; let cx = bx + bw + gap;
        if (cx + cw > STAGE.width - 40) { side = -1; cx = bx - gap - cw; }
        if (cx < 40) side = 0;
        let cy; let origin;
        if (side === 0) {
          cx = clamp(bx + bw / 2 - cw / 2, 40, STAGE.width - 40 - cw);
          const below = by + bh + gap + chH < STAGE.height - 150;
          cy = below ? by + bh + gap : Math.max(104, by - gap - chH);
          // No room above or below either: the callout sits on the part's lower right corner, inside it.
          if (!below && cy + chH > by - 4) { cx = clamp(bx + bw - cw - 28, 40, STAGE.width - 40 - cw); cy = clamp(by + bh - chH - 28, 104, STAGE.height - 170 - chH); }
          origin = below ? '50% 0' : '50% 100%';
        } else { cy = clamp(by + bh / 2 - chH / 2, 104, STAGE.height - 170 - chH); origin = side === 1 ? '0 50%' : '100% 50%'; }
        const beatOfLook = beats.filter((b) => b.t <= cur.t + 0.01).pop();
        call = { key: `${cur.t}`, kicker: chapters[chapterOf(beatOfLook?.i ?? 1)]?.name ?? '', title: cur.callout[0], body: cur.callout.slice(1).join(' '), x: cx, y: cy, origin };
        const out = 1 - easeIn((tm - (cur.end - 0.22)) / 0.2);
        callP = easeBack((tm - cur.t - 0.16) / 0.5);
        callO = c01((tm - cur.t - 0.16) / 0.18) * out;
      }
    }
    // A change of page inside a chapter: a sheen crosses the window as it settles.
    let sheen = 0; let pop = 0;
    for (const p of sheens) { const d = tm - p; if (d > -0.1 && d < 0.6) { sheen = c01((d + 0.02) / 0.55); pop = Math.sin(c01((d + 0.1) / 0.6) * Math.PI); } }
    // A new chapter: two bands cross the picture, the second carrying the chapter's number and name.
    let sweep = null;
    for (const c of sweeps) {
      const d = tm - c.t;
      if (d < -0.02 || d > 1.75) continue;
      const cover = (x) => -16 + easeInOut(x) * 148;
      const j = chapterOf(c.i);
      sweep = { key: `${c.i}`, num: String(j + 1).padStart(2, '0'), kicker: `Part ${j + 1} of ${chapters.length}`, name: chapters[j].name,
        a0: cover((d - 1.12) / 0.5), a1: cover(d / 0.5), b0: cover((d - 1.2) / 0.5), b1: cover((d - 0.09) / 0.5), text: c01((d - 0.22) / 0.75) };
    }
    const tilt = (1 - focus) * c01((1.02 - cam.s) / 0.22) * (1 - fall);
    const beatNow = beats.filter((b) => b.t <= tm).pop();
    const chap = beatNow ? chapterOf(beatNow.i) : 0;
    const chapEnd = chapterStart[chap + 1] ?? filmSecs;
    const chapP = clamp((tm - chapterStart[chap]) / Math.max(0.1, chapEnd - chapterStart[chap]), 0, 1);
    let sub = null;
    for (let i = 0; i <= last; i++) {
      if (!captions[i]) continue;
      const t = T - voiceAt[i];
      if (t < -0.15 || t > lengths[i].secs + 0.45) continue;
      const groups = captions[i];
      let g = groups.findIndex((gr) => t < gr.words[gr.words.length - 1].b);
      if (g < 0) g = groups.length - 1;
      const gr = groups[g]; const a = g === 0 ? -0.15 : gr.words[0].a; const b = g === groups.length - 1 ? lengths[i].secs + 0.45 : gr.words[gr.words.length - 1].b;
      let now = gr.words.findIndex((w) => t < w.b); if (now < 0) now = gr.words.length;
      sub = { key: `${i}:${gr.key}`, text: gr.words.map((w) => w.w).join(' '), now, p: easeBack((t - a) / 0.3), o: Math.min(c01((t - a) / 0.12), g === groups.length - 1 ? c01((b - t) / 0.25) : 1) };
    }
    const outroT = T - (INTRO + filmSecs);
    const during = c01(Math.min((tm - 0.2) / 0.5, (filmSecs - 0.1 - tm) / 0.4));
    await page.evaluate((s) => window.paint(s), {
      T, dark: Math.max(1 - leave, fall), leave,
      titleO: 1 - leave, eyebrow: easeOut((T - 0.2) / 0.6), markP: easeBack((T - 0.1) / 0.7), subO: easeOut((T - 1.2) / 0.7), bigO: easeOut((T - 0.1) / 1.4),
      tw: Array.from({ length: 40 }, (_, i) => easeOut((T - 0.4 - i * 0.12) / 0.75)),
      learnO: easeOut((T - 1.5) / 0.6), learnP: easeBack((T - 1.5) / 0.9),
      li: text.learn.map((_, i) => easeOut((T - 2.1 - i * ((INTRO - 3.9) / Math.max(1, text.learn.length))) / 0.5)),
      winO: Math.min(c01((T - (INTRO - 0.85)) / 0.35), 1 - fall),
      x: cam.x + Math.sin(T * 0.5) * 5 * tilt, y: cam.y + (1 - rise) * 300 + fall * 120 + Math.cos(T * 0.4) * 4 * tilt,
      s: cam.s * (0.86 + 0.14 * rise) * (1 - 0.08 * fall) * (1 - 0.016 * pop), blur: (1 - rise) * 12 + fall * 12 + pop * 1.6,
      ry: -5.5 * tilt - (1 - rise) * 10, rx: 2.2 * tilt + (1 - rise) * 14,
      focus, rect, liftS, call, callO, callP, sheen,
      chapO: during, chap, chapP, prog: c01(T / total),
      sub, sweep,
      recapO: easeOut((outroT - 0.15) / 0.8),
      ri: text.learn.map((_, i) => easeOut((outroT - 0.7 - i * 0.22) / 0.45)),
      nextO: c01((outroT - 1.5) / 0.3), nextP: easeBack((outroT - 1.5) / 0.8),
      stepsDone: lesson.n - 1, stepP: easeInOut((outroT - 2.0) / 1.0),
    });
    const jpg = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (wanted) { await writeFile(path.join(OUT, `still-${id}-${String(f).padStart(5, '0')}.jpg`), jpg); continue; }
    if (!poster && T > INTRO - 1.5) poster = jpg;
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  await context.close();
  if (wanted) return { total, voiced: 0 };
  ff.stdin.end();
  await done;
  await writeFile(path.join(OUT, `${id}.${locale}.jpg`), poster);

  // The sound: each line at its moment, and a soft whoosh under each sweep.
  const file = path.join(OUT, `${id}.${locale}.mp4`);
  const voiced = lengths.map((l, i) => ({ ...l, at: voiceAt[i] })).filter((l) => l.file);
  const whoosh = [INTRO - 0.95, ...sweeps.map((c) => INTRO + c.t - 0.05), INTRO + filmSecs - 0.3];
  const args = ['-y', '-loglevel', 'error', '-i', silent];
  if (voiced.length) {
    voiced.forEach((v) => args.push('-i', v.file));
    args.push('-f', 'lavfi', '-i', 'anoisesrc=d=0.95:c=pink:r=44100:a=0.7,highpass=f=350,lowpass=f=3800,afade=t=in:d=0.4:curve=qsin,afade=t=out:st=0.4:d=0.55,volume=0.16');
    const ms = (t) => Math.round(Math.max(0, t) * 1000);
    const parts = voiced.map((v, k) => `[${k + 1}:a]adelay=${ms(v.at)}|${ms(v.at)}[a${k}]`);
    parts.push(`[${voiced.length + 1}:a]asplit=${whoosh.length}${whoosh.map((_, k) => `[n${k}]`).join('')}`);
    whoosh.forEach((t, k) => parts.push(`[n${k}]adelay=${ms(t)}|${ms(t)}[w${k}]`));
    const all = [...voiced.map((_, k) => `[a${k}]`), ...whoosh.map((_, k) => `[w${k}]`)];
    args.push('-filter_complex', `${parts.join(';')};${all.join('')}amix=inputs=${all.length}:normalize=0,apad[a]`,
      '-map', '0:v', '-map', '[a]', '-shortest', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '112k');
  } else args.push('-c', 'copy');
  args.push('-movflags', '+faststart', file);
  const r = spawnSync('ffmpeg', args);
  if (r.status !== 0) throw new Error(`ffmpeg could not lay the sound: ${r.stderr}`);
  spawnSync('rm', ['-f', silent]);
  return { total, voiced: voiced.length };
}

const ids = (opt('lessons') ?? Object.keys(LESSONS).join(',')).split(',');
await mkdir(OUT, { recursive: true });
if (DRY) await mkdir(DRY, { recursive: true });
const browser = await chromium.launch();
try {
  for (const locale of LOCALES) {
    for (const id of ids) {
      const lengths = await lineLengths(id, locale);
      const film = await record(browser, id, locale, lengths);
      if (DRY) { console.log(`${id}.${locale}: walked, ${film.events.filter((e) => e.kind === 'look').length} parts`); continue; }
      const { total, voiced } = await edit(browser, film, id, locale, lengths);
      console.log(`${id}.${locale}: ${total.toFixed(1)} s, ${voiced ? `${voiced} spoken lines` : 'no voice yet (lines timed from their words)'}`);
    }
  }
} finally { await browser.close(); }
