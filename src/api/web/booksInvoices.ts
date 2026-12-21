import { stateBlock, stateNext } from './stateBlock.js';
import {booksDay} from './booksOverview.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { filterBar } from './filterBar.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';
import { booksMay, type Viewer } from '../../core/conversation/people.js';
import { addDecimal, compareDecimal, mulDecimal, parseDecimal, signOf, subDecimal, type Decimal } from '../../core/types/decimal.js';
import { CURRENCIES, moneyFromRow } from '../../core/types/money.js';
import { owedOn, type BilledTo, type InvoiceRow, type InvoiceStatus, type InvoiceView } from '../../db/booksInvoices.js';
import type { CreditableLine, CreditNoteRow, CreditNoteView, CreditPreview } from '../../db/booksCreditNotes.js';
import { customInputs } from './booksFields.js';
import { partyFields } from './booksParties.js';

/** The ISO day `n` days after `iso` (a payment term's due date). */
const addDays = (iso: string, n: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};
import { formLines, tableFrame, cellLabel } from './booksEntries.js';
import { DATE_FORMATS, type LayoutGuess } from '../../core/books/statements.js';
import { registryLabelKey } from '../../core/books/registry.js';
import { invoiceMentions } from '../../core/books/countryPacks.js';
import { t } from './say.js';
import { BOOKS_FORM_JS, esc, back, conversationUrl, wordsHtml } from './layout.js';
import type { BusinessProfile } from './settings.js';
import { DOCUMENT_CHANNELS, type InvoiceSendHistory } from '../../db/invoiceSending.js';
import * as show from './values.js';

/**
 * C2 (Phase 5, item 5) — INVOICES ON THE PAGE: the list with each one's standing, one invoice with its lines, its
 * payments and what is still owed, and a new one. Issuing, discarding and recording a payment are the owner's; the
 * accountant sees all of it. An issued invoice offers no edit: what it says is what was issued.
 */
type Who = Viewer & { readonly kind?: 'team' | 'lead' | 'accountant' };
const mayPost = (v: Who) => booksMay({ id: v.id ?? '', name: '', ...v }, 'post');
const plainMoney = (locale: Locale, d: Decimal, currency: string): string => { const m = moneyFromRow(d, currency); return m ? show.money(locale, m) : d; };
const money = (locale: Locale, d: Decimal, currency: string) => esc(plainMoney(locale, d, currency));
// F19 — a date isolated as every value on an owner page is (rule 38).
const day = (locale: Locale, iso: string) => esc(show.isolate(locale, booksDay(locale,iso)));
const PILL: Record<InvoiceStatus, string> = { draft: 'warn', open: '', partly_paid: 'warn', paid: 'ok', overdue: 'bad', credited: 'muted', refund_due: 'warn', discarded: '' };
const status = (locale: Locale, s: InvoiceStatus) => `<span class="pill ${PILL[s]}">${esc(t(locale, `books.invoice.status.${s}` as MessageKey))}</span>`;

export type BooksDocumentContext = {
  readonly issuer?: Pick<BusinessProfile, 'name' | 'postalAddress' | 'contactEmail' | 'contactPhone' | 'identifiers' | 'packIds'>;
  readonly returnHref?: string;
  /** 0275 — when the business's logo last changed (its address carries it), or null: no logo, its name is set large. */
  readonly logo?: string | null;
  /** 0226 — sending the invoice to its customer: the switch, where it would go, and what went before. */
  readonly sending?: InvoiceSendingView;
  /** F18 — a draft being edited: its figures as the books last saved them, already formatted. */
  readonly savedTotal?: { readonly net: Decimal; readonly tax: Decimal; readonly total: Decimal; readonly currency: string };
  /** F20 — a credit note's page: its invoice, with what is still owed on it now. */
  readonly creditInvoice?: CreditInvoice;
};

/** F20 — the invoice a credit note is against, as its editor and its page say it: what is still owed on it now. */
export type CreditInvoice = { readonly id: string; readonly key: string; readonly party: string; readonly currency: string; readonly owed?: Decimal };
export const creditInvoiceOf = (v: InvoiceView): CreditInvoice => ({ id: v.id, key: v.key ?? '', party: v.party, currency: v.currency, owed: owedOn(v.total, v.credited, v.paid) });

/**
 * F20 — what this credit would come to and what it does to the invoice's balance, as a fragment: the editor draws it
 * beside Save and the preview route answers it as the lines change. `null` is "not yet" (a figure Save would send back),
 * never a guessed amount and never a zero.
 */
export function renderCreditTotal(locale: Locale, p: CreditPreview | null, inv: CreditInvoice): string {
  if (!p) return `<p class="caption muted">${esc(t(locale, 'booksCredit.notYet'))}</p>`;
  if (p.kind === 'nothing' || p.kind === 'missing') return `<p class="caption">${esc(t(locale, 'booksCredit.nothing'))}</p>`;
  if (p.kind === 'over') return `<p class="caption" role="status">${esc(t(locale, 'booksCredit.over', { line: show.count(locale, p.line) }))}</p>`;
  return `<dl class="bd-totals"><div class="row"><dt>${esc(t(locale, 'booksDocs.subtotal'))}</dt><dd>${money(locale, p.net, inv.currency)}</dd></div><div class="row"><dt>${esc(t(locale, 'booksDocs.tax'))}</dt><dd>${money(locale, p.tax, inv.currency)}</dd></div><div class="row"><dt>${esc(t(locale, 'booksCredit.total'))}</dt><dd><strong>${money(locale, p.total, inv.currency)}</strong></dd></div></dl>${creditEffect(locale, inv, p.total)}`;
}

/** F20 — what issuing a credit of `total` does to what is still owed on its invoice; said only when the owed amount is known. */
function creditEffect(locale: Locale, inv: CreditInvoice, total: Decimal): string {
  if (inv.owed === undefined) return '';
  const after = subDecimal(inv.owed, total);
  const now = plainMoney(locale, inv.owed, inv.currency);
  return `<p class="bd-effect">${esc(signOf(after) < 0
    ? t(locale, 'booksCredit.effectRefund', { invoice: inv.key, before: now, refund: plainMoney(locale, subDecimal('0' as Decimal, after), inv.currency) })
    : t(locale, 'booksCredit.effect', { invoice: inv.key, before: now, after: plainMoney(locale, after, inv.currency) }))}</p>`;
}

/**
 * 0226 — what the invoice's page knows about sending it: whether the workspace sends invoices from Nomi, the
 * conversation the order names (none for an invoice typed by hand) and its channel, and the sends and reminders so far.
 */
export type InvoiceSendingView = {
  readonly on: boolean;
  readonly conversationId: string | null;
  readonly channel: string | null;
  readonly history: InvoiceSendHistory;
  /** Jury fix I3 (0267) — the customer's address in the books: any issued invoice goes there by e-mail. */
  readonly email?: string | null;
};

/** The Send block on an issued invoice's page (owner only): one button, how it goes, and what went before. */
function sendingBlock(locale: Locale, v: InvoiceView, s: InvoiceSendingView, opts: BooksDocumentContext): string {
  const past = [
    ...s.history.sends.map((x) => `<li class="row"><span>${esc(t(locale, x.carried === 'pdf' ? 'invoice.send.wentPdf' : 'invoice.send.wentLink', { channel: channelName(locale, x.channel) }))}</span><span>${esc(show.dateYear(locale, x.at))}</span></li>`),
    ...s.history.reminders.map((x) => `<li class="row"><span>${esc(t(locale, x.sent ? 'booksSend.reminderSent' : 'booksSend.reminderDrafted'))}</span><span>${esc(show.dateYear(locale, x.at))}</span></li>`),
  ];
  const history = past.length ? `<ul class="rows">${past.join('')}</ul>` : '';
  // 0226: off, nothing goes from Nomi, and the page says where to turn it on.
  if (!s.on) return `<div class="block" id="send"><h2>${esc(t(locale, 'invoice.send.title'))}</h2><p>${esc(t(locale, 'invoice.send.off'))}</p><p><a class="deeper" href="/app/settings/books/invoices-out">${esc(t(locale, 'invoice.settings.title'))}</a></p>${history}</div>`;
  // Jury fix I3 (BOOKS-7, rule 142) — by e-mail to the customer's address, and into the order's chat where there is one.
  const viaEmail = s.email
    ? `<p>${esc(t(locale, 'booksSend.byEmail'))} <bdi>${esc(s.email)}</bdi></p>
      <form method="post" action="/app/books/invoices/${esc(v.id)}/send" class="pform">${documentReturnField(opts)}<input type="hidden" name="via" value="email" />
        <button class="btn send" type="submit">${esc(t(locale, 'booksSend.emailButton'))}</button></form>`
    : `<p>${esc(t(locale, 'booksSend.noEmail'))}</p>${v.partyId ? `<p><a class="deeper" href="/app/books/customers/${esc(v.partyId)}">${esc(t(locale, 'booksSend.addEmail'))}</a></p>` : ''}`;
  const viaChat = s.conversationId && s.channel
    ? `<p>${esc(t(locale, DOCUMENT_CHANNELS.includes(s.channel) ? 'invoice.send.howPdf' : 'invoice.send.howLink', { channel: channelName(locale, s.channel) }))}</p>
      <form method="post" action="/app/books/invoices/${esc(v.id)}/send" class="pform">${documentReturnField(opts)}<input type="hidden" name="via" value="chat" />
        <button class="btn${s.email ? '' : ' send'}" type="submit">${esc(t(locale, 'invoice.send.button'))}</button></form>
      <p><a class="deeper" href="${esc(conversationUrl(s.conversationId))}">${esc(t(locale, 'invoice.send.conversation'))}</a></p>` : '';
  const reminders = `<p class="caption muted">${esc(t(locale, 'booksSend.reminders'))}</p>`;
  const body = `${viaEmail}${viaChat}${reminders}`;
  return `<div class="block" id="send"><h2>${esc(t(locale, 'invoice.send.title'))}</h2>${body}${history}</div>`;
}
/** The channel's name as the conversation page says it (inbox.ts `channelName`), or the code where none is. */
const channelName = (locale: Locale, channel: string): string =>
  CHANNEL_NAME_KEYS.has(channel) ? t(locale, `conv.channel.${channel}` as MessageKey) : channel;
