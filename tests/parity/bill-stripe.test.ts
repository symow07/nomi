import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  stripeConfigFrom, stripeForm, stripeClient, verifyStripeEvent, STRIPE_SIGNATURE_TOLERANCE_S, type StripeFetch,
  PORTAL_CONFIG_VERSION, PORTAL_FEATURES, isNomiPortal,
} from '../../src/billing/stripe.js';

/**
 * BILL — the Stripe client, against Stripe's documented API, with the network
 * a recorder: never run against Stripe until the owner pastes the keys.
 */

const KEY = 'sk_test_notarealkey0000000001';
const WHSEC = 'whsec_notarealsecret0000001';
const CFG = { secretKey: KEY, webhookSecret: WHSEC };
/** Nomi's portal configuration as Stripe holds it (PRE-LAUNCH item 5). */
const NOMI_PORTAL = { id: 'bpc_nomi', active: true, metadata: { nomi_portal: PORTAL_CONFIG_VERSION }, features: PORTAL_FEATURES };

describe('BILL · the keys, both or none', () => {
  it('none is none, quietly; both is a client', () => {
    expect(stripeConfigFrom({})).toBeNull();
    expect(stripeConfigFrom({ STRIPE_SECRET_KEY: KEY, STRIPE_WEBHOOK_SECRET: WHSEC })).toEqual(CFG);
  });
  it('half-set or misshapen is none, and says which', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(stripeConfigFrom({ STRIPE_SECRET_KEY: KEY })).toBeNull();
    expect(stripeConfigFrom({ STRIPE_SECRET_KEY: 'pk_test_publishable00000', STRIPE_WEBHOOK_SECRET: WHSEC })).toBeNull();
    expect(warn.mock.calls.map((c) => String(c[0])).join(' ')).toMatch(/STRIPE_WEBHOOK_SECRET.*STRIPE_SECRET_KEY/s);
    warn.mockRestore();
  });
});

