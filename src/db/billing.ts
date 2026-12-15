import { sql } from 'kysely';
import type { Db, Tx } from './client.js';
import type { BillingStatus } from '../core/billing/status.js';
import { coveredByRefundTerms } from '../core/billing/refunds.js';

/**
 * BILL (0117) — the app's side of billing. The tables are not the app's: it
 * reads its own row through definer functions, and every change goes through
 * one — the owner's choice of plan, the Stripe customer, and otherwise only
 * Stripe's own word (a verified webhook, the sweep's answer).
 *
 * Who is billed: a workspace that signed itself up and is not exempt. A
 * practice copy answers as its workspace; the pilots are never billed.
 */

export type BillingState = {
  readonly billed: boolean;
  readonly exempt: boolean;
  readonly planId: string | null;
  readonly status: BillingStatus;
  readonly cardSavedAt: Date | null;
  /** Granted by the operator, or the installation's own once trials are self-serve. */
  readonly trialDays: number | null;
  readonly trialStartedAt: Date | null;
  readonly trialEndsAt: Date | null;
  readonly currentPeriodEnd: Date | null;
  readonly hasCustomer: boolean;
  readonly customersThisMonth: number;
  readonly firstChannelAt: Date | null;
  /** 0246 — past the plan's count the assistant goes on and each further customer is charged (paid plan, price set). */
  readonly extraCharged: boolean;
  /** 0246 — this month's further customers, and what they come to at the price each was recorded at. */
  readonly extraThisMonth: number;
  readonly extraOwedMinor: number;
  /** J3 (0263) — a channel is connected, but every one waits on Meta: the trial's clock has not started. */
  readonly waitsOnMeta: boolean;
  /** J3 (0263) — the owner's most further customers in a month; null = no ceiling. */
  readonly extraCeiling: number | null;
};

export type Plan = {
  readonly id: string; readonly name: string; readonly amountMinor: number; readonly currency: string;
  readonly period: 'month' | 'year'; readonly customersAMonth: number;
  readonly seats: number | null; readonly assistants: number | null; readonly stripePriceId: string;
  /** 0246 — what one customer past `customersAMonth` costs, in the plan's currency, as Stripe holds it. Null: the month holds there. */
  readonly extraAmountMinor: number | null;
  /** Rule 192 (0285) — sold to workspaces that answer on their own OpenAI or Anthropic account (the cheaper price). */
  readonly ownKey?: boolean;
};

/**
 * Rule 192 — the plans a workspace is offered: with its own key, the own-key plans (when the operator set any); without
 * one, the others. A workspace's own plan is shown whatever it is (`ownPlan`).
 */
export const plansFor = (plans: readonly Plan[], hasOwnKey: boolean): Plan[] => {
  const own = plans.filter((p) => p.ownKey);
  return hasOwnKey && own.length > 0 ? own : plans.filter((p) => !p.ownKey);
};

export async function billingState(tx: Tx): Promise<BillingState> {
  const r = (await sql<{
    billed: boolean; exempt: boolean; plan_id: string | null; status: BillingStatus; card_saved_at: Date | null;
    trial_days: number | null; trial_started_at: Date | null; trial_ends_at: Date | null; current_period_end: Date | null;
    has_customer: boolean; customers_this_month: number; first_channel_at: Date | null;
    extra_charged: boolean; extra_this_month: number; extra_owed_minor: number;
    waits_on_meta: boolean; extra_ceiling: number | null;
  }>`select * from billing_state()`.execute(tx)).rows[0];
  return {
    billed: r?.billed === true, exempt: r?.exempt === true, planId: r?.plan_id ?? null, status: r?.status ?? 'none',
    cardSavedAt: r?.card_saved_at ?? null, trialDays: r?.trial_days ?? null, trialStartedAt: r?.trial_started_at ?? null,
    trialEndsAt: r?.trial_ends_at ?? null, currentPeriodEnd: r?.current_period_end ?? null, hasCustomer: r?.has_customer === true,
    customersThisMonth: Number(r?.customers_this_month ?? 0), firstChannelAt: r?.first_channel_at ?? null,
    extraCharged: r?.extra_charged === true, extraThisMonth: Number(r?.extra_this_month ?? 0), extraOwedMinor: Number(r?.extra_owed_minor ?? 0),
    waitsOnMeta: r?.waits_on_meta === true, extraCeiling: r?.extra_ceiling ?? null,
  };
}

/**
 * The plans a workspace may choose: those on offer that the refund terms describe (core/billing/refunds.ts). The
 * database already refuses any other (0134); this keeps the page's promise if that ever changes first.
 */
