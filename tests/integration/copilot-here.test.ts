import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import type { AdvisorModel } from '../../src/llm/ports.js';
import type { Db } from '../../src/db/client.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';
import { HERE_FOR_MODEL } from '../../src/advisor/here.js';

/**
 * Rule 189 (the owner, 2026-12-15) — COPILOT KNOWS THE PAGE IT IS OPENED FROM, through the real app and database:
 *   · "which page am I on?" (P1) names the page, and on a page about one record, that record, then the page's facts;
 *   · "how many products are there?" on Products is answered with the count;
 *   · on a customer's, a product's or an order's page, a question that names none of them is about the one on screen;
 *   · the model is told the kind of page only (never an id or a name);
 *   · a record of another workspace in the address finds nothing: the page's name alone.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = randomUUID();
const ELSEWHERE = randomUUID();
const CODE = `here-${RUN}`;
const SECRET = 'a-copilot-here-session-secret-of-enough-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('rule 189 · Copilot knows the page it is opened from (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db;
  let admin: pg.Client;
  let app: import('fastify').FastifyInstance;
  let owner = '';
  let client = ''; let conversation = ''; let serum = ''; let order = ''; let stranger = '';
  const mia = `Mia ${RUN}`;
  const ref = `ORD-${RUN.toUpperCase()}`;
  /** The scripted model: the entry the test names next; it never words an answer, so the facts themselves are shown. */
  let next: string | null = null;
  const seen: { page?: string | undefined; customer?: string | null }[] = [];
  const model: AdvisorModel = {
    recognise: async (input) => {
      seen.push({ page: input.page });
      return { pick: next ? { id: next, period: null, customer: null, product: null, reference: null } : null, usage: { inputTokens: 10, outputTokens: 5 } };
    },
    phrase: async () => ({ text: null, usage: { inputTokens: 10, outputTokens: 5 } }),
  };
  const side = (from: string, q: string) => app.inject({ method: 'POST', url: '/app/advisor', headers: { cookie: owner, ...FORM },
    payload: new URLSearchParams({ q, panel: '1', from }).toString() });

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL }); await admin.connect();
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en'), ($3, $4, 'en')`, [BIZ, `Here ${RUN}`, ELSEWHERE, `Elsewhere ${RUN}`]);
    client = (await admin.query(`insert into clients (business_id, display_name, phone) values ($1, $2, $3) returning id::text as id`,
      [BIZ, mia, `+3365${Math.floor(Math.random() * 1e7)}`])).rows[0].id;
    conversation = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram') returning id::text as id`, [BIZ, client])).rows[0].id;
    await admin.query(`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
      values ($1, $2, 'inbound', 'text', 'Hello, is the serum in stock?', now() - interval '1 hour')`, [conversation, `${RUN}-1`]);
    const product = async (sku: string, name: string, price: number | null) => {
      const id = (await admin.query(`insert into products (business_id, sku, name, unit, is_active) values ($1, $2, $3, 'bottle', true) returning id::text as id`,
        [BIZ, sku, name])).rows[0].id as string;
      if (price !== null) await admin.query(`insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values ($1, 1, $2, 'USD')`, [id, price]);
      return id;
    };
    serum = await product(`S-${RUN}`, `Glow serum ${RUN}`, 34);
    await product(`C-${RUN}`, `Night cream ${RUN}`, 28);
    await product(`M-${RUN}`, `Lip mask ${RUN}`, null);
    order = (await admin.query(`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, total_value_usd, currency, status, confirmed_at)
      values ($1, $2, $3, $4, $5, 2, 'bottle', 68, 'USD', 'confirmed', now()) returning id::text as id`, [ref, BIZ, client, conversation, serum])).rows[0].id;
    stranger = (await admin.query(`insert into clients (business_id, display_name, phone) values ($1, $2, $3) returning id::text as id`,
      [ELSEWHERE, `Stranger ${RUN}`, `+3366${Math.floor(Math.random() * 1e7)}`])).rows[0].id;
    await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'instagram')`, [ELSEWHERE, stranger]);
    const { createDb, createReadOnlyDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Nomi', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      advisorDb: createReadOnlyDb(DATABASE_URL!), advisorModel: model, advisorProvider: { name: 'Scripted', model: 'scripted' },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const r = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM });
    owner = String(r.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(owner).not.toBe('');
  }, 90_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('"which page am I on?" on Products: the page, and its facts, the count first; the model is told "Products" and nothing else', async () => {
    seen.length = 0; next = 'P1';
    const r = await side('/app/products', 'Which page am I on?');
    expect(r.statusCode).toBe(200);
    expect(seen).toEqual([{ page: HERE_FOR_MODEL.products }]);
    expect(r.body).toContain(esc(t('en', 'here.on', { page: t('en', 'here.page.products') })));
    expect(r.body).toContain(esc(t('en', 'here.k.products', { n: '3' })));
    expect(r.body).toContain(`Glow serum ${RUN}`);
  });

  it('"how many products are there?" on Products: the count', async () => {
    seen.length = 0; next = 'F1';
    const r = await side('/app/products', 'How many products are there?');
    expect(seen).toEqual([{ page: HERE_FOR_MODEL.products }]);
    expect(r.body).toContain(esc(t('en', 'here.k.products', { n: '3' })));
  });

  it('on a customer\'s record, "which page?" names them, and a question about one customer with no name is about them', async () => {
    seen.length = 0; next = 'P1';
    const page = await side(`/app/customers/${client}`, 'What am I looking at?');
    expect(seen[0]?.page).toBe(HERE_FOR_MODEL.customer);
    expect(page.body).toContain(esc(t('en', 'here.on.customer', { name: mia })));
    next = 'A3';
    const about = await side(`/app/customers/${client}`, 'What did this customer buy?');
    expect(about.body).toContain(esc(t('en', 'advisor.k.card.name', { name: mia })));
    expect(about.body).not.toContain(esc(t('en', 'advisor.none.whichCustomer')));
    // The model is never given the customer's name or id: only the kind of page.
    expect(JSON.stringify(seen)).not.toContain(client);
    expect(JSON.stringify(seen)).not.toContain(mia);
  });

  it('on a product\'s page, "how much is it?" is that product alone (no count, no other product)', async () => {
    next = 'F1';
    const r = await side(`/app/products/${serum}`, 'How much is it?');
    expect(r.body).toContain(`Glow serum ${RUN}`);
    expect(r.body).not.toContain(`Night cream ${RUN}`);
    expect(r.body).not.toContain(esc(t('en', 'here.k.products', { n: '3' })));
  });

  it('on an order\'s page, "where is this order?" is that order', async () => {
    next = 'D11';
    const r = await side(`/app/orders/${order}`, 'Where is this order?');
    expect(r.body).toContain(ref);
    expect(r.body).not.toContain(esc(t('en', 'advisor.none.whichOrder')));
  });

  it('on the Inbox, "which page?" is the Inbox and what needs the owner there', async () => {
    next = 'P1';
    const r = await side('/app/inbox', 'Which page is this?');
    expect(r.body).toContain(esc(t('en', 'here.on', { page: t('en', 'here.page.inbox') })));
  });

  it('a page the advisor reads nothing of (Books, Settings): its name alone', async () => {
    next = 'P1';
    for (const [from, kind] of [['/app/books/invoices', 'invoices'], ['/app/settings/business', 'settings']] as const) {
      const r = await side(from, 'Which page am I on?');
      expect(r.body).toContain(esc(t('en', 'here.on', { page: t('en', `here.page.${kind}`) })));
    }
  });

  it('asked on Copilot\'s own page: that page', async () => {
    seen.length = 0; next = 'P1';
    const r = await app.inject({ method: 'POST', url: '/app/advisor', headers: { cookie: owner, ...FORM }, payload: new URLSearchParams({ q: 'Which page am I on?' }).toString() });
    expect(seen).toEqual([{ page: HERE_FOR_MODEL.copilot }]);
    expect(r.body).toContain(esc(t('en', 'here.on', { page: t('en', 'here.page.copilot') })));
  });

  it('another workspace\'s customer in the address finds nothing: the page\'s name alone, never their name', async () => {
    next = 'P1';
    const r = await side(`/app/customers/${stranger}`, 'Which page am I on?');
    expect(r.body).toContain(esc(t('en', 'here.on', { page: t('en', 'here.page.customer') })));
    expect(r.body).not.toContain(`Stranger ${RUN}`);
  });

  it('opened over no page it knows: the fixed sentence', async () => {
    next = 'P1';
    const r = await side('https://elsewhere.example/app', 'Which page am I on?');
    expect(r.body).toContain(esc(t('en', 'here.none')));
  });

  it('beside a conversation: "which page am I on?" is the conversation with that customer', async () => {
    seen.length = 0; next = 'P1';
    const r = await app.inject({ method: 'POST', url: `/app/inbox/${conversation}/copilot?fragment=1`, headers: { cookie: owner, ...FORM },
      payload: new URLSearchParams({ q: 'Which page am I on?' }).toString() });
    expect(r.statusCode).toBe(200);
    expect(seen).toEqual([{ page: HERE_FOR_MODEL.conversation }]);
    expect(r.body).toContain(esc(t('en', 'here.on.conversation', { name: mia })));
  });
});
