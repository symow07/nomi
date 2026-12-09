import type { ConversationState, PendingQuestion, Phase } from '../types/conversation.js';

/**
 * The zero-AI-call fast path.
 *
 * When we have asked the client a yes/no question (pendingQuestion is set) and
 * they answer with a bare yes or no, no model needs to run: the reply is a
 * template and the state change is mechanical. This is both a latency win
 * (<1s target for TC-class inputs) and a cost win (0 tokens).
 *
 * HISTORY: in the n8n system this path existed but was UNREACHABLE — nothing
 * ever wrote pending_question, so the detector never fired, so
 * product_confirmed_by_client could never become true, so no order could ever
 * be confirmed. See docs/architecture/adr/0003. The reply engine now records what it asked
 * (pendingQuestion) and this module consumes it.
 */

/**
 * The words that answer yes, whole. 2026-10-14 (the owner, the language sweep): «好的», «是的», «可以», «确认», «تمام»,
 * «موافق» and "yes please" were not here, and a buyer saying them was quoted again. This list is no longer what keeps
 * that from happening — a yes it does not know goes to the owner (`acceptance.ts`, `maybe_confirmation`) — but every
 * word on it saves the buyer that wait. Written as `bare` reads (Arabic alef forms folded: «أكيد» is «اكيد»).
 */
const YES = new Set([
  'yes', 'yeah', 'yep', 'correct', 'right', 'exactly', 'sure', 'ok', 'okay',
  'confirm', 'confirmed', 'agreed', 'yes please', 'go ahead',
  'نعم', 'صح', 'تمام', 'موافق', 'اكيد', 'ايوه',          // Arabic
  '是', '对', '好', '好的', '是的', '可以', '确认', '行', '没问题',   // Chinese
  'sí', 'si',              // Spanish
  'oui',                   // French
  'да',                    // Russian
]);

const NO = new Set([
  'no', 'nope', 'not', 'wrong', 'incorrect', 'different', 'other',
  'لا',                    // Arabic
  '不是',                  // Chinese
  'non',                   // French
  'нет',                   // Russian
]);

/**
 * The answer as the lists read it: lower case, NFKC, Arabic alef forms and diacritics folded, the punctuation and
 * the few emoji around a bare answer gone ("Yes." «好的。» «تمام!» "ok 👍"), spaces single. Before 2026-10-14 the
 * comparison was exact, and "Yes." was not a yes.
 */
function bare(text: string): string {
  return (text ?? '').normalize('NFKC').toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا')
    .replace(/[\s.,!。，！~～…·:;、\u{1F44D}\u{1F44C}\u{1F64F}\u{1F60A}\u{1F642}]+$/u, '')
    .replace(/^[\s.,!。，！~～…·:;、]+/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export type FastPathType =
  | 'product_confirmed_yes'
  | 'product_confirmed_no'
  | 'order_confirm_yes';

export type FastPathResult =
  | { readonly matched: false }
  | {
      readonly matched: true;
      readonly type: FastPathType;
      readonly reply: string;
      readonly phaseTarget: Phase | null;
      readonly stateChanges: {
        readonly productConfirmedByClient?: boolean;
        readonly clearIdentifiedProduct?: boolean;
        readonly pendingQuestion: PendingQuestion | null; // always resolved
      };
      readonly triggerOrderConfirmation: boolean;
    };

/** Language-keyed reply templates. Deterministic data, not generation. */
const REPLIES: Record<FastPathType, Record<string, string>> = {
  product_confirmed_yes: {
    // The positioning rewrite (2026-09-30): "pieces" assumed wholesale goods.
    en: "Great — glad we're on the same page. How many would you like?",
    // Rule 6: «تحتاج» ("you [masc.] need") addressed the buyer in a gender; a noun phrase addresses nobody.
    ar: 'ممتاز، نعم هذا هو المنتج. ما الكمية المطلوبة تقريبًا؟',
    zh: '好的，就是这个产品。请问需要多少？',
    es: 'Perfecto. ¿Qué cantidad necesitas?',
    fr: "Parfait, c'est bien ce produit. Combien en voulez-vous ?",
    pt: 'Perfeito, é este produto. Quantas unidades você quer?',
  },
  product_confirmed_no: {
    en: "No problem — could you describe what you're looking for in more detail, or send another photo?",
    ar: 'لا مشكلة، هل يمكنك وصف المنتج بشكل أدق أو إرسال صورة أخرى؟',
    zh: '没关系，能再描述一下您需要的产品，或者发一张其他的图片吗？',
    es: 'Sin problema — ¿puedes describir lo que buscas con más detalle o enviar otra foto?',
    fr: 'Pas de problème. Pouvez-vous décrire plus précisément ce que vous cherchez, ou envoyer une autre photo ?',
    pt: 'Sem problema. Pode descrever com mais detalhes o que procura, ou enviar outra foto?',
  },
  order_confirm_yes: {
    en: "Perfect — I'll get your confirmation sent right away.",
    ar: 'ممتاز، سأرسل لك تأكيد الطلب فوراً.',
    zh: '好的，我马上发送确认信息给您。',
    es: 'Perfecto — te envío la confirmación ahora mismo.',
    fr: 'Parfait, je vous envoie la confirmation tout de suite.',
    pt: 'Perfeito, envio a confirmação agora mesmo.',
  },
};

function replyFor(type: FastPathType, language: string | null): string {
  const map = REPLIES[type];
  return map[language ?? 'en'] ?? map['en'] ?? 'Got it — thank you.';
}

export function detectFastPath(text: string, state: ConversationState): FastPathResult {
  const t = bare(text);
  const pending = state.pendingQuestion;
  const lang = state.preferredLanguage;

  // Only single-token answers qualify. "yes I want 500 of them" carries new
  // information and must go through full analysis.
  if (pending === 'product_confirmation') {
    if (YES.has(t)) {
      return {
        matched: true,
        type: 'product_confirmed_yes',
        reply: replyFor('product_confirmed_yes', lang),
        phaseTarget: 'qualification',
        stateChanges: { productConfirmedByClient: true, pendingQuestion: null },
        triggerOrderConfirmation: false,
      };
    }
    if (NO.has(t)) {
      return {
        matched: true,
        type: 'product_confirmed_no',
        reply: replyFor('product_confirmed_no', lang),
        phaseTarget: null,
        stateChanges: {
          productConfirmedByClient: false,
          clearIdentifiedProduct: true,
          pendingQuestion: null,
        },
        triggerOrderConfirmation: false,
      };
    }
  }

  if (pending === 'order_confirmation' && YES.has(t)) {
    return {
      matched: true,
      type: 'order_confirm_yes',
      reply: replyFor('order_confirm_yes', lang),
      phaseTarget: 'confirmation',
      stateChanges: { pendingQuestion: null },
      triggerOrderConfirmation: true,
    };
  }

  return { matched: false };
}