/** J3 (0263) — the owner's ceiling on the month's further customers; null clears it. False: not a billed workspace. */
export async function setExtraCeiling(tx: Tx, ceiling: number | null, by: string): Promise<boolean> {
  return (await sql<{ ok: boolean }>`select billing_set_extra_ceiling(${ceiling}::int, ${by}) as ok`.execute(tx)).rows[0]?.ok === true;
}

/** J3 (0263) — the day Meta approved Nomi's app (META_APP_REVIEW), recorded at boot: Instagram and Messenger start the trial from it. */
export async function recordMetaOpen(db: Db, on: Date | null): Promise<void> {
  await sql`select billing_meta_open(${on ? on.toISOString().slice(0, 10) : null}::date)`.execute(db);
}

export async function plansOnOffer(tx: Tx | Db): Promise<Plan[]> {
  return (await sql<{ id: string; name: string; amount_minor: number; currency: string; period: 'month' | 'year';
    customers_a_month: number; seats: number | null; assistants: number | null; stripe_price_id: string; extra_amount_minor: number | null; own_key?: boolean }>`
    select * from plans_on_offer()`.execute(tx)).rows.map((p) => ({
    id: p.id, name: p.name, amountMinor: p.amount_minor, currency: p.currency, period: p.period,
    customersAMonth: p.customers_a_month, seats: p.seats, assistants: p.assistants, stripePriceId: p.stripe_price_id,
    extraAmountMinor: p.extra_amount_minor ?? null, ownKey: p.own_key === true,
  })).filter((p) => coveredByRefundTerms(p.period));
}

/** 0246 — the workspace's own plan, on offer or not: one taken off offer still binds (and charges) those on it. */
export async function ownPlan(tx: Tx): Promise<Plan | null> {
  const p = (await sql<{ id: string; name: string; amount_minor: number; currency: string; period: 'month' | 'year';
    customers_a_month: number; seats: number | null; assistants: number | null; stripe_price_id: string; extra_amount_minor: number | null; own_key?: boolean }>`
    select * from billing_own_plan()`.execute(tx)).rows[0];
  return p ? { id: p.id, name: p.name, amountMinor: p.amount_minor, currency: p.currency, period: p.period,
    customersAMonth: p.customers_a_month, seats: p.seats, assistants: p.assistants, stripePriceId: p.stripe_price_id,
    extraAmountMinor: p.extra_amount_minor ?? null, ownKey: p.own_key === true } : null;
}

/** The free trial every new self-serve workspace gets, in days, or null: none set (trials are on request). */
export async function selfServeTrialDays(db: Db): Promise<number | null> {
  const d = (await sql<{ d: number | null }>`select self_serve_trial_days() as d`.execute(db)).rows[0]?.d;
  return typeof d === 'number' && d > 0 ? d : null;
}

/**
 * The hold (never a pilot): the payment lapsed, or (0240) the trial is over with no card saved while one is needed.
 * One question for everything D4 freezes.
 */
export async function billingHeld(tx: Tx): Promise<boolean> {
  return (await sql<{ h: boolean }>`select billing_held() as h`.execute(tx)).rows[0]?.h === true;
}

/** The installation's switch `billing_required` (0240's `billing_required_on()`): the trial's end holds only while it is on. */
export async function billingRequiredOn(tx: Tx | Db): Promise<boolean> {
  return (await sql<{ on: boolean }>`select billing_required_on() as on`.execute(tx)).rows[0]?.on === true;
}

/** Which hold (0240): the subscription lapsed, or the trial ended with no card. Null: none. */
export type BillingHold = 'lapsed' | 'trial_over';
export async function billingHoldReason(tx: Tx): Promise<BillingHold | null> {
  const r = (await sql<{ r: string | null }>`select billing_hold_reason() as r`.execute(tx)).rows[0]?.r;
  return r === 'lapsed' || r === 'trial_over' ? r : null;
}

/** A new customer this month, past what the plan allows — and not one the plan charges for instead (0246, `plan_extra_price`). */
export async function planLimitReached(tx: Tx, conversationId: string): Promise<boolean> {
  return (await sql<{ r: boolean }>`select plan_limit_reached(${conversationId}::uuid) as r`.execute(tx)).rows[0]?.r === true;
}

/** Card upfront: the installation requires one, and this billed workspace has none saved. */
export async function cardNeeded(tx: Tx): Promise<boolean> {
  return (await sql<{ n: boolean }>`select billing_card_needed() as n`.execute(tx)).rows[0]?.n === true;
}

