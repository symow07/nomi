import type { Db } from '../db/client.js';
import type { AdvisorModel, AdvisorCallUsage } from '../llm/ports.js';
import { parseBusinessId } from '../core/types/ids.js';
import type { Locale } from '../core/owner/i18n/locale.js';
import type { MessageKey } from '../core/owner/i18n/messages.js';
import { t } from '../api/web/say.js';
import { CATALOGUE, entryOf } from './catalogue.js';
import { READS, knownNames, hereFocus, NO_FOCUS, type Door, type ReadCtx, type Sheet, type Params, type Source, type Focus } from './reads.js';
import { HERE_FOR_MODEL, ABOUT_CUSTOMER, ABOUT_PRODUCT, ABOUT_ORDER, type Here } from './here.js';
import { messages } from '../core/owner/i18n/messages.js';
import { checkPhrasing } from './check.js';
import type { Earlier } from './memory.js';
import type { Picture } from './picture.js';

/**
 * THE ADVISOR, question to answer (docs/architecture/ADVISOR-GROUNDING.md, section 2):
 *   1. the model names which catalogue entry was asked (or none: the owner is told what can be asked);
 *   2. that entry's read runs (src/advisor/reads.ts, read-only) — a "not stored" entry runs nothing;
 *   3. nothing there: the entry's fixed sentence, and the model is not asked;
 *   4. the model phrases the facts; the sentence is checked (rule 4, check.ts); a sentence that fails is
 *      thrown away and the facts themselves are the answer;
 *   5. the page that shows the same thing goes with it.
 * Opinions stand only on the entries the catalogue names for them, under their own label.
 *
 * 0130 — A FOLLOW-UP (docs/architecture/ADVISOR-MEMORY.md §4): history only helps understand a follow-up; it is NEVER a
 * source of facts. Step 1 may be given `earlier` — at most the last three turns of this one conversation, as
 * (question, resolved entry, resolved params) — so "and last month?" or "what about her?" resolve; it is
 * never given an answer, a fact line or a figure. Steps 2–4 are unchanged: the read runs again, now; the
 * phrasing sees this read's lines alone; the check holds the sentence to them. A figure remembered from an
 * earlier answer is therefore not in the facts, fails the check, and the facts are shown instead.
 */

export type AdvisorAnswer =
  | { readonly kind: 'fact'; readonly text: string; readonly lines: readonly string[]; readonly phrased: boolean; readonly door?: Door;
      /** The same facts as a picture (src/advisor/picture.ts): of this answer, now; a kept turn has none. */
      readonly picture?: Picture;
      /** H1 (jury fix) — the records each line came from, when a read names them (a conversation, a taught answer). */
      readonly sources?: readonly Source[] }
  | { readonly kind: 'none'; readonly text: string; readonly door?: Door }
  | { readonly kind: 'notStored'; readonly text: string }
  | { readonly kind: 'opinion'; readonly text: string; readonly lines: readonly string[]; readonly phrased: boolean; readonly based: readonly string[] }
  | { readonly kind: 'unknown'; readonly text: string }
  | { readonly kind: 'failed'; readonly text: string };

export type AskContext = {
  readonly db: Db;
  readonly model: AdvisorModel;
  readonly businessId: string;
  readonly viewerId: string;
  readonly locale: Locale;
  readonly now: Date;
  /**
   * Block G (0255) — a staff group: only these catalogue entries may be asked (its level now, src/teamGroups/access.ts);
   * the model is offered no other, and a pick outside them is "unknown". Absent: the whole catalogue (Ask Nomi).
   */
  readonly entries?: readonly string[];
  /** Block G — no amount in any line (a group without money on). */
  readonly withoutMoney?: boolean;
  /**
   * Rule 189 — the page Copilot was opened over (src/advisor/here.ts); `focus`: the one record on it, once read
   * (`hereFocus`). The model is told the kind of page only; the record fills what an entry about one customer, one
   * product or one order leaves unnamed ("this customer", "how much is it?").
   */
  readonly here?: Here | null;
  readonly focus?: Focus;
};

