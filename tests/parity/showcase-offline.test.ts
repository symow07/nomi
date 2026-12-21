import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it.each(['university', 'halden'])('builds %s demo data without npx, a database or a populated npm cache', (name) => {
  const scratch = mkdtempSync(join(tmpdir(), 'nomi offline '));
  try {
    // Only the local compiler is available. The parent checkout may already
    // have cached a TypeScript runner, which would hide a clean-install failure.
    const summary = execFileSync(process.execPath, ['--input-type=module', '-e', `
      import { showcaseSql } from './tools/lib/showcase-sql.mjs';
      const sql = await showcaseSql(process.argv[1]);
      console.log(JSON.stringify({
        people: sql.includes('insert into people'),
        conversations: sql.includes('insert into conversations'),
        workspace: sql.includes(process.argv[1] === 'university' ? '2e5a0000-' : '5d0e0000-')
      }));
    `, name], {
      encoding: 'utf8',
      env: { HOME: scratch, TMPDIR: scratch, PATH: scratch, npm_config_offline: 'true' },
    });
    expect(JSON.parse(summary)).toEqual({ people: true, conversations: true, workspace: true });
    expect(readdirSync(scratch).filter((f) => f.startsWith('nomi-showcase-'))).toEqual([]);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}, 30_000);
