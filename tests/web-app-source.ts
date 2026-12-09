import { readFileSync } from 'node:fs';

/**
 * The owner's web surface as one text: `app.ts` (the kit every route shares, and the order the areas are
 * registered in) followed by each area's routes file in that order. Until 2026-12-09 this was one 12,000-line
 * file, and the tests that hold a route to its guard by reading the source read that file; they read this.
 */
const DIR = new URL('../src/api/web/', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, DIR), 'utf8');

let whole: string | null = null;
export function webAppSource(): string {
  if (whole === null) {
    const app = read('app.ts');
    const areas = [...app.matchAll(/^import \{ register\w+Routes \} from '\.\/(routes\w+)\.js';$/gm)].map((m) => `${m[1]}.ts`);
    if (areas.length === 0) throw new Error('web-app-source: app.ts registers no routes file — has the layout changed?');
    whole = [app, ...areas.map(read)].join('\n');
  }
  return whole;
}
