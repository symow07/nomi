import { parseLocale, type Locale } from '../core/owner/i18n/locale.js';
import type { GroupMessage } from './telegramGroup.js';

/**
 * Block G (0255) — WHAT A MESSAGE TO THE BOT ASKS, decided by fixed rules before any model is asked. The commands of
 * a group (link, a member's own code, notes, stop, recap, yes, no, help) are words, never guessed; only what is left —
 * a question, or a write in someone's own words — reaches the model (`understand` for a write, the advisor for a
 * question), and only after the day's allowance (rule 56).
 */

export type Intent =
  | { readonly kind: 'link'; readonly code: string }
  | { readonly kind: 'me'; readonly code: string }
  | { readonly kind: 'notes' }
  | { readonly kind: 'stop' }
  | { readonly kind: 'recap' }
  | { readonly kind: 'yes' }
  | { readonly kind: 'no' }
  | { readonly kind: 'help' }
  /** A write in the asker's words: the model reads what it is (`understand`). */
  | { readonly kind: 'write'; readonly text: string }
  | { readonly kind: 'question'; readonly text: string };

/** A link or member code as typed: eight to ten letters and digits of the codes' alphabet, a hyphen allowed. */
const CODE = /^([A-Za-z0-9]{4,5}-?[A-Za-z0-9]{4,5})$/;

const quote = (w: string): string => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const one = (words: readonly string[]): RegExp => new RegExp(`^(?:${words.map(quote).join('|')})[.!。！]?$`, 'iu');
const NOTES = one(['take notes', 'take note', 'start notes', 'notes', 'start taking notes', 'prends des notes', 'prenez des notes',
  'toma notas', 'tomar notas', '做笔记', '记笔记', '开始记录', 'سجل الملاحظات', 'دون الملاحظات', 'تدوين الملاحظات']);
const STOP = one(['stop', 'stop notes', 'stop taking notes', 'end notes', 'done', 'arrête', 'arrêter', 'fin', 'para', 'parar', 'detente',
  '停止', '停', '结束', 'توقف', 'إيقاف']);
const RECAP = one(['recap', 'summary', 'summarise', 'summarize', 'résumé', 'resume', 'resumen', '总结', '小结', 'ملخص', 'تلخيص']);
const YES = one(['yes', 'y', 'ok', 'okay', 'yes please', 'confirm', 'oui', 'sí', 'si', 'vale', '是', '好', '可以', '确认', 'نعم', 'موافق']);
const NO = one(['no', 'n', 'cancel', 'non', 'annuler', 'cancelar', '不', '不要', '取消', 'لا', 'إلغاء']);
const HELP = one(['help', 'aide', 'ayuda', '帮助', 'مساعدة', '?', '？']);

/**
 * A write is asked in a write's own words: put something on the calendar, remind the group, or tell a customer. Only
 * then is the model asked what it is; any other message is a question (the advisor answers it, or says what it can).
 */
const WRITE = /\b(add|put|schedule|book|create|remind|reminder|tell|send|message|write to|let .{1,40} know|ajoute|ajouter|rappelle|rappel|dis à|écris à|envoie|añade|agrega|programa|recuérda|recuerda|dile|escribe a|envía)\b|添加|加到|安排|提醒|告诉|发给|أضف|ذكر|ذكّر|أخبر|أرسل/iu;

export function intentOf(m: Pick<GroupMessage, 'command' | 'body'>): Intent {
  const body = m.body.trim();
  const cmd = m.command;
  if (cmd === 'link' || /^link\s/i.test(body)) {
    const code = (cmd === 'link' ? body : body.replace(/^link\s+/i, '')).trim();
    return CODE.test(code) ? { kind: 'link', code } : { kind: 'help' };
  }
  if (cmd === 'me' || /^(?:me|this is me|it'?s me|c'est moi|soy yo|是我|أنا)\s+\S/i.test(body)) {
    const code = (cmd === 'me' ? body : body.replace(/^(?:me|this is me|it'?s me|c'est moi|soy yo|是我|أنا)\s+/i, '')).trim();
    return CODE.test(code) ? { kind: 'me', code } : { kind: 'help' };
  }
  if (cmd === 'notes' || NOTES.test(body)) return { kind: 'notes' };
  if (cmd === 'stop' || STOP.test(body)) return { kind: 'stop' };
  if (cmd === 'recap' || RECAP.test(body)) return { kind: 'recap' };
  if (cmd === 'help' || body === '' || HELP.test(body)) return { kind: 'help' };
  if (YES.test(body)) return { kind: 'yes' };
  if (NO.test(body)) return { kind: 'no' };
  if (WRITE.test(body)) return { kind: 'write', text: body };
  return { kind: 'question', text: body };
}

/** The language a group answer is in: the asker's own Telegram language when the owner pages speak it, else English. */
export function localeOfMember(language: string | null): Locale {
  return parseLocale((language ?? '').slice(0, 2).toLowerCase()) ?? 'en';
}

/** A code as it is stored: upper case, no hyphen, so "abcd-efgh" and "ABCDEFGH" are one. */
export const normaliseCode = (code: string): string => code.replace(/-/g, '').toUpperCase();
