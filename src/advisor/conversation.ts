import type { Product, PriceTier, PricingPolicy, NegotiationRule, PriorQuote } from '../core/types/commerce.js';
import type { Money } from '../core/types/money.js';
import type { AdvisorModel } from '../llm/ports.js';
import { answerPicked, answerFromRecords, knownQuestion, LANGUAGE, type AdvisorSpent, type AdvisorAnswer, type Answered, type AskContext } from './answer.js';
import { CATALOGUE } from './catalogue.js';
import { HERE_FOR_MODEL } from './here.js';
import { checkPhrasing } from './check.js';
import type { Params } from './reads.js';
import type { Locale } from '../core/owner/i18n/locale.js';
import { computeQuote, selectTier } from '../core/commerce/quote.js';
import { t } from '../api/web/say.js';
import { orderStatusName, type MessageKey } from '../core/owner/i18n/messages.js';
import * as show from '../api/web/values.js';
import { conversationUrl } from '../core/owner/addresses.js';
import { ownershipOf } from '../core/conversation/ownership.js';

export type ConversationIntent = 'last_order' | 'summarise_chat' | 'draft_reply';
export type ConversationSource = { readonly label: string; readonly href: string };
export type ConversationFact = { readonly id: string; readonly label: string; readonly value: string; readonly sources: readonly ConversationSource[]; readonly calculation?: string };
export type ConversationAnswer = {
  readonly kind: 'fact' | 'none' | 'unknown' | 'failed' | 'refused';
  readonly text: string;
  readonly facts: readonly ConversationFact[];
  readonly reply: { readonly text: string; readonly revision: string } | null;
  /** H1 (jury fix) — a workspace answer's facts, as lines, and the records they came from (each a link in this workspace). */
  readonly lines?: readonly string[];
  /** The lines stand behind words written from them: shown folded, so the answer is not said twice. */
  readonly folded?: boolean;
  readonly sources?: readonly ConversationSource[];
  /** H1 — the words "Add to reply" puts in the reply box: the answer as read here. The person reads and sends them. */
  readonly insert?: string;
};
export type ConversationContext = {
  readonly businessId: string; readonly conversationId: string; readonly customerId: string; readonly customerName: string | null;
  readonly revision: string;
  readonly assistantName: string | null;
  readonly pendingDraftId: string | null; readonly assignedTo: string | null; readonly closed: boolean;
  readonly messages: readonly { readonly id: string; readonly direction: string; readonly text: string | null; readonly at: string }[];
  readonly earlier: boolean;
  readonly lastOrder: { readonly id: string; readonly reference: string; readonly status: string; readonly productName: string | null;
    readonly quantity: number; readonly unit: string; readonly unitPrice: Money | null; readonly total: Money | null; readonly at: string } | null;
  readonly pricing: { readonly product: Product; readonly quantity: number; readonly tiers: readonly PriceTier[];
    readonly policy: PricingPolicy | null; readonly policyId: string | null; readonly rules: readonly NegotiationRule[];
    readonly ruleIds: readonly string[]; readonly priorQuotes: readonly PriorQuote[] } | null;
};
export type ConversationAnswered = { readonly answer: ConversationAnswer; readonly intent: ConversationIntent | null; readonly subjects: readonly string[]; readonly spent: AdvisorSpent };

const say = (locale: Locale, key: string, p: Record<string, string | number> = {}) => t(locale, key as MessageKey, p);
const plain = (kind: ConversationAnswer['kind'], text: string): ConversationAnswer => ({ kind, text, facts: [], reply: null });
const chatSource = (c: ConversationContext, locale: Locale): ConversationSource => ({ label: say(locale, 'copilot.chat'), href: conversationUrl(c.conversationId) });

/** Owner-requested percentage is data, not a model decision. No inferred or ambiguous percentage. */
function requestedPercent(question: string): number | null {
  const matches = [...question.matchAll(/(\S+)\s*(?:%|percent\b|per cent\b)/gi)];
  if (matches.length !== 1 || !/^\d{1,3}(?:\.\d{1,2})?$/.test(matches[0]![1]!)) return null;
  const pct = Number(matches[0]![1]);
  return Number.isFinite(pct) && pct > 0 && pct <= 100 ? pct : null;
}

