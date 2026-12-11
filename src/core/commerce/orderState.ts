/**
 * M46 — after the order.
 *
 * `confirmable.ts` and `invoice.ts` exist, and the trail stops dead at
 * confirmation. Three weeks later a buyer writes "where is my order?" and there
 * is nothing in this product that can answer him — not because the answer is
 * hard, but because nobody wrote it down. For a Yiwu supplier that silence is
 * the half that produces repeat business, and it is also the half that produces
 * the phone call at 11pm.
 *
 * ── SHE SETS IT. NOTHING IS INFERRED ──────────────────────────────────────
 *
 * There is no rule here that advances an order because time passed, because an
 * invoice was issued, or because a lead time elapsed. An order is in production
 * when she says it is. The alternative — deriving a state from a schedule — is
 * a promise made by arithmetic, and the buyer holding it is holding HER to it.
 *
 * ── AND NOMI NEVER ESTIMATES A DATE FROM A STATE ──────────────────────────
 *
 * This is the whole safety rule of the milestone, and it is one sentence: the
 * reply says WHICH state and WHEN SHE SET IT, and stops. "In production since
 * the 3rd" is a fact she wrote. "Should ship around the 20th" is a delivery
 * promise assembled out of a state and a lead time by something that has never
 * seen her factory floor — and M44 already established that she does not
 * promise dates her factory cannot hit.
 *
 * So the buyer-facing sentence is built HERE, deterministically, from two
 * fields. No model writes it, which is the only way to be sure no model
 * embellishes it.
 *
 * Pure per ADR-0002.
 */
import type { FixedLanguage } from '../conversation/gateLanguage.js';
import { dateFormat } from '../owner/intl.js';

/**
 * The states an order can be in.
 *
 * These four are the ones the schema has carried since 0004, and they are the
 * words a Yiwu supplier actually uses to a buyer. There is no owner-defined
 * vocabulary: a state that only she understands cannot be reported to a buyer
 * in his language, and inventing a vocabulary system before watching a real
 * factory use these would be guessing. What she calls it in her own words goes
 * in the note, which is hers and is never sent.
 */
export const ORDER_STATES = ['confirmed', 'in_production', 'shipped', 'cancelled'] as const;
export type OrderState = (typeof ORDER_STATES)[number];

export const isOrderState = (s: string): s is OrderState =>
  (ORDER_STATES as readonly string[]).includes(s);

/**
 * G4 — what a BUYER can be told an order's state is. The four she records,
 * plus 'pending_confirmation': a state no one records any more but that the
 * 0034 backfill copied from orders created before the log existed. Such an
 * order used to be dropped by the lookup, so "where is my order?" fell through
 * to the model — which may say anything. It is reported as what it is.
 */
export type ReportedOrderState = OrderState | 'pending_confirmation';

export const isReportedOrderState = (s: string): s is ReportedOrderState =>
  isOrderState(s) || s === 'pending_confirmation';

/** One thing she recorded about an order. Append-only: history, not state. */
export type OrderUpdate = {
  readonly state: OrderState;
  /** When SHE recorded it — not when anything happened downstream. */
  readonly at: Date;
  /** Hers. Never sent to a buyer: it is a note to herself. */
  readonly note: string | null;
  /** A courier's reference, pasted. This product does not call a courier. */
  readonly trackingReference: string | null;
  readonly by: string;
};

/**
 * Did this buyer ask where his order is?
 *
 * Deterministic, for the same reason M45's matcher is: it decides whether a
 * REPLY is produced from a row rather than by a model, and that decision must
 * not vary between two identical messages.
 */
const STATUS_PHRASES: readonly string[] = [
  // English
  'where is my order', 'order status', 'status of my order', 'any update on my order',
  'when will it ship', 'has it shipped', 'shipping update', 'tracking number', 'tracking no',
  // 中文
  // B12 — not a bare 我的订单 ("my order"): since a question with nothing on record goes to a person, "delete my
  // order and place a new one" must not read as one.
  '我的订单到', '我的订单呢', '我的订单怎么样', '订单进度', '发货了吗', '什么时候发货', '快递单号', '物流单号', '到哪了',
  // العربية
  'أين طلبي', 'حالة الطلب', 'هل تم الشحن', 'رقم التتبع',
];

export function asksOrderStatus(text: string): boolean {
  const t = (text ?? '').toLowerCase();
  return STATUS_PHRASES.some((p) => t.includes(p.toLowerCase()));
}

/** B12 (0256) — after how many days a recorded stage is too old to tell a customer alone, unless the owner says. */
export const ORDER_STALE_DAYS_DEFAULT = 7;

/**
 * B12 — the stage was last set more than `days` days before `now`: the customer may be told something that stopped
 * being true, so a person answers instead. Exactly `days` days is still fresh.
 */
