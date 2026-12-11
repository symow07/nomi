import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import pg from 'pg';
import { randomUUID } from 'node:crypto';
import { seedRunTenant } from './tenant.js';

/**
 * Rule 159 (0274) — the vault on real Postgres: the code's copy is written whole and only what changed is rewritten,
 * an entry taken out is retired and never deleted, the app's role reads it and cannot write it but through
 * `know_how_sync`, and each workspace counts its own uses and sees no other's.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const APP_URL = process.env['DATABASE_URL'];
const ADMIN_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd620000-0000-4000-8000-${RUN}0001`;
const OTHER = `dd620000-0000-4000-8000-${RUN}0002`;

d('rule 159 · the vault (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;

  const tx = async <T>(biz: string, fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(biz); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(db, bid.value, fn);
  };
  const used = (biz: string, ids: string[], as: 'guided' | 'said') => tx(biz, async (t) => {
    const { knowHowRepo } = await import('../../src/db/knowHow.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(biz); if (!bid.ok) throw new Error('fixture');
    await knowHowRepo(t, bid.value).used(ids, as);
  });
  const usesOf = (biz: string) => tx(biz, async (t) => (await sql<{ entry_id: string; guided: number; said: number; business_id: string }>`
    select entry_id, guided, said, business_id::text as business_id from know_how_uses order by entry_id`.execute(t)).rows);

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    for (const biz of [BIZ, OTHER]) {
      await tx(biz, (t) => sql`insert into businesses (id, name) values (${biz}, 'Vault Test Co') on conflict (id) do nothing`.execute(t));
    }
  });
  afterAll(async () => {
    // The vault as the code has it, whatever a test below did to it.
    const { syncKnowHow } = await import('../../src/db/knowHow.js');
    await syncKnowHow(db);
    await db?.destroy();
  });

  it('the code\'s vault is written whole; a second start changes nothing', async () => {
    const { syncKnowHow } = await import('../../src/db/knowHow.js');
    const { KNOW_HOW_VAULT } = await import('../../src/core/conversation/knowHowVault.js');
    const { KNOW_HOW_SOURCES } = await import('../../src/core/conversation/knowHowSources.js');
    await syncKnowHow(db);
    expect(await syncKnowHow(db)).toBe(0);
    const rows = (await sql<{ id: string; say: Record<string, string[]> | null; retired_at: Date | null }>`
      select id, say, retired_at from know_how order by position`.execute(db)).rows.filter((r) => r.retired_at === null);
    expect(rows.map((r) => r.id)).toEqual(KNOW_HOW_VAULT.map((e) => e.id));
    expect(rows.find((r) => r.id === 'thanks')!.say!['fr']).toEqual(KNOW_HOW_VAULT.find((e) => e.id === 'thanks')!.say!.fr);
    const sources = (await sql<{ n: number }>`select count(*)::int as n from know_how_sources`.execute(db)).rows[0]!.n;
    expect(sources).toBeGreaterThanOrEqual(KNOW_HOW_SOURCES.length);
  });

  it('a new version is rewritten; an entry taken out is retired, never deleted, and comes back when it returns', async () => {
    const { syncKnowHow } = await import('../../src/db/knowHow.js');
    const { KNOW_HOW_VAULT } = await import('../../src/core/conversation/knowHowVault.js');
    const [first, ...rest] = KNOW_HOW_VAULT;
    const changed = { ...first!, version: first!.version + 1, title: `${first!.title} (v2)` };
    expect(await syncKnowHow(db, [changed, ...rest])).toBe(1);
    expect((await sql<{ title: string }>`select title from know_how where id = ${first!.id}`.execute(db)).rows[0]!.title).toBe(changed.title);
    expect(await syncKnowHow(db, rest)).toBeGreaterThanOrEqual(1);
    const gone = (await sql<{ retired_at: Date | null }>`select retired_at from know_how where id = ${first!.id}`.execute(db)).rows[0]!;
    expect(gone.retired_at).not.toBeNull();
    await syncKnowHow(db);
    const back = (await sql<{ retired_at: Date | null; title: string }>`select retired_at, title from know_how where id = ${first!.id}`.execute(db)).rows[0]!;
    expect(back).toEqual({ retired_at: null, title: first!.title });
  });

  it('each workspace counts its own uses and reads no other\'s', async () => {
    const { syncKnowHow } = await import('../../src/db/knowHow.js');
    await syncKnowHow(db);
    await used(BIZ, ['thanks', 'thanks'], 'said');
    await used(BIZ, ['thanks', 'price-is-too-high'], 'guided');
    await used(OTHER, ['greeting'], 'said');
    expect(await usesOf(BIZ)).toEqual([
      { entry_id: 'price-is-too-high', guided: 1, said: 0, business_id: BIZ },
      { entry_id: 'thanks', guided: 1, said: 1, business_id: BIZ },
    ]);
    expect((await usesOf(OTHER)).map((r) => r.entry_id)).toEqual(['greeting']);
    // An id the vault does not hold is not counted.
    await used(BIZ, ['no-such-entry'], 'said');
    expect(await usesOf(BIZ)).toHaveLength(2);
  });

  const roles = APP_URL && ADMIN_URL ? it : it.skip;
  roles('the app\'s role reads the vault and cannot write it, nor delete a use', async () => {
    const app = new pg.Client({ connectionString: APP_URL }); await app.connect();
    try {
      const refused = async (text: string) => {
        try { await app.query(text); return 'written'; } catch (e) { return (e as { code?: string }).code; }
      };
      expect((await app.query<{ n: number }>('select count(*)::int as n from know_how')).rows[0]!.n).toBeGreaterThan(0);
      expect(await refused(`insert into know_how (id, version, topic, stage, title, principle) values ('forged', 1, 'x', 'x', 'x', 'x')`)).toBe('42501');
      expect(await refused(`update know_how set title = 'forged' where id = 'thanks'`)).toBe('42501');
      expect(await refused(`delete from know_how where id = 'thanks'`)).toBe('42501');
      expect(await refused(`update know_how_sources set title = 'forged'`)).toBe('42501');
      expect(await refused(`delete from know_how_uses`)).toBe('42501');
    } finally { await app.end(); }
  });
});
