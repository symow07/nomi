#!/usr/bin/env node
/**
 * Jury fix B2 (0268, rule 143) — the search by meaning, asked of the provider this installation really uses.
 *
 * No test may reach a provider, so the meanings the tests use are a fake vocabulary. Here the real ones are made
 * (dist/llm/embed.js, the adapter production uses) for a small cosmetics shop's products and taught facts and for
 * customers' messages in five languages, and compared exactly as the SQL compares them (0268, 0270): the dot product
 * of unit vectors, offered from `MEANING_FLOOR` (src/llm/embed.ts), up to five products and three facts.
 *
 *   · each message is offered the product it means — among the five, at the floor or above — in a language the
 *     product's name is not in (a meaning offers a CANDIDATE: the analyser chooses among them);
 *   · each question is offered the taught fact it means, among the three, at the floor or above;
 *   · a message about nothing the shop sells is offered nothing.
 *
 * Every closeness is printed, with whether the meant one came first, so the floor can be judged on real numbers
 * (2026-12-08: the small model at 512 failed 5 of 13 at 0.40; 0270 moved to the large model at 1,024). It touches no database and prints no secret.
 * EXIT 0 only when every check passed. Run it from a build, inside the service's environment:
 *
 *   npm run build && railway run --service nomi -- node tools/check-meaning-search.mjs
 */
const { embeddingsFrom, MEANING_MODEL, MEANING_DIMENSIONS, MEANING_FLOOR } = await import('../dist/llm/embed.js');
const { metered, takeNotes } = await import('../dist/llm/meter.js');

const FLOOR = MEANING_FLOOR; // passed to retrieve_products and retrieve_knowledge (0270)
const provider = embeddingsFrom(process.env);
if (!provider) {
  console.error('No meanings here: the provider answering must be OpenAI itself (LLM_BASE_URL at api.openai.com with LLM_API_KEY).\n'
    + 'Run it inside: railway run --service nomi -- node tools/check-meaning-search.mjs');
  process.exit(2);
}
console.log(`meanings: ${MEANING_MODEL} at ${MEANING_DIMENSIONS}\n`);

// The words 0268's product_meaning_text and knowledge_meaning_text would give.
const PRODUCTS = [
  ['lipstick', 'Velvet Matte Lipstick\nmakeup\nA long-lasting matte lipstick in twelve shades.'],
  ['serum', 'Glow Serum\nskincare\nA vitamin C face serum for dull skin.'],
  ['sunscreen', 'Daily Shield SPF 50\nskincare\nA light sunscreen for every day.'],
  ['tote', 'Canvas tote bag\nbags\nA cotton canvas shopping bag.'],
];
const FACTS = [
  ['shipping', 'Shipping\nWe ship to all of France in 2 to 4 days, free over 50 euros.'],
  ['returns', 'Returns\nAn unopened product can be returned within 14 days for a refund.'],
  ['hours', 'Opening hours\nThe shop answers Monday to Saturday, 9 to 7.'],
];
const ASKS = [
  ['fr', 'Bonjour, vous avez du rouge à lèvres mat ?', 'lipstick'],
  ['es', '¿Tienen pintalabios mate? ¿Cuánto cuesta?', 'lipstick'],
  ['zh', '你们有哑光口红吗？多少钱？', 'lipstick'],
  ['ar', 'هل عندكم أحمر شفاه مطفي؟', 'lipstick'],
  ['en', 'something for my face, my skin looks tired', 'serum'],
  ['fr', 'une crème solaire pour tous les jours ?', 'sunscreen'],
];
const QUESTIONS = [
  ['fr', 'Vous livrez à Lyon ?', 'shipping'],
  ['es', '¿Hacen envíos a Francia?', 'shipping'],
  ['en', 'Can I send it back if I change my mind?', 'returns'],
  ['ar', 'متى تفتحون؟', 'hours'],
];
const NOTHING = [
  ['en', 'Do you sell phone chargers?'],
  ['fr', 'Vous vendez des pneus de voiture ?'],
];

let failed = 0;
const mark = (ok) => { if (!ok) failed++; return ok ? 'ok ' : 'XX '; };
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
const f2 = (x) => x.toFixed(3);

const notes = await metered(async () => {
  const texts = [...PRODUCTS.map((p) => p[1]), ...FACTS.map((f) => f[1]), ...ASKS.map((a) => a[1]), ...QUESTIONS.map((q) => q[1]), ...NOTHING.map((n) => n[1])];
  const m = await provider.embedMany(texts);
  if (!m) { console.error('The provider did not answer (see the line above).'); process.exit(1); }
  let i = 0;
  const pv = PRODUCTS.map(() => m.vectors[i++]);
  const fv = FACTS.map(() => m.vectors[i++]);
  const ranked = (v, rows, vecs) => rows.map((r, j) => [r[0], dot(v, vecs[j])]).sort((a, b) => b[1] - a[1]);
  const line = (r) => r.map(([k, c]) => `${k} ${f2(c)}`).join(' · ');

  const offered = (r, want, k) => r.slice(0, k).some(([n, c]) => n === want && c >= FLOOR);
  const first = (r, want) => (r[0][0] === want ? 'first' : `not first (${r[0][0]} ahead)`);
  console.log(`Products offered by meaning (among five, at ${FLOOR} or more):`);
  for (const [lang, text, want] of ASKS) {
    const r = ranked(m.vectors[i++], PRODUCTS, pv);
    console.log(`  ${mark(offered(r, want, 5))}[${lang}] ${text} — ${first(r, want)}\n       ${line(r)}`);
  }
  console.log(`\nTaught facts offered by meaning (among three, at ${FLOOR} or more):`);
  for (const [lang, text, want] of QUESTIONS) {
    const r = ranked(m.vectors[i++], FACTS, fv);
    console.log(`  ${mark(offered(r, want, 3))}[${lang}] ${text} — ${first(r, want)}\n       ${line(r)}`);
  }
  console.log(`\nNothing the shop sells: no product at ${FLOOR}:`);
  for (const [lang, text] of NOTHING) {
    const r = ranked(m.vectors[i++], PRODUCTS, pv);
    console.log(`  ${mark(r[0][1] < FLOOR)}[${lang}] ${text}\n       ${line(r)}`);
  }
  return takeNotes();
});

const n = notes.find((x) => x.kind === 'search');
console.log(`\nB11 · the call is noted as "search": ${mark(Boolean(n) && n.model === MEANING_MODEL && n.calls === 1 && n.inputTokens > 0)}${n ? `${n.calls} call, ${n.inputTokens} units read` : 'not noted'}`);
console.log(failed ? `\n${failed} check(s) FAILED` : '\nPASSED');
process.exit(failed ? 1 : 0);