const CHANNEL_NAME_KEYS = new Set(['whatsapp', 'instagram', 'messenger', 'email', 'web_chat', 'telegram', 'tiktok', 'tiktok_shop']);
export type InvoiceListOptions = {
  readonly q?: string; readonly state?: string; readonly returnHref?: string;
  readonly page?: { readonly from: number; readonly to: number; readonly total: number; readonly next: string | null; readonly prev: string | null };
};
const INVOICE_FILTERS = ['all', 'draft', 'unpaid', 'overdue', 'paid', 'refund_due'] as const;
/** Only a bounded local list URL can be carried through a document action. */
export function invoiceReturnHref(raw: string | undefined): string {
  if (!raw || raw.length > 4096 || !raw.startsWith('/') || raw.startsWith('//')) return '/app/books/invoices';
  try {
    const url = new URL(raw, 'https://local.invalid');
    if (url.origin !== 'https://local.invalid' || url.pathname !== '/app/books/invoices') return '/app/books/invoices';
    const query = new URLSearchParams();
    const q = url.searchParams.get('q')?.trim().slice(0, 200); if (q) query.set('q', q);
    const state = url.searchParams.get('state'); if (state && INVOICE_FILTERS.some(s => s === state) && state !== 'all') query.set('state', state);
    const page = Number(url.searchParams.get('page')); if (Number.isSafeInteger(page) && page > 1) query.set('page', String(page));
    const hash = /^#invoice-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(url.hash) ? url.hash : '';
    return url.pathname + (query.size ? '?' + query : '') + hash;
  } catch { return '/app/books/invoices'; }
}
const documentReturnField = (opts: BooksDocumentContext): string => opts.returnHref ? `<input type="hidden" name="from" value="${esc(invoiceReturnHref(opts.returnHref))}">` : '';
const documentReturnQuery = (opts: BooksDocumentContext): string => opts.returnHref ? '?from=' + encodeURIComponent(invoiceReturnHref(opts.returnHref)) : '';
const invoiceStateLabel = (locale: Locale, state: typeof INVOICE_FILTERS[number]): string =>
  t(locale, state === 'all' ? 'booksDocs.all' : state === 'unpaid' ? 'booksDocs.unpaid' : `books.invoice.status.${state}`);

export function renderInvoices(locale: Locale, viewer: Who, rows: readonly InvoiceRow[], opts: InvoiceListOptions = {}): string {
  const query = new URLSearchParams(); if(opts.q) query.set('q',opts.q); if(opts.state) query.set('state',opts.state);
  const source = invoiceReturnHref(opts.returnHref ?? '/app/books/invoices' + (query.size ? '?' + query : '')).split('#')[0]!;
  const page = opts.page;
  // Jury fixes A5 (DESIGN-23): with no invoice at all, the page is its empty state alone: no filters over a list of none,
  // and "New invoice" said once, as the empty state's next step.
  const none = rows.length === 0 && !opts.q && !(opts.state && opts.state !== 'all') && (!page || page.total === 0);
  const filters = !none && (page || opts.q || opts.state) ? filterBar({locale,action:'/app/books/invoices',cls:'bd-filters',name:t(locale,'booksDocs.search'),search:{label:t(locale,'booksDocs.search'),control:`<input type="search" name="q" value="${esc(opts.q ?? '')}" placeholder="${esc(t(locale,'booksDocs.searchHint'))}">`},fields:[{label:t(locale,'booksDocs.state'),control:`<select name="state">${INVOICE_FILTERS.map(state=>`<option value="${state}"${state===(opts.state??'all')?' selected':''}>${esc(invoiceStateLabel(locale,state))}</option>`).join('')}</select>`}],submit:t(locale,'verb.apply'),clear:opts.q || opts.state && opts.state !== 'all' ? {href:'/app/books/invoices',label:t(locale,'booksDocs.clear')} : null,active:opts.state && opts.state !== 'all' ? 1 : 0}) : '';
  const pagerAt = (where:'above'|'below') => page && page.total > 0 && (page.prev || page.next) ? `<nav class="bd-pager bd-pager-${where}" aria-label="${esc(t(locale,where==='above'?'assistantArea.pagesAbove':'assistantArea.pagesBelow'))}">${page.prev?`<a href="${esc(invoiceReturnHref(page.prev))}">${esc(t(locale,'booksDocs.previous'))}</a>`:'<span></span>'}<span>${esc(t(locale,'booksDocs.range',{from:show.count(locale,page.from),to:show.count(locale,page.to),total:show.count(locale,page.total)}))}</span>${page.next?`<a href="${esc(invoiceReturnHref(page.next))}">${esc(t(locale,'booksDocs.next'))}</a>`:'<span></span>'}</nav>` : '';
  return `<section class="books-invoices"><h1 class="page">${esc(t(locale, 'books.invoices.title'))}</h1>
    ${mayPost(viewer) && !none ? `<p><a class="deeper" href="/app/books/invoices/new">${esc(t(locale, 'books.invoices.new'))}</a></p>` : ''}${filters}
    ${rows.length === 0 ? (opts.q || opts.state && opts.state !== 'all' ? stateBlock('nomatch', { heading: t(locale, 'state.invoices.none.h'), body: t(locale, 'state.invoices.none.p'), nextHtml: stateNext('/app/books/invoices', t(locale, 'booksDocs.clear')) }) : stateBlock('empty', { heading: t(locale, 'state.invoices.h'), body: t(locale, 'state.invoices.p'), nextHtml: mayPost(viewer) ? stateNext('/app/books/invoices/new', t(locale, 'books.invoices.new')) : stateNext('/app/books', t(locale, 'books.workbook.again')) })) : `${pagerAt('above')}${tableFrame(locale, t(locale, 'books.invoices.title'), 'bk-cards bd-inv')}<table><thead><tr><th scope="col">${esc(t(locale,'books.entry.number'))}</th><th scope="col">${esc(t(locale,'books.invoice.customer'))}</th><th scope="col">${esc(t(locale,'books.entry.date'))}</th><th scope="col">${esc(t(locale,'books.invoice.due'))}</th><th scope="col" class="num">${esc(t(locale,'books.entry.total'))}</th><th scope="col" class="num">${esc(t(locale,'books.invoice.owed'))}</th><th scope="col">${esc(t(locale,'booksInvoice.state'))}</th></tr></thead><tbody>${rows.map(r=>{
      const outstanding=owedOn(r.total,r.credited,r.paid);
      const issued=r.status!=='draft'&&r.status!=='discarded';
      const refund=issued&&signOf(outstanding)<0;
      const href='/app/books/invoices/'+encodeURIComponent(r.id)+(page||opts.returnHref?'?from='+encodeURIComponent(source+'#invoice-'+r.id):'');
      const owedKey:MessageKey=refund?'books.invoice.status.refund_due':'books.invoice.owed';
      return `<tr class="bd-inv-row" id="invoice-${esc(r.id)}"><td class="bk-key"${cellLabel(locale,'books.entry.number')}><a href="${esc(href)}"><bdi>${esc(r.key ?? t(locale,'books.entry.state.draft'))}</bdi></a></td><td class="bk-text"${cellLabel(locale,'books.invoice.customer')}><bdi>${esc(r.party)}</bdi></td><td class="bk-date"${cellLabel(locale,'books.entry.date')}><span>${day(locale,r.issueDate)}</span></td><td class="bk-date bd-due"${cellLabel(locale,'books.invoice.due')}><span>${r.dueDate?day(locale,r.dueDate):esc(t(locale,'booksDocs.noDue'))}</span></td><td class="num bd-total"${cellLabel(locale,'books.entry.total')}><span><bdi>${money(locale,r.total,r.currency)}</bdi></span></td><td class="num bd-owed"${cellLabel(locale,owedKey)}><span>${refund?`<span class="bd-refund">${esc(t(locale,owedKey))}</span> `:''}<bdi>${issued?money(locale,refund?subDecimal('0' as Decimal,outstanding):outstanding,r.currency):esc(t(locale,'booksDocs.notIssued'))}</bdi></span></td><td class="bk-state"${cellLabel(locale,'booksInvoice.state')}><span>${status(locale,r.status)}</span></td></tr>`;
    }).join('')}</tbody></table></div>`}${pagerAt('below')}</section>`;
}

export type PaymentChoices = {
  readonly journals: readonly { id: string; code: string; name: string }[];
  readonly accounts: readonly { id: string; code: string; name: string }[];
};

/** Rule 200 — the seller's registry number as its country names it: SIREN, NIF, 统一社会信用代码, the company number. */
const companyNumberLabel = (country: string | null): MessageKey =>
  country === 'FR' || country === 'ES' || country === 'CN' ? `booksPack.id.${country}` : 'books.invoice.companyNumber';
/** Rule 142 (BOOKS-16) — a customer's tax number is named as its own country names it. */
const taxNumberLabel = (country: string | null): MessageKey =>
  country === 'GB' ? 'booksParty.vatNumber' : country === 'US' ? 'booksParty.taxId' : country === 'MA' ? 'booksParty.if' : 'booksParty.taxNumber';
/** D0 (0187) — who the invoice is to. Issued: the copy taken at issue, said as such; a draft: what will be copied. */
function billedTo(locale: Locale, b: BilledTo, note = true): string {
  const row = (label: MessageKey, value: string | null) => (value ? `<div class="row"><dt>${esc(t(locale, label))}</dt><dd><bdi>${esc(value)}</bdi></dd></div>` : '');
  // The owner, 2026-12-11 ("do some data scrubbing"): the paper says a customer as a letter is addressed — the name,
  // then the address and the country — and labels only the registration numbers. The customer's code is the books'
  // own filing word, not the customer's: it stays on the owner's pages, off the paper.
  return `<h2>${esc(t(locale, 'books.invoice.billedTo'))}</h2>
    <p class="bd-party-name"><strong><bdi>${esc(b.name)}</bdi></strong></p>${b.address ? `<p class="bd-address-text"><bdi>${esc(b.address)}</bdi></p>` : ''}${b.country ? `<p class="bd-country"><bdi>${esc(b.country)}</bdi></p>` : ''}
    <dl class="bd-address">${
      row('books.party.ice', b.ice)}${row(taxNumberLabel(b.country), b.taxNumber)}${
      row(registryLabelKey(b.country), b.registry)}${row('books.party.siret', b.siret)}${row('books.party.registro', b.registro)}</dl>
    ${note ? `<p class="caption muted">${esc(t(locale, b.asIssued ? 'books.invoice.partyAtIssue' : 'books.invoice.partyTaken'))}</p>` : ''}`;
}

