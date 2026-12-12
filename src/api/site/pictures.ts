import { readdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

/**
 * THE APP, AS IT IS (rule 171; the owner, 2026-12-12: "take the dashboard the way it is. The sizes of everything should
 * be the same, and make it like a big running business"). The site shows pictures of the running app, taken by
 * `tools/site-shots.mjs` from the local demo shop (Halden Studio, grown: its customers, product photos, orders and
 * invoices), never from a real workspace. Each is taken twice: in a desk window of 1280 by 800 and in a phone's of 350
 * by 720, each at twice the pixels for sharp screens and once for the rest.
 *
 * Shown at their own size, never larger (the owner's rule, 2026-12-01): the page gives the desk picture 1280 pixels
 * where the window has them, and a narrower window shows it smaller; a phone shows the phone picture at 350. No device
 * around them and no cursor on them.
 *
 * Served from the build's `assets/site/`, only names of the folder's one shape, with an address that carries the
 * file's content so it may be kept for a year.
 */
export const SHOT_NAMES = ['sale', 'today', 'inbox', 'reply', 'control', 'orders', 'products', 'copilot', 'books'] as const;
export type ShotName = (typeof SHOT_NAMES)[number];
export const SHOT_SIZE = { desk: { width: 1280, height: 800 }, phone: { width: 350, height: 720 } } as const;

const DIR = new URL('../../../assets/site/', import.meta.url);
const NAME = new RegExp(`^(${SHOT_NAMES.join('|')})\\.(desk|phone)(\\.1x)?\\.webp$`);
const FILES: ReadonlyMap<string, { readonly body: Buffer; readonly version: string }> = (() => {
  const found = new Map<string, { body: Buffer; version: string }>();
  try {
    for (const f of readdirSync(DIR).filter((n) => NAME.test(n))) {
      const body = readFileSync(new URL(f, DIR));
      found.set(f, { body, version: createHash('sha256').update(body).digest('hex').slice(0, 12) });
    }
  } catch { /* no pictures in this build: the figures still hold their place */ }
  return found;
})();

/** A site picture by its exact name, or null. */
export function sitePictureAt(file: string): { readonly body: Buffer; readonly version: string } | null {
  return FILES.get(file) ?? null;
}

const src = (file: string): string => `/assets/site/${file}${FILES.has(file) ? `?v=${FILES.get(file)!.version}` : ''}`;

/**
 * One picture of the app: the phone's below 700 pixels, the desk's above, each with its size written so the page
 * keeps its place while it loads. `alt` says what the picture shows; `near` marks one near the top of a page, loaded
 * at once instead of when it is scrolled to.
 */
export function shot(name: ShotName, alt: string, near = false): string {
  const d = SHOT_SIZE.desk, p = SHOT_SIZE.phone;
  return `<figure class="shot"><picture>`
    + `<source media="(max-width:700px)" width="${p.width}" height="${p.height}" srcset="${src(`${name}.phone.1x.webp`)} 1x, ${src(`${name}.phone.webp`)} 2x">`
    + `<img src="${src(`${name}.desk.1x.webp`)}" srcset="${src(`${name}.desk.1x.webp`)} 1x, ${src(`${name}.desk.webp`)} 2x" width="${d.width}" height="${d.height}" alt="${alt.replace(/"/g, '&quot;')}"${near ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`
    + `</picture></figure>`;
}
