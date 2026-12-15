#!/usr/bin/env node
/**
 * Is every product rule where the index says?
 *
 * docs/team/rules.md lists each rule by its number and names the area file that holds its text. Every number in the
 * index is in that file, and every rule in an area file is in the index: a rule cannot be added to one and forgotten
 * in the other. The index also stays short enough to read whole.
 *
 * Run: node tools/check-rules.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n').filter((f) => f && existsSync(f));
const problems = [];
const LIMIT = 20_000;
if (statSync('docs/team/rules.md').size > LIMIT) problems.push(`docs/team/rules.md is ${statSync('docs/team/rules.md').size} bytes; its limit is ${LIMIT}. Move detail to the area's file.`);

/** The index and the area files agree, rule for rule. */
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
  console.error(`\n  ✗ ${problems.length} problem(s) in the rules:\n`);
  for (const p of problems) console.error(`    ${p}`);
  process.exit(1);
}
console.log(`  ✓ ${listed.length} rules, each where the index says`);
