import {settingsHref} from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID, createHmac } from 'node:crypto';
import pg from 'pg';
import Fastify from 'fastify';
import { flashSaid } from './tenant.js';
// @ts-expect-error — the operator tool, plain JS on purpose (tools/ is not type-checked).
import * as op from '../../tools/lib/operator.mjs';

/**
 * BILL (0117) — BILLING, over Postgres and the web app, with Stripe a fake
 * behind its own client (never the network):
 *
 *   · not set up, or a pilot: nothing to pay, nothing held;
 *   · the owner chooses a plan and saves a card on Stripe's page (setup mode:
 *     nothing charged); the signed webhook makes it the default; a bad
 *     signature or a repeat changes nothing;
 *   · card upfront: while the switch is on, no channel connects without one;
 *   · the trial's clock from the first channel connected, granted on request;
 *   · Stripe's word on the subscription, newest only; a lapse holds the
 *     assistant; the owner's e-mails, each once, opening Billing;
 *   · the unit: customers answered a month — a new customer past it goes to a
 *     person, one already answered does not; practice never counts;
 *   · seats and assistants the plan allows;
 *   · the app role reads its own row, and writes nothing directly.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const PILOT = `b1110000-0000-4000-8000-${RUN}0001`;
const CODE = `bill-${RUN}`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const WHSEC = 'whsec_testsecret00000000001';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };
const PLAN = `starter-${RUN}`;
const PRICE = `price_${RUN}starter`;

type Call = { op: string; args: unknown };

d('BILL · billing (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let bare: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let admin: pg.Client;
  let t: typeof import('../../src/core/owner/i18n/messages.js')['t'];
  const calls: Call[] = [];
  let failNext = false;
  let failItem = false;
  let failMeter = false;
  const stripe: import('../../src/billing/stripe.js').StripeClient = {
    createCustomer: async (i) => { calls.push({ op: 'customer', args: i }); return { ok: true, value: { id: `cus_${RUN}${i.businessId.slice(-4)}` } }; },
    setupCheckout: async (i) => { calls.push({ op: 'checkout', args: i }); return { ok: true, value: { id: `cs_${RUN}`, url: `https://checkout.stripe.test/c/${RUN}` } }; },
    setupIntentPaymentMethod: async (id) => { calls.push({ op: 'intent', args: id }); return failNext ? (failNext = false, { ok: false, error: 'stripe 503', retryable: true }) : { ok: true, value: { paymentMethod: `pm_${RUN}` } }; },
    setDefaultPaymentMethod: async (c, pm) => { calls.push({ op: 'default', args: [c, pm] }); return { ok: true, value: null }; },
    createSubscription: async (i) => { calls.push({ op: 'subscription', args: i }); return { ok: true, value: { id: `sub_${RUN}${i.businessId.slice(-4)}`, status: i.trialEnd ? 'trialing' : 'active', currentPeriodEnd: i.trialEnd ?? Math.floor(Date.now() / 1000) + 30 * 86400, trialEnd: i.trialEnd } }; },
    price: async () => ({ ok: false, error: 'not used', retryable: false }),
    meter: async () => ({ ok: false, error: 'not used', retryable: false }),
    addSubscriptionItem: async (i) => { calls.push({ op: 'item', args: i }); return failItem ? { ok: false, error: 'stripe 503', retryable: true } : { ok: true, value: { id: `si_${RUN}` } }; },
    meterEvent: async (i) => { calls.push({ op: 'meter', args: i }); return failMeter ? { ok: false, error: 'stripe 503', retryable: true } : { ok: true, value: null }; },
    portal: async (i) => { calls.push({ op: 'portal', args: i }); return { ok: true, value: { url: `https://billing.stripe.test/p/${RUN}` } }; },
  };
  const cookieOf = (r: { headers: Record<string, unknown> }) => ([] as string[]).concat(r.headers['set-cookie'] as string | string[] ?? [])
    .map((c) => c.split(';')[0]!).find((c) => c.startsWith('yf_session=') && c !== 'yf_session=') ?? '';
  const post = (a: typeof app, cookie: string, url: string, fields: Record<string, string> = {}) =>
    a.inject({ method: 'POST', url, headers: { ...FORM, cookie }, payload: new URLSearchParams(fields).toString() });
  const get = (a: typeof app, cookie: string, url: string) => a.inject({ method: 'GET', url: settingsHref(url), headers: { cookie } });
  const hook = (event: Record<string, unknown>, secret = WHSEC, at = Math.floor(Date.now() / 1000)) => {
    const body = JSON.stringify(event);
    return app.inject({ method: 'POST', url: '/hooks/stripe', payload: body,
      headers: { 'content-type': 'application/json', 'stripe-signature': `t=${at},v1=${createHmac('sha256', secret).update(`${at}.${body}`).digest('hex')}` } });
  };
  const shops: Record<'a' | 'b', { id: string; cookie: string }> = {} as Record<'a' | 'b', { id: string; cookie: string }>;
  let pilotCookie = '';
  const row = async (id: string) => (await admin.query(`select * from workspace_billing where business_id = $1`, [id])).rows[0];
  const inTenant = async <T>(id: string, fn: (tx: import('../../src/db/client.js').Tx) => Promise<T>) => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(id); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    const { provisionAccount } = await import('../../src/db/accounts.js');
    const { hashPassword } = await import('../../src/security/password.js');
    ({ t } = await import('../../src/core/owner/i18n/messages.js'));
    db = createDb(DATABASE_URL!);
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [PILOT, `BILL installation ${RUN}`]);
    expect(await op.setPlan(admin, { id: PLAN, name: 'Starter', price: { id: PRICE, amountMinor: 4900, currency: 'usd', interval: 'month', active: true },
      customers: 2, seats: 2, assistants: 1, by: 'test' })).toBe('set');
    const base = {
      db, businessId: PILOT, accessCode: CODE, sessionSecret: SECRET, publicBaseUrl: 'https://nomi.test',
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled', secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
    };
    app = Fastify({ logger: false });
    registerWebApp(app, { ...base, stripe: { client: stripe, webhookSecret: WHSEC } } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    bare = Fastify({ logger: false });
    registerWebApp(bare, base as unknown as Parameters<typeof registerWebApp>[1]);
    await bare.ready();
    pilotCookie = cookieOf(await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM }));
    for (const k of ['a', 'b'] as const) {
      const email = `bill-${k}-${RUN}@shop.example`;
      const made = await provisionAccount(db, {
        factory: `BILL ${k} ${RUN}`, language: 'en', ownerName: 'Maya', email, passwordHash: await hashPassword(`bill-password-${RUN}`),
        invite: null, inviteRequired: false, termsVersion: 'abcdef012345',
        profile: { kind: 'retail', sells: 'tea', country: 'AE', website: null, teamSize: '1', channels: [] },
      });
      if (made.code !== 'created') throw new Error(made.code);
      const cookie = cookieOf(await app.inject({ method: 'POST', url: '/login', headers: FORM,
        payload: new URLSearchParams({ email, password: `bill-password-${RUN}` }).toString() }));
      expect(cookie, k).not.toBe('');
      shops[k] = { id: made.businessId, cookie };
    }
  }, 90_000);
  afterAll(async () => {
    await op.clearOperatorFlag(admin, { flag: 'billing_required', businessId: null }).catch(() => undefined);
    await admin.query(`update plans set active = false where id = $1`, [PLAN]).catch(() => undefined);
    await app?.close(); await bare?.close(); await db?.destroy(); await admin?.end();
  });

  it('NOT SET UP, OR A PILOT: nothing to pay, and the page says so', async () => {
    expect((await get(bare, shops.a.cookie, '/app/settings/billing')).body).toContain(t('en', 'billing.notConfigured'));
    expect(flashSaid(await post(bare, shops.a.cookie, '/app/settings/billing/card', { plan: PLAN }), SECRET)).toBe(t('en', 'billing.flash.notConfigured'));
    expect((await bare.inject({ method: 'POST', url: '/hooks/stripe', payload: '{}', headers: { 'content-type': 'application/json' } })).statusCode).toBe(404);
    expect((await get(app, pilotCookie, '/app/settings/billing')).body).toContain(t('en', 'billing.notBilled'));
  });

  it('A PLAN AND A CARD: Stripe\'s page in setup mode — nothing charged; one customer, by this workspace', async () => {
    const page = (await get(app, shops.a.cookie, '/app/settings/billing')).body;
    expect(page).toContain(t('en', 'billing.status.none'));
    expect(page).toContain('$49.00');
    expect(page).toContain(t('en', 'billing.plan.customers', { n: 2 }));
    const r = await post(app, shops.a.cookie, '/app/settings/billing/card', { plan: PLAN });
    expect([r.statusCode, r.headers['location']]).toEqual([302, `https://checkout.stripe.test/c/${RUN}`]);
    const checkout = calls.find((c) => c.op === 'checkout')!.args as { successUrl: string; businessId: string };
    expect(checkout).toMatchObject({ businessId: shops.a.id, successUrl: 'https://nomi.test/app/settings/billing?card=saved' });
    expect(await row(shops.a.id)).toMatchObject({ plan_id: PLAN, stripe_customer_id: `cus_${RUN}${shops.a.id.slice(-4)}`, card_saved_at: null, status: 'none' });
    // Again: the same customer, never a second.
    await post(app, shops.a.cookie, '/app/settings/billing/card', { plan: PLAN });
    expect(calls.filter((c) => c.op === 'customer')).toHaveLength(1);
    expect(flashSaid(await post(app, shops.a.cookie, '/app/settings/billing/card', { plan: 'no-such-plan' }), SECRET)).toBe(t('en', 'billing.flash.noPlan'));
  });

  it('THE SIGNED WEBHOOK saves the card; a bad signature, a repeat, or another workspace\'s session change nothing; a failure asks Stripe to retry', async () => {
    const customer = `cus_${RUN}${shops.a.id.slice(-4)}`;
    const event = (id: string, business = shops.a.id) => ({ id, type: 'checkout.session.completed', created: Math.floor(Date.now() / 1000),
      data: { object: { mode: 'setup', customer, setup_intent: `seti_${RUN}`, metadata: { business_id: business } } } });
    expect((await hook(event(`evt_${RUN}bad`), 'whsec_notthesecret00000001')).statusCode).toBe(400);
    expect((await hook(event(`evt_${RUN}other`, shops.b.id))).statusCode).toBe(200);
    expect((await row(shops.a.id)).card_saved_at).toBeNull();
    failNext = true;
    expect((await hook(event(`evt_${RUN}card`))).statusCode, 'Stripe asked to send it again').toBe(500);
    expect((await row(shops.a.id)).card_saved_at).toBeNull();
    expect((await hook(event(`evt_${RUN}card`))).statusCode).toBe(200);
    expect((await row(shops.a.id)).card_saved_at).not.toBeNull();
    const defaults = calls.filter((c) => c.op === 'default').length;
    expect((await hook(event(`evt_${RUN}card`))).statusCode).toBe(200);
    expect(calls.filter((c) => c.op === 'default').length, 'a repeat is handled once').toBe(defaults);
    expect((await get(app, shops.a.cookie, '/app/settings/billing')).body).toContain(t('en', 'billing.status.cardSaved', { plan: 'Starter' }));
  });

  it('CARD UPFRONT: while the switch is on, no channel connects without a card — with one, the gate is open', async () => {
    expect(await op.setOperatorFlag(admin, { flag: 'billing_required', businessId: null, reason: `bill ${RUN}`, by: 'test' })).toBe(1);
    expect(flashSaid(await get(app, shops.b.cookie, '/app/connect/meta/start'), SECRET)).toBe(t('en', 'connect.flash.card'));
    expect(flashSaid(await get(app, shops.a.cookie, '/app/connect/meta/start'), SECRET)).toBe(t('en', 'connect.flash.not_configured'));
    expect(flashSaid(await get(app, pilotCookie, '/app/connect/meta/start'), SECRET)).toBe(t('en', 'connect.flash.not_configured'));
    expect(await op.clearOperatorFlag(admin, { flag: 'billing_required', businessId: null })).toBe(1);
  });

  it('THE TRIAL, granted on request, runs from the first channel connected; the subscription made once', async () => {
    expect(await op.grantTrial(admin, { businessId: shops.a.id, days: 14, by: 'operator' })).toBe('granted');
    const { subscribeSweep } = await import('../../src/pipeline/billing.js');
    expect(await subscribeSweep(db, stripe, new Date()), 'no channel yet').toBeGreaterThanOrEqual(0);
    expect((await row(shops.a.id)).stripe_subscription_id).toBeNull();
    const connected = new Date(Date.now() - 86_400_000);
    // J3 (0263) — a mailbox: a Page would start the trial only once Meta approved Nomi.
    await admin.query(`insert into mail_accounts (business_id, provider, address, refresh_token_ciphertext, fingerprint, scopes, connected_by, connected_at)
                       values ($1, 'google', $2, 'v1.not-a-real-token', '0123456789ab', 'x', 'test', $3)`, [shops.a.id, `bill-a-${RUN}@shop.example`, connected]);
    await subscribeSweep(db, stripe, new Date());
    const sub = calls.filter((c) => c.op === 'subscription' && (c.args as { businessId: string }).businessId === shops.a.id);
    expect(sub).toHaveLength(1);
    expect((sub[0]!.args as { trialEnd: number }).trialEnd).toBe(Math.floor((connected.getTime() + 14 * 86_400_000) / 1000));
    const r = await row(shops.a.id);
    expect(r).toMatchObject({ status: 'trial', stripe_subscription_id: `sub_${RUN}${shops.a.id.slice(-4)}` });
    expect(new Date(r.trial_started_at).getTime()).toBe(connected.getTime());
    await subscribeSweep(db, stripe, new Date());
    expect(calls.filter((c) => c.op === 'subscription' && (c.args as { businessId: string }).businessId === shops.a.id)).toHaveLength(1);
    expect(await op.grantTrial(admin, { businessId: shops.a.id, days: 30, by: 'operator' }), 'after the subscription, Stripe holds it').toBe('subscribed');
  });

  it('STRIPE\'S WORD, newest only: past due, then lapsed — the assistant held; an older event changes nothing; paid again, released', async () => {
    const customer = `cus_${RUN}${shops.a.id.slice(-4)}`;
    const now = Math.floor(Date.now() / 1000);
    const sub = (id: string, status: string, created: number, type = 'customer.subscription.updated') => ({ id, type, created,
      data: { object: { id: `sub_${RUN}${shops.a.id.slice(-4)}`, customer, status, current_period_end: now + 86400, trial_end: null, items: { data: [{ price: { id: PRICE } }] } } } });
    const { assistantHold } = await import('../../src/db/assistantStop.js');
    expect((await hook(sub(`evt_${RUN}s1`, 'past_due', now - 30))).statusCode).toBe(200);
    expect((await row(shops.a.id)).status).toBe('past_due');
    expect(await inTenant(shops.a.id, (tx) => assistantHold(tx, shops.a.id)), 'past due: Stripe still retries, nothing held').toBeNull();
    expect((await hook(sub(`evt_${RUN}s2`, 'canceled', now - 10, 'customer.subscription.deleted'))).statusCode).toBe(200);
    expect((await row(shops.a.id)).status).toBe('lapsed');
    expect(await inTenant(shops.a.id, (tx) => assistantHold(tx, shops.a.id))).toBe('billing');
    expect((await hook(sub(`evt_${RUN}s0`, 'active', now - 60))).statusCode).toBe(200);
    expect((await row(shops.a.id)).status, 'an older event, delivered late').toBe('lapsed');
    expect((await get(app, shops.a.cookie, '/app/settings/billing')).body).toContain(t('en', 'billing.status.lapsed'));
    // The owner's e-mails, each once, opening Billing.
    const { billingAlerts } = await import('../../src/pipeline/billing.js');
    const mine = (await billingAlerts(db)).filter((j) => j.businessId === shops.a.id).map((j) => j.kind).sort();
    expect(mine, 'lapsed now: the trial-ending and failed-payment lines are for a trial and a payment in doubt').toEqual(['billing_lapsed']);
    expect((await billingAlerts(db)).filter((j) => j.businessId === shops.a.id)).toEqual([]);
    const { deliverOwnerAlert } = await import('../../src/pipeline/notify.js');
    const outbox: { to: string; subject: string; text: string }[] = [];
    const mail = { from: 'no-reply@nomi.test', send: async (m: { to: string; subject: string; text: string }) => { outbox.push(m); return { ok: true as const }; } };
    expect(await deliverOwnerAlert({ db, adapter: { sendText: async () => ({ ok: false as const, retryable: false, error: 'none' }) }, mail, publicBaseUrl: 'https://nomi.test' },
      { businessId: shops.a.id, kind: 'billing_lapsed', conversationId: null })).toBe('sent');
    expect(outbox[0]!.subject).toBe(t('en', 'notify.billing_lapsed.subject'));
    expect(outbox[0]!.text).toContain('https://nomi.test/app/settings/billing');
    expect((await hook(sub(`evt_${RUN}s3`, 'active', now))).statusCode).toBe(200);
    expect(await inTenant(shops.a.id, (tx) => assistantHold(tx, shops.a.id)), 'paid again').toBeNull();
  });

  it('THE UNIT: customers answered a month — a new one past the plan goes to a person; one already answered does not; practice never counts', async () => {
    const conv = async (business: string) => {
      const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, 'C') returning id`, [business])).rows[0].id;
      return (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'messenger') returning id::text as id`, [business, client])).rows[0].id as string;
    };
    const answered = (business: string, c: string) => admin.query(`insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'auto_sent', '{}')`, [business, c]);
    const { planLimitReached } = await import('../../src/db/billing.js');
    const [c1, c2, c3] = [await conv(shops.a.id), await conv(shops.a.id), await conv(shops.a.id)];
    // A reply sent alone counts its customer; so does a draft (found 2026-10-01: the drafts trigger failed every insert).
    const drafted = async (business: string, c: string) => {
      const m = `bill-${randomUUID()}`;
      await admin.query(`insert into turns (message_id, business_id, conversation_id, state_before, input, decision, engine, engine_version)
                         values ($1, $2, $3, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'service', 'test')`, [m, business, c]);
      return (await admin.query(`insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status)
                         values ($1, $2, 'quote', 'A reply', $3, 'pending') returning id`, [business, c, m])).rows[0].id as string;
    };
    // J3 (0263) — a draft counts when the owner's yes sends it; one only written, or thrown away, never does.
    const decide = (id: string, status: string) => admin.query(`update drafts set status = $2, decided_at = now() where id = $1`, [id, status]);
    await answered(shops.a.id, c1); await decide(await drafted(shops.a.id, c1), 'approved'); await decide(await drafted(shops.a.id, c2), 'edited');
    await drafted(shops.a.id, c3); await decide(await drafted(shops.a.id, c3), 'rejected');
    expect((await admin.query(`select count(*)::int as n from customers_answered where business_id = $1`, [shops.a.id])).rows[0].n, 'once a month each').toBe(2);
    expect(await inTenant(shops.a.id, (tx) => planLimitReached(tx, c3))).toBe(true);
    expect(await inTenant(shops.a.id, (tx) => planLimitReached(tx, c1))).toBe(false);
    const { turnHold } = await import('../../src/db/assistantStop.js');
    expect(await inTenant(shops.a.id, (tx) => turnHold(tx, shops.a.id, c3))).toBe('plan_limit');
    // A practice copy's customer is never counted.
    const copy = randomUUID();
    await admin.query(`insert into businesses (id, name, practice_of) values ($1, $2, $3)`, [copy, `BILL copy ${RUN}`, shops.a.id]);
    await answered(copy, await conv(copy));
    expect((await admin.query(`select count(*)::int as n from customers_answered where business_id in ($1, $2)`, [shops.a.id, copy])).rows[0].n).toBe(2);
    expect((await get(app, shops.a.cookie, '/app/settings/billing')).body).toContain(t('en', 'billing.usage.customers', { n: 2, limit: 2 }));
  });

  it('0246 · PAST THE PLAN\'S COUNT: answered and charged on a paid plan that carries the price; held everywhere else; told once', async () => {
    const XPRICE = `price_${RUN}extra`;
    const month = `date_trunc('month', now() at time zone 'UTC')::date`;
    const conv = async (business: string) => {
      const client = (await admin.query(`insert into clients (business_id, display_name) values ($1, 'C') returning id`, [business])).rows[0].id;
      return (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'messenger') returning id::text as id`, [business, client])).rows[0].id as string;
    };
    const answered = (c: string) => admin.query(`insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'auto_sent', '{}')`, [shops.a.id, c]);
    const extras = async () => (await admin.query(`select extra_price_id, extra_amount_minor, extra_currency, extra_meter_event, extra_reported_at from customers_answered
      where business_id = $1 and extra_price_id is not null order by first_at`, [shops.a.id])).rows;
    const { turnHold } = await import('../../src/db/assistantStop.js');
    const { billingState, plansOnOffer, claimBillingAlerts } = await import('../../src/db/billing.js');
    const { extraCustomersSweep } = await import('../../src/pipeline/billing.js');
    const held = (c: string) => inTenant(shops.a.id, (tx) => turnHold(tx, shops.a.id, c));
    const base = { id: PLAN, name: 'Starter', price: { id: PRICE, amountMinor: 4900, currency: 'usd', interval: 'month', active: true }, customers: 2, seats: 2, assistants: 1, by: 'test' };
    const xprice = { id: XPRICE, amountMinor: 20, currency: 'usd', interval: 'month', active: true, metered: true, meter: 'mtr_1' };
    const meter = { id: 'mtr_1', eventName: 'nomi_further_customer', usable: true };
    const c3 = await conv(shops.a.id);
    expect((await row(shops.a.id)).status, 'the plan is paid').toBe('active');
    expect(await held(c3), 'no price on the plan: the month holds').toBe('plan_limit');

    // The price is read from Stripe and checked: metered, on a meter Nomi can report to, in the plan's currency and period.
    expect(await op.setPlan(admin, { ...base, price: { ...base.price, metered: true } })).toBe('plan_metered');
    expect(await op.setPlan(admin, { ...base, extra: { price: { ...xprice, metered: false, meter: null }, meter: null } })).toBe('extra_not_metered');
    expect(await op.setPlan(admin, { ...base, extra: { price: xprice, meter: { ...meter, usable: false } } })).toBe('extra_not_metered');
    expect(await op.setPlan(admin, { ...base, extra: { price: { ...xprice, currency: 'eur' }, meter } })).toBe('extra_mismatch');
    expect(await op.setPlan(admin, { ...base, extra: { price: { ...xprice, amountMinor: 0 }, meter } })).toBe('extra_invalid');
    expect(await op.setPlan(admin, { ...base, extra: { price: xprice, meter } })).toBe('set');
    expect((await inTenant(shops.a.id, (tx) => plansOnOffer(tx))).find((p) => p.id === PLAN)!.extraAmountMinor).toBe(20);

    // A subscription made before the plan had the price: the month still holds until Stripe has the item.
    expect(await held(c3), 'the subscription does not carry the price yet').toBe('plan_limit');
    expect((await get(app, shops.a.cookie, '/app/settings/billing')).body).toContain(t('en', 'billing.extra.pending', { limit: 2, price: '$0.20' }));
    calls.length = 0; failItem = true;
    expect(await extraCustomersSweep(db, stripe)).toEqual({ added: 0, reported: 0 });
    expect(await held(c3), 'Stripe did not answer: nothing assumed').toBe('plan_limit');
    failItem = false;
    expect(await extraCustomersSweep(db, stripe)).toEqual({ added: 1, reported: 0 });
    expect(calls.filter((c) => c.op === 'item').at(-1)!.args).toEqual({ subscriptionId: (await row(shops.a.id)).stripe_subscription_id, priceId: XPRICE });
    expect((await row(shops.a.id)).extra_price_id).toBe(XPRICE);
    expect((await extraCustomersSweep(db, stripe)).added, 'once').toBe(0);

    // Now the assistant goes on: the third customer is answered, and recorded as a further one at the price as it stands.
    expect(await held(c3)).toBeNull();
    await answered(c3); await answered(c3);
    expect(await extras()).toEqual([{ extra_price_id: XPRICE, extra_amount_minor: 20, extra_currency: 'usd', extra_meter_event: 'nomi_further_customer', extra_reported_at: null }]);
    const st = await inTenant(shops.a.id, (tx) => billingState(tx));
    expect([st.extraCharged, st.customersThisMonth, st.extraThisMonth, st.extraOwedMinor]).toEqual([true, 3, 1, 20]);
    const page = (await get(app, shops.a.cookie, '/app/settings/billing')).body;
    expect(page).toContain(t('en', 'billing.usage.customersExtra', { n: 3, limit: 2, extra: 1, total: '$0.20' }));
    expect(page).toContain(t('en', 'billing.extra.charged', { limit: 2, price: '$0.20' }));

    // Stripe's meter is told once, by an opaque reference; a refusal is asked again, and a yes is never repeated.
    calls.length = 0; failMeter = true;
    expect((await extraCustomersSweep(db, stripe)).reported).toBe(0);
    expect((await extras())[0].extra_reported_at).toBeNull();
    failMeter = false;
    expect((await extraCustomersSweep(db, stripe)).reported).toBe(1);
    const told = calls.filter((c) => c.op === 'meter').map((c) => c.args as { eventName: string; customerId: string; ref: string; at: Date });
    expect(told.length).toBe(2);
    expect(told[1]).toMatchObject({ eventName: 'nomi_further_customer', customerId: (await row(shops.a.id)).stripe_customer_id });
    expect(told[1]!.ref).toMatch(/^[0-9a-f]{32}$/);
    expect(told[1]!.ref, 'the same reference on the retry').toBe(told[0]!.ref);
    expect((await extras())[0].extra_reported_at).not.toBeNull();
    expect((await extraCustomersSweep(db, stripe)).reported, 'never twice').toBe(0);

    // The owner is told before the count (four fifths), once a month, with the price; then at it, once.
    await admin.query(`update workspace_billing set told_plan_limit_month = null, told_plan_nearing_month = null where business_id = $1`, [shops.a.id]);
    await admin.query(`update plans set customers_a_month = 5 where id = $1`, [PLAN]);
    const c4 = await conv(shops.a.id);
    await answered(c4);
    expect((await extras()).length, 'within the plan again: not a further customer').toBe(1);
    const mine = async () => (await claimBillingAlerts(db)).filter((a) => a.businessId === shops.a.id).map((a) => [a.kind, a.customers, a.extraMinor, a.currency]);
    expect(await mine()).toEqual([['plan_nearing', 5, 20, 'usd']]);
    expect(await mine(), 'once a month').toEqual([]);
    await admin.query(`update plans set customers_a_month = 2 where id = $1`, [PLAN]);
    expect(await mine()).toEqual([['plan_extra', 2, 20, 'usd']]);
    expect(await mine()).toEqual([]);
    const { deliverOwnerAlert } = await import('../../src/pipeline/notify.js');
    const outbox: { subject: string; text: string }[] = [];
    const mail = { from: 'no-reply@nomi.test', send: async (m: { to: string; subject: string; text: string }) => { outbox.push(m); return { ok: true as const }; } };
    const deps = { db, adapter: { sendText: async () => ({ ok: false as const, retryable: false, error: 'none' }) }, mail, publicBaseUrl: 'https://nomi.test' };
    expect(await deliverOwnerAlert(deps, { businessId: shops.a.id, kind: 'plan_extra', conversationId: null, plan: { customers: 2, extraMinor: 20, currency: 'usd' } })).toBe('sent');
    expect(await deliverOwnerAlert(deps, { businessId: shops.a.id, kind: 'plan_nearing', conversationId: null, plan: { customers: 5, extraMinor: 20, currency: 'usd' } })).toBe('sent');
    expect(await deliverOwnerAlert(deps, { businessId: shops.a.id, kind: 'plan_nearing', conversationId: null, plan: { customers: 5 } })).toBe('sent');
    expect(outbox.map((m) => m.subject)).toEqual([t('en', 'notify.plan_extra.subject'), t('en', 'notify.plan_nearing.subject'), t('en', 'notify.plan_nearing.subject')]);
    expect(outbox[0]!.text).toContain(t('en', 'notify.plan_extra', { n: 2, price: '$0.20' }));
    expect(outbox[1]!.text).toContain(t('en', 'notify.plan_nearing', { n: 5, price: '$0.20' }));
    expect(outbox[2]!.text).toContain(t('en', 'notify.plan_nearing.held', { n: 5 }));
    for (const m of outbox) expect(m.text).toContain('https://nomi.test/app/settings/billing');

    // Held everywhere else: a payment in doubt, a trial, a plan whose price is not the one the subscription carries.
    const c5 = await conv(shops.a.id);
    for (const status of ['past_due', 'trial']) {
      await admin.query(`update workspace_billing set status = $2 where business_id = $1`, [shops.a.id, status]);
      expect(await held(c5), status).toBe('plan_limit');
      expect(await held(c3), 'one already answered goes on').toBeNull();
    }
    await admin.query(`update workspace_billing set status = 'trial', told_plan_limit_month = null where business_id = $1`, [shops.a.id]);
    expect(await mine(), 'the month holds on a trial: the old letter').toEqual([['plan_limit', 2, null, 'usd']]);
    await admin.query(`update workspace_billing set status = 'active' where business_id = $1`, [shops.a.id]);
    expect(await held(c5)).toBeNull();
    expect(await op.setPlan(admin, { ...base, extra: { price: { ...xprice, id: `price_${RUN}other` }, meter } }), 'a price subscriptions carry is not changed under them').toBe('extra_in_use');
    expect(await op.setPlan(admin, base), 'nor removed').toBe('extra_in_use');
    await admin.query(`update workspace_billing set extra_price_id = $2 where business_id = $1`, [shops.a.id, `price_${RUN}stale`]);
    expect(await held(c5), 'the subscription carries another price than the plan names').toBe('plan_limit');
    await admin.query(`update workspace_billing set extra_price_id = $2 where business_id = $1`, [shops.a.id, XPRICE]);

    // Stripe's word on the items wins: a subscription Stripe says holds no metered item is not charged (the month holds
    // and the sweep adds the item again); one that holds it, listed FIRST, is charged and the plan is still the flat price.
    const customer = (await row(shops.a.id)).stripe_customer_id as string;
    const subId = (await row(shops.a.id)).stripe_subscription_id as string;
    const event = (id: string, items: unknown[]) => ({ id, type: 'customer.subscription.updated', created: Math.floor(Date.now() / 1000) + 5,
      data: { object: { id: subId, customer, status: 'active', current_period_end: Math.floor(Date.now() / 1000) + 86400, trial_end: null, items: { data: items } } } });
    expect((await hook(event(`evt_${RUN}x1`, [{ price: { id: PRICE, recurring: { usage_type: 'licensed' } } }]))).statusCode).toBe(200);
    expect((await row(shops.a.id)).extra_price_id, 'Stripe holds no metered item').toBeNull();
    expect(await held(c5)).toBe('plan_limit');
    expect((await extraCustomersSweep(db, stripe)).added, 'the sweep puts it back').toBe(1);
    expect((await hook(event(`evt_${RUN}x2`, [{ price: { id: XPRICE, recurring: { usage_type: 'metered' } } }, { price: { id: PRICE, recurring: { usage_type: 'licensed' } } }]))).statusCode).toBe(200);
    expect(await row(shops.a.id)).toMatchObject({ extra_price_id: XPRICE, plan_id: PLAN, status: 'active' });
    expect(await held(c5)).toBeNull();
    // The price cannot serve two plans; a plan taken off offer still shows its count and price to those on it.
    expect(await op.setPlan(admin, { ...base, id: `${PLAN}-b`, price: { ...base.price, id: `price_${RUN}planb` }, extra: { price: xprice, meter } })).toBe('extra_taken');
    await admin.query(`update plans set active = false where id = $1`, [PLAN]);
    expect((await get(app, shops.a.cookie, '/app/settings/billing')).body, 'off offer, still said').toContain(t('en', 'billing.extra.charged', { limit: 2, price: '$0.20' }));
    await admin.query(`update plans set active = true where id = $1`, [PLAN]);
    // Paid, the plan has the price, Stripe has not confirmed the item: said as that, never as a trial.
    await admin.query(`update workspace_billing set extra_price_id = null where business_id = $1`, [shops.a.id]);
    expect((await get(app, shops.a.cookie, '/app/settings/billing')).body).toContain(t('en', 'billing.extra.pending', { limit: 2, price: '$0.20' }));
    await admin.query(`update workspace_billing set extra_price_id = $2 where business_id = $1`, [shops.a.id, XPRICE]);

    // A practice copy is never counted, never charged; an exempt workspace neither.
    const copy = (await admin.query(`select id::text as id from businesses where practice_of = $1 limit 1`, [shops.a.id])).rows[0].id as string;
    await admin.query(`insert into conversation_events (business_id, conversation_id, type, payload) values ($1, $2, 'auto_sent', '{}')`, [copy, await conv(copy)]);
    expect((await admin.query(`select count(*)::int as n from customers_answered where business_id = $1`, [copy])).rows[0].n).toBe(0);
    expect((await admin.query(`select count(*)::int as n from customers_answered where business_id = $1 and month = ${month}`, [shops.a.id])).rows[0].n).toBe(4);
    // Left as the next cases expect it: the plan without the price, the subscription without the item.
    await admin.query(`update workspace_billing set extra_price_id = null where business_id = $1`, [shops.a.id]);
    expect(await op.setPlan(admin, base)).toBe('set');
  });

  it('SEATS AND ASSISTANTS the plan allows', async () => {
    const { addPerson } = await import('../../src/api/web/people.js');
    expect((await addPerson(db, shops.a.id, SECRET, 'Omar')).code).toBe('added');
    expect((await addPerson(db, shops.a.id, SECRET, 'Lina')).code).toBe('seat_limit');
    const { addAssistant } = await import('../../src/db/assistants.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(shops.a.id); if (!b.ok) throw new Error('fixture');
    const { validateAssistant } = await import('../../src/core/owner/assistants.js');
    const v = validateAssistant({ name: 'Second', role: 'sales', note: '', channels: [] } as Parameters<typeof validateAssistant>[0]);
    if (!v.ok) throw new Error(v.problem);
    expect(await inTenant(shops.a.id, (tx) => addAssistant(tx, b.value, v.value, 'test'))).toBe('assistant_limit');
    // A workspace with no plan has no limit.
    expect((await addPerson(db, shops.b.id, SECRET, 'Omar')).code).toBe('added');
    expect((await addPerson(db, shops.b.id, SECRET, 'Lina')).code).toBe('added');
  });

  it('STRIPE\'S PAGE for the card and the invoices', async () => {
    const r = await post(app, shops.a.cookie, '/app/settings/billing/portal');
    expect([r.statusCode, r.headers['location']]).toEqual([302, `https://billing.stripe.test/p/${RUN}`]);
  });

  it('THE APP ROLE reads its own row only, and writes nothing directly', async () => {
    const { sql } = await import('kysely');
    expect(await inTenant(shops.b.id, async (tx) => (await sql<{ n: number }>`select count(*)::int as n from workspace_billing`.execute(tx)).rows[0]!.n)).toBe(0);
    for (const stmt of [sql`update workspace_billing set status = 'active'`, sql`select * from plans`, sql`select * from customers_answered`,
      sql`select * from stripe_events`, sql`update billing_settings set self_serve_trial_days = 90`]) {
      await expect(inTenant(shops.a.id, (tx) => stmt.execute(tx))).rejects.toThrow(/permission denied/);
    }
  });
});
