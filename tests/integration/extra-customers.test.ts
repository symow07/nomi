import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
// @ts-expect-error — the operator tool, plain JS on purpose (tools/ is not type-checked).
import * as op from '../../tools/lib/operator.mjs';

/**
 * EXTRA (0246, rule 108) — THE FURTHER CUSTOMERS, from the tester's side: what
 * `bill-billing.test.ts` › "0246 · PAST THE PLAN'S COUNT" does not reach.
 *
 *   · a DRAFT (not only `auto_sent`) as the first customer past the count; the same customer in a second conversation;
 *   · a pilot, an exempt workspace, a trial: past the count, never marked;
 *   · a NEW subscription made by `subscribeSweep` carries the price and is charged with no add-item step;
 *   · the UTC month boundary; rows older than 34 days; a workspace with no Stripe customer; nothing personal sent;
 *   · one workspace Stripe refuses must not keep every other workspace's further customers from being told;
 *   · `plan_nearing` once, never after the limit letter, and beside another letter due in the same sweep;
 *   · two first answers in the same instant never over-mark;
 *   · erasing a customer whose row is marked;
 *   · the app role still reads and writes none of it directly.
 *
 * Stripe is a fake behind its own client. Every workspace here is this file's own; the plans go off in afterAll.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const PLAN = `xc-${RUN}`;           // 2 customers a month
const PRICE = `price_${RUN}xcplan`;
const XPRICE = `price_${RUN}xcextra`;
const PLAN5 = `xc5-${RUN}`;         // 5 customers a month (four fifths is a whole number)
const PRICE5 = `price_${RUN}xc5plan`;
const XPRICE5 = `price_${RUN}xc5extra`;
const MONTH = `date_trunc('month', now() at time zone 'UTC')::date`;

type Call = { op: string; args: Record<string, unknown> };

d('EXTRA · further customers (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  const mine: string[] = [];
  const calls: Call[] = [];
  /** Stripe customers the fake refuses a meter event for. */
  const refuse = new Set<string>();
  let seq = 0;
  const stripe: import('../../src/billing/stripe.js').StripeClient = {
    createCustomer: async () => ({ ok: false, error: 'not used', retryable: false }),
    setupCheckout: async () => ({ ok: false, error: 'not used', retryable: false }),
    setupIntentPaymentMethod: async () => ({ ok: false, error: 'not used', retryable: false }),
    setDefaultPaymentMethod: async () => ({ ok: false, error: 'not used', retryable: false }),
    createSubscription: async (i) => { calls.push({ op: 'subscription', args: i as unknown as Record<string, unknown> });
      return { ok: true, value: { id: `sub_${RUN}made${++seq}`, status: i.trialEnd ? 'trialing' : 'active', currentPeriodEnd: Math.floor(Date.now() / 1000) + 30 * 86400, trialEnd: i.trialEnd } }; },
    price: async () => ({ ok: false, error: 'not used', retryable: false }),
    meter: async () => ({ ok: false, error: 'not used', retryable: false }),
    addSubscriptionItem: async (i) => { calls.push({ op: 'item', args: i as unknown as Record<string, unknown> }); return { ok: true, value: { id: `si_${RUN}${++seq}` } }; },
    meterEvent: async (i) => { calls.push({ op: 'meter', args: i as unknown as Record<string, unknown> });
      return refuse.has(i.customerId) ? { ok: false, error: 'stripe 400 no such customer', retryable: false } : { ok: true, value: null }; },
    portal: async () => ({ ok: false, error: 'not used', retryable: false }),
  };

  type Bill = { plan?: string; status?: string; extra?: string | null; exempt?: string | null; customer?: string | null; subscription?: string | null; trialEndsAt?: string | null };
  /** A workspace that signed itself up (or a pilot: `signed_up_at` null), with its billing row as given. */
  const shop = async (label: string, b: Bill | null, o: { pilot?: boolean } = {}): Promise<string> => {
    const id = randomUUID();
    await admin.query(`insert into businesses (id, name, owner_locale, signed_up_at) values ($1, $2, 'en', $3)`, [id, `EXTRA ${label} ${RUN}`, o.pilot ? null : new Date()]);
    mine.push(id);
    if (b) {
      const n = ++seq;
      await admin.query(`insert into workspace_billing (business_id, plan_id, stripe_customer_id, card_saved_at, stripe_subscription_id, status, extra_price_id, exempt_by, trial_ends_at, current_period_end)
        values ($1, $2, $3, now(), $4, $5, $6, $7, $8, now() + interval '20 days')`,
        [id, b.plan ?? PLAN, b.customer === undefined ? `cus_${RUN}x${n}` : b.customer, b.subscription === undefined ? `sub_${RUN}x${n}` : b.subscription,
         b.status ?? 'active', b.extra === undefined ? XPRICE : b.extra, b.exempt ?? null, b.trialEndsAt ?? null]);
    }
    return id;
  };
  const conv = async (business: string, client?: string) => {
    const c = client ?? (await admin.query(`insert into clients (business_id, display_name) values ($1, 'C') returning id::text as id`, [business])).rows[0].id as string;
    const id = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'messenger') returning id::text as id`, [business, c])).rows[0].id as string;
    return { id, client: c };
  };
  const SENT = `insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'auto_sent', '{}')`;
  const answered = (business: string, c: string, by: pg.Client = admin) => by.query(SENT, [business, c]);
  /** J3 (0263) — a draft counts once the owner approves it and it is sent, never when it is only written. */
  const draftSent = async (business: string, c: string, capability: string, text: string) => {
    const id = (await admin.query(`insert into drafts (business_id, conversation_id, capability, draft_text, status) values ($1, $2, $3, $4, 'pending') returning id`,
      [business, c, capability, text])).rows[0].id;
    await admin.query(`update drafts set status = 'approved', decided_at = now(), sent_text = draft_text where id = $1`, [id]);
  };
  const drafted = (business: string, c: string) => draftSent(business, c, 'qualify', 'Hello');
  /** A draft Nomi writes unasked — the owner's follow-up or an invoice reminder (0251): never a customer answered, sent or not. */
  const followUp = (business: string, c: string) => draftSent(business, c, 'follow_up', 'Still interested?');
  /** `n` customers answered this month, each a new customer. */
  const seed = async (business: string, n: number) => { for (let i = 0; i < n; i++) await answered(business, (await conv(business)).id); };
  const rows = async (business: string) => (await admin.query(`select client_id::text as client, month::text as month, extra_price_id, extra_amount_minor, extra_currency, extra_meter_event, extra_reported_at
    from customers_answered where business_id = $1 order by first_at, client_id`, [business])).rows;
  const marked = async (business: string) => (await rows(business)).filter((r) => r.extra_price_id !== null);
  const billing = async (business: string) => (await admin.query(`select * from workspace_billing where business_id = $1`, [business])).rows[0];
  const inTenant = async <T>(id: string, fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(id); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const held = async (business: string, c: string) => {
    const { turnHold } = await import('../../src/db/assistantStop.js');
    return inTenant(business, (tx) => turnHold(tx, business, c));
  };
  const state = async (business: string) => {
    const { billingState } = await import('../../src/db/billing.js');
    return inTenant(business, (tx) => billingState(tx));
  };
  const toReport = async (business: string) => (await admin.query(`select month::text as month, ref, customer, meter_event from billing_extras_to_report() where business_id = $1`, [business])).rows;
  const alerts = async (business: string) => {
    const { claimBillingAlerts } = await import('../../src/db/billing.js');
    return (await claimBillingAlerts(db)).filter((a) => a.businessId === business).map((a) => [a.kind, a.customers, a.extraMinor]);
  };
  const sweep = async () => { const { extraCustomersSweep } = await import('../../src/pipeline/billing.js'); return extraCustomersSweep(db, stripe); };

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    db = createDb(DATABASE_URL!);
    const meter = { id: 'mtr_xc', eventName: `nomi_further_${RUN}`, usable: true };
    const plan = (id: string, price: string, extra: string, customers: number) => op.setPlan(admin, {
      id, name: `Extra ${customers}`, price: { id: price, amountMinor: 4900, currency: 'usd', interval: 'month', active: true, metered: false, meter: null }, customers, by: 'test',
      extra: { price: { id: extra, amountMinor: 20, currency: 'usd', interval: 'month', active: true, metered: true, meter: 'mtr_xc' }, meter } });
    expect(await plan(PLAN, PRICE, XPRICE, 2)).toBe('set');
    expect(await plan(PLAN5, PRICE5, XPRICE5, 5)).toBe('set');
  }, 60_000);

  afterAll(async () => {
    // What this file put on shared tables goes with it: a later file's sweep must find none of it.
    await admin?.query(`delete from customers_answered where business_id = any($1::uuid[])`, [mine]).catch(() => undefined);
    await admin?.query(`delete from workspace_billing where business_id = any($1::uuid[])`, [mine]).catch(() => undefined);
    await admin?.query(`update plans set active = false where id = any($1::text[])`, [[PLAN, PLAN5]]).catch(() => undefined);
    await db?.destroy(); await admin?.end();
  });

  it('J3 · ONLY A REPLY THAT LEFT COUNTS (0263): a draft written, thrown away, expired or overtaken never counts; approved or edited, it does', async () => {
    const a = await shop('j3-left', {});
    const write = async (c: string) => (await admin.query(`insert into drafts (business_id, conversation_id, capability, draft_text, status) values ($1, $2, 'qualify', 'Hello', 'pending') returning id`, [a, c])).rows[0].id as string;
    const decide = (id: string, status: string) => admin.query(`update drafts set status = $2, decided_at = now() where id = $1`, [id, status]);
    const [w, r, e, o, ok, ed] = [await conv(a), await conv(a), await conv(a), await conv(a), await conv(a), await conv(a)];
    await write(w.id);
    await decide(await write(r.id), 'rejected');
    await decide(await write(e.id), 'expired');
    await decide(await write(o.id), 'superseded');
    expect(await rows(a), 'nothing left: nobody counted').toEqual([]);
    await decide(await write(ok.id), 'approved');
    await decide(await write(ed.id), 'edited');
    expect((await rows(a)).map((x) => x.client).sort()).toEqual([ok.client, ed.client].sort());
  });

  it('J3 · THE OWNER\'S CEILING (0263): further customers stop at it — the month holds there, nobody past it is marked; none set, none applies', async () => {
    const a = await shop('j3-ceiling', {});
    await seed(a, 2);
    const { setExtraCeiling } = await import('../../src/db/billing.js');
    expect(await inTenant(a, (tx) => setExtraCeiling(tx, 1, 'owner:test'))).toBe(true);
    expect((await billing(a)).extra_ceiling).toBe(1);
    const c3 = await conv(a);
    expect(await held(a, c3.id), 'room under the ceiling: answered and charged').toBeNull();
    await answered(a, c3.id);
    expect((await marked(a)).length).toBe(1);
    const c4 = await conv(a);
    expect(await held(a, c4.id), 'at the ceiling: the month holds').toBe('plan_limit');
    // A reply that left anyway (an approval of a draft written before) counts the customer, never charges them.
    await answered(a, c4.id);
    expect((await rows(a)).length).toBe(4);
    expect((await marked(a)).length, 'never marked past the ceiling').toBe(1);
    const st = await state(a);
    expect([st.extraCeiling, st.extraThisMonth]).toEqual([1, 1]);
    // Cleared: no ceiling, the next further customer is charged again.
    expect(await inTenant(a, (tx) => setExtraCeiling(tx, null, 'owner:test'))).toBe(true);
    const c5 = await conv(a);
    expect(await held(a, c5.id)).toBeNull();
    await answered(a, c5.id);
    expect((await marked(a)).length).toBe(2);
    // A workspace that is not billed has no ceiling to set.
    const pilot = await shop('j3-pilot', {}, { pilot: true });
    expect(await inTenant(pilot, (tx) => setExtraCeiling(tx, 3, 'owner:test'))).toBe(false);
  });

  it('A DRAFT is a first answer too: the third customer\'s draft is the further one, once; a second conversation of the same customer adds nothing', async () => {
    const a = await shop('draft', {});
    await seed(a, 2);
    expect(await marked(a), 'within the count: nobody marked').toEqual([]);
    const c3 = await conv(a);
    expect(await held(a, c3.id), 'charged: not held').toBeNull();
    await drafted(a, c3.id);
    expect(await marked(a)).toEqual([expect.objectContaining({ client: c3.client, extra_price_id: XPRICE, extra_amount_minor: 20, extra_currency: 'usd', extra_meter_event: `nomi_further_${RUN}`, extra_reported_at: null })]);
    // The same customer again: another draft, the reply sent alone, and a second conversation of theirs.
    await drafted(a, c3.id);
    await answered(a, c3.id);
    const again = await conv(a, c3.client);
    await drafted(a, again.id);
    await answered(a, again.id);
    expect((await rows(a)).length).toBe(3);
    expect((await marked(a)).length, 'one customer, one charge').toBe(1);
    const st = await state(a);
    expect([st.extraCharged, st.customersThisMonth, st.extraThisMonth, st.extraOwedMinor]).toEqual([true, 3, 1, 20]);
    // A customer within the count, answered again after the count is passed, is still not a further one.
    const first = (await rows(a))[0]!;
    const theirs = (await admin.query(`select id::text as id from conversations where business_id = $1 and client_id = $2 limit 1`, [a, first.client])).rows[0].id as string;
    await drafted(a, theirs);
    expect((await marked(a)).map((r) => r.client)).toEqual([c3.client]);
  });

  it('A PILOT and an EXEMPT workspace past the count: never marked, never listed for Stripe, whatever their billing row says', async () => {
    const pilot = await shop('pilot', {}, { pilot: true });
    const exempt = await shop('exempt', { exempt: 'the operator' });
    for (const [label, b] of [['pilot', pilot], ['exempt', exempt]] as const) {
      await seed(b, 3);
      await drafted(b, (await conv(b)).id);
      expect((await rows(b)).length, label).toBe(4);
      expect(await marked(b), label).toEqual([]);
      expect(await toReport(b), label).toEqual([]);
      expect((await state(b)).extraCharged, label).toBe(false);
      expect(await held(b, (await conv(b)).id), `${label}: not billed, so never held either`).toBeNull();
    }
    calls.length = 0;
    await sweep();
    const customers = [(await billing(pilot)).stripe_customer_id, (await billing(exempt)).stripe_customer_id];
    expect(calls.filter((c) => customers.includes(c.args['customerId'] as string))).toEqual([]);
    // An exempt workspace whose subscription lacks the price is not offered the item either.
    await admin.query(`update workspace_billing set extra_price_id = null where business_id = $1`, [exempt]);
    expect((await admin.query(`select 1 from billing_to_add_extra() where business_id = $1`, [exempt])).rowCount).toBe(0);
  });

  it('A TRIAL or a payment in doubt: a draft past the count is counted, never marked; once paid, only customers first answered from then on are', async () => {
    for (const status of ['trial', 'past_due']) {
      const a = await shop(status, { status });
      await seed(a, 2);
      const c3 = await conv(a);
      expect(await held(a, c3.id), status).toBe('plan_limit');
      // A draft made outside the turn (a follow-up, an invoice reminder) is not behind the turn's gate.
      await drafted(a, c3.id);
      expect((await rows(a)).length, status).toBe(3);
      expect(await marked(a), status).toEqual([]);
      const c4 = await conv(a);
      await admin.query(`update workspace_billing set status = 'active' where business_id = $1`, [a]);
      expect(await held(a, c4.id)).toBeNull();
      await answered(a, c3.id);
      expect(await marked(a), 'the customer counted while it was free is not charged afterwards').toEqual([]);
      await answered(a, c4.id);
      expect((await marked(a)).map((r) => r.client)).toEqual([c4.client]);
    }
  });

  it('A NEW SUBSCRIPTION carries the price from the start: recorded by the sweep, charged with no add-item step; Stripe\'s later word keeps it', async () => {
    const { subscribeSweep } = await import('../../src/pipeline/billing.js');
    const a = await shop('new', { subscription: null, status: 'none', extra: null });
    await admin.query(`insert into channel_audit (business_id, action, actor, at) values ($1, 'connect', 'owner', now() - interval '120 days')`, [a]);
    calls.length = 0;
    expect(await subscribeSweep(db, stripe, new Date())).toBeGreaterThanOrEqual(1);
    const made = calls.filter((c) => c.op === 'subscription' && c.args['businessId'] === a);
    expect(made.length).toBe(1);
    expect(made[0]!.args).toMatchObject({ priceId: PRICE, extraPriceId: XPRICE, trialEnd: null });
    const w = await billing(a);
    expect([w.status, w.extra_price_id]).toEqual(['active', XPRICE]);
    expect(w.stripe_subscription_id).toMatch(/^sub_/);
    calls.length = 0;
    await sweep();
    expect(calls.filter((c) => c.op === 'item' && c.args['subscriptionId'] === w.stripe_subscription_id), 'no second item').toEqual([]);
    expect(await subscribeSweep(db, stripe, new Date()), 'once').toBe(0);
    await seed(a, 3);
    expect((await marked(a)).length).toBe(1);
    // Stripe's event for the same subscription, naming either of its two prices first: the plan and the price stay.
    for (const first of [PRICE, XPRICE]) {
      await admin.query(`select billing_subscription($1, $2, 'active', now() + interval '30 days', null, $3, now())`, [w.stripe_customer_id, w.stripe_subscription_id, first]);
      const after = await billing(a);
      expect([after.plan_id, after.status, after.extra_price_id], first).toEqual([PLAN, 'active', XPRICE]);
    }
    expect(await held(a, (await conv(a)).id)).toBeNull();
  });

  it('THE MONTH is UTC\'s: last month\'s customers count for nothing now; a further customer of last month is still told, one older than 34 days is not', async () => {
    const a = await shop('month', {});
    const last = `(date_trunc('month', now() at time zone 'UTC') - interval '1 month')::date`;
    const put = async (monthSql: string, age: string, extra: boolean) => {
      const c = await conv(a);
      await admin.query(`insert into customers_answered (business_id, month, client_id, first_at, extra_price_id, extra_amount_minor, extra_currency, extra_meter_event)
        values ($1, ${monthSql}, $2, now() - $3::interval, $4, $5, $6, $7)`,
        [a, c.client, age, extra ? XPRICE : null, extra ? 20 : null, extra ? 'usd' : null, extra ? `nomi_further_${RUN}` : null]);
      return c;
    };
    await put(last, '3 days', false); await put(last, '3 days', false);
    const recent = await put(last, '2 days', true);
    const old = await put(`date_trunc('month', (now() - interval '35 days') at time zone 'UTC')::date`, '35 days', true);
    // This month starts from nothing.
    let st = await state(a);
    expect([st.customersThisMonth, st.extraThisMonth, st.extraOwedMinor]).toEqual([0, 0, 0]);
    await seed(a, 2);
    expect((await marked(a)).filter((r) => r.client !== recent.client && r.client !== old.client), 'the first two of this month are the plan\'s').toEqual([]);
    const c3 = await conv(a);
    // A customer of last month, first answered this month, is this month's customer.
    await answered(a, recent.id);
    st = await state(a);
    expect([st.customersThisMonth, st.extraThisMonth, st.extraOwedMinor], 'last month\'s customer is this month\'s third').toEqual([3, 1, 20]);
    await answered(a, c3.id);
    st = await state(a);
    expect([st.customersThisMonth, st.extraThisMonth, st.extraOwedMinor]).toEqual([4, 2, 40]);
    // What Stripe is told: last month's (recent) and this month's two; never the one older than 34 days.
    const due = await toReport(a);
    expect(due.length).toBe(3);
    expect(new Set(due.map((r) => r.ref)).size, 'one reference a customer a month').toBe(3);
    calls.length = 0;
    await sweep();
    const cus = await billingCustomer(a);
    const told = calls.filter((c) => c.op === 'meter' && c.args['customerId'] === cus);
    expect(told.length).toBe(3);
    // Nothing of the customer leaves: the event name, the workspace's Stripe customer, an opaque reference, a time.
    for (const c of told) {
      expect(Object.keys(c.args).sort()).toEqual(['at', 'customerId', 'eventName', 'ref']);
      expect(String(c.args['ref'])).toMatch(/^[0-9a-f]{32}$/);
      for (const r of await rows(a)) expect(JSON.stringify(c.args)).not.toContain(r.client);
    }
    const after = await rows(a);
    expect(after.find((r) => r.client === old.client)!.extra_reported_at, 'too old for Stripe: kept, untold').toBeNull();
    expect(after.filter((r) => r.extra_price_id && r.extra_reported_at).length).toBe(3);
    calls.length = 0;
    await sweep();
    expect(calls.filter((c) => c.op === 'meter').length, 'a yes is never repeated').toBe(0);

    // No Stripe customer: nothing to tell it under.
    const b = await shop('nocustomer', {});
    await seed(b, 3);
    expect((await marked(b)).length).toBe(1);
    await admin.query(`update workspace_billing set stripe_customer_id = null where business_id = $1`, [b]);
    expect(await toReport(b)).toEqual([]);
  });
  const billingCustomer = async (business: string) => (await billing(business)).stripe_customer_id as string;

  it('ONE WORKSPACE Stripe refuses does not keep the others\' further customers from being told', async () => {
    const bad = await shop('refused', {});
    const good = await shop('fine', {});
    try {
      // 201 further customers of a workspace whose Stripe customer is gone (every event refused), all earlier than the other's one.
      await admin.query(`with c as (insert into clients (business_id, display_name) select $1, 'C' from generate_series(1, 201) returning id)
        insert into customers_answered (business_id, month, client_id, first_at, extra_price_id, extra_amount_minor, extra_currency, extra_meter_event)
        select $1, ${MONTH}, c.id, now() - interval '1 hour', $2, 20, 'usd', $3 from c`, [bad, XPRICE, `nomi_further_${RUN}`]);
      await seed(good, 3);
      expect((await marked(good)).length).toBe(1);
      refuse.add(await billingCustomer(bad));
      for (let i = 0; i < 3; i++) await sweep();
      expect((await marked(good))[0]!.extra_reported_at, 'told within three sweeps').not.toBeNull();
    } finally {
      refuse.clear();
      await admin.query(`delete from customers_answered where business_id = $1`, [bad]);
    }
  }, 60_000);

  it('THE LETTERS: `plan_nearing` once, with the trial-ending letter due in the same sweep; never after the limit letter; no price said on a trial', async () => {
    // A trial that ends in two days, at four of five: both letters are owed.
    const a = await shop('letters', { plan: PLAN5, extra: XPRICE5, status: 'trial', trialEndsAt: new Date(Date.now() + 2 * 86400_000).toISOString() });
    await seed(a, 3);
    expect((await alerts(a)).map((x) => x[0])).toEqual(['billing_trial_ending']);
    await seed(a, 1);
    const got = [...await alerts(a), ...await alerts(a)];
    expect(got, 'the month will hold on a trial: no price in the letter').toEqual([['plan_nearing', 5, null]]);
    expect(await alerts(a), 'once').toEqual([]);
    await seed(a, 1);
    expect(await alerts(a)).toEqual([['plan_limit', 5, null]]);

    // Both due in the very same sweep: each is sent, once, within two sweeps.
    const both = await shop('both', { plan: PLAN5, extra: XPRICE5, status: 'trial', trialEndsAt: new Date(Date.now() + 2 * 86400_000).toISOString() });
    await seed(both, 4);
    const two = [...await alerts(both), ...await alerts(both), ...await alerts(both)].map((x) => x[0]).sort();
    expect(two).toEqual(['billing_trial_ending', 'plan_nearing']);

    // Paid and charged, the count passed before any sweep: the limit letter only, and no "nearing" after it — even
    // when the count falls back under the plan's (a customer erased; a larger count on the plan).
    const b = await shop('passed', { plan: PLAN5, extra: XPRICE5 });
    await seed(b, 5);
    expect(await alerts(b)).toEqual([['plan_extra', 5, 20]]);
    const one = (await rows(b))[0]!;
    await admin.query(`select erase_customer_rows($1::uuid, $2::uuid, null)`, [b, one.client]);
    expect((await rows(b)).length).toBe(4);
    expect(await alerts(b), 'four of five again, after the limit letter').toEqual([]);
    expect(await alerts(b)).toEqual([]);

    // Paid and charged at four of five: the price is in the letter.
    const c = await shop('priced', { plan: PLAN5, extra: XPRICE5 });
    await seed(c, 4);
    expect(await alerts(c)).toEqual([['plan_nearing', 5, 20]]);
    // An exempt workspace is written to about none of it.
    const e = await shop('exempt-letters', { plan: PLAN5, extra: XPRICE5, exempt: 'the operator' });
    await seed(e, 5);
    expect(await alerts(e)).toEqual([]);
  });

  it('TWO FIRST ANSWERS IN THE SAME INSTANT never mark more than are past the count; the same customer twice is one row', async () => {
    const one = new pg.Client({ connectionString: MIGRATE_URL });
    const two = new pg.Client({ connectionString: MIGRATE_URL });
    await one.connect(); await two.connect();
    try {
      // One short of the count: two new customers at once make three — at most one is past it.
      const a = await shop('race', {});
      await seed(a, 1);
      const [x, y] = [await conv(a), await conv(a)];
      await one.query('begin'); await two.query('begin');
      await answered(a, x.id, one); await answered(a, y.id, two);
      await one.query('commit'); await two.query('commit');
      expect((await rows(a)).length).toBe(3);
      expect((await marked(a)).length, 'never more than the customers past the count').toBeLessThanOrEqual(1);

      // Exactly at the count: both are past it.
      const b = await shop('race-at', {});
      await seed(b, 2);
      const [p, q] = [await conv(b), await conv(b)];
      await one.query('begin'); await two.query('begin');
      await answered(b, p.id, one); await answered(b, q.id, two);
      await one.query('commit'); await two.query('commit');
      expect((await rows(b)).length).toBe(4);
      expect((await marked(b)).length).toBeLessThanOrEqual(2);

      // The same customer in two conversations, first answered in both at once: one row, one charge.
      const s1 = await conv(b); const s2 = await conv(b, s1.client);
      await one.query('begin'); await two.query('begin');
      await answered(b, s1.id, one);
      const waiting = answered(b, s2.id, two);
      await one.query('commit'); await waiting; await two.query('commit');
      const theirs = (await rows(b)).filter((r) => r.client === s1.client);
      expect(theirs.length).toBe(1);
      expect(theirs[0]!.extra_price_id).toBe(XPRICE);
      // And when the first of the two is rolled back, the second still counts them, marked.
      const r1 = await conv(b); const r2 = await conv(b, r1.client);
      await one.query('begin'); await two.query('begin');
      await answered(b, r1.id, one);
      const pending = answered(b, r2.id, two);
      await one.query('rollback'); await pending; await two.query('commit');
      expect((await rows(b)).filter((r) => r.client === r1.client).map((r) => r.extra_price_id)).toEqual([XPRICE]);
    } finally {
      await one.query('rollback').catch(() => undefined); await two.query('rollback').catch(() => undefined);
      await one.end(); await two.end();
    }
  });

  it('ERASING a customer whose row is marked: the row goes, told to Stripe or not, and the erasure knows every column', async () => {
    expect((await admin.query('select customer_erasure_problems() as p')).rows[0].p).toEqual([]);
    const a = await shop('erase', {});
    await seed(a, 2);
    const untold = await conv(a); await answered(a, untold.id);
    const told = await conv(a); await answered(a, told.id);
    expect((await marked(a)).length).toBe(2);
    await admin.query(`update customers_answered set extra_reported_at = now() where business_id = $1 and client_id = $2`, [a, told.client]);
    for (const c of [untold, told]) await admin.query(`select erase_customer_rows($1::uuid, $2::uuid, null)`, [a, c.client]);
    expect((await rows(a)).length).toBe(2);
    expect(await marked(a)).toEqual([]);
    expect(await toReport(a)).toEqual([]);
    // The month goes on: the next new customer is the third again, and a further one.
    const next = await conv(a); await answered(a, next.id);
    expect((await marked(a)).map((r) => r.client)).toEqual([next.client]);
    // A customer WITHIN the count erased while a further one stays: the page's figures are still each row's own.
    const first = (await rows(a))[0]!;
    await admin.query(`select erase_customer_rows($1::uuid, $2::uuid, null)`, [a, first.client]);
    const st = await state(a);
    expect([st.customersThisMonth, st.extraThisMonth, st.extraOwedMinor]).toEqual([2, 1, 20]);
  });

  it('A PLAN\'S COUNT CHANGED in the month: what is marked stays marked, nothing is marked backwards', async () => {
    const id = `xcv-${RUN}`;
    const set = (customers: number) => op.setPlan(admin, {
      id, name: 'Varies', price: { id: `price_${RUN}xcvplan`, amountMinor: 4900, currency: 'usd', interval: 'month', active: true, metered: false, meter: null }, customers, by: 'test',
      extra: { price: { id: `price_${RUN}xcvextra`, amountMinor: 20, currency: 'usd', interval: 'month', active: true, metered: true, meter: 'mtr_xc' }, meter: { id: 'mtr_xc', eventName: `nomi_further_${RUN}`, usable: true } } });
    try {
      expect(await set(4)).toBe('set');
      const a = await shop('varies', { plan: id, extra: `price_${RUN}xcvextra` });
      await seed(a, 4);
      expect(await marked(a)).toEqual([]);
      expect(await set(2), 'the count lowered under a running month').toBe('set');
      expect(await marked(a), 'customers answered within the count as it stood are not charged backwards').toEqual([]);
      await seed(a, 1);
      expect((await marked(a)).length).toBe(1);
      expect(await set(10)).toBe('set');
      expect((await marked(a)).length, 'a charge recorded stays').toBe(1);
      await seed(a, 1);
      expect((await marked(a)).length, 'six of ten: within the plan again').toBe(1);
    } finally {
      await admin.query(`update plans set active = false where id = $1`, [id]);
    }
  });

  it('A FOLLOW-UP OR AN INVOICE REMINDER is not an answer (0251): past the count it is neither counted nor marked; the customer\'s own reply later is', async () => {
    const a = await shop('follow-up', {});
    await seed(a, 2);
    const c = await conv(a);
    await followUp(a, c.id);
    expect((await rows(a)).length).toBe(2);
    expect((await marked(a)).length).toBe(0);
    await drafted(a, c.id);
    expect((await rows(a)).length).toBe(3);
    expect((await marked(a)).length).toBe(1);
  });

  it('THE APP ROLE asks through the functions only: no table, and not who is charged', async () => {
    const { sql } = await import('kysely');
    const a = await shop('role', {});
    await seed(a, 3);
    for (const stmt of [sql`select * from customers_answered`, sql`update customers_answered set extra_reported_at = now()`,
      sql`update customers_answered set extra_price_id = null, extra_amount_minor = null, extra_currency = null, extra_meter_event = null`,
      sql`select * from plans`, sql`update workspace_billing set extra_price_id = null`, sql`update workspace_billing set told_plan_nearing_month = null`,
      sql`select * from plan_extra_price(${a}::uuid)`]) {
      await expect(inTenant(a, (tx) => stmt.execute(tx))).rejects.toThrow(/permission denied/);
    }
    // Its own row it may read; another workspace's it cannot see.
    const other = await shop('role-other', {});
    expect(await inTenant(a, async (tx) => (await sql<{ b: string }>`select business_id::text as b from workspace_billing`.execute(tx)).rows.map((r) => r.b))).toEqual([a]);
    expect(other).not.toBe(a);
    expect((await marked(a)).length).toBe(1);
  });
});
