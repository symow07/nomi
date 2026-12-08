import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * THE INTEGRATION SUITE IN SHARDS (2026-12-08). One job ran all ~380 files one after another: 52 minutes on every
 * pull request, and every merge moves main, so the next PR waited that long again. Now CI runs SHARDS jobs at once,
 * each with its OWN Postgres, each running its files one at a time exactly as before (run-integration.mjs says why
 * one at a time). Nothing is dropped and nothing is waived:
 *
 *   - every file is in exactly one shard: the plan is a pure function of the files on disk, so every job computes
 *     the same plan, and `planShards` throws if the shards do not cover the files exactly once;
 *   - each shard's run checks that the files vitest reported are exactly the files it planned (run-integration.mjs);
 *   - the job named "integration (real Postgres)" passes only when every shard passed and the plan covers every file.
 *
 * Balanced by how long each file took (tests/integration/timings.json, from a CI log): the longest file first, each
 * into the shard with the least so far. A file the timings do not name counts as the median, so a new file is never
 * left out — it only balances less well until the timings are refreshed.
 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const INTEGRATION_DIR = join(ROOT, 'tests', 'integration');
const TIMINGS = join(INTEGRATION_DIR, 'timings.json');

/**
 * THE AUTHORIZATION WALK, WHOLE OR IN PARTS. The walk is one file of ~139,000 calls in a row (36 minutes in CI), longer
 * than every other shard; it cannot be sharded by file. A part runs the walk's reach check and A's crawl, then some of
 * its passes (`AUTHZ_WALK_ONLY`); the four together run every pass. A pull request runs the PARTS, at once, on a
 * database each; the nightly run (and any run without shards, as on the Mac) runs the WHOLE walk, every pass in order
 * on one database — what only shows when one pass runs over the state the passes before it left is caught there.
 * Never both in one run, and never neither: `integrationFiles` gives one or the other.
 */
export const WHOLE_WALK = 'authz-walk.test.ts';
export const WALK_PARTS = {
  'authz-walk.part1.test.ts': ['forms', 'replay', 'multipart'],
  'authz-walk.part2.test.ts': ['mixed'],
  'authz-walk.part3.test.ts': ['ids'],
  'authz-walk.part4.test.ts': ['json'],
};

/**
 * Every integration test file this run runs, relative to tests/integration/, in a fixed order: the walk whole
 * (`walk: 'whole'`, the default) or in its parts (`walk: 'parts'`).
 */
export function integrationFiles({ walk = 'whole', dir = INTEGRATION_DIR } = {}) {
  if (walk !== 'whole' && walk !== 'parts') throw new Error(`shards: the walk runs 'whole' or in 'parts', not "${walk}"`);
  const skip = walk === 'whole' ? new Set(Object.keys(WALK_PARTS)) : new Set([WHOLE_WALK]);
  return allIntegrationFiles(dir).filter((f) => !skip.has(f));
}

/** Every *.test.ts under tests/integration/, the walk's whole file and its parts alike. */
export function allIntegrationFiles(dir = INTEGRATION_DIR) {
  const out = [];
  const walk = (d) => {
    for (const f of readdirSync(d).sort()) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) walk(p);
      else if (f.endsWith('.test.ts')) out.push(relative(dir, p).split('\\').join('/'));
    }
  };
  walk(dir);
  return out;
}

export function readTimings(path = TIMINGS) {
  try { return JSON.parse(readFileSync(path, 'utf8')).seconds ?? {}; } catch { return {}; }
}

/**
 * `files` split into `n` shards, longest first into the lightest shard (ties: the lower shard, then the name). The
 * same files and timings always give the same plan.
 */
export function planShards(files, n, seconds = {}) {
  if (!Number.isInteger(n) || n < 1) throw new Error(`shards: ${n} is not a number of shards`);
  const known = Object.values(seconds).filter((s) => typeof s === 'number').sort((a, b) => a - b);
  const median = known.length ? known[Math.floor(known.length / 2)] : 1;
  const cost = (f) => (typeof seconds[f] === 'number' ? seconds[f] : median);
  const order = [...files].sort((a, b) => cost(b) - cost(a) || (a < b ? -1 : a > b ? 1 : 0));
  const shards = Array.from({ length: n }, () => ({ files: [], seconds: 0 }));
  for (const f of order) {
    let k = 0;
    for (let i = 1; i < n; i++) if (shards[i].seconds < shards[k].seconds) k = i;
    shards[k].files.push(f);
    shards[k].seconds += cost(f);
  }
  for (const s of shards) s.files.sort();
  // Each file exactly once, and nothing else: the one property the speed-up must never cost.
  const all = shards.flatMap((s) => s.files);
  if (all.length !== files.length || new Set(all).size !== files.length || !files.every((f) => all.includes(f))) {
    throw new Error('shards: the plan does not hold every file exactly once');
  }
  return shards;
}

/** `--walk parts` / `--walk=whole` → 'parts' | 'whole' ('whole' when absent). */
export function walkArg(argv) {
  const at = argv.findIndex((a) => a === '--walk' || a.startsWith('--walk='));
  if (at < 0) return 'whole';
  return argv[at].includes('=') ? argv[at].slice('--walk='.length) : argv[at + 1];
}

/** `--shard 2/5` or `--shard=2/5` → { index: 2, total: 5 } (1-based); null when absent. Throws on a malformed one. */
export function shardArg(argv) {
  const at = argv.findIndex((a) => a === '--shard' || a.startsWith('--shard='));
  if (at < 0) return null;
  const v = argv[at].includes('=') ? argv[at].slice('--shard='.length) : argv[at + 1];
  const m = /^(\d+)\/(\d+)$/.exec(v ?? '');
  if (!m || Number(m[1]) < 1 || Number(m[1]) > Number(m[2])) throw new Error(`--shard wants i/n with 1 ≤ i ≤ n, got "${v}"`);
  return { index: Number(m[1]), total: Number(m[2]) };
}

/** argv without the shard and walk arguments (their values too, when given apart). */
export function withoutShardArg(argv) {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--shard' || argv[i] === '--walk') { i++; continue; }
    if (argv[i].startsWith('--shard=') || argv[i].startsWith('--walk=')) continue;
    out.push(argv[i]);
  }
  return out;
}
