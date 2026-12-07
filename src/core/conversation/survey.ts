/**
 * S6 (Phase 5, item 20; 0202) — HOW DID WE DO? One question, after an order the owner confirmed. Pure.
 *
 * It is a sentence the buyer reads, sent without anyone pressing send, so it is held exactly as the disclosure is:
 * written here, and sent in a language only once a reader of that language has signed THAT sentence (`SIGNED`, by
 * name and date, in the same commit). Change one letter and the language stops being asked until it is signed again.
 * English is signed (the owner, 2026-11-06, Block 1 #4); until native readers sign the rest, no buyer is asked in them,
 * whatever the switch says.
 *
 * Asked only where it is free (the owner, 2026-10-21): on a chat channel inside the buyer's own 24 hours — free-form
 * there costs nothing, and outside it only a paid template could reach them, which a survey never is. E-mail is free
 * too, but a letter needs a subject the reader signs as well; it waits for that sentence.
 */
export const SURVEY_LOCALES = ['en', 'zh', 'ar', 'es', 'fr'] as const;
export type SurveyLocale = (typeof SURVEY_LOCALES)[number];

const TEXT: Readonly<Record<SurveyLocale, string>> = {
  en: 'Thank you for your order with {business}. How did we do? Reply with a number from 1 (poor) to 5 (excellent).',
  zh: '感谢您在{business}下单。您对这次的服务满意吗？请回复 1（很差）到 5（很好）之间的数字。',
  // No gender for the buyer (rule 6): a noun phrase and «يكفي», never an imperative.
  ar: 'شكرًا على الطلب من {business}. ما تقييم التجربة معنا؟ يكفي الرد برقم من 1 (ضعيف) إلى 5 (ممتاز).',
  es: 'Gracias por tu pedido a {business}. ¿Qué tal lo hicimos? Responde con un número del 1 (mal) al 5 (excelente).',
  fr: 'Merci pour votre commande chez {business}. Votre avis nous intéresse : répondez par un chiffre de 1 (mauvais) à 5 (excellent).',
};

/**
 * The sentences a reader signed, by language: the exact text and who signed it. Written here only in the commit that
 * names the reader; never by an assistant.
 */
const SIGNED: Readonly<Partial<Record<SurveyLocale, { readonly text: string; readonly by: string }>>> = {
  en: { text: TEXT.en, by: 'symow, the owner, 2026-11-06 — read and signed as the finishing roadmap, Block 1 #4, orders (English only; the other languages wait for their readers)' },
};

/** Which languages may be asked, and in which words: the signed sentence that is still the one written above. */
export type SurveySigned = Readonly<Partial<Record<SurveyLocale, string>>>;
export const SURVEY_SIGNED: SurveySigned = Object.freeze(Object.fromEntries(
  SURVEY_LOCALES.flatMap((l) => (SIGNED[l]?.text === TEXT[l] ? [[l, TEXT[l]]] : []))) as SurveySigned);

/** The sentence as written, for a reader to sign (and for the tests). */
export const surveyText = (l: SurveyLocale): string => TEXT[l];

/**
 * The business's name in a sentence. A name that ends in a full stop ("Westlake Canvas Co.") is not followed by the
 * sentence's own: "…with Westlake Canvas Co.. How did we do?" read as a typing mistake (the text audit, 2026-11-26).
 */
export const withBusiness = (text: string, name: string): string =>
  text.split('{business}').map((part, i) => (i > 0 && name.endsWith('.') && part.startsWith('.') ? part.slice(1) : part)).join(name);

/** The question in the buyer's language, or null: no language known, none of the five, or not signed. */
export function surveyFor(language: string | null | undefined, business: string, signed: SurveySigned = SURVEY_SIGNED):
  { readonly locale: SurveyLocale; readonly text: string } | null {
  const head = (language ?? '').slice(0, 2).toLowerCase();
  const locale = SURVEY_LOCALES.find((l) => l === head);
  const name = business.replace(/\s+/g, ' ').trim();
  if (!locale || !name) return null;
  const text = signed[locale];
  return text ? { locale, text: withBusiness(text, name) } : null;
}

/** The channels a survey may be asked on: chat, where inside the buyer's 24 hours a message costs nothing. */
export const SURVEY_CHANNELS: ReadonlySet<string> = new Set(['whatsapp', 'instagram', 'messenger']);
/** Asked with an hour of the window to spare, so the answer has room and the send never meets a shut window. */
export const SURVEY_MARGIN_MS = 3_600_000;
const WINDOW_MS = 24 * 3_600_000;

/** Free to ask now? A chat channel, and the buyer wrote within their 24 hours, with the margin to spare. */
export function freeToAsk(channel: string, lastInboundAt: Date | null, now: Date): boolean {
  if (!SURVEY_CHANNELS.has(channel) || lastInboundAt === null) return false;
  return now.getTime() - lastInboundAt.getTime() <= WINDOW_MS - SURVEY_MARGIN_MS;
}

/** How long after the order the question waits, so the confirmation goes first. */
export const SURVEY_DELAY_MS = 10 * 60_000;
/** How long an answer is taken as one: the buyer's 24 hours after the question. */
export const SURVEY_ANSWER_MS = WINDOW_MS;

