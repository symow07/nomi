import type { FactoryClosure } from '../commerce/closures.js';
import { WEEK_DAYS, type Week, type WeekDay } from '../owner/week.js';
import { localMinutes } from './autonomy.js';
import type { FixedLanguage } from './gateLanguage.js';
import { HANDOFF_REPLIES } from './templates.js';
import { dateFormat } from '../owner/intl.js';

/**
 * B4 (jury fix, AGENT-19 and AGENT-M9) — NO DEAD ENDS: A CUSTOMER HANDED TO A PERSON IS TOLD ROUGHLY WHEN.
 *
 * "Someone will reply as soon as they can" said nothing a customer could plan on, and at night it read as a shop that
 * had gone. The owner's hours (Settings › Hours and holidays: the week, `businesses.working_hours`, rule 117) and the
 * workspace's time zone (rule 41) say when a person is there. The sentence names the business's hours, never a
 * promise of minutes: open now, "we are open today until 18:00"; closed, "when we open, tomorrow at 09:00". Hours not
 * written as a week, or no opening in the next 14 days, and the sentence is the one it always was.
 *
 * A holiday (her closures) is skipped: a closed day inside one is not an opening.
 *
 * Pure per ADR-0002: the clock, the zone and the week are given.
 */

export type ReplyWhen =
  | { readonly kind: 'open'; readonly until: string }
  | { readonly kind: 'closed'; readonly day: 'today' | 'tomorrow' | WeekDay; readonly at: string };

const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** The weekday and the calendar date (YYYY-MM-DD) in the zone, `days` after `now`. */
function localDay(now: Date, zone: string, days: number): { readonly day: WeekDay; readonly date: string } {
  const at = new Date(now.getTime() + days * 86_400_000);
  const parts = dateFormat('en-GB', { timeZone: zone, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  const day = get('weekday').toLowerCase().slice(0, 3) as WeekDay;
  return { day: WEEK_DAYS.includes(day) ? day : 'mon', date: `${get('year')}-${get('month')}-${get('day')}` };
}

const closedOn = (date: string, closures: readonly FactoryClosure[]): boolean =>
  closures.some((c) => c.from.toISOString().slice(0, 10) <= date && date <= c.to.toISOString().slice(0, 10));

export function replyWhen(input: {
  readonly week: Week | null;
  readonly zone: string;
  readonly now: Date;
  readonly closures?: readonly FactoryClosure[];
}): ReplyWhen | null {
  const { week, zone, now } = input;
  if (!week) return null;
  const closures = input.closures ?? [];
  const nowMin = localMinutes(now, zone);
  for (let d = 0; d <= 14; d++) {
    const { day, date } = localDay(now, zone, d);
    const h = week[day];
    if (!h.open || closedOn(date, closures)) continue;
    if (d === 0) {
      if (nowMin >= minutesOf(h.from) && nowMin < minutesOf(h.to)) return { kind: 'open', until: h.to };
      if (nowMin >= minutesOf(h.to)) continue;            // today's hours are over
      return { kind: 'closed', day: 'today', at: h.from };
    }
    return { kind: 'closed', day: d === 1 ? 'tomorrow' : day, at: h.from };
  }
  return null;
}

const BCP: Readonly<Record<FixedLanguage, string>> = { en: 'en', zh: 'zh-Hans', ar: 'ar', es: 'es', fr: 'fr', pt: 'pt' };
const RELATIVE: Readonly<Record<FixedLanguage, { readonly today: string; readonly tomorrow: string }>> = {
  en: { today: 'today', tomorrow: 'tomorrow' },
  zh: { today: '今天', tomorrow: '明天' },
  ar: { today: 'اليوم', tomorrow: 'غدًا' },
  es: { today: 'hoy', tomorrow: 'mañana' },
  fr: { today: "aujourd'hui", tomorrow: 'demain' },
  pt: { today: 'hoje', tomorrow: 'amanhã' },
};

function dayWord(l: FixedLanguage, day: 'today' | 'tomorrow' | WeekDay): string {
  if (day === 'today' || day === 'tomorrow') return RELATIVE[l][day];
  const name = dateFormat(BCP[l], { weekday: 'long', timeZone: 'UTC' })
    .format(new Date(Date.UTC(2024, 0, 1 + WEEK_DAYS.indexOf(day))));
  // "el lunes", "يوم الاثنين": the language's own way of saying "on Monday".
  return l === 'es' ? `el ${name}` : l === 'ar' ? `يوم ${name}` : name;
}

/** The fixed hand-off sentence, with when a person is there. No `when`: the sentence it always was. */
export function handoffReply(l: FixedLanguage, when: ReplyWhen | null): string {
  if (when === null) return HANDOFF_REPLIES[l];
  if (when.kind === 'open') {
    const u = when.until;
    switch (l) {
      case 'en': return `Thanks — someone from our team will reply to you personally. We are open today until ${u}.`;
      case 'zh': return `谢谢——我们团队会有人亲自回复您。我们今天营业到${u}。`;
      case 'ar': return `شكرًا — سيصلك ردّ شخصي من فريقنا. ساعات العمل اليوم حتى ${u}.`;
      case 'es': return `Gracias. Alguien de nuestro equipo te responderá personalmente. Hoy atendemos hasta las ${u}.`;
      case 'fr': return `Merci. Quelqu'un de notre équipe vous répondra personnellement. Nous sommes ouverts aujourd'hui jusqu'à ${u}.`;
      case 'pt': return `Agradecemos a mensagem. Alguém da nossa equipe vai responder pessoalmente. Hoje atendemos até às ${u}.`;
    }
  }
  const d = dayWord(l, when.day);
  const a = when.at;
  switch (l) {
    case 'en': return `Thanks — someone from our team will reply to you personally when we open, ${d} at ${a}.`;
    case 'zh': return `谢谢——我们开门后会有人亲自回复您：${d}${a}开始营业。`;
    case 'ar': return `شكرًا — سيصلك ردّ شخصي من فريقنا عند بدء العمل، ${d} الساعة ${a}.`;
    case 'es': return `Gracias. Alguien de nuestro equipo te responderá personalmente cuando abramos, ${d} a las ${a}.`;
    case 'fr': return `Merci. Quelqu'un de notre équipe vous répondra personnellement à notre ouverture, ${d} à ${a}.`;
    case 'pt': return `Agradecemos a mensagem. Alguém da nossa equipe vai responder pessoalmente quando abrirmos, ${d} às ${a}.`;
  }
}
