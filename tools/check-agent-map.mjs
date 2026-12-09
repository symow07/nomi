#!/usr/bin/env node
/**
 * Are the instruction files short, and does each one lead to the next?
 *
 * The instruction files are what an agent reads before it works: the root CLAUDE.md, AGENTS.md, the CLAUDE.md inside
 * a folder, and docs/team/ (the product rules, checking and merging). They are a map, apart from Nomi's own documents
 * under docs/. Three things are held:
 *
 *   1. SHORT. A file read at the start of every session has a limit in bytes; so has each folder's guide.
 *   2. LINKED. Every instruction file is reached from CLAUDE.md by following links, and every one that is written by
 *      hand ends with a "Read next" section that names at least one file in the tree.
 *   3. COMPLETE. Every rule number in docs/team/rules.md is in the area file the index names, and every rule in an
 *      area file is in the index. A rule cannot be added to one and forgotten in the other.
 *
 * Run: node tools/check-agent-map.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n').filter((f) => f && existsSync(f));
const problems = [];

/** The files an agent is told to read. Records kept beside them (the PR list, the schema history) are not guides. */
const RECORDS = new Set(['docs/team/prs.md', 'docs/team/history.md']);
const isGuide = (f) => f === 'CLAUDE.md' || f === 'AGENTS.md' || /(^|\/)CLAUDE\.md$/.test(f)
  || (/^docs\/team\/.*\.md$/.test(f) && !RECORDS.has(f));
const guides = tracked.filter(isGuide);

/** 1. Short. Bytes, because that is what a model pays for. */
const LIMITS = [
  [/^CLAUDE\.md$/, 9000],
  [/^AGENTS\.md$/, 4000],
  [/^docs\/team\/rules\.md$/, 20000],
  [/(^|\/)CLAUDE\.md$/, 3000],
  [/^docs\/team\/(verify|mac)\.md$/, 8000],
];
for (const f of guides) {
  const limit = LIMITS.find(([re]) => re.test(f))?.[1];
  if (limit && statSync(f).size > limit) problems.push(`${f} is ${statSync(f).size} bytes; its limit is ${limit}. Move detail to the file it points to.`);
}

/** Paths a guide names: markdown links, and `paths` in backticks that end in .md. */
function namedIn(file) {
  const text = readFileSync(file, 'utf8');
  const out = new Set();
  for (const m of text.matchAll(/\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(m[1])) continue;
    out.add(normalize(join(dirname(file), m[1])));
  }
  for (const m of text.matchAll(/`([A-Za-z0-9_./-]+\.md)`/g)) {
    if (existsSync(m[1])) out.add(normalize(m[1]));
  }
  return out;
}

/** 2. Linked: walk from CLAUDE.md. */
const reached = new Set(['CLAUDE.md']);
const queue = ['CLAUDE.md'];
while (queue.length) {
  for (const next of namedIn(queue.shift())) {
    if (!reached.has(next) && guides.includes(next)) { reached.add(next); queue.push(next); }
  }
}
for (const f of guides) {
  if (!reached.has(f)) problems.push(`${f} is not reached from CLAUDE.md by any chain of links. Name it in the file that should lead to it.`);
  const text = readFileSync(f, 'utf8');
  const tail = text.split(/^## Read next\s*$/m)[1] ?? (f === 'CLAUDE.md' ? text : null);
  if (tail === null) { problems.push(`${f} has no "## Read next" section.`); continue; }
  if (f !== 'CLAUDE.md' && ![...tail.matchAll(/\]\(([^)\s#]+)/g)].some((m) => existsSync(normalize(join(dirname(f), m[1]))))) {
    problems.push(`${f}: "Read next" names no file that exists.`);
  }
}
if (!/^Read next: /m.test(readFileSync('CLAUDE.md', 'utf8'))) problems.push('CLAUDE.md: no section says what to read next.');

/** 3. Complete: the index and the area files agree, rule for rule. */
const index = readFileSync('docs/team/rules.md', 'utf8');
const listed = [...index.matchAll(/^- \*\*(\d+)\*\* .* · \[`[a-z]+`\]\(rules\/([a-z]+)\.md\)$/gm)].map((m) => `${m[1]} ${m[2]}`);
const written = [];
for (const f of tracked.filter((x) => /^docs\/team\/rules\/[a-z]+\.md$/.test(x))) {
  const area = f.slice('docs/team/rules/'.length, -3);
  for (const m of readFileSync(f, 'utf8').matchAll(/^(\d+)\. \*\*/gm)) written.push(`${m[1]} ${area}`);
}
const count = (list) => list.reduce((map, k) => map.set(k, (map.get(k) ?? 0) + 1), new Map());
const a = count(listed); const b = count(written);
for (const k of new Set([...a.keys(), ...b.keys()])) {
  if ((a.get(k) ?? 0) !== (b.get(k) ?? 0)) {
    const [n, area] = k.split(' ');
    problems.push(`rule ${n}: the index names it ${a.get(k) ?? 0} time(s) in rules/${area}.md, and that file writes it ${b.get(k) ?? 0} time(s).`);
  }
}
if (!listed.length) problems.push('docs/team/rules.md lists no rule: its lines no longer match "- **N** title · [`area`](rules/area.md)".');

if (problems.length) {
  console.error(`\n  ✗ ${problems.length} problem(s) in the instruction files:\n`);
  for (const p of problems) console.error(`    ${p}`);
  process.exit(1);
}
console.log(`  ✓ ${guides.length} instruction files: short, linked from CLAUDE.md, and ${listed.length} rules where the index says`);
