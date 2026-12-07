import { describe, it, expect, beforeAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant } from './tenant.js';

/**
 * B12 (jury fix, 0256) — "where is my order?" as its own kind of reply, on real rows: the schema takes the kind and
 * the hand-off's reason, the owner's Promises page saves the "stale order" days and refuses a figure that is not one,
 * and the tenant port reads them back.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd012000-0000-4000-8000-${RUN}0001`;

d('B12 · the order_status kind and the stale-order days (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let withTenantTx: typeof import('../../src/db/client.js').withTenantTx;
  let bid: import('../../src/core/types/ids.js').BusinessId;

  beforeAll(async () => {
    await seedRunTenant();
    const client = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    db = client.createDb(DATABASE_URL!);
    withTenantTx = client.withTenantTx;
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    bid = b.value;
    await withTenantTx(db, bid, (tx) => sql`insert into businesses (id, name) values (${BIZ}, 'Stale Days Shop')
      on conflict (id) do nothing`.execute(tx));
  });

  it('a new business answers from a stage up to 7 days old, and the tenant port says so', async () => {
    const { tenantRepos } = await import('../../src/db/repos.js');
    const days = await withTenantTx(db, bid, (tx) => tenantRepos(tx, bid).orderStaleDays());
    expect(days).toBe(7);
  });

  it('the owner can let the kind go alone, and take it back: the schema knows it', async () => {
    const { promoteCapability, revokeCapability } = await import('../../src/pipeline/capability.js');
    expect((await promoteCapability(db, BIZ, 'order_status', 'owner')).ok).toBe(true);
    const mode = await withTenantTx(db, bid, (tx) => sql<{ mode: string }>`
      select mode from autonomy_policy where business_id = ${BIZ} and capability = 'order_status'`.execute(tx));
    expect(mode.rows[0]?.mode).toBe('auto');
    expect((await revokeCapability(db, BIZ, 'order_status', 'owner')).ok).toBe(true);
  });

  it('choosing a level leaves it as it is', async () => {
    const { promoteCapability, chooseAutonomyLevel } = await import('../../src/pipeline/capability.js');
    await promoteCapability(db, BIZ, 'order_status', 'owner');
    await chooseAutonomyLevel(db, BIZ, 'waits', 'owner');
    const mode = await withTenantTx(db, bid, (tx) => sql<{ mode: string }>`
      select mode from autonomy_policy where business_id = ${BIZ} and capability = 'order_status'`.execute(tx));
    expect(mode.rows[0]?.mode).toBe('auto');
  });

  it('the hand-off\'s reason is one the schema takes', async () => {
    const r = await withTenantTx(db, bid, (tx) => sql<{ ok: boolean }>`
      select pg_get_constraintdef(oid) like '%order_status_unknown%' as ok from pg_constraint
       where conname in ('escalation_events_trigger_reason_check', 'conversation_signals_kind_check')`.execute(tx));
    expect(r.rows.map((x) => x.ok)).toEqual([true, true]);
  });

  it('Promises saves the days, and refuses a figure that is not a whole number from 1 to 90', async () => {
    const { submitPromises, loadPromiseForms } = await import('../../src/api/web/howYouSell.js');
    for (const bad of ['0', '91', '2.5', 'soon']) {
      expect(await submitPromises(db, BIZ, { order_stale_days: bad }, 'owner', 'en'), bad).toBe('bad_days');
    }
    expect((await loadPromiseForms(db, BIZ))?.orderStaleDays).toBe(7);
    expect(await submitPromises(db, BIZ, { order_stale_days: '14' }, 'owner', 'en')).toBe('saved');
    expect((await loadPromiseForms(db, BIZ))?.orderStaleDays).toBe(14);
  });
});