const DIGITS: Readonly<Record<string, number>> = {
  '1': 1, '2': 2, '3': 3, '4': 4, '5': 5,
  '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5,
  '一': 1, '二': 2, '三': 3, '四': 4, '五': 5,
};
/** What may follow the number and still be only the number: "/5", "分", "stars", "étoiles", «نجوم»… */
const AFTER = /^(?:\/\s*5|分|星|颗星|stars?|étoiles?|estrellas?|نجوم|نجمة|نجمات)?[\s.!。！]*$/u;

/**
 * Is this message ONLY a score from 1 to 5? A number alone (Western, Arabic-Indic, Persian, full-width, Chinese),
 * with at most "/5", "分" or the word for stars after it, or one to five stars and nothing else. Anything more is a
 * message, and goes to the assistant as any other: "5 more pieces please" is an order, not a score.
 */
export function surveyScore(text: string): 1 | 2 | 3 | 4 | 5 | null {
  const t = text.normalize('NFKC').trim().toLowerCase();
  if (!t) return null;
  const stars = /^(?:⭐|★|🌟)+$/u.exec(t.replace(/\s+/g, '').replace(/️/g, ''));
  if (stars) {
    const n = [...stars[0]].length;
    return n >= 1 && n <= 5 ? (n as 1 | 2 | 3 | 4 | 5) : null;
  }
  const first = [...t][0]!;
  const n = DIGITS[first];
  if (n === undefined) return null;
  const rest = t.slice(first.length).trim();
  // "50", "1.5", "5000": a second figure is not a score.
  if (/^[.,]?\p{N}/u.test(rest)) return null;
  return AFTER.test(rest) ? (n as 1 | 2 | 3 | 4 | 5) : null;
}

/**
 * The thank-you for an answer (the owner, 2026-10-22: a buyer who answered and heard nothing thinks it broke). Held
 * like the question: sent in a language only once its reader signed this exact sentence; until then the answer is
 * kept and nothing is said — a known gap, waiting on that signature, not a decision.
 */
const THANKS: Readonly<Record<SurveyLocale, string>> = {
  en: 'Thank you — that helps {business}.',
  zh: '谢谢您的评价，这对{business}很有帮助。',
  ar: 'شكرًا على التقييم، فهو مفيد لـ{business}.',
  es: 'Gracias, eso ayuda a {business}.',
  fr: 'Merci, cela aide {business}.',
};
const THANKS_SIGNED: Readonly<Partial<Record<SurveyLocale, { readonly text: string; readonly by: string }>>> = {
  en: { text: THANKS.en, by: 'symow, the owner, 2026-11-06 — read and signed as the finishing roadmap, Block 1 #4, orders (English only; the other languages wait for their readers)' },
};
export const SURVEY_THANKS_SIGNED: SurveySigned = Object.freeze(Object.fromEntries(
  SURVEY_LOCALES.flatMap((l) => (THANKS_SIGNED[l]?.text === THANKS[l] ? [[l, THANKS[l]]] : []))) as SurveySigned);
/** The thank-you as written, for its reader (and the tests). */
export const surveyThanksText = (l: SurveyLocale): string => THANKS[l];
/** The thank-you in the language the question was asked in, or null: not signed there. */
export const surveyThanksFor = (language: string | null | undefined, business: string, signed: SurveySigned = SURVEY_THANKS_SIGNED) =>
  surveyFor(language, business, signed);

/**
 * Jury fix K4 (0260) — the question after a conversation is CLOSED: no order, so it asks about the help, not the
 * purchase. Held exactly as the order's question: sent in a language only once a reader signed THIS sentence here.
 * None is signed yet (2026-12-07): the switch can be on and nobody is asked until the owner signs the wording.
 */
const CLOSED_TEXT: Readonly<Record<SurveyLocale, string>> = {
  en: 'Thank you for writing to {business}. How did we do? Reply with a number from 1 (poor) to 5 (excellent).',
  zh: '感谢您联系{business}。您对这次的服务满意吗？请回复 1（很差）到 5（很好）之间的数字。',
  // No gender for the customer (rule 6): a noun phrase and «يكفي», never an imperative.
  ar: 'شكرًا على التواصل مع {business}. ما تقييم التجربة معنا؟ يكفي الرد برقم من 1 (ضعيف) إلى 5 (ممتاز).',
  es: 'Gracias por escribir a {business}. ¿Qué tal lo hicimos? Responde con un número del 1 (mal) al 5 (excelente).',
  fr: 'Merci d’avoir écrit à {business}. Votre avis nous intéresse : répondez par un chiffre de 1 (mauvais) à 5 (excellent).',
};
const CLOSED_SIGNED: Readonly<Partial<Record<SurveyLocale, { readonly text: string; readonly by: string }>>> = {};
export const SURVEY_CLOSED_SIGNED: SurveySigned = Object.freeze(Object.fromEntries(
  SURVEY_LOCALES.flatMap((l) => (CLOSED_SIGNED[l]?.text === CLOSED_TEXT[l] ? [[l, CLOSED_TEXT[l]]] : []))) as SurveySigned);
/** The closed conversation's question as written, for its reader (and the tests). */
export const surveyClosedText = (l: SurveyLocale): string => CLOSED_TEXT[l];
/** A customer is asked after a closed conversation at most once in this long, whatever was closed since. */
export const SURVEY_CLOSED_EVERY_MS = 30 * 86_400_000;