export const LANGUAGE: Readonly<Record<Locale, string>> = { en: 'English', zh: 'Simplified Chinese', ar: 'Arabic', es: 'Spanish', fr: 'French' };
const PERIODS = new Set(['today', 'week', 'month']);

export async function answerQuestion(a: AskContext, question: string): Promise<AdvisorAnswer> {
  return (await answerFollowUp(a, question, [])).answer;
}

/** The answer, and what a kept turn records of it: the entry it resolved to, what it named, and whom. */
export type Answered = {
  readonly answer: AdvisorAnswer;
  /** The catalogue entry, or 'unknown'. */
  readonly entry: string;
  readonly params: Params;
  /** The customers its facts name, by id (every read says so: `Sheet.subjects`). */
  readonly subjects: readonly string[];
  /**
   * A4 — what the question used of the model: every call that answered, whatever it said. This module writes
   * nothing (the wall); the route records it on the ledger (src/api/web/advisor.ts, `io.spent`).
   */
  readonly spent: AdvisorSpent;
};

/** A4 — the model calls one question made, and their tokens. */
export type AdvisorSpent = { readonly llmCalls: number; readonly inputTokens: number; readonly outputTokens: number; readonly cachedInputTokens: number };

const NO_PARAMS: Params = { period: null, customer: null, product: null, reference: null };

