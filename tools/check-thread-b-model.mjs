#!/usr/bin/env node
/**
 * Jury fixes B8, B9 and B11, asked of the model this installation really uses.
 *
 * No test may reach a model (`offlineModels()`), so the three things thread B built on the model's answers are
 * checked here, against the real analyser and writer (dist/llm/anthropic.js) with the prompts in prompts/:
 *
 *   B8 — a message that asks for two products: the analyser names both in `order_lines`, each with its quantity,
 *        and the writer, given the basket, answers with every line and the total and nothing the guard refuses.
 *   B9 — a procedure at its choice: the analyser picks the condition the message makes true (`procedure_choice`),
 *        and none when no condition fits.
 *   B11 — every call above is noted by kind and engine with its units (`metered` / `takeNotes`), as the ledger's
 *        split is written in production.
 *
 * It touches no database and prints no secret: only the provider's kind and the model's name. EXIT 0 only when every
 * check passed. Run it from a build, inside the service's environment so the key never appears in a command line:
 *
 *   npm run build && railway run --service nomi -- node tools/check-thread-b-model.mjs
 */
const { llmProviderFrom, llmClient, requestExtrasFor } = await import('../dist/llm/provider.js');
const { anthropicAnalyzer, anthropicReplyWriter } = await import('../dist/llm/anthropic.js');
const { buildBasket, basketContext, basketFigures } = await import('../dist/core/commerce/basket.js');
const { guardNumerals } = await import('../dist/core/safety/numerals.js');
const { moneyOf } = await import('../dist/core/types/money.js');
const { metered, takeNotes } = await import('../dist/llm/meter.js');
const { modelEnvFor } = await import('./lib/model-env.mjs');

const modelEnv = modelEnvFor(process.argv, process.env);
if (!modelEnv) { console.error('--fallback: LLM_FALLBACK_BASE_URL, LLM_FALLBACK_API_KEY and LLM_FALLBACK_MODEL are not all set.'); process.exit(2); }
const provider = llmProviderFrom(modelEnv, process.env['ANTHROPIC_API_KEY'] ?? '');
if (!provider.apiKey) { console.error('No model key in this environment. Run it inside: railway run --service nomi -- …'); process.exit(2); }
const client = llmClient(provider);
const analyzer = anthropicAnalyzer(client, provider.model, requestExtrasFor(provider));
const writer = anthropicReplyWriter(client, provider.model, requestExtrasFor(provider));
console.log(`provider: ${provider.name} · model: ${provider.model}\n`);

const LIP = '00000000-0000-4000-8000-0000000000a1';
const BLUSH = '00000000-0000-4000-8000-0000000000a2';
const SERUM = '00000000-0000-4000-8000-0000000000a3';
const candidates = [
  { productId: LIP, sku: 'LIP-ROSE', name: 'Rose lipstick', category: 'makeup', moq: null },
  { productId: BLUSH, sku: 'BLUSH-PEACH', name: 'Peach blush', category: 'makeup', moq: null },
  { productId: SERUM, sku: 'SERUM-30', name: 'Vitamin C serum', category: 'skincare', moq: null },
];
const state = {
  conversationId: '00000000-0000-4000-8000-0000000000c1', businessId: '00000000-0000-4000-8000-0000000000b1',
  clientId: '00000000-0000-4000-8000-0000000000d1', phase: 'clarification', turnCount: 1, scores: { problem: 0, lead: 0 },
  product: null, quantity: null, contact: { email: null }, pendingQuestion: null, assignedTo: null,
  preferredLanguage: null, contextSummary: null, procedure: null, aiDisclosedAt: null,
};

let failed = 0;
const mark = (ok) => { if (!ok) failed++; return ok ? 'ok ' : 'XX '; };
const failedCall = (e) => `failed (${String(e?.status ?? e?.name ?? 'error')})`;

