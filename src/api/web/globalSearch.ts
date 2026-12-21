import { sql } from 'kysely';
import { instagramField } from '../../db/customerFields.js';
import type { Tx } from '../../db/client.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { conversationUrl } from '../../core/owner/addresses.js';
import { esc } from './layout.js';
import { t, viewerRole, booksShown, paymentLinksShown } from './say.js';
import { GO, solarSvg } from './icons.js';
import { searchSettings, foldText } from './settingsSearch.js';
import { GUIDES, guideTitle, guideLines, type GuideId } from './helpTopics.js';

/**
 * JURY FIX E5 (2026-12-07) — ONE SEARCH FOR THE WHOLE WORKSPACE, at the foot of the rail (`/app/search`). The findings
 * (IA-17, IA-M2, DESIGN-M8): the only search box was "Search customers", and products, orders, invoices, settings and
 * help could not be searched from anywhere. One field finds, in this order:
 *
 *   · customers — by name, e-mail or phone (the Customers list's own fields); never one marked "not a customer";
 *   · conversations — by the words a customer wrote (thread C's C10 owns the Inbox's own search; this is the workspace's);
 *   · products — by name or SKU, active ones;
 *   · orders — by their reference or tracking reference;
 *   · invoices — by number or the customer's name, where Books is on and the viewer may read it;
 *   · settings — Settings search's own index (S2), as the viewer may see it;
 *   · help — every guide whose title or lines hold the words.
 *
 * Read under the workspace's own row-level scope (`withTenantTx`). At most six of each; nothing is logged.
 */
export const SEARCH_MAX = 80;
const EACH = 6;

export type SearchHit = { readonly href: string; readonly title: string; readonly detail?: string | undefined };
export type WorkspaceHits = {
  readonly customers: readonly SearchHit[];
  readonly conversations: readonly SearchHit[];
  readonly products: readonly SearchHit[];
  readonly orders: readonly SearchHit[];
  readonly invoices: readonly SearchHit[];
};

/** A LIKE pattern that matches the words literally: `%`, `_` and `\` are themselves. */
export const likeOf = (q: string): string => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** A customer's words around the match, short enough for one line. */
export function snippet(text: string, q: string, room = 70): string {
  const at = text.toLocaleLowerCase().indexOf(q.toLocaleLowerCase());
  const flat = text.replace(/\s+/g, ' ');
  if (at < 0 || flat.length <= room) return flat.slice(0, room);
  const start = Math.max(0, Math.min(at - 20, flat.length - room));
  return `${start > 0 ? '…' : ''}${flat.slice(start, start + room).trim()}${start + room < flat.length ? '…' : ''}`;
}

export async function searchWorkspace(tx: Tx, query: string, o: { readonly invoices: boolean }): Promise<WorkspaceHits> {
  const q = query.trim().slice(0, SEARCH_MAX);
  if (!q) return { customers: [], conversations: [], products: [], orders: [], invoices: [] };
  const like = likeOf(q);
  const customers = (await sql<{ id: string; name: string | null; email: string | null; phone: string | null; instagram: string | null }>`
    select id::text as id, display_name as name, email, phone, ${instagramField(sql`clients.id`)} as instagram from clients
     where not_customer_at is null
       and (display_name ilike ${like} or email ilike ${like} or phone ilike ${like} or ${instagramField(sql`clients.id`)} ilike ${like})
     order by last_seen_at desc nulls last limit ${EACH}`.execute(tx)).rows;
  const conversations = (await sql<{ id: string; name: string | null; text: string }>`
    select distinct on (c.id) c.id::text as id, cl.display_name as name, coalesce(m.text_content, m.transcription) as text
      from messages m join conversations c on c.id = m.conversation_id join clients cl on cl.id = c.client_id
     where m.direction = 'inbound' and cl.not_customer_at is null and not c.owner_testing
       and (m.text_content ilike ${like} or m.transcription ilike ${like})
     order by c.id, m.sent_at desc limit ${EACH}`.execute(tx)).rows;
  const products = (await sql<{ id: string; name: string; sku: string | null }>`
    select id::text as id, name, sku from products
     where is_active and (name ilike ${like} or sku ilike ${like})
     order by name limit ${EACH}`.execute(tx)).rows;
  const orders = (await sql<{ id: string; ref: string | null; name: string | null }>`
    select o.id::text as id, o.order_reference as ref, cl.display_name as name from orders o left join clients cl on cl.id = o.client_id
     where o.order_reference ilike ${like} or o.tracking_reference ilike ${like}
     order by o.created_at desc limit ${EACH}`.execute(tx)).rows;
  const invoices = o.invoices ? (await sql<{ id: string; year: number | null; number: number | null; party: string | null }>`
    select id::text as id, year, number, party_name as party from invoices
     where party_name ilike ${like} or ('F-' || year || '-' || lpad(number::text, 4, '0')) ilike ${like} or number::text = ${q}
     order by created_at desc limit ${EACH}`.execute(tx)).rows : [];
  return {
    customers: customers.map((r) => ({ href: `/app/customers/${r.id}`, title: r.name ?? r.email ?? r.phone ?? r.instagram ?? '—', detail: r.email ?? r.phone ?? r.instagram ?? undefined })),
    conversations: conversations.map((r) => ({ href: conversationUrl(r.id), title: r.name ?? '—', detail: snippet(r.text, q) })),
    products: products.map((r) => ({ href: `/app/products/${r.id}`, title: r.name, detail: r.sku ?? undefined })),
    orders: orders.map((r) => ({ href: `/app/orders/${r.id}`, title: r.ref ?? '—', detail: r.name ?? undefined })),
    invoices: invoices.map((r) => ({ href: `/app/books/invoices/${r.id}`,
      title: r.year !== null && r.number !== null ? `F-${r.year}-${String(r.number).padStart(4, '0')}` : '—', detail: r.party ?? undefined })),
  };
}