/** The seats and assistants the plan allows (null: no limit, or no plan). */
export async function planLimits(tx: Tx): Promise<{ readonly seats: number | null; readonly assistants: number | null }> {
  const r = (await sql<{ seats: number | null; assistants: number | null }>`select * from plan_limits()`.execute(tx)).rows[0];
  return { seats: r?.seats ?? null, assistants: r?.assistants ?? null };
}

export async function chooseBilling(tx: Tx, planId: string): Promise<'chosen' | 'no_plan' | 'not_billed'> {
  // Only a plan the page offers: one the refund terms describe.
  if (!(await plansOnOffer(tx)).some((p) => p.id === planId)) return 'no_plan';
  // Rule 192 — an own-key plan only for a workspace that gave its own key.
  const own = (await plansOnOffer(tx)).find((p) => p.id === planId)?.ownKey === true;
  if (own && !(await sql<{ k: boolean }>`select exists (select 1 from model_keys where business_id = current_business_id() and sealed is not null) as k`.execute(tx)).rows[0]?.k) return 'no_plan';
  const r = (await sql<{ r: string }>`select billing_choose(${planId}) as r`.execute(tx)).rows[0]?.r;
  return r === 'chosen' || r === 'no_plan' ? r : 'not_billed';
}

export async function setStripeCustomer(tx: Tx, customerId: string): Promise<void> {
  await sql`select billing_set_customer(${customerId})`.execute(tx);
}

// ── Stripe's word: no tenant to bind, each a definer function ───────────────

export async function businessForCustomer(db: Db, customerId: string): Promise<string | null> {
  return (await sql<{ b: string | null }>`select billing_business_for_customer(${customerId})::text as b`.execute(db)).rows[0]?.b ?? null;
}

/** True the first time an event id is seen: Stripe's retries are handled once. */
export async function claimStripeEvent(db: Db, id: string, type: string, businessId: string | null): Promise<boolean> {
  return (await sql<{ c: boolean }>`select claim_stripe_event(${id}, ${type}, ${businessId}::uuid) as c`.execute(db)).rows[0]?.c === true;
}

export async function markCardSaved(db: Db, businessId: string, customerId: string): Promise<boolean> {
  return (await sql<{ ok: boolean }>`select billing_card_saved(${businessId}::uuid, ${customerId}) as ok`.execute(db)).rows[0]?.ok === true;
}

export async function recordSubscription(db: Db, s: {
  readonly customerId: string; readonly subscriptionId: string; readonly status: BillingStatus;
  readonly periodEnd: Date | null; readonly trialEnd: Date | null; readonly priceId: string | null;
  /** When Stripe made the event: an older one, delivered late, changes nothing (null: not applied). */
  readonly eventAt: Date;
}): Promise<string | null> {
  return (await sql<{ b: string | null }>`
    select billing_subscription(${s.customerId}, ${s.subscriptionId}, ${s.status}, ${s.periodEnd}, ${s.trialEnd}, ${s.priceId}, ${s.eventAt})::text as b`
    .execute(db)).rows[0]?.b ?? null;
}

/** 0246 — the prices Stripe says the subscription holds, for the event `recordSubscription` just applied. */
export async function recordSubscriptionItems(db: Db, customerId: string, priceIds: readonly string[], eventAt: Date): Promise<void> {
  await sql`select billing_subscription_items(${customerId}, ${sql.val([...priceIds])}::text[], ${eventAt})`.execute(db);
}

export async function recordPaymentFailed(db: Db, customerId: string): Promise<string | null> {
  return (await sql<{ b: string | null }>`select billing_payment_failed(${customerId})::text as b`.execute(db)).rows[0]?.b ?? null;
}

export type ToSubscribe = {
  readonly businessId: string; readonly customerId: string; readonly priceId: string; readonly trialDays: number | null; readonly firstChannelAt: Date;
  /** 0246 — the plan's price for each further customer, carried as the subscription's second item. */
  readonly extraPriceId: string | null;
};

export async function workspacesToSubscribe(db: Db): Promise<ToSubscribe[]> {
  return (await sql<{ business_id: string; customer: string; price: string; trial_days: number | null; first_channel_at: Date; extra_price: string | null }>`
    select business_id::text as business_id, customer, price, trial_days, first_channel_at, extra_price from billing_to_subscribe()`.execute(db)).rows
    .map((r) => ({ businessId: r.business_id, customerId: r.customer, priceId: r.price, trialDays: r.trial_days, firstChannelAt: r.first_channel_at, extraPriceId: r.extra_price ?? null }));
}