export const orderStageStale = (at: Date, now: Date, days: number): boolean =>
  now.getTime() - at.getTime() > days * 86_400_000;

/**
 * B12 — the stage, in the customer's language. The positioning rewrite: not everything sold is produced to order, so
 * `in_production` is "being prepared". Each sentence is about the order, never the customer, so none takes a gender.
 * Queued for a native read (docs/product/NATIVE-REVIEW-UI.md).
 */
const STATE_WORDS: Readonly<Record<FixedLanguage, Readonly<Record<ReportedOrderState, string>>>> = {
  en: { confirmed: 'confirmed', in_production: 'being prepared', shipped: 'shipped', cancelled: 'cancelled', pending_confirmation: 'awaiting confirmation' },
  zh: { confirmed: '已确认', in_production: '准备中', shipped: '已发货', cancelled: '已取消', pending_confirmation: '待确认' },
  ar: { confirmed: 'مؤكَّد', in_production: 'قيد التجهيز', shipped: 'تم شحنه', cancelled: 'ملغى', pending_confirmation: 'بانتظار التأكيد' },
  es: { confirmed: 'confirmado', in_production: 'en preparación', shipped: 'enviado', cancelled: 'cancelado', pending_confirmation: 'pendiente de confirmación' },
  fr: { confirmed: 'confirmée', in_production: 'en préparation', shipped: 'expédiée', cancelled: 'annulée', pending_confirmation: 'en attente de confirmation' },
  pt: { confirmed: 'confirmado', in_production: 'em preparação', shipped: 'enviado', cancelled: 'cancelado', pending_confirmation: 'aguardando confirmação' },
};

const STATUS_SENTENCE: Readonly<Record<FixedLanguage, {
  readonly line: (ref: string, state: string, when: string) => string;
  readonly tracking: (t: string) => string;
}>> = {
  en: { line: (r, s, w) => `Order ${r} is ${s} as of ${w}.`, tracking: (t) => ` The tracking reference is ${t}.` },
  zh: { line: (r, s, w) => `订单 ${r}：${s}（${w} 更新）。`, tracking: (t) => `物流单号：${t}。` },
  ar: { line: (r, s, w) => `الطلب ${r}: ${s}، حتى ${w}.`, tracking: (t) => ` رقم التتبع: ${t}.` },
  es: { line: (r, s, w) => `Pedido ${r}: ${s}, a fecha de ${w}.`, tracking: (t) => ` Número de seguimiento: ${t}.` },
  fr: { line: (r, s, w) => `Commande ${r} : ${s}, au ${w}.`, tracking: (t) => ` Numéro de suivi : ${t}.` },
  pt: { line: (r, s, w) => `Pedido ${r}: ${s}, em ${w}.`, tracking: (t) => ` Código de rastreamento: ${t}.` },
};

/** B12 — a date in the customer's language, with Latin digits (the numeral guard reads those). */
const DATE_TAG: Readonly<Record<FixedLanguage, string>> = {
  en: 'en', zh: 'zh-Hans', ar: 'ar-u-nu-latn', es: 'es', fr: 'fr', pt: 'pt',
};
export function orderStatusDate(l: FixedLanguage, d: Date, zone: string): string {
  return dateFormat(DATE_TAG[l], { timeZone: zone, month: 'short', day: 'numeric', weekday: 'short' }).format(d);
}

/**
 * What a buyer may be told: the state, the date she set it, and a tracking
 * reference if she pasted one. Nothing else.
 *
 * NO ESTIMATE APPEARS HERE and none can be added by the caller: this returns a
 * finished sentence rather than a context for a model to write around. The
 * numerals it contains are the date's own, and `guardNumerals` sees them
 * through the `allow` list the caller passes — which is exactly the digits of
 * this sentence and nothing more.
 */
export function orderStatusReply(input: {
  readonly reference: string;
  readonly update: Omit<OrderUpdate, 'state'> & { readonly state: ReportedOrderState };
  readonly formatDate: (d: Date) => string;
  /** B12 — the customer's language (the gate's fixed set); English when not given. */
  readonly language?: FixedLanguage;
}): { reply: string; allow: readonly number[] } {
  const { reference, update } = input;
  const l = input.language ?? 'en';
  const when = input.formatDate(update.at);
  const said = STATUS_SENTENCE[l];
  const tracking = update.trackingReference ? said.tracking(update.trackingReference) : '';
  const reply = said.line(reference, STATE_WORDS[l][update.state], when) + tracking;

  // Every digit in the sentence, sourced. The reference and the tracking
  // reference are strings she wrote; the date is the one she set. Nothing here
  // is arithmetic, which is the point.
  const digits = (s: string): number[] =>
    [...s.matchAll(/\d[\d,]*(?:\.\d+)?/g)]
      .map((m) => Number(m[0].replace(/,/g, '')))
      .filter((n) => Number.isFinite(n));

  return { reply, allow: digits(reply) };
}
