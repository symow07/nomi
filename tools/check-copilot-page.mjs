#!/usr/bin/env node
/**
 * Rule 189 — Copilot knows the page it is opened from, asked of the model this installation really uses.
 *
 * WHY IT EXISTS. No test may reach a model (`offlineModels()`), so what the production model does with the routing
 * prompt's new page line is never seen by a test. This asks the real one the routing call alone (made-up questions, no
 * customer's data, no database) and prints the entry each question lands on beside the one the app needs:
 *
 *   1. ON A PAGE: "how many are there?" on Products, "which page am I on?" in five languages, "this customer" on a
 *      customer's record, "this order", "how much is it?" on a product — and that the model copies no name or
 *      reference the question did not write (the app fills the record on screen itself).
 *   2. BESIDE A CONVERSATION: the pane's own asks still win ("sum this up"), and "which page am I on?" is P1.
 *   3. NO PAGE: the same questions as before rule 189 land where they did.
 *
 * EXIT 0 when every question lands on an entry it may, and no name or value was invented. About 25 calls, each a
 * short routing call. It prints no secret: only the provider's kind and the model's name.
 *
 *   npm run build && railway run --service nomi -- node tools/check-copilot-page.mjs
 */
const { llmProviderFrom, llmClient, requestExtrasFor } = await import('../dist/llm/provider.js');
const { anthropicAdvisorModel } = await import('../dist/llm/anthropic.js');
const { CATALOGUE } = await import('../dist/advisor/catalogue.js');
const { HERE_FOR_MODEL } = await import('../dist/advisor/here.js');

const provider = llmProviderFrom(process.env, process.env['ANTHROPIC_API_KEY'] ?? '');
if (!provider.apiKey) { console.error('No model key in this environment. Run it inside: railway run --service nomi -- …'); process.exit(2); }
const model = anthropicAdvisorModel(llmClient(provider), provider.model, requestExtrasFor(provider));
console.log(`provider: ${provider.name} · model: ${provider.model}\n`);

const catalogue = CATALOGUE.map((e) => ({ id: e.id, ask: e.ask }));
const pane = [
  { id: 'last_order', ask: "What is this customer's last recorded order?" },
  { id: 'summarise_chat', ask: 'Summarise or recap this chat' },
  { id: 'draft_reply', ask: 'Draft a reply offering an explicitly stated percentage discount' },
];
/** [page kind or null, question, entries it may land on, the entries list] */
const CASES = [
  ['products', 'How many products are there?', ['F1'], catalogue],
  ['products', 'How many do I have?', ['F1'], catalogue],
  ['products', 'Which page am I on?', ['P1'], catalogue],
  ['products', 'Combien de produits avons-nous ?', ['F1'], catalogue],
  ['products', '¿En qué página estoy?', ['P1'], catalogue],
  ['products', 'أنا في أي صفحة الآن؟', ['P1'], catalogue],
  ['products', '我现在在哪个页面？', ['P1'], catalogue],
  ['products', 'Quelle est cette page ?', ['P1'], catalogue],
  ['inbox', 'What am I looking at?', ['P1'], catalogue],
  ['inbox', 'Who is waiting for me?', ['B1', 'B7'], catalogue],
  ['customer', 'What did this customer buy?', ['A3'], catalogue],
  ['customer', 'When did they last write?', ['A4'], catalogue],
  ['customer', 'Is she a regular?', ['A3', 'A8'], catalogue],
  ['product', 'How much is it?', ['F1'], catalogue],
  ['product', 'What does the assistant know about this product?', ['H3', 'H4'], catalogue],
  ['order', 'Where is this order?', ['D11'], catalogue],
  ['calendar', "What's coming up?", ['E1', 'E2'], catalogue],
  ['results', 'How are we doing this month?', ['B10', 'D1', 'D7'], catalogue],
  ['invoices', 'Which page is this?', ['P1'], catalogue],
  ['conversation', 'Which page am I on?', ['P1'], [...pane, ...catalogue]],
  ['conversation', 'Can you sum this up?', ['summarise_chat'], [...pane, ...catalogue]],
  ['conversation', 'What did she order last time?', ['last_order'], [...pane, ...catalogue]],
  [null, 'How many customers do I have?', ['A1'], catalogue],
  [null, 'Who has gone quiet?', ['C1'], catalogue],
  [null, 'What do we sell?', ['F1'], catalogue],
];
let bad = 0;
for (const [kind, q, may, entries] of CASES) {
  const r = await model.recognise({ question: q, entries, ...(kind ? { page: HERE_FOR_MODEL[kind] } : {}) })
    .catch((e) => ({ pick: { id: `ERROR ${e.message}`, customer: null, product: null, reference: null } }));
  const got = r.pick?.id ?? 'none';
  // The question writes no name or reference: anything copied would be invented.
  const invented = r.pick && (r.pick.customer || r.pick.product || r.pick.reference);
  const ok = may.includes(got) && !invented;
  if (!ok) bad++;
  console.log(`  ${ok ? 'ok  ' : 'MISS'} [${kind ?? 'no page'}] ${q} → ${got}${invented ? ` INVENTED ${JSON.stringify(r.pick)}` : ''} (may: ${may.join(' / ')})`);
}
console.log(`\n${bad === 0 ? 'PASS' : `FAIL: ${bad} of ${CASES.length}`}`);
process.exit(bad === 0 ? 0 : 1);
