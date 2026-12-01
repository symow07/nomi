#!/usr/bin/env node
/**
 * The jury-fix run's measuring crawl (nomi-master-prompt v3.4, §0.5 "before" and L4 "after").
 *
 *   node tools/jury-crawl.mjs --base http://127.0.0.1:8787 --cookies <curl cookie jar> --out <folder>
 *
 * Read only: GET requests to a LOCAL instance signed in as an owner (smoke.sh + tools/seed-usability.mjs). It never
 * follows a link that signs out, downloads or exports. It walks every /app page reachable from /app (up to --max), and
 * writes `<out>/pages.json` (one record per page) and `<out>/numbers.json` + `<out>/numbers.md` (the §9 table):
 *
 *   - Settings (every page under /app/settings): pages, inputs, words, forms, Save buttons, instant switches, phone
 *     screens at 390×844, and the entries of the Settings menu;
 *   - pages that show a readiness count ("3 of 5", "5 things to do");
 *   - places named in copy that do not exist (the retired names below);
 *   - in-app links that redirect;
 *   - sidebar labels that differ from the h1 of the page they open;
 *   - English strings on owner pages in zh, ar, es and fr (a text of 3+ words that is exactly the English page's text).
 */
import { chromium } from 'playwright';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const BASE = arg('base', 'http://127.0.0.1:8787');
const JAR = arg('cookies');
const OUT = arg('out', 'jury-crawl');
const MAX = Number(arg('max', '400'));
if (!JAR) { console.error('--cookies <curl cookie jar> is required'); process.exit(2); }
mkdirSync(OUT, { recursive: true });

// Places the copy once named that no longer exist (IA-1, SELLER-1). A3 keeps the live list; this is the baseline's.
const RETIRED = ['My business', 'Who works here', 'Your data', "the advisor's page", 'Open Settings, then Setup', 'in Setup'];
const SKIP = /logout|log-out|sign-?out|export|download|\.csv|\.pdf|\.xlsx|\/print|\/live|\/assets\/|\/sw\.js|\/preview$/i;

const cookies = readFileSync(JAR, 'utf8').split('\n').filter((l) => l.trim() && (!l.startsWith('#') || l.startsWith('#HttpOnly_')))
  .map((l) => { const [d, , path, secure, exp, name, value] = l.replace(/^#HttpOnly_/, '').split('\t');
    return { name, value, domain: d, path, secure: secure === 'TRUE', httpOnly: l.startsWith('#HttpOnly_'), expires: Number(exp) || -1 }; });

const browser = await chromium.launch();
const ctxFor = async (vp, locale) => {
  const c = await browser.newContext({ viewport: vp, deviceScaleFactor: 1 });
  await c.addCookies([...cookies, ...(locale ? [{ name: 'yf_locale', value: locale, domain: new URL(BASE).hostname, path: '/' }] : [])]);
  return c;
};
const norm = (href) => { try { const u = new URL(href, BASE); if (u.origin !== new URL(BASE).origin) return null;
  if (!u.pathname.startsWith('/app')) return null; u.hash = ''; return u.pathname + u.search; } catch { return null; } };

const measure = () => {
  const main = document.querySelector('main') ?? document.body;
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && (r.width > 0 || r.height > 0 || el.closest('details')); };
  const text = (main.innerText || '').trim();
  const inputs = [...main.querySelectorAll('input,select,textarea')].filter((e) => !['hidden', 'submit', 'button', 'reset'].includes(e.type));
  const buttons = [...main.querySelectorAll('button,input[type=submit]')];
  const label = (b) => (b.innerText || b.value || '').trim();
  const nav = [...document.querySelectorAll('nav a[href^="/app"], aside a[href^="/app"]')]
    .filter((a) => a.closest('aside, nav.section, .section-nav, .sb, [class*="sidebar"], [class*="sections"]'))
    .map((a) => ({ label: (a.innerText || '').trim().replace(/\s+\d+$/, ''), href: a.getAttribute('href') }));
  const texts = []; const w = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.textContent.replace(/\s+/g, ' ').trim(); if (t) texts.push(t); }
  return {
    h1: (document.querySelector('h1')?.innerText || '').trim(),
    words: text ? text.split(/\s+/).length : 0,
    inputs: inputs.length,
    switches: inputs.filter((e) => e.type === 'checkbox' && (e.getAttribute('role') === 'switch' || e.closest('[data-instant],[data-autosubmit],.switch,.toggle'))).length,
    forms: main.querySelectorAll('form').length,
    saves: buttons.filter((b) => /^(save|save changes|save and continue)\b/i.test(label(b))).length,
    links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
    nav, texts,
    counters: (text.match(/\b\d+ of \d+\b|\b\d+ (things|steps?) (to do|left)\b|\bnot yet: \d+/gi) || []).slice(0, 10),
    height: document.documentElement.scrollHeight,
  };
};

