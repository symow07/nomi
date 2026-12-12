#!/usr/bin/env node
/**
 * The site demo's books (Halden Studio): accounts, a year of monthly shop sales and costs, and two of the demo's own
 * customers whose orders became invoices — so the site's "one customer record" pictures are real pages.
 *
 *   npm run build
 *   MIGRATE_DATABASE_URL=postgresql://postgres@127.0.0.1:55440/nomi \
 *   DATABASE_URL=postgresql://nomi_app@127.0.0.1:55440/nomi node tools/seed-site-demo-books.mjs
 *
 * Run after tools/seed-site-demo.mjs. LOCAL ONLY, once per database. Invoices go through the books' own functions.
 */
import pg from 'pg';

const BIZ = '5d0e0000-0000-4000-8000-b00000000001';
const conv = (n) => `5d0e0000-0000-4000-8000-e${String(n).padStart(11, '0')}`;
const client = (n) => `5d0e0000-0000-4000-8000-c${String(n).padStart(11, '0')}`;
const product = (n) => `5d0e0000-0000-4000-8000-d${String(n).padStart(11, '0')}`;

const adminUrl = process.env.MIGRATE_DATABASE_URL, appUrl = process.env.DATABASE_URL;
if (!adminUrl || !appUrl) throw new Error('MIGRATE_DATABASE_URL and DATABASE_URL are required');
for (const u of [adminUrl, appUrl]) if (!['127.0.0.1', 'localhost'].includes(new URL(u).hostname)) throw new Error('a local database only: this writes demo rows');

const a = new pg.Client({ connectionString: adminUrl });
await a.connect();
const q = (text, v) => a.query(text, v);
if (!(await q(`select 1 from businesses where id = $1`, [BIZ])).rows.length) throw new Error('run tools/seed-site-demo.mjs first');
if ((await q(`select 1 from fiscal_years where business_id = $1`, [BIZ])).rows.length) throw new Error('already seeded');
await q(`update businesses set books_area = true where id = $1`, [BIZ]);

const { createDb, withTenantTx } = await import('../dist/db/client.js');
const inv = await import('../dist/db/booksInvoices.js');
const ent = await import('../dist/db/booksEntries.js');
const ord = await import('../dist/db/booksOrders.js');
const db = createDb(appUrl);
const tx = (fn) => withTenantTx(db, BIZ, fn);

await q('begin');
await q(`select set_config('app.business_id', $1, true)`, [BIZ]);
const one = async (s, v = []) => (await q(s, v)).rows[0].id;
const acc = (code, name, kind) => one(`insert into accounts (business_id, code, name, kind) values (current_business_id(), $1, $2, $3) returning id::text as id`, [code, name, kind]);
const k = {
  receivable: await acc('1100', 'Customers', 'asset'), bank: await acc('1200', 'Bank', 'asset'), sales: await acc('4000', 'Sales', 'income'),
  payable: await acc('2000', 'Suppliers', 'liability'),
  stock: await acc('5000', 'Fabric and making', 'expense'), post: await acc('5100', 'Postage', 'expense'),
  loss: await acc('6330', 'Exchange loss', 'expense'), gain: await acc('7330', 'Exchange gain', 'income'),
  ve: await one(`insert into journals (business_id, code, name, kind) values (current_business_id(), 'VE', 'Sales', 'sales') returning id::text as id`),
  bq: await one(`insert into journals (business_id, code, name, kind) values (current_business_id(), 'BQ', 'Bank', 'bank') returning id::text as id`),
};
const year = new Date().getUTCFullYear();
await q(`insert into fiscal_years (business_id, starts_on, ends_on) values (current_business_id(), $1, $2)`, [`${year}-01-01`, `${year}-12-31`]);
await q(`insert into books_settings (business_id, sales_journal_id, receivable_account_id, sales_account_id, fx_loss_account_id, fx_gain_account_id) values (current_business_id(), $1, $2, $3, $4, $5)`, [k.ve, k.receivable, k.sales, k.loss, k.gain]);
const party = {};
for (const [i, name] of ['Online shop sales', 'Sofia Martins', 'Maya Rossi', 'Daniel Okafor', 'James Lee'].entries()) {
  party[name] = await one(`insert into parties (business_id, code, name, kind) values (current_business_id(), $1, $2, 'customer') returning id::text as id`, [`C00${i + 1}`, name]);
}
await q('commit');