function issuerDetails(locale: Locale, issuer: BooksDocumentContext['issuer'], issued: boolean, note = true): string {
  const identifiers: readonly [MessageKey, string | null | undefined][] = [
    ['settings.ids.ice',issuer?.identifiers?.ice], ['settings.ids.if',issuer?.identifiers?.taxId],
    ['settings.ids.rc',issuer?.identifiers?.rc], ['settings.ids.rcCourt',issuer?.identifiers?.rcCourt],
    // Jury fix I1 (BOOKS-18): the UK seller's VAT number and company number, the US seller's EIN
    ['books.invoice.vatNumber',issuer?.packIds?.vatNumber], [companyNumberLabel(issuer?.packIds?.country ?? null),issuer?.packIds?.companyNumber], ['books.invoice.ein',issuer?.packIds?.ein],
  ];
  return `<section class="bd-issuer"><h2>${esc(t(locale,'booksDocs.issuer'))}</h2>${issuer?`<p><strong><bdi>${esc(issuer.name)}</bdi></strong></p>${issuer.postalAddress?`<p class="bd-address-text">${esc(issuer.postalAddress)}</p>`:''}${issuer.contactEmail?`<p><bdi>${esc(issuer.contactEmail)}</bdi></p>`:''}${issuer.contactPhone?`<p><bdi>${esc(issuer.contactPhone)}</bdi></p>`:''}<dl class="bd-address">${identifiers.filter(([,value])=>!!value).map(([key,value])=>`<div class="row"><dt>${esc(t(locale,key))}</dt><dd><bdi>${esc(value!)}</bdi></dd></div>`).join('')}</dl>${note?`<p class="caption muted">${esc(t(locale,issued?'booksDocs.currentIssuer':'booksDocs.currentIssuerDraft'))}</p>`:''}`:`<p>${esc(t(locale,'booksDocs.issuerMissing'))}</p>`}</section>`;
}

/**
 * The owner, 2026-12-11: "a professional invoice, not just a generic text on a paper". The paper's head: the business's
 * logo (or its name, set large) on one side; the document's name, its number and its dates on the other, as a short
 * list a customer scans. The logo is served from the books' own address, signed in.
 */
function paperHead(locale: Locale, opts: BooksDocumentContext, title: string, meta: readonly (readonly [string, string])[]): string {
  const name = opts.issuer?.name ?? '';
  const brand = opts.logo
    ? `<img class="bd-logo" src="/app/books/logo?v=${esc(opts.logo)}" alt="${esc(name)}" />`
    : name ? `<p class="bd-brand-name"><bdi>${esc(name)}</bdi></p>` : '';
  return `<header class="bd-header"><div class="bd-brand">${brand}</div><div class="bd-doc"><p class="bd-title">${title}</p><dl class="bd-meta">${
    meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl></div></header>`;
}

/**
 * F19 (UI correction, Block 5) — the owner's notes on where each party's details came from: the same words under the
 * same conditions as before, directly under the paper — the paper holds only what the customer reads.
 */
function documentNotes(locale: Locale, issuer: BooksDocumentContext['issuer'], issued: boolean, b: BilledTo): string {
  return `<section class="bd-notes" aria-label="${esc(t(locale, 'booksInvoice.notes'))}">${issuer ? `<p dir="auto">${esc(t(locale, issued ? 'booksDocs.currentIssuer' : 'booksDocs.currentIssuerDraft'))}</p>` : ''}<p dir="auto">${esc(t(locale, b.asIssued ? 'books.invoice.partyAtIssue' : 'books.invoice.partyTaken'))}</p></section>`;
}

/** F19 — a line's figures as stored: quantity and unit price at their own places; where quantity × price is not the line's amount to the last place, the sum is shown with its rounding. Nothing is recomputed into the line. */
function lineFigures(locale: Locale, l: InvoiceView['lines'][number], currency: string): { qty: string; price: string; rounded: string } {
  const q = parseDecimal(String(l.quantity)), p = parseDecimal(String(l.unitPrice));
  const unit = p ? moneyFromRow(p, currency) : null;
  const qty = q ? show.exactQuantity(locale, q) : esc(String(l.quantity));
  const price = unit ? show.exactMoney(locale, unit) : esc(String(l.unitPrice));
  if (!q || !p) return { qty, price, rounded: '' };
  const product = mulDecimal(q, p); const exact = moneyFromRow(product, currency);
  // A discounted line says its discount beside its label (rule 142); the rounding note is for an undiscounted one.
  const discounted = !!l.discount && signOf(l.discount) > 0;
  return { qty, price, rounded: exact && !discounted && compareDecimal(product, l.net) !== 0
    ? `<p class="bd-round">${esc(t(locale, 'booksInvoice.rounded', { qty, price, exact: show.exactMoney(locale, exact, 8), net: plainMoney(locale, l.net, currency) }))}</p>` : '' };
}

