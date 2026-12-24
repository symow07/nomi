import { sql } from 'kysely';
import type { Db } from '../db/client.js';
import type { NotifyJob } from '../queue/boss.js';
import type { StripeClient, StripeEvent } from '../billing/stripe.js';
import { statusFromStripe, trialEndFrom } from '../core/billing/status.js';
import {
  businessForCustomer, claimStripeEvent, markCardSaved, recordSubscription, recordSubscriptionItems, recordPaymentFailed, workspacesToSubscribe,
  recordSubscribed, claimBillingAlerts, subscriptionsToAddExtra, recordExtraAdded, extrasToReport, recordExtraReported,
} from '../db/billing.js';

/**
 * BILL (0117) — STRIPE'S WORD, AND WHAT FOLLOWS FROM IT.
 *
 * A verified webhook event is applied here; its id is recorded only after it
 * was applied, so an event that failed half-way is applied again when Stripe
 * retries it, and a duplicate of one applied is skipped. Every write is
 * idempotent, and a subscription event older than the last one applied changes
 * nothing (Stripe does not promise order).
 */
export type EventOutcome = 'applied' | 'duplicate' | 'ignored' | 'retry';

const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const at = (v: unknown): Date | null => (typeof v === 'number' && Number.isFinite(v) ? new Date(v * 1000) : null);

export async function handleStripeEvent(db: Db, stripe: StripeClient, e: StripeEvent): Promise<EventOutcome> {
  const known = (await sql<{ n: boolean }>`select stripe_event_seen(${e.id}) as n`.execute(db)).rows[0]?.n === true;
  if (known) return 'duplicate';
  const o = e.object;
  const customer = str(o['customer']);
  const business = customer ? await businessForCustomer(db, customer) : null;
  let outcome: EventOutcome = 'ignored';

  if (e.type === 'checkout.session.completed' && o['mode'] === 'setup' && customer && business) {
    // The card the owner saved on Stripe's page: made the customer's default, then noted.
    const meta = (o['metadata'] as Record<string, unknown> | null | undefined) ?? {};
    if (meta['business_id'] !== business) return 'ignored';
    const intent = str(o['setup_intent']);
    if (!intent) return 'ignored';
    const pm = await stripe.setupIntentPaymentMethod(intent);
    if (!pm.ok) return pm.retryable ? 'retry' : 'ignored';
    const made = await stripe.setDefaultPaymentMethod(customer, pm.value.paymentMethod);
    if (!made.ok) return made.retryable ? 'retry' : 'ignored';
    await markCardSaved(db, business, customer);
    outcome = 'applied';
  } else if (e.type.startsWith('customer.subscription.') && customer && business) {
    const items = (o['items'] as { data?: { price?: { id?: unknown; recurring?: { usage_type?: unknown } | null }; current_period_end?: unknown }[] } | undefined)?.data ?? [];
    // 0246 — the plan is the flat item, wherever Stripe lists it; the metered one is the further customers' price.
    const flat = items.find((i) => i.price?.recurring?.usage_type !== 'metered') ?? items[0];
    const eventAt = new Date(e.created * 1000);
    await recordSubscription(db, {
      customerId: customer, subscriptionId: str(o['id']) ?? '',
      status: e.type === 'customer.subscription.deleted' ? 'lapsed' : statusFromStripe(str(o['status']) ?? ''),
      // Stripe writes an event in the endpoint's own API version: from 2025-03-31 the period stands on each item instead.
      periodEnd: at(o['current_period_end']) ?? at(flat?.current_period_end), trialEnd: at(o['trial_end']), priceId: str(flat?.price?.id) ?? null,
      eventAt,
    });
    // …and which prices the subscription holds: only what Stripe has is treated as charged.
    await recordSubscriptionItems(db, customer, items.map((i) => str(i.price?.id)).filter((p): p is string => p !== null), eventAt);
    outcome = 'applied';
  } else if (e.type === 'invoice.payment_failed' && customer && business) {
    await recordPaymentFailed(db, customer);
    outcome = 'applied';
  }
  await claimStripeEvent(db, e.id, e.type, business);
  return outcome;
}

