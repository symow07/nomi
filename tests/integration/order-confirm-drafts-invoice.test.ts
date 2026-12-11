import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'kysely';
import { randomUUID, createHmac } from 'node:crypto';
import { offlineModels } from '../pipeline/fakes.js';

/**
 * A CONFIRMED ORDER DRAFTS ITS INVOICE BY ITSELF (the owner, 2026-11-30: "Draft it automatically").
 *
 * The owner's tap on "Confirm the order" drafts the order's invoice in Books in the same transaction
 * (db/booksOrders.ts, `draftInvoiceOnConfirm`). A draft only: no number, nothing posted. It is made out to ONE
 * stand-in customer the books hold under the code ORDERS — never to the chat customer, whose name is never written
 * into the books (docs/history/PHASE-5.md, decision 17). And nothing the books refuse can stop the order: with the books not
 * set up, or the stand-in switched off, the order is confirmed and told to the customer all the same, and waits on
 * "Orders into the books" as before. Through the production composition (`buildProduction`), by the page's own route.
 *
 * Jury fix I2 (0267, rule 142): the stand-in is now one of two choices (`books_settings.order_invoice_to`). Workspaces
 * that had books before 0267 keep it, so these tests set it; the last one switches to the order's own customer — one
 * books customer linked to the Sales customer, drafted with the order's items and due on the owner's terms.
 */