export function renderInvoice(locale: Locale, viewer: Who, v: InvoiceView, pay: PaymentChoices, today: string, opts: BooksDocumentContext = {}): string {
  const net = v.lines.reduce((s, l) => addDecimal(s, l.net), '0' as Decimal);
  const tax = v.lines.reduce((s, l) => addDecimal(s, l.tax), '0' as Decimal);
  const owed = owedOn(v.total, v.credited, v.paid);
  const pick = (name: string, rows: readonly { id: string; code: string; name: string }[]) =>
    `<select name="${name}" required>${rows.map((r) => `<option value="${esc(r.id)}">${esc(r.code)} · ${esc(r.name)}</option>`).join('')}</select>`;
  // The account is the owner's to name each time: nothing is selected, so a form pressed as drawn records nothing.
  const bankAccount = `<select name="account" required><option value="" selected>${esc(t(locale, 'books.invoice.bankChoose'))}</option>${pay.accounts.map((r) =>
    `<option value="${esc(r.id)}">${esc(r.code)} · ${esc(r.name)}</option>`).join('')}</select>`;
  const noBank = `<p>${esc(t(locale, 'books.invoice.noBank'))}</p><p><a class="deeper" href="/app/books#workbook">${esc(t(locale, 'books.workbook.title'))}</a></p>`;
  // 0216 (c) — paid in another currency: which, and how much of it; the amount above is what it settles.
  const across = `
        <label class="pq"><span>${esc(t(locale, 'books.invoice.paidIn'))}</span><select name="paidIn">${CURRENCIES.map((c) =>
          `<option value="${c}"${c === v.currency ? ' selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="pq"><span>${esc(t(locale, 'books.invoice.arrivedAmount'))}</span><input name="arrived" inputmode="decimal" /></label>
        <p class="caption muted">${esc(t(locale, 'books.invoice.acrossHelp', { currency: v.currency }))}</p>`;
  // Jury fix I4 (DESIGN-M5) — what the customer receives, as the PDF they get: a draft's is marked as a draft.
  const preview = v.status === 'discarded' ? '' : `<p><a class="deeper" href="/app/books/invoices/${esc(v.id)}/document.pdf" target="_blank" rel="noopener">${esc(t(locale, 'booksInvoiceForm.preview'))}</a></p>`;
  const actions = !mayPost(viewer) ? preview : v.status === 'draft' ? `${preview}
      <p><a class="deeper" href="/app/books/invoices/${esc(v.id)}/edit${documentReturnQuery(opts)}">${esc(t(locale, 'books.draft.edit'))}</a></p>
      <form method="post" action="/app/books/invoices/${esc(v.id)}/issue" class="pform">${documentReturnField(opts)}
        <button class="btn send" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'books.invoice.issueAsk'))}">${esc(t(locale, 'books.invoice.issue'))}</button></form>
      <form method="post" action="/app/books/invoices/${esc(v.id)}/discard" class="pform">${documentReturnField(opts)}
        <button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'books.invoice.discardAsk'))}">${esc(t(locale, 'books.entry.discard'))}</button></form>`
    : v.status === 'discarded' ? '' : signOf(owed) > 0 ? `${preview}<div class="block" id="pay">
      <h2>${esc(t(locale, 'books.invoice.recordPayment'))}</h2>
      ${pay.accounts.length === 0 ? noBank : `<form method="post" action="/app/books/invoices/${esc(v.id)}/payments" class="pform">${documentReturnField(opts)}
        <label class="pq"><span>${esc(t(locale, 'books.invoice.paidOn'))}</span><input type="date" name="paidOn" value="${esc(today)}" required /></label>
        <label class="pq"><span>${esc(t(locale, 'books.invoice.amount', { currency: v.currency }))}</span><input name="amount" inputmode="decimal" value="${esc(owed)}" required /></label>${across}
        <label class="pq"><span>${esc(t(locale, 'books.entry.journal'))}</span>${pick('journal', pay.journals)}</label>
        <label class="pq"><span>${esc(t(locale, 'books.invoice.bank'))}</span>${bankAccount}</label>
        <button class="btn send" type="submit">${esc(t(locale, 'books.invoice.record'))}</button>
      </form>`}</div>` : signOf(owed) < 0 ? `<div class="block" id="refund">
      <h2>${esc(t(locale, 'books.credit.refund'))}</h2>
      <p>${esc(t(locale, 'books.credit.refundExplain'))}</p>
      ${pay.accounts.length === 0 ? noBank : `<form method="post" action="/app/books/invoices/${esc(v.id)}/refunds" class="pform">${documentReturnField(opts)}
        <label class="pq"><span>${esc(t(locale, 'books.invoice.paidOn'))}</span><input type="date" name="paidOn" value="${esc(today)}" required /></label>
        <label class="pq"><span>${esc(t(locale, 'books.invoice.amount', { currency: v.currency }))}</span><input name="amount" inputmode="decimal" value="${esc(subDecimal('0' as Decimal, owed))}" required /></label>${across}
        <label class="pq"><span>${esc(t(locale, 'books.entry.journal'))}</span>${pick('journal', pay.journals)}</label>
        <label class="pq"><span>${esc(t(locale, 'books.invoice.bank'))}</span>${bankAccount}</label>
        <button class="btn send" type="submit">${esc(t(locale, 'books.credit.recordRefund'))}</button>
      </form>`}</div>` : '';
  const creditDoor = mayPost(viewer) && v.status !== 'draft' && v.status !== 'discarded' && compareDecimal(v.credited, v.total) < 0
    ? `<p><a class="deeper" href="/app/books/invoices/${esc(v.id)}/credit-notes/new${documentReturnQuery(opts)}">${esc(t(locale, 'books.credit.make'))}</a></p>` : '';
  // 0226 — sending the invoice: only an issued one, only to the owner, only where the page was given what it needs.
  const sending = mayPost(viewer) && opts.sending && v.status !== 'draft' && v.status !== 'discarded' ? sendingBlock(locale, v, opts.sending, opts) : '';
  const notes = v.creditNotes.length === 0 ? '' : `<h2>${esc(t(locale, 'books.credit.title'))}</h2><ul class="rows">${v.creditNotes.map((c) =>
    `<li class="row"><span><a href="/app/books/credit-notes/${esc(c.id)}${documentReturnQuery(opts)}"><bdi>${esc(c.key ?? t(locale, 'books.entry.state.draft'))}</bdi></a> · ${day(locale, c.issueDate)}</span><span>${money(locale, c.total, v.currency)}</span></li>`).join('')}</ul>`;
  const issued = v.status !== 'draft' && v.status !== 'discarded';
  const title = `${esc(t(locale,'booksDocs.invoice'))} <bdi>${esc(v.key ?? t(locale, 'books.entry.state.draft'))}</bdi>`;
  // F19 — the page's summary, outside the paper: what is owed (or the total), when it is due, its state, the next act.
  const [amountKey, amount]: [MessageKey, Decimal] = !issued || signOf(owed) === 0 ? ['books.entry.total', v.total]
    : signOf(owed) > 0 ? ['books.invoice.owed', owed] : ['books.invoice.status.refund_due', subDecimal('0' as Decimal, owed)];
  const next = !mayPost(viewer) || !issued ? '' : signOf(owed) > 0 ? `<a class="deeper" href="#pay">${esc(t(locale, 'books.invoice.recordPayment'))}</a>`
    : signOf(owed) < 0 ? `<a class="deeper" href="#refund">${esc(t(locale, 'books.credit.refund'))}</a>` : '';
  const summary = `<header class="bd-summary" aria-label="${esc(t(locale, 'booksInvoice.summary'))}"><h1 class="page">${title}</h1><p><bdi>${esc(v.party)}</bdi></p>
    <dl class="bd-sum-facts"><div><dt>${esc(t(locale, amountKey))}</dt><dd><strong>${money(locale, amount, v.currency)}</strong></dd></div>
      <div><dt>${esc(t(locale, 'books.invoice.due'))}</dt><dd>${v.dueDate ? day(locale, v.dueDate) : esc(t(locale, 'booksDocs.noDue'))}</dd></div>
      <div><dt>${esc(t(locale, 'booksInvoice.state'))}</dt><dd>${status(locale, v.status)}</dd></div></dl>${next ? `<p class="bd-next">${next}</p>` : ''}</header>`;
  const meta: [string, string][] = [[t(locale, 'books.entry.date'), day(locale, v.issueDate)],
    ...(v.dueDate ? [[t(locale, 'books.invoice.due'), day(locale, v.dueDate)] as [string, string]] : []),
    ...(v.label ? [[t(locale, 'invoiceLook.reference'), `<bdi>${esc(v.label)}</bdi>`] as [string, string]] : []),
    ...(v.poNumber ? [[t(locale, 'booksInvoiceForm.poShort'), `<bdi>${esc(v.poNumber)}</bdi>`] as [string, string]] : []),
    [t(locale, 'invoiceLook.currency'), `<bdi>${esc(v.currency)}</bdi>`]];
  // The page (the owner, 2026-12-11: "this entire page should be more up to date"): the paper on the left, and beside
  // it on a wide screen what the owner does with it — record a payment, send it, its payments and credit notes.
  return `<section class="book-doc-page"><div class="bd-outside">${back(esc(invoiceReturnHref(opts.returnHref)),t(locale,'books.invoices.title'))}</div>${summary}<div class="bd-layout"><div class="bd-paper"><article class="book-document">${paperHead(locale, opts, title, meta)}<div class="bd-parties">${issuerDetails(locale,opts.issuer,issued,false)}<section>${billedTo(locale, v.billedTo, false)}</section></div>
    <div class="bd-lines"><table>
      <thead><tr><th scope="col">${esc(t(locale, 'books.entry.label'))}</th><th scope="col">${esc(t(locale, 'books.invoice.quantity'))}</th>
        <th scope="col">${esc(t(locale, 'books.invoice.unitPrice'))}</th><th scope="col">${esc(t(locale, 'booksDocs.tax'))}</th>
        <th scope="col">${esc(t(locale, 'booksDocs.subtotal'))}</th></tr></thead>
      <tbody>${v.lines.map((l) => { const f = lineFigures(locale, l, v.currency); return `<tr><td data-label="${esc(t(locale, 'books.entry.label'))}"><bdi>${esc(l.label)}</bdi>${l.discount && signOf(l.discount) > 0 ? ` <span class="caption muted">${esc(t(locale, 'booksInvoiceForm.lessDiscount', { n: show.isolate(locale, `${String(Number(l.discount))} %`) }))}</span>` : ''}${f.rounded}</td><td data-label="${esc(t(locale, 'books.invoice.quantity'))}">${f.qty}</td><td data-label="${esc(t(locale, 'books.invoice.unitPrice'))}">${f.price}</td>
        <td data-label="${esc(t(locale, 'booksDocs.tax'))}"><span>${l.taxCode ? `<bdi>${esc(l.taxCode)}</bdi> ${money(locale, l.tax, v.currency)}` : ''}</span></td><td data-label="${esc(t(locale, 'booksDocs.subtotal'))}">${money(locale, l.net, v.currency)}</td></tr>`; }).join('')}</tbody>
    </table></div>
    <dl class="bd-totals"><div class="row"><dt>${esc(t(locale, 'booksDocs.subtotal'))}</dt><dd>${money(locale, net, v.currency)}</dd></div>
      <div class="row"><dt>${esc(t(locale, 'booksDocs.tax'))}</dt><dd>${money(locale, tax, v.currency)}</dd></div>
      <div class="row"><dt>${esc(t(locale, 'books.entry.total'))}</dt><dd><strong>${money(locale, v.total, v.currency)}</strong></dd></div>
      ${v.status === 'draft' || v.status === 'discarded' ? '' : `${signOf(v.credited) > 0 ? `<div class="row"><dt>${esc(t(locale, 'books.credit.credited'))}</dt><dd>${money(locale, v.credited, v.currency)}</dd></div>` : ''}
      <div class="row"><dt>${esc(t(locale, 'books.invoice.paid'))}</dt><dd>${money(locale, v.paid, v.currency)}</dd></div>
      <div class="row bd-due"><dt>${esc(t(locale, signOf(owed)<0?'books.invoice.status.refund_due':'books.invoice.owed'))}</dt><dd>${money(locale, signOf(owed)<0?subDecimal('0' as Decimal,owed):owed, v.currency)}</dd></div>`}</dl>
    ${v.terms ? `<p class="bd-terms"><bdi>${esc(v.terms)}</bdi></p>` : ''}${invoiceMentions(opts.issuer?.packIds?.country ?? null, v.lines.map((l) => l.taxCode)).map((m) => `<p class="bd-terms">${esc(m)}</p>`).join('')}
    </article>${documentNotes(locale, opts.issuer, issued, v.billedTo)}</div><aside class="bd-outside bd-side" aria-label="${esc(t(locale,'booksDocs.actions'))}">${v.entryId ? `<p><a href="/app/books/advanced/entries/${esc(v.entryId)}">${esc(t(locale, 'books.invoice.seeEntry'))}</a></p>` : ''}
    ${v.payments.length > 0 ? `<h2>${esc(t(locale, 'books.invoice.payments'))}</h2><ul class="rows">${v.payments.map((p) =>
      `<li class="row"><span>${day(locale, p.paidOn)} · <bdi>${esc(p.account)}</bdi>${p.refundReversal ? ` · <bdi>${wordsHtml(locale,'paymentLinks.kind.refund_reversal')}</bdi>` : p.refund ? ` · ${esc(t(locale, 'books.credit.refunded'))}` : ''}</span><span>${money(locale, p.amount, v.currency)}${p.paid ? ` · ${esc(t(locale, 'books.invoice.arrived', { amount: plainMoney(locale, p.paid.amount, p.paid.currency) }))}` : ''} <a href="/app/books/advanced/entries/${esc(p.entryId)}">${esc(t(locale, 'books.invoice.seeEntry'))}</a></span></li>`).join('')}</ul>` : ''}
    ${notes}${creditDoor}
    ${actions ? `<section class="bd-actions"><h2>${esc(t(locale,'booksDocs.actions'))}</h2>${actions}${sending}</section>` : ''}
    <p><a class="deeper" href="${esc(invoiceReturnHref(opts.returnHref))}">${esc(t(locale, 'books.invoices.title'))}</a></p></aside></div></section>`;
}

/**
 * Jury fix I9 (BOOKS-9, BOOKS-M11; rule 144) — an invoice in another currency is offered only where it can be posted:
 * the owner stated a rate from it into the books' currency (0173 refuses the posting otherwise). With none, the form
 * keeps the books' currency and says where a rate is stated.
 */
function currencyField(locale: Locale, c: InvoiceChoices, asked: string | undefined): string {
  const offered = c.rated === undefined ? [...CURRENCIES] : [c.bookCurrency, ...c.rated, ...(asked && asked !== c.bookCurrency && !c.rated.includes(asked) ? [asked] : [])];
  const chosen = asked ?? c.bookCurrency;
  if (offered.length <= 1) return `<input type="hidden" name="currency" value="${esc(c.bookCurrency)}" /><p class="caption muted">${esc(t(locale, 'booksInvoice.oneCurrency', { currency: c.bookCurrency }))} <a href="/app/settings/business/currency">${esc(t(locale, 'booksInvoice.rateDoor'))}</a></p>`;
  return `<label class="pq"><span>${esc(t(locale, 'books.entry.currency'))}</span><select name="currency">${offered.map((cur) => `<option${chosen === cur ? ' selected' : ''}>${esc(cur)}</option>`).join('')}</select></label>`
    + `<p class="caption muted">${esc(t(locale, 'booksInvoice.otherCurrency'))} <a href="/app/settings/business/currency">${esc(t(locale, 'booksInvoice.rateDoor'))}</a></p>`;
}

export type InvoiceChoices = {
  readonly workspace?: string;
  readonly parties: readonly { id: string; code: string; name: string }[];
  readonly accounts: readonly { id: string; code: string; name: string }[];
  readonly taxCodes: readonly { id: string; code: string; label: string }[];
  readonly bookCurrency: string;
  readonly salesAccountId: string | null;
  /** D7 — the custom fields in use (the party form asks for the parties'). */
  readonly fields?: readonly import('../../core/books/interchange.js').BooksField[];
  /** The books' country (the party form asks a US seller whether a customer is tax-exempt; jury fix I1). */
  readonly country?: string | null;
  /** Jury fix I4 — the catalogue to pick a line from, and the workspace's payment terms in days. */
  readonly products?: readonly { id: string; name: string; price: string | null; currency: string | null }[];
  readonly termsDays?: number;
  /** Jury fix I9 — the currencies with a rate the owner stated into the books' currency (absent: every currency). */
  readonly rated?: readonly string[];
};
/** D7 — a party's custom value's name in its form. */
export const PARTY_CUSTOM = 'cf_party_';
export const INVOICE_FORM_LINES = 5;

