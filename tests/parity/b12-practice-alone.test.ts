import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { CAPABILITIES } from '../../src/core/conversation/autonomy.js';

/**
 * B12's leftover (jury fix, thread B) — Practice "as if sending alone" lifts EVERY kind, order_status included: the
 * newest practice_refresh lists each capability the ladder knows.
 */
describe('Practice "as if sending alone" lists every kind', () => {
  it('the newest practice_refresh names every capability', () => {
    const files = readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort();
    const newest = files.filter((f) => readFileSync(`migrations/${f}`, 'utf8').includes('create or replace function practice_refresh')).at(-1)!;
    const body = readFileSync(`migrations/${newest}`, 'utf8');
    const fn = body.slice(body.lastIndexOf('create or replace function practice_refresh'));
    const alone = /from unnest\(array\[([^\]]+)\]\) as c;/.exec(fn)![1]!;
    for (const c of CAPABILITIES) expect(alone, c).toContain(`'${c}'`);
  });
});
