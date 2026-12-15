#!/usr/bin/env node
/**
 * docs/INDEX.md: every markdown file in the repository, one line each, by folder.
 *
 * The line is the file's own first heading, so the index cannot say something the file does not. A file too long to
 * read whole is marked, so a reader (a person or a model) searches it instead of loading it.
 *
 *   node tools/docs-index.mjs           check that docs/INDEX.md is what this would write (part of `npm run check`)
 *   node tools/docs-index.mjs --write   write it
 *
 * A new .md file therefore fails the check until the index is written again: no document goes unlisted.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const OUT = 'docs/INDEX.md';
const LONG = 60_000;
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '*.md'], { encoding: 'utf8' })
  .split('\n').filter((f) => f && f !== OUT && existsSync(f)).sort((a, b) => a.localeCompare(b, 'en'));

/** The groups, in reading order. The first that matches takes the file. */
const GROUPS = [
  ['Instructions for working on the code', 'Read first. Short on purpose; each ends with what to read next.', (f) => f === 'AGENTS.md' || f === '.claude/CLAUDE.md' || f.startsWith('.claude/rules/')],
  ['The product rules', 'In force. The index, then one file per area.', (f) => /^docs\/team\/rules(\.md|\/)/.test(f)],
  ['Working notes for the team', 'Checking and merging, the Mac, the record of pull requests.', (f) => f.startsWith('docs/team/')],
  ['Product', 'What Nomi is and where it stands.', (f) => f.startsWith('docs/product/')],
  ['Architecture', 'How it is built and why.', (f) => f.startsWith('docs/architecture/') && !f.startsWith('docs/architecture/design/')],
  ['Design rounds', 'Reports of each design round, kept as written.', (f) => f.startsWith('docs/architecture/design/')],
  ['Operations', 'Running it: deploys, backups, incidents, going live.', (f) => f.startsWith('docs/operations/')],
  ['Guides', 'Setting up each channel.', (f) => f.startsWith('docs/guides/')],
  ['History', 'Kept as written. A record, never instructions.', (f) => f.startsWith('docs/history/')],
  ['Elsewhere in the repository', 'Notes that sit beside the code they describe.', () => true],
];

function titleOf(file) {
  const text = readFileSync(file, 'utf8');
  const heading = text.match(/^#{1,3}\s+(.+?)\s*$/m)?.[1] ?? text.split('\n').find((l) => l.trim()) ?? '';
  return heading.replace(/[*_`]/g, '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim().slice(0, 110);
}

const lines = [
  '# Every document, one line each',
  '',
  'Written by `node tools/docs-index.mjs --write`; never edit it by hand. Each line is the file\'s own first heading.',
  '**Long** marks a file too big to read whole: search it for what you need.',
  '',
  'Start at [`CLAUDE.md`](../.claude/CLAUDE.md). The folders are explained in [`README.md`](README.md).',
];
const taken = new Set();
for (const [name, about, test] of GROUPS) {
  const mine = files.filter((f) => !taken.has(f) && test(f));
  if (!mine.length) continue;
  for (const f of mine) taken.add(f);
  lines.push('', `## ${name}`, '', about, '');
  for (const f of mine) {
    const size = statSync(f).size;
    const long = size > LONG ? ` **Long** (${Math.round(size / 1000)} KB).` : '';
    lines.push(`- [\`${f}\`](../${f.split('/').map(encodeURIComponent).join('/')}): ${titleOf(f)}.${long}`);
  }
}
const want = `${lines.join('\n')}\n`;

if (process.argv.includes('--write')) {
  writeFileSync(OUT, want);
  console.log(`  ✓ ${OUT} written: ${files.length} documents`);
} else if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== want) {
  console.error(`\n  ✗ ${OUT} is out of date: a document was added, removed, renamed or retitled.\n    Run: node tools/docs-index.mjs --write\n`);
  process.exit(1);
} else {
  console.log(`  ✓ ${OUT} lists all ${files.length} documents`);
}