// 1 · walk every /app page from /app, desktop, English.
const desk = await ctxFor({ width: 1440, height: 900 }, 'en');
const p = await desk.newPage();
const pages = new Map(); const queue = ['/app', '/app/settings']; const seen = new Set(queue);
while (queue.length && pages.size < MAX) {
  const path = queue.shift();
  const res = await p.goto(BASE + path, { waitUntil: 'domcontentloaded' }).catch(() => null);
  const status = res?.status() ?? 0; const final = new URL(p.url()).pathname + new URL(p.url()).search;
  if (status !== 200 || final !== path) { pages.set(path, { path, status, final }); continue; }
  const m = await p.evaluate(measure);
  pages.set(path, { path, status, ...m });
  for (const h of m.links) { const n = norm(h); if (n && !SKIP.test(n) && !seen.has(n) && (n.match(/\?/g) || []).length <= 1 && n.length < 160) { seen.add(n); queue.push(n); } }
}
const ok = [...pages.values()].filter((r) => r.status === 200 && r.final === undefined);

// 2 · Settings pages at phone width.
const phone = await ctxFor({ width: 390, height: 844 }, 'en'); const pp = await phone.newPage();
const settings = ok.filter((r) => r.path.split('?')[0].startsWith('/app/settings') && !r.path.includes('?'));
for (const r of settings) { await pp.goto(BASE + r.path, { waitUntil: 'domcontentloaded' }); r.phoneScreens = Math.round(await pp.evaluate(() => document.documentElement.scrollHeight) / 844 * 10) / 10; }

// 3 · links that redirect (every in-app href seen on any page).
const allLinks = new Set(); for (const r of ok) for (const h of r.links) { const n = norm(h); if (n && !SKIP.test(n)) allLinks.add(n); }
const redirects = [];
for (const l of allLinks) {
  const r = await fetch(BASE + l, { redirect: 'manual', headers: { cookie: cookies.map((c) => `${c.name}=${c.value}`).join('; ') } }).catch(() => null);
  if (r && r.status >= 300 && r.status < 400) redirects.push({ link: l, to: r.headers.get('location') });
}

// 4 · sidebar labels against the h1 they open.
const h1Of = new Map(ok.map((r) => [r.path, r.h1]));
const mismatch = new Map();
for (const r of ok) for (const n of r.nav) { const k = norm(n.href); const h = k && h1Of.get(k); if (h && n.label && n.label.toLowerCase() !== h.toLowerCase()) mismatch.set(`${n.label} → ${h}`, k); }

// 5 · English left on non-English pages (the owner pages, same list).
const english = {}; const sample = ok.filter((r) => !r.path.includes('?'));
for (const loc of ['zh', 'ar', 'es', 'fr']) {
  const c = await ctxFor({ width: 1440, height: 900 }, loc); const lp = await c.newPage(); let n = 0; const where = {};
  for (const r of sample) {
    await lp.goto(BASE + r.path, { waitUntil: 'domcontentloaded' });
    const en = new Set(r.texts.filter((t) => t.split(' ').length >= 3 && /[a-z]{3}/.test(t)));
    const got = (await lp.evaluate(measure)).texts.filter((t) => en.has(t));
    if (got.length) { n += got.length; where[r.path] = got.length; }
  }
  english[loc] = { strings: n, pages: Object.keys(where).length, top: Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 10) };
  await c.close();
}

// 6 · retired place names, readiness counters.
const retired = ok.flatMap((r) => RETIRED.filter((x) => r.texts.join(' ').includes(x)).map((x) => ({ path: r.path, name: x })));
const counters = ok.filter((r) => r.counters.length && !r.path.includes('?')).map((r) => ({ path: r.path, counters: r.counters }));
const menu = (ok.find((r) => r.path === '/app/settings')?.nav ?? []).filter((n) => norm(n.href)?.startsWith('/app/settings'));
const sum = (k) => settings.reduce((a, r) => a + (r[k] || 0), 0);
const numbers = {
  crawled: pages.size, pagesOk: ok.length,
  settings: { pages: settings.length, menuEntries: new Set(menu.map((n) => n.href)).size, inputs: sum('inputs'), words: sum('words'), forms: sum('forms'), saves: sum('saves'), switches: sum('switches'), phoneScreens: Math.round(sum('phoneScreens')), longerThanThreeScreens: settings.filter((r) => r.phoneScreens > 3).length },
  readinessPages: counters.length, retiredPlaceMentions: retired.length, redirectingLinks: redirects.length, sidebarMismatches: mismatch.size,
  englishOnNonEnglish: Object.fromEntries(Object.entries(english).map(([k, v]) => [k, { strings: v.strings, pages: v.pages }])),
};
writeFileSync(`${OUT}/pages.json`, JSON.stringify([...pages.values()].map(({ texts, links, ...r }) => r), null, 1));
writeFileSync(`${OUT}/numbers.json`, JSON.stringify({ numbers, counters, retired, redirects, mismatch: [...mismatch.keys()], english, settings: settings.map(({ texts, links, nav, ...r }) => r) }, null, 1));
console.log(JSON.stringify(numbers, null, 1));
await browser.close();
