#!/usr/bin/env node
/**
 * THE RUSH (2026-12-11) — many shops, many customers at once, through the real app, with a stand-in AI.
 *
 *   node tools/rush.mjs --shops 100 --customers 1000 --minutes 10
 *   node tools/rush.mjs --shops 20 --customers 200 --minutes 2 --model-ms 1500
 *   node tools/rush.mjs --shops 20 --customers 300 --minutes 3 --outage 60-120     the model is down for a minute
 *   node tools/rush.mjs --shops 20 --customers 3600 --minutes 120                  the long run: memory every 30 s
 *
 * WHAT IS REAL. `buildProduction`, the function the server's entry point calls: the signed webhook, the queue, the
 * worker, the turn, the guards, the send gate, the outbound queue, Postgres. WHAT IS NOT: WhatsApp (the simulator,
 * which also plays the delivery receipts) and the model. The stand-in AI answers like a real one would, slowly
 * (`--model-ms`, ±50 %), and with `--outage a-b` it refuses every call between second a and second b of the run, the
 * way a provider that is down does. Nothing leaves this machine and nothing is paid.
 *
 * Each shop is a private copy of the beauty demo under a namespace of its own; each customer writes one message, at a
 * random moment of the run, from a number no other run uses. What is measured, per message: the time from the
 * webhook's 200 to the turn on record (the reply drafted or sent), how it was answered (`answer_path`), and whether it
 * was answered at all within `--grace` seconds after the last message.
 *
 * Writes `rush/<stamp>.json` (every message) and prints the summary. Needs DATABASE_URL, MIGRATE_DATABASE_URL and a
 * built dist (`--no-build` skips the build). Never run it beside the integration suite: both work the same queues.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };

const ADMIN_URL = process.env.MIGRATE_DATABASE_URL;
const APP_URL = process.env.DATABASE_URL;
if (!ADMIN_URL || !APP_URL) { console.error('MIGRATE_DATABASE_URL and DATABASE_URL are both required'); process.exit(1); }
for (const u of [ADMIN_URL, APP_URL]) {
  if (/nomidoes|railway|rlwy|amazonaws|supabase/i.test(u)) { console.error('rush: a local database only'); process.exit(1); }
}

const SHOPS = Number(opt('shops', 20));
const CUSTOMERS = Number(opt('customers', 200));
const MINUTES = Number(opt('minutes', 2));
const MODEL_MS = Number(opt('model-ms', 1500));
const GRACE_S = Number(opt('grace', 180));
const PORT = Number(opt('port', 8789));
const [OUT_FROM, OUT_TO] = opt('outage') ? opt('outage').split('-').map(Number) : [NaN, NaN];
const RUN = randomBytes(3).toString('hex');
const BASE = `http://127.0.0.1:${PORT}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const step = (s) => console.log(`  · ${s}`);

/* ── the stand-in AI ─────────────────────────────────────────────────────── */

const started = { at: 0 };
const modelDown = () => {
  if (!Number.isFinite(OUT_FROM)) return false;
  const s = (Date.now() - started.at) / 1000;
  return s >= OUT_FROM && s < OUT_TO;
};
const calls = { analyze: 0, write: 0, refused: 0 };
const think = async () => {
  await sleep(MODEL_MS * (0.5 + Math.random()));
  if (modelDown()) {
    calls.refused++;
    throw Object.assign(new Error('503 the stand-in model is down (rush --outage)'), { status: 503 });
  }
};
const usage = { inputTokens: 900, outputTokens: 60 };
const standInAnalyzer = {
  async analyze({ candidates, state }) {
    calls.analyze++;
    await think();
    const top = candidates[0];
    return {
      analysis: {
        language: { detected: 'en', replyIn: 'en' },
        intent: {
          primary: 'inquiry',
          productCandidate: top ? { productId: top.productId, confidence: 0.9, confirmedByClient: false, matchMethod: 'text' } : null,
          quantityMentioned: null, nextLogicalQuestion: null, missingFields: [],
        },
        recommendedPhase: state.phase ?? 'clarification',
      },
      promptVersion: 'rush@1', modelId: 'stand-in', usage,
    };
  },
};
const standInWriter = {
  async write() {
    calls.write++;
    await think();
    return { reply: 'Thanks for writing to us! Happy to help. Which product are you looking at?', promptVersion: 'rush@1', modelId: 'stand-in', usage };
  },
};
const standInVision = { async describe() { return { searchText: 'serum', attributes: [], promptVersion: 'rush@1', modelId: 'stand-in', usage }; } };

/* ── what customers write ────────────────────────────────────────────────── */

const ASKS = [
  'Hi! Is the vitamin C serum still available?',
  'Do you ship to Spain?',
  'How much is the hydrating cream?',
  'Hello, which cleanser is best for oily skin?',
  'Can I pay when it arrives?',
  'Is the lip oil vegan?',
  'Do you have the rose toner in a bigger size?',
  'How long does delivery take?',
];