/** F18 — a saved draft's figures for its edit form: the document page's own sums, formatted the same way. */
export function savedTotalOf(v: InvoiceView): { net: Decimal; tax: Decimal; total: Decimal; currency: string } {
  const net = v.lines.reduce((s, l) => addDecimal(s, l.net), '0' as Decimal);
  const tax = v.lines.reduce((s, l) => addDecimal(s, l.tax), '0' as Decimal);
  return { net, tax, total: v.total, currency: v.currency };
}

/**
 * F18 — the total beside Save, as a fragment: the form draws it, and the preview route answers it for the page's script
 * to put in the same place. `null` is "not yet": no item complete, or a figure Save would send back — said plainly,
 * never a guessed amount and never a zero.
 */
export function renderInvoiceTotal(locale: Locale, sums: { readonly net: Decimal; readonly tax: Decimal; readonly total: Decimal; readonly currency: string } | null,
  totalKey: MessageKey = 'books.entry.total'): string {
  if (!sums) return `<p class="caption muted">${esc(t(locale, 'booksDocs.totalNotYet'))}</p>`;
  return `<dl class="bd-totals"><div class="row"><dt>${esc(t(locale, 'booksDocs.subtotal'))}</dt><dd>${money(locale, sums.net, sums.currency)}</dd></div><div class="row"><dt>${esc(t(locale, 'booksDocs.tax'))}</dt><dd>${money(locale, sums.tax, sums.currency)}</dd></div><div class="row"><dt>${esc(t(locale, totalKey))} <span class="muted">${esc(sums.currency)}</span></dt><dd><strong>${money(locale, sums.total, sums.currency)}</strong></dd></div></dl>`;
}

