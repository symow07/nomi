import { pdfAmount } from './invoicePdf.js';

/**
 * 0226 — THE FEW FIXED SENTENCES THAT TRAVEL WITH AN INVOICE. English only, as every new customer-facing sentence is
 * until a native reader signs its translation (the owner, 2026-11-06: no gate is lifted for another language). The
 * figures are the invoice's own — its number and what it is for, read from the row the database checked — and no
 * sentence here promises anything: the reminder says the invoice is open and thanks a customer who already paid; what
 * the seller does next is nothing this product knows.
 *
 * `promisesWhatNothingKeeps` (rule 90) is run over them in `tests/parity/invoice-words.test.ts`.
 */

export type InvoiceWords = {
  /** F-2026-0001 */
  readonly key: string;
  readonly currency: string;
  /** The amount still owed, as a decimal string. */
  readonly owed: string;
  readonly business: string;
};

/** "MAD 1,440.60" */
export const invoiceAmount = (currency: string, decimal: string): string => `${currency} ${pdfAmount(decimal)}`;

/**
 * Jury fix I3 (BOOKS-7, BOOKS-20; rule 142) — THE CUSTOMER'S LANGUAGE. The sentences and the PDF's few words exist in
 * English, French, Spanish, Portuguese, Arabic and Chinese, for an invoice the OWNER sends (a person pressed Send: the
 * 2026-11-06 rule — no autonomous sentence in another language until a native reader signs it — is about what goes
 * unpressed). A reminder the sweep would send alone still goes alone only in English; in any other language it waits
 * for the owner as a draft, now already in the customer's language (outbound/invoiceReminders.ts). Translations are
 * Nomi's own, queued for a native read in docs/product/NATIVE-REVIEW-UI.md.
 */
export const INVOICE_LANGUAGES = ['en', 'fr', 'es', 'pt', 'ar', 'zh'] as const;
export type InvoiceLanguage = (typeof INVOICE_LANGUAGES)[number];
export const invoiceLanguageOf = (raw: string | null | undefined): InvoiceLanguage => {
  const head = (raw ?? '').slice(0, 2).toLowerCase();
  return (INVOICE_LANGUAGES as readonly string[]).includes(head) ? head as InvoiceLanguage : 'en';
};