/* ── setup ───────────────────────────────────────────────────────────────── */

const admin = new pg.Client({ connectionString: ADMIN_URL });

async function setup() {
  if (!flag('no-build')) {
    step('building');
    if (spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'ignore' }).status !== 0) { console.error('build failed'); process.exit(1); }
  }
  await admin.connect();
  // The shops are test data (tests/shops), so they are rendered with tsx, as every seed is; the app's build has none.
  const namespaces = Array.from({ length: SHOPS }, (_, i) => `${RUN}${i.toString(16).padStart(2, '0')}`.slice(0, 8).padEnd(8, '0'));
  const seeds = JSON.parse(execFileSync('npx', ['-y', 'tsx', '-e', `
    import { beautySeedSql, beautyBusinessId } from '${ROOT}/tests/shops/beauty.ts';
    console.log(JSON.stringify(${JSON.stringify(namespaces)}.map((ns) => ({ ns, bid: beautyBusinessId(ns), sql: beautySeedSql(ns) }))));
  `], { encoding: 'utf8', cwd: ROOT, maxBuffer: 1024 * 1024 * 1024 }));
  const { whatsappSimulator } = await import('../dist/channels/whatsapp/simulator.js');

  step(`seeding ${SHOPS} shops (a copy of the beauty demo each)`);
  const shops = [];
  for (let i = 0; i < SHOPS; i++) {
    const { ns, bid, sql } = seeds[i];
    await admin.query(sql);
    const sim = whatsappSimulator([], { tag: ns });
    await admin.query(`update channel_credentials set external_ref = $2 where business_id = $1 and channel = 'whatsapp'`, [bid, sim.phoneNumberId]);
    await admin.query(`update channels set status = 'connected', activated_at = now(), pilot_mode = false where business_id = $1 and kind = 'whatsapp'`, [bid]);
    // A customer's three quick lines are one message after 6 s in production; a rush of one-line messages waits less.
    await admin.query(`update businesses set batch_debounce_ms = 500, batch_max_window_ms = 1500 where id = $1`, [bid]);
    shops.push({ ns, bid, sim });
  }

  step(`booting the app on the production composition (port ${PORT})`);
  delete process.env.NODE_ENV;
  process.env.PILOT_BUSINESS_ID = shops[0].bid;
  process.env.OWNER_ACCESS_CODE = `rush-${RUN}`;
  const { buildProduction } = await import('../dist/main.js');
  const sender = shops[0].sim;          // one adapter sends for every shop; its log is what left
  const prod = await buildProduction({
    provider: 'meta', DATABASE_URL: APP_URL,
    ANTHROPIC_API_KEY: 'rush-key-not-real-shape-ok-000000',
    META_WHATSAPP_ACCESS_TOKEN: 'rush-token-not-real', META_WHATSAPP_PHONE_NUMBER_ID: '123456789012345',
    META_WHATSAPP_BUSINESS_ACCOUNT_ID: '987654321098765', META_APP_SECRET: 'rush-app-secret-not-real',
    META_GRAPH_API_VERSION: 'v23.0', WEBHOOK_VERIFY_TOKEN: 'rush-verify-token', CREDENTIAL_KEY: 'c'.repeat(64), PORT,
  }, {
    adapter: sender.adapter, logger: false,
    autonomyReleased: () => true,
    models: { analyzer: standInAnalyzer, replyWriter: standInWriter, vision: standInVision },
  });
  await prod.app.listen({ port: PORT, host: '127.0.0.1' });
  return { prod, shops, sender };
}

/* ── the run ─────────────────────────────────────────────────────────────── */

const hook = (w) => fetch(`${BASE}/webhook/whatsapp`, { method: 'POST', body: w.rawBody, headers: { 'content-type': 'application/json', ...w.headers } });

