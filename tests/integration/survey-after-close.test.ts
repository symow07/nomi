import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';

/**
 * Jury fix K4 (0260) — "How did we do?" after a conversation is CLOSED. Over Postgres: marking a conversation done
 * makes one question due ten minutes later, only with the after-close switch on, only where the customer wrote, and
 * at most once a month per customer (closing it again asks nothing). The sweep asks it in the closed conversation's
 * own sentence — only in a language whose sentence was signed: with none signed (production today), it is set aside
 * as `unsigned` and nothing is queued. Reports reads what was asked and answered, either kind.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `57580000-0000-4000-8000-${RUN}0001`;
type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('K4 · how did we do? after a closed conversation (requires DATABASE_URL)', () => {
  let db: Db;
  let n = 0;
  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    return withTenantTx(db, BIZ as never, fn);
  };
  /** A customer on Instagram who wrote a minute ago, in English; `wrote: false` — a conversation with no message of theirs. */
  const customer = async (o: { wrote?: boolean } = {}) => {
    const { ensureConversation } = await import('../../src/db/channels.js');
    const who = `ig-closed-${++n}-${RUN}`;
    return tx(async (x) => {
      const c = await ensureConversation(x, BIZ as never, who, `Customer ${n}`, 'instagram');
      await sql`update client_channels set last_inbound_at = now() - interval '1 minute' where client_id = ${c.clientId}::uuid`.execute(x);
      await sql`update clients set preferred_language = 'en' where id = ${c.clientId}::uuid`.execute(x);
      await sql`update conversations set assigned_to = null, ai_disclosure_delivered_at = now() where id = ${c.conversationId}::uuid`.execute(x);
      if (o.wrote !== false) {
        await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                  values (${c.conversationId}::uuid, ${`in-${RUN}-${n}`}, 'inbound', 'text', 'Where is my parcel?', now() - interval '1 minute')`.execute(x);
      }
      return { conv: c.conversationId, client: c.clientId, who };
    });
  };
  const done = async (conv: string) => {
    const { markConversationDone } = await import('../../src/db/conversationShelf.js');
    await markConversationDone(db, BIZ as never, conv);
  };
  const asks = (conv: string) => tx((x) => sql<{ trigger: string; state: string; why: string | null; due_at: Date }>`
    select trigger, state, skipped_why as why, due_at from survey_asks where conversation_id = ${conv}::uuid order by created_at`.execute(x).then((r) => r.rows));
  const setSwitch = async (on: boolean) => {
    const { setSurveysAfterClose } = await import('../../src/db/surveys.js');
    await tx((x) => setSurveysAfterClose(x, BIZ as never, on));
  };
  const later = () => new Date(Date.now() + 11 * 60_000);

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Verbena Beauty', 'en') on conflict (id) do nothing`.execute(x);
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine, is_active)
                values (${BIZ}, 'instagram', ${`ig-acct-closed-${RUN}`}, 'survey-secret', 'service', true)`.execute(x);
    });
  }, 60_000);
  afterAll(async () => { await db?.destroy(); });

  it('OFF (the default): closing a conversation asks nothing', async () => {
    const c = await customer();
    await done(c.conv);
    expect(await asks(c.conv)).toEqual([]);
  });

  it('ON: closing makes one question due ten minutes later; closing again, or another of theirs within the month, asks nothing more', async () => {
    await setSwitch(true);
    const c = await customer();
    const before = Date.now();
    await done(c.conv);
    const [a, ...more] = await asks(c.conv);
    expect(more).toEqual([]);
    expect(a).toMatchObject({ trigger: 'closed', state: 'due' });
    expect(new Date(a!.due_at).getTime()).toBeGreaterThanOrEqual(before + 9 * 60_000);
    const { bringConversationBack } = await import('../../src/db/conversationShelf.js');
    await bringConversationBack(db, BIZ as never, c.conv);
    await done(c.conv);
    expect(await asks(c.conv)).toHaveLength(1);
  });

  it('a conversation the customer never wrote in is not asked about', async () => {
    const c = await customer({ wrote: false });
    await done(c.conv);
    expect(await asks(c.conv)).toEqual([]);
  });

  it('NOTHING SIGNED (production today): the sweep sets it aside as unsigned and queues nothing', async () => {
    const c = await customer();
    await done(c.conv);
    const { sendDueSurveys } = await import('../../src/db/surveys.js');
    const { surveyText } = await import('../../src/core/conversation/survey.js');
    // The order's English sentence is signed; the closed conversation's own is not — it is not borrowed.
    expect(await tx((x) => sendDueSurveys(x, BIZ as never, later(), { en: surveyText('en') }))).not.toContain(c.conv);
    expect(await asks(c.conv)).toMatchObject([{ trigger: 'closed', state: 'skipped', why: 'unsigned' }]);
    const queued = await tx((x) => sql<{ n: number }>`select count(*)::int as n from outbound_messages where conversation_id = ${c.conv}::uuid`.execute(x));
    expect(queued.rows[0]!.n).toBe(0);
  });

  it('SIGNED (as if a reader had signed English): asked in the closed conversation\'s own words; Reports counts it', async () => {
    const c = await customer();
    await done(c.conv);
    const { sendDueSurveys } = await import('../../src/db/surveys.js');
    const { surveyClosedText } = await import('../../src/core/conversation/survey.js');
    expect(await tx((x) => sendDueSurveys(x, BIZ as never, later(), {}, { en: surveyClosedText('en') }))).toContain(c.conv);
    expect(await asks(c.conv)).toMatchObject([{ trigger: 'closed', state: 'sent' }]);
    const body = await tx((x) => sql<{ body: string }>`select body from outbound_messages where conversation_id = ${c.conv}::uuid`.execute(x));
    expect(body.rows[0]!.body).toBe('Thank you for writing to Verbena Beauty. How did we do? Reply with a number from 1 (poor) to 5 (excellent).');
    const { recordSurveyAnswer } = await import('../../src/db/surveys.js');
    expect(await tx((x) => recordSurveyAnswer(x, BIZ as never, c.conv, { text: '4', messageId: null, now: later() }))).not.toBeNull();
    const { satisfactionBetween } = await import('../../src/db/surveyAsks.js');
    const s = await tx((x) => satisfactionBetween(x, BIZ as never, new Date(Date.now() - 3_600_000), new Date(Date.now() + 3_600_000)));
    expect(s).toEqual({ asked: 1, answered: 1, average: 4 });
  });

  it('switched off since: a question already due is set aside as off', async () => {
    const c = await customer();
    await done(c.conv);
    await setSwitch(false);
    const { sendDueSurveys } = await import('../../src/db/surveys.js');
    const { surveyClosedText } = await import('../../src/core/conversation/survey.js');
    await tx((x) => sendDueSurveys(x, BIZ as never, later(), {}, { en: surveyClosedText('en') }));
    expect(await asks(c.conv)).toMatchObject([{ state: 'skipped', why: 'off' }]);
  });

  it('the trigger never changes once written', async () => {
    const c = await customer();
    await setSwitch(true);
    await done(c.conv);
    await expect(tx((x) => sql`update survey_asks set trigger = 'order' where conversation_id = ${c.conv}::uuid`.execute(x))).rejects.toThrow(/never changes/);
  });
});
