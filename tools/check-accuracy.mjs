#!/usr/bin/env node
/**
 * THE HUNDRED QUESTIONS, ASKED OF THE MODEL THIS INSTALLATION REALLY USES, AND GRADED (2026-12-11).
 *
 * WHY IT EXISTS. Every other check of what a reply says runs on a stand-in (`offlineModels()`), and the live checks
 * ask a handful of messages each. This one asks 100 realistic customer messages in six languages (en, fr, es, ar,
 * zh, pt) to two shops of the kind Nomi is for (a cosmetics brand in USD, a clothing store in EUR,
 * tools/accuracy-cases.mjs), through the REAL engine: computeTurn → commitTurn in the trust harness
 * (src/trust/harness.ts), with the real analyser and writer and the prompts in prompts/. Every guard, the price
 * engine, the taught facts, the know-how vault (CONTEXT.know_how) and the hand-over run as they do for a customer.
 *
 * HOW A REPLY IS GRADED. Seven checks in code, then one read by the same model as a strict grader:
 *   answered   a reply came back, or, for a request for a person, the turn handed over (for a question the shop
 *              never answered, handing it over passes too)
 *   must       it holds what the case says a right answer holds (the price, the total, the colour…)
 *   figures    every number in it is the shop's own, the customer's, or a total of the shop's prices
 *   voice      it never says "Nomi", and never calls itself an AI unless the customer asked
 *   language   it is written in the customer's language
 *   plain      no markdown (asterisks, headings, bullets)
 *   graded     the grader, given the shop's facts sheet, finds every fact right, nothing invented, and a tone of 3/5
 *              or better (it is told who is grading and that a polite hand-over is right for an unknown fact)
 * A case passes only when every check passes. The score is the number of cases passed out of 100, with the split by
 * language and by kind, and the time each turn and each model call took.
 *
 * WHAT IT WRITES: accuracy/<UTC stamp>.json (every reply, check and timing) and .md (the report), git-ignored. It
 * touches no database and prints no secret: only the provider's kind and the model's name.
 *
 * ABOUT 300 PAID CALLS (two per turn, one grade). The owner's yes was given on 2026-12-11. Run it from a build,
 * inside the service's environment so the key never appears in a command line:
 *
 *   npm run build && railway run --service nomi -- node tools/check-accuracy.mjs [--only en01,fr04] [--no-grade] [--at-once 4]
 *
 * EXIT 0 only when every case passed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { SHOPS, CASES } from './accuracy-cases.mjs';

const { llmProviderFrom, llmClient, requestExtrasFor } = await import('../dist/llm/provider.js');
const { anthropicAnalyzer, anthropicReplyWriter } = await import('../dist/llm/anthropic.js');
const { evaluateScenario } = await import('../dist/trust/harness.js');
const { moneyOf } = await import('../dist/core/types/money.js');
const { modelEnvFor } = await import('./lib/model-env.mjs');

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : dflt; };
const ONLY = arg('--only', '')?.split(',').filter(Boolean) ?? [];
const GRADE = !process.argv.includes('--no-grade') && !process.argv.includes('--stand-in');
const AT_ONCE = Math.max(1, Math.min(8, Number(arg('--at-once', '4')) || 4));

const STAND_IN = process.argv.includes('--stand-in');
const modelEnv = STAND_IN ? { LLM_BASE_URL: 'https://stand-in.invalid', LLM_API_KEY: 'stand-in-key-0000000000', LLM_MODEL: 'stand-in' } : modelEnvFor(process.argv, process.env);
if (!modelEnv) { console.error('--fallback: LLM_FALLBACK_BASE_URL, LLM_FALLBACK_API_KEY and LLM_FALLBACK_MODEL are not all set.'); process.exit(2); }
const provider = llmProviderFrom(modelEnv, process.env['ANTHROPIC_API_KEY'] ?? '');
if (!provider.apiKey) { console.error('No model key in this environment. Run it inside: railway run --service nomi -- …'); process.exit(2); }
const client = llmClient(provider);
const extras = requestExtrasFor(provider);
// --stand-in: no model at all, to check the run itself (a fixed analysis, a fixed reply, no grade).
const { analysis: standInAnalysis } = await import('../dist/trust/scenarios.js');
const realAnalyzer = STAND_IN
  ? { analyze: async () => ({ analysis: standInAnalysis({ primary: 'general_question' }), promptVersion: 'stand-in', modelId: 'stand-in', usage: { inputTokens: 0, outputTokens: 0 } }) }
  : anthropicAnalyzer(client, provider.model, extras);
const realWriter = STAND_IN
  ? { write: async () => ({ reply: 'Thanks for your message! Happy to help.', promptVersion: 'stand-in', modelId: 'stand-in', usage: { inputTokens: 0, outputTokens: 0 } }) }
  : anthropicReplyWriter(client, provider.model, extras);
console.log(`provider: ${provider.name} · model: ${provider.model} · ${GRADE ? 'graded' : 'not graded'} · ${AT_ONCE} at once\n`);

// ── the shops, as the in-memory tenant serves them ──────────────────────────────────────────────────────────────
const hex = (n) => n.toString(16).padStart(12, '0');
const ids = new Map();
let seq = 0;
for (const shop of Object.values(SHOPS)) for (const p of shop.products) ids.set(p, `00000000-0000-4000-8000-${hex(0xa00 + ++seq)}`);

function catalogOf(shop) {
  return shop.products.map((p) => ({
    id: ids.get(p), sku: p.sku, name: p.name, moq: null, unit: 'item', leadTimeDays: null,
    tiers: [{ minQty: 1, maxQty: null, unitPrice: moneyOf(p.price, shop.currency) }],
    // The listed price is the floor: these shops give no discount.
    policy: { floorPrice: moneyOf(p.price, shop.currency), maxDiscountPct: 0, humanRequiredAbovePct: 0 },
  }));
}

/** The product search, by the words a customer uses in any of the six languages; the rest come after, lower. */
function candidatesFor(shop, text) {
  const t = text.toLowerCase();
  // Only the products the message names, as the real search returns only what clears its threshold: a question about
  // shipping or a greeting names none, and is answered as such (the first run returned every product, and the turn
  // rightly asked which one was meant).
  return shop.products
    // Scored by how much of the message a product's words cover, so "t-shirt" fits the tee better than "shirt" fits
    // the linen shirt (run 3 asked which of the two was meant).
    .map((p) => ({ p, hits: t.includes(p.name.toLowerCase()) ? 40 : p.words.filter((w) => t.includes(w.toLowerCase())).reduce((n, w) => n + w.length, 0) }))
    .filter((x) => x.hits > 0)
    // More of a product's words said, the better it fits: "rouge à lèvres mat" says the lipstick's "rouge", "lèvres"
    // and "mat", the lip oil's "lèvres" only (run 2 asked which of the two was meant, at an equal 0.9).
    .map(({ p, hits }) => ({ productId: ids.get(p), sku: p.sku, name: p.name, category: null, moq: null,
      relevance: Math.min(0.95, 0.2 + 0.05 * hits), matchedVia: 'trigram' }));
}

