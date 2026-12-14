/**
 * Rule 175 — WHAT THE OWNER TAUGHT WINS OVER WHAT WAS READ FROM THE SITE.
 *
 * Two facts DISAGREE when they are about the same subject (delivery, returns, payment, opening hours, warranty,
 * discounts: the subject a fact names first) and both give a figure of the same kind (days, a percentage, an amount,
 * an amount "over" a threshold, a time of day) with no figure in common (times of day: not the same times). "Delivery in 3 to 5 days" and "we deliver in
 * 5 days" share a 5: no clash. "Returns within 14 days" and "returns accepted for 30 days": a clash.
 *
 * Pure and cautious: a fact with no subject, or no figure, never clashes. The owner sees every clash it finds and
 * chooses which fact stays; the turn meanwhile answers with the taught one.
 */

export type Subject = 'delivery' | 'returns' | 'payment' | 'hours' | 'warranty' | 'discount';
type Unit = 'days' | 'percent' | 'money' | 'moneyOver' | 'time';

const SUBJECTS: readonly (readonly [Subject, RegExp])[] = [
  ['delivery', /ship|deliver|dispatch|livr|exp[ée]di|env[ií]o|entrega|frete|配送|发货|快递|运费|توصيل|شحن/i],
  ['returns', /return|refund|exchange|retour|rembours|[ée]change|devoluc|devolv|reembols|cambio|troca|退货|退款|换货|إرجاع|ارجاع|استرجاع|استرداد|استبدال/i],
  ['payment', /pay|paiement|pago|pagamento|付款|支付|دفع/i],
  ['hours', /\bopen|hours|horaire|ouvert|horario|abiert|aberto|营业|ساعات|مفتوح/i],
  ['warranty', /warrant|guarantee|garanti|保修|保证|ضمان/i],
  ['discount', /discount|promo|coupon|remise|r[ée]duction|descuento|desconto|折扣|优惠|خصم|تخفيض/i],
];

/** The subject a fact names first, or null. */
export function subjectOf(text: string): Subject | null {
  let best: { s: Subject; at: number } | null = null;
  for (const [s, re] of SUBJECTS) {
    const m = re.exec(text);
    if (m && (best === null || m.index < best.at)) best = { s, at: m.index };
  }
  return best?.s ?? null;
}

/** Eastern Arabic and Persian digits as 0–9, grouped thousands as one number, a decimal comma as a point. */
const plain = (text: string): string => text
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
  // Thousands grouped by a comma or a (narrow) no-break space are one number: "$1,200", "1 200 MAD".
  .replace(/(\d)[,\u00a0\u202f](?=\d{3}(?!\d))/g, '$1')
  .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');

const N = String.raw`(\d+(?:\.\d+)?)`;
const RANGE = String.raw`${N}(?:\s*(?:-|–|to|à|a|au|al|até|إلى|到|至)\s*${N})?`;
const DAY = /^(?:business |working |calendar )?(?:days?|jours?|d[ií]as|天|日|أيام|يوم|أيّام)/i;
const WEEK = /^(?:weeks?|semaines?|semanas?|周|星期|أسابيع|أسبوع)/i;
const MONTH = /^(?:months?|mois|mes(?:es)?|个月|月|أشهر|شهر)/i;
const CURRENCY = String.raw`(?:[$€£¥]|usd|eur|gbp|mad|cad|aud|cny|rmb|dhs?|dirhams?|درهم|元|euros?|dollars?|pounds?)`;
const OVER = /(?:over|above|from|more than|at least|plus de|d[èe]s|à partir de|m[áa]s de|desde|a partir de|acima de|满|超过|以上|أكثر من|فوق|ابتداء من)\s*$/i;

/** Every figure a fact gives, by kind. */
export function figuresOf(text: string): ReadonlyMap<Unit, ReadonlySet<number>> {
  const t = plain(text);
  const out = new Map<Unit, Set<number>>();
  const add = (u: Unit, n: number) => { if (Number.isFinite(n)) { const s = out.get(u) ?? new Set<number>(); s.add(n); out.set(u, s); } };
  for (const m of t.matchAll(new RegExp(String.raw`${RANGE}\s*(\S+(?:\s\S+)?)`, 'gi'))) {
    const after = m[3] ?? '';
    const k = DAY.test(after) ? 1 : WEEK.test(after) ? 7 : MONTH.test(after) ? 30 : 0;
    if (k === 0) continue;
    add('days', Number(m[1]) * k);
    if (m[2]) add('days', Number(m[2]) * k);
  }
  for (const m of t.matchAll(new RegExp(String.raw`${N}\s*%`, 'g'))) add('percent', Number(m[1]));
  const money = new RegExp(String.raw`${CURRENCY}\s*${N}|${N}\s*${CURRENCY}`, 'gi');
  for (const m of t.matchAll(money)) {
    if (/%/.test(t.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 1))) continue;
    add(OVER.test(t.slice(Math.max(0, (m.index ?? 0) - 16), m.index)) ? 'moneyOver' : 'money', Number(m[1] ?? m[2]));
  }
  // A time of day: "9am", "6 pm", "18:00", "18h30". A number of hours ("48h", "24 hours") is a delay, in days.
  for (const m of t.matchAll(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b|\b(\d{1,2})(?::|h)(\d{2})\b/gi)) {
    if (m[4] !== undefined) { add('time', Number(m[4]) * 60 + Number(m[5])); continue; }
    add('time', (Number(m[1]) % 12 + (/pm/i.test(m[3] ?? '') ? 12 : 0)) * 60 + Number(m[2] ?? 0));
  }
  for (const m of t.matchAll(/\b(\d{1,3})\s*(?:h|hrs?|hours?|heures?|horas?|小时|ساعة)(?![\w\d])/gi)) add('days', Number(m[1]) / 24);
  return out;
}

/** Do two facts disagree (see above)? */
export function disagree(a: string, b: string): boolean {
  const s = subjectOf(a);
  if (s === null || s !== subjectOf(b)) return false;
  const fa = figuresOf(a); const fb = figuresOf(b);
  for (const [u, xs] of fa) {
    const ys = fb.get(u);
    if (!ys || ys.size === 0 || xs.size === 0) continue;
    // Opening hours must match exactly; a delay or an amount clashes only with no figure in common.
    if (u === 'time' ? xs.size !== ys.size || [...xs].some((x) => !ys.has(x)) : ![...xs].some((x) => ys.has(x))) return true;
  }
  return false;
}

/** The first taught fact a read fact disagrees with, or null. */
export function clashWith<T extends { readonly content: string }>(read: string, taught: readonly T[]): T | null {
  return taught.find((x) => disagree(read, x.content)) ?? null;
}