export async function recordSubscribed(db: Db, s: {
  readonly businessId: string; readonly subscriptionId: string; readonly status: BillingStatus;
  readonly trialStartedAt: Date; readonly trialEnd: Date | null; readonly periodEnd: Date | null;
  /** 0246 — the further-customer price the subscription was made with. */
  readonly extraPriceId: string | null;
}): Promise<void> {
  await sql`select billing_subscribed(${s.businessId}::uuid, ${s.subscriptionId}, ${s.status}, ${s.trialStartedAt}, ${s.trialEnd}, ${s.periodEnd}, ${s.extraPriceId})`.execute(db);
}

// ── 0246 — the further customers: the subscription's item, and Stripe's meter told ──

/** Subscriptions made before their plan had a further-customer price. */
export async function subscriptionsToAddExtra(db: Db): Promise<{ businessId: string; subscriptionId: string; extraPriceId: string }[]> {
  return (await sql<{ business_id: string; subscription: string; extra_price: string }>`
    select business_id::text as business_id, subscription, extra_price from billing_to_add_extra()`.execute(db)).rows
    .map((r) => ({ businessId: r.business_id, subscriptionId: r.subscription, extraPriceId: r.extra_price }));
}

export async function recordExtraAdded(db: Db, businessId: string, subscriptionId: string, extraPriceId: string): Promise<void> {
  await sql`select billing_extra_added(${businessId}::uuid, ${subscriptionId}, ${extraPriceId})`.execute(db);
}

/** A further customer Stripe has not been told of: an opaque reference, never the customer. */
export type ExtraToReport = { readonly businessId: string; readonly month: string; readonly ref: string; readonly customerId: string; readonly meterEvent: string; readonly at: Date };

export async function extrasToReport(db: Db): Promise<ExtraToReport[]> {
  return (await sql<{ business_id: string; month: string; ref: string; customer: string; meter_event: string; at: Date }>`
    select business_id::text as business_id, month::text as month, ref, customer, meter_event, at from billing_extras_to_report()`.execute(db)).rows
    .map((r) => ({ businessId: r.business_id, month: r.month, ref: r.ref, customerId: r.customer, meterEvent: r.meter_event, at: r.at }));
}

export async function recordExtraReported(db: Db, e: ExtraToReport): Promise<void> {
  await sql`select billing_extra_reported(${e.businessId}::uuid, ${e.month}::date, ${e.ref})`.execute(db);
}

export type BillingAlertKind = 'billing_trial_ending' | 'billing_payment_failed' | 'billing_lapsed' | 'plan_limit' | 'billing_trial_over'
  | 'plan_nearing' | 'plan_extra';

export type BillingAlert = {
  readonly businessId: string; readonly kind: BillingAlertKind; readonly at: Date | null;
  /** 0246 — the plan's customers a month, and what a further one costs where it is charged (else null: the month holds). */
  readonly customers: number | null; readonly extraMinor: number | null; readonly currency: string | null;
};

export async function claimBillingAlerts(db: Db): Promise<BillingAlert[]> {
  return (await sql<{ business_id: string; kind: BillingAlertKind; at: Date | null; customers: number | null; extra_minor: number | null; currency: string | null }>`
    select business_id::text as business_id, kind, at, customers, extra_minor, currency from claim_billing_alerts()`.execute(db)).rows
    .map((r) => ({ businessId: r.business_id, kind: r.kind, at: r.at, customers: r.customers ?? null, extraMinor: r.extra_minor ?? null, currency: r.currency ?? null }));
}

/**
 * 4.1 — what the public site may say about the price: the plans the operator defined from a Stripe price (never a
 * figure typed into the product), the trial new workspaces start with (null: on request), and whether a card is
 * asked before the first channel (`billing_required`, for everyone). Null — no section, the site as rule 12 has it —
 * when no plan is on offer, or the database does not answer.
 */
export type SitePricing = { readonly plans: readonly Plan[]; readonly trialDays: number | null; readonly cardFirst: boolean };
export async function sitePricing(db: Db): Promise<SitePricing | null> {
  try {
    // Rule 192 — the site shows the plans on Nomi's own account; the own-key price is offered on Billing.
    const plans = (await plansOnOffer(db)).filter((p) => !p.ownKey);
    if (plans.length === 0) return null;
    const trialDays = await selfServeTrialDays(db);
    const cardFirst = await billingRequiredOn(db);
    return { plans, trialDays, cardFirst };
  } catch {
    return null;
  }
}