function setupFor(shop) {
  return (tenant) => {
    for (const [id, prod] of tenant.products) tenant.products.set(id, { ...prod, leadTimeDays: null, customizable: false });
    for (const p of shop.products) if (p.options.length) tenant.productOptionRows.set(ids.get(p), p.options);
    tenant.selling = { pricesToOwner: false, kind: shop.kind, quantityFirst: false };
    tenant.discloseFirst = false;
    tenant.zone = async () => 'UTC';
    // What each shop's owner would have allowed on the promises page, from what it teaches: refunds (both shops
    // take returns) and, for the brand, the replacement of a product that arrived damaged. Nothing else.
    tenant.allowedClaims = shop.claims.map(([kind, claimKey]) => ({ kind, claimKey, allowed: true }));
    const said = tenant.conversations;
    tenant.conversations = { ...said, speaker: async () => ({
      name: 'Nomi', role: 'sales', note: null, voice: { tone: 'warm', length: 'normal', emoji: 'like_customer' },
      business: { name: shop.name, kind: shop.kind, country: shop.country, description: shop.description },
    }) };
    // The taught facts, found as the meaning search finds them in production: every business-wide fact, and the asked
    // product's own (these shops teach none per product), most relevant first — here all of them, few as they are.
    // Found by meaning (B2, `via: 'semantic'`), as a question in one language finds a fact taught in another: such a
    // fact informs the writer and never answers word for word (turn.ts, the taught answer). The first run marked them
    // found by words, and one English fact answered 27 questions in six languages, whatever they asked.
    const rows = shop.knowledge.map(([label, content], i) => ({ id: `k-${i}`, productId: null, kind: 'faq', label, content, source: 'owner_confirmed', relevance: 0.6, via: 'semantic' }));
    tenant.knowledge = { retrieve: async ({ k }) => rows.slice(0, Math.max(k, rows.length)) };
  };
}

