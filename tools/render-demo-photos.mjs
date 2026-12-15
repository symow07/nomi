#!/usr/bin/env node
/**
 * Draw the beauty demo's product photos (tests/shops/photos/*.jpg) — studio shots of a made-up brand, drawn, never
 * downloaded: no photographer's picture and no real brand's packaging is in the repository.
 *
 *   node tools/render-demo-photos.mjs            # writes tests/shops/photos/<sku>.jpg, 800 × 800
 *
 * Run it only when a product or its look changes; the pictures are committed, so the seed needs no browser. Each
 * picture is one SVG (a soft backdrop, a floor shadow, the pack in the product's own colour, a small label) rendered
 * by the pre-installed Chromium. The products and their colours come from tests/shops/beauty.ts (BEAUTY_PRODUCTS).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'tests', 'shops', 'photos');
mkdirSync(out, { recursive: true });

const products = JSON.parse(execFileSync('npx', ['-y', 'tsx', '-e', `
  import { BEAUTY_PRODUCTS } from '${root}/tests/shops/beauty.ts';
  console.log(JSON.stringify(BEAUTY_PRODUCTS.map((p) => ({ sku: p.sku, label: p.label, look: p.look }))));
`], { encoding: 'utf8', cwd: root }));

const W = 800;
const shade = (hex, f) => {            // f < 0 darker, f > 0 lighter
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('')}`;
};

const defs = (c, bg) => `
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${shade(bg, 0.55)}"/><stop offset="1" stop-color="${bg}"/></radialGradient>
    <linearGradient id="body" x1="0" x2="1"><stop offset="0" stop-color="${shade(c, -0.28)}"/><stop offset="0.28" stop-color="${shade(c, 0.12)}"/>
      <stop offset="0.42" stop-color="${shade(c, 0.32)}"/><stop offset="0.6" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.35)}"/></linearGradient>
    <linearGradient id="cap" x1="0" x2="1"><stop offset="0" stop-color="#2b2623"/><stop offset="0.35" stop-color="#5a524c"/><stop offset="0.5" stop-color="#7a716a"/><stop offset="1" stop-color="#1e1a18"/></linearGradient>
    <linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#8a6a3a"/><stop offset="0.35" stop-color="#e3c48a"/><stop offset="0.5" stop-color="#fff1cf"/><stop offset="0.7" stop-color="#c9a265"/><stop offset="1" stop-color="#6e5228"/></linearGradient>
    <linearGradient id="glass" x1="0" x2="1"><stop offset="0" stop-color="${shade(c, -0.2)}" stop-opacity="0.95"/><stop offset="0.3" stop-color="${shade(c, 0.25)}" stop-opacity="0.85"/>
      <stop offset="0.45" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="0.6" stop-color="${c}" stop-opacity="0.9"/><stop offset="1" stop-color="${shade(c, -0.3)}" stop-opacity="0.95"/></linearGradient>
    <radialGradient id="shadow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000" stop-opacity="0.28"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="1.2"/></filter>
  </defs>
  <rect width="${W}" height="${W}" fill="url(#bg)"/>
  <rect y="560" width="${W}" height="240" fill="${shade(bg, -0.06)}" opacity="0.55"/>`;

const label = (x, y, text, size = 15, fill = '#2b2623') =>
  `<text x="${x}" y="${y}" font-family="Georgia, 'Times New Roman', serif" font-size="${size}" letter-spacing="4" text-anchor="middle" fill="${fill}">${text}</text>`;
const small = (x, y, text, fill = '#2b2623') =>
  `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="11" letter-spacing="1.5" text-anchor="middle" fill="${fill}" opacity="0.8">${text}</text>`;
const floor = (cx, w) => `<ellipse cx="${cx}" cy="612" rx="${w}" ry="22" fill="url(#shadow)"/>`;

const SHAPES = {
  // A squeeze tube standing on its cap.
  tube: (p) => `${floor(400, 120)}
    <rect x="345" y="520" width="110" height="88" rx="10" fill="url(#cap)"/>
    <path d="M330 170 L470 170 L462 520 L338 520 Z" fill="url(#body)"/>
    <rect x="328" y="160" width="144" height="16" rx="3" fill="${shade(p.look.color, -0.15)}"/>
    ${label(400, 330, 'VERBENA', 17)}${small(400, 356, p.label.toUpperCase())}${small(400, 470, p.look.note ?? '')}`,
  // A lipstick: gold base, the bullet in its shade, the cap beside it.
  lipstick: (p) => `${floor(380, 150)}
    <rect x="300" y="380" width="90" height="228" rx="6" fill="url(#cap)"/>
    <rect x="300" y="380" width="90" height="16" fill="url(#gold)"/>
    <rect x="312" y="300" width="66" height="84" fill="url(#gold)"/>
    <path d="M318 300 L318 210 Q318 182 345 170 L372 162 L372 300 Z" fill="url(#body)"/>
    <rect x="420" y="430" width="90" height="178" rx="6" fill="url(#cap)" transform="rotate(8 465 520)"/>
    ${label(345, 520, 'V', 22, '#e3c48a')}`,
  // A glass dropper bottle with a black bulb.
  dropper: (p) => `${floor(400, 125)}
    <rect x="330" y="330" width="140" height="278" rx="22" fill="url(#glass)"/>
    <rect x="352" y="350" width="10" height="230" rx="5" fill="#fff" opacity="0.45" filter="url(#soft)"/>
    <rect x="365" y="290" width="70" height="46" rx="6" fill="url(#gold)"/>
    <path d="M372 290 L372 220 Q372 186 400 186 Q428 186 428 220 L428 290 Z" fill="url(#cap)"/>
    <rect x="345" y="430" width="110" height="96" rx="4" fill="#fbf7f2" opacity="0.92"/>
    ${label(400, 466, 'VERBENA', 14)}${small(400, 490, p.label.toUpperCase())}${small(400, 510, p.look.note ?? '')}`,
  // A squat jar with a wide lid.
  jar: (p) => `${floor(400, 175)}
    <rect x="250" y="470" width="300" height="138" rx="26" fill="url(#body)"/>
    <rect x="240" y="400" width="320" height="82" rx="14" fill="url(#gold)"/>
    <rect x="240" y="470" width="320" height="10" fill="#000" opacity="0.12"/>
    ${label(400, 545, 'VERBENA', 18)}${small(400, 570, p.label.toUpperCase())}`,
  // A pump bottle.
  pump: (p) => `${floor(400, 120)}
    <rect x="335" y="290" width="130" height="318" rx="30" fill="url(#body)"/>
    <rect x="372" y="250" width="56" height="46" rx="6" fill="url(#cap)"/>
    <rect x="388" y="200" width="24" height="54" fill="url(#cap)"/>
    <path d="M388 200 L388 186 L470 186 L470 202 L412 202 L412 200 Z" fill="url(#cap)"/>
    ${label(400, 430, 'VERBENA', 16)}${small(400, 456, p.label.toUpperCase())}${small(400, 560, p.look.note ?? '')}`,
  // A slim wand tube (mascara, lip oil, brow gel): the tube and its wand lying beside it.
  wand: (p) => `${floor(400, 150)}
    <rect x="340" y="230" width="60" height="378" rx="12" fill="url(#${p.look.clear ? 'glass' : 'body'})"/>
    <rect x="340" y="150" width="60" height="96" rx="10" fill="url(#cap)"/>
    <g transform="rotate(-14 470 420)">
      <rect x="452" y="240" width="38" height="96" rx="8" fill="url(#cap)"/>
      <rect x="467" y="336" width="8" height="190" fill="#6d6560"/>
      <rect x="459" y="470" width="24" height="70" rx="10" fill="${p.look.brush ?? shade(p.look.color, -0.2)}"/>
    </g>
    ${label(370, 430, 'V', 18, p.look.clear ? '#2b2623' : '#fbf7f2')}`,
  // A blush stick: a tall cap off, the colour showing.
  stick: (p) => `${floor(390, 140)}
    <rect x="320" y="330" width="96" height="278" rx="16" fill="url(#cap)"/>
    <rect x="330" y="250" width="76" height="90" rx="30" fill="url(#body)"/>
    <rect x="438" y="390" width="96" height="218" rx="16" fill="url(#cap)" transform="rotate(6 486 500)"/>
    ${label(368, 480, 'VERBENA', 13, '#e3c48a')}`,
  // The set: a tube, a dropper and a jar, smaller, together on a card.
  set: (p) => `${floor(400, 230)}
    <rect x="190" y="560" width="420" height="48" rx="6" fill="#fbf7f2"/>
    <g transform="translate(-150 70) scale(0.82)">${SHAPES.tube({ ...p, label: 'Cleanser', look: { ...p.look, color: '#e9e2d6', note: '150 ML' } })}</g>
    <g transform="translate(-20 30) scale(0.82)">${SHAPES.dropper({ ...p, label: 'Serum', look: { ...p.look, color: '#d8b48a', note: '30 ML' } })}</g>
    <g transform="translate(250 180) scale(0.62)">${SHAPES.jar({ ...p, label: 'Moisturiser', look: { ...p.look, color: '#f3ede4' } })}</g>
    ${label(400, 592, 'VERBENA · THE ROUTINE', 14)}`,
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: W }, deviceScaleFactor: 1 });
for (const p of products) {
  const shape = SHAPES[p.look.shape];
  if (!shape) throw new Error(`${p.sku}: no shape '${p.look.shape}'`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}">${defs(p.look.color, p.look.backdrop)}${shape(p)}</svg>`;
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 82, clip: { x: 0, y: 0, width: W, height: W } });
  writeFileSync(join(out, `${p.sku}.jpg`), jpg);
  console.log(`${p.sku}.jpg ${(jpg.length / 1024).toFixed(0)} KB`);
}
await browser.close();
