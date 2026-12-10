import { brotliCompressSync, gzipSync, constants } from 'node:zlib';
import type { FastifyInstance } from 'fastify';

/**
 * Rule 156 (the owner, 2026-12-09: "the navigation from a page to another should be smoother … it has some delays") —
 * EVERY PAGE TRAVELS SMALL. A page was sent as it was written: 50 to 120 KB of HTML on every move, and 700 KB of
 * stylesheets on the first, over a long road to the owner. Text is sent compressed to a browser that says it reads
 * compression (brotli first, then gzip), with nothing but node:zlib. A file under /assets never changes under its
 * name, so its compressed bytes are made once, at brotli's best, and kept; a page is made fresh each time, so it is
 * compressed quickly. Anything already encoded, a stream, an empty answer or a small one goes as it is.
 */
const TEXT = /^(text\/(html|css|plain|javascript)|application\/(javascript|json|manifest\+json)|image\/svg\+xml)/i;
const SMALL = 1024;
const KEPT_MAX = 256;
const kept = new Map<string, Buffer>();

type Encoding = 'br' | 'gzip';

/** Which encoding the browser asked for, brotli before gzip; none when it named neither (or refused both with q=0). */
export const chooseEncoding = (accept: string | undefined): Encoding | null => {
  const asked = new Map<string, number>();
  for (const part of String(accept ?? '').toLowerCase().split(',')) {
    const [name, ...params] = part.trim().split(';');
    if (!name) continue;
    const q = params.map((p) => /^\s*q=([0-9.]+)\s*$/.exec(p)?.[1]).find((v) => v !== undefined);
    asked.set(name.trim(), q === undefined ? 1 : Number(q));
  }
  const ok = (e: string) => (asked.get(e) ?? asked.get('*') ?? 0) > 0;
  return ok('br') ? 'br' : ok('gzip') ? 'gzip' : null;
};

export const compressBody = (body: Buffer, how: Encoding, best: boolean): Buffer => how === 'br'
  ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: best ? 11 : 5, [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT, [constants.BROTLI_PARAM_SIZE_HINT]: body.length } })
  : gzipSync(body, { level: best ? 9 : 6 });

export function registerCompression(app: FastifyInstance): void {
  app.addHook('onSend', async (req, reply, payload) => {
    if (req.method === 'HEAD' || reply.hasHeader('content-encoding')) return payload;
    if (typeof payload !== 'string' && !Buffer.isBuffer(payload)) return payload;
    const type = String(reply.getHeader('content-type') ?? '');
    if (!TEXT.test(type)) return payload;
    const body = typeof payload === 'string' ? Buffer.from(payload) : payload;
    reply.header('vary', 'accept-encoding');
    if (body.length < SMALL) return payload;
    const how = chooseEncoding(req.headers['accept-encoding'] as string | undefined);
    if (!how) return payload;
    const fixed = req.url.startsWith('/assets/') && /immutable/.test(String(reply.getHeader('cache-control') ?? ''));
    const key = `${how} ${req.url}`;
    let out = fixed ? kept.get(key) : undefined;
    if (!out) {
      out = compressBody(body, how, fixed);
      if (fixed) { if (kept.size >= KEPT_MAX) kept.clear(); kept.set(key, out); }
    }
    reply.header('content-encoding', how);
    reply.header('content-length', out.length);
    return out;
  });
}
