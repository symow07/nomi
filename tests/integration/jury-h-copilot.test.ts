import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import type { AdvisorModel } from '../../src/llm/ports.js';
import type { Db } from '../../src/db/client.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';
import { conversationUrl } from '../../src/core/owner/addresses.js';

/**
 * Jury fixes, thread H (Copilot), PR 1, through the real app and the real database:
 *   · H2 (DESK-36) — a starting question is answered from the records with NO model call, nothing on the ledger, and
 *     the line under it says it used no credits;
 *   · H1 (DESK-7) — beside a conversation, Copilot answers from the business's taught answers (H4) and from what was
 *     told customers before (H5), each with where it comes from, and offers "Add to reply"; "this customer" is the one
 *     beside it;
 *   · H3 (DESK-9) — those calls are written as Copilot's part of the ledger.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = randomUUID();
const CODE = `jury-h-${RUN}`;
const SECRET = 'a-jury-h-copilot-session-secret-of-enough-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('jury fix H · Copilot answers from the workspace, at its own cost (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db;
  let admin: pg.Client;
  let app: import('fastify').FastifyInstance;
  let owner = '';
  let conversation = '';
  let other = '';
  const name = `Noor ${RUN}`;
  const calls: string[] = [];
  /** The scripted model: the entry the test names next, and a phrasing that is the facts themselves. */
  let next: string | null = null;
  const model: AdvisorModel = {
    recognise: async () => { calls.push('recognise'); return { pick: next ? { id: next, period: null, customer: null, product: null, reference: null } : null, usage: { inputTokens: 500, outputTokens: 20 } }; },
    phrase: async ({ facts }) => { calls.push('phrase'); return { text: facts.join(' '), usage: { inputTokens: 300, outputTokens: 60 } }; },
  };
  const ledger = async () => (await admin.query(
    `select coalesce(sum(llm_calls), 0)::int as calls, coalesce(sum(copilot_calls), 0)::int as copilot from usage_ledger where business_id = $1`, [BIZ])).rows[0] as { calls: number; copilot: number };
  const pane = (q: string) => app.inject({ method: 'POST', url: `/app/inbox/${conversation}/copilot?fragment=1`, headers: { cookie: owner, ...FORM }, payload: new URLSearchParams({ q }).toString() });

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL }); await admin.connect();
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [BIZ, `Jury H ${RUN}`]);
    const client = (await admin.query(`insert into clients (business_id, display_name, phone) values ($1, $2, $3) returning id::text as id`,
      [BIZ, name, `+3363${Math.floor(Math.random() * 1e7)}`])).rows[0].id as string;
    const otherClient = (await admin.query(`insert into clients (business_id, display_name, phone) values ($1, $2, $3) returning id::text as id`,
      [BIZ, `Ines ${RUN}`, `+3364${Math.floor(Math.random() * 1e7)}`])).rows[0].id as string;
    conversation = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram') returning id::text as id`, [BIZ, client])).rows[0].id;
    other = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram') returning id::text as id`, [BIZ, otherClient])).rows[0].id;
    await admin.query(`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values
      ($1, $3 || '-1', 'inbound', 'text', 'Can I send the serum back if it does not suit me?', now() - interval '3 days'),
      ($1, $3 || '-2', 'outbound', 'text', 'Yes: returns are free within 30 days for unopened items.', now() - interval '3 days' + interval '2 minutes'),
      ($2, $3 || '-3', 'inbound', 'text', 'hello', now() - interval '1 hour')`, [other, conversation, RUN]);
    await admin.query(`insert into product_knowledge (business_id, product_id, kind, label, content) values
      ($1, null, 'faq', 'Return policy', 'Unopened items can be returned free of charge within 30 days.')`, [BIZ]);
    const { createDb, createReadOnlyDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      advisorDb: createReadOnlyDb(DATABASE_URL!), advisorModel: model, advisorProvider: { name: 'Scripted', model: 'scripted' },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const r = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM });
    owner = String(r.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(owner).not.toBe('');
  }, 90_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('H2 · a starting question, from its card or typed, is answered from the records: no model, nothing spent, "no credits"', async () => {
    calls.length = 0;
    const before = await ledger();
    for (const payload of [{ q: t('en', 'advisor.example.1'), known: 'advisor.example.1' }, { q: 'who has gone quiet' }]) {
      const r = await app.inject({ method: 'POST', url: '/app/advisor', headers: { cookie: owner, ...FORM }, payload: new URLSearchParams(payload).toString() });
      expect(r.statusCode).toBe(200);
      expect(r.body).not.toContain(esc(t('en', 'advisor.failed')));
      expect(r.body).toContain(esc(t('en', 'copilotCost.free', { left: '200', cap: '200' })));
    }
    // The same beside a conversation, typed in the question's words.
    const p = await pane(t('en', 'advisor.example.1'));
    expect(p.body).not.toContain(esc(t('en', 'advisor.failed')));
    expect(calls).toEqual([]);
    expect(await ledger()).toEqual(before);
  });

  it('H1 · "what is our return policy?" beside a conversation: the taught answer, where it comes from, "Add to reply", the cost', async () => {
    calls.length = 0; next = 'H4';
    const before = await ledger();
    const r = await pane('What is our return policy?');
    expect(r.statusCode).toBe(200);
    expect(calls).toEqual(['recognise', 'phrase']);
    expect(r.body).toContain('Return policy: Unopened items can be returned free of charge within 30 days.');
    expect(r.body).toContain('<a href="/app/knowledge"><bdi>Return policy</bdi></a>');
    expect(r.body).toContain('data-copilot-insert');
    expect(r.body).toContain(esc(t('en', 'copilotCost.other', { n: '2', left: '198', cap: '200' })));
    // H3 — both calls are Copilot's part; the assistant's allowance does not see them.
    const after = await ledger();
    expect({ calls: after.calls - before.calls, copilot: after.copilot - before.copilot }).toEqual({ calls: 2, copilot: 2 });
  });

  it('H1 · "what did we tell customers about returns?": the business\'s own past reply, linked to its conversation', async () => {
    calls.length = 0; next = 'H5';
    const r = await pane('What did we tell customers about returns?');
    expect(r.body).toContain('returns are free within 30 days for unopened items.');
    expect(r.body).toContain(`Ines ${RUN}`);
    expect(r.body).toContain(`href="${esc(conversationUrl(other))}"`);
    // What a customer wrote is never read here.
    expect(r.body).not.toContain('Can I send the serum back');
  });

  it('H1 · a question about one customer with no name is about the customer beside it', async () => {
    calls.length = 0; next = 'A4';
    const r = await pane('When did they last write?');
    expect(r.statusCode).toBe(200);
    expect(r.body).toContain(name);
    expect(r.body).not.toContain(esc(t('en', 'copilot.unknown')));
  });

  it('H1 · nothing taught answers it: the fixed sentence, and the model is not asked to word it', async () => {
    calls.length = 0; next = 'H4';
    const r = await pane('Do you ship to Iceland by drone?');
    expect(r.body).toContain(esc(t('en', 'advisor.none.knowledgeAbout')));
    expect(calls).toEqual(['recognise']);
  });
});