/** A new invoice, saved as a draft; 0216 (a) — or, with `editing`, a draft's own form, saving over it. */
export function renderNewInvoice(locale: Locale, c: InvoiceChoices, values: Readonly<Record<string, string>>, problems: readonly string[], today: string,
  editing: string | null = null, opts: BooksDocumentContext = {}): string {
  const v = (k: string) => esc(values[k] ?? '');
  const options = (rows: readonly { id: string; code: string; name?: string; label?: string }[], name: string, blank: boolean, fallback?: string | null) =>
    `${blank ? '<option value=""></option>' : ''}${rows.map((r) => `<option value="${esc(r.id)}"${(values[name] ?? fallback) === r.id ? ' selected' : ''}>${esc(r.code)} · ${esc(r.name ?? r.label ?? '')}</option>`).join('')}`;
  /*
   * THE UI CORRECTION (2026-11-13, audit F18) — the task in its own order: the customer first (and the way to add
   * one, there, where it is needed), ONE item, "Add item" for each further one, the rarely-changed details on request,
   * and the total beside Save. Every field the form had is still in it under the same name, so the save handler and
   * its checks are untouched; an item or a detail that holds a value is drawn open, so nothing typed is ever hidden.
   */
  const filled = (i: number) => ['label', 'quantity', 'price', 'product', 'discount'].some((k) => (values[`${k}${i}`] ?? '').trim() !== '');
  const count = formLines(values, INVOICE_FORM_LINES, 'label');
  const ownAccount = (i: number) => !!values[`account${i}`] && values[`account${i}`] !== c.salesAccountId;
  const products = c.products ?? [];
  const productPick = (i: number) => products.length === 0 ? '' : `<label class="pq bd-line-product"><span>${esc(t(locale,'booksInvoiceForm.product'))}</span><select name="product${i}" aria-label="${esc(t(locale,'booksInvoiceForm.product'))} ${i+1}"><option value=""></option>${
    products.map((p) => `<option value="${esc(p.id)}" data-price="${esc(p.price ?? '')}" data-currency="${esc(p.currency ?? c.bookCurrency)}"${values[`product${i}`] === p.id ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select><span class="caption muted" role="status" data-price-note></span></label>`;
  const line = (i: number) => `<fieldset class="bd-edit-line"><legend>${esc(t(locale,'booksDocs.line',{n:i+1}))}</legend>
      ${productPick(i)}<label class="pq bd-line-description"><span>${esc(t(locale,'books.entry.label'))}</span><input name="label${i}" value="${v(`label${i}`)}" maxlength="200" aria-label="${esc(t(locale,'books.entry.label'))} ${i+1}" /></label>
      <label class="pq"><span>${esc(t(locale,'books.invoice.quantity'))}</span><input name="quantity${i}" inputmode="decimal" value="${v(`quantity${i}`)}" aria-label="${esc(t(locale,'books.invoice.quantity'))} ${i+1}" /></label>
      <label class="pq"><span>${esc(t(locale,'books.invoice.unitPrice'))}</span><input name="price${i}" inputmode="decimal" value="${v(`price${i}`)}" aria-label="${esc(t(locale,'books.invoice.unitPrice'))} ${i+1}" /></label>
      <label class="pq"><span>${esc(t(locale,'books.entry.tax'))}</span><select name="tax${i}" aria-label="${esc(t(locale,'books.entry.tax'))} ${i+1}">${options(c.taxCodes,`tax${i}`,true)}</select></label>
      <label class="pq bd-line-discount"><span>${esc(t(locale,'booksInvoiceForm.discount'))}</span><input name="discount${i}" inputmode="decimal" value="${v(`discount${i}`)}" aria-label="${esc(t(locale,'booksInvoiceForm.discount'))} ${i+1}" /></label>
      <details class="bd-optional bd-line-account"${ownAccount(i) || !c.salesAccountId ? ' open' : ''}><summary>${esc(t(locale,'booksDocs.lineAccount'))}</summary>
      <label class="pq"><span>${esc(t(locale,'books.entry.account'))}</span><select name="account${i}" aria-label="${esc(t(locale,'books.entry.account'))} ${i+1}">${options(c.accounts,`account${i}`,!c.salesAccountId,c.salesAccountId)}</select></label></details></fieldset>`;
  // Item 2 onwards: each behind its own "Add item", one inside the last, so they open one at a time and in order.
  const anyFrom = (i: number): boolean => { for (let k = i; k < count; k++) if (filled(k)) return true; return false; };
  const further = (i: number): string => i >= count ? '' :
    `<details class="bd-add-item"${anyFrom(i) ? ' open' : ''}><summary><span class="btn">${esc(t(locale,'booksDocs.addItem'))}</span></summary>${line(i)}${further(i + 1)}</details>`;
  const detailsOpen = !!(values['label'] ?? '').trim() || !!(values['po'] ?? '').trim() || !!(values['terms'] ?? '').trim() || (!!values['currency'] && values['currency'] !== c.bookCurrency);
  // Jury fix I3 (BOOKS-19) — a new invoice is due after the workspace's terms (30 days until the owner says), never blank.
  const issueShown = values['issueDate'] || today;
  const dueShown = values['dueDate'] !== undefined ? values['dueDate'] : addDays(issueShown, c.termsDays ?? 30);
  const none = c.parties.length === 0;
  // Jury fix I4 (BOOKS-16, DESIGN-3) — the books' country's identifiers by name, the rest behind "Customer abroad";
  // a customer from Nomi is one tap away on the customers page.
  const partyForm = `<a class="deeper bd-choose" data-picker href="/app/books/customers/new">${esc(t(locale, 'discover.existing'))}</a>
      <div data-sales hidden><button class="btn" type="button" data-cancel>${esc(t(locale,'common.cancel'))}</button><div data-results></div></div>
      <p role="alert" data-party-error hidden>${esc(t(locale,'books.stale.retry'))}</p>
      <details class="bd-optional bd-add-customer" id="customer"><summary>${esc(t(locale, 'discover.new'))}</summary>
      <form method="post" action="/app/books/parties" class="pform">
        ${partyFields(locale, c.country ?? null, 'customer', {}, true)}
        ${customInputs(locale, c.fields ?? [], 'party', PARTY_CUSTOM, {})}
        <button class="btn" type="submit">${esc(t(locale, 'verb.add'))}</button>
      </form>`;
  // Without the page's script this is what stands: a saved draft's figures, or the plain sentence. With it, the region is
  // redrawn from the preview route as lines change (`data-total`, liveScript.ts) and read out politely.
  const total = `<div class="bd-editor-total" data-total-out aria-live="polite">${opts.savedTotal
    ? renderInvoiceTotal(locale, opts.savedTotal, 'booksDocs.totalSaved')
    : `<p class="caption muted">${esc(t(locale,'booksDocs.totalOnSave'))}</p>`}</div>`;
  return `<section class="book-doc-editor" data-invoice-workspace="${esc(c.workspace ?? '')}" data-ap-src="${BOOKS_FORM_JS}" data-missing="${esc(t(locale,'booksInvoiceForm.missing'))}" data-mismatch="${esc(t(locale,'booksInvoiceForm.mismatch'))}">${back(esc(invoiceReturnHref(opts.returnHref)),t(locale,'books.invoices.title'))}<h1 class="page">${esc(t(locale, editing ? 'books.draft.editTitle' : 'books.invoices.new'))}</h1>
    <p class="lede">${esc(t(locale, 'books.invoice.newLede'))}</p>
    ${problems.map((p) => `<p class="perr" role="alert">${esc(p)}</p>`).join('')}
    ${!c.salesAccountId ? `<section class="bd-setup" data-setup aria-live="polite">
      <h2>${esc(t(locale,'discover.setup'))}</h2>
      <p>${esc(t(locale, c.accounts.length ? 'discover.accountGuide' : 'discover.intro'))}</p>
      <a class="deeper" href="${c.accounts.length ? '/app/settings/books/accounts' : '/app/settings/books/country?from=invoice'}">${esc(t(locale,c.accounts.length ? 'books.accounts.title' : 'books.country.nav'))}</a>
      <p class="caption muted" data-setup-note data-enhanced="${esc(t(locale,'discover.stay'))}">${esc(t(locale, c.accounts.length ? 'discover.account' : 'discover.country'))}</p>
      <button type="button" class="btn" hidden data-reload>${esc(t(locale,'discover.refresh'))}</button>
      <p role="alert" hidden>${esc(t(locale,'discover.incomplete'))}</p></section>` : ''}
    <section class="bd-customer" aria-labelledby="bd-customer-h"><h2 id="bd-customer-h">${esc(t(locale, 'books.invoice.customer'))}</h2>
      <label class="pq"${none ? ' hidden' : ''}><span>${esc(t(locale, 'discover.inBooks'))}</span><select name="party" form="invoice-form" required>${options(c.parties, 'party', true)}</select></label>
      ${partyForm}
      </details>
    </section>
    <form method="post" id="invoice-form" data-total="/app/books/invoices/preview" action="${editing ? `/app/books/invoices/${esc(editing)}/edit` : '/app/books/invoices'}" class="pform bd-editor-form">${documentReturnField(opts)}
      <section class="bd-edit-lines"><h2>${esc(t(locale,'booksDocs.lines'))}</h2>
      <label class="chkbox bd-inclusive"><input type="checkbox" name="pricesIncludeTax" value="1"${values['pricesIncludeTax'] === '1' ? ' checked' : ''} /> <span>${esc(t(locale,'booksInvoiceForm.inclusive'))}</span></label>
      ${line(0)}${further(1)}</section>
      <fieldset class="bd-header-fields"><legend>${esc(t(locale,'booksDocs.details'))}</legend>
      <label class="pq"><span>${esc(t(locale, 'books.entry.date'))}</span><input type="date" name="issueDate" value="${values['issueDate'] ? v('issueDate') : esc(today)}" required /></label>
      <label class="pq"><span>${esc(t(locale, 'books.invoice.due'))}</span><input type="date" name="dueDate" value="${esc(dueShown)}" /></label>
      <p class="caption muted">${esc(t(locale, 'booksInvoiceForm.dueWhy', { n: show.count(locale, c.termsDays ?? 30) }))}</p>
      <details class="bd-optional bd-more-details"${detailsOpen ? ' open' : ''}><summary>${esc(t(locale,'booksInvoiceForm.more'))}</summary><div class="bd-more-fields">
      <label class="pq"><span>${esc(t(locale, 'booksInvoiceForm.po'))}</span><input name="po" value="${v('po')}" maxlength="60" /></label>
      <label class="pq"><span>${esc(t(locale, 'booksInvoiceForm.terms'))}</span><textarea name="terms" maxlength="1000" rows="3">${v('terms')}</textarea></label>
      ${currencyField(locale, c, values['currency'])}
      <label class="pq"><span>${esc(t(locale, 'books.entry.label'))}</span><input name="label" value="${v('label')}" maxlength="200" /></label>
      </div></details>
      </fieldset>
      <div class="bd-save">${total}<button class="btn send" type="submit"${none ? ' disabled' : ''}>${esc(t(locale, 'booksInvoiceForm.draft', { save: t(locale, 'autonomy.save') }))}</button></div>
    </form></section>`;
}

/**
 * C3 (Phase 5, item 4) — RECONCILIATION ON THE PAGE: a bank account, its statement read in from a file, each line
 * not matched yet with what the rule suggests, and each match a person made — with the way to undo it.
 */
export function renderBank(locale: Locale, viewer: Who, c: {
  readonly accounts: readonly { id: string; code: string; name: string }[]; readonly accountId: string | null;
  readonly open: readonly import('../../db/bankStatements.js').OpenLine[]; readonly matched: readonly import('../../db/bankStatements.js').MatchedLine[];
  readonly bookCurrency?: string;
}): string {
  const owner = mayPost(viewer);
  // Block 1 #2 — bank and cash accounts only (`paymentAccounts`), none chosen for her; a chart with none says what to do.
  const choose = c.accounts.length === 0
    ? `<p>${esc(t(locale, 'books.invoice.noBank'))}</p><p><a class="deeper" href="/app/books#workbook">${esc(t(locale, 'books.workbook.title'))}</a></p>`
    : filterBar({ locale, action: '/app/books/bank', cls: 'bb-account', name: t(locale, 'books.bank.account'),
      search: { label: t(locale, 'books.bank.account'), control: `<select name="account" required><option value=""${c.accountId ? '' : ' selected'}>${esc(t(locale, 'books.invoice.bankChoose'))}</option>${c.accounts.map((a) =>
        `<option value="${esc(a.id)}"${a.id === c.accountId ? ' selected' : ''}>${esc(a.code)} · ${esc(a.name)}</option>`).join('')}</select>` },
      submit: t(locale, 'verb.apply') });
  const head=`<section class="books-bank"><h1 class="page">${esc(t(locale, 'books.bank.title'))}</h1><p class="lede">${esc(t(locale, 'books.bank.lede'))}</p>${choose}`;
  if (!c.accountId) return `${head}</section>`;
  const selected=c.accounts.find(a=>a.id===c.accountId);
  const upload = owner ? `<details class="bb-upload"${c.open.length+c.matched.length===0?' open':''}><summary>${esc(t(locale,'bankDocs.import'))}</summary><div id="read-statement"><form method="post" action="/app/books/bank/import?account=${esc(c.accountId)}" enctype="multipart/form-data" class="pform">
      <label class="pq"><span>${esc(t(locale, 'books.bank.file'))}</span><input type="file" name="statement" accept=".csv,.ofx,.qfx,.xml,text/csv,application/xml" required /></label>
      <button class="btn send" type="submit">${esc(t(locale, 'books.bank.read'))}</button></form>
      <p class="caption muted">${esc(t(locale, 'books.bank.formats'))}</p></div></details>` : '';
  // F23 (UI correction, Block 5) — each line leads with the statement's own facts (date, money in or out, what the bank
  // wrote) and its best candidate (date, entry, who, amount) with Match; any other candidate behind Choose another; the
  // bank's reference behind a detail. The suggestions, the match and its undo are unchanged.
  const flow = (d: Decimal, currency: string) => `<span class="bb-flow">${esc(t(locale, signOf(d) < 0 ? 'bankMatch.moneyOut' : 'bankMatch.moneyIn'))}</span> <bdi>${money(locale, signOf(d) < 0 ? subDecimal('0' as Decimal, d) : d, currency)}</bdi>`;
  const line = (l: { bookedOn: string; amount: Decimal; currency: string; wording: string | null; reference: string | null }) =>
    `<div class="bb-statement"><p class="bb-head"><span class="bb-date">${day(locale,l.bookedOn)}</span><span class="bb-amount">${flow(l.amount,l.currency)}</span></p><p class="bb-wording"><bdi>${esc(l.wording??t(locale,'bankDocs.noDescription'))}</bdi></p>${l.reference?`<details class="bb-ref"><summary>${esc(t(locale,'bankMatch.details'))}</summary><p><bdi>${esc(l.reference)}</bdi></p></details>`:''}</div>`;
  const candidate=(l:import('../../db/bankStatements.js').OpenLine,s:import('../../db/bankStatements.js').Suggestion)=>
    `<dl class="bb-facts"><div><dt>${esc(t(locale,'books.entry.date'))}</dt><dd>${day(locale,s.date)}</dd></div><div><dt>${esc(t(locale,'bankMatch.entryAmount'))}</dt><dd class="bb-amount">${flow(s.amount,l.currency)}</dd></div><div class="bb-wide"><dt>${esc(t(locale,'bankMatch.entry'))}</dt><dd><a href="/app/books/advanced/entries/${esc(s.entryId)}"><bdi>${esc(s.key)}</bdi></a>${s.label?` · <bdi>${esc(s.label)}</bdi>`:''}</dd></div>${s.party?`<div class="bb-wide"><dt>${esc(t(locale,'books.entry.party'))}</dt><dd><bdi>${esc(s.party)}</bdi></dd></div>`:''}</dl>${owner?`<form method="post" action="/app/books/bank/match" class="pform"><input type="hidden" name="account" value="${esc(c.accountId!)}" /><input type="hidden" name="line" value="${esc(l.id)}" /><input type="hidden" name="journalLine" value="${esc(s.journalLineId)}" /><button class="btn" type="submit">${esc(t(locale,'books.bank.matchWith',{key:s.key}))}</button></form>`:''}`;
  const actions=(l:import('../../db/bankStatements.js').OpenLine)=>{
    const [best,...others]=l.suggestions;
    // F23 fix (the owner's ruling, 2026-11-21) — a line with no entry to match still has a next step: money out is
    // recorded as a cost from its own figures (the bill form, filled from the line and paid from this account); money
    // in leads to the invoices still unpaid; either can be written as an entry. A cost recorded from here is matched to the line as it is saved (Block 5);
    // the rest, recorded, is offered here to match.
    if(!best) return `<p class="muted">${esc(t(locale,'books.bank.noSuggestion'))}</p>${owner?`<p class="bb-next">${signOf(l.amount)<0
      ?`<a class="deeper" href="/app/books/spending?${esc(new URLSearchParams({bankLine:l.id,account:c.accountId!}).toString())}#bill">${esc(t(locale,'bankMatch.recordCost'))}</a>`
      :`<a class="deeper" href="/app/books/invoices?state=unpaid">${esc(t(locale,'bankMatch.findInvoice'))}</a>`}
      <a class="deeper" href="/app/books/advanced/entries/new">${esc(t(locale,'bankMatch.writeEntry'))}</a></p><p class="caption muted">${esc(t(locale,signOf(l.amount)>=0?'bankMatch.thenMatchIn':c.bookCurrency&&l.currency!==c.bookCurrency?'bankMatch.thenMatchOther':'bankMatch.thenMatch'))}</p>`:''}`;
    return `<div class="bb-suggestion"><p class="bb-suggested">${esc(t(locale,'bankMatch.best'))}</p>${candidate(l,best)}</div>${others.length===0?`<p class="caption muted bb-no-other">${esc(t(locale,'bankMatch.noOther'))}</p>`
      :`<details class="bb-others"><summary>${esc(t(locale,'bankMatch.chooseAnother',{n:show.count(locale,others.length)}))}</summary>${others.map(s=>`<div class="bb-suggestion">${candidate(l,s)}</div>`).join('')}</details>`}`;
  };
  const nothingRead=c.open.length+c.matched.length===0;
  return `${head}${selected?`<p class="bb-scope">${esc(t(locale,'bankDocs.scope',{account:selected.code+' · '+selected.name}))}</p>`:''}${upload}
    <nav class="bb-sections" aria-label="${esc(t(locale,'bankDocs.review'))}"><a href="#bank-open">${esc(t(locale,c.open.length===1?'bankDocs.unmatchedOne':'bankDocs.unmatchedMany',{n:show.count(locale,c.open.length)}))}</a><a href="#bank-matched">${esc(t(locale,c.matched.length===1?'bankDocs.matchedOne':'bankDocs.matchedMany',{n:show.count(locale,c.matched.length)}))}</a></nav><p class="bb-scope">${esc(t(locale,'bankDocs.shownScope'))}</p>
    <section class="bb-review" id="bank-open"><h2>${esc(t(locale, 'books.bank.open'))}</h2>
    ${c.open.length === 0 ? `<p class="bb-empty" role="status">${esc(t(locale, nothingRead ? 'bankMatch.noneRead' : 'bankMatch.allMatched'))}</p>` : `<ul class="bb-lines">${c.open.map(l=>`<li class="bb-review-line" id="bank-line-${esc(l.id)}">${line(l)}<div class="bb-line-actions">${actions(l)}</div></li>`).join('')}</ul>`}</section>
    <section class="bb-review" id="bank-matched"><h2>${esc(t(locale, 'books.bank.matched'))}</h2>
    ${c.matched.length === 0 ? `<p class="muted">${esc(t(locale, 'books.bank.noneMatched'))}</p>` : `<ul class="bb-lines">${c.matched.map(m=>`<li class="bb-review-line is-matched">${line(m)}<div class="bb-line-actions"><p><span class="pill ok">${esc(t(locale,'books.bank.matched'))}</span></p><a href="/app/books/advanced/entries/${esc(m.entryId)}"><bdi>${esc(m.key)}</bdi></a>${owner?`<form method="post" action="/app/books/bank/unmatch" class="pform"><input type="hidden" name="account" value="${esc(c.accountId!)}" /><input type="hidden" name="match" value="${esc(m.matchId)}" /><button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale,'books.bank.unmatchAsk'))}">${esc(t(locale,'books.bank.unmatch'))}</button></form>`:''}</div></li>`).join('')}</ul>`}</section>
    <p><a class="deeper" href="/app/books">${esc(t(locale, 'books.workbook.again'))}</a></p></section>`;
}

/**
 * D1b (0188) — A CREDIT NOTE on the page: drafted from an issued invoice's lines (how much of each, never more than
 * is left), with its reason and its day; then issued — its number, its entry posted, never changed after.
 */
export function renderNewCreditNote(locale: Locale, inv: CreditInvoice,
  lines: readonly CreditableLine[], values: Readonly<Record<string, string>>, problems: readonly string[], today: string, editing: string | null = null, opts: BooksDocumentContext = {}): string {
  const v = (k: string) => esc(values[k] ?? '');
  const invoiceHref = `/app/books/invoices/${esc(inv.id)}${documentReturnQuery(opts)}`;
  const unit = (d: Decimal) => { const m = moneyFromRow(d, inv.currency); return m ? show.exactMoney(locale, m) : esc(d); };
  // F20 (UI correction, Block 5) — the editor says which invoice it is against and what is owed on it; the reason
  // first; each line with what is left of it; the credit worked out beside Save as the lines change, and what it does
  // to the invoice's balance. Every field keeps its name, so Save and its checks are the same.
  // F20 fix (2026-11-20) — the page itself draws no figure: without the script a drawn total could not follow an edited
  // quantity, so the page would show one total and Save store another. It says the total is worked out on Save (the
  // draft shows it before Issue); with the script the form asks for its total as it opens (`data-total-now`) and again
  // as the lines change.
  const total = `<div class="bd-editor-total" data-total-out aria-live="polite"><p class="caption muted">${esc(t(locale, 'booksDocs.totalOnSave'))}</p></div>`;
  return `<section class="book-doc-editor">${back(invoiceHref, t(locale, 'books.credit.against', { invoice: inv.key }))}<h1 class="page">${esc(editing ? t(locale, 'books.draft.editTitle') : t(locale, 'books.credit.new', { invoice: inv.key }))}</h1>
    <p class="lede">${esc(t(locale, 'books.credit.newLede'))}</p>
    <dl class="bd-sum-facts bd-credit-source"><div><dt>${esc(t(locale, 'booksCredit.against'))}</dt><dd><a href="${invoiceHref}"><bdi>${esc(inv.key)}</bdi></a></dd></div><div><dt>${esc(t(locale, 'books.invoice.customer'))}</dt><dd><bdi>${esc(inv.party)}</bdi></dd></div>${inv.owed !== undefined ? `<div><dt>${esc(t(locale, signOf(inv.owed) < 0 ? 'books.invoice.status.refund_due' : 'books.invoice.owed'))}</dt><dd>${money(locale, signOf(inv.owed) < 0 ? subDecimal('0' as Decimal, inv.owed) : inv.owed, inv.currency)}</dd></div>` : ''}</dl>
    ${problems.map((p) => `<p class="perr" role="alert">${esc(p)}</p>`).join('')}
    <form method="post" data-total="/app/books/invoices/${esc(inv.id)}/credit-notes/preview" data-total-now action="${editing ? `/app/books/credit-notes/${esc(editing)}/edit` : `/app/books/invoices/${esc(inv.id)}/credit-notes`}" class="pform bd-editor-form">${documentReturnField(opts)}
      <label class="pq"><span>${esc(t(locale, 'books.credit.reason'))}</span><input name="reason" value="${v('reason')}" maxlength="200" required /></label>
      <label class="pq"><span>${esc(t(locale, 'books.entry.date'))}</span><input type="date" name="issueDate" value="${values['issueDate'] ? v('issueDate') : esc(today)}" required /></label>
      <section class="bd-edit-lines"><h2>${esc(t(locale,'booksDocs.lines'))}</h2>${lines.map(l=>`<fieldset class="bd-edit-line"><legend>${esc(t(locale,'booksDocs.line',{n:l.lineNo}))} · <bdi>${esc(l.label)}</bdi></legend><dl class="bd-line-facts"><div><dt>${esc(t(locale,'books.invoice.quantity'))}</dt><dd>${show.exactQuantity(locale,l.quantity)}</dd></div><div><dt>${esc(t(locale,'books.invoice.unitPrice'))}</dt><dd>${unit(l.unitPrice)}</dd></div><div><dt>${esc(t(locale,'books.credit.left'))}</dt><dd>${show.exactQuantity(locale,l.left)}</dd></div><div><dt>${esc(t(locale,'booksCredit.leftNet'))}</dt><dd>${money(locale,l.leftNet,inv.currency)}</dd></div></dl>
      ${signOf(l.left)>0?`<label class="pq"><span>${esc(t(locale,'books.credit.quantity'))}</span><input name="qty${l.lineNo}" inputmode="decimal" value="${values[`qty${l.lineNo}`]!==undefined?v(`qty${l.lineNo}`):esc(l.left)}" aria-label="${esc(t(locale,'books.credit.quantity'))} ${l.lineNo}" /></label>`:''}
      ${signOf(l.leftNet)>0?`<label class="pq"><span>${esc(t(locale,'books.credit.reduction',{currency:inv.currency}))}</span><input name="red${l.lineNo}" inputmode="decimal" value="${v(`red${l.lineNo}`)}" aria-label="${esc(t(locale,'books.credit.reduction',{currency:inv.currency}))} ${l.lineNo}" /></label>`:''}</fieldset>`).join('')}</section>
      <p class="caption muted">${esc(t(locale, 'books.credit.reductionHelp'))}</p>
      <div class="bd-save">${total}<button class="btn send" type="submit">${esc(t(locale, 'verb.create'))}</button></div>
    </form>
    <p><a class="deeper" href="${invoiceHref}"><bdi>${esc(inv.key)}</bdi></a></p></section>`;
}

export function renderCreditNote(locale: Locale, viewer: Who, c: CreditNoteView, opts: BooksDocumentContext = {}): string {
  const net = c.lines.reduce((sum,line)=>addDecimal(sum,line.net),'0' as Decimal);
  const tax = c.lines.reduce((sum,line)=>addDecimal(sum,line.tax),'0' as Decimal);
  const pill = c.state === 'issued' ? `<span class="pill ok">${esc(t(locale, 'books.credit.issued'))}</span>`
    : `<span class="pill ${c.state === 'draft' ? 'warn' : ''}">${esc(t(locale, `books.entry.state.${c.state}` as MessageKey))}</span>`;
  const actions = mayPost(viewer) && c.state === 'draft' ? `
      <p><a class="deeper" href="/app/books/credit-notes/${esc(c.id)}/edit${documentReturnQuery(opts)}">${esc(t(locale, 'books.draft.edit'))}</a></p>
      <form method="post" action="/app/books/credit-notes/${esc(c.id)}/issue" class="pform">${documentReturnField(opts)}
        <button class="btn send" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'books.credit.issueAsk'))}">${esc(t(locale, 'books.credit.issue'))}</button></form>
      <form method="post" action="/app/books/credit-notes/${esc(c.id)}/discard" class="pform">${documentReturnField(opts)}
        <button class="btn ghost" type="submit" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'books.credit.discardAsk'))}">${esc(t(locale, 'books.entry.discard'))}</button></form>` : '';
  const title = `${esc(t(locale,'booksDocs.creditNote'))} <bdi>${esc(c.key ?? t(locale, 'books.entry.state.draft'))}</bdi>`;
  const invoiceHref = `/app/books/invoices/${esc(c.invoiceId)}${documentReturnQuery(opts)}`;
  const inv = opts.creditInvoice;
  // F20 — before Issue, the amount, its invoice and what it does to the balance; once issued, the balance as it stands.
  const effect = !inv || inv.owed === undefined || c.state === 'discarded' ? '' : c.state === 'draft' ? creditEffect(locale, inv, c.total)
    : `<p class="bd-effect">${esc(signOf(inv.owed) < 0 ? t(locale, 'booksCredit.refundNow', { invoice: inv.key, amount: plainMoney(locale, subDecimal('0' as Decimal, inv.owed), inv.currency) })
      : t(locale, 'booksCredit.owedNow', { invoice: inv.key, amount: plainMoney(locale, inv.owed, inv.currency) }))}</p>`;
  const summary = `<header class="bd-summary" aria-label="${esc(t(locale, 'booksInvoice.summary'))}"><h1 class="page">${title}</h1><p><bdi>${esc(c.billedTo.name)}</bdi></p>
    <dl class="bd-sum-facts"><div><dt>${esc(t(locale, 'booksCredit.total'))}</dt><dd><strong>${money(locale, c.total, c.currency)}</strong></dd></div>
      <div><dt>${esc(t(locale, 'booksCredit.against'))}</dt><dd><a href="${invoiceHref}"><bdi>${esc(c.invoiceKey)}</bdi></a></dd></div>
      <div><dt>${esc(t(locale, 'booksInvoice.state'))}</dt><dd>${pill}</dd></div></dl>${effect}</header>`;
  return `<section class="book-doc-page"><div class="bd-outside">${back(invoiceHref,t(locale,'books.credit.against',{invoice:c.invoiceKey}))}</div>${summary}<article class="book-document">${paperHead(locale, opts, title, [[t(locale, 'books.entry.date'), day(locale, c.issueDate)],
      [t(locale, 'invoiceLook.against'), `<bdi>${esc(c.invoiceKey)}</bdi>`], [t(locale, 'invoiceLook.currency'), `<bdi>${esc(c.currency)}</bdi>`]])}<div class="bd-parties">${issuerDetails(locale,opts.issuer,c.state==='issued',false)}<section>${billedTo(locale,c.billedTo,false)}</section></div>
    <p class="bd-reason"><bdi>${esc(c.reason)}</bdi></p><div class="bd-lines"><table>
      <thead><tr><th scope="col">${esc(t(locale, 'books.entry.label'))}</th><th scope="col">${esc(t(locale, 'books.invoice.quantity'))}</th>
        <th scope="col">${esc(t(locale, 'booksDocs.subtotal'))}</th><th scope="col">${esc(t(locale, 'booksDocs.tax'))}</th></tr></thead>
      <tbody>${c.lines.map((l) => `<tr><td data-label="${esc(t(locale,'books.entry.label'))}"><bdi>${esc(l.label)}</bdi>${signOf(l.quantity) === 0 ? ` <span class="caption muted">${esc(t(locale, 'books.credit.priceLowered'))}</span>` : ''}</td>
        <td class="num" data-label="${esc(t(locale,'books.invoice.quantity'))}">${signOf(l.quantity) === 0 ? '' : show.exactQuantity(locale, l.quantity)}</td><td class="num" data-label="${esc(t(locale,'booksDocs.subtotal'))}">${money(locale, l.net, c.currency)}</td>
        <td class="num" data-label="${esc(t(locale,'booksDocs.tax'))}">${money(locale, l.tax, c.currency)}</td></tr>`).join('')}</tbody>
    </table></div>
    <dl class="bd-totals"><div class="row"><dt>${esc(t(locale, 'booksDocs.subtotal'))}</dt><dd>${money(locale,net,c.currency)}</dd></div><div class="row"><dt>${esc(t(locale, 'booksDocs.tax'))}</dt><dd>${money(locale,tax,c.currency)}</dd></div><div class="row"><dt>${esc(t(locale, 'books.entry.total'))}</dt><dd><strong>${money(locale, c.total, c.currency)}</strong></dd></div></dl>
    </article>${documentNotes(locale, opts.issuer, c.state === 'issued', c.billedTo)}<div class="bd-outside">${actions?`<section class="bd-actions"><h2>${esc(t(locale,'booksDocs.creditActions'))}</h2>${actions}</section>`:''}${c.entryId?`<p><a href="/app/books/advanced/entries/${esc(c.entryId)}">${esc(t(locale,'books.invoice.seeEntry'))}</a></p>`:''}<p><a href="${esc(invoiceReturnHref(opts.returnHref))}">${esc(t(locale,'books.invoices.title'))}</a></p></div></section>`;
}