/** Every guide whose title or lines hold all the words, in the viewer's language or in English. */
export function searchHelp(locale: Locale, query: string): readonly GuideId[] {
  const q = foldText(query);
  if (!q) return [];
  const words = q.split(' ');
  return (Object.keys(GUIDES) as GuideId[]).filter((id) => {
    const text = [locale, 'en' as Locale].map((l) => foldText([t(l, guideTitle(id)), ...guideLines(id).map((k) => t(l, k))].join(' ')));
    return text.some((x) => words.every((w) => x.includes(w)));
  });
}

const group = (locale: Locale, key: MessageKey, hits: readonly SearchHit[]): string => hits.length === 0 ? ''
  : `<section class="gs-group sa-menu" aria-labelledby="gs-${key}"><h2 class="sa-menu-h" id="gs-${key}">${esc(t(locale, key))}</h2>`
    + `<ul class="sa-index-list">${hits.map((h) => `<li><a href="${esc(h.href)}"><span class="sa-menu-words"><bdi>${esc(h.title)}</bdi>${
      h.detail ? `<span class="sa-menu-desc"><bdi>${esc(h.detail)}</bdi></span>` : ''}</span>${GO}</a></li>`).join('')}</ul></section>`;

/** Match complete task names in either vocabulary. Keep account records and page links distinct. */
function taskLinks(locale: Locale, query: string): SearchHit[] {
  const q = foldText(query).replace(/\b(?:a|an|the)\s+/gu, '');
  if (!q) return [];
  const matches = (...keys: MessageKey[]) => keys.some(key => [locale, 'en' as const].some(l => foldText(t(l, key)) === q));
  const hits: SearchHit[] = [];
  const alias = (key: MessageKey) => [locale, 'en' as const].some(l => t(l, key).split(',').some(word => foldText(word) === q));
  if (viewerRole() !== 'accountant' && (matches('savedReplies.title') || alias('discover.replies'))) {
    hits.push({ href: '/app/inbox/replies', title: t(locale, 'savedReplies.title') });
  }
  if (viewerRole() !== 'accountant') {
    if (alias('discover.draftSearch') || matches('queue.drafts')) hits.push({href:'/app/inbox?filter=drafts',title:t(locale,'queue.drafts')});
    if (alias('discover.expiredSearch') || matches('queue.expired','discover.wait')) hits.push({href:'/app/inbox?filter=expired',title:t(locale,'discover.wait')});
    if (matches('discover.action')) hits.push({href:'/app/inbox?filter=personal',title:t(locale,'discover.action')});
  }
  if (viewerRole() !== 'owner') return hits;
  if (alias('discover.importPeople')) hits.push({ href: '/app/customers/import', title: t(locale,'side.import'), detail: t(locale,'customers.all') });
  if (alias('discover.download')) hits.push({ href: '/app/customers#customer-download', title: t(locale,'customers.all'), detail: t(locale,'discover.exportList') });
  if (matches('customers.orders')) hits.push({ href: '/app/customers/orders', title: t(locale,'customers.orders') });
  if (matches('customers.feedback')) hits.push({ href: '/app/customers/feedback', title: t(locale,'customers.feedback') });
  if (alias('discover.merge') || matches('customerTasks.link', 'discover.link')) {
    hits.push({ href: '/app/customers', title: t(locale, 'discover.link'), detail: t(locale, 'discover.linkHelp') });
  }
  if (alias('discover.priceWords')) hits.push({ href: '/app/products', title: t(locale,'discover.editPrice'), detail: t(locale,'nav.products') });
  if (alias('discover.add') || matches('products.add')) hits.push({ href: '/app/products/add', title: t(locale, 'products.add') });
  if (alias('discover.import') || matches('shop.import')) hits.push({ href: '/app/products/add#pa-choose', title: t(locale, 'shop.import'), detail: t(locale, 'nav.products') });
  if (paymentLinksShown() && (alias('discover.paylink') || matches('paymentLinks.title'))) hits.push({ href: '/app/payments/stripe', title: t(locale, 'paymentLinks.title') });
  if (alias('discover.pause') || alias('discover.start')) hits.push({ href: '/app/assistant/go-live', title: t(locale, 'business.row.live') });
  if (matches('shop.reports', 'nav.reports')) hits.push({ href: '/app/results', title: t(locale,'nav.reports') });
  if (!booksShown()) {
    if (alias('discover.invoice') || matches('booksArea.newInvoice', 'books.invoices.new')) {
      hits.push({ href: '/app/settings/books/switch?from=invoice', title: t(locale,'discover.setup'), detail: t(locale,'booksOn.nav') });
    }
    return hits;
  }
  if (alias('discover.expense') || matches('booksInvoiceForm.expense')) hits.push({ href: '/app/books/spending#bill', title: t(locale, 'booksInvoiceForm.expense') });
  if (alias('discover.invoice') || matches('booksArea.newInvoice', 'books.invoices.new')) hits.push({ href: '/app/books/invoices/new', title: t(locale, 'books.invoices.new') });
  if (matches('shop.pay','booksArea.getPaid','booksArea.newInvoice')) {
    hits.push({ href: '/app/books/invoices', title: t(locale,'booksArea.getPaid'), detail: t(locale,'shop.pay') });
  }
  if (matches('shop.reports','booksArea.reports')) {
    hits.push({ href: '/app/books/reports', title: t(locale,'booksArea.reports') });
  }
  return hits;
}