type Sentences = {
  caption: (w: InvoiceWords) => string; mailSubject: (w: InvoiceWords) => string; mailText: (w: InvoiceWords) => string;
  linkText: (w: InvoiceWords, url: string) => string; reminderText: (w: InvoiceWords) => string; reminderSubject: (w: InvoiceWords) => string;
};
const A = (w: InvoiceWords) => invoiceAmount(w.currency, w.owed);
const SENTENCES: Readonly<Record<InvoiceLanguage, Sentences>> = {
  en: {
    caption: (w) => `Invoice ${w.key} — ${A(w)}.`,
    mailSubject: (w) => `Invoice ${w.key} from ${w.business}`,
    mailText: (w) => `Invoice ${w.key} for ${A(w)} is attached.`,
    linkText: (w, url) => `Invoice ${w.key} for ${A(w)}. The details are here: ${url}`,
    reminderText: (w) => `A reminder that invoice ${w.key} for ${A(w)} is still open. If it has already been paid, thank you — nothing more is needed.`,
    reminderSubject: (w) => `Reminder: invoice ${w.key} from ${w.business}`,
  },
  fr: {
    caption: (w) => `Facture ${w.key} — ${A(w)}.`,
    mailSubject: (w) => `Facture ${w.key} de ${w.business}`,
    mailText: (w) => `Vous trouverez ci-joint la facture ${w.key} d’un montant de ${A(w)}.`,
    linkText: (w, url) => `Facture ${w.key} d’un montant de ${A(w)}. Le détail est ici : ${url}`,
    reminderText: (w) => `Petit rappel : la facture ${w.key} d’un montant de ${A(w)} reste à régler. Si le paiement a déjà été fait, merci — il n’y a rien d’autre à faire.`,
    reminderSubject: (w) => `Rappel : facture ${w.key} de ${w.business}`,
  },
  es: {
    caption: (w) => `Factura ${w.key} — ${A(w)}.`,
    mailSubject: (w) => `Factura ${w.key} de ${w.business}`,
    mailText: (w) => `Adjuntamos la factura ${w.key} por ${A(w)}.`,
    linkText: (w, url) => `Factura ${w.key} por ${A(w)}. El detalle está aquí: ${url}`,
    reminderText: (w) => `Un recordatorio: la factura ${w.key} por ${A(w)} sigue pendiente. Si ya se pagó, gracias; no hace falta nada más.`,
    reminderSubject: (w) => `Recordatorio: factura ${w.key} de ${w.business}`,
  },
  pt: {
    caption: (w) => `Fatura ${w.key} — ${A(w)}.`,
    mailSubject: (w) => `Fatura ${w.key} de ${w.business}`,
    mailText: (w) => `Segue em anexo a fatura ${w.key} no valor de ${A(w)}.`,
    linkText: (w, url) => `Fatura ${w.key} no valor de ${A(w)}. Os detalhes estão aqui: ${url}`,
    reminderText: (w) => `Um lembrete: a fatura ${w.key} no valor de ${A(w)} continua em aberto. Se já foi paga, agradecemos; não é preciso mais nada.`,
    reminderSubject: (w) => `Lembrete: fatura ${w.key} de ${w.business}`,
  },
  ar: {
    caption: (w) => `الفاتورة ${w.key} — ${A(w)}.`,
    mailSubject: (w) => `الفاتورة ${w.key} من ${w.business}`,
    mailText: (w) => `مرفقة الفاتورة ${w.key} بمبلغ ${A(w)}.`,
    linkText: (w, url) => `الفاتورة ${w.key} بمبلغ ${A(w)}. التفاصيل هنا: ${url}`,
    reminderText: (w) => `للتذكير: الفاتورة ${w.key} بمبلغ ${A(w)} لم تُسدَّد بعد. إذا تم الدفع، فشكرًا، ولا حاجة إلى أي شيء آخر.`,
    reminderSubject: (w) => `تذكير: الفاتورة ${w.key} من ${w.business}`,
  },
  zh: {
    caption: (w) => `发票 ${w.key} — ${A(w)}。`,
    mailSubject: (w) => `${w.business} 的发票 ${w.key}`,
    mailText: (w) => `附件是发票 ${w.key}，金额 ${A(w)}。`,
    linkText: (w, url) => `发票 ${w.key}，金额 ${A(w)}。详情请见：${url}`,
    reminderText: (w) => `温馨提醒：发票 ${w.key}（金额 ${A(w)}）尚未付款。如已付款，谢谢，无需再做任何事。`,
    reminderSubject: (w) => `提醒：${w.business} 的发票 ${w.key}`,
  },
};
const say = (lang: InvoiceLanguage | undefined): Sentences => SENTENCES[lang ?? 'en'];

/** The caption beside the PDF on a channel that carries a caption (WhatsApp, Telegram). */
export const invoiceCaption = (w: InvoiceWords, lang?: InvoiceLanguage): string => say(lang).caption(w);

/** The mail that carries the PDF: its subject and its text (I3: the owner's payment details below, where given). */
export const invoiceMailSubject = (w: InvoiceWords, lang?: InvoiceLanguage): string => say(lang).mailSubject(w);
export const invoiceMailText = (w: InvoiceWords, lang?: InvoiceLanguage): string => say(lang).mailText(w);

/** The message on a channel that carries no file: the figures, and the proforma link where the details are. */
export const invoiceLinkText = (w: InvoiceWords, url: string, lang?: InvoiceLanguage): string => say(lang).linkText(w, url);

/**
 * The reminder, in the assistant's voice and promising nothing: the invoice is open; a customer who has paid is
 * thanked and asked for nothing. "the books will catch up" was considered and left out — it promises a reconciliation
 * nothing here performs.
 */
export const invoiceReminderText = (w: InvoiceWords, lang?: InvoiceLanguage): string => say(lang).reminderText(w);
export const invoiceReminderSubject = (w: InvoiceWords, lang?: InvoiceLanguage): string => say(lang).reminderSubject(w);

