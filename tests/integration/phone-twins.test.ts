import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant, runDigits } from './tenant.js';

/**
 * The same WhatsApp account, written two ways (2026-12-04) — Mexico's old mobile "1", Brazil's ninth digit — through
 * the real rows: a number on the pilot list in the form the owner typed lets the send to WhatsApp's id through; a
 * customer brought in under the typed number is the SAME customer when they write, and from then on carries the id
 * WhatsApp gave; the import's check finds a customer who wrote, by the number as the file has it; a stop recorded
 * under one form holds for the other. Another workspace's row on the twin is never found.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `dd2c0400-0000-4000-8000-${RUN}0001`;
const OTHER = `dd2c0400-0000-4000-8000-${RUN}0002`;
const D7 = runDigits(RUN, 7);
// Mexico: typed 52 + 55 + 8 digits; WhatsApp writes from 521 + the same ten.
const MX_TYPED = `5255${D7}1`, MX_WA = `52155${D7}1`;
const MX2_TYPED = `5233${D7}2`, MX2_WA = `52133${D7}2`;
// Brazil: typed 55 + 11 + 9 + 8 + seven digits; an older account's id lacks the 9.
const BR_TYPED = `55119${'8'}${D7}`, BR_WA = `5511${'8'}${D7}`;
const MX3_TYPED = `5281${D7}3`, MX3_WA = `52181${D7}3`;
type Tx = import('../../src/db/client.js').Tx;

d('phone twins · Mexico and Brazil (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  const bidOf = async (raw: string) => {
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(raw); if (!b.ok) throw new Error('fixture'); return b.value;
  };
  const inBiz = async <T>(raw: string, fn: (tx: Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, await bidOf(raw), fn);
  };

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    for (const [id, name] of [[BIZ, 'Twin Numbers Shop'], [OTHER, 'Another Shop']] as const) {
      await inBiz(id, (tx) => sql`insert into businesses (id, name, kind, country, currency) values (${id}, ${name}, 'brand', 'MX', 'USD')
                                  on conflict (id) do nothing`.execute(tx));
    }
  }, 60_000);
  afterAll(async () => { await db?.destroy(); });

  it('the pilot list: the typed number lets WhatsApp\'s id through, and archiving either form archives it', async () => {
    const { addToAllowlist, isAllowlisted, archiveFromAllowlist } = await import('../../src/channels/allowlist.js');
    const bid = await bidOf(BIZ);
    expect((await addToAllowlist(db, bid, `+${MX_TYPED}`, 'Mexico', 'owner')).ok).toBe(true);
    expect((await addToAllowlist(db, bid, `+${BR_TYPED}`, 'Brazil', 'owner')).ok).toBe(true);
    expect(await inBiz(BIZ, (tx) => isAllowlisted(tx, bid, MX_WA))).toBe(true);
    expect(await inBiz(BIZ, (tx) => isAllowlisted(tx, bid, BR_WA))).toBe(true);
    expect(await inBiz(BIZ, (tx) => isAllowlisted(tx, bid, MX_TYPED))).toBe(true);
    // Another workspace's list is not this one's.
    expect(await inBiz(OTHER, async (tx) => isAllowlisted(tx, await bidOf(OTHER), MX_WA))).toBe(false);
    expect((await archiveFromAllowlist(db, bid, MX_WA, 'owner')).ok).toBe(true);
    expect(await inBiz(BIZ, (tx) => isAllowlisted(tx, bid, MX_TYPED))).toBe(false);
  });

  it('a customer stored under the typed number is the same customer when WhatsApp writes, and takes WhatsApp\'s id', async () => {
    const { ensureConversation } = await import('../../src/db/channels.js');
    const bid = await bidOf(BIZ);
    // The other workspace holds the typed form too: never found from here.
    await inBiz(OTHER, async (tx) => {
      const c = (await sql<{ id: string }>`insert into clients (business_id, display_name, phone) values (${OTHER}, 'Elsewhere', ${MX2_TYPED}) returning id::text as id`.execute(tx)).rows[0]!.id;
      await sql`insert into client_channels (business_id, client_id, channel, channel_user_id) values (${OTHER}, ${c}, 'whatsapp', ${MX2_TYPED})`.execute(tx);
    });
    const ids: Record<string, string> = {};
    await inBiz(BIZ, async (tx) => {
      for (const [k, typed] of [['mx', MX2_TYPED], ['br', BR_TYPED]] as const) {
        ids[k] = (await sql<{ id: string }>`insert into clients (business_id, display_name, phone, notes) values (${BIZ}, ${k}, ${typed}, 'from the file') returning id::text as id`.execute(tx)).rows[0]!.id;
        await sql`insert into client_channels (business_id, client_id, channel, channel_user_id) values (${BIZ}, ${ids[k]}, 'whatsapp', ${typed})`.execute(tx);
      }
    });
    for (const [k, wa] of [['mx', MX2_WA], ['br', BR_WA]] as const) {
      const got = await inBiz(BIZ, (tx) => ensureConversation(tx, bid, wa, 'Profile Name', 'whatsapp'));
      expect(got.clientId, k).toBe(ids[k]);
      const row = await inBiz(BIZ, (tx) => sql<{ phone: string; cc: string; n: number }>`
        select cl.phone, (select channel_user_id from client_channels where client_id = cl.id and channel = 'whatsapp') as cc,
               (select count(*)::int from clients where business_id = ${BIZ}::uuid and display_name = ${k}) as n
          from clients cl where cl.id = ${ids[k]}::uuid`.execute(tx).then((r) => r.rows[0]!));
      expect(row, k).toEqual({ phone: wa, cc: wa, n: 1 });
      // Writing again finds it by the exact id.
      expect((await inBiz(BIZ, (tx) => ensureConversation(tx, bid, wa, null, 'whatsapp'))).conversationId).toBe(got.conversationId);
    }
    // The other workspace's row is untouched.
    const other = await inBiz(OTHER, (tx) => sql<{ cc: string }>`select channel_user_id as cc from client_channels where business_id = ${OTHER}::uuid and channel = 'whatsapp'`.execute(tx).then((r) => r.rows.map((x) => x.cc)));
    expect(other).toEqual([MX2_TYPED]);
  });

  it('the import\'s check finds a customer who wrote from WhatsApp\'s id, filed under the number the file has', async () => {
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { contactMatches } = await import('../../src/db/contactImports.js');
    const bid = await bidOf(BIZ);
    const wrote = await inBiz(BIZ, (tx) => ensureConversation(tx, bid, MX3_WA, 'Wrote First', 'whatsapp'));
    const found = await inBiz(BIZ, (tx) => contactMatches(tx, bid, [MX3_TYPED, `55219${D7}9`]));
    expect(found.get(MX3_TYPED)?.map((c) => c.id)).toEqual([wrote.clientId]);
    expect(found.size).toBe(1);
  });

  it('a stop under WhatsApp\'s id holds for the typed number, and the other way round', async () => {
    const { contactability } = await import('../../src/db/contacts.js');
    const bid = await bidOf(BIZ);
    await inBiz(BIZ, (tx) => sql`insert into suppressions (business_id, channel, identity, reason) values (${BIZ}, 'whatsapp', ${MX_WA}, 'complained')`.execute(tx));
    await inBiz(BIZ, (tx) => sql`insert into suppressions (business_id, channel, identity, reason) values (${BIZ}, 'whatsapp', ${BR_TYPED}, 'unsubscribed')`.execute(tx));
    expect((await inBiz(BIZ, (tx) => contactability(tx, bid, 'whatsapp', MX_TYPED))).suppression?.reason).toBe('complained');
    expect((await inBiz(BIZ, (tx) => contactability(tx, bid, 'whatsapp', BR_WA))).suppression?.reason).toBe('unsubscribed');
    expect((await inBiz(OTHER, async (tx) => contactability(tx, await bidOf(OTHER), 'whatsapp', MX_TYPED))).suppression).toBeNull();
  });
});