const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd820000-0000-4000-8000-${RUN}0001`;
const PID = `dd820000-0000-4000-8001-${RUN}0001`;
const CLIENT = `dd820000-0000-4000-8002-${RUN}0001`;
const conv = (n: number) => `dd820000-0000-4000-8003-${RUN}${String(n).padStart(4, '0')}`;
const BUYER = `Mina Okafor ${RUN}`;
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
type Tx = import('../../src/db/client.js').Tx;

d('Confirm the order: its invoice is drafted in Books (requires DATABASE_URL)', { timeout: 120_000 }, () => {
  let prod: import('../../src/main.js').Production;
  let cookie = '';
  let staff = '';
  const proposals: string[] = [];
  const q = async <T>(fn: (tx: Tx) => Promise<T>) => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(prod.db, b.value, fn);
  };
  /** What one conversation holds after a tap: its order, the message queued for the customer, and the order's invoices. */
  const after = (n: number) => q(async (tx) => {
    const order = (await sql<{ id: string; reference: string; status: string }>`select id::text as id, order_reference as reference, status from orders
      where conversation_id = ${conv(n)}::uuid`.execute(tx)).rows;
    const sent = (await sql<{ body: string }>`select body from outbound_messages where conversation_id = ${conv(n)}::uuid order by seq`.execute(tx)).rows.map((r) => r.body);
    const invoices = order[0] ? (await sql<{ id: string; state: string; number: number | null; entry: string | null; currency: string; label: string | null;
      total: string; code: string; party: string; lines: number; line: string; tax: string | null; by: string }>`
      select i.id::text as id, i.state, i.number, i.entry_id::text as entry, i.currency, i.label, invoice_total(i.id)::text as total, p.code, p.name as party,
             (select count(*)::int from invoice_lines l where l.invoice_id = i.id) as lines,
             (select l.label from invoice_lines l where l.invoice_id = i.id order by l.line_no limit 1) as line,
             (select l.tax_code_id::text from invoice_lines l where l.invoice_id = i.id order by l.line_no limit 1) as tax, i.created_by as by
        from invoices i join parties p on p.id = i.party_id where i.source_order_id = ${order[0].id}::uuid`.execute(tx)).rows : [];
    return { order, sent, invoices };
  });
  const parties = () => q(async (tx) => (await sql<{ code: string; name: string; kind: string; active: boolean }>`
    select code, name, kind, is_active as active from parties where business_id = ${BIZ}::uuid order by code`.execute(tx)).rows);
  const confirm = (n: number, who = cookie) => prod.app.inject({ method: 'POST', url: `/app/inbox/${conv(n)}/order/confirm`, headers: { cookie: who, ...FORM },
    payload: new URLSearchParams({ proposalId: proposals[n]! }).toString() });
  /** The notice on the page the tap lands on: its tone and its words, marks of direction taken out. */
  const notice = async (res: { headers: Record<string, unknown> }, who = cookie) => {
    const flash = ([] as string[]).concat(res.headers['set-cookie'] as string | string[]).map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_flash='))!;
    const page = await prod.app.inject({ method: 'GET', url: String(res.headers['location']).split('#')[0]!, headers: { cookie: `${who}; ${flash}` } });
    expect(page.statusCode).toBe(200);
    const m = /<div class="flash( bad)?[^"]*" role="(?:alert|status)"[^>]*>([\s\S]*?)<\/div>/.exec(page.body);
    return { bad: Boolean(m?.[1]), html: (m?.[2] ?? '').replace(/[\u2066-\u2069]/g, '') };
  };
  const ordersPage = async () => (await prod.app.inject({ method: 'GET', url: '/app/books/orders', headers: { cookie } })).body;

  beforeAll(async () => {
    const { buildProduction } = await import('../../src/main.js');
    const { whatsappSimulator } = await import('../../src/channels/whatsapp/simulator.js');
    const { createDb, withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const sim = whatsappSimulator([], { tag: `oci${RUN}` });
    const setup = createDb(DATABASE_URL!);
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    await withTenantTx(setup, b.value, async (t) => {
      await sql`insert into businesses (id, name, engine, books_area) values (${BIZ}, 'Order Invoice', 'service', true) on conflict (id) do nothing`.execute(t);
      await sql`insert into channels (business_id, kind, status, display_phone, connected_at, activated_at, activated_by, pilot_mode)
                values (${BIZ}, 'whatsapp', 'connected', '+86 579****0082', now(), now(), 'test', false)`.execute(t);
      await sql`insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine)
                values (${BIZ}, 'whatsapp', ${sim.phoneNumberId}, 'sim-test', 'service')`.execute(t);
      // Sold by the item, with no minimum: a shop's product, and the unit whose word changes with the count.
      await sql`insert into products (id, business_id, sku, name, unit, moq, is_active)
                values (${PID}, ${BIZ}, ${'OI-' + RUN}, 'Lip tint', 'item', null, true)`.execute(t);
      await sql`insert into price_tiers (product_id, min_qty, max_qty, unit_price_usd, currency) values (${PID}, 1, null, 12.50, 'USD')`.execute(t);
      await sql`insert into clients (id, business_id, display_name, email) values (${CLIENT}, ${BIZ}, ${BUYER}, 'mina@example.com')`.execute(t);
      await sql`insert into client_channels (client_id, channel, channel_user_id, last_inbound_at) values (${CLIENT}, 'whatsapp', ${'9719' + RUN.replace(/\D/g, '1').slice(0, 7)}, now())`.execute(t);
      // Four conversations, each with a customer's "yes" waiting (a conversation holds one open order).
      for (const n of [0, 1, 2, 3, 4, 5, 6, 7]) {
        await sql`insert into conversations (id, business_id, client_id, channel, phase) values (${conv(n)}, ${BIZ}, ${CLIENT}, 'whatsapp', 'confirmation')`.execute(t);
        proposals[n] = (await sql<{ id: string }>`insert into order_proposals (business_id, conversation_id, client_id, product_id, quantity, unit, unit_price, total, currency, client_email)
          values (${BIZ}, ${conv(n)}, ${CLIENT}, ${PID}, 2, 'item', 12.50, 25, 'USD', 'mina@example.com') returning id::text as id`.execute(t)).rows[0]!.id;
      }
    });
    await setup.destroy();
    process.env['PILOT_BUSINESS_ID'] = BIZ;
    prod = await buildProduction({
      provider: 'meta', DATABASE_URL: DATABASE_URL!, ANTHROPIC_API_KEY: 'test-key-not-real-just-shape-valid',
      META_WHATSAPP_ACCESS_TOKEN: 'meta-token-not-real-shape-ok', META_WHATSAPP_PHONE_NUMBER_ID: sim.phoneNumberId,
      META_WHATSAPP_BUSINESS_ACCOUNT_ID: '987654321098765', META_APP_SECRET: 'meta-app-secret-not-real', META_GRAPH_API_VERSION: 'v23.0',
      WEBHOOK_VERIFY_TOKEN: 'oci-verify-token-xx', CREDENTIAL_KEY: 'b'.repeat(64), PORT: 0,
    }, { adapter: sim.adapter, logger: false, models: offlineModels() });
    const login = await prod.app.inject({ method: 'POST', url: '/login', headers: FORM, payload: `code=${encodeURIComponent(prod.ownerAccessCode)}` });
    cookie = String(login.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
    // A member of staff: records orders, and the books are closed to them.
    const { addPerson } = await import('../../src/api/web/people.js');
    const secret = createHmac('sha256', 'b'.repeat(64)).update('yf-web-session').digest('hex');
    const st = await addPerson(prod.db, BIZ, secret, `Staff ${RUN}`, 'team');
    if (st.code !== 'added') throw new Error(`staff fixture: ${st.code}`);
    const sl = await prod.app.inject({ method: 'POST', url: '/login', headers: FORM, payload: `code=${encodeURIComponent(st.accessCode)}` });
    staff = ([] as string[]).concat(sl.headers['set-cookie'] as string | string[]).map((x) => String(x).split(';')[0]!).find((x) => x.startsWith('yf_session=')) ?? '';
    expect(staff).not.toBe('');
  }, 60_000);
  afterAll(async () => { await prod?.close(); });

  it('BOOKS NOT SET UP: the order is confirmed and the customer told; nothing is drafted, no stand-in is made, and the order waits in Books', async () => {
    const res = await confirm(0);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(0);
    expect(got.order).toHaveLength(1);
    expect(got.order[0]!.status).toBe('confirmed');
    // The customer's message counts the unit: "2 items", never "2 item".
    expect(got.sent).toHaveLength(1);
    expect(got.sent[0]).toContain('2 items of Lip tint');
    expect(got.invoices).toEqual([]);
    expect(await parties()).toEqual([]);
    const said = await notice(res);
    expect(said.bad).toBe(false);
    expect(said.html).toContain('Order confirmed');
    expect(said.html).not.toContain('invoice');
    expect(await ordersPage()).toContain(got.order[0]!.reference);
  });

  it('BOOKS SET UP: one draft invoice for the order — its reference, its total, no tax, no number, nothing posted — for the stand-in, and the notice opens it', async () => {
    await q(async (tx) => {
      const one = async (s: ReturnType<typeof sql<{ id: string }>>) => (await s.execute(tx)).rows[0]!.id;
      const receivable = await one(sql<{ id: string }>`insert into accounts (business_id, code, name, kind) values (${BIZ}::uuid, '1100', 'Receivable', 'asset') returning id::text as id`);
      const sales = await one(sql<{ id: string }>`insert into accounts (business_id, code, name, kind) values (${BIZ}::uuid, '4000', 'Sales', 'income') returning id::text as id`);
      const journal = await one(sql<{ id: string }>`insert into journals (business_id, code, name, kind) values (${BIZ}::uuid, 'SA', 'Sales', 'sales') returning id::text as id`);
      await sql`insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id, order_invoice_to)
        values (${BIZ}::uuid, ${journal}::uuid, ${receivable}::uuid, ${sales}::uuid, 'stand_in')
        on conflict (business_id) do update set sales_journal_id = excluded.sales_journal_id, receivable_account_id = excluded.receivable_account_id,
          sales_account_id = excluded.sales_account_id, order_invoice_to = 'stand_in'`.execute(tx);
    });
    const entriesBefore = await q(async (tx) => (await sql<{ n: number }>`select count(*)::int as n from journal_entries where business_id = ${BIZ}::uuid`.execute(tx)).rows[0]!.n);
    const res = await confirm(1);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(1);
    expect(got.order).toHaveLength(1);
    expect(got.sent).toHaveLength(1);
    expect(got.invoices).toHaveLength(1);
    const inv = got.invoices[0]!;
    expect(inv).toMatchObject({ state: 'draft', number: null, entry: null, currency: 'USD', label: got.order[0]!.reference,
      code: 'ORDERS', party: 'Order customer', lines: 1, line: 'Lip tint', tax: null });
    // Rule 142: the line names what was sold (the order's own lines when they carry prices), the label keeps the reference.
    expect(Number(inv.total)).toBe(25);
    // A draft posts nothing.
    expect(await q(async (tx) => (await sql<{ n: number }>`select count(*)::int as n from journal_entries where business_id = ${BIZ}::uuid`.execute(tx)).rows[0]!.n)).toBe(entriesBefore);
    // The books hold the stand-in and nobody else: the chat customer's name is nowhere in them.
    expect(await parties()).toEqual([{ code: 'ORDERS', name: 'Order customer', kind: 'customer', active: true }]);
    // The notice: good news, both sentences, and a door to the draft — which opens, and is a draft.
    const said = await notice(res);
    expect(said.bad).toBe(false);
    expect(said.html).toContain('Order confirmed');
    expect(said.html).toContain('Its invoice is drafted in Books');
    expect(said.html).toContain(`href="/app/books/invoices/${inv.id}"`);
    const page = await prod.app.inject({ method: 'GET', url: `/app/books/invoices/${inv.id}`, headers: { cookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('Order customer');
    expect(page.body).not.toContain(BUYER);
    // It is in the books now, so it no longer waits on "Orders into the books"; the first order, confirmed before, still does.
    const waiting = await ordersPage();
    // As a number of its own: a short reference like 1002 also turns up inside an asset hash or an id on the page.
    const alone = (ref: string) => new RegExp(`(?<![0-9a-f-])${ref}(?![0-9a-f-])`, 'i');   // a reference is digits
    expect(waiting).not.toMatch(alone(got.order[0]!.reference));
    expect(waiting).toMatch(alone((await after(0)).order[0]!.reference));
  });

  it('A SECOND TAP changes nothing: one order, one message, one draft', async () => {
    const res = await confirm(1);
    expect(res.statusCode).toBe(302);
    const got = await after(1);
    expect([got.order.length, got.sent.length, got.invoices.length]).toEqual([1, 1, 1]);
  });

  it('THE STAND-IN IS THE OWNER\'S: renamed, the next draft is for it under its new name, and no second one is made', async () => {
    await q((tx) => sql`update parties set name = 'Instagram shoppers' where business_id = ${BIZ}::uuid and code = 'ORDERS'`.execute(tx));
    const res = await confirm(2);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(2);
    expect(got.invoices).toHaveLength(1);
    expect(got.invoices[0]).toMatchObject({ state: 'draft', code: 'ORDERS', party: 'Instagram shoppers' });
    expect(await parties()).toEqual([{ code: 'ORDERS', name: 'Instagram shoppers', kind: 'customer', active: true }]);
  });

  it('THE STAND-IN SWITCHED OFF: the order is confirmed and the customer told; nothing is drafted, and the order waits in Books', async () => {
    await q((tx) => sql`update parties set is_active = false where business_id = ${BIZ}::uuid and code = 'ORDERS'`.execute(tx));
    const res = await confirm(3);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(3);
    expect(got.order).toHaveLength(1);
    expect(got.order[0]!.status).toBe('confirmed');
    expect(got.sent).toHaveLength(1);
    expect(got.invoices).toEqual([]);
    const said = await notice(res);
    expect(said.bad).toBe(false);
    expect(said.html).not.toContain('invoice');
    expect(await ordersPage()).toContain(got.order[0]!.reference);
    expect(await parties()).toHaveLength(1);
    await q((tx) => sql`update parties set is_active = true where business_id = ${BIZ}::uuid and code = 'ORDERS'`.execute(tx));
  });

  it('A STAFF MEMBER\'S TAP confirms the order and drafts nothing — the books are closed to staff — with no error; it waits for the owner', async () => {
    const errorsBefore = await q(async (tx) => (await sql<{ n: number }>`select count(*)::int as n from app_errors`.execute(tx)).rows[0]!.n).catch(() => null);
    const res = await confirm(4, staff);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(4);
    expect(got.order).toHaveLength(1);
    expect(got.order[0]!.status).toBe('confirmed');
    expect(got.sent).toHaveLength(1);
    expect(got.invoices).toEqual([]);
    const said = await notice(res, staff);
    expect(said.bad).toBe(false);
    expect(said.html).toContain('Order confirmed');
    expect(said.html).not.toContain('invoice');
    if (errorsBefore !== null) expect(await q(async (tx) => (await sql<{ n: number }>`select count(*)::int as n from app_errors`.execute(tx)).rows[0]!.n)).toBe(errorsBefore);
    expect(await ordersPage()).toContain(got.order[0]!.reference);
  });

  it('THE WORKSPACE\'S DAY dates the draft, not the database\'s: fourteen hours ahead of UTC, it is the day there', async () => {
    await q((tx) => sql`update businesses set timezone = 'Pacific/Kiritimati' where id = ${BIZ}::uuid`.execute(tx));
    const res = await confirm(5);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(5);
    expect(got.invoices).toHaveLength(1);
    const day = await q(async (tx) => (await sql<{ issue: string; there: string }>`
      select i.issue_date::text as issue, (o.confirmed_at at time zone 'Pacific/Kiritimati')::date::text as there
        from invoices i join orders o on o.id = i.source_order_id where i.id = ${got.invoices[0]!.id}::uuid`.execute(tx)).rows[0]!);
    expect(day.issue).toBe(day.there);
    await q((tx) => sql`update businesses set timezone = 'UTC' where id = ${BIZ}::uuid`.execute(tx));
  });

  it('A HUNDRED ORDERS ALREADY WAITING for the books do not hide the one just confirmed: it is drafted all the same', async () => {
    await q(async (tx) => {
      for (let n = 100; n < 200; n += 1) {
        await sql`insert into conversations (id, business_id, client_id, channel, phase) values (${conv(n)}, ${BIZ}, ${CLIENT}, 'whatsapp', 'confirmation')`.execute(tx);
        await sql`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, total_value_usd, currency, status, confirmed_at)
          values (${`OLD-${RUN}-${n}`}, ${BIZ}, ${CLIENT}, ${conv(n)}, ${PID}, 1, 'item', 12.50, 'USD', 'confirmed', now() - interval '30 days')`.execute(tx);
      }
    });
    const res = await confirm(6);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(6);
    expect(got.order).toHaveLength(1);
    expect(got.invoices).toHaveLength(1);
    expect(got.invoices[0]).toMatchObject({ state: 'draft', code: 'ORDERS' });
  });

  it('THE ORDER\'S OWN CUSTOMER (rule 142): switched on, the draft is for one books customer linked to the Sales customer — their name and e-mail, the order\'s items, due on the owner\'s terms', async () => {
    await q((tx) => sql`update books_settings set order_invoice_to = 'customer', payment_terms_days = 14 where business_id = ${BIZ}::uuid`.execute(tx));
    const res = await confirm(7);
    expect(res.statusCode, res.body.slice(0, 200)).toBe(302);
    const got = await after(7);
    expect(got.invoices).toHaveLength(1);
    expect(got.invoices[0]).toMatchObject({ state: 'draft', number: null, party: BUYER, code: 'C-0001' });
    expect(Number(got.invoices[0]!.total)).toBe(25);
    expect(got.invoices[0]!.line).toContain('Lip tint');
    const linked = await q(async (tx) => (await sql<{ client: string | null; email: string | null; days: number }>`
      select p.client_id::text as client, p.email, (i.due_date - i.issue_date)::int as days
        from invoices i join parties p on p.id = i.party_id where i.id = ${got.invoices[0]!.id}::uuid`.execute(tx)).rows[0]!);
    expect(linked).toEqual({ client: CLIENT, email: 'mina@example.com', days: 14 });
    // The stand-in is still there, untouched; the customer is one more row, made once.
    expect((await parties()).map((p) => p.code)).toEqual(['C-0001', 'ORDERS']);
  });
});
