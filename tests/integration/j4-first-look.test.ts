import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import { seedRunTenant, flashSaid } from './tenant.js';
import { FakeAnalyzer } from '../pipeline/fakes.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import type { ReplyWriter } from '../../src/llm/ports.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * JURY FIX J4 (0264) — the free first look. Pasted customer messages (and products) go through the real turn —
 * retriever, analyser, writer, guards — inside one transaction that is rolled back: the page shows a draft for each,
 * nothing is kept but the ledger, and the "Would you send this?" answers are kept with no text at all.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `dd2a0000-0000-4000-8000-${RUN}0001`;
const ASSISTANT = `dd2a0000-0000-4000-8002-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const REPLY = 'Yes, the rose lip oil is in stock.';

const bidOf = async (raw: string) => {
  const { parseBusinessId } = await import('../../src/core/types/ids.js');
  const b = parseBusinessId(raw); if (!b.ok) throw new Error('fixture'); return b.value;
};
const reads = (over: Partial<Analysis> = {}): Analysis => ({
  language: { detected: 'en', replyIn: 'en' },
  intent: { primary: 'product_question', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'commercial_discussion', wantsPerson: false, wantsDeletion: false, ...over,
} as Analysis);
class Writer implements ReplyWriter {
  calls = 0;
  async write() {
    this.calls++;
    return { reply: REPLY, promptVersion: 'echo@1', modelId: 'fake-model', usage: { inputTokens: 300, outputTokens: 60 } };
  }
}
const form = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

d('J4 · the free first look (requires DATABASE_URL)', { timeout: 120_000 }, () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let owner = '';
  const analyzer = new FakeAnalyzer();
  const writer = new Writer();
  // 2026-12-11 — how many analyses are in flight at once: the look answers its messages together, not in a row.
  let inFlight = 0; let peak = 0;
  const slowAnalyzer = { analyze: async (input: Parameters<FakeAnalyzer['analyze']>[0]) => {
    inFlight++; peak = Math.max(peak, inFlight);
    try { await new Promise((r) => setTimeout(r, 150)); return await analyzer.analyze(input); } finally { inFlight--; }
  } };
  const login = async (code: string) => {
    const res = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`, headers: FORM });
    return String(res.headers['set-cookie']).split(';')[0]!;
  };
  const q = async <T>(fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, await bidOf(BIZ), fn);
  };
  const kept = () => q((tx) => sql<{ conversations: number; turns: number; drafts: number; products: number; rules: number; calls: number; verdicts: number }>`
    select (select count(*)::int from conversations where business_id = ${BIZ}::uuid) as conversations,
           (select count(*)::int from turns where business_id = ${BIZ}::uuid) as turns,
           (select count(*)::int from drafts where business_id = ${BIZ}::uuid) as drafts,
           (select count(*)::int from products where business_id = ${BIZ}::uuid) as products,
           (select count(*)::int from pricing_policy where business_id = ${BIZ}::uuid) as rules,
           (select coalesce(sum(llm_calls), 0)::int from usage_ledger where business_id = ${BIZ}::uuid) as calls,
           (select count(*)::int from first_look_verdicts where business_id = ${BIZ}::uuid) as verdicts`.execute(tx).then((r) => r.rows[0]!));
  const look = (o: Record<string, string>) => app.inject({ method: 'POST', url: '/app/assistant/first-look', payload: form(o), headers: { cookie: owner, ...FORM } });
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { firstLook } = await import('../../src/pipeline/firstLook.js');
    db = createDb(DATABASE_URL!);
    await withTenantTx(db, await bidOf(BIZ), async (tx) => {
      await sql`insert into businesses (id, name, owner_locale, kind, country, currency, timezone) values (${BIZ}, 'Look Test Co', 'en', 'brand', 'US', 'USD', 'America/New_York') on conflict (id) do nothing`.execute(tx);
      await sql`insert into assistants (id, business_id, name, role, is_default) values (${ASSISTANT}, ${BIZ}, 'Lily', 'sales', true)`.execute(tx);
    });
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: { level: 'error' } });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: `look-${RUN}`, sessionSecret: SECRET, factsTtlMs: 0,
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
      firstLook: (b: string, input: { messages: string; products: string }) => firstLook({ db, businessId: b as never, models: { analyzer: slowAnalyzer, replyWriter: writer }, publicBaseUrl: null }, input),
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    owner = await login(`look-${RUN}`);
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('the page: two boxes and one button, nothing drafted yet', async () => {
    const res = await app.inject({ method: 'GET', url: '/app/assistant/first-look', headers: { cookie: owner } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(esc(t('en', 'j4.title')));
    expect(res.body).toContain('name="messages"');
    expect(res.body).toContain('name="products"');
    expect(res.body).not.toContain(esc(t('en', 'j4.verdict.ask')));
  });

  it('drafts for each pasted message, from the pasted products — and nothing is kept but the ledger', async () => {
    analyzer.next = reads();
    const before = await kept();
    const res = await look({ messages: 'Hi! Do you have the rose lip oil?\n\nHow much is the vanilla body butter', products: 'Rose lip oil $18\nVanilla body butter $24' });
    expect(res.statusCode).toBe(200);
    expect(res.body.split(esc(t('en', 'j4.wrote'))).length - 1, 'one draft a message').toBe(2);
    expect(res.body).toContain('<bdi>Hi! Do you have the rose lip oil?</bdi>');
    // The fake analyser names no product (the pasted ones get their ids inside the rolled-back transaction), so the
    // turn answers with its stand-in; a draft per message is what is checked here. A real model: the live check.
    expect(res.body.split('<blockquote class="ak-reply">').length - 1, 'a draft each').toBe(2);
    expect(res.body).toContain(esc(t('en', 'j4.productsUsed', { n: 2 })));
    expect(res.body).toContain('name="v0"');
    expect(res.body).toContain('name="v1"');
    const after = await kept();
    expect({ ...after, calls: 0 }, 'no conversation, turn, draft, product or price rule kept').toEqual({ ...before, calls: 0 });
    expect(after.calls).toBeGreaterThan(before.calls);
  });

  it('five messages are answered at once, and still nothing is kept but the ledger', async () => {
    analyzer.next = reads();
    peak = 0;
    const before = await kept();
    const res = await look({ messages: ['Hi there', 'Do you ship to Spain?', 'Is it vegan?', 'How much is it?', 'Thanks!'].join('\n\n'), products: '' });
    expect(res.statusCode).toBe(200);
    expect(res.body.split(esc(t('en', 'j4.wrote'))).length - 1, 'one draft a message').toBe(5);
    expect(peak, 'the analyses overlapped').toBeGreaterThan(1);
    const after = await kept();
    expect({ ...after, calls: 0 }).toEqual({ ...before, calls: 0 });
  });

  it('refusals: none pasted, or more than five', async () => {
    expect((await look({ messages: '   ', products: '' })).body).toContain(esc(t('en', 'j4.refused.empty')));
    expect((await look({ messages: ['a', 'b', 'c', 'd', 'e', 'f'].join('\n\n'), products: '' })).body).toContain(esc(t('en', 'j4.refused.long', { n: 5 })));
  });

  it('"Would you send this?": the answers are kept with no text, and the page counts them', async () => {
    const res = await app.inject({ method: 'POST', url: '/app/assistant/first-look/verdicts', headers: { cookie: owner, ...FORM },
      payload: form({ n: '3', v0: 'as_is', h0: '0', p0: 'composed', v1: 'rewrite', h1: '1', p1: 'handoff', v2: 'nonsense', h2: '0', p2: 'x' }) });
    expect(flashSaid(res, SECRET)).toBe(t('en', 'j4.flash.saved'));
    const rows = await q((tx) => sql<Record<string, unknown>>`select verdict, handed, path from first_look_verdicts where business_id = ${BIZ}::uuid order by id`.execute(tx).then((r) => r.rows));
    expect(rows).toEqual([{ verdict: 'as_is', handed: false, path: 'composed' }, { verdict: 'rewrite', handed: true, path: 'handoff' }]);
    const page = await app.inject({ method: 'GET', url: '/app/assistant/first-look', headers: { cookie: owner } });
    expect(page.body).toContain(esc(t('en', 'j4.tally', { asIs: '1', small: '0', rewrite: '1' })).slice(0, 30));
    const none = await app.inject({ method: 'POST', url: '/app/assistant/first-look/verdicts', headers: { cookie: owner, ...FORM }, payload: form({ n: '2' }) });
    expect(flashSaid(none, SECRET)).toBe(t('en', 'j4.flash.none'));
  });
});
