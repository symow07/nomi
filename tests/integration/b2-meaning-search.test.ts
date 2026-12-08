import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { FakeAnalyzer, FakeReplyWriter } from '../pipeline/fakes.js';
import type { EmbeddingProvider } from '../../src/llm/embed.js';
import { noteCall } from '../../src/llm/meter.js';

/**
 * Jury fix B2 (0268) — A PRODUCT AND A TAUGHT FACT ARE FOUND BY WHAT THEY MEAN, against Postgres.
 *
 * The provider is faked with a small vocabulary of meanings (lipstick in four languages is one meaning, delivery in
 * three another): the real provider's answers are checked by tools/check-meaning-search.mjs on the owner's Mac. Here:
 * the sweep makes, keeps and re-makes meanings and puts them on the ledger; the search finds a product named in
 * another language, after the names and never in a "which one?"; a taught fact found by meaning informs and never
 * answers alone; a workspace with nothing to compare pays for nothing; a provider that fails leaves names alone.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `b2b20000-0000-4000-8000-${RUN}0001`;
const BARE = `b2b20000-0000-4000-8000-${RUN}0002`;   // a workspace with no meanings at all
const LIPSTICK = `b2b20000-0000-4000-8000-${RUN}0011`;
const SERUM = `b2b20000-0000-4000-8000-${RUN}0012`;

// The fake's meanings: each concept one dimension. A text means the concepts its words name.
const CONCEPTS: readonly RegExp[] = [
  /lipstick|rouges? à lèvres|pintalabios|口红|أحمر شفاه/i,
  /serum|sérum|精华/i,
  /shipping|deliver|livr|envío|enví|配送/i,
  /refund|rembours|reembolso/i,
];
const meaningOf = (text: string): number[] => {
  const v = new Array(1024).fill(0) as number[];
  CONCEPTS.forEach((c, i) => { if (c.test(text)) v[i] = 1; });
  v[100] = 0.2; // a little of "everything else", so no text is the zero vector
  const n = Math.sqrt(v.reduce((s, x) => s + x * x, 0));
  return v.map((x) => x / n);
};
class FakeMeanings implements EmbeddingProvider {
  calls = 0;
  texts: string[] = [];
  failing = false;
  async embedMany(texts: readonly string[]) {
    if (this.failing) return null;
    this.calls++;
    this.texts.push(...texts);
    // As the real adapter does (src/llm/embed.ts): each call is noted for the ledger's split.
    noteCall('search', 'text-embedding-3-large', { inputTokens: texts.length * 10, outputTokens: 0 });
    return { vectors: texts.map(meaningOf), inputTokens: texts.length * 10 };
  }
}

d('B2 · found by meaning (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let db: import('../../src/db/client.js').Db;
  const fake = new FakeMeanings();

  const as = async <T>(biz: string, fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(biz); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const bid = async (biz: string) => {
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(biz); if (!b.ok) throw new Error('fixture');
    return b.value;
  };
  const search = async (biz: string, text: string, provider: EmbeddingProvider = fake) => {
    const { hybridRetriever } = await import('../../src/retrieval/hybrid.js');
    const b = await bid(biz);
    return as(biz, async (t) => {
      const r = hybridRetriever(t, b, provider);
      const found = await r.byText(text, 20);
      return { found, spent: r.spent!() };
    });
  };
  const newConversation = (biz: string) => as(biz, async (t) => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const client = (await sql<{ id: string }>`
      insert into clients (business_id, phone, display_name) values (${biz}, ${`+33612${RUN.replace(/\D/g, '1').slice(0, 4)}${Math.floor(Math.random() * 900 + 100)}`}, 'Léa')
      returning id::text as id`.execute(t)).rows[0]!.id;
    return (await tenantRepos(t, await bid(biz)).conversations.create(client as never, 'whatsapp')).conversationId;
  });

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    for (const [id, name] of [[BIZ, 'Maison Rose'], [BARE, 'Plain Shop']] as const) {
      await as(id, async (t) => {
        await sql`insert into businesses (id, name, engine) values (${id}, ${name}, 'service') on conflict (id) do nothing`.execute(t);
        await sql`insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct)
                  values (${id}, null, 1.00, 'EUR', 10, 7)`.execute(t);
      });
    }
    await as(BIZ, async (t) => {
      for (const [id, sku, name, cat] of [[LIPSTICK, `LIP-${RUN}`, 'Velvet Matte Lipstick', 'lipstick'], [SERUM, `SER-${RUN}`, 'Glow Serum', 'face care']] as const) {
        await sql`insert into products (id, business_id, sku, name, category, unit, moq, price_usd_per_unit, currency, is_active)
                  values (${id}, ${BIZ}, ${sku}, ${name}, ${cat}, 'pcs', null, 18.00, 'EUR', true)`.execute(t);
        await sql`insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values (${id}, 1, 18.00, 'EUR')`.execute(t);
        await sql`insert into product_aliases (product_id, alias) values (${id}, ${name})`.execute(t);
      }
      await sql`insert into product_knowledge (business_id, product_id, kind, label, content, source)
                values (${BIZ}, null, 'faq', 'Shipping', 'We ship to all of France in 2 to 4 days.', 'owner_confirmed')`.execute(t);
    });
    await as(BARE, async (t) => {
      await sql`insert into products (business_id, sku, name, unit, price_usd_per_unit, currency, is_active)
                values (${BARE}, ${`BARE-${RUN}`}, 'Plain mug', 'pcs', 5.00, 'EUR', true)`.execute(t);
      await sql`insert into product_aliases (product_id, alias) select id, name from products where business_id = ${BARE}`.execute(t);
    });
  }, 60_000);

  afterAll(async () => { await db?.destroy(); });

  it('the sweep makes every meaning once, on the ledger as "search", and leaves the product unchanged', async () => {
    const { refreshWorkspace } = await import('../../src/retrieval/meanings.js');
    const before = await as(BIZ, (t) => sql<{ u: Date }>`select updated_at as u from products where id = ${LIPSTICK}::uuid`.execute(t).then((r) => r.rows[0]!.u));
    const made = await refreshWorkspace(db, await bid(BIZ), fake);
    expect(made).toBe(3); // two products, one fact
    expect(fake.calls).toBe(1); // one call, a hundred to a call
    const rows = await as(BIZ, (t) => sql<{ n: number }>`
      select (select count(*) from products where business_id = ${BIZ} and meaning is not null)::int
           + (select count(*) from product_knowledge where business_id = ${BIZ} and meaning is not null)::int as n`.execute(t));
    expect(rows.rows[0]!.n).toBe(3);
    const after = await as(BIZ, (t) => sql<{ u: Date }>`select updated_at as u from products where id = ${LIPSTICK}::uuid`.execute(t).then((r) => r.rows[0]!.u));
    expect(after.getTime()).toBe(before.getTime());
    const split = await as(BIZ, (t) => sql<{ kind: string; model: string; calls: number; input_tokens: string }>`
      select kind, model, calls, input_tokens::text from usage_calls where business_id = ${BIZ}`.execute(t).then((r) => r.rows));
    expect(split).toEqual([{ kind: 'search', model: 'text-embedding-3-large', calls: 1, input_tokens: '30' }]);
    const ledger = await as(BIZ, (t) => sql<{ llm_calls: number; turns: number }>`
      select llm_calls, turns from usage_ledger where business_id = ${BIZ}`.execute(t).then((r) => r.rows[0]));
    expect(ledger).toEqual({ llm_calls: 1, turns: 0 });

    // Nothing changed: nothing is made again.
    expect(await refreshWorkspace(db, await bid(BIZ), fake)).toBe(0);
    expect(fake.calls).toBe(1);
  });

  it('a product whose words change is made again; the sweep finds its workspace', async () => {
    const { refreshWorkspace } = await import('../../src/retrieval/meanings.js');
    await as(BIZ, (t) => sql`update products set description = 'A soft matte finish.' where id = ${SERUM}::uuid`.execute(t));
    const due = await sql<{ business_id: string }>`select business_id::text as business_id from meanings_due_workspaces(200)`.execute(db);
    expect(due.rows.map((r) => r.business_id)).toContain(BIZ);
    fake.texts = [];
    expect(await refreshWorkspace(db, await bid(BIZ), fake)).toBe(1);
    expect(fake.texts).toEqual([expect.stringContaining('A soft matte finish.')]);
  });

  it('0270 — a meaning made by the old model (small, 512) is made again by the large one, and never compared meanwhile', async () => {
    const { refreshWorkspace } = await import('../../src/retrieval/meanings.js');
    // As 0268 left it: the old key, 512 numbers. The app's role may not write meaning_of by hand except as the sweep does,
    // so the old state is set as the owner of the schema would find it after 0270.
    const { createDb } = await import('../../src/db/client.js');
    const admin = createDb(MIGRATE_URL!);
    await sql`update products set meaning = array_fill(0.04::real, array[512]),
                meaning_of = md5('text-embedding-3-small:512:' || product_meaning_text(id)) where id = ${LIPSTICK}::uuid`.execute(admin);
    await admin.destroy();
    expect((await search(BIZ, 'vous avez un rouge à lèvres ?')).found).toEqual([]);
    expect(await refreshWorkspace(db, await bid(BIZ), fake)).toBe(1);
    expect((await search(BIZ, 'vous avez un rouge à lèvres ?')).found.map((p) => p.productId)).toEqual([LIPSTICK]);
  });

  it('"rouge à lèvres" finds the Lipstick by meaning, after the names, and never as a close call', async () => {
    const { closeCall } = await import('../../src/core/conversation/whichProduct.js');
    const fr = await search(BIZ, 'Bonjour, vous avez un rouge à lèvres mat ?');
    expect(fr.found.map((p) => [p.productId, p.matchedVia])).toEqual([[LIPSTICK, 'semantic']]);
    expect(closeCall(fr.found, null)).toBeNull();
    expect(fr.spent).toEqual({ calls: 1, inputTokens: 10 });

    for (const words of ['口红多少钱？', 'هل عندكم أحمر شفاه؟', '¿Tienen pintalabios?']) {
      expect((await search(BIZ, words)).found.map((p) => p.productId)).toEqual([LIPSTICK]);
    }
    // Named AND meant: 'both', ahead of anything found by meaning only.
    const both = await search(BIZ, 'velvet matte lipstick please');
    expect(both.found[0]).toMatchObject({ productId: LIPSTICK, matchedVia: 'both' });
  });

  it('without a provider, or when it does not answer, the search runs on names — as before', async () => {
    const { noEmbeddings } = await import('../../src/llm/embed.js');
    expect((await search(BIZ, 'vous avez un rouge à lèvres ?', noEmbeddings)).found).toEqual([]);
    const failing = new FakeMeanings(); failing.failing = true;
    const r = await search(BIZ, 'Glow Serum price?', failing);
    expect(r.found.map((p) => [p.productId, p.matchedVia])).toEqual([[SERUM, 'trigram']]);
    expect(r.spent).toEqual({ calls: 0, inputTokens: 0 });
  });

  it('a workspace with nothing to compare pays for nothing', async () => {
    const lone = new FakeMeanings();
    const r = await search(BARE, 'a mug please', lone);
    expect(lone.calls).toBe(0);
    expect(r.spent).toEqual({ calls: 0, inputTokens: 0 });
    expect(r.found.length).toBe(1); // found by its name, as before
  });

  it('a whole turn: the product meant is a candidate and quoted; the fact meant informs, never answers alone; the meaning is paid once', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const { hybridRetriever } = await import('../../src/retrieval/hybrid.js');
    const { computeTurn } = await import('../../src/pipeline/turn.js');
    const b = await bid(BIZ);
    const conv = await newConversation(BIZ);
    const analyzer = new FakeAnalyzer();
    analyzer.next = {
      language: { detected: 'zh', replyIn: 'zh' },
      intent: {
        primary: 'inquiry',
        productCandidate: { productId: LIPSTICK as never, confidence: 0.9, confirmedByClient: true, matchMethod: 'text' },
        quantityMentioned: { value: 2, unit: 'pcs' }, nextLogicalQuestion: null, missingFields: [],
      },
      recommendedPhase: 'commercial_discussion',
    };
    const writer = new FakeReplyWriter();
    writer.replies = ['两支口红共36欧元，可以配送到上海。'];
    const text = '我要2支口红，能配送到上海吗？';
    const meanings = new FakeMeanings();
    const r = await as(BIZ, (t) => computeTurn({
      tenant: tenantRepos(t, b), retriever: hybridRetriever(t, b, meanings), analyzer, replyWriter: writer, now: () => new Date(),
    }, { conversationId: conv as never, messageId: `b2-${randomUUID()}`, text }));
    expect(analyzer.calls, JSON.stringify({ d: r.decision, a: r.analysis })).toBe(1);
    expect(r.analysis?.intent.productCandidate?.productId).toBe(LIPSTICK);
    expect(r.decision.product?.productId, JSON.stringify(r.decision)).toBe(LIPSTICK);
    // The same text's meaning served the products and the facts: one call.
    expect(meanings.texts.filter((x) => x === text)).toHaveLength(1);
    expect(r.usage.llmCalls).toBe(meanings.calls + 2); // the meanings, the analyser, the writer
    const fact = r.knowledge?.find((k) => k.label === 'Shipping');
    expect(fact).toMatchObject({ via: 'semantic' });
  });

  it('a taught answer found only by meaning is not sent alone', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const b = await bid(BIZ);
    const found = await as(BIZ, async (t) => tenantRepos(t, b).knowledge.retrieve({
      query: 'Vous livrez à Lyon ?', productId: null, k: 6, meaning: meaningOf('Vous livrez à Lyon ?'),
    }));
    expect(found.map((k) => [k.label, k.via])).toEqual([['Shipping', 'semantic']]);
    const byWords = await as(BIZ, async (t) => tenantRepos(t, b).knowledge.retrieve({ query: 'Shipping to France?', productId: null, k: 6 }));
    expect(byWords[0]).toMatchObject({ label: 'Shipping' });
    expect(byWords[0]!.via).toBeUndefined();
  });

  it('the list: a product found by its meaning misses no name and is findable', async () => {
    const { loadProductList } = await import('../../src/api/web/products.js');
    const list = await loadProductList(db, BIZ);
    for (const p of list) expect(p.namesWanted ?? []).toEqual([]);
    expect(list.find((p) => p.id === LIPSTICK)?.status).toBe('learned');
  });
});