/** The search page: the field, then what was found in each kind, or one line saying nothing was. */
export function renderSearch(locale: Locale, query: string, hits: WorkspaceHits | null): string {
  const q = query.trim().slice(0, SEARCH_MAX);
  const form = `<form class="search-form" method="get" action="/app/search" role="search">
    <label for="gs-q" class="sr">${esc(t(locale, 'search.label'))}</label>
    <div class="search-row"><span class="search-field">${solarSvg('search-ic', 'magnifier', 20)}<input id="gs-q" name="q" type="search" value="${esc(q)}" maxlength="${SEARCH_MAX}" autocomplete="off" dir="auto" enterkeyhint="search" placeholder="${esc(t(locale, 'search.placeholder'))}"${q ? '' : ' autofocus'} /></span>
    <button class="btn" type="submit">${esc(t(locale, 'search.go'))}</button></div></form>`;
  const head = `<h1 class="page">${esc(t(locale, 'search.title'))}</h1>`;
  if (!q || !hits) return `<div class="search-page">${head}${form}<p class="muted">${esc(t(locale, 'search.empty'))}</p></div>`;
  const tasks = taskLinks(locale, q);
  const settings = searchSettings(locale, q).filter(e => !tasks.length || (e.id !== 'billing' && e.id !== 'ownKey' && !tasks.some(hit => hit.href === e.href))).map((e) => ({ href: e.href, title: t(locale, e.label), detail: e.page ? t(locale, e.page) : undefined }));
  const help = searchHelp(locale, q).map((id) => ({ href: `/app/help?q=${encodeURIComponent(q)}#guide-${id}`, title: t(locale, guideTitle(id)) }));
  const body = group(locale, 'nav.sections', tasks) + group(locale, 'search.g.customers', hits.customers) + group(locale, 'search.g.conversations', hits.conversations)
    + group(locale, 'search.g.products', hits.products) + group(locale, 'search.g.orders', hits.orders)
    + group(locale, 'search.g.invoices', hits.invoices) + group(locale, 'search.g.settings', settings) + group(locale, 'search.g.help', help);
  return `<div class="search-page">${head}${form}<div class="gs-results" aria-live="polite">${body
    || `<p class="muted" role="status">${esc(t(locale, 'search.none', { q }))}</p>`}</div></div>`;
}