/** No model-written customer text. The requested rule still passes every authoritative quote clamp/hold. */
export function replyForConversation(c: ConversationContext, question: string, locale: Locale): ConversationAnswer {
  if (c.closed) return plain('refused', say(locale, 'copilot.closed'));
  const pct = requestedPercent(question);
  if (pct === null) return plain('refused', say(locale, 'copilot.percentMissing'));
  const p = c.pricing;
  if (!p || !p.policy || !Number.isSafeInteger(p.quantity) || p.quantity <= 0) return plain('refused', say(locale, 'copilot.quoteMissing'));
  const tier = selectTier(p.tiers, p.quantity);
  if (!tier || tier.unitPrice.currency !== p.policy.floorPrice.currency) return plain('refused', say(locale, 'copilot.quoteMissing'));
  const proposed: NegotiationRule = { businessId: p.product.businessId, priority: 0, condition: { productId: p.product.id }, action: { kind: 'discount_pct', value: pct } };
  let made: ReturnType<typeof computeQuote>;
  try { made = computeQuote({ product: p.product, tiers: p.tiers, policy: p.policy, rules: [...p.rules, proposed], quantity: p.quantity, priorQuotes: p.priorQuotes }); }
  catch { return plain('refused', say(locale, 'copilot.quoteRefused')); }
  if (!made.ok || made.value.discountPct !== pct) return plain('refused', say(locale, 'copilot.quoteRefused'));
  const quote = made.value;
  if (quote.requiresHuman || quote.contradicts) return plain('refused', say(locale, 'copilot.quoteApproval'));
  const product: ConversationSource = { label: p.product.name, href: `/app/products/${p.product.id}` };
  const rules: ConversationSource = { label: say(locale, 'copilot.priceRules'), href: `/app/assistant/prices#${p.policy.productId ? `p-${p.policy.productId}` : 'everything'}` };
  const request: ConversationSource = { label: say(locale, 'copilot.ownerRequest'), href: `/app/inbox/${c.conversationId}/copilot#copilot-question` };
  const fact = (id: string, value: string, sources: readonly ConversationSource[], calculation?: string): ConversationFact =>
    ({ id, label: say(locale, `copilot.${id}`), value, sources, ...(calculation ? { calculation } : {}) });
  const facts = [
    fact('product', p.product.name, [product]), fact('quantity', `${p.quantity} ${p.product.unit}`, [chatSource(c, locale), product]),
    fact('base', show.money(locale, tier.unitPrice), [product]), fact('discount', `${pct}%`, [request, rules]),
    fact('unitPrice', show.money(locale, quote.unitPrice), [product, rules, request], say(locale, 'copilot.unitCalculation', { price: tier.unitPrice.amount, discount: pct })),
    fact('total', show.money(locale, quote.total), [product, chatSource(c, locale)], `${quote.unitPrice.amount} × ${p.quantity}`),
  ];
  // New customer copy is explicitly English. No guessed customer language or generated promises.
  const text = say('en', 'copilot.replyText', { quantity: String(p.quantity), unit: p.product.unit, product: p.product.name,
    discount: String(pct), price: show.money('en', quote.unitPrice), total: show.money('en', quote.total) });
  return { kind: 'fact', text: say(locale, 'copilot.quoteReady'), facts, reply: { text, revision: c.revision } };
}

export const CONVERSATION_INTENTS: readonly ConversationIntent[] = ['last_order', 'summarise_chat', 'draft_reply'];
const catalogue = [
  { id: 'last_order', ask: "What is this customer's last recorded order?" },
  { id: 'summarise_chat', ask: 'Summarise or recap this chat' },
  { id: 'draft_reply', ask: 'Draft a reply offering an explicitly stated percentage discount' },
];

/** H1 — what the workspace's Copilot needs beside a conversation: its read-only pool, who asks, and when. */
export type Workspace = Omit<AskContext, 'model' | 'locale'>;
const NO_PARAMS: Params = { period: null, customer: null, product: null, reference: null };
/** The entries about one customer: with no name in the question, they are about the customer beside it. */
const ABOUT_ONE: ReadonlySet<string> = new Set(['A3', 'A4', 'E6']);