/**
 * 0216 (d) — A BANK'S CSV, ITS COLUMNS SAID ONCE: the file's first lines as they came, and which column is what — the
 * page's guesses chosen already, each hers to change. Posted, the answer is kept on the bank account; the file is then
 * given again and read with it (nothing of the file is stored here). Shown again when a later file is not laid out the
 * same way, or when a line cannot be read with what was kept.
 */
export function renderStatementColumns(locale: Locale, o: {
  readonly accountId: string; readonly account: string; readonly book: string;
  readonly preview: readonly (readonly string[])[]; readonly guess: LayoutGuess; readonly problems: readonly string[];
}): string {
  const g = o.guess;
  const width = Math.min(40, Math.max(0, ...o.preview.map((r) => r.length)));
  const head = o.preview[g.headerRow] ?? [];
  const sample = o.preview[g.headerRow + 1] ?? [];
  const columns = (name: string, chosen: number | null, none: boolean) => `<select name="${name}">${none ? `<option value=""${chosen === null ? ' selected' : ''}>${esc(t(locale, 'books.bank.columns.none'))}</option>` : ''}${
    Array.from({ length: width }, (_, i) => `<option value="${i}"${chosen === i ? ' selected' : ''}>${i + 1} · ${esc((head[i] ?? '').slice(0, 40))}${sample[i] ? ` · ${esc(sample[i]!.slice(0, 24))}` : ''}</option>`).join('')}</select>`;
  const pick = (label: MessageKey, control: string) => `<label class="pq"><span>${esc(t(locale, label))}</span>${control}</label>`;
  const single = 'single' in g.amount;
  const preview = o.preview.slice(0, 8).map((r, i) => `<tr><th scope="row">${i + 1}</th>${Array.from({ length: width }, (_, j) => `<td><bdi>${esc((r[j] ?? '').slice(0, 40))}</bdi></td>`).join('')}</tr>`).join('');
  return `<section class="bank-mapping">${back('/app/books/bank?account='+esc(o.accountId),t(locale,'books.bank.title'))}<h1 class="page">${esc(t(locale, 'books.bank.columns.title'))}</h1>
    <p class="lede">${esc(t(locale, 'books.bank.columns.lede', { account: o.account }))}</p>
    ${o.problems.map((p) => `<p class="perr" role="alert">${esc(p)}</p>`).join('')}
    <h2 id="bank-preview-heading">${esc(t(locale, 'bankDocs.preview'))}</h2>
    <div class="imp-table bb-preview" role="region" aria-labelledby="bank-preview-heading" tabindex="0"><table><tbody>${preview}</tbody></table></div>
    <form method="post" action="/app/books/bank/columns?account=${esc(o.accountId)}" class="pform bb-map-form">
      <input type="hidden" name="sep" value="${g.sep === '\t' ? 'tab' : esc(g.sep)}" />
      <input type="hidden" name="preview" value="${esc(JSON.stringify(o.preview.slice(0, 12).map((r) => r.slice(0, 40).map((c) => c.slice(0, 80)))))}" />
      <fieldset class="bb-map-fields"><legend>${esc(t(locale,'bankDocs.mapDate'))}</legend>
      ${pick('books.bank.columns.headerRow', `<select name="headerRow">${o.preview.slice(0, 10).map((_, i) => `<option value="${i}"${i === g.headerRow ? ' selected' : ''}>${i + 1}</option>`).join('')}</select>`)}
      ${pick('books.bank.columns.date', columns('date', g.date, false))}
      ${pick('books.bank.columns.dateFormat', `<select name="dateFormat">${DATE_FORMATS.map((f) => `<option${f === g.dateFormat ? ' selected' : ''}>${f}</option>`).join('')}</select>`)}
      </fieldset><fieldset class="bb-map-fields"><legend>${esc(t(locale,'bankDocs.mapAmounts'))}</legend>
      ${pick('books.bank.columns.shape', `<select name="shape"><option value="single"${single ? ' selected' : ''}>${esc(t(locale, 'books.bank.columns.single'))}</option><option value="split"${single ? '' : ' selected'}>${esc(t(locale, 'books.bank.columns.split'))}</option></select>`)}
      ${pick('books.bank.columns.amount', columns('amount', single ? (g.amount as { single: number }).single : null, true))}
      ${pick('books.bank.columns.out', columns('out', single ? null : (g.amount as { out: number }).out, true))}
      ${pick('books.bank.columns.in', columns('in', single ? null : (g.amount as { in: number }).in, true))}
      ${pick('books.bank.columns.decimal', `<select name="decimal"><option value="."${g.decimal === '.' ? ' selected' : ''}>${esc(t(locale, 'books.bank.columns.point'))}</option><option value=","${g.decimal === ',' ? ' selected' : ''}>${esc(t(locale, 'books.bank.columns.comma'))}</option></select>`)}
      ${pick('books.bank.columns.currency', columns('currency', g.currency, true).replace(esc(t(locale, 'books.bank.columns.none')), esc(t(locale, 'books.bank.columns.allIn', { currency: o.book }))))}
      </fieldset><fieldset class="bb-map-fields"><legend>${esc(t(locale,'bankDocs.mapDetails'))}</legend>
      ${pick('books.bank.columns.description', columns('description', g.description, true))}
      ${pick('books.bank.columns.reference', columns('reference', g.reference, true))}
      </fieldset><button class="btn send" type="submit">${esc(t(locale, 'autonomy.save'))}</button>
    </form>
    <p><a class="back" href="/app/books/bank?account=${esc(o.accountId)}">${esc(t(locale, 'books.bank.title'))}</a></p></section>`;
}

