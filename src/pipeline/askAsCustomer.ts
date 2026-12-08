import { asKind } from '../llm/meter.js';
import type { Db } from '../db/client.js';
import { withTenantTx } from '../db/client.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';
import type { Analyzer, ReplyWriter } from '../llm/ports.js';
import { tenantRepos } from '../db/repos.js';
import { hybridRetriever } from '../retrieval/hybrid.js';
import { ensureConversation } from '../db/channels.js';
import { recordSpendAlone } from '../db/usage.js';
import { copilotAllowanceOf } from '../db/allowance.js';
import { PROBLEM_SIGNAL_KINDS, type SignalKind } from '../core/scoring/signals.js';
import { computeTurn } from './turn.js';

/**
 * "ASK IT AS A CUSTOMER" (jury fix D9, 2026-12-04; AGENT-29, AGENT-M5). The owner types a question on the Knowledge
 * page and sees what the assistant would answer a customer who asked it, and where the answer came from: the taught
 * facts the reply was given and used, and the product it was about.
 *
 * The answer is the real turn's — the workspace's own rows, `hybridRetriever`, the real analyser and writer, every
 * guard — for a customer who does not exist, in a throwaway web conversation, INSIDE A TRANSACTION THAT IS ROLLED BACK
 * (as the case checks and "Suggest a reply" run, rules 101 and 102): no draft, no turn, no quote, no signal, no
 * conversation is kept, nothing is sent, and it is never evidence for the ramp. The model calls are paid, so they go
 * on the workspace's ledger in their own transaction (`{ turn: false }`), and the day's allowance is asked first.
 *
 * A turn that hands over answers with WHY it would come to the owner (the problem signals, in the owner's words on
 * the page) and no words. A model that fails (a provider refusing, a timeout) is said plainly: nothing was answered.
 */
export const QUESTION_MAX = 500;

export type AskRefusal = 'empty' | 'long' | 'allowance' | 'unavailable' | 'failed';
export type AskFact = { readonly id: string; readonly label: string; readonly productId: string | null };
export type AskAnswer =
  | { readonly ok: true; readonly question: string; readonly reply: string | null; readonly path: string;
      /** It would come to the owner; `reply` is then the fixed sentence the customer would be told, if any. */
      readonly handed: boolean;
      /** Why it would come to the owner instead, when it would: problem signal kinds, in the order the turn found them. */
      readonly toYou: readonly SignalKind[];
      readonly facts: readonly AskFact[];
      /** The product it was about; or, where the reply asks which one, every product it names (live D9 check, 2026-12-08). */
      readonly products: readonly { readonly id: string; readonly name: string }[] }
  | { readonly ok: false; readonly question: string; readonly reason: AskRefusal };

export type AskDeps = {
  readonly db: Db; readonly businessId: BusinessId; readonly question: string;
  readonly models: { readonly analyzer: Analyzer; readonly replyWriter: ReplyWriter };
  readonly publicBaseUrl: string | null;
};

const PROBLEM: ReadonlySet<string> = new Set(PROBLEM_SIGNAL_KINDS);
type Kept = Omit<Extract<AskAnswer, { ok: true }>, 'ok' | 'question'> & { readonly usage: { llmCalls: number; inputTokens: number; outputTokens: number; cachedInputTokens: number } };
class RolledBack { constructor(readonly value: Kept) {} }

/** The products found for the turn whose names the reply says ("Which one do you mean — A or B?"), once each, in the reply's order. */
export function productsNamedIn(
  reply: string,
  found: readonly { readonly productId: string; readonly name: string; readonly also?: readonly string[] }[],
): { id: string; name: string }[] {
  const said = reply.toLowerCase();
  const seen = new Set<string>();
  const at = (p: (typeof found)[number]): number => {
    const places = [p.name, ...(p.also ?? [])].filter((n) => n.trim() !== '').map((n) => said.indexOf(n.toLowerCase())).filter((i) => i >= 0);
    return places.length ? Math.min(...places) : -1;
  };
  return found
    .map((p) => ({ p, i: at(p) }))
    .filter(({ p, i }) => i >= 0 && (seen.has(p.productId) ? false : (seen.add(p.productId), true)))
    .sort((a, b) => a.i - b.i)
    .map(({ p }) => ({ id: p.productId, name: p.name }));
}

/** The question as it is asked: spaces folded, nothing else changed. */
export const askedQuestion = (raw: unknown): string => String(raw ?? '').replace(/\s+/g, ' ').trim();

export async function askAsCustomer(d: AskDeps): Promise<AskAnswer> {
  const question = askedQuestion(d.question);
  if (!question) return { ok: false, question, reason: 'empty' };
  if (question.length > QUESTION_MAX) return { ok: false, question: question.slice(0, QUESTION_MAX), reason: 'long' };
  if (await withTenantTx(d.db, d.businessId, async (tx) => (await copilotAllowanceOf(tx)).used)) return { ok: false, question, reason: 'allowance' };

  let out: Kept;
  try {
    // B11 — a question asked as a customer is a replay on the cost report.
    await asKind('replay', () => withTenantTx(d.db, d.businessId, async (tx) => {
      // A throwaway conversation for a customer who does not exist: rolled back with everything else.
      const conv = await ensureConversation(tx, d.businessId, `ask-as-customer:${Date.now()}`, 'Ask as a customer', 'web_chat');
      const ports = { tenant: tenantRepos(tx, d.businessId), retriever: hybridRetriever(tx, d.businessId), analyzer: d.models.analyzer,
        replyWriter: d.models.replyWriter, now: () => new Date(), publicBaseUrl: d.publicBaseUrl };
      const r = await computeTurn(ports, { conversationId: conv.conversationId as ConversationId, messageId: `ask:${conv.conversationId}`, text: question });
      const used = new Set(r.knowledgeUsed);
      const facts = r.knowledge.filter((k) => used.has(k.id)).map((k) => ({ id: k.id, label: k.label, productId: k.productId }));
      const pid = r.quote?.productId ?? r.decision.product?.productId ?? null;
      const named = pid ? r.retrieved.find((p) => p.productId === pid) : undefined;
      // A which-one reply to a Chinese customer names a product by its Chinese name (turn.ts): match those too.
      const words = pid ? [] : await ports.tenant.catalog.productWords();
      const found = r.retrieved.map((p) => ({ productId: p.productId, name: p.name, also: (words.find((w) => w.sku === p.sku)?.names ?? []).filter((n): n is string => typeof n === 'string') }));
      const products = pid ? [{ id: pid, name: named?.name ?? '' }] : productsNamedIn(r.reply ?? '', found);
      const handed = r.decision.action.kind === 'handoff' || r.answerPath === 'handoff' || r.answerPath === 'silent' || r.reply === null;
      const toYou = handed ? [...new Set(r.signals.map((s) => s.kind).filter((k) => PROBLEM.has(k)))] : [];
      throw new RolledBack({ handed, reply: r.reply?.trim() || null, path: r.answerPath, toYou, facts,
        products, usage: r.usage });
    }));
    throw new Error('askAsCustomer: the reading was kept');
  } catch (e) {
    if (!(e instanceof RolledBack)) return { ok: false, question, reason: 'failed' };
    out = e.value;
  }
  if (out.usage.llmCalls > 0) await recordSpendAlone(d.db, d.businessId, out.usage, { turn: false, copilot: true });
  const { usage: _usage, ...rest } = out;
  return { ok: true, question, ...rest };
}