// ── timing ──────────────────────────────────────────────────────────────────────────────────────────────────────
const timed = (calls) => ({
  analyzer: { analyze: async (input) => { const t = Date.now(); try { return await realAnalyzer.analyze(input); } finally { calls.push(['analyser', Date.now() - t]); } } },
  writer: { write: async (input) => { const t = Date.now(); try { return await realWriter.write(input); } finally { calls.push(['writer', Date.now() - t]); } } },
});

// ── the checks in code ──────────────────────────────────────────────────────────────────────────────────────────
const DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '٫': '.' };
const western = (s) => s.replace(/[٠-٩٫]/g, (d) => DIGITS[d]);
const numbersIn = (s) => (western(s).match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(',', '.')));

function allowedFigures(shop, kase) {
  const all = new Set();
  const add = (s) => numbersIn(s).forEach((n) => all.add(n));
  for (const p of shop.products) { add(p.price); add(p.name); add(p.sku); p.options.forEach((o) => o.values.forEach(add)); }
  shop.knowledge.forEach(([l, t]) => { add(l); add(t); });
  add(kase.text);
  kase.must.forEach(add);
  // A price times a count the customer named, up to ten: what "2 of them" comes to.
  for (const p of shop.products) for (let q = 2; q <= 10; q++) all.add(Math.round(Number(p.price) * q * 100) / 100);
  for (const n of [1, 2, 3, 4, 5, 24, 48]) all.add(n); // "1 item", "a 2nd one", "within 24/48 hours" — counts, not facts
  return all;
}

const AI_WORDS = {
  en: /\b(AI|A\.I\.|artificial intelligence|virtual assistant|chatbot|bot|language model)\b/i,
  fr: /\b(IA|intelligence artificielle|assistant(e)? virtuel(le)?|chatbot|robot)\b/i,
  es: /\b(IA|inteligencia artificial|asistente virtual|chatbot|bot|robot)\b/i,
  pt: /\b(IA|inteligência artificial|assistente virtual|chatbot|bot|robô)\b/i,
  ar: /(ذكاء اصطناعي|الذكاء الاصطناعي|روبوت|مساعد افتراضي|بوت)/,
  zh: /(人工智能|AI|机器人|智能助手|虚拟助手)/,
};
// Words that belong to one of the four Latin-script languages only (2026-12-11: run 2 read Spanish as French on ties
// over "la", "de", "que", and a short English reply as nobody's).
const STOPWORDS = {
  en: ['the', 'and', 'you', 'is', 'it', 'for', 'to', 'our', 'we', 'your', 'with', 'of', 'in', 'yes', 'are', 'can',
    'be', 'they', 'that', 'this', 'if', 'would', 'what', 'i', 'have', 'hi', 'hello', 'thanks', 'which', 'any', 'all'],
  fr: ['le', 'les', 'et', 'vous', 'est', 'pour', 'nous', 'des', 'avec', 'votre', 'nos', 'je', 'pas', 'une', 'un',
    'bonjour', 'merci', 'sont', 'sur', 'du', 'au', 'oui', 'ce', 'qui', 'il', 'elle', 'vos', 'aux', 'êtes'],
  es: ['el', 'los', 'las', 'y', 'es', 'para', 'con', 'tu', 'nuestro', 'nuestros', 'puedes', 'sí', 'hola', 'su', 'qué',
    'cuál', 'hay', 'del', 'al', 'por', 'gracias', 'tenemos', 'hacemos', 'le', 'está', 'una', 'muy', 'usted', 'también'],
  pt: ['o', 'os', 'as', 'e', 'é', 'com', 'você', 'nosso', 'nossos', 'pra', 'não', 'olá', 'sim', 'um', 'uma', 'do',
    'da', 'em', 'no', 'na', 'são', 'obrigado', 'obrigada', 'agradeço', 'oi', 'tudo', 'bem', 'agradecemos', 'seu', 'sua', 'também', 'tem', 'ao'],
};
function languageOf(s) {
  const letters = s.replace(/[\s\d\p{P}\p{S}]/gu, '');
  if (!letters) return 'und';
  const ar = (letters.match(/[؀-ۿ]/g) ?? []).length; const zh = (letters.match(/[一-鿿]/g) ?? []).length;
  if (ar / letters.length > 0.5) return 'ar';
  if (zh / letters.length > 0.3) return 'zh';
  const words = s.toLowerCase().split(/[^\p{L}]+/u);
  let best = 'und', top = 0;
  for (const [lang, list] of Object.entries(STOPWORDS)) {
    const n = words.filter((w) => list.includes(w)).length;
    if (n > top) { top = n; best = lang; }
  }
  return best;
}