/**
 * Every five minutes: a workspace with a card saved, a plan chosen and a
 * channel connected, and no subscription yet, gets one — its trial ending the
 * days granted after the FIRST channel connected (the owner's instruction:
 * the clock starts there). A trial already over by then: none, charged now.
 * A Stripe that does not answer is asked again next time.
 */
export async function subscribeSweep(db: Db, stripe: StripeClient, now: Date): Promise<number> {
  let made = 0;
  for (const w of await workspacesToSubscribe(db)) {
    const trialEnd = trialEndFrom(w.firstChannelAt, w.trialDays, now);
    const r = await stripe.createSubscription({
      customerId: w.customerId, priceId: w.priceId, businessId: w.businessId,
      trialEnd: trialEnd ? Math.floor(trialEnd.getTime() / 1000) : null, extraPriceId: w.extraPriceId,
    });
    if (!r.ok) { console.warn(`[billing] subscription for ${w.businessId} not made: ${r.error}`); continue; }
    await recordSubscribed(db, {
      businessId: w.businessId, subscriptionId: r.value.id, status: statusFromStripe(r.value.status),
      trialStartedAt: w.firstChannelAt, trialEnd: r.value.trialEnd ? new Date(r.value.trialEnd * 1000) : trialEnd,
      periodEnd: r.value.currentPeriodEnd ? new Date(r.value.currentPeriodEnd * 1000) : null,
      extraPriceId: w.extraPriceId,
    });
    made++;
  }
  return made;
}

/**
 * 0246 — THE FURTHER CUSTOMERS, in the same five minutes. First, a subscription made before its plan had a price for
 * them gets that price as an item (until Stripe says yes the month holds for that workspace, as before). Then every
 * customer recorded past the plan's count and not yet told is told to Stripe's meter, once: the reference makes a
 * retry the same event, and the row is marked only on Stripe's yes. A refusal is logged and asked again next time.
 * One call at a time — Stripe takes one event at a time per customer and meter.
 */
export async function extraCustomersSweep(db: Db, stripe: StripeClient): Promise<{ readonly added: number; readonly reported: number }> {
  let added = 0;
  for (const w of await subscriptionsToAddExtra(db)) {
    const r = await stripe.addSubscriptionItem({ subscriptionId: w.subscriptionId, priceId: w.extraPriceId });
    if (!r.ok) { console.warn(`[billing] further-customer price for ${w.businessId} not added: ${r.error}`); continue; }
    await recordExtraAdded(db, w.businessId, w.subscriptionId, w.extraPriceId);
    added++;
  }
  let reported = 0;
  // A workspace Stripe refuses is left after its first no this time: the others are not kept waiting behind it.
  const refused = new Set<string>();
  for (const e of await extrasToReport(db)) {
    if (refused.has(e.businessId)) continue;
    const r = await stripe.meterEvent({ eventName: e.meterEvent, customerId: e.customerId, ref: e.ref, at: e.at });
    if (!r.ok) { refused.add(e.businessId); console.warn(`[billing] a further customer of ${e.businessId} not reported: ${r.error}`); continue; }
    await recordExtraReported(db, e);
    reported++;
  }
  return { added, reported };
}

/** The owner's billing e-mails, each once (`claim_billing_alerts()`). */
export async function billingAlerts(db: Db): Promise<NotifyJob[]> {
  return (await claimBillingAlerts(db)).map((a) => ({
    businessId: a.businessId, kind: a.kind, conversationId: null, ...(a.at ? { billingAt: a.at.toISOString() } : {}),
    ...(a.customers ? { plan: { customers: a.customers, ...(a.extraMinor && a.currency ? { extraMinor: a.extraMinor, currency: a.currency } : {}) } } : {}),
  }));
}
