import { sql } from 'kysely';
import type { Db, Tx } from '../db/client.js';
import { withTenantTx } from '../db/client.js';
import type { BusinessId, ConversationId } from '../core/types/ids.js';
import type { Analyzer, ReplyWriter } from '../llm/ports.js';
import { tenantRepos } from '../db/repos.js';
import { hybridRetriever } from '../retrieval/hybrid.js';
import { ensureConversation } from '../db/channels.js';
import { recordSpendAlone } from '../db/usage.js';
import { allowanceOf, allowanceUsed } from '../db/allowance.js';
import { currencyOf } from '../db/currency.js';
import { addAliases } from '../db/productAliases.js';
import { parsePriceLines, type ExtractedProduct } from '../core/onboard/catalogImport.js';
import type { Currency } from '../core/types/money.js';
import { PROBLEM_SIGNAL_KINDS, type SignalKind } from '../core/scoring/signals.js';
import { computeTurn } from './turn.js';
import { QUESTION_MAX } from './askAsCustomer.js';

/**
 * THE FREE FIRST LOOK (jury fix J4, 2026-12-07; STRAT-28, STRAT-M6; the master prompt's J4).
 *
 * A seller who has just signed up — no card, no channel — pastes a few real customer messages and, if they like, a
 * product list, and sees the drafts the assistant would write. Nothing is kept: the products are written, the
 * messages answered and every row the turns make (conversations, drafts, quotes, signals) all live in ONE
 * transaction that is rolled back, as "Ask it as a customer" does (D9, rule 123). Nothing is sent, nothing counts
 * toward the plan or the ramp, and the catalogue is untouched. The model calls are paid, so they go on the workspace's
 * ledger in their own transaction, within the day's allowance.
 *
 * A pasted product with a price is answerable here: the look adds, inside the rolled-back transaction, the shop's own
 * "never below the listed price" rule when the shop has none yet — what the owner would answer on Prices — so a
 * price question is drafted rather than handed over for want of a rule nobody has been asked yet. Said on the page.
 */
export const MESSAGES_MAX = 5;
export const PRODUCTS_MAX = 4000;

export type FirstLookRefusal = 'empty' | 'long' | 'allowance' | 'unavailable' | 'failed';
export type FirstLookDraft = {
  readonly message: string;
  /** The words the customer would get, or null when it would come to the owner with nothing said. */
  readonly reply: string | null;
  readonly handed: boolean;
  readonly toYou: readonly SignalKind[];
  readonly path: string;
};
export type FirstLookResult =
  | { readonly ok: true; readonly drafts: readonly FirstLookDraft[]; readonly products: number }
  | { readonly ok: false; readonly reason: FirstLookRefusal };

export type FirstLookDeps = {
  readonly db: Db; readonly businessId: BusinessId;
  readonly models: { readonly analyzer: Analyzer; readonly replyWriter: ReplyWriter };
  readonly publicBaseUrl: string | null;
};

const PROBLEM: ReadonlySet<string> = new Set(PROBLEM_SIGNAL_KINDS);
type Usage = { llmCalls: number; inputTokens: number; outputTokens: number; cachedInputTokens: number };
class RolledBack { constructor(readonly drafts: FirstLookDraft[], readonly products: number, readonly usage: Usage) {} }

/** The pasted messages: one per block, blocks parted by an empty line; spaces folded inside each. */
export function messagesOf(raw: unknown): string[] {
  return String(raw ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)
    .map((m) => m.replace(/\s+/g, ' ').trim()).filter((m) => m.length > 0);
}

/**
 * The product lines worth using: each with its price, and none that reads as a question. The live check
 * (2026-12-08) pasted the customer messages into this box too, and "Can I get a discount if I buy 20?" came in as a
 * product priced 20; a line with no price answers no price question, so it is not counted either.
 */
export function productsOf(text: string, currency: Currency): readonly ExtractedProduct[] {
  return parsePriceLines(text.slice(0, PRODUCTS_MAX), currency)
    .filter((p) => p.price !== null && !/[?？؟]/u.test(p.name)).slice(0, 50);
}

