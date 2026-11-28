#!/usr/bin/env node
/**
 * The public site's scroll story (F45, "the seal"): one customer from question to paid. Emma Clarke's conversation in
 * the site demo starts with a reply waiting (tools/seed-site-demo.mjs). This moves it on, as the product would after
 * the owner's tap: the reply goes out as drafted, Emma says yes, the order is confirmed, made into an invoice, issued
 * and later paid into the bank. In two stages, so each picture is taken at its moment (tools/site-shots.mjs):
 *
 *   node tools/site-shots.mjs story-before
 *   MIGRATE_DATABASE_URL=postgresql://postgres@127.0.0.1:55440/nomi \
 *   DATABASE_URL=postgresql://nomi_app@127.0.0.1:55440/nomi node tools/seed-site-story.mjs order
 *   node tools/site-shots.mjs story-order
 *   MIGRATE_DATABASE_URL=… DATABASE_URL=… node tools/seed-site-story.mjs paid
 *   node tools/site-shots.mjs story-paid
 *
 * Run after tools/seed-site-demo-books.mjs. LOCAL ONLY, once per database. The invoice goes through the books' own
 * functions.
 */
import pg from 'pg';

const BIZ = '5d0e0000-0000-4000-8000-b00000000001';
const NS = '5d0e0000-0000-4000-8000-';
const CONV = `${NS}e00000000001`, CLIENT = `${NS}c00000000001`, PRODUCT = `${NS}d00000000001`, DRAFT = `${NS}800000000001`;
const SENT = `${NS}900000000019`;

const stage = process.argv[2];
if (stage !== 'order' && stage !== 'paid') throw new Error('say which stage: order, then paid');
const adminUrl = process.env.MIGRATE_DATABASE_URL, appUrl = process.env.DATABASE_URL;
if (!adminUrl || !appUrl) throw new Error('MIGRATE_DATABASE_URL and DATABASE_URL are required');
for (const u of [adminUrl, appUrl]) if (!['127.0.0.1', 'localhost'].includes(new URL(u).hostname)) throw new Error('a local database only: this writes demo rows');

const a = new pg.Client({ connectionString: adminUrl });
await a.connect();
const q = (text, v) => a.query(text, v);
if (!(await q(`select 1 from fiscal_years where business_id = $1`, [BIZ])).rows.length) throw new Error('run tools/seed-site-demo-books.mjs first');
const made = (await q(`select o.id::text as id from orders o where o.business_id = $1 and o.order_reference = 'HS-1048'`, [BIZ])).rows[0];
const { createDb, withTenantTx } = await import('../dist/db/client.js');
const inv = await import('../dist/db/booksInvoices.js');
const ord = await import('../dist/db/booksOrders.js');
const db = createDb(appUrl);
const tx = (fn) => withTenantTx(db, BIZ, fn);

if (stage === 'paid') {
  if (!made) throw new Error('run the order stage first');
  await q('begin');
  await q(`select set_config('app.business_id', $1, true)`, [BIZ]);
  const invoice = (await q(`select i.id::text as id from invoices i join parties p on p.id = i.party_id where p.name = 'Emma Clarke'`)).rows[0];
  const bank = (await q(`select id::text as id from accounts where business_id = current_business_id() and code = '1200'`)).rows[0].id;
  const bq = (await q(`select id::text as id from journals where business_id = current_business_id() and code = 'BQ'`)).rows[0].id;
  await q('commit');
  if (!invoice) throw new Error('no invoice for Emma');
  const today = new Date().toISOString().slice(0, 10);
  const paid = await tx((t) => inv.recordPayment(t, BIZ, invoice.id, 'owner', { paidOn: today, amount: '116', journalId: bq, accountId: bank }));
  if (paid.kind !== 'recorded' && paid.kind !== 'posted') throw new Error(`pay: ${JSON.stringify(paid)}`);
  await db.destroy();
  await a.end();
  console.log(JSON.stringify({ invoice: invoice.id, paid: true }));
  process.exit(0);
}
if (made) throw new Error('already moved on');

const draft = (await q(`select draft_text from drafts where id = $1 and status = 'pending'`, [DRAFT])).rows[0];
if (!draft) throw new Error('Emma’s reply is not waiting');

await q('begin');
await q(`select set_config('app.business_id', $1, true)`, [BIZ]);
await q(`update drafts set status = 'approved', decided_at = now() - interval '4 minutes' where id = $1`, [DRAFT]);
await q(`insert into outbound_messages (id, business_id, conversation_id, seq, body, status, origin, channel, created_at, sent_at)
  values ($1, $2, $3, 9, $4, 'sent', 'employee', 'instagram', now() - interval '4 minutes', now() - interval '4 minutes')`, [SENT, BIZ, CONV, draft.draft_text]);
await q(`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
  values ($1, $2, 'outbound', 'text', $3, now() - interval '4 minutes')`, [CONV, `out:${SENT}`, draft.draft_text]);
await q(`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at)
  values ($1, 'site-1-story', 'inbound', 'text', 'Perfect, two please!', now() - interval '3 minutes')`, [CONV]);
await q(`update conversations set phase = 'confirmation', updated_at = now() - interval '3 minutes' where id = $1`, [CONV]);
await q(`update conversation_state set phase = 'confirmation', last_message_at = now() - interval '3 minutes' where conversation_id = $1`, [CONV]);
const order = (await q(`insert into orders (order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd,
    total_value_usd, status, created_at, confirmed_at, currency)
  values ('HS-1048', $1, $2, $3, $4, 2, 'item', 58, 116, 'confirmed', now() - interval '2 minutes', now() - interval '2 minutes', 'USD')
  returning id::text as id`, [BIZ, CLIENT, CONV, PRODUCT])).rows[0].id;
const party = (await q(`insert into parties (business_id, code, name, kind) values (current_business_id(), 'C006', 'Emma Clarke', 'customer')
  returning id::text as id`)).rows[0].id;
await q('commit');

const d = await tx((t) => ord.draftInvoiceFromOrder(t, BIZ, order, party, null, 'owner'));
if (d.kind !== 'drafted') throw new Error(`order invoice: ${JSON.stringify(d)}`);
const issued = await tx((t) => inv.issueInvoice(t, BIZ, d.id, 'owner'));
if (issued.kind === 'refused' || issued.kind === 'not_found') throw new Error(`issue: ${JSON.stringify(issued)}`);
await db.destroy();
await a.end();
console.log(JSON.stringify({ order, invoice: d.id }));
