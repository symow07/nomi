import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import { asTenant, purgeBusinesses, type Q } from './books-db.js';

/**
 * JURY FIXES I2–I4 (0267, rule 142) — one customer with Sales, invoices with the owner's terms, the new-invoice form.
 *
 * Through the routes, as an owner in Morocco does it: Books › Customers and suppliers lists, adds (a code of its own,
 * the books' country, an e-mail), makes a books customer FROM a Sales customer (linked, made once), merges two records
 * of one customer (drafts move, the merged one is archived and points at the one kept), and the invoice form takes a
 * discount, prices with tax inside them, the customer's order number and printed terms; a draft is previewed as the
 * PDF the customer would receive. The invoices page keeps the terms and payment details. The accountant reads and
 * changes nothing.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const ADMIN_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && ADMIN_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = `c2f40000-0000-4000-8000-${RUN}0001`;
const CLIENT = `c2f40000-0000-4000-8001-${RUN}0001`;
const CODE = `one-customer-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';

d('Rule 142 · one customer with Sales, terms, the invoice form (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let tenant: pg.Client;
  let owner = '';
  let accountant = '';
  let k: { sales: string; tax: string };
  const as = <T>(fn: (q: Q) => Promise<T>) => asTenant(tenant, BIZ, fn);
  const session = (r: { headers: Record<string, unknown> }) =>
    ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_session=')) ?? '';
  const post = (url: string, body: Record<string, string> = {}, who = owner) => app.inject({ method: 'POST', url, payload: new URLSearchParams(body).toString(),
    headers: { cookie: who, 'content-type': 'application/x-www-form-urlencoded' } });
  const get = (url: string, who = owner) => app.inject({ method: 'GET', url, headers: { cookie: who } });
  const notice = async (r: { headers: Record<string, unknown>; body: string }) => {
    if (!r.headers['location']) return r.body;
    const set = ([] as string[]).concat((r.headers['set-cookie'] as string | string[]) ?? []).map((c) => c.split(';')[0]!).join('; ');
    return (await app.inject({ method: 'GET', url: String(r.headers['location']).split('#')[0]!, headers: { cookie: `${owner}; ${set}` } })).body;
  };
  const parties = async () => (await as((q) => q(`select id::text as id, code, name, email, language, country, client_id::text as client, is_active as active,
    merged_into::text as merged from parties order by code`))).rows as { id: string; code: string; name: string; email: string | null; language: string | null;
    country: string | null; client: string | null; active: boolean; merged: string | null }[];
  const draft = async (party: string, extra: Record<string, string> = {}) => post('/app/books/invoices', { party, issueDate: '2026-10-10', dueDate: '', currency: 'MAD',
    label: 'Order', label0: 'Serum', quantity0: '2', price0: '50', tax0: '', account0: k.sales, ...extra });

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: ADMIN_URL }); await admin.connect();
    tenant = new pg.Client({ connectionString: DATABASE_URL }); await tenant.connect();
    await admin.query(`insert into businesses (id, name, engine, country, currency, books_area) values ($1, $2, 'service', 'MA', 'MAD', true)`, [BIZ, `One customer ${RUN}`]);
    await admin.query(`insert into clients (id, business_id, display_name, email, country, preferred_language) values ($1, $2, 'Salma Benali', 'salma@example.com', 'MA', 'fr')`, [CLIENT, BIZ]);
    k = await as(async (q) => {
      const one = async (s: string, v: unknown[] = []) => (await q(s, v)).rows[0].id as string;
      const acc = (code: string, kind: string) => one(`insert into accounts (business_id, code, name, kind) values (current_business_id(), $1, $1, $2) returning id::text as id`, [code, kind]);
      const receivable = await acc('3421', 'asset'); const sales = await acc('7111', 'income'); const tva = await acc('4455', 'liability');
      const tax = await one(`insert into tax_codes (business_id, code, label, rate, kind, account_id, valid_from) values (current_business_id(), 'TVA20', 'TVA 20 %', 20, 'collected', $1, '2026-01-01') returning id::text as id`, [tva]);
      const ve = await one(`insert into journals (business_id, code, name, kind) values (current_business_id(), 'VE', 'Ventes', 'sales') returning id::text as id`);
      await q(`insert into fiscal_years (business_id, starts_on, ends_on) values (current_business_id(), '2026-01-01', '2026-12-31')`);
      await q(`insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id) values (current_business_id(), $1, $2, $3)`, [ve, receivable, sales]);
      return { sales, tax };
    });
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { addPerson } = await import('../../src/api/web/people.js');
    db = createDb(DATABASE_URL!);
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, factsTtlMs: 0,
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const login = (code: string) => app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
    owner = session(await login(CODE));
    const acct = await addPerson(db, BIZ, SECRET, `Accountant ${RUN}`, 'accountant');
    if (acct.code !== 'added') throw new Error('fixture');
    accountant = session(await login(acct.accessCode));
  });
  afterAll(async () => { await app?.close(); await db?.destroy(); await tenant?.end(); await purgeBusinesses(admin, [BIZ], 'books-one-customer-test'); await admin?.end(); });

  it('CUSTOMERS AND SUPPLIERS: empty, then a customer typed in — its own code, the books\' country, its e-mail; a bad address refused in words', async () => {
    const empty = await get('/app/books/customers');
    expect(empty.statusCode).toBe(200);
    expect(empty.body).toContain('No customer has an invoice yet');
    expect((await get('/app/books/suppliers')).body).toContain('No suppliers yet');
    // Morocco's own fields first; the other countries' behind "Customer abroad".
    const form = (await get('/app/books/customers/new')).body;
    expect(form).toContain('name="ice"');
    expect(form).toContain('Customer abroad');
    expect(await notice(await post('/app/books/parties', { name: 'Atlas Cosmetics', email: 'not-an-address', return: 'customers' }))).toContain('That e-mail address does not look complete.');
    const added = await post('/app/books/parties', { name: 'Atlas Cosmetics', email: 'billing@atlas.example', language: 'fr', return: 'customers' });
    expect(added.statusCode).toBe(302);
    expect(await parties()).toEqual([expect.objectContaining({ code: 'C-0001', name: 'Atlas Cosmetics', email: 'billing@atlas.example', language: 'fr', country: 'MA', client: null, active: true })]);
    expect((await get('/app/books/customers')).body).toContain('Atlas Cosmetics');
  });

  it('FROM CUSTOMERS: a Sales customer becomes ONE books customer, linked, with their name, e-mail, country and language — made once', async () => {
    const r = await post('/app/books/parties/from-customer', { client: CLIENT });
    expect(r.statusCode).toBe(302);
    const made = (await parties()).filter((p) => p.client === CLIENT);
    expect(made).toEqual([expect.objectContaining({ code: 'C-0002', name: 'Salma Benali', email: 'salma@example.com', country: 'MA', language: 'fr', active: true })]);
    expect(String(r.headers['location'])).toBe(`/app/books/customers/${made[0]!.id}`);
    await post('/app/books/parties/from-customer', { client: CLIENT });
    expect((await parties()).filter((p) => p.client === CLIENT)).toHaveLength(1);
    // Another workspace's customer, or none: nothing is made.
    expect((await post('/app/books/parties/from-customer', { client: randomUUID() })).statusCode).toBe(302);
    expect(await parties()).toHaveLength(2);
    expect((await get(`/app/books/customers/${made[0]!.id}`)).body).toContain('Salma Benali');
  });

  it('keeps the invoice open and returns only the active customer for an inline selection', async () => {
    const use = (client: string, cookie = owner) => app.inject({
      method: 'POST', url: '/app/books/parties/from-customer',
      headers: { cookie, accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      payload: new URLSearchParams({ client }).toString(),
    });
    const before = await parties();
    const linked = before.find(p => p.client === CLIENT)!;
    const response = await use(CLIENT);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ id: linked.id, code: linked.code, name: linked.name });
    expect(response.headers['cache-control']).toContain('no-store');
    expect((await use(randomUUID())).statusCode).toBe(422);
    expect((await use(CLIENT, accountant)).statusCode).not.toBe(200);
    expect(await parties()).toEqual(before);
  });

  it('MERGE: two records of one customer — the drafts move, the merged one is archived and points at the one kept; never into itself', async () => {
    const [kept, merged] = await parties();
    const made = await draft(merged!.id);
    expect(made.statusCode).toBe(303);
    const invoice = String(made.headers['location']).split('/').pop()!;
    expect(await notice(await post(`/app/books/parties/${merged!.id}/merge`, { into: merged!.id }))).toContain('Not merged');
    const r = await post(`/app/books/parties/${merged!.id}/merge`, { into: kept!.id });
    expect(String(r.headers['location'])).toBe(`/app/books/customers/${kept!.id}`);
    const after = await parties();
    expect(after.find((p) => p.id === merged!.id)).toMatchObject({ active: false, merged: kept!.id });
    // The link to Sales goes with the merge to the record kept.
    expect(after.find((p) => p.id === kept!.id)).toMatchObject({ active: true, client: CLIENT });
    expect((await as((q) => q(`select party_id::text as p from invoices where id = $1`, [invoice]))).rows[0].p).toBe(kept!.id);
    expect((await get(`/app/books/customers/${merged!.id}`)).body).toContain('This record was merged into another.');
  });

  it('THE INVOICE FORM: a discount, prices with tax inside them, their order number and printed terms — stored, and the draft previewed as its PDF', async () => {
    const [kept] = await parties();
    expect((await draft(kept!.id, { discount0: '100' })).body).toContain('Item 1: a discount is a percentage from 0 to under 100');
    const made = await draft(kept!.id, { price0: '120', tax0: k.tax, discount0: '10', pricesIncludeTax: '1', po: 'PO-77', terms: 'Goods remain ours until paid.' });
    expect(made.statusCode).toBe(303);
    const id = String(made.headers['location']).split('/').pop()!;
    const row = (await as((q) => q(`select i.prices_include_tax as inc, i.po_number as po, i.terms, l.discount_percent::text as disc, l.unit_price::text as price,
      l.net::text as net, l.tax::text as tax from invoices i join invoice_lines l on l.invoice_id = i.id where i.id = $1`, [id]))).rows[0];
    // 120 with 20 % inside is 100 before tax; two of them, less 10 %, is 180, and its tax 36: the customer pays 216.
    expect(row).toEqual({ inc: true, po: 'PO-77', terms: 'Goods remain ours until paid.', disc: '10.00', price: '100.0000', net: '180.00', tax: '36.00' });
    const page = (await get(`/app/books/invoices/${id}`)).body;
    expect(page).toContain('PO-77');
    expect(page).toContain(`/app/books/invoices/${id}/document.pdf`);
    const pdf = await get(`/app/books/invoices/${id}/document.pdf`);
    expect(pdf.statusCode).toBe(200);
    expect(pdf.headers['content-type']).toBe('application/pdf');
    // In the customer's language (Atlas reads French), marked as a draft; the customer never receives a draft.
    expect(pdf.rawPayload.toString('latin1')).toContain('BROUILLON');
    expect(pdf.rawPayload.toString('latin1')).toContain('(PO-77)');
  });

  it('TERMS AND PAYMENT: kept on the invoices page; a new invoice is due on them; 400 days refused', async () => {
    const saved = await post('/app/settings/books/invoices-out', { termsDays: '14', paymentDetails: 'IBAN MA64 0000 0000 0000', paper: 'letter', orderTo: 'customer' });
    expect(saved.statusCode).toBe(302);
    const s = (await as((q) => q(`select payment_terms_days as days, payment_details as pay, paper_size as paper, order_invoice_to as "to", invoice_sending as "on" from books_settings`))).rows[0];
    expect(s).toEqual({ days: 14, pay: 'IBAN MA64 0000 0000 0000', paper: 'letter', to: 'customer', on: false });
    expect((await get('/app/books/invoices/new')).body).toContain('Your terms: 14 days.');
    const refused = await post('/app/settings/books/invoices-out', { termsDays: '400', paymentDetails: '', paper: '', orderTo: 'customer' });
    expect(refused.statusCode).toBe(422);
    expect(refused.body).toContain('Terms are 0 to 365 days');
  });

  it('THE ACCOUNTANT reads the lists and each record, and adds, changes or merges nothing', async () => {
    const before = await parties();
    expect((await get('/app/books/customers', accountant)).statusCode).toBe(200);
    expect((await get(`/app/books/customers/${before[0]!.id}`, accountant)).statusCode).toBe(200);
    await post('/app/books/parties', { name: 'Nope' }, accountant);
    await post(`/app/books/parties/${before[0]!.id}`, { name: 'Renamed' }, accountant);
    await post(`/app/books/parties/${before[0]!.id}/archive`, {}, accountant);
    await post('/app/books/parties/from-customer', { client: CLIENT }, accountant);
    expect(await parties()).toEqual(before);
  });
});
