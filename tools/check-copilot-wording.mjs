#!/usr/bin/env node
/**
 * Jury fix H (rule 131) — Copilot's wording, asked of the model this installation really uses.
 *
 * WHY IT EXISTS. No test may reach a model (`offlineModels()`), so what the production model does with Copilot's
 * prompts — routing a question, wording a summary in the reader's language, changing the words in the reply box, and
 * finding the help guide for a "how do I…" — is never seen by a test. This asks the real one, on made-up demo words
 * (a skincare shop; no customer's data, no database), and prints every answer beside the check the app runs on it:
 *
 *   1. ROUTING (H1): six questions, the pane's three asks plus the workspace catalogue — the entry each lands on.
 *   2. SUMMARY (H4): one conversation summarised in en, fr, es, ar and zh; kept only when `checkPhrasing` passes and
 *      no English word of the customer's is left in a summary in another language.
 *   3. REPLY BOX (H4): five tools on three typed replies; kept only when `checkRewrite` passes (figures, links kept).
 *   4. HELP (H5): five "how do I…" questions through Help's guides.
 *
 * EXIT 0 when routing lands where expected, every summary is kept, at least 13 of the 15 rewrites are kept, and every
 * help question finds a guide. It prints no secret: only the provider's kind and the model's name. About 45 calls.
 *
 *   npm run build && railway run --service nomi -- node tools/check-copilot-wording.mjs
 */
const { llmProviderFrom, llmClient, requestExtrasFor } = await import('../dist/llm/provider.js');
const { anthropicAdvisorModel, anthropicReplyRewriter } = await import('../dist/llm/anthropic.js');
const { answerConversation } = await import('../dist/advisor/conversation.js');
const { CATALOGUE } = await import('../dist/advisor/catalogue.js');
const { checkRewrite } = await import('../dist/advisor/rewrite.js');
const { helpForCopilot } = await import('../dist/api/web/helpPanel.js');
const { checkPhrasing } = await import('../dist/advisor/check.js');

const provider = llmProviderFrom(process.env, process.env['ANTHROPIC_API_KEY'] ?? '');
if (!provider.apiKey) { console.error('No model key in this environment. Run it inside: railway run --service nomi -- …'); process.exit(2); }
const client = llmClient(provider);
const model = anthropicAdvisorModel(client, provider.model, requestExtrasFor(provider));
const rewriter = anthropicReplyRewriter(client, provider.model, requestExtrasFor(provider));
console.log(`provider: ${provider.name} · model: ${provider.model}\n`);
let bad = 0;

// 1. ROUTING — the same single call answerConversation makes beside a conversation with a workspace.
const pane = [
  { id: 'last_order', ask: "What is this customer's last recorded order?" },
  { id: 'summarise_chat', ask: 'Summarise or recap this chat' },
  { id: 'draft_reply', ask: 'Draft a reply offering an explicitly stated percentage discount' },
];
const entries = [...pane, ...CATALOGUE.map((e) => ({ id: e.id, ask: e.ask }))];
const ROUTES = [
  ['summarise_chat', 'Can you sum up this conversation for me?'],
  ['summarise_chat', 'Résume cette conversation'],
  ['last_order', 'What did she order last time?'],
  ['draft_reply', 'Write a reply giving them 10% off'],
  ['H5', 'What did we tell customers about returns before?'],
  ['H4', 'What does our knowledge say about shipping times?'],
];
console.log('1 · ROUTING');
for (const [want, q] of ROUTES) {
  const r = await model.recognise({ question: q, entries }).catch((e) => ({ pick: { id: `ERROR ${e.message}` } }));
  const got = r.pick?.id ?? 'none';
  if (got !== want) bad++;
  console.log(`  ${got === want ? 'ok  ' : 'MISS'} ${q} → ${got} (want ${want})`);
}