/** The pasted products, written inside the rolled-back transaction only. */
async function paste(tx: Tx, businessId: BusinessId, text: string): Promise<number> {
  const currency = await currencyOf(tx, businessId);
  const lines = productsOf(text, currency);
  let made = 0;
  for (let i = 0; i < lines.length; i++) {
    const p = lines[i]!;
    const id = (await sql<{ id: string }>`
      insert into products (business_id, sku, name, name_zh, unit, moq, price_usd_per_unit, currency, is_active)
      values (${businessId}, ${p.sku ?? `LOOK-${Date.now()}-${i}`}, ${p.name}, ${p.nameZh}, ${p.unit}, ${p.moq},
              ${p.price?.amount ?? null}, ${p.price?.currency ?? currency}, true)
      on conflict (business_id, sku) do nothing returning id`.execute(tx)).rows[0]?.id;
    if (!id) continue;
    made++;
    await addAliases(tx, id, [p.name, p.nameZh]);
    if (p.price !== null) {
      await sql`insert into price_tiers (product_id, min_qty, unit_price_usd, currency)
                values (${id}, 1, ${p.price.amount}, ${p.price.currency}) on conflict do nothing`.execute(tx);
    }
  }
  if (made > 0) {
    await sql`insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct)
              values (${businessId}, null, null, ${currency}, 0, 0) on conflict do nothing`.execute(tx);
  }
  return made;
}

export async function firstLook(d: FirstLookDeps, input: { readonly messages: unknown; readonly products: unknown }): Promise<FirstLookResult> {
  const messages = messagesOf(input.messages);
  if (messages.length === 0) return { ok: false, reason: 'empty' };
  if (messages.length > MESSAGES_MAX || messages.some((m) => m.length > QUESTION_MAX)) return { ok: false, reason: 'long' };
  if (await withTenantTx(d.db, d.businessId, async (tx) => allowanceUsed(await allowanceOf(tx)))) return { ok: false, reason: 'allowance' };

  let kept: RolledBack;
  try {
    await withTenantTx(d.db, d.businessId, async (tx) => {
      const products = await paste(tx, d.businessId, String(input.products ?? ''));
      const drafts: FirstLookDraft[] = [];
      const usage: Usage = { llmCalls: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
      const ports = { tenant: tenantRepos(tx, d.businessId), retriever: hybridRetriever(tx, d.businessId), analyzer: d.models.analyzer,
        replyWriter: d.models.replyWriter, now: () => new Date(), publicBaseUrl: d.publicBaseUrl };
      // 2026-12-11 — the messages are answered AT ONCE, not one after another: five turns of two model calls each took
      // about 13 s in a row (production logs), and the model calls are what takes the time. The turns share the one
      // transaction, whose queries the driver runs one at a time, so only the waits on the model overlap. Every turn
      // is let finish before the transaction ends, so none is cut off mid-query by the roll-back.
      const settled = await Promise.allSettled(messages.map(async (text, i) => {
        // Each message is its own customer, who does not exist: rolled back with everything else.
        const conv = await ensureConversation(tx, d.businessId, `first-look:${Date.now()}:${i}`, 'First look', 'web_chat');
        return computeTurn(ports, { conversationId: conv.conversationId as ConversationId, messageId: `look:${conv.conversationId}`, text });
      }));
      const failed = settled.find((x): x is PromiseRejectedResult => x.status === 'rejected');
      if (failed) throw failed.reason;
      for (let i = 0; i < settled.length; i++) {
        const r = (settled[i] as PromiseFulfilledResult<Awaited<ReturnType<typeof computeTurn>>>).value;
        usage.llmCalls += r.usage.llmCalls; usage.inputTokens += r.usage.inputTokens;
        usage.outputTokens += r.usage.outputTokens; usage.cachedInputTokens += r.usage.cachedInputTokens;
        const handed = r.decision.action.kind === 'handoff' || r.answerPath === 'handoff' || r.answerPath === 'silent' || r.reply === null;
        drafts.push({ message: messages[i]!, reply: r.reply?.trim() || null, handed, path: r.answerPath,
          toYou: handed ? [...new Set(r.signals.map((s) => s.kind).filter((k) => PROBLEM.has(k)))] : [] });
      }
      throw new RolledBack(drafts, products, usage);
    });
    throw new Error('firstLook: the reading was kept');
  } catch (e) {
    if (!(e instanceof RolledBack)) return { ok: false, reason: 'failed' };
    kept = e;
  }
  if (kept.usage.llmCalls > 0) await recordSpendAlone(d.db, d.businessId, kept.usage, { turn: false });
  return { ok: true, drafts: kept.drafts, products: kept.products };
}