/** Jury fix E10 — the credit notes, each a row that opens it; made from an invoice, so the empty state says so. */
export function renderCreditNotesList(locale: Locale, rows: readonly CreditNoteRow[]): string {
  const title = `<h1 class="page">${esc(t(locale, 'books.cn.list'))}</h1>`;
  if (rows.length === 0) return `<section class="books-invoices">${title}<p class="muted" role="status">${esc(t(locale, 'books.cn.none'))}</p></section>`;
  return `<section class="books-invoices">${title}${tableFrame(locale, t(locale, 'books.cn.list'), 'bk-cards bd-inv')}<table><thead><tr><th scope="col">${esc(t(locale,'books.entry.number'))}</th><th scope="col">${esc(t(locale,'books.invoice.customer'))}</th><th scope="col">${esc(t(locale,'books.entry.date'))}</th><th scope="col">${esc(t(locale,'books.invoices.title'))}</th><th scope="col" class="num">${esc(t(locale,'books.entry.total'))}</th></tr></thead><tbody>${rows.map((r) =>
    `<tr class="bd-inv-row"><td class="bk-key"${cellLabel(locale,'books.entry.number')}><a href="/app/books/credit-notes/${esc(r.id)}"><bdi>${esc(r.key ?? t(locale,'books.entry.state.draft'))}</bdi></a></td>`
    + `<td class="bk-text"${cellLabel(locale,'books.invoice.customer')}><bdi>${esc(r.party)}</bdi></td><td class="bk-date"${cellLabel(locale,'books.entry.date')}><span>${day(locale,r.issueDate)}</span></td>`
    + `<td class="bk-text"${cellLabel(locale,'books.invoices.title')}><a href="/app/books/invoices/${esc(r.invoiceId)}"><bdi>${esc(r.invoiceKey)}</bdi></a></td>`
    + `<td class="num bd-total"${cellLabel(locale,'books.entry.total')}><span><bdi>${money(locale,r.total,r.currency)}</bdi></span></td></tr>`).join('')}</tbody></table></div></section>`;
}
