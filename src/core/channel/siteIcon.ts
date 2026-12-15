/**
 * Rule 197 — THE SHOP'S OWN ICON in the website chat's head: the one its site already shows in the browser's tab.
 *
 * The owner, 2026-12-15: the chat "should stick to the favicon of whatever client". So the head reads the site's own
 * icon first; the business's invoice logo stands in only when the site has none we can read, and the first letter of
 * its name when there is neither. Pure: which addresses to try, in order, and which answers are a picture we keep.
 */

/** At most this many bytes are kept for one icon. */
export const ICON_MAX_BYTES = 512 * 1024;

const TYPES = new Map<string, string>([
  ['image/png', 'image/png'], ['image/jpeg', 'image/jpeg'], ['image/webp', 'image/webp'], ['image/gif', 'image/gif'],
  ['image/x-icon', 'image/x-icon'], ['image/vnd.microsoft.icon', 'image/x-icon'], ['image/svg+xml', 'image/svg+xml'],
]);

/** The picture type an answer may be kept as, or null. */
export function iconType(contentType: string, url: string): string | null {
  const t = contentType.split(';')[0]!.trim().toLowerCase();
  if (TYPES.has(t)) return TYPES.get(t)!;
  // Some servers answer an .ico with a generic type.
  if ((t === 'application/octet-stream' || t === '') && /\.ico(\?|$)/i.test(url)) return 'image/x-icon';
  return null;
}

const attr = (tag: string, name: string): string | null => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : null;
};

/**
 * The icons a page names, best first: the larger the drawing the sharper it sits in a 36 px tile, so a touch icon
 * (180 px) comes before a sized icon by its size, an unsized one (three at most), then always the site's
 * `/favicon.ico`. Only https
 * addresses on the public web are returned (the fetch checks each again).
 */
export function iconCandidates(html: string, pageUrl: string): readonly string[] {
  const found: { href: string; score: number }[] = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = (attr(tag, 'rel') ?? '').toLowerCase().split(/\s+/);
    const href = attr(tag, 'href');
    if (!href) continue;
    const touch = rel.includes('apple-touch-icon') || rel.includes('apple-touch-icon-precomposed');
    if (!touch && !rel.includes('icon')) continue;
    const sizes = (attr(tag, 'sizes') ?? '').toLowerCase();
    const size = sizes === 'any' ? 512 : Math.max(0, ...[...sizes.matchAll(/(\d+)x\d+/g)].map((x) => Number(x[1])));
    found.push({ href, score: touch ? 1000 + (size || 180) : size || 32 });
  }
  const out: string[] = [];
  const add = (href: string) => {
    try {
      const u = new URL(href.trim(), pageUrl);
      if (u.protocol === 'https:' && !out.includes(u.href)) out.push(u.href);
    } catch { /* not an address */ }
  };
  for (const f of found.sort((a, b) => b.score - a.score)) { if (out.length < 3) add(f.href); }
  add('/favicon.ico');
  return out;
}
