#!/usr/bin/env node
/**
 * THE LOCAL LOAD BALANCER (2026-12-11): what Railway does in front of its replicas, in forty lines, so the split
 * can be shown and measured on one machine.
 *
 *   node tools/balancer.mjs --port 8787 --to 8791,8792,8793
 *
 * Each request goes to the next process in turn (round robin). A process that does not answer is skipped for ten
 * seconds and the request goes to the next one, so stopping one web process during a run loses no page. Local
 * use only: no TLS, no headers added, nothing kept.
 */
import http from 'node:http';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
const port = Number(args.port ?? 8787);
const upstreams = String(args.to ?? '').split(',').map(Number).filter((n) => n > 0);
if (upstreams.length === 0) { console.error('balancer: give --to 8791,8792'); process.exit(2); }

const downUntil = new Map();
let next = 0;
const pick = () => {
  for (let i = 0; i < upstreams.length; i++) {
    const p = upstreams[(next + i) % upstreams.length];
    if ((downUntil.get(p) ?? 0) <= Date.now()) { next = (next + i + 1) % upstreams.length; return p; }
  }
  return null;
};
const served = new Map(upstreams.map((p) => [p, 0]));

const forward = (req, res, body, tried) => {
  const to = pick();
  if (to === null || tried.has(to)) { res.writeHead(502).end('no process answered'); return; }
  tried.add(to);
  const out = http.request({ host: '127.0.0.1', port: to, method: req.method, path: req.url, headers: req.headers }, (up) => {
    served.set(to, (served.get(to) ?? 0) + 1);
    res.writeHead(up.statusCode ?? 502, up.headers);
    up.pipe(res);
  });
  out.on('error', () => { downUntil.set(to, Date.now() + 10_000); forward(req, res, body, tried); });
  out.end(body);
};

http.createServer((req, res) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => forward(req, res, Buffer.concat(chunks), new Set()));
}).listen(port, '127.0.0.1', () => console.log(`balancer on :${port} → ${upstreams.join(', ')}`));

process.on('SIGINT', () => {
  console.log(`served: ${[...served].map(([p, n]) => `:${p} ${n}`).join(', ')}`);
  process.exit(0);
});
