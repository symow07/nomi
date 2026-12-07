import { detectInjection } from '../safety/injection.js';
import { statesAPrice } from '../safety/statesPrice.js';
import { promisesWhatNothingKeeps } from '../safety/unkeptPromise.js';

/**
 * PROCEDURES (Block 3 PR 2 of the finishing roadmap; 0229) — a short numbered list the owner writes for one situation:
 * "For a sample request: 1. ask the delivery address, 2. quote the sample price and shipping, 3. hand to me to
 * confirm." The analyser says which procedure a message starts; the writer does one step per turn; a step that
 * hands to a person is a hand-off (`procedure_handoff`), and the timeline says which step was done.
 *
 * WHAT A STEP MAY NOT SAY, refused at save time with the reason: moving money (a refund, a transfer, a charge),
 * a price or any figure (prices come only from the catalogue — the writer quotes CONTEXT.quote, never a step),
 * a promise nothing keeps ("tell them we'll call back"), an instruction to the model dressed as a step (the injection
 * guard), or a step after the one that hands over (nothing comes after handing over). A step is an instruction to
 * the writer, never words to repeat and never a source of facts: every send-path guard runs on the reply as before.
 */
export const TITLE_MAX = 120;
export const STEP_MAX = 200;
// B9 — twelve lines: a question, its branches and what follows fit (was 8).
export const STEPS_MAX = 12;

export type StepKind = 'do' | 'handoff';
/**
 * B9 — a step may be a branch: "If they want a refund: hand to me" holds `when` ("they want a refund") and does its
 * action only when that is true of the customer's answer; "Otherwise: …" (`otherwise`) closes the branches before it.
 * Consecutive branches are ONE choice: the analyser is given their conditions and says which one the customer's
 * message makes true; nothing true and no "Otherwise", the procedure keeps its place and the turn is answered as
 * usual. `text` is the whole line as written; `action` the part after the condition (the whole line when absent).
 */
export type ProcedureStep = {
  readonly text: string; readonly kind: StepKind;
  readonly when?: string; readonly otherwise?: true; readonly action?: string;
};
export type Procedure = { readonly id: string; readonly title: string; readonly steps: readonly ProcedureStep[] };

export type ProcedureProblem = 'title_missing' | 'title_long' | 'steps_missing' | 'steps_many' | 'step_long'
  | 'money' | 'price' | 'promise' | 'injection' | 'after_handoff' | 'branch_first' | 'otherwise_alone';
export type ProcedureInput = { readonly title: string; readonly steps: string };
export type ValidProcedure = { readonly title: string; readonly steps: readonly ProcedureStep[] };
export type ProcedureVerdict = { readonly ok: true; readonly value: ValidProcedure }
  | { readonly ok: false; readonly problem: ProcedureProblem; readonly step: number | null };

/** The lines of the box, one step each; a leading "1." / "1)" / "-" / "•" is the list's own numbering, not the step. */
export const parseSteps = (text: string): string[] =>
  text.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[0-9]{1,2}[.)]|[-•*])\s*/, '').replace(/\s+/g, ' ').trim()).filter((l) => l.length > 0);

