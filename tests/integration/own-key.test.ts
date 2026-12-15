import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { seedRunTenant } from './tenant.js';

/**
 * Rule 192 (0285) — a workspace's own OpenAI or Anthropic key, over a real database: the key sealed and kept to its
 * workspace, the book every process reads, the failing that starts the 24 hours and the answer that ends them, the
 * owner told once, the own-key plan, and the hand-off reason the database accepts. The client's routing:
 * tests/parity/own-key.test.ts.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const KEY = `sk-proj-${'k'.repeat(36)}${RUN.slice(0, 4).replace(/[^a-z0-9]/g, 'x')}`;

d('rule 192 · a workspace\'s own key (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let BIZ = ''; let OTHER = '';
  const PLAN = `own-${RUN}`.replace(/[^a-z0-9-]/g, 'x');

  const tenant = async <R>(bid: string, fn: (tx: import('../../src/db/client.js').Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(bid); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const bookLine = async (b: string) => {
    const { loadKeyBook } = await import('../../src/db/modelKeys.js');
    return (await loadKeyBook(db)).find((r) => r.businessId === b) ?? null;
  };

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    const { provisionAccount } = await import('../../src/db/accounts.js');
    db = createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    for (const who of ['Own', 'Other'] as const) {
      const r = await provisionAccount(db, {
        factory: `Key ${who} Co ${RUN}`, language: 'en', ownerName: who, email: `key-${who.toLowerCase()}-${RUN}@example.com`,
        passwordHash: 'scrypt$16384$8$1$c2FsdA$aGFzaA', invite: null, inviteRequired: false,
        profile: { kind: 'retail', sells: 'skincare', country: 'AE', website: null, teamSize: '1', channels: [] },
      });
      if (r.code !== 'created') throw new Error(`provision: ${r.code}`);
      if (who === 'Own') BIZ = r.businessId; else OTHER = r.businessId;
    }
  }, 60_000);

  afterAll(async () => {
    await admin?.query('delete from workspace_billing where plan_id = $1', [PLAN]).catch(() => undefined);
    await admin?.query('delete from plans where id = $1', [PLAN]).catch(() => undefined);
    await admin?.end();
    await db?.destroy();
  });

  it('a key is sealed, kept to its workspace, and shown by its last four alone', async () => {
    const { saveOwnKey, ownKeyState } = await import('../../src/db/modelKeys.js');
    const { encryptSecret, decryptSecret } = await import('../../src/security/credentials.js');
    const credential = Buffer.alloc(32, 7);
    const sealed = encryptSecret(KEY, credential);
    await tenant(BIZ, (tx) => saveOwnKey(tx, { businessId: BIZ, provider: 'openai', sealed, last4: KEY.slice(-4), by: 'owner:test' }));
    const state = await tenant(BIZ, (tx) => ownKeyState(tx));
    expect(state).toMatchObject({ provider: 'openai', last4: KEY.slice(-4), failingSince: null, failure: null });
    expect(JSON.stringify(state)).not.toContain(KEY);
    // The other workspace sees nothing of it.
    expect(await tenant(OTHER, (tx) => ownKeyState(tx))).toBeNull();
    expect(await tenant(OTHER, (tx) => sql<{ n: number }>`select count(*)::int as n from model_keys`.execute(tx).then((r) => r.rows[0]!.n))).toBe(0);
    // Stored sealed, never in the clear.
    const raw = (await admin.query('select sealed from model_keys where business_id = $1', [BIZ])).rows[0] as { sealed: string };
    expect(raw.sealed).not.toContain(KEY);
    expect(decryptSecret(raw.sealed, credential).plain).toBe(KEY);
    // Every process's book reads it with no workspace bound.
    expect(await bookLine(BIZ)).toMatchObject({ provider: 'openai', sealed: raw.sealed, failingSince: null, ownKeyPlan: false });
    expect(await bookLine(OTHER)).toBeNull();
  });

  it('the first failure starts the 24 hours, a later one keeps its start; the owner is told once; an answer ends it', async () => {
    const { reportKeyFailed, reportKeyAnswered, claimOwnKeyFailures, ownKeyState } = await import('../../src/db/modelKeys.js');
    await reportKeyFailed(db, BIZ, 'no_credit');
    const first = (await tenant(BIZ, (tx) => ownKeyState(tx)))!.failingSince!;
    await reportKeyFailed(db, BIZ, 'refused');
    const again = (await tenant(BIZ, (tx) => ownKeyState(tx)))!;
    expect(again.failingSince!.getTime()).toBe(first.getTime());
    expect(again.failure).toBe('refused');
    const told = (await claimOwnKeyFailures(db)).filter((k) => k.businessId === BIZ);
    expect(told).toEqual([expect.objectContaining({ provider: 'openai', failure: 'refused' })]);
    expect((await claimOwnKeyFailures(db)).filter((k) => k.businessId === BIZ)).toEqual([]);
    const { ownKeyAlerts } = await import('../../src/pipeline/alarms.js');
    expect((await ownKeyAlerts(db)).filter((j) => j.businessId === BIZ)).toEqual([]);
    expect((await bookLine(BIZ))?.failingSince).not.toBeNull();
    await reportKeyAnswered(db, BIZ);
    expect(await tenant(BIZ, (tx) => ownKeyState(tx))).toMatchObject({ failingSince: null, failure: null });
  });

  it('the own-key plan: offered with a key, chosen only with one, held in the book without one, and the key not removable on it', async () => {
    const { plansOnOffer, plansFor, chooseBilling, ownPlan } = await import('../../src/db/billing.js');
    const { removeOwnKey } = await import('../../src/db/modelKeys.js');
    await admin.query(`insert into plans (id, name, stripe_price_id, amount_minor, currency, period, customers_a_month, set_by, own_key)
      values ($1, 'Own key', $2, 2900, 'usd', 'month', 300, 'test', true)`, [PLAN, `price_${RUN.replace(/[^A-Za-z0-9]/g, 'x')}own`]);
    const offered = await tenant(BIZ, (tx) => plansOnOffer(tx));
    expect(offered.find((p) => p.id === PLAN)?.ownKey).toBe(true);
    expect(plansFor(offered, true).every((p) => p.ownKey)).toBe(true);
    expect(plansFor(offered, false).some((p) => p.id === PLAN)).toBe(false);
    // The other workspace, with no key, cannot choose it.
    await admin.query(`insert into workspace_billing (business_id) values ($1) on conflict do nothing`, [OTHER]);
    expect(await tenant(OTHER, (tx) => chooseBilling(tx, PLAN))).toBe('no_plan');
    // On it with no key: listed in the book as held.
    await admin.query(`insert into workspace_billing (business_id, plan_id) values ($1, $2)
      on conflict (business_id) do update set plan_id = excluded.plan_id`, [OTHER, PLAN]);
    expect(await bookLine(OTHER)).toMatchObject({ sealed: null, ownKeyPlan: true });
    // The workspace with a key, on it: its own plan says so.
    await admin.query(`insert into workspace_billing (business_id, plan_id) values ($1, $2)
      on conflict (business_id) do update set plan_id = excluded.plan_id`, [BIZ, PLAN]);
    expect((await tenant(BIZ, (tx) => ownPlan(tx)))?.ownKey).toBe(true);
    expect(await bookLine(BIZ)).toMatchObject({ ownKeyPlan: true });
    // Removing is the route's refusal while on the plan; the query itself empties the key.
    expect(await tenant(BIZ, (tx) => removeOwnKey(tx, 'owner:test'))).toBe(true);
    expect(await tenant(BIZ, (tx) => removeOwnKey(tx, 'owner:test'))).toBe(false);
    const raw = (await admin.query('select sealed, last4 from model_keys where business_id = $1', [BIZ])).rows[0];
    expect(raw).toEqual({ sealed: null, last4: null });
  });

  it('the database takes the hand-off reason', async () => {
    const r = await admin.query(`select pg_get_constraintdef(oid) as d from pg_constraint where conname = 'conversation_signals_kind_check'`);
    expect(String((r.rows[0] as { d: string }).d)).toContain('own_key_failed');
  });
});