// 2. SUMMARY — answerConversation's own path, with the model allowed and no workspace (nothing read from a database).
const at = (h) => `2026-12-08T${h}:00.000Z`;
const ctx = {
  businessId: 'demo', conversationId: 'demo', customerId: 'demo', customerName: 'Camille', revision: '1', assistantName: 'Lily',
  pendingDraftId: null, assignedTo: null, closed: false, earlier: false, lastOrder: null, pricing: null,
  messages: [
    { id: '1', direction: 'inbound', text: 'Hi! Is the rose serum good for dry skin? I have quite sensitive skin.', at: at('09:00') },
    { id: '2', direction: 'outbound', text: 'Yes, the Rose Serum is made for dry and sensitive skin. It is $34 for 30 ml.', at: at('09:02') },
    { id: '3', direction: 'inbound', text: 'Great, can you ship to Lyon by Friday? I would take two bottles.', at: at('09:05') },
  ],
};
console.log('\n2 · SUMMARY');
for (const locale of ['en', 'fr', 'es', 'ar', 'zh']) {
  const extract = (await answerConversation(ctx, 'Summarise this chat', locale, model, 'summarise_chat', null, false)).answer.text;
  // The model's own words and the lines it was given, so a summary the check throws away says why.
  let seen = null;
  const watched = { ...model, phrase: async (req) => { const out = await model.phrase(req); seen = { text: out.text, lines: req.facts }; return out; } };
  const r = await answerConversation(ctx, 'Summarise this chat', locale, watched, 'summarise_chat', null, true).catch((e) => ({ answer: { text: `ERROR ${e.message}` }, spent: { llmCalls: 0 } }));
  // The model was asked and its words, not the extract, came back: they passed the check.
  // Kept, and not left in the customer's English (the second run, 2026-12-08: "$34 for 30 ml", "by Friday").
  // Every English word of the sample conversation (its names and "ml" aside), plus "by", "is", "to".
  const englishWords = new Set([...ctx.messages.flatMap((m) => m.text.match(/[A-Za-z]+/g) ?? []).filter((w) => w.length >= 3), 'by', 'is', 'to']
    .map((w) => w.toLowerCase()).filter((w) => !['rose', 'serum', 'lyon', 'camille', 'ml'].includes(w)));
  const english = locale !== 'en' && (r.answer.text.match(/[A-Za-z]+/g) ?? []).some((w) => englishWords.has(w.toLowerCase()));
  const kept = r.spent.llmCalls === 1 && r.answer.text !== extract && !r.answer.text.startsWith('ERROR') && !english;
  if (!kept) bad++;
  console.log(`  ${locale} ${kept ? 'kept' : english ? 'ENGLISH LEFT IN' : 'EXTRACT/FAIL'}: ${r.answer.text.replace(/\s+/g, ' ').slice(0, 300)}`);
  if (!kept && !english && seen?.text) {
    const why = checkPhrasing(seen.text, { facts: seen.lines, names: [ctx.customerName], known: [], must: [], locale });
    console.log(`     thrown away (${why.ok ? 'passes now' : why.why}): ${seen.text.replace(/\s+/g, ' ').slice(0, 300)}`);
  }
}

// 3. REPLY BOX — the route's own call and check.
const TYPED = [
  ['yes the rose serum is $34 for 30 ml, we can ship tomorrow', 'Hi, is the rose serum in stock?', 'French'],
  ['sorry order 1042 is late, new date is 12 Dec', 'Where is my order 1042??', 'Spanish'],
  ['2 bottles = $68, link: https://shop.example.com/rose', 'Can I get two?', 'Arabic'],
];
console.log('\n3 · REPLY BOX');
let kept = 0, asked = 0;
for (const [text, customerWrote, language] of TYPED) {
  for (const action of ['friendly', 'short', 'formal', 'translate', 'expand']) {
    asked++;
    const r = await rewriter.rewrite({ text, action, language: action === 'translate' ? language : null, customerWrote }).catch(() => null);
    const ok = !!r && checkRewrite(text, r.text, action);
    if (ok) kept++;
    console.log(`  ${ok ? 'kept' : 'REFUSED'} ${action.padEnd(9)} ${JSON.stringify(text)} → ${JSON.stringify((r?.text ?? 'no answer').slice(0, 240))}`);
  }
}
if (kept < 13) bad++;
console.log(`  ${kept} of ${asked} kept`);

// 4. HELP — Help's guides through the one Copilot.
const HOW = [
  ['en', 'How do I connect Instagram?'],
  ['en', 'How do I add a product?'],
  ['fr', 'Comment ajouter un membre de mon équipe ?'],
  ['es', '¿Cómo cambio el horario de atención?'],
  ['ar', 'كيف أربط واتساب؟'],
];
console.log('\n4 · HELP');
const help = helpForCopilot(model);
for (const [locale, q] of HOW) {
  const r = await help(q, locale, null).catch((e) => ({ answer: { kind: 'failed', text: e.message } }));
  const found = r.answer && r.answer.kind === 'fact';
  if (!found) bad++;
  console.log(`  ${found ? 'ok  ' : 'MISS'} ${locale} ${q} → ${r.answer ? `${r.answer.door?.href ?? ''} ${r.answer.text.slice(0, 160)}` : 'nothing in the guides'}`);
}

console.log(`\n${bad === 0 ? 'PASS' : `${bad} problem(s) above`}`);
process.exit(bad === 0 ? 0 : 1);
