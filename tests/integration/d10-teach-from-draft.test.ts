import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';

/**
 * Jury fix D10 (AGENT-26, AGENT-M14) — teach from the draft card, over Postgres and the owner's routes:
 *
 *   - the card offers "Also save this as the answer to this question", unticked;
 *   - ticked, the words that went become a taught answer to the customer's question, decided in the same step;
 *   - the same question again keeps the answer first chosen, and says so;
 *   - unticked, nothing is taught.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd10f000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D10 · teach from the draft card (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';
  let conv = '';
  const kicked: { conversationId: string; text: string }[] = [];

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const post = (url: string, fields: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload: new URLSearchParams(fields).toString() });
  const page = async () => (await app.inject({ method: 'GET', url: `/app/inbox/${conv}`, headers: { cookie } })).body;
  const newDraft = (text: string) => tx((x) => sql<{ id: string }>`
    insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status)
    values (${BIZ}, ${conv}, 'quote', ${text}, null, 'pending') returning id::text as id`.execute(x).then((r) => r.rows[0]!.id));
  const draftRow = (id: string) => tx((x) => sql<{ status: string; owner_edit: string | null; sent_text: string | null }>`
    select status, owner_edit, sent_text from drafts where id = ${id}::uuid`.execute(x).then((r) => r.rows[0]!));
  const allowed = (key: string) => tx((x) => sql<{ allowed: boolean }>`
    select allowed from claims_policy where business_id = ${BIZ} and claim_key = ${key}`.execute(x).then((r) => r.rows[0]?.allowed ?? null));
  const editBox = (html: string) => /<textarea id="reply"[^>]*>([\s\S]*?)<\/textarea>/.exec(html)?.[1] ?? null;
  const closeOthers = () => tx((x) => sql`update drafts set status = 'superseded' where conversation_id = ${conv}::uuid and status = 'pending'`.execute(x));

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { ensureConversation } = await import('../../src/db/channels.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx((x) => sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Teach From Draft', 'en')
                        on conflict (id) do nothing`.execute(x));
    await tx(async (x) => {
      const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine, is_active)
                values (${BIZ}, 'instagram', ${`ig-d10-${RUN}`}, 'd10-secret', 'service', true)`.execute(x);
      const c = await ensureConversation(x, b.value, `ig-d10-buyer-${RUN}`, 'Anna', 'instagram');
      conv = c.conversationId;
      await sql`update client_channels set last_inbound_at = now() - interval '1 minute' where client_id = ${c.clientId}`.execute(x);
      await sql`update conversations set assigned_to = null where id = ${conv}::uuid`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `d10-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
      kickOutbound: async (_b: string, c: string, text: string) => { kicked.push({ conversationId: c, text }); },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  let n = 0;
  /** A customer's message, its turn, and a pending draft answering it. */
  const asked = async (question: string, draft: string) => {
    const mid = `d10-${RUN}-${++n}`;
    return tx(async (x) => {
      await sql`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
                values (${conv}::uuid, ${mid}, 'inbound', 'text', ${question}, now())`.execute(x);
      await sql`insert into turns (message_id, business_id, conversation_id, state_before, input, decision, engine, engine_version)
                values (${mid}, ${BIZ}, ${conv}, '{}'::jsonb, ${JSON.stringify({ text: question })}::jsonb, '{}'::jsonb, 'service', 'test')`.execute(x);
      return (await sql<{ id: string }>`insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status)
        values (${BIZ}, ${conv}, 'answer', ${draft}, ${mid}, 'pending') returning id::text as id`.execute(x)).rows[0]!.id;
    });
  };
  const taught = () => tx((x) => sql<{ label: string; content: string }>`
    select label, content from product_knowledge where business_id = ${BIZ} and kind = 'faq' order by created_at`.execute(x).then((r) => r.rows));

  it('the card offers it, unticked', async () => {
    const id = await asked('Do you ship to Canada?', 'Yes, we ship to Canada.');
    const html = await page();
    expect(html).toContain('<input type="checkbox" name="teach" value="1" /> Also save this as the answer to this question');
    expect(html).not.toMatch(/name="teach" value="1" checked/);
    // Unticked: it goes, and nothing is taught.
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, command: 'send', edit: 'Yes, we ship to Canada.' });
    expect(r.statusCode).toBe(302);
    expect(await taught()).toEqual([]);
  });

  it('ticked, the words that went become the answer to the customer’s question', async () => {
    const id = await asked('How long does shipping to Canada take?', 'About a week.');
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, command: 'send', edit: 'Five to seven working days, tracked.', teach: '1' });
    expect(r.statusCode).toBe(302);
    expect(flashSaid(r, SECRET)).toContain('it is now the answer whenever a customer asks this');
    expect(kicked.at(-1)).toEqual({ conversationId: conv, text: 'Five to seven working days, tracked.' });
    expect(await taught()).toEqual([{ label: 'How long does shipping to Canada take?', content: 'Five to seven working days, tracked.' }]);
    const decided = await tx((x) => sql<{ decision: string }>`select decision from answer_decisions where business_id = ${BIZ}`.execute(x));
    expect(decided.rows.map((d) => d.decision)).toEqual(['taught']);
  });

  it('the same question again keeps the answer first chosen, and says so', async () => {
    const id = await asked('How long does shipping to Canada take?', 'About a week.');
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, command: 'send', edit: 'Ten days.', teach: '1' });
    expect(flashSaid(r, SECRET)).toContain('already has an answer you chose');
    expect((await taught()).map((k) => k.content)).toEqual(['Five to seven working days, tracked.']);
  });

  it('a conversation about one product teaches that product’s answer, not every product’s', async () => {
    const pid = randomUUID();
    await tx(async (x) => {
      await sql`insert into products (id, business_id, sku, name, unit, is_active) values (${pid}, ${BIZ}, ${`TOTE-${RUN}`}, 'Tote', 'pcs', true)`.execute(x);
      await sql`insert into conversation_state (conversation_id, identified_product_id) values (${conv}::uuid, ${pid}::uuid)
                on conflict (conversation_id) do update set identified_product_id = excluded.identified_product_id`.execute(x);
    });
    const id = await asked('Is it machine washable?', 'Yes.');
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, command: 'send', edit: 'Yes, at 30 degrees.', teach: '1' });
    expect(flashSaid(r, SECRET)).toContain('it is now the answer whenever a customer asks this');
    const rows = await tx((x) => sql<{ product_id: string | null; content: string }>`select product_id::text as product_id, content
      from product_knowledge where business_id = ${BIZ} and label = 'Is it machine washable?'`.execute(x).then((q) => q.rows));
    expect(rows).toEqual([{ product_id: pid, content: 'Yes, at 30 degrees.' }]);
    // Asked again about the same product: that product's answer stays.
    const again = await asked('Is it machine washable?', 'Yes.');
    expect(flashSaid(await post(`/app/inbox/${conv}/act`, { draftId: again, command: 'send', edit: 'No.', teach: '1' }), SECRET))
      .toContain('already has an answer you chose');
    await tx((x) => sql`update conversation_state set identified_product_id = null where conversation_id = ${conv}::uuid`.execute(x));
  });
});
