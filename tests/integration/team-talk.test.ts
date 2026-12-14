import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

/**
 * Rules 177 and 178 (0282) — the team talks to itself, over Postgres. A note that names someone lands on their desk;
 * a message in Everyone reaches everyone; two people's room is theirs alone (the owner included); what waits is
 * counted until read; a customer card hides from whoever may not open that customer (rule 174); erasing a customer
 * takes their mentions and the card, never the words.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `57500000-0000-4000-8000-${RUN}0001`;
type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('rules 177, 178 · mentions, desk and team messages (requires DATABASE_URL)', { timeout: 120_000 }, () => {
  let db: Db;
  let admin: pg.Client;
  let owner = '', amina = '', bruno = '', convA = '', convB = '';
  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ as never, fn);
  };
  const as = async <R>(person: string, fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { asViewer } = await import('../../src/db/viewer.js');
    return asViewer(person, () => tx(fn));
  };
  const talk = () => import('../../src/db/teamTalk.js');

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Verbena Beauty', 'en') on conflict (id) do nothing`.execute(x);
      const person = async (name: string, isOwner: boolean) => (await sql<{ id: string }>`insert into people (business_id, name, is_owner, code_hash, kind, created_at)
        values (${BIZ}::uuid, ${name}, ${isOwner}, ${isOwner ? null : `talk-${name}-${RUN}`}, 'team', now() - interval '1 day') returning id::text`.execute(x)).rows[0]!.id;
      owner = await person('Sam Rivera', true);
      amina = await person('Amina Haddad', false);
      bruno = await person('Bruno Costa', false);
    });
    const { ensureConversation } = await import('../../src/db/channels.js');
    const conv = (n: number, heldBy: string) => tx(async (x) => {
      const c = await ensureConversation(x, BIZ as never, `ig-talk-${n}-${RUN}`, `Customer ${n}`, 'instagram');
      await sql`update conversations set assigned_to = ${heldBy} where id = ${c.conversationId}::uuid`.execute(x);
      return c.conversationId;
    });
    convA = await conv(1, amina);
    convB = await conv(2, bruno);
  });
  afterAll(async () => { await db?.destroy(); await admin?.end(); });

  it('a note that names a teammate lands on their desk, once, and is seen once shown', async () => {
    const { addStaffNote } = await import('../../src/db/conversationShelf.js');
    const { mentionsFor, markMentionsSeen, teamUnread } = await talk();
    expect(await addStaffNote(db, BIZ as never, convA, '@bruno can you check the parcel? cc @Bruno Costa, me@amina.com', { id: amina, name: 'Amina Haddad' })).toBe(true);
    const got = await as(bruno, (x) => mentionsFor(x, BIZ as never, bruno));
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ byName: 'Amina Haddad', conv: convA, customer: 'Customer 1', seen: false, room: null });
    expect((await as(bruno, (x) => teamUnread(x, BIZ as never, bruno))).mentions).toBe(1);
    // Amina wrote it, and wrote no "@amina": nothing on her desk; the e-mail address named nobody.
    expect(await as(amina, (x) => mentionsFor(x, BIZ as never, amina))).toHaveLength(0);
    await as(bruno, (x) => markMentionsSeen(x, BIZ as never, bruno, []));
    expect((await as(bruno, (x) => teamUnread(x, BIZ as never, bruno))).mentions).toBe(1);
    await as(bruno, (x) => markMentionsSeen(x, BIZ as never, bruno, got.map((m) => m.id)));
    expect((await as(bruno, (x) => teamUnread(x, BIZ as never, bruno))).mentions).toBe(0);
  });

  it('a mention is read only by the person named and the writer', async () => {
    const n = async (who: string) => Number((await as(who, (x) => sql<{ n: string }>`select count(*) as n from team_mentions where business_id = ${BIZ}::uuid`.execute(x))).rows[0]!.n);
    expect(await n(bruno)).toBe(1);
    expect(await n(amina)).toBe(1);
    expect(await n(owner)).toBe(0);
  });

  it('Everyone reaches everyone; what others wrote waits until the room is opened', async () => {
    const { postTeamMessage, teamUnread, markRoomRead, roomMessages, EVERYONE } = await talk();
    expect((await as(owner, (x) => postTeamMessage(x, BIZ as never, { room: EVERYONE, author: { id: owner, name: 'Sam Rivera' }, body: 'Drop at 10. @Amina watch Instagram?', conversationId: null }))).outcome).toBe('sent');
    expect(await as(amina, (x) => teamUnread(x, BIZ as never, amina))).toEqual({ mentions: 1, messages: 1 });
    expect((await as(owner, (x) => teamUnread(x, BIZ as never, owner))).messages).toBe(0);
    expect((await as(bruno, (x) => roomMessages(x, BIZ as never, EVERYONE))).map((m) => m.body)).toEqual(['Drop at 10. @Amina watch Instagram?']);
    await as(amina, (x) => markRoomRead(x, BIZ as never, amina, EVERYONE));
    expect((await as(amina, (x) => teamUnread(x, BIZ as never, amina))).messages).toBe(0);
  });

  it("two people's room is theirs alone, the owner included; a stranger cannot post into it", async () => {
    const { postTeamMessage, roomMessages, roomOf, roomsFor } = await talk();
    const room = roomOf(amina, bruno);
    expect((await as(amina, (x) => postTeamMessage(x, BIZ as never, { room, author: { id: amina, name: 'Amina Haddad' }, body: 'Swap shifts Friday? @Sam Rivera', conversationId: null }))).outcome).toBe('sent');
    expect(await as(bruno, (x) => roomMessages(x, BIZ as never, room))).toHaveLength(1);
    expect(await as(owner, (x) => roomMessages(x, BIZ as never, room))).toHaveLength(0);
    // In two people's room only the other one is named, never a third.
    expect(Number((await admin.query(`select count(*) as n from team_mentions where business_id = $1 and person_id = $2`, [BIZ, owner])).rows[0].n)).toBe(0);
    expect((await as(owner, (x) => postTeamMessage(x, BIZ as never, { room, author: { id: owner, name: 'Sam Rivera' }, body: 'hello', conversationId: null }))).outcome).toBe('no_room');
    const rooms = await as(bruno, (x) => roomsFor(x, BIZ as never, bruno));
    expect(rooms[0]!.room).toBe('everyone');
    expect(rooms.find((r) => r.room === room)).toMatchObject({ with: amina, unread: 1 });
  });

  it('a message keeps nothing to edit or delete, and refuses empty and over-long words', async () => {
    const { postTeamMessage, EVERYONE, MESSAGE_MAX } = await talk();
    const post = (body: string) => as(amina, (x) => postTeamMessage(x, BIZ as never, { room: EVERYONE, author: { id: amina, name: 'Amina Haddad' }, body, conversationId: null }));
    expect((await post('   ')).outcome).toBe('empty');
    expect((await post('x'.repeat(MESSAGE_MAX + 1))).outcome).toBe('too_long');
    await expect(as(amina, (x) => sql`delete from team_messages where business_id = ${BIZ}::uuid`.execute(x))).rejects.toThrow(/permission denied/);
    await expect(as(amina, (x) => sql`update team_messages set body = 'changed' where business_id = ${BIZ}::uuid`.execute(x))).rejects.toThrow(/permission denied/);
  });

  it("a customer card hides from whoever may not open that customer (rule 174), and can't be sent by them", async () => {
    const { postTeamMessage, roomMessages, EVERYONE } = await talk();
    await admin.query(`update businesses set team_sees = 'assigned' where id = $1`, [BIZ]);
    try {
      expect((await as(bruno, (x) => postTeamMessage(x, BIZ as never, { room: EVERYONE, author: { id: bruno, name: 'Bruno Costa' }, body: 'Look at this one', conversationId: convA }))).outcome).toBe('no_customer');
      expect((await as(amina, (x) => postTeamMessage(x, BIZ as never, { room: EVERYONE, author: { id: amina, name: 'Amina Haddad' }, body: 'Refund question here', conversationId: convA }))).outcome).toBe('sent');
      const forBruno = (await as(bruno, (x) => roomMessages(x, BIZ as never, EVERYONE))).find((m) => m.body === 'Refund question here')!;
      expect(forBruno.card).toBeNull();
      expect(forBruno.cardHidden).toBe(true);
      const forOwner = (await as(owner, (x) => roomMessages(x, BIZ as never, EVERYONE))).find((m) => m.body === 'Refund question here')!;
      expect(forOwner.card).toMatchObject({ conv: convA, customer: 'Customer 1' });
    } finally {
      await admin.query(`update businesses set team_sees = 'everyone' where id = $1`, [BIZ]);
    }
  });

  it('nobody holds: only conversations handed to a person and held by nobody', async () => {
    const { nobodyHolds, isUnclaimed } = await talk();
    const { WAITING_HUMAN_AGENT } = await import('../../src/core/conversation/ownership.js');
    await admin.query('update conversations set assigned_to = $2 where id = $1', [convB, WAITING_HUMAN_AGENT]);
    expect((await as(amina, (x) => nobodyHolds(x, BIZ as never))).map((c) => c.conv)).toEqual([convB]);
    expect(await as(amina, (x) => isUnclaimed(x, BIZ as never, convB))).toBe(true);
    expect(await as(amina, (x) => isUnclaimed(x, BIZ as never, convA))).toBe(false);
  });

  it("erasing a customer takes their mentions and the card, and keeps the message's words", async () => {
    const before = Number((await admin.query(`select count(*) as n from team_messages where business_id = $1`, [BIZ])).rows[0].n);
    const client = (await admin.query(`select client_id from conversations where id = $1`, [convA])).rows[0].client_id as string;
    const counts = (await admin.query(`select erase_customer_rows($1::uuid, $2::uuid, null, false) as r`, [BIZ, client])).rows[0].r;
    expect(JSON.stringify(counts)).toContain('team_mentions');
    expect(Number((await admin.query(`select count(*) as n from team_mentions where conversation_id = $1`, [convA])).rows[0].n)).toBe(0);
    expect(Number((await admin.query(`select count(*) as n from team_messages where conversation_id = $1`, [convA])).rows[0].n)).toBe(0);
    expect(Number((await admin.query(`select count(*) as n from team_messages where business_id = $1`, [BIZ])).rows[0].n)).toBe(before);
  });
});
