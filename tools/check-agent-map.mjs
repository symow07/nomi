#!/usr/bin/env node
/**
 * Are the instruction files short, and does each one lead to the next?
 *
 * The instruction files are what an agent reads before it works: .claude/CLAUDE.md, AGENTS.md, the guide to each part
 * of the code in .claude/rules/, and docs/team/ (the product rules, checking and merging). They are a map, apart from
 * Nomi's own documents under docs/. Four things are held:
 *
 *   1. SHORT. A file read at the start of every session has a limit in bytes; so has each part's guide.
 *   2. LINKED. Every instruction file is reached from CLAUDE.md by following links, and every one that is written by
 *      hand ends with a "Read next" section that names at least one file in the tree.
 *   3. COMPLETE. Every rule number in docs/team/rules.md is in the area file the index names, and every rule in an
 *      area file is in the index. A rule cannot be added to one and forgotten in the other.
 *   4. IN ONE PLACE. No CLAUDE.md stands anywhere but in .claude/, and each guide in .claude/rules/ opens with the
 *      paths it is for. Claude Code loads a guide when a file under those paths is opened, so a path that matches
 *      nothing is a guide nobody is given, and a guide with no paths is one every session pays for.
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
const ROOT = '.claude/CLAUDE.md';
const PART = /^\.claude\/rules\/.*\.md$/;
const isGuide = (f) => f === ROOT || f === 'AGENTS.md' || PART.test(f)
  || (/^docs\/team\/.*\.md$/.test(f) && !RECORDS.has(f));
const guides = tracked.filter(isGuide);

/** 1. Short. Bytes, because that is what a model pays for. */
const LIMITS = [
  [/^\.claude\/CLAUDE\.md$/, 9000],
  [/^AGENTS\.md$/, 4000],
  [/^docs\/team\/rules\.md$/, 20000],
  [PART, 3000],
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
const reached = new Set([ROOT]);
const queue = [ROOT];
while (queue.length) {
  for (const next of namedIn(queue.shift())) {
    if (!reached.has(next) && guides.includes(next)) { reached.add(next); queue.push(next); }
  }
}
for (const f of guides) {
  if (!reached.has(f)) problems.push(`${f} is not reached from CLAUDE.md by any chain of links. Name it in the file that should lead to it.`);
  const text = readFileSync(f, 'utf8');
  const tail = text.split(/^## Read next\s*$/m)[1] ?? (f === ROOT ? text : null);
  if (tail === null) { problems.push(`${f} has no "## Read next" section.`); continue; }
  if (f !== ROOT && ![...tail.matchAll(/\]\(([^)\s#]+)/g)].some((m) => existsSync(normalize(join(dirname(f), m[1]))))) {
    problems.push(`${f}: "Read next" names no file that exists.`);
  }
}
if (!/^Read next: /m.test(readFileSync(ROOT, 'utf8'))) problems.push('CLAUDE.md: no section says what to read next.');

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

/** 4. In one place, and each given to whoever opens the files it is about. */
for (const f of tracked) {
  if (/(^|\/)CLAUDE(\.local)?\.md$/.test(f) && f !== ROOT) problems.push(`${f}: guides live in .claude/. Put this one in .claude/rules/, with the paths it is for.`);
}
for (const f of guides.filter((x) => PART.test(x))) {
  const front = /^---\npaths:\n((?:  - "[^"\n]+"\n)+)---\n/.exec(readFileSync(f, 'utf8'));
  if (!front) { problems.push(`${f} does not open with the paths it is for (---, paths:, one   - "src/…/**" a line, ---).`); continue; }
  for (const [, glob] of front[1].matchAll(/"([^"]+)"/g)) {
    const re = new RegExp(`^${glob.split(/(\*\*|\*)/).map((part) => (
      part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    )).join('')}$`);
    if (!tracked.some((t) => re.test(t))) problems.push(`${f}: no file matches its path ${glob}.`);
  }
}

if (problems.length) {
  console.error(`\n  ✗ ${problems.length} problem(s) in the instruction files:\n`);
  for (const p of problems) console.error(`    ${p}`);
  process.exit(1);
}
console.log(`  ✓ ${guides.length} instruction files: short, in one place, linked from CLAUDE.md, and ${listed.length} rules where the index says`);