/** A question, with at most the last three turns of its conversation to understand it by (§4). */
// A4 (audit batch 5, 2026-10-31): up to two model calls a question. The route asks the day's allowance before it
// calls this, and records what `spent` says after (src/api/web/advisor.ts) — the isolation sweep's hard marker, met.
export async function answerFollowUp(a: AskContext, question: string, earlier: readonly Earlier[]): Promise<Answered> {
  const say = (key: MessageKey, p: Record<string, string> = {}): string => t(a.locale, key, p);
  const spent = { llmCalls: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
  const counted = (u: AdvisorCallUsage): void => { spent.llmCalls += 1; spent.inputTokens += u.inputTokens; spent.outputTokens += u.outputTokens; spent.cachedInputTokens += u.cachedInputTokens ?? 0; };
  const done = (answer: AdvisorAnswer, entry = 'unknown', params: Params = NO_PARAMS, subjects: readonly string[] = []): Answered =>
    ({ answer, entry, params, subjects, spent: { ...spent } });
  const failed = (entry?: string, params?: Params): Answered => done({ kind: 'failed', text: say('advisor.failed') }, entry, params);
  const bid = parseBusinessId(a.businessId);
  if (!bid.ok) return failed();

  // H2 (jury fix) — a question the records answer alone is answered without the model, at no cost.
  const known = knownQuestion(question);
  if (known && (!a.entries || a.entries.includes(known.entry))) return answerFromRecords(a, known, NO_PARAMS);
  let asked: Awaited<ReturnType<AdvisorModel['recognise']>>['pick'];
  // Rule 189 — the record on the page, read once (a failed read is no record: the question is still answered).
  const at: AskContext = a.here && !a.focus ? { ...a, focus: await hereFocus({ db: a.db, businessId: bid.value, viewerId: a.viewerId, locale: a.locale, now: a.now }, a.here).catch(() => NO_FOCUS) } : a;
  try {
    const r = await a.model.recognise({
      question, entries: CATALOGUE.filter((e) => !a.entries || a.entries.includes(e.id)).map((e) => ({ id: e.id, ask: e.ask })),
      ...(a.here ? { page: HERE_FOR_MODEL[a.here.kind] } : {}),
      // Never an answer: the question, the entry and what it named, of this conversation's last three turns.
      ...(earlier.length ? { earlier: earlier.slice(-3).map((e) => ({ question: e.question, entry: e.entry, params: { ...e.params } })) } : {}),
    });
    counted(r.usage);
    asked = r.pick;
  } catch { return failed(); }
  return answerPicked(at, question, asked, counted, done);
}

/**
 * H1 (jury fix) — what follows the recognition, for a pick made elsewhere (Copilot beside a conversation asks the
 * model once over its own three asks and this catalogue together). `counted` adds a call to the question's spend;
 * `done` closes the answer with it.
 */
export async function answerPicked(a: AskContext, question: string, asked: Awaited<ReturnType<AdvisorModel['recognise']>>['pick'],
  counted: (u: AdvisorCallUsage) => void, done: (answer: AdvisorAnswer, entry?: string, params?: Params, subjects?: readonly string[]) => Answered): Promise<Answered> {
  const say = (key: MessageKey, p: Record<string, string> = {}): string => t(a.locale, key, p);
  const failed = (entry?: string, params?: Params): Answered => done({ kind: 'failed', text: say('advisor.failed') }, entry, params);
  const bid = parseBusinessId(a.businessId);
  if (!bid.ok) return failed();
  // Block 1 #13 (2026-11-06) — B1 and B7 overlap ("who is waiting for my reply?" is both who needs the owner and who
  // wrote last with no answer), and the model picked either from one run to the next. B1 is the tie-break: a B7 pick
  // resolves to B1, whose sheet carries B7's rows after its own, so nothing the owner could learn is lost.
  if (asked?.id === 'B7') asked = { ...asked, id: 'B1' };
  const entry = asked && (!a.entries || a.entries.includes(asked.id)) ? entryOf(asked.id) : undefined;
  if (!asked || !entry) return done({ kind: 'unknown', text: say('advisor.unknown') });

  // Rule 189 — an entry about ONE customer, product or order with none named is about the one on the page.
  const f = a.focus ?? NO_FOCUS;
  const params: Params = {
    period: asked.period && PERIODS.has(asked.period) ? asked.period as Params['period'] : null,
    customer: asked.customer ?? (ABOUT_CUSTOMER.has(entry.id) ? f.customer : null),
    product: asked.product ?? (ABOUT_PRODUCT.has(entry.id) ? f.product : null),
    reference: asked.reference ?? (ABOUT_ORDER.has(entry.id) ? f.reference : null),
  };
  const ctx: ReadCtx = { db: a.db, businessId: bid.value, viewerId: a.viewerId, locale: a.locale, now: a.now, params, question,
    ...(a.withoutMoney ? { withoutMoney: true } : {}), ...(a.here ? { here: a.here } : {}), ...(a.focus ? { focus: a.focus } : {}) };

  if (entry.kind === 'notStored') return done({ kind: 'notStored', text: say(entry.says!) }, entry.id, params);

  if (entry.kind === 'opinion') {
    if (entry.says) return done({ kind: 'opinion', text: say(entry.says), lines: [], phrased: false, based: [] }, entry.id, params);
    let sheets: { id: string; sheet: Sheet }[];
    try {
      sheets = await Promise.all((entry.cites ?? []).map(async (id) => ({ id, sheet: await READS[id]!(ctx) })));
    } catch { return failed(entry.id, params); }
    const used = sheets.filter((s) => !s.sheet.empty);
    if (used.length === 0) return done({ kind: 'none', text: say('advisor.opinion.nothing') }, entry.id, params);
    const lines = used.flatMap((s) => s.sheet.lines);
    const names = used.flatMap((s) => s.sheet.names);
    const based = used.map((s) => say(`advisor.title.${s.id}` as MessageKey));
    const text = await phrase(a, ctx, question, lines, names, [], true, counted);
    return done({ kind: 'opinion', text: text ?? '', lines, phrased: text !== null, based }, entry.id, params,
      [...new Set(used.flatMap((s) => s.sheet.subjects))]);
  }

  const read = READS[entry.id];
  if (!read) return failed(entry.id, params);
  let sheet: Sheet;
  try { sheet = await read(ctx); } catch { return failed(entry.id, params); }
  if (sheet.empty) {
    return done({ kind: 'none', text: say(sheet.none ?? 'advisor.failed', { ...(sheet.noneParams ?? {}) }), ...(sheet.door ? { door: sheet.door } : {}) },
      entry.id, params, sheet.subjects);
  }
  const text = await phrase(a, ctx, question, sheet.lines, sheet.names, sheet.must ?? [], false, counted);
  return done({ kind: 'fact', text: text ?? '', lines: sheet.lines, phrased: text !== null, ...(sheet.door ? { door: sheet.door } : {}),
    ...(sheet.picture ? { picture: sheet.picture } : {}), ...(sheet.sources?.length ? { sources: sheet.sources } : {}) }, entry.id, params, sheet.subjects);
}

/**
 * H2 (jury fix, DESK-36) — THE QUESTIONS THE RECORDS ANSWER ALONE. The starting questions ("Who is waiting for me?",
 * "How much did we sell this month?", "Who has gone quiet?", …) are what the Inbox and Reports already show: they are
 * answered from that read, with its page, and the model is not asked — no cost, no allowance, and an answer even when
 * no model answers at all. A question typed in the very words of one of them, in any of the five languages, is the
 * same question.
 */
export type Known = { readonly entry: string; readonly period: Params['period'] };
export const KNOWN_QUESTIONS: Readonly<Record<string, Known>> = {
  'advisor.example.1': { entry: 'B1', period: null },
  'advisor.example.2': { entry: 'D1', period: 'month' },
  'advisor.example.3': { entry: 'C1', period: null },
  'advisor.example.4': { entry: 'B8', period: null },
  'advisor.example.5': { entry: 'E1', period: null },
};
const folded = (s: string): string => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu, '');
const KNOWN_WORDS: ReadonlyMap<string, Known> = new Map(Object.entries(KNOWN_QUESTIONS).flatMap(([key, k]) =>
  Object.values(messages).map((table) => [folded(table[key as MessageKey]), k] as const)));

