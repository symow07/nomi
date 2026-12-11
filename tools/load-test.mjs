#!/usr/bin/env node
/**
 * THE LOAD TEST (2026-12-11): many owners' pages at once against a running Nomi.
 *
 *   node tools/load-test.mjs --base http://127.0.0.1:8787 --code smoke-code \
 *        --pages /app,/app/inbox --at-once 10,20,50 --seconds 15
 *
 * Signs in through the real login form, then for each level keeps that many
 * page loads in flight for the given seconds and prints requests a second,
 * p50 / p95 / p99 in milliseconds, and the count of anything that was not 200.
 * Exits 1 when any load failed, so a run can stand as a check.
 *
 * Point it at a local or test copy only. It never posts an owner action, but it
 * is load: never aim it at production.
 */
const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]?.startsWith('--') ? 'true' : (all[i + 1] ?? 'true')]);
  return acc;
}, []));
const base = (args.base ?? 'http://127.0.0.1:8787').replace(/\/$/, '');
if (/nomidoes\.com/.test(base)) { console.error('load-test: never against production'); process.exit(2); }
const code = args.code ?? process.env.OWNER_ACCESS_CODE;
const pages = (args.pages ?? '/app,/app/inbox').split(',');
const levels = (args['at-once'] ?? '10,20,50').split(',').map(Number);
const seconds = Number(args.seconds ?? 15);
if (!code) { console.error('load-test: give --code (or OWNER_ACCESS_CODE)'); process.exit(2); }

const login = await fetch(`${base}/login`, {
  method: 'POST', redirect: 'manual',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ code }).toString(),
});
const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0];
if (!cookie) { console.error(`load-test: sign-in failed (${login.status})`); process.exit(2); }

let failed = 0;
for (const path of pages) {
  for (const atOnce of levels) {
    const end = Date.now() + seconds * 1000;
    const took = [];
    let bad = 0;
    const worker = async () => {
      while (Date.now() < end) {
        const t = performance.now();
        try {
          const r = await fetch(base + path, { headers: { cookie, accept: 'text/html' }, redirect: 'manual' });
          await r.arrayBuffer();
          if (r.status !== 200) bad++;
        } catch { bad++; }
        took.push(performance.now() - t);
      }
    };
    await Promise.all(Array.from({ length: atOnce }, worker));
    took.sort((a, b) => a - b);
    const q = (p) => Math.round(took[Math.min(took.length - 1, Math.floor(took.length * p))] ?? 0);
    console.log(`${path.padEnd(24)} at once ${String(atOnce).padStart(3)}  req/s ${String(Math.round(took.length / seconds)).padStart(4)}  p50 ${q(0.5)}  p95 ${q(0.95)}  p99 ${q(0.99)}  not-200 ${bad}`);
    failed += bad;
  }
}
process.exit(failed > 0 ? 1 : 0);
