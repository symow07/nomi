import { expect, it } from 'vitest';
import { sourceSection } from './source-section.js';
// @ts-expect-error Plain JavaScript so the checker runs before the project is built.
import { sourceUsage } from '../../tools/lib/source-usage.mjs';

it('ignores comments, unrelated property names, strings and shadowed bindings', () => {
  const result = sourceUsage(`
    export function send() {}
    // send(); import './fake.js'
    const note = "send and import('./unused.js')";
    function preview(send: () => void) { send(); }
    const view = { send: preview };
  `);
  expect(result.exports).toEqual([{ name: 'send', kind: 'function', used: false }]);
  expect(result.imports.size).toBe(0);
});

it('recognizes same-file use, aliases, namespace access and re-exports', () => {
  const result = sourceUsage(`
    import { read as load } from './db.js';
    import * as ui from './view.js';
    export { send as deliver } from './queue.js';
    export const page = () => ui.render(load());
    const route = { page };
  `);
  expect(result.exports).toContainEqual({ name: 'page', kind: 'const', used: true });
  expect(result.imports.get('./db.js')).toEqual(new Set(['read']));
  expect(result.imports.get('./view.js')).toEqual(new Set(['render']));
  expect(result.imports.get('./queue.js')).toEqual(new Set(['send']));
});

it('follows lazy imports in both graph and symbol checks', () => {
  const source = `
    const { proposeDue: due } = await import('./spending.js');
    const jobs = await import('./jobs.js');
    jobs.run(due);
    (await import('./tasks.js')).start();
  `;
  expect([...sourceUsage(source, false).imports.keys()]).toEqual(['./spending.js', './jobs.js', './tasks.js']);
  expect(sourceUsage(source).imports).toEqual(new Map([
    ['./spending.js', new Set(['proposeDue'])],
    ['./jobs.js', new Set(['run'])],
    ['./tasks.js', new Set(['start'])],
  ]));
});

it('rejects missing and reversed test boundaries', () => {
  expect(() => sourceSection('begin', 'begin', 'end')).toThrow('Missing end');
  expect(() => sourceSection('end', 'begin', 'end')).toThrow('Missing start');
  expect(() => sourceSection('end begin', 'begin', 'end')).toThrow('Missing end');
});
