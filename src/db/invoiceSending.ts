import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import { invoiceKey, loadInvoice, owedOn } from './booksInvoices.js';
import { addDecimal, type Decimal } from '../core/types/decimal.js';
import type { InvoicePdfView } from '../core/books/invoicePdf.js';
import { invoiceLanguageOf, pdfWordsOf } from '../core/books/invoiceWords.js';
import { logoForPdf } from '../net/pdfImage.js';
import { invoiceMentions, registryNameOf } from '../core/books/countryPacks.js';

/** Jury fix I3 (BOOKS-M17) — the paper an invoice is drawn on: the owner's choice, else Letter in the United States, A4 elsewhere. */
export const paperOf = (chosen: string | null, country: string | null): 'a4' | 'letter' =>
  chosen === 'a4' || chosen === 'letter' ? chosen : country === 'US' ? 'letter' : 'a4';

/**
 * 0226 — INVOICES THAT GO OUT: the switch, what an invoice needs to be sent, and the record of each send.
 *
 * The switch is `books_settings.invoice_sending`, the owner's, off until turned on. Off: nothing is sent, no reminder
 * is due, and the order-confirmed reply promises no invoice (templates.ts). On: the owner can send an issued invoice
 * from its page or from the conversation, reminders go at +3 and +10 days (invoiceReminders.ts), and the reply says
 * the invoice comes next.
 *
 * An invoice reaches a customer only through the ORDER it was made from (`invoices.source_order_id`): the order names
 * the conversation, and the conversation its channel. An invoice typed by hand, with no order, has no conversation to
 * go in — the page says so.
 */

export async function invoiceSendingOn(tx: Tx, businessId: BusinessId | string): Promise<boolean> {
  return (await sql<{ on: boolean }>`select invoice_sending as "on" from books_settings where business_id = ${businessId}::uuid`
    .execute(tx)).rows[0]?.on === true;
}

export async function setInvoiceSending(tx: Tx, businessId: BusinessId, on: boolean): Promise<void> {
  await sql`insert into books_settings (business_id, invoice_sending) values (${businessId}::uuid, ${on})
    on conflict (business_id) do update set invoice_sending = excluded.invoice_sending, updated_at = now()`.execute(tx);
}

/** Jury fixes I2–I3 (0267) — the invoices page's choices: the reminders' switch, the terms, the payment details, the paper, who an order's invoice is for. */
export type InvoiceSettings = {
  readonly on: boolean; readonly termsDays: number; readonly paymentDetails: string | null; readonly paper: 'a4' | 'letter' | null;
  readonly orderTo: 'customer' | 'stand_in'; readonly country: string | null;
};
export async function invoiceSettingsOf(tx: Tx, businessId: BusinessId | string): Promise<InvoiceSettings> {
  const r = (await sql<{ on: boolean | null; days: number | null; payment: string | null; paper: string | null; to: string | null; country: string | null }>`
    select bs.invoice_sending as on, bs.payment_terms_days as days, bs.payment_details as payment, bs.paper_size as paper, bs.order_invoice_to as to, b.country
      from businesses b left join books_settings bs on bs.business_id = b.id where b.id = ${businessId}::uuid`.execute(tx)).rows[0];
  return { on: r?.on === true, termsDays: r?.days ?? 30, paymentDetails: r?.payment ?? null, paper: r?.paper === 'a4' || r?.paper === 'letter' ? r.paper : null,
    orderTo: r?.to === 'stand_in' ? 'stand_in' : 'customer', country: r?.country ?? null };
}
export async function saveInvoiceSettings(tx: Tx, businessId: BusinessId, v: Omit<InvoiceSettings, 'country'>): Promise<void> {
  await setInvoiceSending(tx, businessId, v.on);
  await sql`update books_settings set payment_terms_days = ${v.termsDays}, payment_details = ${v.paymentDetails}, paper_size = ${v.paper},
      order_invoice_to = ${v.orderTo}, updated_at = now() where business_id = ${businessId}::uuid`.execute(tx);
}

/** Channels that carry a file: the invoice goes as a PDF. Every other channel gets the order's proforma link. */
export const DOCUMENT_CHANNELS: readonly string[] = ['whatsapp', 'messenger', 'telegram', 'email'];

export type SendableInvoice = {
  readonly id: string;
  readonly key: string | null;
  readonly state: string;
  readonly currency: string;
  readonly owed: string;
  readonly party: string;
  readonly orderId: string | null;
  readonly conversationId: string | null;
  readonly channel: string | null;
  /** Phase 2c — whether the order has what a proforma needs, so its link can be made. */
  readonly proformaReady: boolean;
  readonly business: string;
  /** Jury fix I3 (0267) — the customer's address in the books, the language their documents are in, the owner's payment details. */
  readonly partyId: string;
  readonly partyEmail: string | null;
  readonly language: string | null;
  readonly paymentDetails: string | null;
};