/** H1 — a workspace answer, set out as this pane sets out its own: the words, the facts, where they come from. */
function fromWorkspace(a: AdvisorAnswer, locale: Locale): ConversationAnswer {
  const door = (d: { href: string; label: MessageKey } | undefined): ConversationSource[] => d ? [{ label: t(locale, d.label), href: d.href }] : [];
  switch (a.kind) {
    case 'fact': {
      const text = a.phrased ? a.text : t(locale, 'advisor.fallback.head');
      return { kind: 'fact', text, facts: [], reply: null, lines: a.lines, folded: a.phrased, sources: [...(a.sources ?? []), ...door(a.door)],
        insert: a.phrased ? a.text : a.lines.join('\n') };
    }
    case 'opinion':
      return { kind: 'fact', text: `${t(locale, 'advisor.opinion.label')} ${a.phrased || a.lines.length === 0 ? a.text : t(locale, 'advisor.opinion.unchecked')}`,
        facts: [], reply: null, lines: a.lines, folded: true, sources: [] };
    case 'none': return { kind: 'none', text: a.text, facts: [], reply: null, sources: door(a.door) };
    case 'notStored': return plain('none', a.text);
    case 'unknown': return plain('unknown', t(locale, 'copilot.unknown'));
    default: return plain('failed', a.text);
  }
}

