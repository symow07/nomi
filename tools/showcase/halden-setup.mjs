/**
 * Rule 204 — Halden Studio's showcase, the part an owner does in the app: Books set up for the United Kingdom through
 * the app's own pages (country, the year, starting balances), then a year of the shop's books through the books' own
 * functions: every confirmed order an invoice to its customer, paid ones paid; the months before Nomi's orders as
 * the online shop's monthly sales; the shop's costs as bills from its suppliers; a credit note; Shopify's daily
 * figures. Called by `tools/showcase.mjs setup halden`, against a local build and a local server.
 */
import pg from 'pg';
import { chromium } from 'playwright';

export async function setup({ base, code, adminUrl, appUrl, business: BIZ, root }) {
  const a = new pg.Client({ connectionString: adminUrl });
  await a.connect();
  const q = (text, v) => a.query(text, v);
  const one = async (s, v = []) => (await q(s, v)).rows[0];
  const year = new Date().getUTCFullYear();

  // ── 1. In the app, as the owner: country, year and starting balances. ─────────────────────────────────────────
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${base}/login`);
  await page.request.post(`${base}/login`, { form: { code } });
  const submit = async (url, action, values) => {
    await page.goto(`${base}${url}`);
    await page.evaluate(([action, vals]) => {
      const f = [...document.forms].find((x) => x.getAttribute('action') === action);
      if (!f) throw new Error(`no form ${action}`);
      for (const [k, v] of Object.entries(vals)) for (const e of [...f.elements].filter((x) => x.name === k)) {
        if (e.type === 'radio' || e.type === 'checkbox') e.checked = Array.isArray(v) ? v.includes(e.value) : e.value === v; else e.value = v;
      }
      HTMLFormElement.prototype.submit.call(f);
    }, [action, values]);
    await page.waitForLoadState('networkidle');
  };
  await submit('/app/settings/books/country', '/app/books/country', { country: 'GB', period: 'month', year_start: `${year}-01-01`, books_from: `${year}-01-01` });
  const acc = async (c) => (await one(`select id::text as id from accounts where business_id = $1 and code = $2`, [BIZ, c]))?.id ?? (() => { throw new Error(`no account ${c}`); })();
  await submit('/app/settings/books/starting-balances', '/app/books/closing/starting-balances', {
    [`m_${await acc('1000')}`]: '18450.00', [`m_${await acc('1010')}`]: '12000.00', [`m_${await acc('1020')}`]: '350.00',
    receivable: '0.00', payable: '0.00', payableAccount: await acc('2000'), equityAccount: await acc('3000'),
  });
  // How the shop sells, its promises, the words it never uses and how far a price may move.
  await submit('/app/assistant/selling/payment', '/app/business/selling/payment', { told: 'Customers pay by card, Apple Pay or PayPal at checkout on our website, or by a secure payment link we send in the conversation. In the studio and at the market we take cards and cash.' });
  await submit('/app/assistant/selling/product-claims', '/app/business/selling/product_claims', { category: 'apparel' });
  await submit('/app/assistant/promises', '/app/assistant/promises/answers', {
    'offer:returns': ['on'], 'offer:refund': ['on'], 'offer:free_replacement': ['on'], 'offer:free_shipping': ['on'], 'offer:express': ['on'],
    told_returns: 'Returns and exchanges within 30 days, unworn with the tags on. Exchanges are free; refunds go back to the card used within 5 working days. A faulty piece is replaced free or refunded in full.',
    told_delivery: 'UK delivery in 2 to 3 working days, free over £75 (otherwise £3.95). Express next-day in the UK £6. Europe 4 to 6 working days, rest of the world 6 to 9, free over £150.',
  });
  for (const [term, note] of [['cheap', 'We are not a budget brand: say good value instead.'], ['waterproof', 'Our trench is water-resistant, never waterproof.'], ['guaranteed delivery date', 'Courier dates are estimates; never guarantee a day.']]) {
    await submit('/app/assistant/promises', '/app/settings/forbidden', { term, note });
  }
  await submit('/app/assistant/prices', '/app/assistant/prices/shop', { mode: 'upTo', pct: '10' });
  // Gone live: plain answers go out on their own, a price or an order still waits for a person's Send.
  await submit('/app/assistant/go-live', '/app/onboarding/attest', { which: 'owner_ready' });
  await submit('/app/assistant/permissions', '/app/assistant/permissions/save', { level: 'talks' });
  await browser.close();
  if (!(await one(`select 1 as x from journal_entries where business_id = $1`, [BIZ]))) throw new Error('starting balances were not posted');

  // ── 2. The year's books, through the books' own functions. ─────────────────────────────────────────────────────
  const { createDb, withTenantTx } = await import(`${root}/dist/db/client.js`);
  const inv = await import(`${root}/dist/db/booksInvoices.js`);
  const ord = await import(`${root}/dist/db/booksOrders.js`);
  const spend = await import(`${root}/dist/db/booksSpending.js`);
  const credit = await import(`${root}/dist/db/booksCreditNotes.js`);
  const db = createDb(appUrl);
  const tx = (fn) => withTenantTx(db, BIZ, fn);
  const MAREN = (await one(`select id::text as id from people where business_id = $1 and is_owner`, [BIZ])).id;
  const must = (r, what) => { if (!['drafted', 'posted', 'recorded', 'issued'].includes(r.kind)) throw new Error(`${what}: ${JSON.stringify(r)}`); return r; };
  const k = { bank: await acc('1000'), sales: await acc('4000') };
  const vat = (await one(`select id::text as id from tax_codes where business_id = $1 and code = 'VAT20'`, [BIZ])).id;
  const vatIn = (await one(`select id::text as id from tax_codes where business_id = $1 and code = 'VAT20_D'`, [BIZ])).id;
  const bq = (await one(`select j.id::text as id from journals j where j.business_id = $1 and j.kind = 'bank' order by j.code limit 1`, [BIZ])).id;
  const iso = (d) => d.toISOString().slice(0, 10);
  const today = new Date();
  const dayOf = (n) => iso(new Date(today.getTime() - n * 86_400_000));

  await q('begin');
  await q(`select set_config('app.business_id', $1, true)`, [BIZ]);
  const party = {};
  const addParty = async (name, kind, email = null) => {
    if (party[name]) return party[name];
    const n = Object.keys(party).length + 1;
    party[name] = (await one(`insert into parties (business_id, code, name, kind${email ? ', email' : ''}) values (current_business_id(), $1, $2, $3${email ? ', $4' : ''}) returning id::text as id`,
      [`${kind === 'customer' ? 'C' : 'S'}${String(n).padStart(3, '0')}`, name, kind, ...(email ? [email] : [])])).id;
    return party[name];
  };
  await addParty('Online shop (Shopify)', 'customer');
  const buyers = (await q(`select distinct cl.display_name as name from orders o join clients cl on cl.id = o.client_id where o.business_id = $1 order by 1`, [BIZ])).rows;
  for (const b of buyers) await addParty(b.name, 'customer');
  await addParty('Broadway Market traders', 'customer');
  await q('commit');

  const issue = async (who, date, gross, label, due = null) => {
    const r = must(await tx((t) => inv.draftInvoice(t, BIZ, MAREN, { partyId: party[who], issueDate: date, dueDate: due, currency: 'GBP', label,
      lines: [{ label, quantity: '1', unitPrice: (Number(gross) / 1.2).toFixed(2), accountId: k.sales, taxCodeId: vat }] })), 'draft');
    const done = await tx((t) => inv.issueInvoice(t, BIZ, r.id, MAREN));
    if (done.kind === 'refused' || done.kind === 'not_found') throw new Error(`issue: ${JSON.stringify(done)}`);
    return r.id;
  };
  const owedOf = async (id) => (await one(`select (invoice_total(i.id) - invoice_credited(i.id) - invoice_paid(i.id))::text as owed from invoices i where id = $1`, [id])).owed;
  const pay = async (id, on, amount) => must(await tx((t) => inv.recordPayment(t, BIZ, id, MAREN, { paidOn: on, amount: amount ?? null, journalId: bq, accountId: k.bank })), 'pay');

  // The months before Nomi's own orders: the online shop's sales, one invoice a month, paid in.
  const monthly = ['8400', '7900', '9600', '10200', '11800', '10900', '9700', '10400', '12600', '13900', '15800'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  for (const [i, gross] of monthly.entries()) {
    if (i >= today.getUTCMonth()) break;
    const m = String(i + 1).padStart(2, '0');
    const id = await issue('Online shop (Shopify)', `${year}-${m}-28`, gross, `Online shop sales, ${MONTH[i]}`);
    await pay(id, `${year}-${m}-28`, await owedOf(id));
    if (i % 2 === 0) { const s = await issue('Broadway Market traders', `${year}-${m}-21`, String(1200 + i * 90), `Saturday market stall, ${MONTH[i]}`); await pay(s, `${year}-${m}-22`, await owedOf(s)); }
  }
  // This month so far: the online shop's takings, paid in weekly.
  for (const back of [15, 8, 1]) {
    const d = dayOf(back);
    if (d.slice(0, 7) !== iso(today).slice(0, 7)) continue;
    const id = await issue('Online shop (Shopify)', d, String(2900 + back * 37), `Online shop sales, week to ${d}`);
    await pay(id, d, await owedOf(id));
  }
  // Every order Nomi took became an invoice to the customer who ordered; the paid ones are paid.
  const orders = (await q(`select o.id::text as id, o.payment_status, o.created_at, o.product_id::text as product, cl.display_name as name from orders o join clients cl on cl.id = o.client_id
                             where o.business_id = $1 order by o.created_at`, [BIZ])).rows;
  let seam = null;
  for (const o of orders) {
    const d = must(await tx((t) => ord.draftInvoiceFromOrder(t, BIZ, o.id, party[o.name], null, MAREN)), 'order invoice');
    const done = await tx((t) => inv.issueInvoice(t, BIZ, d.id, MAREN));
    if (done.kind === 'refused' || done.kind === 'not_found') throw new Error(`issue: ${JSON.stringify(done)}`);
    if (o.payment_status === 'paid') await pay(d.id, iso(new Date(o.created_at)), await owedOf(d.id));
    if (!seam && o.product === '5d0e0000-0000-4000-8000-d00000000002' && o.payment_status === 'paid') seam = d.id;
  }
  // Two customers have still to pay, with a due date.
  await issue('Daniel Okafor', dayOf(4), '126', 'Silk scarf ×3', dayOf(-10));
  await issue('James Lee', dayOf(2), '168', 'Wide-leg trousers ×2', dayOf(-12));
  // The trouser seam: a credit note for the pair that came apart.
  if (seam) {
    const lines = await tx((t) => credit.creditable(t, BIZ, seam));
    if (lines.length) {
      const cn = must(await tx((t) => credit.draftCreditNote(t, BIZ, MAREN, { invoiceId: seam, issueDate: dayOf(1), reason: 'Seam came undone after one wash; replaced with a new pair.',
        lines: [{ invoiceLineNo: lines[0].lineNo, quantity: '1' }] })), 'credit note');
      const done = await tx((t) => credit.issueCreditNote(t, BIZ, cn.id, MAREN));
      if (done.kind === 'refused' || done.kind === 'not_found') throw new Error(`credit: ${JSON.stringify(done)}`);
    }
  }

  // The shop's costs: bills from its suppliers, most paid from the bank, the newest still owed.
  const cost = [
    ['Atelier Costa, Porto', '5000', 'Making: linen and cotton run', 2500, true],
    ['Lisbon Wool Mill', '5000', 'Merino yarn', 850, true],
    ['Royal Mail', '6300', 'Postage', 620, true],
    ['Meta Ireland', '6000', 'Instagram and Facebook ads', 900, false],
    ['Lark Yard Studios', '6100', 'Studio rent', 1350, true],
    ['Shopify', '6200', 'Shopify plan and apps', 96, true],
    ['Nomi', '6200', 'Nomi plan', 49, true],
    ['Kraft & Co Packaging', '6400', 'Boxes, tissue and cards', 280, true],
  ];
  const ch = await tx((t) => spend.spendingChoices(t, BIZ));
  let n = 0;
  for (let m = 0; m <= today.getUTCMonth(); m++) {
    for (const [who, code, label, base, vatable] of cost) {
      const day = Math.min(5 + (n % 20), m === today.getUTCMonth() ? Math.max(1, today.getUTCDate() - 1) : 27);
      const date = `${year}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const gross = (base * (1 + ((m * 7 + n) % 9) / 40)).toFixed(2);
      const owed = m === today.getUTCMonth() && n % 3 === 0;
      const expense = await acc(code);
      const r = await tx((t) => spend.recordBill(t, BIZ, MAREN, {
        date, label: `${label}, ${MONTH[m]}`, gross, supplierId: null, newSupplier: who,
        taxCodeId: vatable ? vatIn : null, categoryId: null, accountId: expense, payFromAccountId: null,
        documentRef: `${who.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X')}-${year}${String(m + 1).padStart(2, '0')}-${String(n).padStart(3, '0')}`, noNumber: false,
      }, ch));
      if (r.kind !== 'posted') throw new Error(`bill: ${JSON.stringify(r)}`);
      // Recorded as owed to the supplier, then paid from the bank a few days later (the newest ones are still owed).
      if (!owed) {
        const paidOn = iso(new Date(Math.min(Date.parse(`${date}T12:00:00Z`) + 4 * 86_400_000, today.getTime() - 86_400_000)));
        const p = await tx((t) => spend.payBill(t, BIZ, MAREN, r.billId, k.bank, paidOn < date ? date : paidOn));
        if (p.kind !== 'posted') throw new Error(`pay bill: ${JSON.stringify(p)}`);
      }
      n += 1;
    }
  }

  // Costs that come back every month, proposed on their day.
  for (const [label, amount, code, who] of [['Studio rent', '1350.00', '6100', 'Lark Yard Studios'], ['Shopify plan', '96.00', '6200', 'Shopify'], ['Nomi plan', '49.00', '6200', 'Nomi']]) {
    const next = `${year}-${String(today.getUTCMonth() + 2 > 12 ? 1 : today.getUTCMonth() + 2).padStart(2, '0')}-01`.replace(/^\d{4}(?=-01-01$)/, String(today.getUTCMonth() + 2 > 12 ? year + 1 : year));
    const expense = await acc(code);
    const r = await tx((t) => spend.addRecurring(t, BIZ, MAREN, { label, amount, every: 'month', firstOn: next, taxCodeId: code === '6100' ? null : vatIn, categoryId: null,
      accountId: expense, supplierId: null, newSupplier: who, payFromAccountId: k.bank }));
    if (r !== 'added') throw new Error(`recurring ${label}: ${r}`);
  }

  // The bank: the current account's statement for the last five weeks, read in and matched, three lines still open.
  const bank = await import(`${root}/dist/db/bankStatements.js`);
  const moves = (await q(`select jl.id::text as id, je.entry_date::text as day, (coalesce(jl.debit, 0) - coalesce(jl.credit, 0))::text as amount, je.label
                            from journal_lines jl join journal_entries je on je.id = jl.entry_id
                           where je.business_id = $1 and je.state = 'posted' and jl.account_id = $2 and je.entry_date >= $3 and je.document_ref not like 'OP-%'
                           order by je.entry_date, jl.id`, [BIZ, k.bank, dayOf(35)])).rows;
  const extra = [[dayOf(3), '-14.50', 'CARD ROYAL MAIL GROUP LTD LONDON'], [dayOf(2), '-8.00', 'MONTHLY ACCOUNT FEE'], [dayOf(1), '2500.00', 'TRANSFER FROM SAVINGS 1010']];
  const lines = [...moves.map((m, i) => ({ bookedOn: m.day, amount: m.amount, currency: 'GBP', wording: (m.label ?? 'Payment').toUpperCase().slice(0, 60), reference: `HB${String(100000 + i)}`, fingerprint: `showcase-${m.id}` })),
    ...extra.map(([d, amount, wording], i) => ({ bookedOn: d, amount, currency: 'GBP', wording, reference: `HBX${i}`, fingerprint: `showcase-extra-${i}` }))];
  const csv = ['Date,Description,Amount,Reference', ...lines.map((l) => `${l.bookedOn},"${l.wording}",${l.amount},${l.reference}`)].join('\n');
  await tx((t) => bank.importStatement(t, BIZ, MAREN, k.bank, 'csv', csv, lines));
  for (const m of moves) {
    const line = await one(`select id::text as id from statement_lines where business_id = $1 and fingerprint = $2`, [BIZ, `showcase-${m.id}`]);
    if (line) await tx((t) => bank.matchLine(t, BIZ, MAREN, line.id, m.id));
  }

  // Shopify's own daily figures, by day and place (rule 166): no customer, only how many and how much.
  for (let back = 0; back <= 75; back++) {
    const d = new Date(today.getTime() - back * 86_400_000);
    const web = 3 + ((back * 7) % 5);
    await q(`insert into shopify_sales_days (business_id, day, source, currency, orders, total, read_at) values ($1, $2, 'web', 'GBP', $3, $4, now()) on conflict do nothing`, [BIZ, iso(d), web, String(web * 71 + ((back * 13) % 40))]);
    if (d.getUTCDay() === 6) await q(`insert into shopify_sales_days (business_id, day, source, currency, orders, total, read_at) values ($1, $2, 'pos', 'GBP', $3, $4, now()) on conflict do nothing`, [BIZ, iso(d), 11, String(610 + ((back * 11) % 90))]);
  }
  await db.destroy();
  await a.end();
}