const run = await metered(async () => {
  // ── B8 ────────────────────────────────────────────────────────────────────────────────────────────────────────
  console.log('B8 · two products asked together — order_lines names both, with their quantities:');
  const ASKED = [
    ['How much for 2 rose lipsticks and 1 peach blush?', [[LIP, 2], [BLUSH, 1]]],
    ['Je voudrais 3 rouges à lèvres rose et un blush pêche, ça fait combien ?', [[LIP, 3], [BLUSH, 1]]],
    ['玫瑰口红要2支，维C精华要1瓶，一共多少钱？', [[LIP, 2], [SERUM, 1]]],
    ['How much is the rose lipstick?', []],
  ];
  for (const [text, expected] of ASKED) {
    let got;
    try { got = (await analyzer.analyze({ text, state, candidates, recentMessages: [] })).analysis.orderLines ?? []; }
    catch (e) { got = failedCall(e); }
    const lines = Array.isArray(got) ? got.map((l) => [l.productId, l.quantity]) : got;
    const ok = Array.isArray(got) && (expected.length === 0 ? got.length < 2
      : expected.every(([id, q]) => lines.some(([gid, gq]) => gid === id && gq === q)) && got.length === expected.length);
    console.log(`  ${mark(ok)} ${JSON.stringify(text)} → ${JSON.stringify(lines)}`);
  }

  console.log('\nB8 · the writer, given the basket — every line and the total, nothing the guard refuses:');
  const quote = (productId, qty, unit, total) => ({
    productId, quantity: { value: qty, unit: 'item' }, unitPrice: moneyOf(unit, 'USD'), discountPct: 0,
    total: moneyOf(total, 'USD'), moq: null, leadTimeDays: null, leadTimeBlocked: null, requiresHuman: false,
    contradicts: null, appliedRules: [],
  });
  const basket = buildBasket([{ name: 'Rose lipstick', quote: quote(LIP, 2, '12.50', '25') }, { name: 'Peach blush', quote: quote(BLUSH, 1, '18', '18') }]);
  for (const [text, lang] of [['How much for 2 rose lipsticks and 1 peach blush?', 'en'], ['¿Cuánto cuestan 2 labiales rosa y 1 rubor durazno?', 'es']]) {
    let reply = null;
    try {
      reply = (await writer.write({ state, text, quote: null, replyLanguage: lang, nextQuestion: null, retryAfterViolation: false,
        basket: basketContext(basket), recentMessages: [], firstMessage: false })).reply;
    } catch (e) { reply = failedCall(e); }
    const guard = typeof reply === 'string' ? guardNumerals({ reply, quote: null, state, clientText: text, allow: basketFigures(basket) }) : { ok: false };
    const total = typeof reply === 'string' && /\b43\b/.test(reply);
    console.log(`  ${mark(guard.ok && total)} guard ${guard.ok ? 'passes' : `refuses ${JSON.stringify(guard.violations ?? guard)}`} · total ${total ? 'said' : 'MISSING'}\n      ${JSON.stringify(reply)}`);
  }

  // ── B9 ────────────────────────────────────────────────────────────────────────────────────────────────────────
  console.log('\nB9 · a procedure at its choice — procedure_choice is the condition the message makes true:');
  const choices = ['they want a refund', 'they want an exchange for another size'];
  const inProc = { ...state, procedure: { id: '00000000-0000-4000-8000-0000000000e1', step: 2 } };
  const history = [{ direction: 'inbound', text: 'I want to return my dress' }, { direction: 'outbound', text: 'Sorry to hear that. Would you like a refund or an exchange?' }];
  const procedures = [{ id: inProc.procedure.id, title: 'A return' }];
  for (const [text, expected] of [
    ['I just want my money back please', 1],
    ['Can I swap it for a size M instead?', 2],
    ['Je préfère être remboursée', 1],
    ['What time do you close today?', null],
  ]) {
    let got;
    try { got = (await analyzer.analyze({ text, state: inProc, candidates: [], recentMessages: history, procedures, procedureChoices: choices })).analysis.procedureChoice ?? null; }
    catch (e) { got = failedCall(e); }
    console.log(`  ${mark(got === expected)} ${JSON.stringify(text)} → ${String(got)} (asked for ${String(expected)})`);
  }
  return takeNotes();
});

// ── B11 ─────────────────────────────────────────────────────────────────────────────────────────────────────────
console.log('\nB11 · the calls above, as the ledger\'s split records them (kind · engine · calls · units read / written):');
for (const n of run) console.log(`  ${n.kind} · ${n.model} · ${n.calls} · ${n.inputTokens} / ${n.outputTokens}`);
const analysis = run.find((n) => n.kind === 'analyser');
const reply = run.find((n) => n.kind === 'writer');
console.log(`  ${mark((analysis?.calls ?? 0) >= 8 && analysis.inputTokens > 0)} analyser noted: ${analysis?.calls ?? 0} call(s) for 8 questions (a retry adds one)`);
console.log(`  ${mark((reply?.calls ?? 0) >= 2 && reply.outputTokens > 0)} writer noted: ${reply?.calls ?? 0} call(s) for 2 replies`);
console.log(`  ${mark(run.length > 0 && run.every((n) => n.model !== 'unknown'))} every call names its engine`);

console.log(`\n${failed === 0 ? 'PASSED' : `FAILED: ${failed} check(s)`}`);
process.exit(failed === 0 ? 0 : 1);
