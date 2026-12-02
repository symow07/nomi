import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';

/**
 * Jury fix D5 (DESK-29, AGENT-6) — the draft card's own fixes, over Postgres and the owner's routes:
 *
 *   - Remove takes the claim's clause out of the box and keeps what is left as the owner's edit; nothing is sent;
 *   - a claim or a figure the box no longer holds is said to be gone, and nothing is written;
 *   - "It's right — save it" allows the claim where the claims guard reads it, with a line on the trail;
 *   - "Remove 'CE certified' and send" sends the reply without it, through the one approval path;
 *   - one that cannot come out cleanly (its clause carries the price) sends nothing, and the box is kept.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd5f0000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D5 · the draft card’s Remove, save and Remove-and-send (requires DATABASE_URL)', () => {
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
    await tx((x) => sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Draft Fixes', 'en')
                        on conflict (id) do nothing`.execute(x));
    await tx(async (x) => {
      const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine, is_active)
                values (${BIZ}, 'instagram', ${`ig-d5-${RUN}`}, 'd5-secret', 'service', true)`.execute(x);
      const c = await ensureConversation(x, b.value, `ig-d5-buyer-${RUN}`, 'Anna', 'instagram');
      conv = c.conversationId;
      await sql`update client_channels set last_inbound_at = now() - interval '1 minute' where client_id = ${c.clientId}`.execute(x);
      await sql`update conversations set assigned_to = null where id = ${conv}::uuid`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `d5-${RUN}`;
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

  const DRAFT = 'Hi Anna! Our tote is ready in a week, CE certified. Want one?';

  it('the card says it in a whole sentence, and "Remove … and send" is the strong button', async () => {
    await newDraft(DRAFT);
    const html = await page();
    expect(html).toContain('You have not confirmed');
    expect(html).toContain('name="cut" value="claim:certification:CE"');
    expect(html).toContain('name="vouch" value="certification:CE"');
    expect(html).toMatch(/class="btn send needs" type="submit" name="command" value="cutsend">Remove [^<]*CE certified[^<]* and send</);
  });

  it('Remove takes the clause out and keeps the rest as the owner’s edit; nothing is sent', async () => {
    const id = (await tx((x) => sql<{ id: string }>`select id::text as id from drafts where conversation_id = ${conv}::uuid and status = 'pending'`.execute(x))).rows[0]!.id;
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, cut: 'claim:certification:CE', edit: DRAFT });
    expect(r.statusCode).toBe(302);
    expect(flashSaid(r, SECRET)).toContain('Taken out of the reply');
    expect(await draftRow(id)).toEqual({ status: 'pending', owner_edit: 'Hi Anna! Our tote is ready in a week. Want one?', sent_text: null });
    expect(kicked).toEqual([]);
    const html = await page();
    expect(editBox(html)).toBe('Hi Anna! Our tote is ready in a week. Want one?');
    expect(html).not.toContain('name="cut" value="claim:certification:CE"');
    // The box no longer holds it: pressed again, it is gone, and nothing is written.
    const again = await post(`/app/inbox/${conv}/act`, { draftId: id, cut: 'claim:certification:CE', edit: 'Hi Anna! Our tote is ready in a week. Want one?' });
    expect(flashSaid(again, SECRET)).toContain('no longer in the reply');
    await closeOthers();
  });

  it('"Remove … and send" sends the reply without the claim, through the one path', async () => {
    const id = await newDraft(DRAFT);
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, command: 'cutsend', edit: DRAFT });
    expect(r.statusCode).toBe(302);
    expect(kicked).toEqual([{ conversationId: conv, text: 'Hi Anna! Our tote is ready in a week. Want one?' }]);
    const row = await draftRow(id);
    expect(row.status).toBe('edited');
    expect(row.sent_text).toBe('Hi Anna! Our tote is ready in a week. Want one?');
    expect(await allowed('CE')).toBeNull();   // removing it allowed nothing
  });

  it('one whose clause carries the price sends nothing, and the box is kept', async () => {
    const text = 'It is $1.45/pc FOB Ningbo, ready in a week.';
    const id = await newDraft(text);
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, command: 'cutsend', edit: text });
    expect(flashSaid(r, SECRET)).toContain('Not sent');
    expect(kicked).toHaveLength(1);
    expect((await draftRow(id)).status).toBe('pending');
    // On the card, there is no strong button: "Send as written" stays, plain.
    const html = await page();
    expect(html).not.toContain('value="cutsend"');
    expect(html).toContain('value="send">Send as written</button>');
    await closeOthers();
  });

  it('"It’s right — save it" allows the claim, on the trail; the warning goes, and Send is Send again', async () => {
    const id = await newDraft(DRAFT);
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, vouch: 'certification:CE', edit: DRAFT });
    expect(flashSaid(r, SECRET)).toContain('may say this from now on');
    expect(await allowed('CE')).toBe(true);
    const trail = await tx((x) => sql<{ detail: { field: string; key: string; via: string } }>`
      select detail from channel_audit where business_id = ${BIZ} and action = 'selling_set' order by at desc limit 1`.execute(x));
    expect(trail.rows[0]!.detail).toMatchObject({ field: 'claim', key: 'CE', via: 'draft_card' });
    expect((await draftRow(id)).owner_edit).toBeNull();   // the box was the draft: nothing kept as an edit
    const html = await page();
    expect(html).not.toContain('name="cut" value="claim:certification:CE"');
    expect(html).toContain('class="btn send needs" type="submit" name="command" value="send">Send</button>');
    // A claim the box does not make is never allowed from here.
    const odd = await post(`/app/inbox/${conv}/act`, { draftId: id, vouch: 'certification:FDA', edit: DRAFT });
    expect(flashSaid(odd, SECRET)).toContain('no longer in the reply');
    expect(await allowed('FDA')).toBeNull();
  });

  it('about one product, "It’s right — save it" allows the claim for that product alone', async () => {
    await closeOthers();
    const pid = randomUUID();
    await tx(async (x) => {
      await sql`insert into products (id, business_id, sku, name, unit, is_active) values (${pid}, ${BIZ}, ${`BAG-${RUN}`}, 'Bag', 'pcs', true)`.execute(x);
      await sql`insert into conversation_state (conversation_id, identified_product_id) values (${conv}::uuid, ${pid}::uuid)
                on conflict (conversation_id) do update set identified_product_id = excluded.identified_product_id`.execute(x);
    });
    const text = 'Our bag is ready in a week, and BSCI audited. Want one?';
    const id = await newDraft(text);
    const html = await page();
    const key = /name="vouch" value="([^"]+)"/.exec(html)?.[1];
    expect(key).toBeTruthy();
    const r = await post(`/app/inbox/${conv}/act`, { draftId: id, vouch: key!, edit: text });
    expect(flashSaid(r, SECRET)).toContain('Saved for this product');
    const [kind, claim] = key!.split(':');
    expect(await allowed(claim!)).toBeNull();   // nothing allowed for every product
    const own = await tx((x) => sql<{ allowed: boolean }>`select allowed from product_claims
      where product_id = ${pid}::uuid and kind = ${kind!} and claim_key = ${claim!}`.execute(x).then((q) => q.rows));
    expect(own).toEqual([{ allowed: true }]);
    await tx((x) => sql`update conversation_state set identified_product_id = null where conversation_id = ${conv}::uuid`.execute(x));
    await closeOthers();
  });
});
