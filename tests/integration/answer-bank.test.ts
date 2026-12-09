import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant } from './tenant.js';

/**
 * Rule 153 (0272) — the answer bank on real Postgres: what is kept, when it counts, what the owner's decision does,
 * that one workspace never reads another's, and that the app's role can take nothing away.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd610000-0000-4000-8000-${RUN}0001`;
const OTHER = `dd610000-0000-4000-8000-${RUN}0002`;

d('rule 153 · the answer bank (requires DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let conv = '';
  let otherConv = '';

  const tx = async <T>(biz: string, fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(biz); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(db, bid.value, fn);
  };
  const bank = async (biz: string, t: import('../../src/db/client.js').Tx) => {
    const { answerBankRepo } = await import('../../src/db/answerBank.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(biz); if (!bid.ok) throw new Error('fixture');
    return answerBankRepo(t, bid.value);
  };
  const frame = { language: 'en', productId: null, phase: 'clarification', first: false, priced: false };
  const ask = (biz: string, question: string) => tx(biz, async (t) => (await bank(biz, t)).find({
    ...frame, key: question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), meaning: null, meaningMin: 0.9, wordsMin: 0.8,
  }));
  const keep = (biz: string, c: string, id: string, question: string, answer: string, draftId: string | null = null,
    as: 'sent_alone' | 'draft' | 'unsent' | 'refused' = draftId ? 'draft' : 'sent_alone', whyNot: string[] = []) =>
    tx(biz, async (t) => (await bank(biz, t)).keep({
      ...frame, conversationId: c, turnMessageId: id, draftId, question, answer, meaning: null, as, whyNot,
      key: question.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(),
    }));
  const rowOf = (id: string) => tx(BIZ, async (t) => (await sql<{ source: string; status: string; reusable: boolean; why_not: string[]; answer: string }>`
    select source, status, reusable, why_not, answer from answer_bank where turn_message_id = ${id} order by attempt`.execute(t)).rows);
  const due = (biz: string, id: string) => tx(biz, (t) =>
    sql`update answer_bank set active_from = now() - interval '1 minute' where turn_message_id = ${id}`.execute(t));

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    const make = (biz: string, phone: string) => tx(biz, async (t) => {
      await sql`insert into businesses (id, name) values (${biz}, 'Answer Bank Test Co') on conflict (id) do nothing`.execute(t);
      const client = (await sql<{ id: string }>`
        insert into clients (business_id, phone, display_name) values (${biz}, ${phone}, 'Amira Haddad') returning id::text as id`.execute(t)).rows[0]!.id;
      return (await sql<{ id: string }>`
        insert into conversations (business_id, client_id, channel, phase)
        values (${biz}, ${client}::uuid, 'whatsapp', 'clarification') returning id::text as id`.execute(t)).rows[0]!.id;
    });
    conv = await make(BIZ, `+3361${RUN}`);
    otherConv = await make(OTHER, `+3362${RUN}`);
  }, 60_000);

  afterAll(async () => { await db?.destroy(); });

  it('an answer sent alone counts only after a day, and then answers the same question in near words', async () => {
    await keep(BIZ, conv, `ab-${RUN}-1`, 'Do you deliver to France?', 'Yes, we deliver across France.');
    expect(await ask(BIZ, 'Do you deliver to France?')).toBeNull();
    await due(BIZ, `ab-${RUN}-1`);
    expect(await ask(BIZ, 'do you deliver to France')).toMatchObject({ answer: 'Yes, we deliver across France.', via: 'words' });
    // Another workspace never reads it.
    expect(await ask(OTHER, 'Do you deliver to France?')).toBeNull();
  });

  it('a person who wrote in that conversation within the day corrected it: it is never said again', async () => {
    await keep(BIZ, conv, `ab-${RUN}-2`, 'Is the linen shirt lined?', 'No, it is unlined.');
    await tx(BIZ, (t) => sql`
      insert into messages (conversation_id, external_id, direction, text_content, sent_at)
      values (${conv}::uuid, ${`echo:${RUN}`}, 'outbound', 'Sorry, it has a light cotton lining.', now() + interval '1 minute')`.execute(t));
    await due(BIZ, `ab-${RUN}-2`);
    expect(await ask(BIZ, 'Is the linen shirt lined?')).toBeNull();
  });

  it('a draft counts once the owner sends it, in the owner\'s words when edited, and replaces the older answer', async () => {
    const { decideBanked } = await import('../../src/db/answerBank.js');
    const draft = randomUUID();
    await keep(BIZ, conv, `ab-${RUN}-3`, 'Do you deliver to France?', 'We ship to France.', draft);
    await tx(BIZ, (t) => decideBanked(t, BIZ, draft, 'edited', 'Yes, all of France, in three to five days.'));
    expect(await ask(BIZ, 'Do you deliver to France?')).toMatchObject({ answer: 'Yes, all of France, in three to five days.' });
    const states = await tx(BIZ, async (t) => (await sql<{ m: string; status: string; source: string }>`
      select turn_message_id as m, status, source from answer_bank where turn_message_id in (${`ab-${RUN}-1`}, ${`ab-${RUN}-3`}) order by m`.execute(t)).rows);
    expect(states).toEqual([
      { m: `ab-${RUN}-1`, status: 'retired', source: 'sent_alone' },
      { m: `ab-${RUN}-3`, status: 'active', source: 'owner_edited' },
    ]);
  });

  it('a draft the owner did not send stays kept, and is never said again', async () => {
    const { decideBanked } = await import('../../src/db/answerBank.js');
    const draft = randomUUID();
    await keep(BIZ, conv, `ab-${RUN}-4`, 'Can I return a sale item?', 'Yes, within thirty days.', draft);
    await tx(BIZ, (t) => decideBanked(t, BIZ, draft, 'rejected', null));
    expect(await ask(BIZ, 'Can I return a sale item?')).toBeNull();
    expect(await rowOf(`ab-${RUN}-4`)).toEqual([{ source: 'model_draft', status: 'retired', reusable: false, why_not: [], answer: 'Yes, within thirty days.' }]);
  });

  it('a reply that names the customer it went to is kept, and never said to another', async () => {
    await keep(BIZ, conv, `ab-${RUN}-5`, 'Do you have gift wrapping?', 'Yes Amira, gift wrapping is free.');
    await due(BIZ, `ab-${RUN}-5`);
    expect(await rowOf(`ab-${RUN}-5`)).toEqual([{ source: 'sent_alone', status: 'active', reusable: false, why_not: ['personal'], answer: 'Yes Amira, gift wrapping is free.' }]);
    expect(await ask(BIZ, 'Do you have gift wrapping?')).toBeNull();
  });

  it('rule 154: a reply that says an assistant name is kept as identity; one kept before the rule is never said again', async () => {
    await keep(BIZ, conv, `ab-${RUN}-n1`, 'Who am I talking to here?', "I'm Lily, I help with orders.");
    await due(BIZ, `ab-${RUN}-n1`);
    expect(await rowOf(`ab-${RUN}-n1`)).toEqual([{ source: 'sent_alone', status: 'active', reusable: false, why_not: ['identity'], answer: "I'm Lily, I help with orders." }]);
    // kept as reusable while nothing was called Sara (as answers were before rule 154): once an assistant carries the
    // name, the bank finds the answer and still refuses to say it
    const quiet = await tx(BIZ, async (t) => {
      const client = (await sql<{ id: string }>`
        insert into clients (business_id, phone, display_name) values (${BIZ}, ${`+3363${RUN}`}, 'Lena Hart') returning id::text as id`.execute(t)).rows[0]!.id;
      return (await sql<{ id: string }>`insert into conversations (business_id, client_id, channel, phase)
        values (${BIZ}, ${client}::uuid, 'whatsapp', 'clarification') returning id::text as id`.execute(t)).rows[0]!.id;
    });
    await keep(BIZ, quiet, `ab-${RUN}-n2`, 'What should I call you?', 'You can call me Sara.');
    await due(BIZ, `ab-${RUN}-n2`);
    expect(await ask(BIZ, 'What should I call you?')).toMatchObject({ answer: 'You can call me Sara.' });
    await tx(BIZ, (t) => sql`insert into assistants (business_id, name) values (${BIZ}::uuid, 'Sara')`.execute(t));
    expect(await ask(BIZ, 'What should I call you?')).toBeNull();
  });

  it('an attempt a guard refused is kept as refused, with why', async () => {
    await keep(BIZ, conv, `ab-${RUN}-6`, 'Is shipping free?', 'Shipping is free over €80.', null, 'refused', ['numerals']);
    expect(await rowOf(`ab-${RUN}-6`)).toEqual([{ source: 'model_refused', status: 'refused', reusable: false, why_not: ['numerals'], answer: 'Shipping is free over €80.' }]);
  });

  it('the owner\'s own replies are learned with the customer\'s question before them, and said again', async () => {
    await tx(BIZ, async (t) => {
      await sql`update clients set preferred_language = 'en' where id = (select client_id from conversations where id = ${conv}::uuid)`.execute(t);
      await sql`insert into messages (conversation_id, external_id, direction, text_content, sent_at)
                values (${conv}::uuid, ${`in-${RUN}`}, 'inbound', 'Do you restock the silk scarf?', now() - interval '2 hours')`.execute(t);
      await sql`insert into messages (conversation_id, external_id, direction, text_content, sent_at)
                values (${conv}::uuid, ${`echo:own-${RUN}`}, 'outbound', 'Yes, every month, usually in the first week.', now() - interval '1 hour')`.execute(t);
    });
    const learned = await tx(BIZ, async (t) => (await bank(BIZ, t)).learnOwnerReplies());
    expect(learned).toBeGreaterThanOrEqual(1);
    // Learned once.
    expect(await tx(BIZ, async (t) => (await bank(BIZ, t)).learnOwnerReplies())).toBe(0);
    const kept = await tx(BIZ, async (t) => (await sql<{ source: string; status: string; reusable: boolean; first_message: boolean; language: string; question: string }>`
      select source, status, reusable, first_message, language, question from answer_bank
       where turn_message_id = (select 'owner:' || id::text from messages where external_id = ${`echo:own-${RUN}`})`.execute(t)).rows[0]);
    // Nothing went out before the question in this conversation: it is filed as a first message.
    expect(kept).toEqual({ source: 'owner_typed', status: 'active', reusable: true, first_message: true, language: 'en', question: 'Do you restock the silk scarf?' });
    const found = await tx(BIZ, async (t) => (await bank(BIZ, t)).find({
      language: 'en', productId: null, phase: 'clarification', first: true, priced: false,
      key: 'do you restock the silk scarf', meaning: null, meaningMin: 0.9, wordsMin: 0.8,
    }));
    expect(found).toMatchObject({ answer: 'Yes, every month, usually in the first week.' });
  });

  it('the app\'s role can take nothing away and rewrite no question', async () => {
    await expect(tx(BIZ, (t) => sql`delete from answer_bank where conversation_id = ${conv}::uuid`.execute(t))).rejects.toThrow(/permission denied/);
    await expect(tx(BIZ, (t) => sql`update answer_bank set question = 'x' where conversation_id = ${conv}::uuid`.execute(t))).rejects.toThrow(/permission denied/);
    void otherConv;
  });
});
