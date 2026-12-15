import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import { esc, atWork } from './layout.js';
import { flashBanner, type Flash } from './flash.js';
import { fieldRow } from './rows.js';
import { pageHead, setSection, setNotice } from './settingsPage.js';
import * as show from './values.js';
import { priceText } from '../../core/billing/status.js';
import type { BillingHold, BillingState, Plan } from '../../db/billing.js';
import type { OwnKeyState } from '../../db/modelKeys.js';
import { GRACE_MS } from '../../llm/ownKey.js';

/**
 * BILL (0117) — the Billing page: where the workspace stands, the plans on
 * offer, the month's customers against the plan, and the doors to Stripe —
 * saving a card (nothing charged) and Stripe's own page for the card and the
 * invoices. Owner-only: money is the owner's (rule 11).
 */
export type BillingView = {
  /** The installation has a payment provider (STRIPE_*). */
  readonly configured: boolean;
  readonly state: BillingState;
  readonly plans: readonly Plan[];
  /** 0246 — the workspace's own plan, on offer or not (`billing_own_plan()`). Absent: found among `plans`. */
  readonly plan?: Plan | null;
  readonly people: number;
  readonly assistants: number;
  /** Back from Stripe's page: 'saved' or 'cancelled'. */
  readonly returned: 'saved' | 'cancelled' | null;
  /** 4.1 (0240) — the workspace is frozen, and why: the lapse, or the trial over with no card. Absent: not frozen. */
  readonly hold?: BillingHold | null;
  /** 4.1 — a card is needed before the first channel (`billing_card_needed()`: the switch or the sign-up's risk), none saved. */
  readonly cardFirst?: boolean;
  /** 4.1 fix D2 — `billing_required` is on: only then does a trial that ends with no card freeze the workspace. */
  readonly trialEndHolds?: boolean;
  /** Rule 192 — the workspace's own OpenAI or Anthropic key, as a page may say it. Null: answered on Nomi's account. */
  readonly ownKey?: OwnKeyState | null;
  /** Rule 192 — the installation can seal a key (CREDENTIAL_KEY): only then is the form offered. */
  readonly ownKeyOffered?: boolean;
  /** Rule 192 — the page's clock, for the 24 hours a failing key is covered. */
  readonly now?: Date;
};

/** Rule 192 — where a key is checked and saved, and where it is removed (owner-only, as Billing is). */
export const OWN_KEY_ACTION = '/app/settings/billing/own-key';
export const OWN_KEY_REMOVE_ACTION = '/app/settings/billing/own-key/remove';

/**
 * Rule 192 (0285) — "Your own OpenAI or Anthropic account": what it is for in one line, the key as it stands (its last
 * four characters only, and whether it fails), then the form that checks and saves one, and the way back to Nomi's.
 */
export function ownKeySection(v: BillingView, locale: Locale): string {
  if (!v.ownKeyOffered) return '';
  const k = v.ownKey ?? null;
  const now = v.now ?? new Date();
  const company = (p: 'openai' | 'anthropic') => (p === 'anthropic' ? 'Anthropic' : 'OpenAI');
  const state = k ? [
    fieldRow({ label: t(locale, 'ownKey.row.account'),
      control: `<span class="fr-value">${esc(t(locale, 'ownKey.value.key', { company: company(k.provider), last4: k.last4 }))}</span>`,
      desc: k.checkedAt ? t(locale, 'ownKey.checked', { date: show.date(locale, k.checkedAt) }) : undefined }),
    ...(k.failingSince ? [setNotice({ id: 'own-key-failing', text: now.getTime() - k.failingSince.getTime() < GRACE_MS
      ? t(locale, 'ownKey.failing.covered', { why: t(locale, `ownKey.failure.${k.failure ?? 'other'}` as MessageKey),
        until: show.until(locale, new Date(k.failingSince.getTime() + GRACE_MS), now) })
      : t(locale, 'ownKey.failing.held', { why: t(locale, `ownKey.failure.${k.failure ?? 'other'}` as MessageKey) }) })] : []),
  ] : [fieldRow({ label: t(locale, 'ownKey.row.account'), control: `<span class="fr-value">${esc(t(locale, 'ownKey.value.nomi'))}</span>` })];
  const form = `<form method="post" action="${OWN_KEY_ACTION}" class="pform" autocomplete="off">
      ${fieldRow({ label: t(locale, 'ownKey.row.company'), control: `<span class="own-key-pick">${(['openai', 'anthropic'] as const).map((p) =>
        `<label class="check"><input type="radio" name="provider" value="${p}"${(k?.provider ?? 'openai') === p ? ' checked' : ''} /> <span>${esc(company(p))}</span></label>`).join('')}</span>` })}
      ${fieldRow({ label: t(locale, 'ownKey.row.key'), forId: 'own-key-secret', desc: t(locale, 'ownKey.key.desc'),
        control: `<input id="own-key-secret" name="key" type="password" autocomplete="off" spellcheck="false" maxlength="400" required />` })}
      <button class="btn send" type="submit">${esc(t(locale, k ? 'ownKey.replace' : 'ownKey.save'))}</button>
    </form>`;
  const remove = k ? `<form method="post" action="${OWN_KEY_REMOVE_ACTION}" class="own-key-remove"><button class="btn" type="submit">${esc(t(locale, 'ownKey.remove'))}</button></form>` : '';
  return setSection({ id: 'own-key', title: t(locale, 'ownKey.title'), help: t(locale, 'ownKey.lede'), rows: `${state.join('')}${form}${remove}` });
}

