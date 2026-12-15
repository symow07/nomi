#!/usr/bin/env node
/**
 * THE ICONS THE PRODUCT DRAWS, TAKEN FROM SOLAR (the Solar run, 2026-10-05).
 *
 * The owner: "Move EVERY remaining icon in the app from Phosphor to Solar Linear, so the whole app speaks
 * one visual language — same family, same weight, same roundness as the nav … where Solar has no good
 * equivalent for a Phosphor icon, do NOT substitute something loosely related … Ship everything that
 * mapped cleanly; hold the gaps for me."
 *
 * Solar's Linear set (`@iconify-json/solar`, by 480 Design, CC BY 4.0, a development dependency pinned to
 * one version) is the family. Nothing of it is served as a font, fetched at run time or bundled whole:
 * this tool copies the drawing of each icon the product names into `src/api/web/solar.ts`, unchanged, and
 * writes the attribution the licence asks for into `assets/icons/SOLAR-LICENSE.txt` (NOTICE, at the root,
 * says it again). A drawing that is not the Linear set's shape — one group or one path, a 1.5-unit line
 * with round ends, nothing filled — is refused rather than guessed at. `tests/parity/icons.test.ts` reads
 * the package again and holds every copied drawing to it, so nothing can be redrawn here by hand.
 *
 * The seven meanings the owner was asked to choose for (the Solar run's gaps) were chosen on 2026-10-05;
 * with them the last Phosphor drawings, their licence file and the dependency went. Solar is the one family.
 *
 * Usage: node tools/icons.mjs   (after `npm ci`; it reads node_modules)
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Every Solar Linear drawing the product names (icons.ts and agentMark.ts say which meaning is which).
 * Add a name here and run the tool again.
 */
export const SOLAR_WANTED = [
  // the nav: Today, Inbox, Calendar, Settings, the heading "Customers", and the assistant's slot everywhere (the
  // advisor's entry draws 'chat-round', below, lit: icons.ts `advisorRailMark`, 2026-10-09)
  'home-2', 'inbox', 'calendar', 'settings', 'users-group-rounded', 'user-circle',
  // the menus: the assistant's, My business, Setup and Settings
  'chat-square-line', 'notebook-minimalistic', 'question-circle', 'forbidden-circle', 'user-id', 'tuning-2',
  'check-circle', 'play-circle', 'flag', 'history', 'shop', 'box', 'shield-check', 'case', 'dialog', 'chat-round', 'chat-round-line',
  'chat-square', 'letter', 'power', 'bell', 'file-text', 'gift', 'transfer-horizontal', 'video-frame-play-horizontal',
  'checklist', 'users-group-two-rounded', 'key', 'card', 'folder', 'logout',
  // Your data's download, the regular customer, an empty calendar, a customer with no name yet,
  // what a customer sent that is not words, a door, the way back, closing, a door to another site
  'download-minimalistic', 'repeat', 'calendar-minimalistic', 'user', 'paperclip', 'microphone', 'gallery',
  'alt-arrow-right', 'alt-arrow-left', 'close', 'arrow-right-up',
  // the calendar's kinds of date
  'tag', 'reply', 'restart', 'archive', 'pin', 'quote',
  // the owner's choices for the seven gaps (2026-10-05): each kind of reply, how it sells, the language, its
  // price limits, closed days and a closure, this month, an order on its way
  'list', 'hand-money', 'global', 'banknote', 'calendar-mark', 'chart-2', 'delivery',
  // UI Block 7 (F34): every channel row has its own shape — web chat, Telegram, TikTok — and the chat page's Copy
  'chat-round-dots', 'send-square', 'music-note', 'copy',
  // The controls pass (2026-11-25): the search box's own mark, drawn inside the box; the sidebar's look (2026-11-26):
  // an area's overview (a grid of what is in it)
  'magnifier', 'alt-arrow-down', 'arrow-up', 'widget-2',
  // The reply box's and Copilot's tools (0247): an emoji, stopping a recording, discarding it
  'smile-circle', 'stop', 'trash-bin-minimalistic', 'stars-minimalistic',
  // The conversation's head (the owner, 2026-12-11): where the customer is, and how long their channel takes replies
  'map-point', 'clock-circle',
  // The list beside a conversation (the owner, 2026-12-11): the order it is in
  'sort-vertical', 'phone-calling-rounded',
];