/**
 * Which reminder, in the owner's card. Jury fix I3 (BOOKS-20, 0267): keyed to the DUE DATE — the first the day after
 * it, the second a week after that; an invoice with no due date keeps 3 and 10 days after it went.
 */
export const REMINDER_DAYS: Readonly<Record<1 | 2, number>> = { 1: 3, 2: 10 };
export const REMINDER_AFTER_DUE: Readonly<Record<1 | 2, number>> = { 1: 1, 2: 8 };

/**
 * THE PDF'S OWN WORDS, by language. Only the languages the PDF's font draws (Latin: English, French, Spanish,
 * Portuguese); an Arabic or Chinese customer's PDF is in English, and the e-mail around it in their language.
 */
export type PdfWords = {
  readonly invoice: string; readonly draft: string; readonly issued: string; readonly due: string; readonly reference: string; readonly po: string;
  readonly billTo: string; readonly description: string; readonly qty: string; readonly unitPrice: string; readonly tax: string; readonly net: string;
  readonly total: string; readonly credited: string; readonly paid: string; readonly amountDue: string; readonly discount: string;
  readonly payment: string; readonly noPaymentDetails: (seller: string) => string;
};
export const PDF_WORDS: Readonly<Record<'en' | 'fr' | 'es' | 'pt', PdfWords>> = {
  en: { invoice: 'INVOICE', draft: 'DRAFT', issued: 'Issued', due: 'Due', reference: 'Reference', po: 'Your order', billTo: 'Bill to', description: 'Description',
    qty: 'Qty', unitPrice: 'Unit price', tax: 'Tax', net: 'Net', total: 'Total', credited: 'Credited', paid: 'Paid', amountDue: 'Amount due', discount: 'less',
    payment: 'How to pay', noPaymentDetails: (s) => `No payment details are printed on this document on purpose. Confirm them with ${s} directly.` },
  fr: { invoice: 'FACTURE', draft: 'BROUILLON', issued: 'Date', due: 'Échéance', reference: 'Référence', po: 'Votre commande', billTo: 'Facturé à', description: 'Désignation',
    qty: 'Qté', unitPrice: 'Prix unitaire', tax: 'Taxe', net: 'Montant net', total: 'Total', credited: 'Avoir', paid: 'Réglé', amountDue: 'Reste à payer', discount: 'remise',
    payment: 'Règlement', noPaymentDetails: (s) => `Aucune coordonnée de paiement n’est imprimée sur ce document, volontairement. Confirmez-les directement avec ${s}.` },
  es: { invoice: 'FACTURA', draft: 'BORRADOR', issued: 'Fecha', due: 'Vencimiento', reference: 'Referencia', po: 'Su pedido', billTo: 'Facturar a', description: 'Descripción',
    qty: 'Cant.', unitPrice: 'Precio unitario', tax: 'Impuesto', net: 'Base', total: 'Total', credited: 'Abonado', paid: 'Pagado', amountDue: 'Importe pendiente', discount: 'descuento',
    payment: 'Cómo pagar', noPaymentDetails: (s) => `Este documento no lleva datos de pago, a propósito. Confírmelos directamente con ${s}.` },
  pt: { invoice: 'FATURA', draft: 'RASCUNHO', issued: 'Data', due: 'Vencimento', reference: 'Referência', po: 'Seu pedido', billTo: 'Cobrar de', description: 'Descrição',
    qty: 'Qtd.', unitPrice: 'Preço unitário', tax: 'Imposto', net: 'Valor líquido', total: 'Total', credited: 'Creditado', paid: 'Pago', amountDue: 'Valor em aberto', discount: 'desconto',
    payment: 'Como pagar', noPaymentDetails: (s) => `Este documento não traz dados de pagamento, de propósito. Confirme-os diretamente com ${s}.` },
};
export const pdfWordsOf = (lang: InvoiceLanguage | null | undefined): PdfWords =>
  lang === 'fr' || lang === 'es' || lang === 'pt' ? PDF_WORDS[lang] : PDF_WORDS.en;