/** The known question these words ask, or null. */
export function knownQuestion(question: string): Known | null {
  return KNOWN_WORDS.get(folded(question)) ?? null;
}

/** H2 — the read alone: its lines are the answer ("From your records:"), with its page. No model, nothing spent. */
export async function answerFromRecords(a: Omit<AskContext, 'model'>, known: Known, given: Params = NO_PARAMS): Promise<Answered> {
  const params: Params = { ...given, period: given.period ?? known.period };
  const done = (answer: AdvisorAnswer, subjects: readonly string[] = []): Answered =>
    ({ answer, entry: known.entry, params, subjects, spent: { llmCalls: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 } });
  const bid = parseBusinessId(a.businessId);
  const read = READS[known.entry];
  if (!bid.ok || !read) return done({ kind: 'failed', text: t(a.locale, 'advisor.failed') });
  let sheet: Sheet;
  try {
    sheet = await read({ db: a.db, businessId: bid.value, viewerId: a.viewerId, locale: a.locale, now: a.now, params,
      ...(a.withoutMoney ? { withoutMoney: true } : {}) });
  } catch { return done({ kind: 'failed', text: t(a.locale, 'advisor.failed') }); }
  if (sheet.empty) {
    return done({ kind: 'none', text: t(a.locale, sheet.none ?? 'advisor.failed', { ...(sheet.noneParams ?? {}) }), ...(sheet.door ? { door: sheet.door } : {}) }, sheet.subjects);
  }
  return done({ kind: 'fact', text: '', lines: sheet.lines, phrased: false, ...(sheet.door ? { door: sheet.door } : {}),
    ...(sheet.picture ? { picture: sheet.picture } : {}), ...(sheet.sources?.length ? { sources: sheet.sources } : {}) }, sheet.subjects);
}

/** The model's sentence, if it passes rule 4's check; null otherwise (the facts are then the answer). */
async function phrase(a: AskContext, ctx: ReadCtx, question: string, facts: readonly string[], names: readonly string[], must: readonly string[], opinion: boolean,
  counted: (u: AdvisorCallUsage) => void): Promise<string | null> {
  let text: string | null;
  try {
    const r = await a.model.phrase({ question, language: LANGUAGE[a.locale], facts, opinion });
    counted(r.usage);
    text = r.text;
  } catch { return null; }
  if (!text) return null;
  const known = await knownNames(ctx).catch(() => null);
  if (!known) return null;
  return checkPhrasing(text, { facts, names, known, must, locale: a.locale }).ok ? text : null;
}