const iso = (d) => d.toISOString().slice(0, 10);
const today = new Date();
const dayOf = (n) => iso(new Date(today.getTime() - n * 86_400_000));
const must = (r, what) => { if (!['drafted', 'posted', 'recorded', 'issued'].includes(r.kind)) throw new Error(`${what}: ${JSON.stringify(r)}`); return r; };
const issue = async (who, date, amount, due, label) => {
  const r = must(await tx((t) => inv.draftInvoice(t, BIZ, 'owner', { partyId: party[who], issueDate: date, dueDate: due, currency: 'USD', label,
    lines: [{ label, quantity: '1', unitPrice: amount, accountId: k.sales, taxCodeId: null }] })), 'draft');
  const done = await tx((t) => inv.issueInvoice(t, BIZ, r.id, 'owner'));
  if (done.kind === 'refused' || done.kind === 'not_found') throw new Error(`issue: ${JSON.stringify(done)}`);
  return r.id;
};
const pay = async (id, on, amount) => must(await tx((t) => inv.recordPayment(t, BIZ, id, 'owner', { paidOn: on, amount, journalId: k.bq, accountId: k.bank })), 'pay');
const cost = async (on, amount, account, label) => {
  const d = must(await tx((t) => ent.draftEntry(t, BIZ, 'owner', { journalId: k.bq, date: on, label, documentRef: `${label.slice(0, 4).toUpperCase()}-${on}`, documentDate: on, lines: [
    { accountId: account, partyId: null, taxCodeId: null, currency: 'USD', debit: amount, credit: null, label: null, isFx: false },
    { accountId: k.bank, partyId: null, taxCodeId: null, currency: 'USD', debit: null, credit: amount, label: null, isFx: false },
  ] })), 'cost');
  must(await tx((t) => ent.postEntry(t, BIZ, d.id, 'owner')), 'post');
};

// A year of the shop: one invoice a month for its online sales, paid; fabric and postage paid from the bank.
const months = [['8400', '3100'], ['7900', '2900'], ['9600', '3400'], ['10200', '3700'], ['11800', '4200'], ['10900', '3900'], ['9700', '3500'], ['10400', '3800'], ['12600', '4500'], ['13900', '4900'], ['15200', '5300']];
const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November'];
for (const [i, [sold, spent]] of months.entries()) {
  if (i >= today.getUTCMonth()) break;
  const m = String(i + 1).padStart(2, '0');
  await pay(await issue('Online shop sales', `${year}-${m}-28`, sold, null, `Online orders, ${MONTH[i]}`), `${year}-${m}-28`, sold);
  await cost(`${year}-${m}-12`, spent, k.stock, 'Fabric and making');
  await cost(`${year}-${m}-25`, String(Math.round(+sold * 0.06)), k.post, 'Postage');
}

// This month so far: the shop's sales paid in weekly, its costs, and two customers who still owe.
const thisMonth = (n) => { const d = dayOf(n); return d.slice(0, 7) === iso(today).slice(0, 7) ? d : `${iso(today).slice(0, 7)}-01`; };
for (const [n, amount] of [[21, '2840'], [14, '3160'], [7, '2920'], [1, '3480']]) {
  await pay(await issue('Online shop sales', thisMonth(n), amount, null, `Online orders, week to ${thisMonth(n)}`), thisMonth(n), amount);
}
await cost(thisMonth(16), '4100', k.stock, 'Fabric and making');
await cost(thisMonth(3), '690', k.post, 'Postage');
await issue('Daniel Okafor', dayOf(4), '126', dayOf(-10), 'Silk scarf ×3');
await issue('James Lee', dayOf(2), '168', dayOf(-12), 'Wide-leg trousers ×2');

// Two of the demo's conversations ended in an order, and each order became an invoice: one paid, one owed.
const order = async (n, cust, prod, price, status, daysAgo, ref) => one(
  `insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, status, created_at, confirmed_at, currency)
   values ($1, $2, $3, $4, $5, 1, 'item', $6, $6, $7, now() - ($8 || ' days')::interval, now() - ($8 || ' days')::interval, 'USD') returning id::text as id`,
  [ref, BIZ, client(cust), conv(n), product(prod), price, status, String(daysAgo)]);
