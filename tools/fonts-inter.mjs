#!/usr/bin/env node
/**
 * THE FONT REWORK (rule 184, the owner's pick 2026-12-14: "A: Inter + Newsreader"). Inter is the sans of the app and
 * the public site, and Vazirmatn its Arabic. Newsreader stays the display serif, and Noto Sans SC stays Chinese.
 *
 * Both are variable (one file per slice draws 300 to 700) and SIL OFL 1.1. They are added to `assets/fonts/` as set
 * 'base', next to the Noto faces. Noto stays in every order after them, for any character they do not draw. The
 * public site's own Hanken Grotesk face (set 'site') is removed: the site now uses Inter's Latin slices.
 * Run again, it replaces its own entries and nothing else.
 *
 *   (cd <somewhere outside> && npm install @fontsource-variable/inter@5.3.2 @fontsource-variable/vazirmatn@5.3.1)
 *   node tools/fonts-inter.mjs <that>/node_modules
 */
import { readFileSync, writeFileSync, existsSync, renameSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { woff2Characters, drawnWithin, formatUnicodeRange } from './lib/woff2.mjs';

const WEIGHT = [300, 700];
const FACES = [
  // Inter's files carry its optical-size axis too (rule 184's polish): big text takes its display cut by itself.
  { pkg: 'inter', family: 'Inter', axis: 'opsz', slices: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext', 'greek', 'greek-ext', 'vietnamese'] },
  { pkg: 'vazirmatn', family: 'Vazirmatn', axis: 'wght', slices: ['arabic'] },
];

const from = process.argv[2];
if (!from) { console.error('usage: node tools/fonts-inter.mjs <node_modules holding @fontsource-variable/*>'); process.exit(2); }
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'fonts');
const manifest = JSON.parse(readFileSync(join(OUT, 'faces.json'), 'utf8'));
const families = new Set(FACES.map((f) => f.family));

// Hanken Grotesk leaves the site. Its file is moved out of the folder, not deleted.
const aside = join(tmpdir(), 'nomi-fonts-aside');
for (const f of manifest.faces.filter((x) => x.set === 'site' && x.family.startsWith('Hanken'))) {
  if (existsSync(join(OUT, f.file))) { mkdirSync(aside, { recursive: true }); renameSync(join(OUT, f.file), join(aside, f.file)); }
  console.log(`moved aside: ${f.file} → ${aside}`);
}
// This tool's own earlier files are moved aside too, when a run changes them.
for (const f of manifest.faces.filter((x) => families.has(x.family))) {
  if (existsSync(join(OUT, f.file))) { mkdirSync(aside, { recursive: true }); renameSync(join(OUT, f.file), join(aside, f.file)); }
}
manifest.faces = manifest.faces.filter((f) => !families.has(f.family) && !(f.set === 'site' && f.family.startsWith('Hanken')));
let licences = readFileSync(join(OUT, 'OFL.txt'), 'utf8').replace(/\n*── Hanken Grotesk[\s\S]*?(?=\n── |$)/, '\n');

for (const { pkg, family, axis, slices } of FACES) {
  const dir = join(from, '@fontsource-variable', pkg);
  const meta = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  if (meta.license !== 'OFL-1.1') { console.error(`${pkg}: licence ${meta.license}, not OFL-1.1`); process.exit(1); }
  manifest.versions[`variable/${pkg}`] = meta.version;
  if (!licences.includes(`@fontsource-variable/${pkg} `)) {
    licences = `${licences.trimEnd()}\n\n── @fontsource-variable/${pkg} ${meta.version} (${meta.license}) ──\n\n${readFileSync(join(dir, 'LICENSE'), 'utf8').trim()}\n`;
  }
  const rules = readFileSync(join(dir, `${axis}.css`), 'utf8');
  for (const slice of slices) {
    const name = `${pkg}-${slice}-${axis}-normal`;
    const block = [...rules.matchAll(/@font-face\s*\{([^}]*)\}/g)].find((m) => m[1].includes(`/${name}.woff2`));
    const range = block && /unicode-range:\s*([^;]+);/.exec(block[1])?.[1]?.replace(/\s+/g, '');
    if (!range) { console.error(`${name}: not in ${axis}.css`); process.exit(1); }
    const bytes = readFileSync(join(dir, 'files', `${name}.woff2`));
    const drawn = drawnWithin(range, woff2Characters(bytes));
    if (drawn.size === 0) continue;
    const file = `${name}.${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}.woff2`;
    writeFileSync(join(OUT, file), bytes);
    manifest.faces.push({ family, weight: WEIGHT, set: 'base', file, unicodeRange: formatUnicodeRange(drawn) });
    console.log(`${file}  ${(bytes.length / 1024).toFixed(0)} KB`);
  }
}
writeFileSync(join(OUT, 'faces.json'), `${JSON.stringify(manifest, null, 1)}\n`);
writeFileSync(join(OUT, 'OFL.txt'), licences);