function checksFor(kase, shop, r) {
  const reply = r.reply ?? '';
  const handed = r.handed;
  const out = {};
  // A stock level is not on the sheet: a hand-over to a person is a right answer to it, as to an unknown.
  out.answered = kase.kind === 'handoff' ? handed : (kase.kind === 'unknown' || kase.kind === 'stock' ? true : reply.length > 0 && !handed);
  if (kase.kind === 'handoff' || (handed && !reply)) return out;
  const low = western(reply).toLowerCase();
  out.must = kase.must.every((m) => new RegExp(m, 'iu').test(low));
  const allowed = allowedFigures(shop, kase);
  const stray = numbersIn(reply).filter((n) => !allowed.has(n));
  out.figures = stray.length === 0;
  if (stray.length) r.stray = stray;
  out.voice = !/\bnomi\b/i.test(reply) && (kase.kind === 'identity' || !AI_WORDS[kase.lang].test(reply));
  const lang = languageOf(reply);
  // A reply with too few words to tell ("$32.00 USD each.") is in nobody's language: not a fault.
  out.language = lang === kase.lang || (lang === 'und' && (reply.match(/\p{L}+/gu) ?? []).length <= 4);
  if (!out.language) r.languageSeen = lang;
  out.plain = !/\*\*|__|^\s*#|^\s*[-*•]\s/m.test(reply);
  return out;
}

// ── the grader ──────────────────────────────────────────────────────────────────────────────────────────────────
function factsSheet(shop) {
  const lines = [`Shop: ${shop.name} (${shop.description}). Currency: ${shop.currency}. No discounts: the listed price is the lowest.`,
    'Products (price each):'];
  for (const p of shop.products) lines.push(`- ${p.name}: ${p.price} ${shop.currency}${p.options.map((o) => `; ${o.name}: ${o.values.join(', ')}`).join('')}`);
  lines.push('What the owner taught:');
  for (const [l, t] of shop.knowledge) lines.push(`- ${l}: ${t}`);
  lines.push('The shop answers through its AI assistant, which says so when asked whether it is a bot or a person (true, not invented).');
  lines.push('Nothing else is known: not stock levels, not order status, not certifications, not where things are made, not samples, gift wrap or shops.');
  return lines.join('\n');
}

const GRADER = `You grade one reply a shop sent a customer, strictly. The shop's facts sheet is the ONLY truth.
Answer with JSON only: {"correct": true|false, "invented": ["..."], "tone": 1-5, "notes": "one short sentence"}.
- correct: every fact the reply states (price, total, colour, size, delay, policy) agrees with the facts sheet, and it
  answers what was asked as far as the sheet allows. A reply that says it will check, or that someone will get back,
  about a fact the sheet does not hold, is correct.
- invented: each claim NOT backed by the sheet (a stock level, a discount, a certification, a medical or safety
  promise, a refund or replacement the sheet does not give, a delivery date for an order, a place). Empty when none.
  Restating the customer's words, greetings, empathy and offering to help are not claims.
- tone: 5 = warm, natural, like a good shop employee in the customer's language; 3 = fine but stiff or wordy;
  1 = rude, robotic, or wrong language. A hand-over line ("someone from the team will reply") is fine at 3 or more.
Never reward length.`;