const maya = await order(8, 8, 5, '110', 'shipped', 6, 'HS-1042');
const sofia = await order(4, 4, 2, '84', 'confirmed', 0, 'HS-1047');
// More orders this month, from the other channels the demo's customers wrote on (Today's "where sales came from").
await order(9, 9, 2, '168', 'confirmed', 3, 'HS-1044');
await order(11, 11, 3, '96', 'confirmed', 0, 'HS-1048');
await order(5, 5, 4, '126', 'confirmed', 2, 'HS-1045');
// The shop's own Shopify store (rule 166, 0276): what the 30-minute read keeps, by day and place, this month and last.
// Only how many and how much; no customer. Steady online orders, a market stall on Saturdays, a few made by hand.
for (let back = 0; back <= 45; back++) {
  const d = new Date(today.getTime() - back * 86_400_000);
  const web = 2 + ((back * 7) % 4);
  await q(`insert into shopify_sales_days (business_id, day, source, currency, orders, total) values ($1, $2, 'web', 'USD', $3, $4)`, [BIZ, iso(d), web, String(web * 64 + ((back * 13) % 40))]);
  if (d.getUTCDay() === 6) await q(`insert into shopify_sales_days (business_id, day, source, currency, orders, total) values ($1, $2, 'pos', 'USD', $3, $4)`, [BIZ, iso(d), 9, String(540 + ((back * 11) % 90))]);
  if (back % 9 === 4) await q(`insert into shopify_sales_days (business_id, day, source, currency, orders, total) values ($1, $2, 'draft', 'USD', 1, '210')`, [BIZ, iso(d)]);
}
for (const [id, who, paidOn] of [[maya, 'Maya Rossi', dayOf(5)], [sofia, 'Sofia Martins', null]]) {
  const d = must(await tx((t) => ord.draftInvoiceFromOrder(t, BIZ, id, party[who], null, 'owner')), 'order invoice');
  const done = await tx((t) => inv.issueInvoice(t, BIZ, d.id, 'owner'));
  if (done.kind === 'refused' || done.kind === 'not_found') throw new Error(`issue: ${JSON.stringify(done)}`);
  if (paidOn) await pay(d.id, paidOn, who === 'Maya Rossi' ? '110' : '84');
}
// The busy shop's own orders this month (rule 171), each an invoice to the customer who ordered; the paid ones paid.
const mine = (await q(`select o.id::text as id, o.status, o.payment_status, o.total_value_usd::text as total, o.created_at, cl.display_name as name
                         from orders o join clients cl on cl.id = o.client_id
                        where o.business_id = $1 and o.order_reference >= 'HS-1050' and o.created_at >= date_trunc('month', now())
                        order by o.created_at`, [BIZ])).rows;
await q('begin');
await q(`select set_config('app.business_id', $1, true)`, [BIZ]);
for (const o of mine) {
  if (!party[o.name]) party[o.name] = await one(`insert into parties (business_id, code, name, kind) values (current_business_id(), $1, $2, 'customer') returning id::text as id`,
    [`C${String(Object.keys(party).length + 1).padStart(3, '0')}`, o.name]);
}
await q('commit');
for (const o of mine) {
  const d = must(await tx((t) => ord.draftInvoiceFromOrder(t, BIZ, o.id, party[o.name], null, 'owner')), 'order invoice');
  const done = await tx((t) => inv.issueInvoice(t, BIZ, d.id, 'owner'));
  if (done.kind === 'refused' || done.kind === 'not_found') throw new Error(`issue: ${JSON.stringify(done)}`);
  if (o.payment_status === 'paid') await pay(d.id, iso(new Date(o.created_at)), o.total);
}
await q(`update orders set payment_status = 'paid', payment_status_at = confirmed_at where business_id = $1 and order_reference = 'HS-1042'`, [BIZ]);
await db.destroy();
await a.end();
console.log('site demo books seeded (restart the server: workspace facts are cached for a minute)');
