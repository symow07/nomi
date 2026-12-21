import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

/** Compile the fixtures with the installed compiler, even with an empty npm cache. */
export async function showcaseSql(name) {
  if (name !== 'university' && name !== 'halden') throw new Error('Unknown showcase');
  const out = mkdtempSync(join(tmpdir(), 'nomi-showcase-'));
  try {
    writeFileSync(join(out, 'package.json'), '{"type":"module"}');
    execFileSync(process.execPath, [
      join(root, 'node_modules/typescript/bin/tsc'), '--ignoreConfig', '--strict',
      '--target', 'ES2022', '--module', 'ESNext', '--moduleResolution', 'bundler',
      '--types', 'node', '--skipLibCheck', '--rootDir', 'tools', '--outDir', out,
      'tools/showcase/' + name + '.ts',
    ], { cwd: root, stdio: 'inherit' });
    const fixture = await import(pathToFileURL(join(out, 'showcase', name + '.js')).href);
    const photos = new Map();
    for (const dir of ['tools/site-demo-photos', 'tools/showcase/photos']) {
      const folder = join(root, dir);
      for (const file of readdirSync(folder, { recursive: true })) {
        if (file.endsWith('.jpg')) photos.set(file, readFileSync(join(folder, file)));
      }
    }
    return fixture.showcaseSql(photos);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}