describe('BILL · the requests', () => {
  it('form-encoded with Stripe\'s brackets; null and undefined left out', () => {
    expect(decodeURIComponent(stripeForm({ a: 1, b: null, c: undefined, metadata: { business_id: 'x' }, items: [{ price: 'p' }] })))
      .toBe('a=1&metadata[business_id]=x&items[0][price]=p');
  });
  const recorder = (answers: Record<string, { status: number; body: unknown }>) => {
    const calls: { url: string; method: string; headers: Record<string, string>; body: string | undefined }[] = [];
    const f: StripeFetch = async (url, init) => {
      calls.push({ url, method: init.method, headers: init.headers, body: init.body });
      const path = url.replace('https://api.stripe.com/v1', '');
      const a = answers[Object.keys(answers).find((k) => path.startsWith(k)) ?? ''] ?? { status: 404, body: { error: { message: 'no such route' } } };
      return { ok: a.status < 300, status: a.status, text: async () => JSON.stringify(a.body) };
    };
    return { calls, f };
  };
  it('0246 · a further customer: the metered price as a second item, the meter read, one event told once', async () => {
    const { calls, f } = recorder({
      '/subscriptions': { status: 200, body: { id: 'sub_1', status: 'active', current_period_end: 1800000000, trial_end: null } },
      '/subscription_items': { status: 200, body: { id: 'si_1' } },
      '/prices/price_extra': { status: 200, body: { id: 'price_extra', unit_amount: 20, currency: 'usd', active: true, recurring: { interval: 'month', usage_type: 'metered', meter: 'mtr_1' } } },
      '/prices/price_flat': { status: 200, body: { id: 'price_flat', unit_amount: 4900, currency: 'usd', active: true, recurring: { interval: 'month', usage_type: 'licensed', meter: null } } },
      '/prices/price_decimal': { status: 200, body: { id: 'price_decimal', unit_amount: null, unit_amount_decimal: '16.5', currency: 'usd', active: true, recurring: { interval: 'month', usage_type: 'metered', meter: 'mtr_1' } } },
      '/billing/meters/mtr_1': { status: 200, body: { id: 'mtr_1', event_name: 'nomi_further_customer', status: 'active', default_aggregation: { formula: 'sum' }, customer_mapping: { event_payload_key: 'stripe_customer_id' }, value_settings: { event_payload_key: 'value' } } },
      '/billing/meters/mtr_last': { status: 200, body: { id: 'mtr_last', event_name: 'x', status: 'active', default_aggregation: { formula: 'last' }, customer_mapping: { event_payload_key: 'stripe_customer_id' }, value_settings: { event_payload_key: 'value' } } },
      '/billing/meter_events': { status: 200, body: { object: 'billing.meter_event', identifier: 'ref1', event_name: 'nomi_further_customer' } },
    });
    const s = stripeClient(CFG, f);
    expect((await s.createSubscription({ customerId: 'cus_1', priceId: 'price_flat', businessId: 'b1', trialEnd: null, extraPriceId: 'price_extra' })).ok).toBe(true);
    const made = decodeURIComponent(calls[0]!.body!);
    expect(made).toContain('items[0][price]=price_flat');
    expect(made).toContain('items[1][price]=price_extra');
    expect(made, 'a metered item carries no quantity').not.toContain('quantity');
    expect(calls[0]!.headers['Idempotency-Key']).toBe('subscription-b1-price_flat-price_extra');
    expect(await s.price('price_extra')).toEqual({ ok: true, value: { id: 'price_extra', amountMinor: 20, currency: 'usd', interval: 'month', active: true, metered: true, meter: 'mtr_1' } });
    expect((await s.price('price_flat') as { value: { metered: boolean; meter: string | null } }).value).toMatchObject({ metered: false, meter: null });
    expect((await s.price('price_decimal')).ok, 'a fraction of the smallest unit is not a price the page can say').toBe(false);
    expect(await s.meter('mtr_1')).toEqual({ ok: true, value: { id: 'mtr_1', eventName: 'nomi_further_customer', usable: true } });
    expect((await s.meter('mtr_last') as { value: { usable: boolean } }).value.usable, 'a meter that does not sum').toBe(false);
    expect(await s.addSubscriptionItem({ subscriptionId: 'sub_1', priceId: 'price_extra' })).toEqual({ ok: true, value: { id: 'si_1' } });
    const item = calls.find((c) => c.url.endsWith('/subscription_items'))!;
    expect(decodeURIComponent(item.body!)).toBe('subscription=sub_1&price=price_extra&proration_behavior=none');
    expect(await s.meterEvent({ eventName: 'nomi_further_customer', customerId: 'cus_1', ref: 'ref1', at: new Date(1800000000_000) })).toEqual({ ok: true, value: null });
    const told = calls.find((c) => c.url.endsWith('/billing/meter_events'))!;
    expect(decodeURIComponent(told.body!)).toBe('event_name=nomi_further_customer&payload[stripe_customer_id]=cus_1&payload[value]=1&identifier=ref1&timestamp=1800000000');
    expect(told.headers['Idempotency-Key']).toBe('meter-event-ref1');
  });
  it('the key only in the Authorization header; an Idempotency-Key on what must not happen twice', async () => {
    const { calls, f } = recorder({ '/customers': { status: 200, body: { id: 'cus_1' } }, '/subscriptions': { status: 200, body: { id: 'sub_1', status: 'trialing', current_period_end: 1800000000, trial_end: 1800000000 } } });
    const s = stripeClient(CFG, f);
    expect(await s.createCustomer({ businessId: 'b1', email: 'o@shop.example', name: 'Shop' })).toEqual({ ok: true, value: { id: 'cus_1' } });
    expect(await s.createSubscription({ customerId: 'cus_1', priceId: 'price_1', businessId: 'b1', trialEnd: 1800000000 }))
      .toEqual({ ok: true, value: { id: 'sub_1', status: 'trialing', currentPeriodEnd: 1800000000, trialEnd: 1800000000 } });
    for (const c of calls) {
      expect(c.headers['Authorization']).toBe(`Bearer ${KEY}`);
      expect(c.url + (c.body ?? '')).not.toContain(KEY);
      expect(c.headers['Idempotency-Key']).toBeTruthy();
    }
    expect(decodeURIComponent(calls[1]!.body!)).toContain('trial_end=1800000000');
    expect(decodeURIComponent(calls[1]!.body!)).toContain('items[0][price]=price_1');
  });
  it('setup mode saves a card and charges nothing; the portal; the setup intent\'s card', async () => {
    const { calls, f } = recorder({
      '/checkout/sessions': { status: 200, body: { id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' } },
      '/billing_portal/sessions': { status: 200, body: { url: 'https://billing.stripe.com/p/1' } },
      '/billing_portal/configurations': { status: 200, body: { data: [NOMI_PORTAL] } },
      '/setup_intents/': { status: 200, body: { id: 'seti_1', payment_method: 'pm_1' } },
      '/customers/': { status: 200, body: { id: 'cus_1' } },
    });
    const s = stripeClient(CFG, f);
    expect(await s.setupCheckout({ customerId: 'cus_1', businessId: 'b1', successUrl: 'https://nomi.test/ok', cancelUrl: 'https://nomi.test/no', locale: 'en' }))
      .toEqual({ ok: true, value: { id: 'cs_1', url: 'https://checkout.stripe.com/c/cs_1' } });
    expect(decodeURIComponent(calls[0]!.body!)).toContain('mode=setup');
    expect(decodeURIComponent(calls[0]!.body!)).not.toMatch(/price|amount/);
    expect(await s.portal({ customerId: 'cus_1', returnUrl: 'https://nomi.test/app/settings/billing', locale: 'zh' })).toEqual({ ok: true, value: { url: 'https://billing.stripe.com/p/1' } });
    expect(await s.setupIntentPaymentMethod('seti_1')).toEqual({ ok: true, value: { paymentMethod: 'pm_1' } });
    expect(await s.setDefaultPaymentMethod('cus_1', 'pm_1')).toEqual({ ok: true, value: null });
    expect(decodeURIComponent(calls.at(-1)!.body!)).toBe('invoice_settings[default_payment_method]=pm_1');
  });
  it('a price read from Stripe: amount, currency, interval — a one-off price is not a plan', async () => {
    const { f } = recorder({ '/prices/price_m': { status: 200, body: { id: 'price_m', unit_amount: 4900, currency: 'usd', recurring: { interval: 'month' }, active: true } },
      '/prices/price_once': { status: 200, body: { id: 'price_once', unit_amount: 4900, currency: 'usd', recurring: null, active: true } } });
    const s = stripeClient(CFG, f);
    expect(await s.price('price_m')).toEqual({ ok: true, value: { id: 'price_m', amountMinor: 4900, currency: 'usd', interval: 'month', active: true, metered: false, meter: null } });
    expect((await s.price('price_once')).ok).toBe(false);
  });
  it('a refusal says Stripe\'s words and whether a retry could help; a network failure is retryable; nothing throws', async () => {
    const s400 = stripeClient(CFG, async () => ({ ok: false, status: 400, text: async () => JSON.stringify({ error: { message: 'No such price' } }) }));
    expect(await s400.createSubscription({ customerId: 'c', priceId: 'p', businessId: 'b', trialEnd: null })).toEqual({ ok: false, error: 'stripe 400: No such price', retryable: false });
    const s503 = stripeClient(CFG, async () => ({ ok: false, status: 503, text: async () => 'down' }));
    expect((await s503.createCustomer({ businessId: 'b', email: null, name: 'n' })).ok === false).toBe(true);
    expect(await s503.createCustomer({ businessId: 'b', email: null, name: 'n' })).toMatchObject({ retryable: true });
    const down = stripeClient(CFG, async () => { throw new Error('ECONNRESET'); });
    expect(await down.portal({ customerId: 'c', returnUrl: 'https://nomi.test/r', locale: 'en' })).toEqual({ ok: false, error: 'stripe: ECONNRESET', retryable: true });
    // the portal names this installation's privacy page and terms, so it needs a real address to return to
    expect(await down.portal({ customerId: 'c', returnUrl: 'r', locale: 'en' })).toEqual({ ok: false, error: 'stripe: no return address to name', retryable: false });
  });
});

describe('PRE-LAUNCH 5 · Stripe\'s page opens only as Nomi set it: a cancellation runs to the end of the period paid for', () => {
  type Call = { method: string; path: string; body: string };
  /** A Stripe that answers by method and path, and remembers what it was asked. */
  const stripe = (held: unknown[], made: unknown = { ...NOMI_PORTAL, id: 'bpc_new' }) => {
    const calls: Call[] = [];
    const f: StripeFetch = async (url, init) => {
      const path = url.replace('https://api.stripe.com/v1', '');
      calls.push({ method: init.method, path, body: decodeURIComponent(init.body ?? '') });
      const answer = init.method === 'GET' && path.startsWith('/billing_portal/configurations') ? { data: held }
        : path === '/billing_portal/configurations' ? made
        : path === '/billing_portal/sessions' ? { url: 'https://billing.stripe.com/p/1' } : null;
      return answer ? { ok: true, status: 200, text: async () => JSON.stringify(answer) }
        : { ok: false, status: 404, text: async () => JSON.stringify({ error: { message: 'no such route' } }) };
    };
    return { calls, f };
  };
  const open = (f: StripeFetch) => stripeClient(CFG, f).portal({ customerId: 'cus_1', returnUrl: 'https://app.nomi.test/app/settings/billing', locale: 'en' });

  it('none held: Nomi\'s is made — cancel at period end, nothing prorated, the plan not changed there — and the page opens with it', async () => {
    const { calls, f } = stripe([]);
    expect(await open(f)).toEqual({ ok: true, value: { url: 'https://billing.stripe.com/p/1' } });
    const made = calls.find((c) => c.method === 'POST' && c.path === '/billing_portal/configurations')!;
    expect(made.body).toContain('features[subscription_cancel][enabled]=true');
    expect(made.body).toContain('features[subscription_cancel][mode]=at_period_end');
    expect(made.body).toContain('features[subscription_cancel][proration_behavior]=none');
    expect(made.body).toContain('features[subscription_update][enabled]=false');
    expect(made.body).toContain(`metadata[nomi_portal]=${PORTAL_CONFIG_VERSION}`);
    expect(made.body).toContain('business_profile[privacy_policy_url]=https://app.nomi.test/privacy');
    expect(made.body).toContain('business_profile[terms_of_service_url]=https://app.nomi.test/terms');
    const session = calls.find((c) => c.path === '/billing_portal/sessions')!;
    expect(session.body).toContain('configuration=bpc_new');
  });

  it('Nomi\'s held already: used as it is, nothing made; asked for once a process', async () => {
    const { calls, f } = stripe([{ id: 'bpc_other', active: true, metadata: {}, features: {} }, NOMI_PORTAL]);
    const s = stripeClient(CFG, f);
    for (let i = 0; i < 2; i++) {
      expect((await s.portal({ customerId: 'cus_1', returnUrl: 'https://app.nomi.test/x', locale: 'fr' })).ok).toBe(true);
    }
    expect(calls.filter((c) => c.path.startsWith('/billing_portal/configurations')).map((c) => c.method)).toEqual(['GET']);
    expect(calls.filter((c) => c.path === '/billing_portal/sessions').map((c) => c.body.includes('configuration=bpc_nomi'))).toEqual([true, true]);
  });

  it('one edited in the dashboard to cancel at once, or to change plans, is not trusted: a new one is made', async () => {
    for (const edited of [
      { ...NOMI_PORTAL, features: { ...NOMI_PORTAL.features, subscription_cancel: { enabled: true, mode: 'immediately', proration_behavior: 'none' } } },
      { ...NOMI_PORTAL, features: { ...NOMI_PORTAL.features, subscription_update: { enabled: true } } },
      { ...NOMI_PORTAL, active: false },
    ]) {
      expect(isNomiPortal(edited)).toBe(false);
      const { calls, f } = stripe([edited]);
      expect((await open(f)).ok).toBe(true);
      expect(calls.some((c) => c.method === 'POST' && c.path === '/billing_portal/configurations')).toBe(true);
      expect(calls.find((c) => c.path === '/billing_portal/sessions')!.body).toContain('configuration=bpc_new');
    }
  });

  it('never the default: no configuration to be had, or one Stripe made otherwise, and the page does not open', async () => {
    const down = stripe([], { id: 'bpc_wrong', active: true, metadata: { nomi_portal: PORTAL_CONFIG_VERSION }, features: { subscription_cancel: { enabled: true, mode: 'immediately' } } });
    expect((await open(down.f)).ok).toBe(false);
    expect(down.calls.some((c) => c.path === '/billing_portal/sessions')).toBe(false);
    const gone: StripeFetch = async () => ({ ok: false, status: 503, text: async () => 'down' });
    const calls: string[] = [];
    const counting: StripeFetch = async (url, init) => { calls.push(url); return gone(url, init); };
    expect((await open(counting)).ok).toBe(false);
    expect(calls.some((u) => u.includes('/billing_portal/sessions'))).toBe(false);
  });
});

describe('BILL · a webhook is Stripe\'s only when its signature says so', () => {
  const body = JSON.stringify({ id: 'evt_1', type: 'invoice.paid', created: 1_799_999_990, data: { object: { id: 'in_1', customer: 'cus_1' } } });
  const sign = (t: number, b = body, secret = WHSEC) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${b}`).digest('hex')}`;
  const now = 1_800_000_000;
  it('a good signature, within five minutes: the event', () => {
    expect(verifyStripeEvent(body, sign(now), WHSEC, now)).toEqual({ id: 'evt_1', type: 'invoice.paid', created: 1_799_999_990, object: { id: 'in_1', customer: 'cus_1' } });
    expect(verifyStripeEvent(body, `${sign(now)},v1=${'0'.repeat(64)}`, WHSEC, now + 10)).not.toBeNull();
  });
  it('anything else is refused: no header, another secret, a changed body, an old one, a malformed header', () => {
    expect(verifyStripeEvent(body, undefined, WHSEC, now)).toBeNull();
    expect(verifyStripeEvent(body, sign(now, body, 'whsec_another000000000'), WHSEC, now)).toBeNull();
    expect(verifyStripeEvent(body.replace('in_1', 'in_2'), sign(now), WHSEC, now)).toBeNull();
    expect(verifyStripeEvent(body, sign(now - STRIPE_SIGNATURE_TOLERANCE_S - 1), WHSEC, now)).toBeNull();
    expect(verifyStripeEvent(body, 'v1=abc', WHSEC, now)).toBeNull();
    expect(verifyStripeEvent('not json', sign(now, 'not json'), WHSEC, now)).toBeNull();
  });
});
