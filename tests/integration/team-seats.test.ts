import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * Rule 172 (0277) — Team and each person's seat, over Postgres: each figure is read from what the product already
 * records with its person; Done now records who closed; the owner's older 'owner' word is the owner's; owner test
 * conversations never count; the profile is checked by length and the photo by its bytes; archiving forgets both.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `57590000-0000-4000-8000-${RUN}0001`;
type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]);

d('rule 172 · team seats (requires DATABASE_URL)', () => {
  let db: Db;
  let owner = '', amina = '', n = 0;
  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ as never, fn);
  };
  const conversation = async (o: { testing?: boolean; heldBy?: string } = {}) => {
    const { ensureConversation } = await import('../../src/db/channels.js');
    return tx(async (x) => {
      const c = await ensureConversation(x, BIZ as never, `ig-seat-${++n}-${RUN}`, `Customer ${n}`, 'instagram');
      await sql`update conversations set owner_testing = ${o.testing ?? false}, assigned_to = ${o.heldBy ?? null} where id = ${c.conversationId}::uuid`.execute(x);
      await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                values (${c.conversationId}::uuid, ${`in-${RUN}-${n}`}, 'inbound', 'text', 'Do you have it in blue?', now() - interval '1 minute')`.execute(x);
      return c.conversationId;
    });
  };
  const event = (conv: string, type: string, payload: Record<string, unknown>) => tx((x) =>
    sql`insert into conversation_events (business_id, conversation_id, type, payload) values (${BIZ}::uuid, ${conv}::uuid, ${type}, ${JSON.stringify(payload)}::jsonb)`.execute(x));

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Verbena Beauty', 'en') on conflict (id) do nothing`.execute(x);
      owner = (await sql<{ id: string }>`insert into people (business_id, name, is_owner) values (${BIZ}::uuid, 'Sam', true) returning id::text`.execute(x)).rows[0]!.id;
      amina = (await sql<{ id: string }>`insert into people (business_id, name, code_hash) values (${BIZ}::uuid, 'Amina', ${`seat-${RUN}`}) returning id::text`.execute(x)).rows[0]!.id;
      await sql`insert into people (business_id, name, code_hash, kind) values (${BIZ}::uuid, 'Lee', ${`seat-b-${RUN}`}, 'accountant')`.execute(x);
    });
  }, 60_000);
  afterAll(async () => { await db?.destroy(); });

  it('the sales side is counted without the accountant', async () => {
    const { seatPeople } = await import('../../src/db/teamSeats.js');
    expect((await tx((x) => seatPeople(x, BIZ as never))).filter((p) => p.kind !== 'accountant')).toHaveLength(2);
  });

  it('figures come from what each person did; the owner word is the owner; test conversations never count', async () => {
    const { seatPeople, seatFigures, seatHoldings } = await import('../../src/db/teamSeats.js');
    const { markConversationDone } = await import('../../src/db/conversationShelf.js');
    const a = await conversation({ heldBy: amina });
    const b = await conversation();
    const test = await conversation({ testing: true });
    await event(a, 'owner_reply', { actor: amina });
    await event(a, 'draft_resolved', { actor: amina, status: 'edited', draftId: randomUUID() });
    await event(b, 'draft_resolved', { actor: amina, status: 'rejected', draftId: randomUUID() });
    await event(b, 'owner_reply', { actor: 'owner' });
    await event(test, 'owner_reply', { actor: amina });
    await event(b, 'auto_sent', {});
    expect(await markConversationDone(db, BIZ as never, b, new Date(), owner)).toBeTruthy();
    const got = await tx(async (x) => {
      const people = (await seatPeople(x, BIZ as never)).filter((p) => p.kind !== 'accountant');
      return { f: await seatFigures(x, BIZ as never, people, 'week'), h: await seatHoldings(x, BIZ as never, people) };
    });
    expect(got.f.byPerson.get(amina)).toMatchObject({ replies: 2, changed: 1, customers: 1, closed: 0 });
    expect(got.f.byPerson.get(owner)).toMatchObject({ replies: 1, closed: 1, customers: 1 });
    expect(got.f.nomi).toMatchObject({ replies: 1, customers: 1 });
    expect(got.h.get(amina)).toEqual({ holding: 1, waiting: 1 });
  });

  it('a seat\'s Activity tells each act, a changed draft with both texts, and a note', async () => {
    const { seatActivity } = await import('../../src/db/teamSeats.js');
    const c = await conversation();
    const draft = await tx(async (x) => (await sql<{ id: string }>`insert into drafts (business_id, conversation_id, capability, draft_text, sent_text, status)
      values (${BIZ}::uuid, ${c}::uuid, 'reply', 'It costs 20.', 'It costs 18 today.', 'edited') returning id::text`.execute(x)).rows[0]!.id);
    await event(c, 'draft_resolved', { actor: amina, status: 'edited', draftId: draft });
    await event(c, 'owner_reply', { actor: amina });
    await event(c, 'owner_reply', { actor: amina });
    await tx((x) => sql`insert into conversation_notes (business_id, conversation_id, note, written_by, written_name)
      values (${BIZ}::uuid, ${c}::uuid, 'Wants blue by Friday', ${amina}, 'Amina')`.execute(x));
    const acts = await tx((x) => seatActivity(x, BIZ as never, { id: amina, isOwner: false }, 'UTC'));
    const here = acts.filter((a) => a.conv === c);
    expect(here.find((a) => a.kind === 'replied')).toMatchObject({ n: 2 });
    expect(here.find((a) => a.kind === 'note')).toMatchObject({ text: 'Wants blue by Friday' });
    expect(here.find((a) => a.kind === 'draft_changed')).toMatchObject({ before: 'It costs 20.', after: 'It costs 18 today.' });
  });

  it('the profile: lengths are checked, a photo is judged by its bytes, archiving forgets them', async () => {
    const { saveSeatProfile, saveSeatPhoto, seatPhotoOf, removeSeatPhoto } = await import('../../src/db/teamSeats.js');
    expect(await tx((x) => saveSeatProfile(x, BIZ as never, amina, { title: 'x'.repeat(61), languages: '' }))).toBe('title_too_long');
    expect(await tx((x) => saveSeatProfile(x, BIZ as never, amina, { title: '  Orders  ', languages: 'English, Arabic' }))).toBe('saved');
    expect(await tx((x) => saveSeatPhoto(x, BIZ as never, amina, new TextEncoder().encode('<svg/>')))).toBe('not_a_photo');
    expect(await tx((x) => saveSeatPhoto(x, BIZ as never, amina, PNG))).toBe('saved');
    expect((await tx((x) => seatPhotoOf(x, BIZ as never, amina)))?.type).toBe('image/png');
    expect(await tx((x) => removeSeatPhoto(x, BIZ as never, amina))).toBe(true);
    expect(await tx((x) => saveSeatPhoto(x, BIZ as never, amina, PNG))).toBe('saved');
    await tx((x) => sql`update people set archived_at = now() where id = ${amina}::uuid`.execute(x));
    const row = await tx(async (x) => (await sql<{ title: string | null; languages: string | null; photo: boolean }>`
      select title, languages, photo_bytes is not null as photo from people where id = ${amina}::uuid`.execute(x)).rows[0]);
    expect(row).toEqual({ title: null, languages: null, photo: false });
    expect(await tx((x) => seatPhotoOf(x, BIZ as never, amina))).toBeNull();
  });
});
