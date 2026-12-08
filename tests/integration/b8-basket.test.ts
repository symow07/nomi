import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { FakeAnalyzer, FakeReplyWriter } from '../pipeline/fakes.js';
import type { Analysis } from '../../src/core/conversation/decide.js';

/**
 * Jury fix B8 (AGENT-30, AGENT-M12) — a customer who asks for two products in one message gets them priced as one
 * order: each line by the one quote engine, the total their sum, handed to the writer together, and the reply waits
 * for the owner with its own reason. A total the reply makes up is refused by the numeral guard.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `dd2b8000-0000-4000-8000-${RUN}0001`;
const LIP = `dd2b8000-0000-4000-8001-${RUN}0001`;
const BLUSH = `dd2b8000-0000-4000-8001-${RUN}0002`;

d('B8 · several products priced as one order (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let bid: import('../../src/core/types/ids.js').BusinessId;
  let conv = '';
  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, bid, fn);
  };
  const analysis = (orderLines: Analysis['orderLines']): Analysis => ({
    language: { detected: 'en', replyIn: 'en' },
    intent: {
      primary: 'inquiry',
      productCandidate: { productId: LIP as never, confidence: 0.9, confirmedByClient: false, matchMethod: 'text' },
      quantityMentioned: { value: 2, unit: 'item' }, nextLogicalQuestion: null, missingFields: [],
    },
    recommendedPhase: 'commercial_discussion',
    ...(orderLines ? { orderLines } : {}),
  });
  /** One real turn, computed and rolled back: what the writer was handed and what the turn decided. */
  const turn = async (a: Analysis, reply: string) => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const { hybridRetriever } = await import('../../src/retrieval/hybrid.js');
    const { computeTurn } = await import('../../src/pipeline/turn.js');
    const analyzer = new FakeAnalyzer();
    analyzer.next = a;
    const writer = new FakeReplyWriter();
    writer.replies = [reply];
    const req = { conversationId: conv as never, messageId: `b8-${randomUUID()}`, text: 'How much for 2 rose lipsticks and 1 blush?' };
    const r = await tx((t) => computeTurn({ tenant: tenantRepos(t, bid), retriever: hybridRetriever(t, bid), analyzer, replyWriter: writer, now: () => new Date() }, req));
    return { r, written: writer.inputs.at(-1) };
  };

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { tenantRepos } = await import('../../src/db/repos.js');
    db = createDb(DATABASE_URL!);
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    bid = b.value;
    await tx(async (t) => {
      await sql`insert into businesses (id, name, engine, kind) values (${BIZ}, 'Basket Beauty', 'service', 'brand') on conflict (id) do nothing`.execute(t);
      for (const [id, name, price] of [[LIP, 'Rose lipstick', '12.50'], [BLUSH, 'Peach blush', '18']] as const) {
        await sql`insert into products (id, business_id, sku, name, unit, moq, is_active)
                  values (${id}, ${BIZ}, ${'B8-' + id.slice(-4) + RUN}, ${name}, 'item', null, true)`.execute(t);
        await sql`insert into price_tiers (product_id, min_qty, max_qty, unit_price_usd, currency) values (${id}, 1, null, ${price}, 'USD')`.execute(t);
        await sql`insert into product_aliases (product_id, alias, language) values (${id}, ${name.split(' ')[1]!}, 'en')`.execute(t);
      }
      const client = (await sql<{ id: string }>`insert into clients (business_id, phone, display_name)
        values (${BIZ}, ${`+97153${RUN}`}, 'Mina') returning id::text as id`.execute(t)).rows[0]!.id;
      conv = (await tenantRepos(t, bid).conversations.create(client as never, 'whatsapp')).conversationId;
    });
  }, 60_000);
  afterAll(async () => { await db?.destroy(); });

  it('two products asked together: the writer gets both lines and their sum, and the reply waits with its reason', async () => {
    const { r, written } = await turn(analysis([{ productId: LIP as never, quantity: 2 }, { productId: BLUSH as never, quantity: 1 }]),
      '2 Rose lipsticks at $12.50 ($25) and 1 Peach blush at $18: $43 in all.');
    expect(written?.basket).toEqual({ lines: [
      { product: 'Rose lipstick', quantity: 2, unit_price: '12.5', line_total: '25' },
      { product: 'Peach blush', quantity: 1, unit_price: '18', line_total: '18' }], total: '43', currency: 'USD' });
    expect(r.reply).toContain('$43');
    expect(r.hold).toBe('several_products');
  });

  it('a total the reply makes up does not reach the customer', async () => {
    const { r } = await turn(analysis([{ productId: LIP as never, quantity: 2 }, { productId: BLUSH as never, quantity: 1 }]),
      '2 Rose lipsticks and 1 Peach blush: $40 in all.');
    expect(r.reply ?? '').not.toContain('$40');
  });

  it('one product: no basket, no basket section, no basket hold', async () => {
    const { r, written } = await turn(analysis([{ productId: LIP as never, quantity: 2 }]), 'Two Rose lipsticks are $25.');
    expect(written?.basket).toBeUndefined();
    expect(r.hold).not.toBe('several_products');
  });
});
