/**
 * RULE 193 — THE WEBSITE CHAT KNOWS THE PAGE THE CUSTOMER IS LOOKING AT.
 *
 * The widget sends the path of the shop's page it is open on (rule 179: the path only, at most 200 characters). A
 * customer on `/products/rose-lip-oil` who asks "is this one in stock?" means the rose lip oil. Two things are read
 * from the page, and neither is the page's own text:
 *
 *  - the products its address names: the address's last words ("rose lip oil") searched in the shop's OWN catalogue,
 *    exactly as a customer's words are. Only a product the catalogue returns can be meant; the address never names one
 *    by itself.
 *  - the facts the owner approved from that very page when the site was read (rule 175): her knowledge, nothing new.
 *
 * Nothing fetched from the shop's site in the turn ever reaches a model: an address is a visitor's to send, and a
 * page's words are its author's, so neither is an instruction. The path reaches the analyser as a quoted label only,
 * cleaned to the characters an address is made of.
 *
 * Pure: no I/O, no clock. The caller says how old the page note is.
 */

/** A page noted longer ago than this is not where the customer is now. */
export const PAGE_FRESH_MS = 30 * 60_000;

/** Address words that name a kind of page, never a product: `/products/…`, `/en/…`, `/collections/…`. */
const GENERIC = new Set([
  'products', 'product', 'produit', 'produits', 'producto', 'productos', 'p', 'item', 'items', 'shop', 'store', 'boutique',
  'tienda', 'collections', 'collection', 'category', 'categories', 'c', 'catalog', 'catalogue', 'pages', 'page', 'blogs',
  'blog', 'news', 'article', 'articles', 'post', 'posts', 'cart', 'checkout', 'account', 'login', 'search', 'all',
  'home', 'index', 'en', 'fr', 'es', 'ar', 'zh', 'de', 'it', 'pt', 'nl', 'ja', 'ko', 'us', 'uk', 'gb', 'ca', 'au', 'eu',
  'www', 'html', 'htm', 'php', 'aspx', 'variant', 'variants', 'view', 'details', 'detail', 'dp', 'gp',
]);

/** Address parts that open a list of many products, and parts that open one product's page. */
const LISTS: ReadonlySet<string> = new Set(['collections', 'collection', 'category', 'categories', 'c', 'catalog', 'catalogue', 'tag', 'tags', 'shop', 'store', 'boutique', 'tienda', 'search', 'brands', 'brand']);
const ONE: ReadonlySet<string> = new Set(['products', 'product', 'produit', 'produits', 'producto', 'productos', 'p', 'item', 'items', 'dp', 'gp']);

/** Pages that show no one product, whatever their address's last word. */
const NOT_A_PRODUCT = /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:cart|checkout|account|login|search|pages|policies|blogs?|contact|about|faq)(?:\/|$)/i;

/** The shop's path as a label a model may read: the characters an address is made of, nothing else. */
export function pathLabel(path: string): string {
  return path.replace(/[^A-Za-z0-9/._~%-]/g, '').slice(0, 200) || '/';
}

/**
 * The words of an address that may name a product, for a catalogue search: "/products/rose-lip-oil?variant=4" →
 * "rose lip oil". Null when the address names none (the home page, a cart, a policy page, `/collections/all`).
 */
export function productWords(path: string): string | null {
  const clean = path.split(/[?#]/)[0] ?? '';
  if (NOT_A_PRODUCT.test(clean)) return null;
  const parts = clean.split('/').filter((s) => s.length > 0);
  // A collection or category page lists many products: it names none, unless a product's own part follows
  // ("/collections/lips/products/rose-lip-oil").
  const lastKind = (set: ReadonlySet<string>): number => parts.reduce((at, p, i) => set.has(p.toLowerCase()) ? i : at, -1);
  if (lastKind(LISTS) > lastKind(ONE)) return null;
  // The last part that is a word, not a kind of page and not a number or an id.
  for (let i = parts.length - 1; i >= 0; i--) {
    let seg = parts[i]!;
    try { seg = decodeURIComponent(seg); } catch { /* kept as sent */ }
    seg = seg.replace(/\.(?:html?|php|aspx)$/i, '');
    const words = seg.split(/[-_+.\s]+/)
      .filter((w) => w.length > 0 && !/^\d+$/.test(w) && !/^[0-9a-f]{8,}$/i.test(w) && !/^[a-z]{0,2}\d{3,}$/i.test(w));
    if (words.length === 0 || (words.length === 1 && GENERIC.has(words[0]!.toLowerCase()))) continue;
    const text = words.join(' ').trim();
    return text.length >= 3 ? text.slice(0, 80) : null;
  }
  return null;
}

/** A reading's address is this page: same host (one of the shop's own) and the same path, a last "/" aside. */
export function isThisPage(source: string, path: string, hosts: readonly string[]): boolean {
  let url: URL;
  try { url = new URL(source); } catch { return false; }
  const host = url.hostname.toLowerCase();
  const own = hosts.some((h) => { const x = h.toLowerCase(); return host === x || host === `www.${x}` || `www.${host}` === x; });
  if (!own) return false;
  const norm = (p: string): string => { let d = p; try { d = decodeURI(p); } catch { /* as sent */ } return d.replace(/\/+$/, '').toLowerCase() || '/'; };
  return norm(url.pathname) === norm(path.split(/[?#]/)[0] ?? '');
}

/** The note is recent enough to be where the customer is now. */
export function pageIsFresh(notedAt: Date, now: Date): boolean {
  return now.getTime() - notedAt.getTime() <= PAGE_FRESH_MS && notedAt.getTime() <= now.getTime() + 60_000;
}

/** The customer's page now: its path, and the facts the owner approved from it (business-level, her own words). */
export type VisitorPageNow = {
  readonly path: string;
  readonly facts: readonly { readonly id: string; readonly kind: string; readonly label: string; readonly content: string; readonly source: string }[];
};
