import { markDetail } from '../../core/owner/brand.js';
import { esc } from '../web/layout.js';

/**
 * The multi-page site (the owner, 2026-12-04: "like intercom they have different pages that it explains each feature").
 * Ten pages under one bar: Home, five pages for the sales assistant, Books, Channels, Pricing, What stays yours, and
 * Help (every page's questions in one place). Each page has one address on the site host (`/inbox`) and the same page
 * under `/site` on any host (`/site/inbox`), the preview, marked noindex.
 */

export type SitePageSlug = 'inbox' | 'replies' | 'control' | 'orders' | 'copilot' | 'books' | 'channels' | 'pricing' | 'trust' | 'help';
export type SitePage = { readonly slug: SitePageSlug; readonly name: string; readonly line: string };

/** The sales assistant's five pages, in the Product menu's order. */
export const PRODUCT_PAGES: readonly SitePage[] = [
  { slug: 'inbox', name: 'Inbox', line: 'Every customer, from every channel, in one list' },
  { slug: 'replies', name: 'Replies', line: 'Written from your own products, prices and rules' },
  { slug: 'control', name: 'You decide', line: 'What goes out alone, and what waits for you' },
  { slug: 'orders', name: 'Orders and payments', line: 'From a customer’s yes to the money in your books' },
  { slug: 'copilot', name: 'Copilot', line: 'Ask about your customers and your sales' },
];
/** The other pages the bar and the footer lead to. */
export const OTHER_PAGES: readonly SitePage[] = [
  { slug: 'books', name: 'Books', line: 'Invoices, payments, bank and reports' },
  { slug: 'channels', name: 'Channels', line: 'Where your customers write' },
  { slug: 'pricing', name: 'Pricing', line: 'What it costs' },
  { slug: 'trust', name: 'What stays yours', line: 'The rules no setting changes' },
  { slug: 'help', name: 'Help', line: 'Every question, in one place' },
];
export const SITE_PAGES: readonly SitePage[] = [...PRODUCT_PAGES, ...OTHER_PAGES];
export const SITE_SLUGS: readonly SitePageSlug[] = SITE_PAGES.map((p) => p.slug);
export const pageOf = (slug: SitePageSlug): SitePage => SITE_PAGES.find((p) => p.slug === slug)!;

/** Where the site's pages live: at the root on a site host, under `/site` elsewhere (the preview). */
export type SiteBase = '' | '/site';
export const homeOf = (base: SiteBase): string => base || '/';
export const hrefOf = (base: SiteBase, slug: SitePageSlug): string => `${base}/${slug}`;

export type Chrome = {
  readonly base: SiteBase;
  /** The page this is, for `aria-current`; null on Home. */
  readonly current: SitePageSlug | null;
  readonly signIn: string;
  readonly go: { readonly href: string; readonly label: string; readonly short: string };
  readonly contact: string | null;
};

const mark = (): string => markDetail(200, null);
const cur = (c: Chrome, slug: SitePageSlug): string => (c.current === slug ? ' aria-current="page"' : '');

/** The bar: the mark (to Home), the Product menu, the other pages, Log in and the button. */
export function siteBar(c: Chrome): string {
  const productOn = PRODUCT_PAGES.some((p) => p.slug === c.current);
  const row = (p: SitePage) => `<a href="${esc(hrefOf(c.base, p.slug))}"${cur(c, p.slug)}><b>${esc(p.name)}</b><span>${esc(p.line)}</span></a>`;
  const top = (slug: SitePageSlug) => `<a class="nl" href="${esc(hrefOf(c.base, slug))}"${cur(c, slug)}>${esc(pageOf(slug).name)}</a>`;
  return `<a class="skip" href="#content">Skip to content</a>
<header class="nav wrap"><a class="brand" href="${esc(homeOf(c.base))}" aria-label="Nomi, home"${c.current === null ? ' aria-current="page"' : ''}>${mark()}<span>Nomi</span></a>
<nav class="r" aria-label="Main">
<details class="pm"><summary class="nl${productOn ? ' on' : ''}">Product</summary><div class="panel"><div class="pl"><p class="mh">Sales assistant</p>${PRODUCT_PAGES.map(row).join('')}</div>
<a class="ptile" href="${esc(hrefOf(c.base, 'trust'))}"><span class="pmk">${mark()}</span><b>What stays yours</b><span>The rules no setting changes, on every plan.</span></a></div></details>
${top('books')}${top('channels')}${top('pricing')}${top('help')}<a class="nl login" href="${esc(c.signIn)}">Log in</a><a class="btn w s" href="${esc(c.go.href)}">${esc(c.go.short)}</a>
<details class="mm"><summary aria-label="Menu"><i></i><i></i></summary><div class="mp">
<p class="mh">Sales assistant</p>${PRODUCT_PAGES.map(row).join('')}
<p class="mh">Nomi</p>${OTHER_PAGES.map(row).join('')}
<div class="ma"><a class="btn" href="${esc(c.go.href)}">${esc(c.go.label)}</a><a class="lnk" href="${esc(c.signIn)}">Log in</a></div></div></details>
</nav></header>`;
}

/** The closing band and the footer, on every page. `next` is the page to read after this one. */
export function siteEnd(c: Chrome, next: SitePageSlug | null): string {
  const col = (title: string, pages: readonly SitePage[]) =>
    `<div><h2>${esc(title)}</h2><ul>${pages.map((p) => `<li><a href="${esc(hrefOf(c.base, p.slug))}">${esc(p.name)}</a></li>`).join('')}</ul></div>`;
  const nx = next ? pageOf(next) : null;
  return `${nx ? `<section class="next"><div class="wrap"><a class="nx" href="${esc(hrefOf(c.base, nx.slug))}"><span>Next</span><b>${esc(nx.name)}</b><i>${esc(nx.line)}</i></a></div></section>` : ''}
<section class="end field" aria-labelledby="end-h"><div class="wrap"><div class="cols">
<div><h2 id="end-h">The last word<br>is <em>yours.</em></h2><div class="acts"><a class="btn w" href="${esc(c.go.href)}">${esc(c.go.label)}</a><a class="lnk" href="${esc(c.signIn)}">Log in</a></div></div>
<div class="big">${mark()}</div></div>
<footer class="foot"><div class="fc">${col('Product', PRODUCT_PAGES)}${col('Nomi', OTHER_PAGES)}
<div><h2>Legal</h2><ul><li><a href="/privacy">Privacy</a></li><li><a href="/terms">Terms</a></li><li><a href="/data-deletion">Your data</a></li><li><a href="/cookies">Cookies</a></li><li><a href="/refunds">Refunds</a></li>${c.contact ? `<li><a href="mailto:${esc(c.contact)}">Contact</a></li>` : ''}</ul></div></div>
<p class="fl"><a class="brand" href="${esc(homeOf(c.base))}" aria-label="Nomi, home">${mark()}<span>Nomi</span></a><span>Answers your customers. Keeps your books.</span></p></footer>
</div></section>`;
}