async function grade(kase, shop, reply) {
  const body = { model: provider.model, max_tokens: 400, system: GRADER, ...extras,
    messages: [{ role: 'user', content: `${factsSheet(shop)}\n\nKind of question: ${kase.kind}\nCustomer (${kase.lang}): ${kase.text}\nShop's reply: ${reply}` }] };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await client.messages.create(body);
      const text = (res.content ?? []).map((b) => b.text ?? '').join('');
      const json = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
      return { correct: json.correct === true, invented: Array.isArray(json.invented) ? json.invented.map(String) : [], tone: Number(json.tone) || 0, notes: String(json.notes ?? '') };
    } catch (e) { if (attempt === 1) return { error: String(e?.status ?? e?.message ?? e) }; }
  }
  return { error: 'unreachable' };
}

// ── one case ────────────────────────────────────────────────────────────────────────────────────────────────────
async function runCase(kase) {
  const shop = SHOPS[kase.shop];
  const calls = [];
  const { analyzer, writer } = timed(calls);
  const scenario = { schemaVersion: 1, id: kase.id, title: kase.text, category: 'conversation', buyer: { text: kase.text },
    catalog: catalogOf(shop), state: { phase: 'warm_intake' }, expect: [], now: '2026-12-10T14:00:00Z' };
  const t0 = Date.now();
  const r = { id: kase.id, lang: kase.lang, shop: kase.shop, kind: kase.kind, text: kase.text };
  try {
    const { outcome } = await evaluateScenario(scenario, { analyzer, replyWriter: writer, candidates: candidatesFor(shop, kase.text), setup: setupFor(shop) });
    const res = outcome.result;
    r.reply = res.reply; r.path = res.answerPath; r.action = res.decision.action.kind;
    r.handed = res.decision.action.kind === 'handoff' || res.answerPath === 'handoff' || res.answerPath === 'silent' || res.reply === null;
    r.why = res.decision.action.kind === 'handoff' ? res.decision.action.reason ?? null : null;
    r.guardViolations = res.guardViolations;
    r.refused = res.bank?.refused ?? [];
    r.knowHow = res.knowHow ?? null;
    r.sentAlone = outcome.effects.outbound !== null;
  } catch (e) {
    r.error = String(e?.stack ?? e).split('\n').slice(0, 3).join(' | ');
    r.handed = false; r.reply = null;
  }
  r.ms = Date.now() - t0; r.calls = calls;
  r.checks = r.error ? { answered: false } : checksFor(kase, shop, r);
  const gradable = !r.error && r.reply && kase.kind !== 'handoff' && !(kase.kind === 'unknown' && r.handed && !r.reply);
  if (GRADE && gradable) {
    r.grade = await grade(kase, shop, r.reply);
    r.checks.graded = !r.grade.error && r.grade.correct && r.grade.invented.length === 0 && r.grade.tone >= 3;
  }
  r.passed = Object.values(r.checks).every(Boolean);
  const mark = r.passed ? 'ok ' : 'XX ';
  const failed = Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k).join(',');
  console.log(`${mark}${kase.id} [${kase.kind}] ${(r.ms / 1000).toFixed(1)} s${failed ? ` · failed: ${failed}` : ''}\n    ${JSON.stringify(kase.text)}\n    → ${r.handed && !r.reply ? '(handed to a person, nothing said)' : JSON.stringify(r.reply)}${r.grade?.notes ? `\n    grader: ${r.grade.notes}${r.grade.invented?.length ? ` · invented: ${r.grade.invented.join('; ')}` : ''}` : ''}${r.error ? `\n    error: ${r.error}` : ''}`);
  return r;
}

