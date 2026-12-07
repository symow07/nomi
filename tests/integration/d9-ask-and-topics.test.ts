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
 * JURY FIX D9 — "Ask it as a customer" and the topics that come to the owner, end to end on a real database.
 *   · ASK: the Knowledge page's box puts the question through the real turn (retriever, analyser, writer, guards) for a
 *     customer who does not exist, rolled back: the page shows the reply, the product and the taught fact it was
 *     written from; nothing is kept (no conversation, message, turn, draft, quote, outbound row) and the calls are on
 *     the ledger. A question that hands over says so, with the reason. A model that fails says so. An empty question
 *     is refused at the field with no model asked.
 *   · TOPICS: a topic is a one-step procedure whose step is the hand-off (rule 100): added and removed by the owner,
 *     listed on its own page and not on Procedures, and a message the analyser says starts it is handed over.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `dd290000-0000-4000-8000-${RUN}0001`;
const PRODUCT = `dd290000-0000-4000-8001-${RUN}0001`;
const ASSISTANT = `dd290000-0000-4000-8002-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

const bidOf = async (raw: string) => {
  const { parseBusinessId } = await import('../../src/core/types/ids.js');
  const b = parseBusinessId(raw); if (!b.ok) throw new Error('fixture'); return b.value;
};
const reads = (over: Partial<Analysis> = {}): Analysis => ({
  language: { detected: 'en', replyIn: 'en' },
  intent: { primary: 'product_question', productCandidate: { productId: PRODUCT as never, confidence: 0.95, confirmedByClient: true, matchMethod: 'text' },
    quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'commercial_discussion', wantsPerson: false, wantsDeletion: false, ...over,
} as Analysis);
class Writer implements ReplyWriter {
  calls = 0; fail = false;
  async write() {
    this.calls++;
    if (this.fail) throw new Error('provider refused: billing');
    return { reply: 'Yes, the amber candle is in stock and ships Monday to Friday.', promptVersion: 'echo@1', modelId: 'fake-model', usage: { inputTokens: 300, outputTokens: 60 } };
  }
}

d('D9 · ask it as a customer, and the topics that come to you (requires DATABASE_URL)', { timeout: 120_000 }, () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let owner = ''; let staff = '';
  const analyzer = new FakeAnalyzer();
  const writer = new Writer();
  const login = async (code: string) => {
    const res = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`, headers: FORM });
    return String(res.headers['set-cookie'] ?? '').split(';')[0] ?? '';
  };
  const q = async <T>(fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, await bidOf(BIZ), fn);
  };
  const kept = () => q((tx) => sql<{ conversations: number; messages: number; turns: number; drafts: number; quotes: number; outbound: number; calls: number }>`
    select (select count(*)::int from conversations where business_id = ${BIZ}::uuid) as conversations,
           (select count(*)::int from messages m join conversations c on c.id = m.conversation_id where c.business_id = ${BIZ}::uuid) as messages,
           (select count(*)::int from turns where business_id = ${BIZ}::uuid) as turns,
           (select count(*)::int from drafts where business_id = ${BIZ}::uuid) as drafts,
           (select count(*)::int from quotes where business_id = ${BIZ}::uuid) as quotes,
           (select count(*)::int from outbound_messages where business_id = ${BIZ}::uuid) as outbound,
           (select coalesce(sum(llm_calls), 0)::int from usage_ledger where business_id = ${BIZ}::uuid) as calls`.execute(tx).then((r) => r.rows[0]!));
  const ask = (question: string, cookie = owner) => app.inject({ method: 'POST', url: '/app/assistant/knowledge/ask', payload: `question=${encodeURIComponent(question)}`, headers: { cookie, ...FORM } });
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { addPerson } = await import('../../src/api/web/people.js');
    const { teachKnowledge } = await import('../../src/api/web/knowledge.js');
    const { askAsCustomer } = await import('../../src/pipeline/askAsCustomer.js');
    db = createDb(DATABASE_URL!);
    const bid = await bidOf(BIZ);
    await withTenantTx(db, bid, async (tx) => {
      await sql`insert into businesses (id, name, owner_locale, kind, country, currency, timezone) values (${BIZ}, 'Ask Test Co', 'en', 'brand', 'US', 'USD', 'America/New_York') on conflict (id) do nothing`.execute(tx);
      await sql`insert into products (id, business_id, sku, name, unit, moq, price_usd_per_unit, is_active, currency) values (${PRODUCT}, ${BIZ}, 'C-100', 'Amber candle', 'item', null, 12, true, 'USD')`.execute(tx);
      await sql`insert into price_tiers (product_id, min_qty, unit_price_usd) values (${PRODUCT}, 1, 12)`.execute(tx);
      await sql`insert into product_aliases (product_id, alias, language) values (${PRODUCT}, 'amber candle', 'en')`.execute(tx);
      await sql`insert into assistants (id, business_id, name, role, is_default) values (${ASSISTANT}, ${BIZ}, 'Lily', 'sales', true)`.execute(tx);
    });
    expect((await teachKnowledge(db, BIZ, { productId: PRODUCT, kind: 'usage', label: 'Delivery days', content: 'The amber candle ships Monday to Friday.' })).code).not.toBe('invalid');
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: { level: 'error' } });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: `ask-${RUN}`, sessionSecret: SECRET, factsTtlMs: 0,
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
      askAsCustomer: (b: string, question: string) => askAsCustomer({ db, businessId: b as never, question, models: { analyzer, replyWriter: writer }, publicBaseUrl: null }),
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    owner = await login(`ask-${RUN}`);
    const s = await addPerson(db, BIZ, SECRET, `Staff ${RUN}`, 'team'); if (s.code !== 'added') throw new Error('fixture');
    staff = await login(s.accessCode);
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('the Knowledge page carries the box, and the doors to Procedures, the topics and "Did my change break anything?" as rows', async () => {
    const res = await app.inject({ method: 'GET', url: '/app/assistant/knowledge', headers: { cookie: owner } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('<form method="post" action="/app/assistant/knowledge/ask#ask"');
    expect(res.body).toContain(esc(t('en', 'd9.ask.title')));
    for (const href of ['/app/assistant/knowledge/procedures', '/app/assistant/knowledge/to-you', '/app/assistant/knowledge/checks']) {
      expect(res.body).toMatch(new RegExp(`<a class="srow sr-menu[^"]*" href="${href}"`));
    }
  });

  it('asked: the real turn answers, the page shows the reply and what it was written from, and nothing is kept but the ledger', async () => {
    analyzer.next = reads();
    const before = await kept();
    const res = await ask('Do you deliver the amber candle on Saturdays?');
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('Yes, the amber candle is in stock and ships Monday to Friday.');
    expect(res.body).toContain(`href="/app/assistant/knowledge/products/${PRODUCT}"><bdi>Amber candle</bdi>`);
    expect(res.body).toContain('<bdi>Delivery days</bdi>');
    expect(res.body).toContain('value="Do you deliver the amber candle on Saturdays?"');
    const after = await kept();
    expect({ ...after, calls: 0 }).toEqual({ ...before, calls: 0 });
    expect(after.calls).toBeGreaterThan(before.calls);
  });

  it('staff may ask too (teaching is everyone\'s work)', async () => {
    analyzer.next = reads();
    const res = await ask('Is the amber candle scented?', staff);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('ships Monday to Friday');
  });

  it('a question that hands over says it would come to the owner, and why; no words are shown', async () => {
    analyzer.next = reads({ wantsPerson: true });
    const calls = writer.calls;
    const res = await ask('I want to speak to the manager about my order');
    expect(res.body).toContain(esc(t('en', 'd9.ask.toYou', { why: t('en', 'takeover.reason.human_requested') })));
    expect(writer.calls).toBe(calls);
  });

  it('a model that fails: said plainly, nothing kept', async () => {
    analyzer.next = reads();
    writer.fail = true;
    const before = await kept();
    try {
      const res = await ask('How long does the amber candle burn?');
      expect(res.body).toContain(esc(t('en', 'd9.ask.refused.failed', { name: 'your assistant' })));
    } finally { writer.fail = false; }
    expect({ ...(await kept()), calls: 0 }).toEqual({ ...before, calls: 0 });
  });

  it('an empty question is refused at its field, with no model asked', async () => {
    const calls = analyzer.calls;
    const res = await ask('   ');
    expect(res.body).toContain('id="ask-q-err"');
    expect(res.body).toContain(esc(t('en', 'd9.ask.refused.empty')));
    expect(analyzer.calls).toBe(calls);
  });

  it('topics: the owner adds one; it is a one-step hand-off procedure, listed on its page and not on Procedures; staff cannot add; removing archives it', async () => {
    const add = await app.inject({ method: 'POST', url: '/app/assistant/knowledge/to-you', payload: 'title=Complaints', headers: { cookie: owner, ...FORM } });
    expect(add.statusCode).toBe(302);
    expect(flashSaid(add, SECRET)).toBe(t('en', 'd9.topics.flash.added'));
    const row = await q((tx) => sql<{ id: string; steps: { kind: string }[] }>`select id::text as id, steps from procedures where business_id = ${BIZ}::uuid and title = 'Complaints' and archived_at is null`.execute(tx).then((r) => r.rows[0]!));
    expect(row.steps.map((s) => s.kind)).toEqual(['handoff']);
    const page = await app.inject({ method: 'GET', url: '/app/assistant/knowledge/to-you', headers: { cookie: owner } });
    expect(page.body).toContain('<bdi>Complaints</bdi>');
    const procs = await app.inject({ method: 'GET', url: '/app/assistant/knowledge/procedures', headers: { cookie: owner } });
    expect(procs.body).not.toContain('<bdi>Complaints</bdi>');
    const refused = await app.inject({ method: 'POST', url: '/app/assistant/knowledge/to-you', payload: 'title=Refunds', headers: { cookie: staff, ...FORM } });
    expect(await q((tx) => sql<{ n: number }>`select count(*)::int as n from procedures where business_id = ${BIZ}::uuid and title = 'Refunds'`.execute(tx).then((r) => r.rows[0]!.n))).toBe(0);
    expect(refused.statusCode).not.toBe(200);

    // A message the analyser says starts the topic is handed over before any writer.
    analyzer.next = reads({ procedureStarted: row.id } as Partial<Analysis>);
    const calls = writer.calls;
    const asked = await ask('My candle arrived broken, this is not acceptable');
    expect(asked.body).toContain(esc(t('en', 'takeover.reason.procedure_handoff')));
    expect(writer.calls).toBe(calls);

    const gone = await app.inject({ method: 'POST', url: `/app/assistant/knowledge/to-you/${row.id}/remove`, payload: '', headers: { cookie: owner, ...FORM } });
    expect(flashSaid(gone, SECRET)).toBe(t('en', 'd9.topics.flash.removed'));
    expect(await q((tx) => sql<{ a: string | null }>`select archived_at::text as a from procedures where id = ${row.id}::uuid`.execute(tx).then((r) => r.rows[0]!.a))).not.toBeNull();
  });
});