export async function sendableInvoice(tx: Tx, businessId: BusinessId, invoiceId: string): Promise<SendableInvoice | null> {
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) return null;
  const r = (await sql<{ id: string; year: number | null; number: number | null; state: string; currency: string; owed: string; party: string;
    order_id: string | null; conversation_id: string | null; channel: string | null; proforma_ready: boolean | null; business: string;
    party_id: string; party_email: string | null; language: string | null; payment: string | null }>`
    select i.id::text as id, i.year, i.number, i.state, i.currency,
           (invoice_total(i.id) - invoice_credited(i.id) - invoice_paid(i.id))::text as owed,
           coalesce(i.party_name, p.name) as party,
           o.id::text as order_id, o.conversation_id::text as conversation_id, c.channel,
           (o.agreed_unit_price_usd is not null and o.total_value_usd is not null
            and o.payment_terms is not null and o.incoterm is not null) as proforma_ready,
           b.name as business, p.id::text as party_id, p.email as party_email,
           coalesce(p.language, (select cl.preferred_language from clients cl where cl.id = p.client_id)) as language,
           (select bs.payment_details from books_settings bs where bs.business_id = i.business_id) as payment
      from invoices i
      join parties p on p.id = i.party_id
      join businesses b on b.id = i.business_id
      left join orders o on o.id = i.source_order_id
      left join conversations c on c.id = o.conversation_id
     where i.business_id = ${businessId}::uuid and i.id = ${invoiceId}::uuid`.execute(tx)).rows[0];
  if (!r) return null;
  return {
    id: r.id, key: r.number === null ? null : invoiceKey(r.year!, r.number), state: r.state, currency: r.currency, owed: r.owed,
    party: r.party, orderId: r.order_id, conversationId: r.conversation_id, channel: r.channel,
    proformaReady: r.proforma_ready === true, business: r.business,
    partyId: r.party_id, partyEmail: r.party_email, language: r.language, paymentDetails: r.payment,
  };
}

/** The issued invoices made from one order (one, by 0187's index — read as a list all the same), newest first. */
export async function invoicesOfOrder(tx: Tx, businessId: BusinessId, orderId: string): Promise<readonly { id: string; key: string; owed: string; currency: string }[]> {
  return (await sql<{ id: string; year: number; number: number; owed: string; currency: string }>`
    select i.id::text as id, i.year, i.number, i.currency, (invoice_total(i.id) - invoice_credited(i.id) - invoice_paid(i.id))::text as owed
      from invoices i where i.business_id = ${businessId}::uuid and i.source_order_id = ${orderId}::uuid and i.state = 'issued'
     order by i.issued_at desc`.execute(tx)).rows
    .map((r) => ({ id: r.id, key: invoiceKey(r.year, r.number), owed: r.owed, currency: r.currency }));
}

export async function recordInvoiceSend(tx: Tx, businessId: BusinessId, s: {
  readonly invoiceId: string; readonly conversationId: string; readonly outboundId: string;
  readonly channel: string; readonly carried: 'pdf' | 'link'; readonly by: string; readonly now: Date;
}): Promise<void> {
  await sql`insert into invoice_sends (business_id, invoice_id, conversation_id, outbound_id, channel, carried, sent_by, sent_at)
    values (${businessId}::uuid, ${s.invoiceId}::uuid, ${s.conversationId}::uuid, ${s.outboundId}::uuid, ${s.channel}, ${s.carried}, ${s.by}, ${s.now})`
    .execute(tx);
}

export type InvoiceSendHistory = {
  readonly sends: readonly { readonly at: Date; readonly channel: string; readonly carried: 'pdf' | 'link' }[];
  readonly reminders: readonly { readonly nth: 1 | 2; readonly at: Date; readonly sent: boolean }[];
};

/** For the invoice's page: when it went, how, and which reminders followed. */
export async function invoiceSendHistory(tx: Tx, businessId: BusinessId, invoiceId: string): Promise<InvoiceSendHistory> {
  const sends = (await sql<{ at: Date; channel: string; carried: 'pdf' | 'link' }>`
    select sent_at as at, channel, carried from invoice_sends where business_id = ${businessId}::uuid and invoice_id = ${invoiceId}::uuid
     order by sent_at`.execute(tx)).rows;
  const reminders = (await sql<{ nth: 1 | 2; at: Date; sent: boolean }>`
    select nth, coalesce(sent_at, drafted_at) as at, sent_at is not null as sent from invoice_reminders
     where business_id = ${businessId}::uuid and invoice_id = ${invoiceId}::uuid order by nth`.execute(tx)).rows;
  return { sends, reminders };
}

