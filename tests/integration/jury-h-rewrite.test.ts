import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { flashSaid } from './tenant.js';

/**
 * Jury fix H4 (DESK-7) — over Postgres and the real route: the reply box's own tools. The typed words go to the model
 * (a fake here) and come back in the box only when every figure, currency and link survives; the call is Copilot's,
 * on Copilot's part of the ledger and held to Copilot's allowance; "the customer's language" is the customer's; nothing
 * is sent.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd9b0000-0000-4000-8000-${RUN}0001`;
const CODE = `h4-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('H4 · the reply box\'s tools (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let t: typeof import('../../src/core/owner/i18n/messages.js')['t'];
  let cookie = '';
  let conv = '';
  const asked: { action: string; language: string | null; text: string }[] = [];
  const sent: string[] = [];
  let answer = '';

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    ({ t } = await import('../../src/core/owner/i18n/messages.js'));
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [BIZ, `H4 Shop ${RUN}`]);
    const client = (await admin.query(`insert into clients (business_id, display_name, preferred_language) values ($1, 'Camille', 'fr') returning id`, [BIZ])).rows[0].id;
    conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram') returning id::text as id`, [BIZ, client])).rows[0].id;
    await admin.query(`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values ($1, $2, 'inbound', 'text', 'Bonjour, le sérum à la rose est-il disponible ? Je voudrais deux flacons.', now())`, [conv, `h4-${RUN}`]);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async (_b: string, _c: string, text: string) => { sent.push(text); }, kickDrive: async () => {},
      replyRewriter: { rewrite: async (i: { text: string; action: string; language: string | null }) => {
        asked.push({ action: i.action, language: i.language, text: i.text });
        return { text: answer, modelId: 'fake', usage: { inputTokens: 30, outputTokens: 12 } };
      } },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM })).headers['set-cookie'] ?? '').split(';')[0] ?? '';
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  const rewrite = (text: string, action: string) => app.inject({ method: 'POST', url: `/app/conversations/${conv}/copilot/rewrite`,
    payload: `text=${encodeURIComponent(text)}&action=${action}`, headers: { cookie, ...FORM } });
  const box = async () => (await admin.query(`select owner_unsent_reply as t from conversations where id = $1`, [conv])).rows[0].t as string | null;
  const copilot = async () => Number((await admin.query(`select coalesce(sum(copilot_calls), 0) as n from usage_ledger where business_id = $1`, [BIZ])).rows[0].n);

  it('WARMER: the new words are in the box, the call is Copilot\'s, and nothing is sent', async () => {
    answer = 'Yes, of course! The rose serum is $34.90 a bottle, so 2 bottles come to $69.80.';
    const before = await copilot();
    const r = await rewrite('yes 2 bottles $34.90 each = $69.80', 'friendly');
    expect(r.statusCode).toBe(302);
    expect(flashSaid(r, SECRET)).toBe(t('en', 'copilot.flash.rewrite.done'));
    expect(await box()).toBe(answer);
    expect(asked.at(-1)).toEqual({ action: 'friendly', language: null, text: 'yes 2 bottles $34.90 each = $69.80' });
    expect(await copilot()).toBe(before + 1);
    expect(sent).toEqual([]);
  });

  it('A CHANGED FIGURE: the words typed stay in the box, and the owner reads why', async () => {
    answer = 'Yes! 2 bottles for $59.80 with 10% off.';
    const r = await rewrite('yes 2 bottles $34.90 each = $69.80', 'expand');
    expect(flashSaid(r, SECRET)).toBe(t('en', 'copilot.flash.rewrite.refused'));
    expect(await box()).toBe('yes 2 bottles $34.90 each = $69.80');
  });

  it('THE CUSTOMER\'S LANGUAGE is the customer\'s, read from what they wrote', async () => {
    answer = 'Oui, bien sûr ! 2 flacons à $34.90 chacun.';
    await rewrite('yes, 2 bottles at $34.90 each', 'translate');
    expect(asked.at(-1)).toMatchObject({ action: 'translate', language: 'French' });
    expect(await box()).toBe(answer);
  });

  it('WITH COPILOT\'S ALLOWANCE USED, no model is asked and the words stay', async () => {
    await admin.query(`update usage_ledger set copilot_calls = 200, llm_calls = llm_calls + 200 where business_id = $1 and day = (now() at time zone 'UTC')::date`, [BIZ]);
    const n = asked.length;
    const r = await rewrite('thanks!', 'friendly');
    expect(flashSaid(r, SECRET)).toBe(t('en', 'copilot.flash.rewrite.allowance'));
    expect(asked.length).toBe(n);
    expect(await box()).toBe('thanks!');
  });
});