async function main() {
  console.log(`\nrush · ${SHOPS} shops · ${CUSTOMERS} customers over ${MINUTES} min · stand-in AI ${MODEL_MS} ms ±50 %${Number.isFinite(OUT_FROM) ? ` · model down ${OUT_FROM}-${OUT_TO} s` : ''}\n`);
  const { prod, shops, sender } = await setup();

  // The provider's other half: a delivery receipt for everything that leaves.
  const receipted = new Set();
  const receipts = setInterval(async () => {
    for (const id of sender.sentIds) {
      if (receipted.has(id)) continue;
      receipted.add(id);
      try { await hook(sender.status(id, 'delivered')); } catch { /* closing */ }
    }
  }, 500);

  const block = String(100_000 + (parseInt(RUN, 16) % 800_000));
  const plan = Array.from({ length: CUSTOMERS }, (_, i) => ({
    i, shop: shops[i % SHOPS], from: `77${block}${String(i).padStart(5, '0')}`,
    at: Math.random() * MINUTES * 60_000, text: ASKS[i % ASKS.length],
  })).sort((a, b) => a.at - b.at);

  step(`customers writing (${CUSTOMERS} messages over ${MINUTES} min)`);
  started.at = Date.now();
  // The long run's question: does anything grow that should not? The process's memory, every 30 s.
  const memory = [];
  const sampleMemory = () => memory.push({ s: Math.round((Date.now() - started.at) / 1000), rssMb: Math.round(process.memoryUsage().rss / 1e6), heapMb: Math.round(process.memoryUsage().heapUsed / 1e6) });
  sampleMemory();
  const memTimer = setInterval(sampleMemory, 30_000);
  const sent = [];
  let refusedHooks = 0;
  await Promise.all(plan.map(async (p) => {
    await sleep(p.at);
    const w = p.shop.sim.inboundText({ from: p.from, text: p.text, name: `Customer ${p.i}` });
    const wamid = w.payload.entry[0].changes[0].value.messages[0].id;
    const t0 = Date.now();
    const res = await hook(w).catch(() => null);
    if (!res || res.status !== 200) refusedHooks++;
    sent.push({ i: p.i, shop: p.shop.ns, wamid, t0, hookMs: Date.now() - t0, status: res?.status ?? 0 });
  }));
  const lastAt = Date.now();
  step(`all ${CUSTOMERS} in (${refusedHooks} webhooks refused); waiting up to ${GRACE_S} s for the last answers`);

  const ids = sent.map((s) => s.wamid);
  const answered = async () => (await admin.query(
    `select t.message_id as external_id, t.created_at, t.answer_path from turns t where t.message_id = any($1)`, [ids])).rows;
  let rows = [];
  for (;;) {
    rows = await answered();
    if (rows.length >= ids.length || Date.now() - lastAt > GRACE_S * 1000) break;
    await sleep(2000);
  }
  clearInterval(receipts);
  clearInterval(memTimer);
  sampleMemory();

  const byId = new Map(rows.map((r) => [r.external_id, r]));
  const out = sent.map((s) => {
    const r = byId.get(s.wamid);
    return { ...s, answeredMs: r ? new Date(r.created_at).getTime() - s.t0 : null, path: r?.answer_path ?? null };
  });
  const times = out.filter((o) => o.answeredMs !== null).map((o) => o.answeredMs);
  const paths = {};
  for (const o of out) paths[o.path ?? 'unanswered'] = (paths[o.path ?? 'unanswered'] ?? 0) + 1;
  const hooks = out.map((o) => o.hookMs);
  const summary = {
    shops: SHOPS, customers: CUSTOMERS, minutes: MINUTES, modelMs: MODEL_MS,
    outage: Number.isFinite(OUT_FROM) ? `${OUT_FROM}-${OUT_TO}s` : null,
    webhook: { refused: refusedHooks, p50: pct(hooks, 0.5), p95: pct(hooks, 0.95), max: Math.max(...hooks) },
    answered: times.length, unanswered: CUSTOMERS - times.length,
    replyMs: { p50: pct(times, 0.5), p95: pct(times, 0.95), p99: pct(times, 0.99), max: times.length ? Math.max(...times) : null },
    paths, modelCalls: calls, providerSends: sender.sentIds.length,
    memory: { first: memory[0], peak: memory.reduce((a, m) => (m.rssMb > a.rssMb ? m : a), memory[0]), last: memory.at(-1), samples: memory },
    wallSeconds: Math.round((Date.now() - started.at) / 1000),
  };
  await mkdir(path.join(ROOT, 'rush'), { recursive: true });
  const file = path.join(ROOT, 'rush', `${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  await writeFile(file, JSON.stringify({ summary, messages: out }, null, 1));

  const s = (ms) => ms === null ? '—' : `${(ms / 1000).toFixed(1)} s`;
  console.log(`
  webhooks     ${CUSTOMERS - refusedHooks}/${CUSTOMERS} accepted · p50 ${summary.webhook.p50} ms · p95 ${summary.webhook.p95} ms
  answered     ${times.length}/${CUSTOMERS} · reply p50 ${s(summary.replyMs.p50)} · p95 ${s(summary.replyMs.p95)} · max ${s(summary.replyMs.max)}
  how          ${Object.entries(paths).map(([k, v]) => `${k} ${v}`).join(' · ')}
  model        ${calls.analyze} reads · ${calls.write} replies written · ${calls.refused} refused
  sent         ${sender.sentIds.length} messages reached the (simulated) provider
  memory       ${summary.memory.first.rssMb} MB at the start · peak ${summary.memory.peak.rssMb} MB · ${summary.memory.last.rssMb} MB at the end (heap ${summary.memory.first.heapMb} → ${summary.memory.last.heapMb} MB)
  file         ${path.relative(ROOT, file)}
`);
  await prod.close().catch(() => {});
  await admin.end();
  process.exit(summary.unanswered === 0 && refusedHooks === 0 ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(2); });