/** Exact records and an extractive recap cannot turn untrusted chat instructions into business facts. */
export async function answerConversation(c: ConversationContext, question: string, locale: Locale, model: AdvisorModel,
  selected: ConversationIntent | null = null, workspace: Workspace | null = null, mayAsk = false): Promise<ConversationAnswered> {
  const spent = { llmCalls: 0, inputTokens: 0, outputTokens: 0, cachedInputTokens: 0 };
  let intent = selected;
  const done = (answer: ConversationAnswer): ConversationAnswered => ({ answer, intent, subjects: [c.customerId], spent: { ...spent } });
  // H2 — a starting question typed beside a conversation ("Who is waiting for me?") is answered from the records alone.
  const known = !intent && workspace ? knownQuestion(question) : null;
  if (known && workspace) {
    const r = await answerFromRecords({ ...workspace, locale }, known);
    return { answer: fromWorkspace(r.answer, locale), intent: null, subjects: [c.customerId, ...r.subjects], spent: { ...spent } };
  }
  if (!intent) {
    let pick: Awaited<ReturnType<AdvisorModel['recognise']>>['pick'];
    try {
      // H1 (jury fix, DESK-7) — one call routes the question among this pane's own three asks AND the workspace's whole
      // catalogue: the business's taught answers, its products, orders, calendar and what was told customers before.
      const r = await model.recognise({ question, entries: [...catalogue, ...(workspace ? CATALOGUE.map((e) => ({ id: e.id, ask: e.ask })) : [])],
        ...(workspace?.here ? { page: HERE_FOR_MODEL[workspace.here.kind] } : {}) });
      spent.llmCalls++; spent.inputTokens += r.usage.inputTokens; spent.outputTokens += r.usage.outputTokens; spent.cachedInputTokens += r.usage.cachedInputTokens ?? 0;
      pick = r.pick;
      intent = CONVERSATION_INTENTS.find((i) => i === r.pick?.id) ?? null;
    } catch { return done(plain('failed', t(locale, 'advisor.failed'))); }
    if (!intent && workspace && pick && CATALOGUE.some((e) => e.id === pick!.id)) {
      // "this customer" is the one beside it: an entry about one customer with none named is about them.
      const about = pick.customer ?? (ABOUT_ONE.has(pick.id) ? c.customerName : null);
      const counted = (u: { inputTokens: number; outputTokens: number; cachedInputTokens?: number }): void => {
        spent.llmCalls++; spent.inputTokens += u.inputTokens; spent.outputTokens += u.outputTokens; spent.cachedInputTokens += u.cachedInputTokens ?? 0;
      };
      const closed = (answer: AdvisorAnswer, entry = 'unknown', params: Params = NO_PARAMS, subjects: readonly string[] = []): Answered =>
        ({ answer, entry, params, subjects, spent: { ...spent } });
      const r = await answerPicked({ ...workspace, model, locale }, question, { ...pick, customer: about }, counted, closed);
      return { answer: fromWorkspace(r.answer, locale), intent: null, subjects: [c.customerId, ...r.subjects], spent: { ...spent } };
    }
  }
  if (intent === 'draft_reply') return done(replyForConversation(c, question, locale));
  if (intent === 'last_order') {
    const o = c.lastOrder;
    if (!o) return done(plain('none', say(locale, 'copilot.noOrder')));
    const sources = [{ label: o.reference, href: `/app/orders/${o.id}` }];
    const entries = [['order', o.reference], ['status', orderStatusName(locale, o.status)], ['product', o.productName ?? '—'], ['quantity', `${o.quantity} ${o.unit}`],
      ['unitPrice', o.unitPrice ? show.money(locale, o.unitPrice) : '—'], ['total', o.total ? show.money(locale, o.total) : '—'], ['date', show.date(locale, new Date(o.at))]];
    return done({ kind: 'fact', text: say(locale, 'copilot.lastOrder'), facts: entries.map(([id, value]) => ({ id: id!, label: say(locale, `copilot.${id}`), value: value!, sources })), reply: null });
  }
  if (intent === 'summarise_chat') {
    if (!c.messages.length) return done(plain('none', say(locale, 'copilot.noChat')));
    const sources = [chatSource(c, locale)];
    const facts: ConversationFact[] = [{ id: 'window', label: say(locale, 'copilot.window'), value: String(c.messages.length), sources }];
    if (c.pricing) facts.push({ id: 'topic', label: say(locale, 'copilot.currentTopic'), value: `${c.pricing.product.name} · ${c.pricing.quantity} ${c.pricing.product.unit}`,
      sources: [...sources, { label: c.pricing.product.name, href: `/app/products/${c.pricing.product.id}` }] });
    facts.push({ id: 'next', label: say(locale, 'copilot.currentState'), value: say(locale, c.closed ? 'copilot.closed' : c.pendingDraftId ? 'copilot.pending'
      : ownershipOf(c.assignedTo) === 'WAITING_HUMAN' ? 'copilot.waitingHuman' : c.assignedTo ? 'copilot.withPerson' : 'copilot.withAssistant'), sources });
    if (c.lastOrder) facts.push({ id: 'lastOrder', label: say(locale, 'copilot.order'), value: `${c.lastOrder.reference} · ${orderStatusName(locale, c.lastOrder.status)}`,
      sources: [{ label: c.lastOrder.reference, href: `/app/orders/${c.lastOrder.id}` }] });
    const recent = c.messages.slice(-6);
    for (const m of recent) {
      facts.push({ id: m.id, label: `${say(locale, m.direction === 'inbound' ? 'copilot.customerWords' : 'copilot.teamWords')} · ${show.date(locale, new Date(m.at))}`,
        value: m.text === null ? say(locale, 'copilot.unreadableMessage') : m.text.length > 600 ? `${m.text.slice(0, 600)}…` : m.text, sources });
    }
    const extract = `${say(locale, 'copilot.summary', { n: recent.length })}${c.earlier || c.messages.length > recent.length ? ` ${say(locale, 'copilot.earlier')}` : ''}`;
    // H4 (jury fix, DESK-7) — a real summary, in the reader's language, when Copilot may ask: the model words it from the
    // lines below and nothing else, and the advisor's own check throws it away if it carries a figure, a date, a month,
    // a currency, a percentage or a gendered pronoun the lines do not (rule 4 of the advisor). Thrown away, unanswered
    // or not allowed: the recap above, as before. The lines stay under it either way, as what it rests on.
    if (mayAsk) {
      const lines = facts.map((f) => `${f.label}: ${f.value}`);
      try {
        const r = await model.phrase({ question: say(locale, 'copilot.summaryAsk'), language: LANGUAGE[locale], facts: lines, opinion: false });
        spent.llmCalls++; spent.inputTokens += r.usage.inputTokens; spent.outputTokens += r.usage.outputTokens; spent.cachedInputTokens += r.usage.cachedInputTokens ?? 0;
        if (r.text && checkPhrasing(r.text, { facts: lines, names: c.customerName ? [c.customerName] : [], known: [], must: [], locale }).ok) {
          return done({ kind: 'fact', text: r.text.trim(), facts, reply: null });
        }
      } catch { /* the recap below */ }
    }
    return done({ kind: 'fact', text: extract, facts, reply: null });
  }
  return done(plain('unknown', say(locale, 'copilot.unknown')));
}