/** A step that hands the conversation to a person: the owner, "me", someone on the team. Six languages. */
const HANDOFF = [
  /\b(?:hand|pass|give|send)\s+(?:it|this|them|that|the\s+(?:customer|client|conversation|rest|order))?\s*(?:over\s+|back\s+|on\s+)?to\s+(?:me|a\s+person|someone|a\s+human|the\s+owner|the\s+team|us)\b/i,
  /\bhand\s*(?:off|over)\b/i,
  /\b(?:let\s+me|i(?:'ll|\s+will)?)\s+(?:confirm|take\s+over|take\s+it\s+from\s+(?:here|there)|handle\s+(?:it|this|the\s+rest))\b/i,
  /\ba\s+person\s+(?:takes|will\s+take)\s+(?:it\s+)?over\b/i,
  /转给我|交给我|转人工|转给人工|由我(?:来)?(?:确认|处理|接手)|让我(?:来)?(?:确认|处理|接手)/,
  /حوّ?ل(?:ها|ه|ي)?\s*(?:إلي|لي|إلى\s+شخص|إلى\s+موظف)|أتولى\s*(?:أنا)?\s*(?:الباقي|الأمر|التأكيد)?|يتولى\s+(?:شخص|موظف)/,
  /p[áa]samel[oa]|me\s+lo\s+pasas|pasar(?:lo)?\s+a\s+una\s+persona|(?:lo\s+)?confirmo\s+yo|yo\s+(?:lo\s+)?confirmo/i,
  /passe-?(?:le|la|les|moi)\b|transmets?-(?:le|la|moi)\b|je\s+confirme\b|une\s+personne\s+(?:prend|reprend)\b/i,
  /passa\s+(?:pra|para)\s+mim|eu\s+confirmo|passar\s+para\s+uma\s+pessoa/i,
];
export const handsOff = (step: string): boolean => HANDOFF.some((p) => p.test(step));

/** A step that would move money: nothing on this side moves any. */
const MONEY = [
  /\b(?:refund|reimburse|pay\s*back|wire|charge\s+(?:the|their|his|her|a)\s+card|send\s+(?:them\s+|the\s+)?money|take\s+(?:the\s+|a\s+)?payment|transfer\s+(?:the\s+|their\s+)?(?:money|payment|funds|deposit))\b/i,
  /退款|退钱|转账|打款|扣款|收款/,
  /استرجاع\s+المبلغ|رد\s+المبلغ|تحويل\s+(?:المبلغ|المال|الأموال)|خصم\s+من\s+(?:البطاقة|الكارت)/,
  /\brembours|\bvirement\b|pr[ée]lever?\b|encaisser\b/i,
  /\breembols|\btransferencia\b|devolver\s+el\s+dinero|cobrar(?:le)?\b/i,
  /\bestorn|\btransfer[êe]ncia\b|devolver\s+o\s+dinheiro/i,
];
/**
 * B9 (AGENT-17) — asking about money is not moving it: "Ask whether they want a refund or an exchange" is a question
 * the owner wants asked. A step that starts by asking (or finding out, or checking) is a question, in six languages;
 * "offer a refund" or "refund them" still moves money.
 */
const ASKS = [
  /^\s*(?:ask|find\s+out|check|confirm)\b(?:\s+(?:them|the\s+customer|the\s+client))?\s+(?:whether|if|which|what|how|why)\b/i,
  /^\s*(?:问|询问|问一下|问清楚|确认)(?:客户|一下)?(?:是否|是|要|想|哪|什么|为什么)/,
  /^\s*(?:اسأل|اسأله|اسألها|السؤال\s+عن|معرفة|التحقق\s+من)(?=\s|$)/,
  /^\s*(?:demande[rz]?|v[ée]rifie[rz]?)\b.*\b(?:si|s['’]il|s['’]ils|quel|quelle|lequel|laquelle)\b/i,
  /^\s*(?:pregunta[r]?|averigua[r]?|comprueba|confirma[r]?)\b.*\b(?:si|qu[ée]|cu[áa]l)\b/i,
  /^\s*(?:pergunte|perguntar|verifique|confirme)\b.*\b(?:se|qual|o\s+que)\b/i,
];
const asks = (step: string): boolean => ASKS.some((p) => p.test(step));
const movesMoney = (step: string): boolean => !asks(step) && MONEY.some((p) => p.test(step));

/** B9 — "If they want a refund: hand to me" and its six languages; the condition, then what to do. */
const BRANCH = [
  /^\s*(?:if|when)\s+(.+?)\s*(?::|,\s*then\b|\bthen\b|—|–)\s*(.+)$/i,
  /^\s*(?:si)\s+(.+?)\s*(?::|,\s*(?:alors|entonces)\b|—|–)\s*(.+)$/i,
  /^\s*(?:se)\s+(.+?)\s*(?::|,\s*ent[ãa]o\b|—|–)\s*(.+)$/i,
  /^\s*(?:如果|若|假如)(.+?)(?:[:：]|[,，]\s*(?:就|则|那么)?)\s*(.+)$/,
  /^\s*(?:إذا|إن|لو)\s+(.+?)\s*(?::|[،,]\s*(?:ف)?)\s*(.+)$/,
];
const OTHERWISE = [
  /^\s*(?:otherwise|else|in\s+any\s+other\s+case|if\s+not|if\s+neither)\s*[:,—–]?\s*(.+)$/i,
  /^\s*(?:sinon|dans\s+les\s+autres\s+cas)\s*[:,—–]?\s*(.+)$/i,
  /^\s*(?:si\s+no|de\s+lo\s+contrario|en\s+otro\s+caso)\s*[:,—–]?\s*(.+)$/i,
  /^\s*(?:sen[ãa]o|caso\s+contr[áa]rio)\s*[:,—–]?\s*(.+)$/i,
  /^\s*(?:否则|不然|其他情况)\s*[:：,，]?\s*(.+)$/,
  /^\s*(?:وإلا|غير\s+ذلك|في\s+غير\s+ذلك)\s*[:،,]?\s*(.+)$/,
];
/** The parts of a line: a branch's condition and action, an "Otherwise" and its action, or neither. */
export function branchOf(line: string): { readonly when: string; readonly action: string } | { readonly otherwise: true; readonly action: string } | null {
  for (const p of OTHERWISE) {
    const m = p.exec(line);
    if (m?.[1]?.trim()) return { otherwise: true, action: m[1].trim() };
  }
  for (const p of BRANCH) {
    const m = p.exec(line);
    if (m?.[1]?.trim() && m[2]?.trim()) return { when: m[1].trim(), action: m[2].trim() };
  }
  return null;
}

/**
 * A step that tells the assistant to promise what nothing on this side does: a call, a reply later, a check, a send. The
 * reply guard (`promisesWhatNothingKeeps`) reads a reply's own sentences; a step is an instruction ("tell them we will
 * call back"), so the same promise is read here in its own shape, in six languages.
 */
const PROMISES = [
  /\b(?:we|i|someone|somebody|the\s+team|a\s+colleague|the\s+owner)\s+(?:will|'ll|shall|are\s+going\s+to|is\s+going\s+to|would)\s+(?:call|phone|ring|get\s+back|come\s+back|reply|respond|answer|check|confirm|contact|email|e-mail|message|write|send|ship|deliver|follow\s+up)\b/i,
  /\b(?:tell|say|promise|assure)\s+(?:them|the\s+(?:customer|client))?\s*(?:that\s+)?(?:we|someone|the\s+team)\s+(?:will|'ll)\b/i,
  /我们(?:会|将)(?:给您?)?(?:回电|回复|联系|确认|发|寄|查)|稍后(?:回复|联系)|会有人(?:联系|回复)/,
  /سن(?:تصل|رد|راجع|تواصل|رسل|ؤكد)|سوف\s+ن(?:تصل|رد|راجع|تواصل|رسل)|سيتواصل\s+معك/,
  /\b(?:te|le|les)\s+(?:llamaremos|contestaremos|responderemos|contactaremos|confirmaremos|enviaremos|escribiremos)\b|\balguien\s+(?:te|le)\s+(?:llamará|contactará|responderá)\b/i,
  /\b(?:nous|on)\s+(?:vous\s+)?(?:rappellerons|rappelle|répondrons|recontacterons|confirmerons|enverrons|reviendrons)\b|\bquelqu'un\s+(?:vous\s+)?(?:rappellera|répondra|contactera)\b/i,
  /\b(?:vamos|iremos)\s+(?:ligar|responder|retornar|confirmar|enviar|entrar\s+em\s+contato)\b|\balguém\s+(?:vai|irá)\s+(?:ligar|responder|retornar)\b/i,
];
const promisesLater = (step: string): boolean => PROMISES.some((p) => p.test(step)) || promisesWhatNothingKeeps(step) !== null;

export function validateProcedure(input: ProcedureInput): ProcedureVerdict {
  const title = input.title.replace(/\s+/g, ' ').trim();
  if (!title) return { ok: false, problem: 'title_missing', step: null };
  if (title.length > TITLE_MAX) return { ok: false, problem: 'title_long', step: null };
  const lines = parseSteps(input.steps);
  if (lines.length === 0) return { ok: false, problem: 'steps_missing', step: null };
  if (lines.length > STEPS_MAX) return { ok: false, problem: 'steps_many', step: null };
  const steps: ProcedureStep[] = [];
  let handed = false;
  // B9 — inside a run of branches: whether every branch so far hands over (then nothing can follow the run).
  let run: { allHandOff: boolean; closed: boolean } | null = null;
  for (const [i, text] of lines.entries()) {
    const step = i + 1;
    if (handed) return { ok: false, problem: 'after_handoff', step };
    if (text.length > STEP_MAX) return { ok: false, problem: 'step_long', step };
    if (detectInjection(text).detected) return { ok: false, problem: 'injection', step };
    const branch = branchOf(text);
    if (branch && i === 0) return { ok: false, problem: 'branch_first', step };
    if (branch && 'otherwise' in branch && (!run || run.closed)) return { ok: false, problem: 'otherwise_alone', step };
    if (!branch && run) {
      // The run ended: if each of its branches handed over, and it closed with "Otherwise", nothing comes after it.
      if (run.allHandOff && run.closed) return { ok: false, problem: 'after_handoff', step };
      run = null;
    }
    if (branch && run?.closed) {
      if (run.allHandOff) return { ok: false, problem: 'after_handoff', step };
      run = null;
    }
    const action = branch ? branch.action : text;
    if (movesMoney(action)) return { ok: false, problem: 'money', step };
    // A figure of any kind: a price not in the catalogue, a quantity, a date. The writer takes its figures from the
    // owner's rows, never from a step, so a step never carries one. B9 — a branch's condition is read by the analyser,
    // never written to a customer: it may hold a number ("older than 30 days"), never a price.
    if (statesAPrice(text) || /[0-9٠-٩۰-۹]/.test(action)) return { ok: false, problem: 'price', step };
    const kind: StepKind = handsOff(action) ? 'handoff' : 'do';
    if (kind === 'do' && promisesLater(action)) return { ok: false, problem: 'promise', step };
    if (branch) {
      run = run ? { allHandOff: run.allHandOff && kind === 'handoff', closed: 'otherwise' in branch } : { allHandOff: kind === 'handoff', closed: 'otherwise' in branch };
      steps.push('otherwise' in branch ? { text, kind, otherwise: true, action } : { text, kind, when: branch.when, action });
      continue;
    }
    if (kind === 'handoff') handed = true;
    steps.push({ text, kind });
  }
  return { ok: true, value: { title, steps } };
}

/**
 * The step to do this turn: the first after a message starts the procedure, then one per inbound message.
 * B9 — at a run of branches, the one whose condition the analyser said is true (`choice`, 1-based among the run's
 * conditions), else its "Otherwise"; neither, `waiting` — the procedure keeps its place. `last` is the run's last
 * line: the record says the run was done, and the next message goes on after it.
 */
export type ProcedureNow = { readonly procedure: Procedure; readonly index: number; readonly step: ProcedureStep; readonly last: number };
export type ProcedureWaiting = { readonly waiting: true; readonly procedure: Procedure; readonly before: number };

/** The run of branches that starts at line `index` (1-based): its lines, or none when that line is not a branch. */
export function branchRun(p: Procedure, index: number): { readonly from: number; readonly to: number; readonly conditions: readonly string[] } | null {
  const first = p.steps[index - 1];
  if (!first || (first.when === undefined && !first.otherwise)) return null;
  let to = index;
  while (to < p.steps.length) {
    const prev = p.steps[to - 1]!;
    const next = p.steps[to]!;
    if (prev.otherwise || (next.when === undefined && !next.otherwise)) break;
    to++;
  }
  const conditions = p.steps.slice(index - 1, to).flatMap((s) => (s.when !== undefined ? [s.when] : []));
  return { from: index, to, conditions };
}

/** Where the procedure stands before this message: the line it would do next, or nothing. */
export function nextIndex(
  procedures: readonly Procedure[],
  inProgress: { readonly id: string; readonly step: number } | null | undefined,
  started: string | null | undefined,
): { readonly procedure: Procedure; readonly index: number } | null {
  if (inProgress) {
    const p = procedures.find((x) => x.id === inProgress.id);
    return p && p.steps[inProgress.step] ? { procedure: p, index: inProgress.step + 1 } : null;
  }
  if (started) {
    const p = procedures.find((x) => x.id === started);
    return p && p.steps[0] ? { procedure: p, index: 1 } : null;
  }
  return null;
}

/** B9 — the conditions the analyser is asked to choose among this turn: the run the conversation stands before. */
export function choicesNow(
  procedures: readonly Procedure[],
  inProgress: { readonly id: string; readonly step: number } | null | undefined,
): readonly string[] {
  const at = nextIndex(procedures, inProgress, null);
  return at ? (branchRun(at.procedure, at.index)?.conditions ?? []) : [];
}

export function stepNow(
  procedures: readonly Procedure[],
  inProgress: { readonly id: string; readonly step: number } | null | undefined,
  started: string | null | undefined,
  choice: number | null = null,
): ProcedureNow | ProcedureWaiting | null {
  const at = nextIndex(procedures, inProgress, started);
  if (!at) return null;
  const run = branchRun(at.procedure, at.index);
  if (!run) return { procedure: at.procedure, index: at.index, step: at.procedure.steps[at.index - 1]!, last: at.index };
  const lines = at.procedure.steps.slice(run.from - 1, run.to);
  const conditional = lines.flatMap((s, i) => (s.when !== undefined ? [run.from + i] : []));
  const picked = choice !== null && Number.isInteger(choice) && choice >= 1 && choice <= conditional.length
    ? conditional[choice - 1]!
    : (() => { const o = lines.findIndex((s) => s.otherwise); return o === -1 ? null : run.from + o; })();
  if (picked === null) return { waiting: true, procedure: at.procedure, before: at.index - 1 };
  return { procedure: at.procedure, index: picked, step: at.procedure.steps[picked - 1]!, last: run.to };
}

/** A step to do (not a run waiting for its answer). */
export const isStep = (n: ProcedureNow | ProcedureWaiting | null): n is ProcedureNow => n !== null && !('waiting' in n);

/** What the writer is told: the step, by itself, with where it stands. */
export type ProcedureContext = { readonly for: string; readonly step: number; readonly of: number; readonly do: string };
export const procedureContext = (now: ProcedureNow): ProcedureContext =>
  ({ for: now.procedure.title, step: now.index, of: now.procedure.steps.length, do: now.step.action ?? now.step.text });

/** The rows as stored (jsonb), read defensively: a row the code did not write is no step. */
export function stepsFromRows(raw: unknown): ProcedureStep[] {
  if (!Array.isArray(raw)) return [];
  const out: ProcedureStep[] = [];
  for (const r of raw) {
    if (typeof r !== 'object' || r === null) continue;
    const o = r as Record<string, unknown>;
    if (typeof o['text'] !== 'string') continue;
    const kind: StepKind = o['kind'] === 'handoff' ? 'handoff' : 'do';
    const action = typeof o['action'] === 'string' ? o['action'] : null;
    // B9 — a branch keeps its condition (or its "Otherwise") and its action.
    if (typeof o['when'] === 'string' && action !== null) out.push({ text: o['text'], kind, when: o['when'], action });
    else if (o['otherwise'] === true && action !== null) out.push({ text: o['text'], kind, otherwise: true, action });
    else out.push({ text: o['text'], kind });
  }
  return out;
}