/**
 * The rail's drawings in Solar's Bold set (the owner, 2026-12-11, after Intercom's rail: "some highlighting in black,
 * not everything should be see-through"): the same shapes as their Linear twins, solid, in the ink. Only the rail
 * draws them; every other icon stays a line.
 */
export const SOLAR_BOLD_WANTED = [
  'home-2', 'inbox', 'calendar', 'settings', 'users-group-rounded', 'chat-round', 'notebook-minimalistic',
  'transfer-horizontal', 'logout', 'key', 'box', 'list', 'chart-2', 'chat-round-dots', 'chat-square-line',
  'magnifier', 'bell', 'question-circle', 'user',
  // Rule 172 — the Team page.
  'users-group-two-rounded',
];


const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOLAR_PKG = join(ROOT, 'node_modules', '@iconify-json', 'solar');
export const SOLAR_LICENCE_URL = 'https://creativecommons.org/licenses/by/4.0/';
export const SOLAR_AUTHOR_URL = 'https://www.figma.com/community/file/1166831539721848736';

/** The Linear set's shape: one group, or one path, drawn in a 1.5-unit round line, nothing filled. */
export const LINEAR_SHAPE = /^<(g|path) fill="none" stroke="currentColor" stroke-linecap="round"( stroke-linejoin="round")? stroke-width="1\.5"[^>]*>/;

/**
 * The same shape with the line's width written on each part inside the group, not on the group (the smiling face:
 * its outline and mouth at 1.5, its eyes as dots): still one group, a round line, nothing filled, and every width
 * that is written is 1.5.
 */
