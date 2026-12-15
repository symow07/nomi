#!/usr/bin/env node
/**
 * Does every link between documents lead somewhere?
 *
 * Two things are held to the tree:
 *   1. every relative markdown link (`[words](path)`) in a tracked .md file;
 *   2. every `docs/...` path that code, tests, tools, the guides or README.md names.
 *
 * Pictures are left out on purpose: the design notes name screenshots that were
 * removed from the repository on 2026-12-09 (docs/architecture/design/README.md).
 * Migrations are left out too: an applied migration is never edited, so a comment
 * in one may name a document by the path it had when the migration was written
 * (docs/README.md lists where each went).
 *
 * Run: node tools/check-doc-links.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
const PICTURE = /\.(png|jpe?g|gif|webm|mp4|svg)$/i;
/** Records kept as they were written: the pre-Nomi archive and the design rounds' reports, whose picture lists are gone. */
const AS_WRITTEN = /^docs\/(history|architecture\/design)\//;
/** Named on purpose though not in the tree. Each with its reason. */
const OUTSIDE = new Map([
  ['docs/PRE-LAUNCH.md', 'kept outside the public repository since 2026-10-16 (the owner); code and tests still cite its items by number'],
  ['docs/legal/PRIVACY-zh.md', 'removed; CLAUDE.md records the decision about its history'],
]);
const broken = [];

for (const file of files.filter((f) => f.endsWith('.md') && !AS_WRITTEN.test(f))) {
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = m[1].split('#')[0];
    if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/') || PICTURE.test(target)) continue;
    if (!existsSync(normalize(join(dirname(file), decodeURIComponent(target))))) broken.push(`${file}: (${m[1]})`);
  }
}

const NAMES_DOCS = (f) => /^(src|tests|tools|\.claude|\.github|backup)\//.test(f) || f === 'AGENTS.md' || f === 'README.md' || f === 'PRODUCT.md';
for (const file of files.filter(NAMES_DOCS)) {
  if (!/\.(ts|mjs|js|md|sh|yml|json|py)$/.test(file) || file === 'tools/check-doc-links.mjs') continue;
  const text = readFileSync(file, 'utf8');
  for (const m of text.matchAll(/(?:(?<=\.\.\/)|(?<![\w/.-]))docs\/[A-Za-z0-9_./-]+/g)) {
    const path = m[0].replace(/[./]+$/, '');
    if (PICTURE.test(path) || OUTSIDE.has(path) || AS_WRITTEN.test(`${path}/`) || existsSync(path)) continue;
    // "docs/architecture/adr/0003" names the decision by its number: the file that starts with it.
    const dir = dirname(path);
    if (existsSync(dir) && readdirSync(dir).some((f) => f.startsWith(path.slice(dir.length + 1)))) continue;
    broken.push(`${file}: ${m[0]}`);
  }
}

if (broken.length) {
  console.error(`\n  ✗ ${broken.length} link(s) lead nowhere:\n`);
  for (const b of broken) console.error(`    ${b}`);
  process.exit(1);
}
console.log('  ✓ every document link and every docs/ path named in code leads somewhere');
