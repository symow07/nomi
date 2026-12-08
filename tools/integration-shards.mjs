#!/usr/bin/env node
/**
 * The integration suite's shards (tools/lib/shards.mjs explains them).
 *
 *   node tools/integration-shards.mjs --plan 5 [--walk parts]   each shard's files and expected seconds
 *   node tools/integration-shards.mjs --check 5 [--walk parts]  exit 1 unless the 5 shards hold every file once
 *   node tools/integration-shards.mjs --refresh <log> [<log> …]
 *        rewrite tests/integration/timings.json from CI logs (each shard prints its files' seconds on a
 *        "INTEGRATION-TIMINGS {json}" line; a plain vitest log's "✓ tests/integration/x.test.ts (n tests) 123ms"
 *        lines are read too). Files no log names keep their old seconds; files gone from disk are dropped.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INTEGRATION_DIR, allIntegrationFiles, integrationFiles, planShards, readTimings, walkArg, withoutShardArg } from './lib/shards.mjs';

const [mode, ...rest] = withoutShardArg(process.argv.slice(2));
const walk = walkArg(process.argv.slice(2));
const files = mode === '--refresh' ? allIntegrationFiles() : integrationFiles({ walk });

if (mode === '--plan' || mode === '--check') {
  const n = Number(rest[0]);
  let shards;
  try { shards = planShards(files, n, readTimings()); } catch (e) {
    console.error(`  ✗ ${e.message}`); process.exit(1);
  }
  if (mode === '--plan') {
    shards.forEach((s, i) => console.log(`shard ${i + 1}/${n}: ${s.files.length} files, ~${Math.round(s.seconds)} s\n  ${s.files.join('\n  ')}`));
  } else {
    const held = shards.reduce((k, s) => k + s.files.length, 0);
    console.log(`  ✓ ${n} shards hold all ${files.length} integration files, each once (${held} placed); longest shard ~${Math.round(Math.max(...shards.map((s) => s.seconds)))} s`);
  }
  process.exit(0);
}

if (mode === '--refresh') {
  if (rest.length === 0) { console.error('--refresh wants one or more CI log files'); process.exit(2); }
  const seconds = { ...readTimings() };
  const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
  let seen = 0;
  for (const log of rest) {
    for (const raw of readFileSync(log, 'utf8').split('\n')) {
      const line = strip(raw);
      const tagged = /INTEGRATION-TIMINGS (\{.*\})\s*$/.exec(line);
      if (tagged) { for (const [f, s] of Object.entries(JSON.parse(tagged[1]))) { seconds[f] = s; seen++; } continue; }
      const m = /[✓×❯] tests\/integration\/(\S+\.test\.ts) \(\d+ tests?[^)]*\)\s+(\d+)ms/.exec(line);
      if (m) { seconds[m[1]] = Math.round(Number(m[2]) / 100) / 10; seen++; }
    }
  }
  const kept = Object.fromEntries(files.filter((f) => typeof seconds[f] === 'number').map((f) => [f, seconds[f]]));
  const path = join(INTEGRATION_DIR, 'timings.json');
  const about = JSON.parse(readFileSync(path, 'utf8'))._about;
  writeFileSync(path, JSON.stringify({ _about: about, seconds: kept }, null, 1) + '\n');
  console.log(`  ✓ timings: ${seen} readings, ${Object.keys(kept).length} of ${files.length} files timed`);
  process.exit(0);
}

console.error('usage: integration-shards.mjs --plan N | --check N | --refresh <log> …');
process.exit(2);