const LINEAR_GROUP = /^<g fill="none" stroke="currentColor" stroke-linecap="round">/;
export const isLinearShape = (body) => LINEAR_SHAPE.test(body)
  || (LINEAR_GROUP.test(body) && body.includes('stroke-width="1.5"')
    && [...body.matchAll(/stroke-width="([^"]*)"/g)].every((m) => m[1] === '1.5'));

/** One Linear drawing as the package ships it, or a refusal naming it. */
export function solarDrawingOf(icons, name) {
  const icon = icons.icons[`${name}-linear`];
  if (!icon) throw new Error(`solar ${name}-linear: not in the package`);
  if ((icon.width ?? icons.width) !== 24 || (icon.height ?? icons.height) !== 24) throw new Error(`solar ${name}-linear: not on the 24 grid`);
  if (!isLinearShape(icon.body) || icon.body.includes("'") || /fill="(?!none")/.test(icon.body)) {
    throw new Error(`solar ${name}-linear: not one group or path of a 1.5-unit round line; this tool copies, it does not redraw`);
  }
  return icon.body;
}
/** The Bold set's shape: solid, in the text's colour, with no line and no second tone. */
export const isBoldShape = (body) => /fill="currentColor"/.test(body) && !/stroke|opacity/.test(body)
  && !/fill="(?!currentColor")[^"]*"/.test(body);

/** One Bold drawing as the package ships it, or a refusal naming it. */
export function solarBoldDrawingOf(icons, name) {
  const icon = icons.icons[`${name}-bold`];
  if (!icon) throw new Error(`solar ${name}-bold: not in the package`);
  if ((icon.width ?? icons.width) !== 24 || (icon.height ?? icons.height) !== 24) throw new Error(`solar ${name}-bold: not on the 24 grid`);
  if (!isBoldShape(icon.body) || icon.body.includes("'")) throw new Error(`solar ${name}-bold: not one solid tone; this tool copies, it does not redraw`);
  return icon.body;
}
export const solarIcons = () => JSON.parse(readFileSync(join(SOLAR_PKG, 'icons.json'), 'utf8'));
export const solarMeta = () => ({
  ...JSON.parse(readFileSync(join(SOLAR_PKG, 'info.json'), 'utf8')),
  version: JSON.parse(readFileSync(join(SOLAR_PKG, 'package.json'), 'utf8')).version,
});

/** The attribution CC BY 4.0 asks for: who made it, the licence, where it came from, and what was changed. */
export const solarAttribution = (version) => `Solar by 480 Design
${SOLAR_AUTHOR_URL}

Licensed under the Creative Commons Attribution 4.0 International License (CC BY 4.0):
${SOLAR_LICENCE_URL}

Nomi draws its icons (src/api/web/solar.ts) from Solar's Linear set, copied from the npm package
@iconify-json/solar ${version} (https://icon-sets.iconify.design/solar/), whose metadata names the author and
this licence: ${SOLAR_WANTED.map((n) => `${n}-linear`).join(', ')}.

The rail draws these from Solar's Bold set, the same way: ${SOLAR_BOLD_WANTED.map((n) => `${n}-bold`).join(', ')}.

Changes: none to the drawings. Each is copied as the package ships it; the app's stylesheet sets its size,
its colour, and the width its line is drawn at on screen (the nav's 1.75 px on the larger icons, a little
less on smaller ones, so every icon reads at the same weight).
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const solar = solarMeta();
  if (solar.license?.spdx !== 'CC-BY-4.0' || solar.author?.name !== '480 Design') {
    console.error(`@iconify-json/solar: licence ${solar.license?.spdx} by ${solar.author?.name}, not CC-BY-4.0 by 480 Design`); process.exit(1);
  }
  if (new Set(SOLAR_WANTED).size !== SOLAR_WANTED.length) { console.error('SOLAR_WANTED names a drawing twice'); process.exit(1); }
  if (new Set(SOLAR_BOLD_WANTED).size !== SOLAR_BOLD_WANTED.length) { console.error('SOLAR_BOLD_WANTED names a drawing twice'); process.exit(1); }
  const solarIconsJson = solarIcons();
  const solarLines = SOLAR_WANTED.map((n) => `  '${n}': '${solarDrawingOf(solarIconsJson, n)}',`);
  const boldLines = SOLAR_BOLD_WANTED.map((n) => `  '${n}': '${solarBoldDrawingOf(solarIconsJson, n)}',`);
  writeFileSync(join(ROOT, 'src', 'api', 'web', 'solar.ts'), `/**
 * WRITTEN BY tools/icons.mjs from @iconify-json/solar ${solar.version}: Solar by 480 Design, under
 * CC BY 4.0 (${SOLAR_LICENCE_URL}). The attribution is NOTICE and
 * assets/icons/SOLAR-LICENSE.txt. Do not edit by hand: add the icon to the tool's list and run it again.
 *
 * The product's icons: each one's Linear drawing as the package ships it — one group or one path on a
 * 24-unit square, a round line, in the colour of the words around it.
 */
export const SOLAR = {
${solarLines.join('\n')}
} as const;

/** The rail's icons: each one's Bold drawing as the package ships it, solid, in the colour of its place. Only the rail draws them. */
export const SOLAR_BOLD = {
${boldLines.join('\n')}
} as const;
`);
  mkdirSync(join(ROOT, 'assets', 'icons'), { recursive: true });
  writeFileSync(join(ROOT, 'assets', 'icons', 'SOLAR-LICENSE.txt'), solarAttribution(solar.version));

  console.log(`${SOLAR_BOLD_WANTED.length} Bold and ${SOLAR_WANTED.length} Linear drawings from @iconify-json/solar ${solar.version} (CC BY 4.0, 480 Design)`);
}