/**
 * The invoice as the PDF draws it (core/books/invoicePdf.ts): the business as the books print it on the invoice's
 * page (its name, postal address, ICE / IF / RC where held), the party as copied at issue, the lines and the totals.
 */
export async function invoicePdfViewOf(tx: Tx, businessId: BusinessId, invoiceId: string, today: string, o: { readonly draft?: boolean } = {}): Promise<InvoicePdfView | null> {
  const v = await loadInvoice(tx, businessId, invoiceId, today);
  if (!v || v.status === 'discarded') return null;
  // A draft is drawn only for the owner's own look (I4's preview), marked as a draft; it is never sent.
  if ((v.key === null || v.status === 'draft') && !o.draft) return null;
  const b = (await sql<{ name: string; address: string | null; ice: string | null; tax_id: string | null; rc: string | null; court: string | null;
    vat_number: string | null; company_number: string | null; ein: string | null; country: string | null; paper: string | null; payment: string | null;
    logo_type: string | null; logo_bytes: Buffer | null }>`
    select b.name, b.postal_address as address, b.legal_ice as ice, b.legal_if as tax_id, b.legal_rc as rc, b.legal_rc_court as court, b.vat_number, b.company_number, b.ein,
           b.country, bs.paper_size as paper, bs.payment_details as payment, bs.logo_type, bs.logo_bytes
      from businesses b left join books_settings bs on bs.business_id = b.id where b.id = ${businessId}::uuid`.execute(tx)).rows[0];
  if (!b) return null;
  const sellerLines = [
    ...(b.ice ? [`ICE ${b.ice}`] : []), ...(b.tax_id ? [`IF ${b.tax_id}`] : []),
    ...(b.rc ? [`RC ${b.rc}${b.court ? ` (${b.court})` : ''}`] : []),
    // Jury fix I1 (BOOKS-18): a UK VAT invoice carries the seller's VAT number; the company number and EIN where held
    ...(b.vat_number ? [`VAT ${b.vat_number}`] : []), ...(b.company_number ? [`${registryNameOf(b.country)} ${b.company_number}`] : []), ...(b.ein ? [`EIN ${b.ein}`] : []),
  ];
  const bt = v.billedTo;
  const partyLines = [
    ...(bt.country ? [bt.country] : []), ...(bt.ice ? [`ICE ${bt.ice}`] : []), ...(bt.taxNumber ? [`Tax number ${bt.taxNumber}`] : []),
    ...(bt.registry ? [`Registry ${bt.registry}`] : []), ...(bt.siret ? [`SIRET ${bt.siret}`] : []), ...(bt.registro ? [`Registro Mercantil ${bt.registro}`] : []),
  ];
  // Exact, as the books add (core/types/decimal.ts): never floating point over money.
  const net = v.lines.reduce((s, l) => addDecimal(s, l.net), '0' as Decimal);
  const tax = v.lines.reduce((s, l) => addDecimal(s, l.tax), '0' as Decimal);
  return {
    key: v.key ?? '',
    // Jury fix I3 (rule 142): the customer's language where the PDF's font draws it, the country's paper, the owner's
    // payment details, the order number and terms; a draft marked as one.
    words: pdfWordsOf(invoiceLanguageOf(v.partyLanguage)),
    paper: paperOf(b.paper, b.country), paymentDetails: b.payment, poNumber: v.poNumber ?? null,
    // Rule 200: the law's words for an exempt line (France, Spain) and China's "not a fapiao", after the owner's terms
    terms: [v.terms, ...invoiceMentions(b.country, v.lines.map((l) => l.taxCode))].filter((x): x is string => !!x).join(' · ') || null,
    draft: v.status === 'draft',
    // 0275 — the business's logo at the head of the page, where it uploaded one.
    logo: b.logo_type && b.logo_bytes ? logoForPdf(b.logo_type, new Uint8Array(b.logo_bytes)) : null,
    seller: { name: b.name, address: b.address, lines: sellerLines },
    billedTo: { name: bt.name, address: bt.address, lines: partyLines },
    issueDate: v.issueDate, dueDate: v.dueDate, currency: v.currency, label: v.label,
    lines: v.lines.map((l) => ({ label: l.label, quantity: l.quantity, unitPrice: l.unitPrice, net: l.net, tax: l.tax, taxCode: l.taxCode, ...(l.discount ? { discount: l.discount } : {}) })),
    totals: { net, tax, total: v.total, credited: v.credited, paid: v.paid, owed: owedOn(v.total, v.credited, v.paid) },
  };
}
