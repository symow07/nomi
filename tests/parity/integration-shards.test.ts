import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
// @ts-expect-error — a tool helper, plain JS on purpose (CI runs the tools without a build).
import { WALK_PARTS, WHOLE_WALK, allIntegrationFiles, integrationFiles, planShards, readTimings, shardArg, walkArg, withoutShardArg } from '../../tools/lib/shards.mjs';

/**
 * The integration suite in shards (2026-12-08): faster, and never at the cost of a file. Every file is in exactly one
 * shard; CI runs every shard; the one "integration (real Postgres)" check passes only when all of them did.
 */
const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../${p}`, import.meta.url)), 'utf8');

describe('the shard plan', () => {
  const files: string[] = integrationFiles();
  const timings = readTimings();

  it('finds the integration files', () => {
    expect(files.length).toBeGreaterThan(100);
    expect(files).toContain('authz-walk.test.ts');
    expect(files.every((f) => f.endsWith('.test.ts'))).toBe(true);
  });

  it('holds every file exactly once, for any number of shards', () => {
    for (const n of [1, 2, 3, 5, 8, 13]) {
      const shards = planShards(files, n, timings) as { files: string[] }[];
      expect(shards).toHaveLength(n);
      const all = shards.flatMap((s) => s.files);
      expect(all.length).toBe(files.length);
      expect(new Set(all)).toEqual(new Set(files));
    }
  });

  it('is the same plan every time, and a file with no timing still has a place', () => {
    expect(planShards(files, 5, timings)).toEqual(planShards([...files].reverse(), 5, timings));
    const plan = planShards([...files, 'brand-new.test.ts'], 5, timings) as { files: string[] }[];
    expect(plan.flatMap((s) => s.files)).toContain('brand-new.test.ts');
  });

  it('puts the longest file first into the lightest shard', () => {
    const plan = planShards(['a', 'b', 'c', 'd'], 2, { a: 10, b: 6, c: 5, d: 1 }) as { files: string[]; seconds: number }[];
    expect(plan.map((s) => s.files)).toEqual([['a', 'd'], ['b', 'c']]);
  });

  it('reads --shard i/n, and refuses a shard outside 1..n', () => {
    expect(shardArg(['--shard', '2/5'])).toEqual({ index: 2, total: 5 });
    expect(shardArg(['--shard=5/5', '--bail'])).toEqual({ index: 5, total: 5 });
    expect(shardArg(['--bail'])).toBeNull();
    expect(() => shardArg(['--shard', '6/5'])).toThrow();
    expect(() => shardArg(['--shard', '0/5'])).toThrow();
    expect(withoutShardArg(['--shard', '2/5', '--bail', '--shard=1/2', '--walk', 'parts', '--no-prune'])).toEqual(['--bail', '--no-prune']);
  });

  it('the timings name only files that exist', () => {
    const all: string[] = allIntegrationFiles();
    expect(Object.keys(timings).filter((f) => !all.includes(f))).toEqual([]);
  });
});

describe('the authorization walk, whole or in parts', () => {
  const walk = readFileSync(fileURLToPath(new URL('../integration/authz-walk.test.ts', import.meta.url)), 'utf8');
  const parts = WALK_PARTS as Record<string, string[]>;

  it('a run holds the walk whole or its parts, never both and never neither', () => {
    const whole: string[] = integrationFiles({ walk: 'whole' });
    const inParts: string[] = integrationFiles({ walk: 'parts' });
    expect(whole).toContain(WHOLE_WALK);
    expect(whole.filter((f) => f in parts)).toEqual([]);
    expect(inParts).not.toContain(WHOLE_WALK);
    expect(Object.keys(parts).every((f) => inParts.includes(f))).toBe(true);
    expect(new Set([...whole, ...inParts])).toEqual(new Set(allIntegrationFiles()));
    expect(() => integrationFiles({ walk: 'half' })).toThrow();
    expect(walkArg(['--walk', 'parts'])).toBe('parts');
    expect(walkArg(['--walk=whole'])).toBe('whole');
    expect(walkArg([])).toBe('whole');
  });

  it('the parts together run every pass the walk has, each once', () => {
    // Every pass the walk names: `runs('forms')`, and the ids/json pair it walks by name (`[['ids', false], …]`).
    const named = [...walk.matchAll(/runs\('(\w+)'\)|\['(\w+)', (?:true|false)\]/g)].map((m) => (m[1] ?? m[2])!);
    const passes = [...new Set(named)].sort();
    expect(passes).toEqual(expect.arrayContaining(['ids', 'json', 'mixed']));
    expect(passes.length).toBeGreaterThanOrEqual(6);
    const covered = Object.values(parts).flat();
    expect([...covered].sort()).toEqual(passes);
  });

  it('each part file runs the walk with its own passes, and the walk crawls A\'s forms in every part', () => {
    for (const [file, ps] of Object.entries(parts)) {
      const src = readFileSync(fileURLToPath(new URL(`../integration/${file}`, import.meta.url)), 'utf8');
      expect(src, file).toContain(`process.env['AUTHZ_WALK_ONLY'] = '${ps.join(',')}';`);
      expect(src, file).toContain("await import('./authz-walk.test.js');");
    }
    expect(walk).toContain(': await crawl(ws.A);');
    expect(walk).toMatch(/const \{ pages, forms, copies \} = reachOnly \?/);
    expect(walk).toContain("for (const [, all] of runs('forms') ? copies : new Map");
  });

  it('CI runs the parts on a pull request and the whole walk otherwise; a run without shards runs it whole', () => {
    const ci = read('.github/workflows/ci.yml');
    expect(ci).toContain("WALK: ${{ github.event_name == 'pull_request' && 'parts' || 'whole' }}");
    expect(ci).toContain('--walk "$WALK"');
    expect(ci).toContain('node tools/integration-shards.mjs --check "$SHARDS" --walk "$WALK"');
    const runner = read('tools/run-integration.mjs');
    expect(runner).toContain('`--exclude=tests/integration/${f}`');
  });
});

describe('CI runs every shard, and one check stands for them all', () => {
  const ci = read('.github/workflows/ci.yml');
  const shards = Number(/\n {2}SHARDS: (\d+)\n/.exec(ci)?.[1]);

  it('the matrix lists exactly 1..SHARDS, and nothing stops a shard because another failed', () => {
    expect(shards).toBeGreaterThan(1);
    const matrix = /\n {8}shard: \[([\d, ]+)\]\n/.exec(ci)?.[1]?.split(',').map((x) => Number(x.trim()));
    expect(matrix).toEqual(Array.from({ length: shards }, (_, i) => i + 1));
    expect(ci).toContain('fail-fast: false');
    expect(ci).toContain('run: node tools/run-integration.mjs --shard ${{ matrix.shard }}/${{ env.SHARDS }} --walk "$WALK"');
  });

  it('"integration (real Postgres)" needs every shard, runs even when one failed, and fails unless all passed', () => {
    const job = ci.slice(ci.indexOf('\n  integration:\n'));
    expect(job).toContain('name: integration (real Postgres)');
    expect(job).toContain('needs: integration-shard');
    expect(job).toContain('if: always()');
    expect(job).toContain('test "${{ needs.integration-shard.result }}" = "success"');
    expect(job).toContain('node tools/integration-shards.mjs --check "$SHARDS" --walk "$WALK"');
  });

  it('the runner checks a shard ran exactly the files it planned', () => {
    const runner = read('tools/run-integration.mjs');
    expect(runner).toContain('planned, not run');
    expect(runner).toContain('run, not planned');
  });
});
