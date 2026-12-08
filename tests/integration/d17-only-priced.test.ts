import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * Jury fix D17 (SELLER-39) — Going live's products with only a price are ONE line, not a wall of names:
 * "5 products have only a price. Teach the 3 most asked about first:", then those three, each a door to what the
 * assistant knows about it, the most asked about first. With nobody having asked, it does not claim they were.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd17f000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D17 · the products with only a price (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  const ids: Record<string, string> = {};

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const goLive = async () => (await app.inject({ method: 'GET', url: '/app/assistant/go-live', headers: { cookie } })).body;
  const block = (html: string) => /<div class="fgap fgap-d17">[\s\S]*?<\/ul>/.exec(html)?.[0] ?? '';

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale, kind) values (${BIZ}, 'Only Priced', 'en', 'brand')
                on conflict (id) do nothing`.execute(x);
      for (const name of ['Amber oil', 'Birch soap', 'Cedar candle', 'Dune scrub', 'Elm balm']) {
        const r = await sql<{ id: string }>`
          insert into products (business_id, sku, name, unit, price_usd_per_unit, currency, is_active)
          values (${BIZ}, ${`${name.slice(0, 4)}-${RUN}`}, ${name}, 'item', 12, 'USD', true) returning id::text as id`.execute(x);
        ids[name] = r.rows[0]!.id;
        await sql`insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values (${r.rows[0]!.id}::uuid, 1, 12, 'USD')`.execute(x);
      }
      await sql`insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct)
                values (${BIZ}, null, null, 'USD', 0, 0)`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `d17-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0, provider: 'disabled',
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
  });

  afterAll(async () => {
    await app?.close();
    await db?.destroy();
  });

  it('with nobody having asked: one line, three doors, and no claim that they were asked about', async () => {
    const b = block(await goLive());
    expect(b).toContain('5 products have only a price. Nobody has asked about them yet. Start with these:');
    expect(b.match(/<li>/g)).toHaveLength(3);
    expect(b).toContain(`href="/app/assistant/knowledge/products/${ids['Amber oil']}"`);
    expect(b).not.toContain('Elm balm');
  });

  it('the most asked about lead, and the rest of the names are not listed', async () => {
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b0 = parseBusinessId(BIZ); if (!b0.ok) throw new Error('fixture');
    await tx(async (x) => {
      for (const [who, product] of [['a', 'Elm balm'], ['b', 'Elm balm'], ['c', 'Dune scrub']] as const) {
        const c = await ensureConversation(x, b0.value, `ig-d17-${who}-${RUN}`, `Buyer ${who}`, 'instagram');
        await sql`insert into conversation_state (conversation_id, identified_product_id) values (${c.conversationId}::uuid, ${ids[product]!}::uuid)
                  on conflict (conversation_id) do update set identified_product_id = excluded.identified_product_id`.execute(x);
      }
    });
    const b = block(await goLive());
    expect(b).toContain('5 products have only a price. Teach the 3 most asked about first:');
    const order = [...b.matchAll(/knowledge\/products\/([0-9a-f-]+)/g)].map((m) => m[1]);
    expect(order).toEqual([ids['Elm balm'], ids['Dune scrub'], ids['Amber oil']]);
    expect(b).not.toContain('Birch soap');
  });
});
