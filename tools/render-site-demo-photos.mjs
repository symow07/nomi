#!/usr/bin/env node
/**
 * Draw Halden Studio's product photos (tools/site-demo-photos/<sku>.jpg): flat-lay studio shots of an invented
 * clothing brand, drawn, never downloaded, so no photographer's picture and no real brand is in the repository
 * (rule 171: the site's app pictures show a busy shop, with pictures of its products).
 *
 *   node tools/render-site-demo-photos.mjs       # 800 × 800 each, by the pre-installed Chromium
 *
 * Run it only when a product or its look changes; the pictures are committed. The products and their colours come
 * from tools/site-demo.ts (SITE_DEMO_PRODUCTS).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'tools', 'site-demo-photos');
mkdirSync(out, { recursive: true });

const products = JSON.parse(execFileSync('npx', ['-y', 'tsx', '-e', `
  import { SITE_DEMO_PRODUCTS } from '${root}/tools/site-demo.ts';
  console.log(JSON.stringify(SITE_DEMO_PRODUCTS.map((p) => ({ sku: p.sku, look: p.look }))));
`], { encoding: 'utf8', cwd: root }));

const W = 800;
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => ch(v).toString(16).padStart(2, '0')).join('')}`;
};

const defs = (c, bg) => `
  <defs>
    <radialGradient id="bg" cx="45%" cy="35%" r="80%"><stop offset="0" stop-color="${shade(bg, 0.5)}"/><stop offset="1" stop-color="${bg}"/></radialGradient>
    <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c, 0.16)}"/><stop offset="0.5" stop-color="${c}"/><stop offset="1" stop-color="${shade(c, -0.18)}"/></linearGradient>
    <linearGradient id="fold" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="0.5" stop-color="#000" stop-opacity="0.13"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none"/><path d="M0 3h6M3 0v6" stroke="#000" stroke-opacity="0.04" stroke-width="1"/></pattern>
    <pattern id="rib" width="9" height="10" patternUnits="userSpaceOnUse"><path d="M4.5 0v10" stroke="#000" stroke-opacity="0.12" stroke-width="2"/></pattern>
    <filter id="drop" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="14"/><feOffset dx="8" dy="16"/><feComponentTransfer><feFuncA type="linear" slope="0.22"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="${W}" height="${W}" fill="url(#bg)"/>
  <rect width="${W}" height="${W}" fill="url(#weave)"/>`;

// Every garment: its outline filled with the cloth, then the weave, a sheen, and its own seams and details.
const body = (d) => `<path d="${d}" fill="url(#cloth)"/><path d="${d}" fill="url(#weave)"/><path d="${d}" fill="url(#sheen)"/>`;
const seam = (d, c, o = 0.35) => `<path d="${d}" fill="none" stroke="${shade(c, -0.35)}" stroke-opacity="${o}" stroke-width="2" stroke-dasharray="5 5"/>`;
const line = (d, c, o = 0.25, w = 2.5) => `<path d="${d}" fill="none" stroke="${shade(c, -0.4)}" stroke-opacity="${o}" stroke-width="${w}" stroke-linecap="round"/>`;
const button = (x, y, c) => `<circle cx="${x}" cy="${y}" r="7" fill="${c}"/><circle cx="${x - 2}" cy="${y - 2}" r="2" fill="#fff" opacity="0.5"/>`;
const label = (x, y) => `<rect x="${x - 22}" y="${y}" width="44" height="16" rx="2" fill="#f7f2ea"/><text x="${x}" y="${y + 11.5}" font-family="Georgia, serif" font-size="9" letter-spacing="1.5" text-anchor="middle" fill="#3a332c">HALDEN</text>`;

const SHAPES = {
  shirt: (c) => `<g filter="url(#drop)">
    ${body('M300 190 L360 170 Q400 196 440 170 L500 190 L610 260 L578 360 L520 330 L520 640 Q400 656 280 640 L280 330 L222 360 L190 260 Z')}
    ${line('M400 196 L400 640', c, 0.3, 2)}
    ${body('M360 170 L400 214 L440 170 L452 186 L404 236 L400 230 L396 236 L348 186 Z')}
    ${[260, 330, 400, 470, 540, 605].map((y) => button(413, y, shade(c, 0.4))).join('')}
    ${seam('M300 190 Q290 260 280 330', c)}${seam('M500 190 Q510 260 520 330', c)}
    ${line('M330 420 Q360 470 340 560', c, 0.12, 14)}${line('M470 400 Q450 480 468 590', c, 0.1, 18)}
    ${label(400, 182)}</g>`,
  trousers: (c) => `<g filter="url(#drop)">
    ${body('M285 150 L515 150 L530 210 L600 660 L430 668 L400 300 L370 668 L200 660 L270 210 Z')}
    ${body('M285 150 L515 150 L517 186 L283 186 Z')}
    ${line('M400 186 L400 300', c, 0.35, 2)}${line('M340 230 L280 640', c, 0.14, 10)}${line('M462 230 L520 640', c, 0.14, 10)}
    ${seam('M300 196 Q330 230 370 228', c)}${seam('M500 196 Q470 230 430 228', c)}
    ${[320, 360, 440, 480].map((x) => `<rect x="${x}" y="146" width="10" height="46" rx="2" fill="${shade(c, -0.12)}"/>`).join('')}
    ${label(400, 160)}</g>`,
  dress: (c) => `<g filter="url(#drop)">
    ${body('M330 150 L372 140 Q400 230 428 140 L470 150 L540 200 L520 270 L486 250 L500 380 L600 670 Q400 700 200 670 L300 380 L314 250 L280 270 L260 200 Z')}
    ${line('M372 140 L470 330 L500 380', c, 0.35, 3)}${line('M428 140 L340 330', c, 0.25, 3)}
    ${body('M300 370 L500 370 L504 392 L296 392 Z')}
    ${line('M500 382 Q560 400 548 470 M500 382 Q540 420 520 500', c, 0.55, 8)}
    ${line('M330 420 L270 640', c, 0.12, 16)}${line('M420 420 L440 660', c, 0.12, 20)}${line('M470 410 L540 640', c, 0.1, 14)}
    ${label(400, 156)}</g>`,
  scarf: (c, look) => `<g filter="url(#drop)" transform="rotate(-8 400 400)">
    <path d="M220 220 L580 220 L580 580 L220 580 Z" fill="${look.ground ?? '#f4ede2'}"/>
    <path d="M240 240 L560 240 L560 560 L240 560 Z" fill="none" stroke="${c}" stroke-width="14"/>
    <path d="M262 262 L538 262 L538 538 L262 538 Z" fill="none" stroke="${shade(c, 0.35)}" stroke-width="3"/>
    ${[0, 1, 2, 3].map((i) => `<circle cx="${400 + Math.cos(i * Math.PI / 2) * 120}" cy="${400 + Math.sin(i * Math.PI / 2) * 120}" r="34" fill="none" stroke="${c}" stroke-width="5"/><circle cx="${400 + Math.cos(i * Math.PI / 2) * 120}" cy="${400 + Math.sin(i * Math.PI / 2) * 120}" r="12" fill="${shade(c, 0.3)}"/>`).join('')}
    <circle cx="400" cy="400" r="64" fill="none" stroke="${c}" stroke-width="10"/><circle cx="400" cy="400" r="30" fill="${look.accent ?? shade(c, 0.4)}"/>
    <path d="M220 220 L580 220 L580 580 L220 580 Z" fill="url(#sheen)"/>
    <path d="M220 580 L580 220" stroke="#000" stroke-opacity="0.07" stroke-width="40"/></g>`,
  cardigan: (c) => `<g filter="url(#drop)">
    ${body('M300 170 L370 160 L400 240 L430 160 L500 170 L620 250 L640 600 L570 610 L540 320 L536 650 Q400 668 264 650 L260 320 L230 610 L160 600 L180 250 Z')}
    <path d="M264 610 Q400 628 536 610 L536 650 Q400 668 264 650 Z" fill="url(#rib)"/>
    <path d="M160 560 L230 570 L230 610 L160 600 Z" fill="url(#rib)"/><path d="M570 570 L640 560 L640 600 L570 610 Z" fill="url(#rib)"/>
    ${line('M370 160 L400 240 L400 650', c, 0.4, 3)}${line('M430 160 L400 240', c, 0.4, 3)}
    ${[290, 360, 430, 500, 570].map((y) => button(410, y, shade(c, -0.45))).join('')}
    ${line('M320 380 Q340 480 320 580', c, 0.12, 14)}${line('M480 360 Q462 470 488 590', c, 0.12, 14)}
    ${label(400, 176)}</g>`,
  tee: (c) => `<g filter="url(#drop)">
    ${body('M310 180 Q400 230 490 180 L600 230 L570 330 L515 312 L520 630 Q400 646 280 630 L285 312 L230 330 L200 230 Z')}
    ${line('M310 180 Q400 236 490 180', c, 0.35, 6)}
    ${seam('M300 190 Q292 250 285 312', c, 0.3)}${seam('M500 190 Q508 250 515 312', c, 0.3)}
    ${line('M340 380 Q360 470 340 580', c, 0.1, 18)}${line('M460 360 Q440 470 462 600', c, 0.1, 16)}
    ${label(400, 196)}</g>`,
  jacket: (c) => `<g filter="url(#drop)">
    ${body('M300 170 L372 150 L400 200 L428 150 L500 170 L620 250 L640 600 L568 612 L540 330 L540 620 Q400 640 260 620 L260 330 L232 612 L160 600 L180 250 Z')}
    ${body('M372 150 L400 200 L428 150 L450 168 L404 250 L396 250 L350 168 Z')}
    ${line('M400 200 L400 620', c, 0.45, 3)}
    ${seam('M280 330 L380 330 M420 330 L520 330', c, 0.6)}${seam('M290 300 L360 300 L360 400 L290 400 Z', c, 0.6)}${seam('M440 300 L510 300 L510 400 L440 400 Z', c, 0.6)}
    ${seam('M262 560 L538 560', c, 0.6)}
    ${[250, 350, 450, 540].map((y) => button(414, y, '#b8935a')).join('')}${button(325, 316, '#b8935a')}${button(475, 316, '#b8935a')}
    ${label(400, 168)}</g>`,
  skirt: (c) => `<g filter="url(#drop)">
    ${body('M310 170 L490 170 L500 210 L610 640 Q400 680 190 640 L300 210 Z')}
    ${body('M310 170 L490 170 L494 208 L306 208 Z')}
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => { const x1 = 310 + i * 20, x2 = 200 + i * 45; return line(`M${x1} 212 L${x2} 650`, c, 0.22, 3); }).join('')}
    ${label(400, 180)}</g>`,
  beanie: (c) => `<g filter="url(#drop)">
    ${body('M250 560 L250 360 Q250 200 400 200 Q550 200 550 360 L550 560 Z')}
    <path d="M250 560 L250 360 Q250 200 400 200 Q550 200 550 360 L550 560 Z" fill="url(#rib)"/>
    ${body('M232 470 L568 470 L568 600 L232 600 Z')}
    <path d="M232 470 L568 470 L568 600 L232 600 Z" fill="url(#rib)"/>
    ${line('M232 470 L568 470', c, 0.35, 3)}
    ${label(400, 520)}</g>`,
  tote: (c) => `<g filter="url(#drop)">
    <path d="M320 330 Q320 170 400 170 Q480 170 480 330" fill="none" stroke="${shade(c, -0.12)}" stroke-width="22"/>
    ${body('M240 320 L560 320 L580 650 L220 650 Z')}
    ${seam('M246 340 L554 340', c, 0.4)}
    <text x="400" y="500" font-family="Georgia, serif" font-size="34" letter-spacing="8" text-anchor="middle" fill="${shade(c, -0.6)}" opacity="0.8">HALDEN</text>
    <text x="400" y="534" font-family="Helvetica, Arial, sans-serif" font-size="13" letter-spacing="4" text-anchor="middle" fill="${shade(c, -0.6)}" opacity="0.7">STUDIO</text></g>`,
  belt: (c) => `<g filter="url(#drop)">
    <path d="M150 450 Q400 330 650 450 L650 500 Q400 380 150 500 Z" fill="url(#cloth)"/>
    <path d="M150 450 Q400 330 650 450 L650 500 Q400 380 150 500 Z" fill="url(#sheen)"/>
    ${seam('M158 460 Q400 345 642 460', c, 0.5)}${seam('M158 490 Q400 372 642 490', c, 0.5)}
    <rect x="186" y="430" width="70" height="86" rx="12" fill="none" stroke="#c9a265" stroke-width="10" transform="rotate(-12 221 473)"/>
    ${[470, 510, 550].map((x) => `<circle cx="${x}" cy="${430 - (x - 400) * 0.12}" r="5" fill="${shade(c, -0.55)}"/>`).join('')}</g>`,
  coat: (c) => `<g filter="url(#drop)">
    ${body('M300 140 L366 126 L400 190 L434 126 L500 140 L612 216 L640 600 L570 610 L548 300 L560 690 Q400 710 240 690 L252 300 L230 610 L160 600 L188 216 Z')}
    ${body('M366 126 L400 190 L434 126 L470 150 L410 290 L390 290 L330 150 Z')}
    ${body('M250 380 L550 380 L552 410 L248 410 Z')}
    ${line('M548 395 Q600 420 588 500 M548 395 Q580 450 560 520', c, 0.5, 8)}
    ${[230, 300, 460, 530].map((y) => button(360, y, shade(c, -0.5)) + button(440, y, shade(c, -0.5))).join('')}
    ${line('M310 440 L290 670', c, 0.12, 14)}${line('M490 440 L510 670', c, 0.12, 14)}
    ${label(400, 146)}</g>`,
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: W }, deviceScaleFactor: 1 });
for (const p of products) {
  const shape = SHAPES[p.look.shape];
  if (!shape) throw new Error(`${p.sku}: no shape '${p.look.shape}'`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}">${defs(p.look.color, p.look.backdrop)}${shape(p.look.color, p.look)}</svg>`;
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  const jpg = await page.screenshot({ type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: W, height: W } });
  writeFileSync(join(out, `${p.sku}.jpg`), jpg);
  console.log(`${p.sku}.jpg ${(jpg.length / 1024).toFixed(0)} KB`);
}
await browser.close();