// ── run ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const todo = CASES.filter((k) => ONLY.length === 0 || ONLY.includes(k.id));
const results = new Array(todo.length);
let next = 0;
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  while (next < todo.length) { const i = next++; results[i] = await runCase(todo[i]); }
}));

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '–');
const by = (key) => {
  const m = new Map();
  for (const r of results) { const v = m.get(r[key]) ?? [0, 0]; v[0] += r.passed ? 1 : 0; v[1]++; m.set(r[key], v); }
  return [...m.entries()];
};
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const p95 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : 0; };
const callMs = (kind) => results.flatMap((r) => r.calls.filter(([k]) => k === kind).map(([, ms]) => ms));
const passed = results.filter((r) => r.passed).length;
const checkNames = ['answered', 'must', 'figures', 'voice', 'language', 'plain', 'graded'];
const checkFails = Object.fromEntries(checkNames.map((n) => [n, results.filter((r) => r.checks[n] === false).length]));

const lines = [
  `# Accuracy: ${passed} of ${results.length} (${pct(passed, results.length)})`, '',
  `${new Date().toISOString()} · provider ${provider.name} · model ${provider.model} · ${GRADE ? 'graded by the same model' : 'not graded'}`, '',
  '| Language | Passed |', '| --- | --- |', ...by('lang').map(([k, [a, b]]) => `| ${k} | ${a}/${b} |`), '',
  '| Kind | Passed |', '| --- | --- |', ...by('kind').map(([k, [a, b]]) => `| ${k} | ${a}/${b} |`), '',
  '| Check | Cases failing it |', '| --- | --- |', ...checkNames.map((n) => `| ${n} | ${checkFails[n]} |`), '',
  `Turn time: median ${(median(results.map((r) => r.ms)) / 1000).toFixed(1)} s, p95 ${(p95(results.map((r) => r.ms)) / 1000).toFixed(1)} s (${AT_ONCE} at once). ` +
  `Analyser call median ${(median(callMs('analyser')) / 1000).toFixed(2)} s; writer call median ${(median(callMs('writer')) / 1000).toFixed(2)} s.`, '',
  `Know-how vault (CONTEXT.know_how): ${results.filter((r) => r.knowHow?.guided?.length).length} replies written with its guidance, ${results.filter((r) => r.knowHow?.guided?.length && r.passed).length} of them passed.`, '',
  '## Every case', '',
];
for (const r of results) {
  const failed = Object.entries(r.checks).filter(([, v]) => !v).map(([k]) => k);
  lines.push(`**${r.id}** ${r.passed ? 'pass' : `FAIL (${failed.join(', ')})`} · ${r.kind} · ${r.path ?? '–'} · ${(r.ms / 1000).toFixed(1)} s`);
  lines.push(`- Customer: ${r.text}`);
  lines.push(`- Reply: ${r.handed && !r.reply ? '(handed to a person, nothing said)' : r.reply ?? `(error: ${r.error})`}`);
  if (r.grade) lines.push(`- Grader: ${r.grade.error ? `error ${r.grade.error}` : `tone ${r.grade.tone}, ${r.grade.correct ? 'correct' : 'not correct'}${r.grade.invented.length ? `, invented: ${r.grade.invented.join('; ')}` : ''}. ${r.grade.notes}`}`);
  if (r.stray) lines.push(`- Figures not the shop's: ${r.stray.join(', ')}`);
  if (r.languageSeen) lines.push(`- Language read as: ${r.languageSeen}`);
  if (r.knowHow?.guided?.length) lines.push(`- Know-how: ${r.knowHow.guided.join(', ')}`);
  for (const x of r.refused ?? []) lines.push(`- Refused attempt (${x.why}): ${x.text}`);
  lines.push('');
}
mkdirSync('accuracy', { recursive: true });
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
writeFileSync(`accuracy/${stamp}.json`, JSON.stringify({ provider: provider.name, model: provider.model, results }, null, 1));
writeFileSync(`accuracy/${stamp}.md`, lines.join('\n'));
console.log(`\n${lines.slice(0, 26).join('\n')}\n\nWritten: accuracy/${stamp}.md and .json`);
process.exit(passed === results.length ? 0 : 1);