export function renderBilling(v: BillingView, locale: Locale, flash: Flash | null, _backLabel = ''): string {
  // The settings overhaul (rule 104) — the one template: the title is the menu's, one line under it, then sections.
  const head = `${pageHead(t(locale, 'settingsArea.billing'), t(locale, 'ws.billing.lede'))}
    ${flashBanner(flash)}`;
  // Phase 9 (settings-a-new-05, -06) — the plan and what is charged, as the settings pages' rows. Jury fix S4
  // (2026-12-04): until a price is set, ONE sentence says there is no charge yet and when there will be, and this
  // month's use is shown all the same.
  // J3 (Q12: "show the price in the app as soon as I set it") — a plan the operator set is shown with its price even
  // before payments are switched on; none set, nothing is said about a price.
  const offered = v.plans.map((p) => fieldRow({ label: t(locale, 'j3.row.price'), control: `<span class="fr-value">${esc(`${p.name} · ${t(locale, `billing.price.${p.period}` as MessageKey, { price: priceText(locale, p.amountMinor, p.currency) })} · ${t(locale, 'billing.plan.customers', { n: p.customersAMonth })}`)}</span>` }));
  const none = `${setSection({ id: 'plan', title: t(locale, 'billing.row.plan'), rows: [
    fieldRow({ label: t(locale, 'billing.row.plan'), control: `<span class="fr-value">${esc(t(locale, 'billing.value.noPlan'))}</span>` }),
    ...offered,
    fieldRow({ label: t(locale, 'billing.row.charged'), desc: t(locale, 'billing.noChargeUntil'), control: `<span class="fr-value">${esc(t(locale, 'billing.value.nothing'))}</span>` }),
  ] })}${setSection({ id: 'usage', title: t(locale, 'billing.usage.title'), rows: [
    fieldRow({ label: t(locale, 'billing.usage.answered'), desc: t(locale, 'j3.usage.rule'), control: `<span class="fr-value">${esc(show.isolate(locale, String(v.state.customersThisMonth)))}</span>` }),
    fieldRow({ label: t(locale, 'billing.usage.people'), control: `<span class="fr-value">${esc(show.isolate(locale, String(v.people)))}</span>` }),
  ] })}`;
  // F47 kept in part: why there is no plan, said ON the page in one line (payments are not switched on, or this
  // workspace is not billed); the state block with its next step is gone with the jury fix (one sentence, no detour).
  if (!v.configured) return `${head}
    ${setNotice({ id: 'billing-closed', text: t(locale, 'billing.notConfigured') })}
    ${none}
    ${ownKeySection(v, locale)}`;
  if (!v.state.billed) return `${head}
    ${setNotice({ text: t(locale, 'billing.notBilled') })}
    ${none}
    ${ownKeySection(v, locale)}`;

  const s = v.state;
  const date = (d: Date | null) => (d ? show.date(locale, d) : '—');
  const plan = v.plan ?? v.plans.find((p) => p.id === s.planId) ?? null;
  const price = (p: Plan) => t(locale, `billing.price.${p.period}` as MessageKey, { price: priceText(locale, p.amountMinor, p.currency) });
  // Phase 6 — back from Stripe with a card: while Stripe has not confirmed it,
  // the page says so as work in progress, and its script draws the answer in
  // (live.ts `billingWatch`); once it has, the status line says it and this goes.
  const returned = v.returned === 'saved' ? (s.cardSavedAt ? '' : atWork(t(locale, 'billing.returned.saved')))
    : v.returned ? `<p class="muted" role="status">${esc(t(locale, `billing.returned.${v.returned}` as MessageKey))}</p>` : '';

  const trialOver = v.hold === 'trial_over';
  const status = trialOver ? `<p class="perr" role="alert">${esc(t(locale, 'billing.status.trialOver'))}</p>`
    : s.status === 'lapsed' ? `<p class="perr" role="alert">${esc(t(locale, 'billing.status.lapsed'))}</p>`
    : s.status === 'past_due' ? `<p class="perr" role="alert">${esc(t(locale, 'billing.status.past_due'))}</p>`
    : s.status === 'trial' ? `<p>${esc(t(locale, 'billing.status.trial', { date: date(s.trialEndsAt), plan: plan?.name ?? '—' }))}</p>`
    : s.status === 'active' ? `<p>${esc(t(locale, 'billing.status.active', { date: date(s.currentPeriodEnd), plan: plan?.name ?? '—' }))}</p>`
    : s.cardSavedAt ? `<p>${esc(t(locale, 'billing.status.cardSaved', { plan: plan?.name ?? '—' }))}</p>`
    : `<p>${esc(t(locale, 'billing.status.none'))}</p>`;
  // 4.1 — the trial as it stands (N days, or on request), the card asked first, and what the trial's end does: said
  // from the rows (`trial_days_for`, `billing_card_needed()`), never a figure typed here. Not once it is over.
  // J3 (0263) — the trial's clock starts when a channel can reach customers: while every channel connected waits on
  // Meta it has not started, said so; once it has, the day it ends, from the rows (`trial_clock_at` + the days).
  const trial = s.status !== 'none' || trialOver || s.trialStartedAt ? ''
    : s.waitsOnMeta ? `<p class="muted">${esc(t(locale, 'j3.trial.waitsMeta'))}</p>`
    : s.trialDays && s.firstChannelAt ? `<p>${esc(t(locale, 'j3.trial.endsOn', { date: date(new Date(s.firstChannelAt.getTime() + s.trialDays * 86_400_000)) }))}</p>`
    : s.trialDays ? `<p class="muted">${esc(t(locale, 'billing.trial', { days: s.trialDays }))}</p>`
    : `<p class="muted">${esc(t(locale, 'billing.trial.onRequest'))}</p>`;
  const cardFirst = v.cardFirst && !trialOver && s.status === 'none' ? `<p>${esc(t(locale, 'billing.cardFirst'))}</p>` : '';
  const trialEnd = trialOver || (s.status !== 'none' && s.status !== 'trial') || v.plans.length === 0 ? ''
    : `<p class="muted">${esc(t(locale, 'billing.trialEnd.charged'))}${v.cardFirst && v.trialEndHolds ? ` ${esc(t(locale, 'billing.trialEnd.noCard'))}` : ''}</p>`;

  // Plans are chosen before a subscription exists; after, Stripe's page is for the card, the invoices and cancelling.
  // Beside the button, in plain text and not greyed: the plan renews every month, at its price, until cancelled,
  // where to cancel, and that a cancelled plan runs to the end of the month paid for (docs/PRE-LAUNCH.md item 4) —
  // true because Stripe's page opens only with Nomi's configuration (billing/stripe.ts `PORTAL_FEATURES`). Then
  // the refund terms (item 5), which cover every plan offered here: monthly ones only (`plansOnOffer`).
  const plans = v.plans.length === 0 ? `<p class="muted">${esc(t(locale, 'billing.noPlans'))}</p>`
    : s.status !== 'none' ? ''
    : `<form method="post" action="/app/settings/billing/card" class="pform">
        <fieldset class="choices"><legend>${esc(t(locale, 'billing.choose'))}</legend>
        ${v.plans.map((p) => `<label class="check"><input type="radio" name="plan" value="${esc(p.id)}"${p.id === (s.planId ?? v.plans[0]!.id) ? ' checked' : ''} />
          <span><b>${esc(p.name)}</b> · ${esc(price(p))}<br><span class="muted">${esc(t(locale, 'billing.plan.customers', { n: p.customersAMonth }))}${
            p.extraAmountMinor ? `, ${esc(t(locale, 'billing.plan.extra', { price: priceText(locale, p.extraAmountMinor, p.currency) }))}` : ''}${
            p.seats ? ` · ${esc(t(locale, 'billing.plan.seats', { n: p.seats }))}` : ''}${p.assistants ? ` · ${esc(t(locale, 'billing.plan.assistants', { n: p.assistants }))}` : ''}</span></span></label>`).join('')}
        </fieldset>
        <button class="btn send" type="submit">${esc(t(locale, s.cardSavedAt ? 'billing.usePlan' : 'billing.saveCard'))}</button>
        <p>${esc(t(locale, 'billing.renews', { portal: t(locale, 'billing.portal') }))}${v.plans.some((p) => p.extraAmountMinor) ? ` ${esc(t(locale, 'billing.renews.extra'))}` : ''}</p>
        <p><a href="/refunds">${esc(t(locale, 'legal.refunds.title'))}</a></p>
        ${trialOver ? '' : `<p class="muted">${esc(t(locale, 'billing.noChargeYet'))}</p>`}
      </form>`;

  // 0246 — the month's customers against the plan, and past its count: the further ones and what they come to, each
  // at the price it was recorded at (`billing_state()`), then what happens past the count AS IT STANDS for this
  // workspace — charged (a paid plan carrying the price), held until the plan is paid, or held (no price on the plan).
  const each = plan?.extraAmountMinor ? priceText(locale, plan.extraAmountMinor, plan.currency) : null;
  const counted = !plan ? '' : s.extraThisMonth > 0
    ? t(locale, 'billing.usage.customersExtra', { n: s.customersThisMonth, limit: plan.customersAMonth, extra: s.extraThisMonth, total: priceText(locale, s.extraOwedMinor, plan.currency) })
    : t(locale, 'billing.usage.customers', { n: s.customersThisMonth, limit: plan.customersAMonth });
  const past = !plan ? '' : s.extraCharged && each ? t(locale, 'billing.extra.charged', { limit: plan.customersAMonth, price: each })
    // Paid, the plan has the price, and Stripe has not confirmed it on this subscription yet: said as that, never as a trial.
    : each && s.status === 'active' ? t(locale, 'billing.extra.pending', { limit: plan.customersAMonth, price: each })
    : each ? t(locale, 'billing.extra.afterTrial', { limit: plan.customersAMonth, price: each })
    : t(locale, 'billing.extra.held', { limit: plan.customersAMonth });
  // J3 (0263) — the owner's ceiling on further customers: where the plan charges one, a field; empty is no ceiling.
  const ceilingNow = plan && each && s.extraCeiling !== null
    ? `<li class="row">${esc(t(locale, 'j3.extra.ceiling', { extra: s.extraThisMonth, n: s.extraCeiling }))}</li>` : '';
  const ceiling = plan && each ? setSection({ id: 'ceiling', title: t(locale, 'j3.ceiling.title'), rows: `<form method="post" action="${BILLING_CEILING_ACTION}" class="pform">
      ${fieldRow({ label: t(locale, 'j3.ceiling.label'), desc: t(locale, 'j3.ceiling.desc', { limit: plan.customersAMonth, price: each }), forId: 'extra-ceiling',
        control: `<input id="extra-ceiling" name="ceiling" type="number" min="0" max="1000000" step="1" inputmode="numeric" value="${s.extraCeiling === null ? '' : String(s.extraCeiling)}" />` })}
      <button class="btn send" type="submit">${esc(t(locale, 'j3.ceiling.save'))}</button>
    </form>` }) : '';
  const usage = plan ? setSection({ id: 'usage', title: t(locale, 'billing.usage.title'), rows: `<ul class="rows">
      <li class="row">${esc(counted)}</li>
      <li class="row muted">${esc(t(locale, 'j3.usage.rule'))}</li>
      ${ceilingNow}
      <li class="row muted">${esc(past)}</li>
      <li class="row">${esc(plan.seats ? t(locale, 'billing.usage.seats', { n: v.people, limit: plan.seats }) : t(locale, 'billing.usage.seatsAny', { n: v.people }))}</li>
      <li class="row">${esc(plan.assistants ? t(locale, 'billing.usage.assistants', { n: v.assistants, limit: plan.assistants }) : t(locale, 'billing.usage.assistantsAny', { n: v.assistants }))}</li>
    </ul>` }) : '';

  const portal = s.hasCustomer ? `<form method="post" action="/app/settings/billing/portal">
      <button class="btn" type="submit">${esc(t(locale, 'billing.portal'))}</button></form>` : '';

  // Choosing a plan and opening the card's page are acts named by their verb (they lead to the payment provider's own
  // page): neither is a field of this page, so the page has no Save.
  return `${head}
    ${setSection({ id: 'plan', title: t(locale, 'billing.row.plan'), rows: `${returned}${status}${trial}${cardFirst}${trialEnd}${plans}${portal}` })}
    ${usage}
    ${ceiling}
    ${ownKeySection(v, locale)}`;
}

/** J3 (0263) — where the owner's ceiling on further customers is saved (owner-only, as Billing is). */
export const BILLING_CEILING_ACTION = '/app/settings/billing/ceiling';
