/**
 * My factory (Nomi Phase E) — the owner's place for the things that are ABOUT
 * their business: who they are, what they sell, what they promise, and where
 * buyers reach them. Daily work lives in Today / Buyers / 小雅; nothing here
 * is an operation.
 *
 * This module OWNS NO DATA. It composes the existing read models —
 * `loadBusinessProfile` (M11.1), `loadProductList` (M9.5), the catalog port's
 * `claimsPolicy`/`pricingPolicy` (the guard's own allowlist), and
 * `loadChannels` (M9.4) — into one calm page. No new table, no new SQL for
 * anything an existing loader already answers, no second settings system.
 *
 * The deep surfaces (/app/settings, /app/products, /app/knowledge,
 * /app/channels) stay exactly as they are and are linked, not replaced.
 *
 * THE WARMTH RUN (2026-10-03), phase 7 — the page is a menu now, and each of
 * its sections a screen a level down (see "the menu" below).
 */
import { emojiMark } from './emojiMark.js';
import type { MetaReview } from '../../core/channel/metaReview.js';
import { currencyOfCountry } from '../../core/owner/currencies.js';
import { sql } from 'kysely';
import { type Money, isZero, moneyFromRow } from '../../core/types/money.js';
import { type Decimal, compareDecimal, decimal } from '../../core/types/decimal.js';
import type { Db } from '../../db/client.js';
import { withTenantTx } from '../../db/client.js';
import { tenantRepos } from '../../db/repos.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { claimName, type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, tn, messagingOff, workspaceFrozen, sendingNow, assistantName, webChatConnectable, telegramConnectable, tiktokConnectable, tiktokShopConnectable } from './say.js';
import { sendingLabel, sendingMarkHere } from './sendingStatus.js';

import { esc, deeper, back, signalMark, todoMark, ASSISTANT_HOME } from './layout.js';
import { shape } from './marks.js';
import { flashBanner, type Flash } from './flash.js';
import { productName } from './inbox.js';
import {
  loadBusinessProfile, loadTerms, loadSamples, loadClosures, loadRates, menuRow, menuGroup, type BusinessProfile,
} from './settings.js';
import { loadBusinessKind } from './businessKind.js';
import { tradesForExport, asksForCertifications } from '../../core/owner/sellingStyle.js';
import { HS_BASE, loadHub } from './howYouSell.js';
import type { OwnerRate } from '../../core/commerce/exchange.js';
import { loadProductList } from './products.js';
import {
  loadChannels, phonePlaceholder, channelScreenHref, channelScreenTitle, channelsFoot, CHANNELS_HOME, type ChannelScreen,
  type ChannelView, type InboundLink,
} from './channels.js';
import { anyConnected, connectedChannels, type ConnectedChannels } from '../../db/connectedChannels.js';
import { liveMailAccount } from '../../db/mailAccounts.js';
import { CHANNEL_REGISTRY, type OutreachChannel } from '../../core/channel/registry.js';
import { loadOnboarding, STEP_LINK, type OnboardingStep } from './onboarding.js';
import { activationPreconditions, activationState, type ActivationRefusal } from '../../channels/activation.js';
import { loadAssistantStop, type AssistantStop } from '../../db/assistantStop.js';
import { allowanceOf, allowanceRenewsAt, allowanceUsed } from '../../db/allowance.js';
import { loadKillSwitches } from '../../db/opsFlags.js';
import type { ChannelLifecycle } from '../../core/channel/lifecycle.js';
import { listAllowlist } from '../../channels/allowlist.js';
import { loadPriceRules, type PriceRulesView } from './priceRules.js';
import { certTable } from './knowledge.js';
import { pageHead, setSection, rowAction } from './settingsPage.js';
import { renderSwitchboard, toolNodes, type BoardNode, type BoardTools } from './switchboard.js';
import { OWNER_VIEW, actorName, type Person, type Viewer } from '../../core/conversation/people.js';
import { loadPeople } from './people.js';
import {
  rehearseFactory, PROBE_CAP,
  type FactoryFixture, type FactoryProduct, type FindingReason, type RehearsalReport,
} from '../../trust/factoryRehearsal.js';
import * as show from './values.js';
import { GO } from './icons.js';

/**
 * What the factory still needs. Phase F: there is now exactly ONE derivation of
 * that in the product — `loadOnboarding`'s four live EXISTS checks. This page
 * composes it; it does not re-decide it. `settings.ts` used to keep a third
 * answer (a per-field checklist) and `onboarding.ts` had a fourth (an unrouted
 * renderer); both are gone.
 */
export type FactoryStep = OnboardingStep;

export type FactoryPromises = {
  /** Certification/compliance claims the owner authorised (claims_policy). */
  readonly certs: readonly string[];
  /**
   * The price rules that ACTUALLY APPLY. `repos.pricingPolicy(productId)` lets a
   * per-product row win over the business-wide one, and `turn.ts` always asks
   * per product — so reading only the business-wide row (as this page first did)
   * reported numbers no quote has ever used.
   *
   * Only what the guard enforces is stated: `quote.ts` clamps the price at the
   * floor and the discount at the ceiling, and — since G7a — a discount past
   * her ask-first line waits for her (core/conversation/hold.ts). Before G7a
   * that line was stored and never read, so this page did not state it.
   *
   * Each figure is the one that makes the sentence true on EVERY product:
   * the lowest floor ("never below"), the highest ceiling ("never more than
   * … — less on some"), the highest ask line ("above … she asks — sooner on
   * some"). The ceiling used to be the lowest, which promised 8% while a
   * product on a 12% ceiling could be given 12%.
   */
  readonly floorLow: Money | null;
  readonly floorHigh: Money | null;
  readonly ceilingPct: number | null;
  /** true when different products carry different ceilings. */
  readonly ceilingVaries: boolean;
  /** G7a — the ask-first line; null when she has stated no price rules. */
  readonly askPct?: number | null;
  readonly askVaries?: boolean;
};

/**
 * Phase 4b — one of the places other than WhatsApp a buyer writes, as My
 * business shows it. The state is read from the same sources the Channels page
 * reads (`metaLinkStatus` through `InboundLink`, and the live mailbox), so the
 * two pages cannot disagree.
 */
export type ReachChannel = {
  readonly channel: 'instagram' | 'messenger' | 'email' | 'web_chat' | 'telegram' | 'tiktok' | 'tiktok_shop';
  readonly state: 'connected' | 'not_connected' | 'attention';
  /** The Page, the handle or the mailbox address it is connected as. */
  readonly as?: string;
};

/**
 * What this installation offers besides WhatsApp, built by the route from the
 * same facts `/app/channels` renders: the Instagram/Messenger links, and
 * whether a mailbox can be connected here at all.
 */
export type ReachOffer = {
  readonly inbound: ReadonlyMap<OutreachChannel, InboundLink>;
  readonly mailConnectable: boolean;
};

const NO_OFFER: ReachOffer = { inbound: new Map(), mailConnectable: false };

/** The rows for the channels other than WhatsApp. Pure: the offer and the mailbox are read by the caller. */
export function otherChannels(
  offer: ReachOffer,
  mail: { readonly address: string; readonly needsAttention: unknown } | null,
): readonly ReachChannel[] {
  const out: ReachChannel[] = [];
  // S7 — the chat page and Telegram, beside the Page's two.
  for (const ch of ['instagram', 'messenger', 'web_chat', 'telegram', 'tiktok', 'tiktok_shop'] as const) {
    const link = offer.inbound.get(ch);
    // Shown where it can be connected HERE (connect.ts's rule), or where it already is.
    const here = CHANNEL_REGISTRY[ch].availableHere && link?.configured === true;
    if (!here && link?.connected !== true) continue;
    out.push({
      channel: ch,
      state: link?.connected ? (link.needsAttention ? 'attention' : 'connected') : 'not_connected',
      ...(link?.connected && link.connectedAs ? { as: link.connectedAs } : {}),
    });
  }
  if (mail || offer.mailConnectable) {
    out.push(mail
      ? { channel: 'email', state: mail.needsAttention ? 'attention' : 'connected', as: mail.address }
      : { channel: 'email', state: 'not_connected' });
  }
  return out;
}

/** Getting ready to go live — a summary of the EXISTING pilot readiness model. */
export type FactoryReadiness = {
  readonly canActivate: boolean;
  /** Stored blockers, in the order the gate reports them. Never scored. */
  readonly blockers: readonly ActivationRefusal[];
  /** Who may receive a message once she is live. Real allowlist rows. */
  readonly recipients: readonly { readonly phone: string; readonly label: string | null }[];
  /**
   * M20.3.1 — the ONE channel-state answer. Both the connection section and
   * this one render from it, so the page cannot contradict itself.
   */
  readonly lifecycle: ChannelLifecycle;
  /** The owner has actually turned messaging on AND it can carry a message. */
  readonly live: boolean;
  /** Who turned it on and when — straight from the row activate() wrote. */
  readonly activatedAt: Date | null;
  readonly activatedBy: string | null;
  /** WA (0120) — replies only to the numbers on the list. Absent reads as on (fail-closed). */
  readonly pilotMode?: boolean;
  /** 0070 — the owner's Stop, on every channel. Absent reads as answering. */
  readonly assistantStop?: AssistantStop;
  /** 0071 — ops has paused sending (the kill switch). Absent reads as not paused. */
  readonly opsSilenced?: boolean;
  /**
   * G3 — today's allowance, always shown: how much is used (null: this
   * workspace has no cap), whether it is used up, and when it renews.
   */
  readonly allowance?: { readonly pctUsed: number | null; readonly used: boolean; readonly renewsAt: Date };
  /** B16 — the Practice checklist's count (`activationPreconditions`), beside "Finish getting {name} ready". */
  readonly practice?: { readonly done: number; readonly total: number; readonly complete: boolean };
};

export type FactoryView = {
  readonly profile: BusinessProfile;
  readonly products: {
    readonly total: number;
    readonly needPrice: number;
    /** A handful, for recognition only — localized at render time. */
    readonly names: readonly { readonly name: string | null; readonly nameZh: string | null }[];
    /**
     * Phase 9 — every product's Chinese name by its name, so the rehearsal's
     * lists (which carry the name only) say the same names as "What you sell"
     * on a Chinese page. Absent: the names as they are.
     */
    readonly namesZh?: Readonly<Record<string, string>>;
    /**
     * Jury fix D17 — each product on offer by its name: its id (for a door to what the assistant knows about it) and
     * how many conversations were about it, so the rehearsal can name the most asked about first. Absent: no doors.
     */
    readonly asked?: Readonly<Record<string, { readonly id: string; readonly conversations: number }>>;
  };
  readonly promises: FactoryPromises;
  readonly connection: {
    readonly channel: ChannelView;
    readonly ownerPhone: string | null;
    /**
     * Phase 4b (CC-11) — every OTHER place a buyer can write that this
     * installation offers, with its state. WhatsApp keeps its own block, because
     * only WhatsApp has an activation and a list of who may be messaged.
     * Absent reads as none offered.
     */
    readonly others?: readonly ReachChannel[];
    /** CC-15 — her sign-up country (ISO), for the phone example. */
    readonly country?: string | null;
    /** A2 — the channels she said she uses, in her order: the order they are shown. */
    readonly channelsUsed?: readonly string[];
    /**
     * w4-whole-11 — which places a customer writes are CONNECTED, by the one
     * definition Setup, Ready for customers and the guide read
     * (`connectedChannels`). Absent: read from the lifecycle, as before.
     */
    readonly connected?: ConnectedChannels;
  };
  /** null = the factory is set up. A complete factory feels complete. */
  readonly nextStep: FactoryStep | null;
  readonly readiness: FactoryReadiness;
  /**
   * M20.5 — what she cannot answer yet, derived from this factory's own rows.
   * Advisory ONLY: nothing here reaches `readiness`, and `activationPreconditions`
   * has never heard of it. null when the business id could not be resolved.
   */
  readonly rehearsal: RehearsalReport | null;
  /** M29 — how much of her own price limits she has actually stated. */
  readonly prices: PriceRulesView;
  /** G9b — who works here, so "started by" names a person rather than an id. */
  readonly people?: readonly Person[];
  /** Phase 7 — what the menu's rows say they are set to, beyond what the page reads above; absent, those rows show no value. */
  readonly menu?: BusinessMenu;
};

/**
 * THE WARMTH RUN, phase 7 — what the menu's rows (and How you sell's) say they
 * are set to, read through the loaders the pages behind them already use:
 * nothing re-derived here, so a row and the page it opens cannot disagree.
 */
export type BusinessMenu = {
  /** The kind of business as stored (the tail of a `business.kind.*` key); null = not answered yet. */
  readonly kind: string | null;
  /** How many of How you sell's questions are answered; null for staff (the questions are the owner's). */
  readonly howYouSell: { readonly answered: number; readonly total: number } | null;
  /** V1-537 — the delivery term is null when the owner ships under none. */
  readonly terms: { readonly incoterm: string | null; readonly payment: string } | null;
  /** The sample price stated (amount 0 = free), null when nothing is stated; and how many customers wait for one. */
  readonly samples: { readonly price: Money | null; readonly waiting: number };
  /** The closure in force, or the next one to come; null when none is ahead. */
  readonly closure: { readonly label: string; readonly from: Date; readonly to: Date } | null;
  /** The rate in force; null when none is stated, or there is nothing to convert. */
  readonly rate: OwnerRate | null;
};

export async function loadBusinessMenu(db: Db, businessIdRaw: string, owner: boolean, now: Date = new Date()): Promise<BusinessMenu> {
  const [kind, hub, terms, samples, closures, rates] = await Promise.all([
    loadBusinessKind(db, businessIdRaw),
    owner ? loadHub(db, businessIdRaw) : Promise.resolve(null),
    loadTerms(db, businessIdRaw), loadSamples(db, businessIdRaw), loadClosures(db, businessIdRaw), loadRates(db, businessIdRaw),
  ]);
  // A closure's days are calendar days (closureDate): one that ends today is still in force.
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const ahead = closures.closures.find((c) => c.to.getTime() >= today) ?? null;
  return {
    kind: kind.kind,
    howYouSell: hub ? { answered: hub.order.filter((q) => hub.progress[q]?.state === 'answered').length, total: hub.order.length } : null,
    terms: terms.terms ? { incoterm: terms.terms.incoterm, payment: terms.terms.paymentTerms } : null,
    samples: { price: samples.policy?.price ?? null, waiting: samples.waiting.length },
    closure: ahead ? { label: ahead.label, from: ahead.from, to: ahead.to } : null,
    rate: rates.current,
  };
}

/**
 * The owner's promises: the claims guard's OWN allowlist, read through the
 * catalog port the guard uses. Nothing is re-derived and nothing is inferred —
 * a claim the owner never authorised is simply absent (default-deny).
 */
async function loadPromises(db: Db, businessIdRaw: string): Promise<FactoryPromises> {
  const bid = parseBusinessId(businessIdRaw);
  const none: FactoryPromises = {
    certs: [], floorLow: null, floorHigh: null, ceilingPct: null, ceilingVaries: false,
    askPct: null, askVaries: false,
  };
  if (!bid.ok) return none;

  return withTenantTx(db, bid.value, async (tx) => {
    const repos = tenantRepos(tx, bid.value);
    const [claims, rows] = await Promise.all([
      repos.catalog.claimsPolicy(),
      // Every rule the guard could reach, not just the fallback. A per-product
      // row wins, so when any exists the business-wide row is never consulted.
      sql<{ floor: string | null; ceiling: string; ask: string; product_id: string | null; currency: string }>`
        select floor_price_usd as floor, max_discount_pct as ceiling,
               human_required_above_pct as ask, product_id, currency
          from pricing_policy where business_id = ${bid.value}
      `.execute(tx).then((r) => r.rows),
    ]);
    const perProduct = rows.filter((r) => r.product_id !== null);
    const applies = perProduct.length > 0 ? perProduct : rows;
    /**
      * G18 — a range is only a range inside ONE currency.
      *
      * "She never quotes below $0.30" was built from every floor she has, as
      * though each were dollars. Two currencies would make that sentence a
      * number she never said, on the page where she checks what her employee
      * may promise. So the span is stated only when her floors agree on the
      * currency; otherwise she is told nothing here rather than told a mixture.
      */
     const byCurrency = new Map<string, Decimal[]>();
     // D13 (0254) — a shop's rule is a percentage alone: it adds no floor to the span.
     for (const r of applies) if (r.floor !== null) byCurrency.set(r.currency, [...(byCurrency.get(r.currency) ?? []), decimal(r.floor)]);
     const onlyCurrency = byCurrency.size === 1 ? [...byCurrency.keys()][0]! : null;
     const floors = onlyCurrency ? byCurrency.get(onlyCurrency)! : [];
    const ceilings = [...new Set(applies.map((r) => Number(r.ceiling)))];
    const asks = [...new Set(applies.map((r) => Number(r.ask)))];
    return {
      certs: claims
        .filter((c) => c.allowed && (c.kind === 'certification' || c.kind === 'compliance'))
        .map((c) => c.claimKey),
      floorLow: floors.length && onlyCurrency ? moneyFromRow(floors.reduce((a, b) => (compareDecimal(b, a) < 0 ? b : a)), onlyCurrency) : null,
      floorHigh: floors.length && onlyCurrency ? moneyFromRow(floors.reduce((a, b) => (compareDecimal(b, a) > 0 ? b : a)), onlyCurrency) : null,
      ceilingPct: ceilings.length ? Math.max(...ceilings) : null,
      ceilingVaries: ceilings.length > 1,
      askPct: asks.length ? Math.max(...asks) : null,
      askVaries: asks.length > 1,
    };
  });
}

/**
 * M20.5 — the rows the factory rehearsal runs on. READ ONLY: one SELECT, inside
 * the same tenant transaction as everything else on this page, and nothing in
 * the rehearsal path can write (see `src/trust/factoryRehearsal.ts`).
 *
 * The cap is a page-load budget, not a priority system and not a stored rank:
 * `products × probes` turns run in-process on every render, so an owner with two
 * hundred products would pay for two hundred of them. Products a buyer has
 * actually been quoted come first — `quotes` is a real row, not a score — and
 * the rest follow the product list's own ordering.
 */
async function loadFactoryFixture(db: Db, businessIdRaw: string): Promise<FactoryFixture | null> {
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return null;

  type Row = {
    id: string; sku: string; name: string; moq: number | null; unit: string; lead_time_days: number | null;
    tiers: { minQty: number; maxQty: number | null; unitPrice: string; currency: string }[];
    policy: { floorPrice: string; currency: string; maxDiscountPct: number; humanRequiredAbovePct: number } | null;
    knowledge: { kind: string; label: string; content: string; source: string }[];
  };

  return withTenantTx(db, bid.value, async (tx) => {
    const [picked, claims, total] = await Promise.all([
      sql<Row>`
        with picked as (
          select p.id, p.sku, p.name, p.moq, p.unit, p.lead_time_days
            from products p
           where p.business_id = ${bid.value} and p.is_active
           order by (exists (select 1 from quotes q where q.product_id = p.id)) desc,
                    p.updated_at desc
           limit ${PROBE_CAP}
        )
        select k.id, k.sku, k.name, k.moq, k.unit, k.lead_time_days,
          coalesce((select json_agg(json_build_object(
                      'minQty', t.min_qty, 'maxQty', t.max_qty,
                      'unitPrice', t.unit_price_usd::text, 'currency', t.currency)
                      order by t.min_qty)
                      from price_tiers t where t.product_id = k.id), '[]'::json) as tiers,
          -- The policy the QUOTE ENGINE would use: the per-product row wins, and
          -- the business-wide row is the fallback (repos.pricingPolicy, M9.5).
          coalesce(
            (select json_build_object('floorPrice', coalesce(pp.floor_price_usd, 0)::text, 'currency', pp.currency,
                                      'maxDiscountPct', pp.max_discount_pct,
                                      'humanRequiredAbovePct', pp.human_required_above_pct)
               from pricing_policy pp
              where pp.business_id = ${bid.value} and pp.product_id = k.id),
            (select json_build_object('floorPrice', coalesce(pp.floor_price_usd, 0)::text, 'currency', pp.currency,
                                      'maxDiscountPct', pp.max_discount_pct,
                                      'humanRequiredAbovePct', pp.human_required_above_pct)
               from pricing_policy pp
              where pp.business_id = ${bid.value} and pp.product_id is null)
          ) as policy,
          coalesce((select json_agg(json_build_object(
                      'kind', kn.kind, 'label', kn.label, 'content', kn.content, 'source', kn.source)
                      order by kn.created_at)
                      from product_knowledge kn
                     where kn.product_id = k.id and kn.status = 'active'), '[]'::json) as knowledge
          from picked k
      `.execute(tx).then((r) => r.rows),
      tenantRepos(tx, bid.value).catalog.claimsPolicy(),
      sql<{ n: number }>`
        select count(*)::int as n from products where business_id = ${bid.value} and is_active
      `.execute(tx).then((r) => Number(r.rows[0]?.n ?? 0)),
    ]);
    // Jury fix D7 — the same reading as Go live's (pilot.ts, `asksForCertifications`): a factory, or a workspace with no kind.
    const kind = (await sql<{ kind: string | null }>`select kind from businesses where id = ${bid.value}`.execute(tx)).rows[0]?.kind ?? null;

    const products: FactoryProduct[] = picked.map((r) => ({
      id: r.id,
      sku: r.sku,
      name: r.name,
      moq: r.moq === null ? null : Number(r.moq),
      unit: r.unit,
      leadTimeDays: r.lead_time_days === null ? null : Number(r.lead_time_days),
      // M43a — a tier the build cannot price is dropped, exactly as in the
      // repos: the rehearsal must show what the ENGINE would do, and the engine
      // never sees such a row.
      tiers: (r.tiers ?? []).flatMap((t) => {
        const unitPrice = moneyFromRow(t.unitPrice, t.currency);
        return unitPrice === null ? [] : [{
          minQty: Number(t.minQty),
          maxQty: t.maxQty === null ? null : Number(t.maxQty),
          unitPrice,
        }];
      }),
      policy: (() => {
        if (r.policy === null) return null;
        const floorPrice = moneyFromRow(r.policy.floorPrice, r.policy.currency);
        return floorPrice === null ? null : {
          floorPrice,
          maxDiscountPct: Number(r.policy.maxDiscountPct),
          humanRequiredAbovePct: Number(r.policy.humanRequiredAbovePct),
        };
      })(),
      knowledge: (r.knowledge ?? []).map((k) => ({
        kind: k.kind as FactoryProduct['knowledge'][number]['kind'],
        label: k.label,
        content: k.content,
        source: k.source as FactoryProduct['knowledge'][number]['source'],
      })),
    }));

    return { products, allowedClaims: claims, productsTotal: total, certsAsked: asksForCertifications(kind) };
  });
}

/**
 * Run the rehearsal for a business. Exported because the OPERATOR surface
 * (/app/onboarding) needs the violations with their evidence, while the owner's
 * page needs only the findings — one derivation, read two ways.
 */
export async function loadFactoryRehearsal(db: Db, businessIdRaw: string): Promise<RehearsalReport | null> {
  const fixture = await loadFactoryFixture(db, businessIdRaw);
  return fixture === null ? null : rehearseFactory(fixture);
}

export async function loadFactory(
  db: Db, businessIdRaw: string, messagingEnabled: boolean,
  /** Phase 4b — what else this installation offers; the route builds it as /app/channels does. */
  offer: ReachOffer = NO_OFFER,
  /**
   * Phase 7 — the rehearsal runs products × probes in process, and only the
   * going-live screen shows it: the menu and the other screens skip it.
   */
  o: { readonly rehearse?: boolean } = {},
): Promise<FactoryView> {
  const bid = parseBusinessId(businessIdRaw);
  const [profile, products, promises, channels, setup, pre, state, stop, opsSilenced, recipients, rehearsal, prices, people, mail, allowance, connected] = await Promise.all([
    loadBusinessProfile(db, businessIdRaw),
    loadProductList(db, businessIdRaw),
    loadPromises(db, businessIdRaw),
    loadChannels(db, businessIdRaw, messagingEnabled),
    loadOnboarding(db, businessIdRaw),
    // M20.2 — the ONE activation derivation. `activationPreconditions` already
    // composes pilot readiness, the allowlist count, the channel and the schema
    // check; asking IT means this page and the activate action cannot disagree.
    bid.ok ? activationPreconditions(db, bid.value, { providerConfigured: messagingEnabled }) : null,
    bid.ok ? activationState(db, bid.value) : null,
    // 0070 — the owner's Stop, on every channel.
    bid.ok ? loadAssistantStop(db, bid.value) : null,
    // 0071 — and whether ops has paused sending (the kill switch).
    bid.ok ? withTenantTx(db, bid.value, (tx) => loadKillSwitches(tx, bid.value)).then((k) => k.globalSilence) : false,
    bid.ok ? listAllowlist(db, bid.value) : [],
    // M20.5 — advisory, and deliberately NOT an input to `pre`. If this threw
    // or hung it would take the whole page with it, which is why it reads rows
    // the page already trusts and runs pure code over them.
    o.rehearse === false ? null : loadFactoryRehearsal(db, businessIdRaw),
    loadPriceRules(db, businessIdRaw),
    loadPeople(db, businessIdRaw),
    bid.ok ? withTenantTx(db, bid.value, (tx) => liveMailAccount(tx, bid.value)) : null,
    // G3 — the day's allowance, from the one reader the hold and the send gate ask.
    bid.ok ? withTenantTx(db, bid.value, (tx) => allowanceOf(tx)) : null,
    // w4-whole-11 — connected, by the one definition.
    bid.ok ? withTenantTx(db, bid.value, (tx) => connectedChannels(tx, bid.value)) : null,
  ]);
  const sold = products.filter((p) => p.isActive);
  // D17 — how many conversations were about each product (Practice's copies are not customers).
  const askedRows = bid.ok && o.rehearse !== false ? await withTenantTx(db, bid.value, (tx) => sql<{ id: string; n: number }>`
    select cs.identified_product_id::text as id, count(distinct cs.conversation_id)::int as n
      from conversation_state cs join conversations c on c.id = cs.conversation_id
     where c.business_id = ${bid.value} and not c.owner_testing and cs.identified_product_id is not null
     group by 1`.execute(tx)).then((r) => r.rows) : [];
  const askedOf = new Map(askedRows.map((r) => [r.id, Number(r.n)]));
  return {
    profile,
    products: {
      // What you SELL — a deactivated product is not on offer, so it is neither
      // counted nor reported as missing a price.
      total: sold.length,
      needPrice: sold.filter((p) => !p.learned).length,
      names: sold.slice(0, 4).map((p) => ({ name: p.name, nameZh: p.nameZh })),
      namesZh: Object.fromEntries(sold.filter((p) => p.name && p.nameZh).map((p) => [p.name, p.nameZh!])),
      asked: Object.fromEntries(sold.filter((p) => p.name).map((p) => [p.name, { id: p.id, conversations: askedOf.get(p.id) ?? 0 }])),
    },
    promises,
    connection: {
      channel: channels.whatsapp, ownerPhone: channels.ownerPhone,
      others: otherChannels(offer, mail), country: channels.country ?? null, channelsUsed: channels.channelsUsed ?? [],
      ...(connected ? { connected } : {}),
    },
    // The ONE setup derivation — not this module's own opinion of "introduced".
    nextStep: setup.nextStep,
    readiness: {
      // No preconditions resolved (unknown business) is NOT "ready".
      canActivate: pre !== null && pre.blockers.length === 0,
      blockers: pre?.blockers ?? [],
      lifecycle: pre?.lifecycle ?? 'not_connected',
      recipients: recipients.map((r) => ({ phone: r.phone, label: r.label })),
      // Live means the owner turned it ON — not merely that the channel is
      // connected. That distinction is the whole of M20.1.
      live: pre?.lifecycle === 'active',
      activatedAt: state?.activatedAt ?? null,
      activatedBy: state?.activatedBy ?? null,
      pilotMode: state?.pilotMode ?? true,
      assistantStop: stop ?? { stoppedAt: null, stoppedBy: null },
      opsSilenced,
      ...(pre?.practice ? { practice: pre.practice } : {}),
      ...(allowance ? { allowance: {
        pctUsed: allowance.pctUsed, used: allowanceUsed(allowance), renewsAt: allowanceRenewsAt(new Date()),
      } } : {}),
    },
    rehearsal,
    prices,
    people,
  };
}


/** ── Renderer (pure, mobile-first, localized, escaped) ────────────────────── */

/**
 * THE WARMTH RUN (2026-10-03), phase 7 — THE SETTINGS MODEL. The owner: "My
 * business … is one long scroll of eight to ten sections of prose … Convert
 * it to the iPhone/Instagram settings pattern: a short, calm menu of rows,
 * each showing its current value, that you tap into."
 *
 * `renderFactory` is that menu now: two cards of rows, each row its shape, its
 * name, where it stands and the door. Every section the page used to hold is
 * a row, and its prose and controls moved one level down, unchanged in
 * substance: onto the page that already owned it (the profile, the kind of
 * business, the products, the price limits) or onto a screen of its own under
 * /app/business (`renderBusinessScreen`). Nothing was flattened to save a tap:
 * How you sell is a menu of its own, and who may be messaged is a level under
 * where customers reach you.
 *
 * TWO DOORS, ONE DATA — the business's facts are edited on ONE screen
 * (`BUSINESS_FACTS_PATH`) and its products on ONE list (`BUSINESS_PRODUCTS_PATH`).
 * The assistant's page links to these same addresses for what it can talk
 * about; neither page keeps a second copy of either.
 */
export const BUSINESS_FACTS_PATH = '/app/settings/business/profile';

/**
 * The profile is done once it holds what setting up asks of it (a name, a
 * description, a location and a way to be reached — db/setup.ts). One answer,
 * read by My business's row and by the assistant's "can talk about" row
 * (w4-business-assistant-31), so the two rows for it say one thing.
 */
export const profileFinished = (p: Pick<BusinessProfile, 'name' | 'description' | 'location' | 'contactEmail' | 'contactPhone'>): boolean =>
  p.name.trim() !== '' && Boolean(p.description) && Boolean(p.location) && Boolean(p.contactEmail || p.contactPhone);
export const BUSINESS_PRODUCTS_PATH = '/app/products';

export type BusinessScreen = 'channels' | 'allowlist' | 'ready' | 'promises' | 'how';
export const BUSINESS_SCREEN_PATH: Readonly<Record<BusinessScreen, string>> = {
  channels: '/app/settings/channels', allowlist: '/app/settings/channels/whatsapp/test-numbers', ready: '/app/assistant/go-live',
  promises: '/app/assistant/promises', how: '/app/assistant/selling',
};

/**
 * M20.5 — where each kind of gap is actually closed. A finding that cannot be
 * acted on is a complaint, so every one of these points at a real screen.
 */
const FINDING_FIX: Record<FindingReason, string> = {
  no_price: '/app/products',
  no_price_at_moq: '/app/products',
  floor_above_price: '/app/products',
  nothing_taught: '/app/assistant/knowledge',
  answer_withheld: '/app/assistant/knowledge',
  claim_not_authorised: '/app/assistant/promises#certs',
};

/** Phase 9 — the door's words for each kind of gap: what the owner does there. */
const FINDING_DOOR: Record<FindingReason, MessageKey> = {
  no_price: 'factory.rehearsal.fix.prices',
  no_price_at_moq: 'factory.rehearsal.fix.prices',
  floor_above_price: 'factory.rehearsal.fix.prices',
  nothing_taught: 'factory.rehearsal.fix.teach',
  answer_withheld: 'factory.rehearsal.fix.teach',
  claim_not_authorised: 'factory.rehearsal.fix.claims',
};

/**
 * Phase 9 — a list of product names that never breaks inside a name or starts
 * a line with its separator: each name and the "·" after it are one unit, and
 * a line breaks only between units. In Arabic each Latin name stays whole
 * where it falls in the right-to-left line (V1-386), instead of its halves
 * landing at the two ends of two lines.
 */
const nameList = (names: readonly string[], more = false): string =>
  names.map((n, i) => `<span class="fitem"><bdi>${esc(n)}</bdi>${i < names.length - 1 ? ' ·' : more ? ' …' : ''}</span>`).join(' ');

/**
 * The rehearsal, in the owner's words. It leads with the LIST, never a tally:
 * "three findings" is a grade, "she cannot quote the canvas tote" is a task.
 * An empty list says exactly what was checked and nothing more — a factory that
 * has taught her nothing still gets findings, so silence here is earned.
 */
function rehearsalBlock(
  r: RehearsalReport, locale: Locale, name: string, namesZh: Readonly<Record<string, string>> = {},
  asked: FactoryView['products']['asked'] = undefined,
): string {
  if (r.productsChecked === 0) return '';
  // Phase 9 — under a list of gaps, "Checked all 12 of your products" told the
  // owner nothing; it is said where it qualifies something: beside "nothing
  // missing", or when only some of the products were checked.
  const scope = r.productsTotal > r.productsChecked
    ? t(locale, 'factory.rehearsal.scopeSome', { n: r.productsChecked, total: r.productsTotal })
    : r.findings.length === 0 ? t(locale, 'factory.rehearsal.scopeAll', { n: r.productsChecked }) : null;
  const shownName = (n: string) => productName(locale, { name: n, nameZh: namesZh[n] ?? null }) ?? n;

  // Grouped by reason, not one line per product. A new factory has the same gap
  // on every product it sells; twelve identical sentences read as an indictment,
  // while one sentence over twelve names reads as a job to do. The names are all
  // there either way — the grouping changes the tone, not the information.
  const groups = new Map<FindingReason, string[]>();
  for (const f of r.findings) {
    const names = groups.get(f.reason);
    if (names) { if (f.productName) names.push(f.productName); }
    else groups.set(f.reason, f.productName ? [f.productName] : []);
  }

  const body = groups.size === 0
    ? `<p class="fok">${esc(t(locale, 'factory.rehearsal.none', { name }))}</p>`
    // Phase 9 — the sentence is text, not an underlined link set larger than
    // the heading above it; the way to close the gap is its own door.
    : [...groups].map(([reason, names]) => reason === 'nothing_taught' && asked && names.length > 0
      ? onlyPriced(names, locale, asked, shownName)
      : `<div class="fgap">
        <p class="fgap-s">${esc(t(locale, `factory.rehearsal.${reason}` as MessageKey, { name }))}</p>
        ${names.length ? `<p class="fnames">${nameList(names.map(shownName))}</p>` : ''}
        ${deeper(FINDING_FIX[reason], t(locale, FINDING_DOOR[reason], { name }))}
      </div>`).join('');

  return `<h2 class="sub3" id="rehearsal">${esc(t(locale, 'factory.rehearsal.title', { name }))}</h2>
    <p class="fdesc">${esc(t(locale, 'factory.rehearsal.lede', { name }))}</p>
    <div class="rehear">${body}</div>
    ${scope ? `<p class="fdesc muted">${esc(scope)}</p>` : ''}`;
}

/**
 * Jury fix D17 (SELLER-39) — the products the assistant knows only the price of, as ONE line: how many, then the
 * three most asked about, each a door to what the assistant knows about it. A shop with 200 products got a wall of
 * names. With nobody having asked yet, it says "start with these" rather than claim they are the most asked about.
 */
function onlyPriced(
  names: readonly string[], locale: Locale,
  asked: NonNullable<FactoryView['products']['asked']>, shownName: (n: string) => string,
): string {
  const known = names.flatMap((n) => (asked[n] ? [{ name: n, ...asked[n]! }] : []));
  const first = [...known].sort((a, b) => b.conversations - a.conversations || a.name.localeCompare(b.name)).slice(0, 3);
  const lead = names.length <= 3 ? 'goLive.d17.teachThem' : first.some((p) => p.conversations > 0) ? 'goLive.d17.teachFirst' : 'goLive.d17.teachAny';
  return `<div class="fgap fgap-d17">
        <p class="fgap-s">${esc(tn(locale, 'goLive.d17.onlyPrice', names.length))} ${esc(t(locale, lead as MessageKey))}</p>
        <ul class="d17-first">${first.map((p) => `<li><a class="deeper" href="/app/assistant/knowledge/products/${encodeURIComponent(p.id)}"><bdi>${esc(shownName(p.name))}</bdi>${GO}</a></li>`).join('')}</ul>
      </div>`;
}

/** Phase 9 — a count's noun in the form its language gives that count ("12 منتجًا", "1 product"). */
const countNoun = (locale: Locale, base: string, n: number): string =>
  t(locale, `${base}.${new Intl.PluralRules(locale).select(n)}` as MessageKey);

/** "12 products" / "12个产品" / "١٢ منتجًا" — the count and its noun, as the language joins them. */
const productCount = (locale: Locale, n: number): string =>
  `${show.count(locale, n)}${locale === 'zh' ? '' : ' '}${countNoun(locale, 'factory.sell.items', n)}`;

/** A list of short values on one line ("WhatsApp · Instagram"), the same separator in every language. */
const inLine = (xs: readonly string[]): string => xs.join(' · ');

/**
 * Where WhatsApp and every other channel stand, read once for the menu, the
 * channels screen and going live — so the three can never disagree.
 */
function standing(f: FactoryView) {
  const r = f.readiness;
  const lc = r.lifecycle;
  const others = f.connection.others ?? [];
  const used = f.connection.channelsUsed ?? [];
  // 0070 — while stopped, no line may say the assistant is answering anyone.
  const stoppedAt = r.assistantStop?.stoppedAt ?? null;
  // 0071 — ops paused sending: the same lines are untrue, for another reason.
  const held = stoppedAt !== null || r.opsSilenced === true;
  const liveElsewhere = others.filter((o) => o.state === 'connected');
  // w4-whole-11 — WhatsApp connected by the one definition (`connectedChannels`),
  // whatever this installation's provider says; absent, by the lifecycle.
  const waWired = f.connection.connected?.whatsapp ?? (lc === 'active' || lc === 'ready');
  // …and nothing connected anywhere, by the same definition.
  const nothingConnected = f.connection.connected ? !anyConnected(f.connection.connected) : !waWired && liveElsewhere.length === 0;
  // M20.4 (F-06) / Phase 4b (CC-11) — the list of who may be messaged is
  // WhatsApp's alone (the pilot number's activation reads it): it appears only
  // under a WhatsApp that is, or was, connected — or that already holds numbers.
  const showAllowlist = lc !== 'not_connected' || r.recipients.length > 0;
  const waRelevant = r.live || lc !== 'not_connected' || waWired || r.recipients.length > 0 || used.includes('whatsapp');
  // In the order she named them at sign-up; the rest after, in the page's own order.
  const rank = (k: string, i: number): number => { const u = used.indexOf(k); return u === -1 ? used.length + i : u; };
  return { r, lc, others, used, stoppedAt, held, liveElsewhere, showAllowlist, waRelevant, rank, waWired, nothingConnected };
}

/* ── the menu ─────────────────────────────────────────────────────────────── */

export function renderFactory(
  f: FactoryView, locale: Locale, flash: Flash | null = null, viewer: Viewer = OWNER_VIEW,
): string {
  const name = assistantName(locale);
  const p = f.profile;
  const m = f.menu ?? null;
  const s = standing(f);

  // A new business gets ONE next step. A finished one gets nothing at all —
  // setup disappears rather than turning into a permanent checklist.
  // Phase 9 (w4-business-assistant-03) — never a second door to a row of this
  // menu (the profile, the products, where customers reach you): only the
  // steps no row here opens (the name, the first reply).
  const ROW_STEPS: readonly string[] = ['profile', 'products', 'channels'];
  const next = f.nextStep && !ROW_STEPS.includes(f.nextStep)
    ? deeper(STEP_LINK[f.nextStep], t(locale, `factory.next.${f.nextStep}` as MessageKey, { name }), 'next')
    : '';

  // The profile: done once it holds what setting up asks of it (a description,
  // a location and a way to be reached — db/setup.ts). The business's name is
  // the page's own header already; the row says where the profile stands.
  const unnamed = p.name.trim() === '';
  const unfinished = !profileFinished(p);
  const profile = menuRow({ href: BUSINESS_FACTS_PATH, icon: 'business', label: t(locale, 'settings.profile.title'),
    desc: unnamed ? t(locale, 'factory.about.empty', { name }) : null,
    value: t(locale, unfinished ? 'setup.state.toDo' : 'setup.state.done'), tone: unfinished ? undefined : 'ok' });

  // w4-whole-14 — the row is a short form of the page's own name ("What you do, your country and your website").
  const kind = menuRow({ href: '/app/settings/business', icon: 'kind', label: t(locale, 'business.row.kind'),
    value: m === null ? null : m.kind ? t(locale, `business.kind.${m.kind}` as MessageKey) : t(locale, 'setup.state.notAnswered') });

  // Where customers reach you: the channels answering, by name; a connection
  // that stopped waits for her; nothing connected waits for her too.
  const wa: ReachChannel['state'] = s.waWired ? 'connected' : s.lc === 'paused' ? 'attention' : 'not_connected';
  const all = [{ channel: 'whatsapp', state: wa }, ...s.others]
    .map((c, i) => ({ ...c, at: s.rank(c.channel, i) })).sort((a, b) => a.at - b.at);
  const answering = all.filter((c) => c.state === 'connected').map((c) => t(locale, `reach.channel.${c.channel}` as MessageKey));
  const needsHer = all.some((c) => c.state === 'attention');
  const reach = menuRow({ href: BUSINESS_SCREEN_PATH.channels, icon: 'reach', label: t(locale, 'factory.reach.title'),
    value: needsHer ? t(locale, 'connect.state.attention') : answering.length ? inLine(answering) : t(locale, 'setup.state.notConnected'),
    tone: needsHer ? 'warn' : answering.length ? 'ok' : undefined });

  // Going live: the same facts the screen's first line answers from.
  const r = s.r;
  const [liveKey, liveTone]: readonly [MessageKey, 'ok' | 'warn' | undefined] = s.held
    ? [r.opsSilenced ? 'business.live.paused' : 'business.live.stopped', 'warn']
    : r.live || s.liveElsewhere.length > 0 ? ['business.live.on', 'ok']
    : !s.waRelevant ? ['setup.state.notConnected', undefined]
    : r.canActivate ? ['business.live.ready', 'ok']
    : ['business.live.notYet', undefined];
  const live = menuRow({ href: BUSINESS_SCREEN_PATH.ready, icon: 'live', label: t(locale, 'business.row.live'),
    value: t(locale, liveKey), tone: liveTone });

  // What you sell: a count the owner can verify, and whether each can be quoted.
  const n = f.products.total;
  const products = menuRow({ href: BUSINESS_PRODUCTS_PATH, icon: 'products', label: t(locale, 'nav.products'),
    desc: n === 0 ? t(locale, 'factory.sell.empty', { name })
      : f.products.needPrice > 0 ? t(locale, 'factory.sell.needPrice', { n: f.products.needPrice, name })
      : t(locale, 'factory.sell.allPriced', { name }),
    value: n === 0 ? t(locale, 'business.value.noneYet') : productCount(locale, n) });

  // M29 — what she may never go below. Counts of real rows: how many priced
  // products still have no limit she stated. Never a score. G9a — the page is
  // the owner's: a sales assistant reads where it stands, with no door to a refusal.
  const pr = f.prices;
  const noLimits = pr.businessDefault === null && (pr.shopPct ?? null) === null && pr.products.every((x) => x.own === null);
  const prices = menuRow({ href: viewer.isOwner ? '/app/assistant/prices' : null, icon: 'prices', label: t(locale, 'factory.prices.title'),
    desc: noLimits ? t(locale, 'factory.prices.none', { name }) : null,
    value: noLimits ? t(locale, 'setup.value.notSetUp') : pr.unanswered > 0 ? tn(locale, 'business.value.withoutLimit', pr.unanswered) : t(locale, 'business.value.allSet'),
    tone: noLimits || pr.unanswered > 0 ? undefined : 'ok' });

  // What she promises: the certificates and claims by their names.
  const certs = f.promises.certs.map((c) => claimName(locale, c));
  const promises = menuRow({ href: BUSINESS_SCREEN_PATH.promises, icon: 'promise', label: t(locale, 'factory.promise.title'),
    value: certs.length ? inLine(certs) : t(locale, 'business.value.noneConfirmed') });

  // How you sell: where the questions stand (the owner's — rule 11).
  const hs = m?.howYouSell ?? null;
  const how = menuRow({ href: BUSINESS_SCREEN_PATH.how, icon: 'sell', label: t(locale, 'factory.sellhow.title'),
    // D1 (jury fix) — a state in words; the one count is Getting started's.
    value: hs ? t(locale, hs.answered >= hs.total ? 'setup.state.done' : 'setup.state.toDo') : null,
    tone: hs && hs.answered >= hs.total ? 'ok' : undefined });

  return `<h1 class="page">${esc(t(locale, 'nav.factory'))}</h1>
    ${flashBanner(flash)}
    <p class="lede">${esc(t(locale, 'factory.lede', { name }))}</p>
    ${next}
    ${menuGroup('business', t(locale, 'business.group.main'), [profile, kind, reach, live])}
    ${menuGroup('selling', t(locale, 'factory.sell.title'), [products, prices, promises, how])}`;
}

/* ── the screens a level down ─────────────────────────────────────────────── */

/** Each screen starts with the way back to the menu it was opened from, then its name. */
const head = (locale: Locale, title: string, flash: Flash | null, to: { href: string; label: string } | null = null): string =>
  `${back(to?.href ?? '/app/business', to?.label ?? t(locale, 'nav.factory'))}
    <h1 class="page">${esc(title)}</h1>
    ${flashBanner(flash)}`;

export function renderBusinessScreen(
  screen: BusinessScreen, f: FactoryView, locale: Locale, flash: Flash | null = null, viewer: Viewer = OWNER_VIEW,
  /** KS6 — the operator's approval before the first connection, already rendered: first on the channels' home. */
  extras: { readonly approvalHtml?: string; readonly technicalHtml?: string; /** The switchboard — where each selling and bookkeeping tool stands (app.ts reads them). */ readonly tools?: BoardTools; /** Jury fix S4 — where Nomi stands with Meta, for Instagram's and Messenger's places on the board. */ readonly metaReview?: MetaReview | null; /** Rule 104 — Words to avoid, a section of Promises and words, already rendered (settings.ts `forbiddenSection`). */ readonly wordsHtml?: string; /** Jury fix D16 — returns and delivery, answered here (howYouSell.ts `renderPromiseForms`). */ readonly promisesHtml?: string; /** Jury fix D7 — the business's kind, and whether the owner said it has no certifications. */ readonly certs?: { readonly kind: string | null; readonly reviewed: boolean }; /** Jury fix D3 — Go live's list and what waits on others. */ readonly goLive?: GoLiveExtras } = {},
): string {
  switch (screen) {
    case 'channels': return channelsScreen(f, locale, flash, viewer, extras.approvalHtml ?? '', extras.technicalHtml ?? '', extras.tools ?? null, extras.metaReview ?? null);
    case 'allowlist': return allowlistScreen(f, locale, flash, viewer);
    case 'ready': return readyScreen(f, locale, flash, viewer, extras.goLive);
    case 'promises': return promisesScreen(f, locale, flash, viewer, extras.wordsHtml ?? '', extras.promisesHtml ?? '', extras.certs);
    case 'how': return howScreen(f, locale, flash, viewer);
  }
}

/**
 * Where customers reach you — the ONE home of the channels (phase 7), a menu
 * since phase 9 (w4-business-assistant-05, -07; w4-whole-15): a row for each
 * place a customer can write, in the order she named them at sign-up, each
 * with where it stands — connected by the one definition every page reads
 * (`connectedChannels`, w4-whole-11) — and the door to that channel's own
 * screen; under WhatsApp, who may be messaged; the number her alerts use;
 * and what is not available yet. The approval the first connection waits for
 * comes first, because every Connect waits on it.
 */
function channelsScreen(f: FactoryView, locale: Locale, flash: Flash | null, viewer: Viewer, approvalHtml: string, technicalHtml: string, tools: BoardTools | null, metaReview: MetaReview | null): string {
  const name = assistantName(locale);
  const s = standing(f);
  // The switchboard (the owner, 2026-12-01) — each place a customer writes is its own mark on the board, with where
  // its connection stands in one or two words; the steps and the rest are on the page the mark opens. All read from
  // what is on record here: a place this installation does not offer is "not set up here yet", never a failure.
  const pilotOn = f.readiness.pilotMode ?? true;
  // Jury fix S4 (SELLER-18, DESIGN-38) — one status word per place ("Connected", "Not connected", "Waiting for
  // Meta"). Rule 170 (the owner, 2026-12-12): the board only shows which places are connected; no reason line under
  // the word (each place's own page says what to do). A place this installation cannot connect is not drawn: it is
  // named once under the board, "Coming soon".
  const connectedWord = t(locale, 'connect.state.connected'), notWord = t(locale, 'connect.state.notConnected');
  const waAgain = !s.waWired && s.lc === 'paused';
  // Only use the masked channel identity, never the owner's private alert number.
  const number = f.connection.channel.displayId;
  const whatsapp: BoardNode = { id: 'whatsapp', label: t(locale, 'reach.channel.whatsapp'), logo: 'whatsapp', href: channelScreenHref('whatsapp'),
    ...(viewer.isOwner && s.waWired && number && /^\+\d{4}\*{4}\d{4}$/.test(number) ? { account: number } : {}),
    connected: s.waWired,
    state: s.waWired ? (s.held ? 'attention' : 'on') : waAgain ? 'attention' : 'off',
    stateText: s.waWired ? connectedWord : notWord };
  // Instagram and Messenger: where Nomi stands with Meta decides who can write to a connected Page (STRAT-5).
  const review = metaReview;
  const soon: string[] = [];
  const place = (id: string, label: string, mark: Pick<BoardNode, 'logo' | 'glyph'>, screen: ChannelScreen, o: ReachChannel | undefined, connectable = false, meta = false): BoardNode | null => {
    // Rule 104 (the owner's condition 3), jury fix S4 — a channel this installation cannot connect opens nothing,
    // and is not a tile: it is "Coming soon", named once under the board.
    if (!o && !connectable) { soon.push(label); return null; }
    if (!o) return { id, label, ...mark, href: channelScreenHref(screen), state: 'off', stateText: notWord };
    const base = { id, label, ...mark, href: channelScreenHref(screen), connected: o.state === 'connected',
      ...(o.state === 'connected' && o.as && viewer.isOwner ? { account: o.as } : {}) };
    if (o.state === 'attention') return { ...base, state: 'attention', stateText: notWord };
    if (o.state !== 'connected') return { ...base, state: 'off', stateText: notWord };
    if (s.held) return { ...base, state: 'attention', stateText: connectedWord };
    if (meta && review?.state === 'reviewing') return { ...base, state: 'attention', stateText: t(locale, 'chs.waitingMeta') };
    if (meta && review?.state === 'not_submitted') return { ...base, state: 'attention', stateText: connectedWord };
    return { ...base, state: 'on', stateText: connectedWord };
  };
  const other = (ch: ReachChannel['channel']): ReachChannel | undefined => s.others.find((o) => o.channel === ch);
  const label = (ch: string): string => t(locale, `reach.channel.${ch}` as MessageKey);
  // Instagram and Messenger: one Facebook Page connects both, so two marks and one page.
  const inbound = [
    { at: s.rank('whatsapp', 0), node: whatsapp },
    { at: s.rank('instagram', 1), node: place('instagram', label('instagram'), { logo: 'instagram' }, 'meta', other('instagram'), false, true) },
    { at: s.rank('messenger', 2), node: place('messenger', label('messenger'), { logo: 'messenger' }, 'meta', other('messenger'), false, true) },
    { at: s.rank('tiktok', 3), node: place('tiktok', label('tiktok'), { logo: 'tiktok' }, 'tiktok', other('tiktok'), tiktokConnectable()) },
    // Rule 201 — the shop's own chat on TikTok Shop, beside the account's direct messages.
    { at: s.rank('tiktok_shop', 3.5), node: place('tiktok_shop', label('tiktok_shop'), { logo: 'tiktok' }, 'tiktok_shop', other('tiktok_shop'), tiktokShopConnectable()) },
    { at: s.rank('telegram', 4), node: place('telegram', label('telegram'), { logo: 'telegram' }, 'telegram', other('telegram'), telegramConnectable()) },
    { at: s.rank('email', 5), node: place('email', label('email'), { glyph: 'letter' }, 'email', other('email')) },
    { at: s.rank('web_chat', 6), node: place('web_chat', label('web_chat'), { glyph: 'chat-round-dots' }, 'chat', other('web_chat'), webChatConnectable()) },
  ].sort((a, b) => a.at - b.at).flatMap((b) => b.node ? [b.node] : []);
  const board = renderSwitchboard({ inHead: t(locale, 'board.in'), outHead: t(locale, 'board.out'), inbound, outbound: toolNodes(tools, locale, viewer) });

  // WA (0120) — once WhatsApp is live, who may get a reply: the list only
  // (pilot mode, how going live always starts), or every customer who writes.
  const listed = f.readiness.recipients.length;
  const allowlist = !s.showAllowlist ? '' : menuGroup('whatsapp', t(locale, 'reach.channel.whatsapp'), [menuRow({
    href: BUSINESS_SCREEN_PATH.allowlist, label: t(locale, 'allowlist.title', { name }),
    value: s.lc === 'active' && !pilotOn ? t(locale, 'business.value.everyone')
      : listed === 0 ? t(locale, 'business.value.nobody') : tn(locale, 'business.value.numbers', listed) })]);

  // The number her alerts use, as it stands (w4-business-assistant-06: where
  // each alert goes is Notifications', so nothing here says "you are alerted on").
  const alerts = menuGroup('alerts', null, [menuRow({ href: channelScreenHref('alerts'), icon: 'alerts', label: channelScreenTitle(locale, 'alerts'),
    value: f.connection.ownerPhone ?? t(locale, 'setup.value.notSetUp') })]);

  // Rule 104 — the template: the title is the menu's label, one line under it, then ONE table of every channel.
  // Technical details (read-only, the installation's own workspace) are the page's last section, folded.
  return `${pageHead(t(locale, 'side.channelsAll'), t(locale, 'set.channels.lede'))}
    ${flashBanner(flash)}
    ${approvalHtml}
    ${board}
    ${allowlist}
    ${alerts}
    ${channelsFoot(locale, soon)}
    ${technicalHtml}`;
}

/**
 * Who may be messaged on WhatsApp (M20.4, F-06), and — once WhatsApp is live —
 * whether only they get replies (WA, 0120). It reuses pilot_allowlist and the
 * existing add/archive services: no second store, no permission system.
 */
function allowlistScreen(f: FactoryView, locale: Locale, flash: Flash | null, viewer: Viewer): string {
  const name = assistantName(locale);
  const lc = f.readiness.lifecycle;
  const list = f.readiness.recipients.length === 0
    ? `<p class="fempty">${emojiMark('empty.numbers')}${esc(t(locale, 'allowlist.none', { name }))}</p>`
    : `<ul class="fsteps">${f.readiness.recipients.map((r) => `
        <li class="done">${shape('ok')} <bdi>${esc(r.label ?? r.phone)}</bdi>${r.label ? ` <span class="muted"><bdi>${esc(r.phone)}</bdi></span>` : ''}
          ${viewer.isOwner ? `<form method="post" action="/app/business/allowlist/remove" class="inline rm">
            <input type="hidden" name="phone" value="${esc(r.phone)}" />
            <button class="btn ghost" type="submit"
                    onclick="return confirm(this.dataset.confirm)"
                    data-confirm="${esc(t(locale, 'allowlist.remove.confirm', { who: r.label ?? r.phone, name }))}"
            >${esc(t(locale, 'allowlist.remove'))}</button>
          </form>` : ''}</li>`).join('')}</ul>`;
  const add = !viewer.isOwner ? `<p class="fdesc muted">${esc(t(locale, 'staff.ownerDecides'))}</p>` : `<form method="post" action="/app/business/allowlist/add" class="alform">
      <label class="fld"><span class="muted">${esc(t(locale, 'allowlist.phone'))}</span>
        <input name="phone" inputmode="tel" placeholder="${esc(phonePlaceholder(locale, f.connection.country))}" required /></label>
      <label class="fld"><span class="muted">${esc(t(locale, 'allowlist.label'))}</span>
        <input name="label" placeholder="${esc(t(locale, 'allowlist.label.ph'))}" /></label>
      <button class="btn send" type="submit">${esc(t(locale, 'verb.add'))}</button>
    </form>`;
  // D6 — the line under the list knows which of the three the number is in;
  // phase 7: the switch it speaks of is a screen away, so its door follows it.
  const nextLine = `<p class="fdesc">${esc(t(locale,
    lc === 'active' ? 'factory.reach.nextConnected' : lc === 'ready' ? 'factory.reach.nextReady' : 'factory.reach.nextNot', { name }))}</p>
    ${lc === 'ready' ? deeper(BUSINESS_SCREEN_PATH.ready, t(locale, 'business.row.live')) : ''}`;
  // Jury fix D3 (AGENT-9, SELLER-22) — "Answer every customer" lives on Go live now, beside Start and Stop; here,
  // where the list is, only who gets replies today and the door to the switch.
  const pilotOn = f.readiness.pilotMode ?? true;
  const pilot = lc !== 'active' ? '' : `
    <h2 class="sub3">${esc(t(locale, 'pilot.mode.title'))}</h2>
    <p class="fdesc">${esc(t(locale, pilotOn ? 'pilot.mode.on' : 'pilot.mode.off', { name }))}</p>
    ${deeper(`${BUSINESS_SCREEN_PATH.ready}#start`, t(locale, 'business.row.live'))}`;
  return `${head(locale, t(locale, 'allowlist.title', { name }), flash, { href: BUSINESS_SCREEN_PATH.channels, label: t(locale, 'factory.reach.title') })}
    <section class="fblock">
      <p class="fdesc fdesc-lead">${esc(t(locale, 'allowlist.note', { name }))}</p>
      ${list}
      ${add}
      ${nextLine}
      ${pilot}
    </section>`;
}

/** Jury fix D3 — what Go live is given besides the factory's facts: the one list, and what waits on someone else. */
export type GoLiveExtras = {
  /** The one readiness list, already drawn (`renderGoLiveList`). */
  readonly listHtml?: string;
  /** The list says nothing is left of the owner's. */
  readonly listComplete?: boolean;
  /** Meta has not yet approved this installation for Instagram and Messenger (`deps.metaReview`). */
  readonly metaReviewing?: boolean;
  /** Jury fix S4 (STRAT-5) — and Nomi has not asked Meta yet: the wait is Nomi's team's, not Meta's. */
  readonly metaNotAsked?: boolean;
  /** The operator has not yet approved this workspace's first connection (rule 73). */
  readonly approvalWaiting?: boolean;
  /** The installation's contact address (`LEGAL_CONTACT_EMAIL`): how to ask. Absent, no ask link is drawn. */
  readonly contact?: string | null;
};

/**
 * Where each of the owner's blockers is fixed: its own page, or the list on this page (D2, D3). The team's have none:
 * they are said under "Waiting on others", with who, when and how to ask.
 */
const BLOCKER_FIX: Readonly<Record<ActivationRefusal, string>> = {
  not_ready: '#list', schema_stale: '#waits', secrets_not_rotated: '#waits',
  no_channel: channelScreenHref('whatsapp'),
  no_allowlist: '/app/settings/channels/whatsapp/test-numbers',
};

/** The activation refusals that are not the owner's to fix: Nomi's team's (D3). */
const TEAM_BLOCKERS: ReadonlySet<ActivationRefusal> = new Set(['secrets_not_rotated', 'schema_stale']);

/**
 * Jury fix D3 (SELLER-3, SELLER-22, SELLER-M1, AGENT-9, AGENT-31) — GO LIVE, one page: the one list of what is left,
 * one "Start answering customers" with Stop just below it, "Answer every customer" (moved here from the test numbers'
 * page), where each channel stands, and each wait that is not the owner's with who it waits on, when it usually ends
 * and a way to ask. Nothing here decides anything new: every switch posts to the route it always did.
 */
function readyScreen(f: FactoryView, locale: Locale, flash: Flash | null, viewer: Viewer, x: GoLiveExtras = {}): string {
  const name = assistantName(locale);
  const s = standing(f);
  const r = s.r;
  const blocked = messagingOff() || workspaceFrozen() || !!r.opsSilenced;
  const mode = sendingNow();
  const recipientList = r.recipients.length
    ? `<ul class="fsteps">${r.recipients.slice(0, 8).map((x) =>
        `<li class="done">${shape('ok')} <bdi>${esc(x.label ?? x.phone)}</bdi>${x.label ? ` <span class="muted">${esc(x.phone)}</span>` : ''}</li>`).join('')}
       </ul>${r.recipients.length > 8 ? `<p class="fdesc">${esc(t(locale, 'activation.recipients.more', { n: r.recipients.length - 8 }))}</p>` : ''}`
    : '';

  // M20.3 — the decision itself. Confirmed, because it is the moment a real
  // buyer can first be reached; and reversible, because the stop control is
  // never further away than the start one was.
  // G9a — turning messaging on or off is hers: staff see the state, not the switch.
  const confirmBtn = (action: string, cls: string, label: string, question: string) => !viewer.isOwner
    ? `<p class="fdesc muted">${esc(t(locale, 'staff.ownerDecides'))}</p>`
    : `<form method="post" action="/app/business/${action}" class="inline">
      <button class="btn ${cls}" type="submit"
              onclick="return confirm(this.dataset.confirm)"
              data-confirm="${esc(question)}">${esc(label)}</button>
    </form>`;

  // w4-whole-11 — connected by the one definition, but this installation carries no WhatsApp message: Nomi's team's.
  const wiredOnly = r.blockers.includes('no_channel') && f.connection.connected?.whatsapp === true;
  const teamWaits = r.blockers.filter((b) => TEAM_BLOCKERS.has(b));
  const listDone = x.listComplete ?? !r.blockers.includes('not_ready');
  // What the one list already holds (getting ready) is said once, as the list; the rest each by its door.
  const ownerBlockers = r.blockers.filter((b) => !TEAM_BLOCKERS.has(b) && !(b === 'no_channel' && wiredOnly)
    && !(x.listHtml && b === 'not_ready'));
  const listLeft = !!x.listHtml && (!listDone || r.blockers.includes('not_ready'));

  // ── Start (D3): ONE large act, whichever is next. Stop is just below it. ──
  const pilotOn = r.pilotMode ?? true;
  const startBody = s.stoppedAt || !s.waRelevant ? ''
    : blocked && (r.live || r.canActivate) ? `<p class="fdesc">${esc(t(locale, 'launch.blocked'))}</p>`
    : r.live
      ? pilotOn
        ? `<p class="fdesc">${esc(t(locale, 'pilot.mode.on', { name }))}</p>
           ${!viewer.isOwner ? `<p class="fdesc muted">${esc(t(locale, 'staff.ownerDecides'))}</p>`
             : `<form method="post" action="/app/business/pilot/end" class="inline"><button class="btn send" type="submit"
                 onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'pilot.mode.endConfirm', { name }))}">${esc(t(locale, 'pilot.mode.end'))}</button></form>`}`
        : `<p class="fdesc">${esc(t(locale, 'pilot.mode.off', { name }))}</p>
           ${viewer.isOwner ? `<form method="post" action="/app/business/pilot/resume" class="inline"><button class="btn" type="submit">${esc(t(locale, 'pilot.mode.resume'))}</button></form>` : ''}`
      : r.canActivate
        ? `<p class="fok">${esc(t(locale, 'activation.can', { name }))}</p>
           <div class="facts">${confirmBtn('activate', 'send', t(locale, 'goLive.start'), t(locale, 'activation.action.confirm', { name }))}</div>
           <p class="fdesc">${esc(t(locale, 'goLive.start.listFirst', { name }))}</p>
           ${recipientList ? `<p class="fdesc fdesc-lead">${esc(t(locale, 'activation.recipients.title', { name }))}</p>${recipientList}` : ''}
           <p class="fnever">${esc(t(locale, 'activation.stillDrafts', { name }))}</p>`
        // Not yet: the act is shown, switched off, with its reasons beside it — never hidden four levels down. Each
        // reason of the owner's opens where it is done; what waits on someone else is said under "Waiting on others".
        : `<div class="facts"><button class="btn" type="button" disabled aria-describedby="start-why">${esc(t(locale, 'goLive.start'))}</button></div>
           <div id="start-why">${ownerBlockers.length || listLeft
             ? `<p class="fdesc">${esc(t(locale, 'activation.cannot', { name }))}</p><ul class="fsteps">${listLeft
                 ? `<li>${shape('waiting')} <a class="blink" href="#list">${esc(t(locale, 'goLive.start.why.list'))}</a></li>` : ''}${ownerBlockers.map((b) =>
                 `<li>${shape('waiting')} <a class="blink" href="${BLOCKER_FIX[b]}">${esc(t(locale, `activation.blocker.${b}` as MessageKey, { name }))}</a></li>`).join('')}</ul>`
             : `<p class="fdesc">${esc(t(locale, 'goLive.start.why.waiting', { name }))}</p>`}</div>`;
  const startBlock = startBody
    ? `<h2 class="sub3" data-golive="start" id="start">${esc(t(locale, 'reach.channel.whatsapp'))} · ${esc(t(locale, 'goLive.start.title'))}</h2>${startBody}` : '';

  // 0070 — the owner's Stop, on EVERY channel: the one switch that binds all of them, WhatsApp included. Just below Start.
  const who = (id: string | null) => actorName(id, f.people ?? [], viewer, {
    you: t(locale, 'takeover.actor.you'), owner: t(locale, 'people.held.owner'), gone: t(locale, 'people.held.gone'),
  });
  const everyBody = s.stoppedAt
    ? `<p class="fwarn">${esc(t(locale, 'assistant.stop.stopped', { name }))}</p>
       <p class="fdesc">${esc(t(locale, 'assistant.stop.since', { when: show.date(locale, s.stoppedAt), who: who(r.assistantStop?.stoppedBy ?? null) }))}</p>
       <div class="doors">${deeper('/app/inbox?filter=pending', t(locale, 'assistant.stop.needsYou'))}</div>
       <div class="facts">${confirmBtn('start-assistant', 'send',
          t(locale, 'assistant.stop.action.start', { name }),
          t(locale, 'assistant.stop.action.startConfirm', { name }))}</div>
       <p class="fdesc">${esc(t(locale, 'assistant.stop.startNote', { name }))}</p>`
    : `${blocked ? '' : `<p class="fdesc">${esc(t(locale, 'assistant.stop.running', { name }))}</p>`}
       <div class="facts">${confirmBtn('stop-assistant', 'danger',
          t(locale, 'assistant.stop.action.stop', { name }),
          t(locale, 'assistant.stop.action.stopConfirm', { name }))}</div>`;
  // 0071 — ops paused sending: said here, above the owner's own switch, which still works and is still hers.
  const silencedNote = r.opsSilenced
    ? `<p class="fwarn" data-golive="silenced">${esc(t(locale, 'assistant.silenced.note', { name }))}</p>` : '';
  const everyBlock = s.held || s.waRelevant || s.liveElsewhere.length > 0
    ? `<h2 class="sub3" data-golive="every" id="stop">${esc(t(locale, s.stoppedAt ? 'assistant.stop.action.start' : 'assistant.stop.title', { name }))}</h2>${silencedNote}${everyBody}` : '';

  // ── Where each channel stands (AGENT-31): WhatsApp, and every other place that is connected. ──
  const elsewhereNames = s.liveElsewhere.length === 0 ? '' : new Intl.ListFormat(locale, { type: 'conjunction' })
    .format(s.liveElsewhere.map((o) => t(locale, `reach.channel.${o.channel}` as MessageKey)));
  const whatsappBody = r.live
    ? `${s.held || blocked ? '' : `<p class="fdesc">${esc(t(locale, 'factory.ready.live', { name }))}</p>`}
       ${r.activatedAt ? `<p class="fdesc">${esc(t(locale, 'activation.live.since', {
          when: show.date(locale, r.activatedAt),
          // G9b — a name, or "you" for the reader; never the id in the column.
          who: who(r.activatedBy) }))}</p>` : ''}
       ${recipientList && pilotOn ? `<p class="fdesc fdesc-lead">${esc(t(locale, 'activation.recipients.title', { name }))}</p>${recipientList}` : ''}
       <p class="fnever"><strong>${esc(t(locale, 'activation.action.deactivate'))}</strong> · ${esc(t(locale, 'activation.stop.what'))}</p>
       ${elsewhereNames && !s.held && !blocked ? `<p class="fdesc">${esc(t(locale, 'golive.whatsappOnly', { channels: elsewhereNames }))}</p>` : ''}
       <div class="facts">${confirmBtn('deactivate', s.stoppedAt ? '' : 'danger',
          t(locale, 'activation.action.deactivate'),
          t(locale, 'activation.action.deactivateConfirm', { name }))}</div>`
    : `<p class="fdesc">${esc(t(locale, wiredOnly ? 'goLive.wa.waiting' : !blocked && !s.held && r.canActivate ? 'goLive.wa.ready' : 'goLive.wa.notYet', { name }))}</p>`;
  const elsewhereBody = s.liveElsewhere.length === 0 || s.held ? '' : `
       <p class="fok">${esc(t(locale, 'golive.other.live', { channels: elsewhereNames, name }))}</p>
       <p class="fdesc fdesc-lead">${esc(t(locale, 'golive.other.stopHow'))}</p>
       <div class="doors">${deeper(ASSISTANT_HOME, t(locale, 'golive.other.stopDrafts'))}${deeper(CHANNELS_HOME, t(locale, 'golive.other.stopDisconnect'))}</div>`;
  const channelsBody = (s.waRelevant
    ? `<h2 class="sub3" data-golive="whatsapp">${esc(t(locale, 'reach.channel.whatsapp'))}</h2>${whatsappBody}${elsewhereBody
        ? `<h2 class="sub3" data-golive="elsewhere">${esc(elsewhereNames)}</h2>${elsewhereBody}` : ''}`
    : `${elsewhereBody
        ? `<div data-golive="elsewhere">${elsewhereBody}</div>`
        : `${s.held ? `<p class="fdesc" data-golive="none">${esc(t(locale, 'golive.none', { name }))}</p>` : ''}
           ${deeper(BUSINESS_SCREEN_PATH.channels, t(locale, 'factory.reach.title'))}`}`);

  // ── What waits on someone else (SELLER-3, AGENT-31): who, when it usually ends, and a way to ask. ──
  const ask = (topic: string) => x.contact
    ? `<a class="blink" href="mailto:${esc(x.contact)}?subject=${encodeURIComponent(t(locale, 'goLive.ask.subject', { topic }))}">${esc(t(locale, 'goLive.ask'))}</a>`
    : '';
  // The owner (2026-12-02, Q-D3): Nomi's team gives no time; only Meta's own review keeps its usual length.
  const wait = (whoKey: MessageKey, what: string, whenKey: MessageKey | null = null) =>
    `<li>${shape('waiting')} <strong>${esc(t(locale, whoKey))}</strong> — ${esc(what)}<br>
       ${whenKey ? `<span class="muted">${esc(t(locale, whenKey))}</span> ` : ''}${ask(what)}</li>`;
  const waits = [
    ...(x.approvalWaiting ? [wait('goLive.wait.team', t(locale, 'goLive.wait.approval'))] : []),
    ...(wiredOnly ? [wait('goLive.wait.team', t(locale, 'goLive.wait.whatsapp'))] : []),
    ...teamWaits.map((b) => wait('goLive.wait.team', t(locale, b === 'schema_stale' ? 'goLive.wait.update' : 'goLive.wait.checks'))),
    ...(x.metaReviewing && [...s.used, ...s.liveElsewhere.map((o) => o.channel)].some((c) => c === 'instagram' || c === 'messenger')
      ? [x.metaNotAsked ? wait('goLive.wait.team', t(locale, 'chs.golive.notAsked'))
        : wait('goLive.wait.meta', t(locale, 'goLive.wait.metaReview'), 'goLive.wait.meta.when')] : []),
  ];
  const waitsBlock = waits.length
    ? `<h2 class="sub3" data-golive="waits" id="waits">${esc(t(locale, 'goLive.waits.title'))}</h2>
       <p class="fdesc">${esc(t(locale, 'goLive.waits.intro'))}</p><ul class="fsteps">${waits.join('')}</ul>` : '';

  // G3 — today's allowance, always visible: what is used, and when it renews.
  const a = r.allowance;
  // The text audit (2026-11-26, the owner's approval): no limit is no block; a limit, or a limit used up, is said as before.
  const allowanceBlock = a && a.pctUsed !== null ? `<h2 class="sub3" data-golive="allowance">${esc(t(locale, 'business.allowance.title'))}</h2>
       ${`<p class="${a.used ? 'fwarn' : 'fdesc'}">${esc(t(locale, 'business.allowance.used', { pct: Math.min(100, a.pctUsed), time: show.time(locale, a.renewsAt) }))}</p>
            ${a.used ? `<p class="fdesc">${esc(t(locale, 'business.allowance.waiting'))}</p>
            <div class="doors">${deeper('/app/inbox?filter=pending', t(locale, 'assistant.stop.needsYou'))}</div>` : ''}`}` : '';

  // M20.5 — appended AFTER the activation decision, never folded into it. These
  // are things the assistant cannot answer yet; none is a reason to stay off.
  const rehearsed = f.rehearsal ? rehearsalBlock(f.rehearsal, locale, name, f.products.namesZh, f.products.asked) : '';

  // Phase 9 — the heading asks a question; this line answers it. D1/D3 — no count of its own: the list says what is left.
  const answer = messagingOff() || workspaceFrozen()
    ? `<p class="fready">${todoMark()} ${esc(t(locale, messagingOff() ? 'ops.system.notLive' : 'launch.blocked'))}</p>
       ${messagingOff() ? `<p class="fdesc">${esc(t(locale, 'launch.help'))} ${ask(t(locale, 'business.row.live'))}</p>` : ''}
       ${!s.waRelevant && !s.liveElsewhere.length ? `<p class="fdesc">${esc(t(locale, 'factory.ready.answer.nothing', { name }))}</p>` : ''}`
    : s.stoppedAt && !r.opsSilenced && (r.live || s.liveElsewhere.length > 0)
    ? `<p class="fready">${esc(t(locale, 'factory.ready.answer.held', { name }))} ${esc(t(locale, 'launch.manual'))}</p>`
    : a?.used && !s.held
    ? `<p class="fready">${todoMark()} ${esc(t(locale, 'business.allowance.waiting'))}</p>`
    : s.held
    ? `<p class="fready">${todoMark()} ${esc(t(locale, 'factory.ready.answer.held', { name }))}</p>`
    : r.live || s.liveElsewhere.length > 0
      ? `<p class="fready">${esc(t(locale, 'factory.ready.answer.live', { name }))} ${sendingMarkHere(locale)}</p>`
      : !s.waRelevant
        ? `<p class="fready">${esc(t(locale, 'factory.ready.answer.nothing', { name }))}</p>`
        : r.canActivate
          ? `<p class="fready">${signalMark('ok')} ${esc(t(locale, 'factory.ready.answer.ready', { name }))}</p>`
          : `<p class="fready">${todoMark()} ${esc(t(locale, 'goLive.answer.notYet', { name }))}</p>`;

  // Connection, destination restrictions and the assistant's permissions are separate facts.
  const row = (channel: ReachChannel['channel'] | 'whatsapp', state: ReachChannel['state'], eligible: boolean): string => {
    const screen = channel === 'instagram' || channel === 'messenger' ? 'meta' : channel === 'web_chat' ? 'chat' : channel;
    const connection = t(locale, state === 'attention' ? 'connect.state.attention' : state === 'connected' ? 'connect.state.connected' : 'connect.state.notConnected');
    const restricted = channel === 'whatsapp' && pilotOn;
    const status = blocked || !eligible ? t(locale, 'launch.blocked')
      : restricted && !r.recipients.length ? t(locale, 'business.value.nobody')
      : (channel === 'instagram' || channel === 'messenger') && x.metaReviewing ? t(locale, 'chs.waitingMeta')
      : s.stoppedAt || a?.used ? t(locale, 'launch.manual')
      : mode ? sendingLabel(mode, locale) : '';
    const scope = channel === 'whatsapp' && r.live ? t(locale, restricted ? 'launch.limited' : 'launch.open') : '';
    return `<li>${deeper(channelScreenHref(screen), t(locale, `reach.channel.${channel}` as MessageKey))}
      <span class="muted">${esc([connection, scope, status].filter(Boolean).join(' · '))}</span></li>`;
  };
  const rows = [
    s.waRelevant ? row('whatsapp', s.waWired ? 'connected' : 'not_connected', s.waWired && r.live) : '',
    ...s.others.map(o => row(o.channel, o.state, o.state === 'connected')),
  ].join('');
  const summary = rows ? `<ul class="fsteps" data-channel-status>${rows}</ul>` : '';
  const stopLink = everyBlock ? deeper('#stop', t(locale, s.stoppedAt ? 'assistant.stop.action.start' : 'assistant.stop.title', { name })) : '';
  const list = x.listHtml ? `<section class="fblock" data-golive="list" id="list">${x.listHtml}</section>` : '';
  const controls = `<section class="fblock">${startBlock}${everyBlock}${channelsBody}${waitsBlock}${allowanceBlock}</section>`;
  // While the owner still has steps, the list leads (Start waits on it); once it is done, Start and Stop lead.
  return `<h1 class="page">${esc(t(locale, 'business.row.live'))}</h1>${flashBanner(flash)}
    ${answer}${stopLink}${summary}
    ${listDone ? controls + list : list + controls}
    ${rehearsed ? `<section class="fblock">${rehearsed}</section>` : ''}`;
}

/**
 * What she promises customers — the claims guard's OWN allowlist in her words,
 * and the price rules it enforces. Everything not listed is refused; that rule
 * is stated, never implied.
 *
 * The warmth run, phase 9 (w4-products-knowledge-02) — the ONE place the
 * certifications are switched on and off (`certRows`, the knowledge page's
 * rows moved here whole): "anything not turned on here" is now true of the page
 * that says it. What may be promised about returns, delivery and what is sold
 * is answered in How you sell, and the page says so with its door.
 */
function promisesScreen(f: FactoryView, locale: Locale, flash: Flash | null, viewer: Viewer = OWNER_VIEW, wordsHtml = '', promisesHtml = '',
  certs: { readonly kind: string | null; readonly reviewed: boolean } = { kind: null, reviewed: false }): string {
  const name = assistantName(locale);
  // Only what the guard actually enforces, and only in the shape the owner's
  // own data takes: one floor, or a range across her products.
  const lo = f.promises.floorLow;
  const hi = f.promises.floorHigh;
  const ceil = f.promises.ceilingPct;
  const ask = f.promises.askPct ?? null;
  // Phase 9 — nothing comes off a price unless she wrote a discount (the price
  // page says the same); with none, the ceiling and ask line limit nothing.
  const noDiscount = f.prices.volume.length === 0;
  // The floor, the ceiling and the ask line are the owner's, like the price page they come from (G9a: the floor is
  // what a customer must never learn): a member of staff is not shown them (the IDOR audit, 2026-10-08).
  const priceRules = !viewer.isOwner ? [] : [
    lo !== null && hi !== null
      ? (lo.amount === hi.amount && lo.currency === hi.currency
        ? t(locale, 'factory.promise.floor', { price: show.money(locale, lo), name })
        : t(locale, 'factory.promise.floorRange', { low: show.money(locale, lo), high: show.money(locale, hi), name }))
      : null,
    noDiscount ? t(locale, 'factory.promise.noDiscount', { name }) : null,
    !noDiscount && ceil !== null
      ? t(locale, f.promises.ceilingVaries ? 'factory.promise.ceilingVaries' : 'factory.promise.ceiling', { ceil, name })
      : null,
    // G7a — a gate now, so a promise. Not stated when it can never fire: an
    // ask line at the ceiling is a question the clamp means she never asks.
    !noDiscount && ask !== null && ceil !== null && ask < ceil
      ? t(locale, f.promises.askVaries ? 'factory.promise.askVaries' : 'factory.promise.ask', { ask, name })
      : null,
  ].filter((x): x is string => x !== null);

  // Jury fix D7 (SELLER-9) — factory certifications are a factory's: shown to a factory, with "None of these" until one
  // is on or it said so; to anyone else only when one is already on (so it can be turned off), never as a step.
  const factory = asksForCertifications(certs.kind);
  const noneYet = factory && viewer.isOwner && f.promises.certs.length === 0 && !certs.reviewed
    ? rowAction({ action: '/app/onboarding/attest', label: t(locale, 'd7.certs.none'), hidden: { which: 'claims_reviewed', from: 'promises' } }) : '';
  const certsSection = factory || f.promises.certs.length > 0
    ? setSection({ id: 'certs', title: t(locale, 'knowledge.cert.title'), help: t(locale, 'knowledge.cert.scopeAll', { n: f.products.total }),
      rows: `${certTable(locale, f.promises.certs, f.products.total)}${noneYet}<p class="fnever">${esc(t(locale, 'factory.promise.never', { name }))}</p>` })
    : '';
  // The settings overhaul (rule 104) — the template: the title is the menu's label, one line under it; the
  // certifications are a table whose switches act at once, each asking first; the rule that anything not turned on
  // is never said stays ON the page, beside them; the price promises are read-only lines; Words to avoid follows.
  return `${pageHead(t(locale, 'settingsArea.promises'), t(locale, 'as.promises.lede', { name }))}${flashBanner(flash)}
    ${certsSection}
    ${setSection({ id: 'prices', title: t(locale, 'factory.promise.title'), rows: `${priceRules.length ? `<ul class="frules">${priceRules.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="doors">${deeper('/app/assistant/knowledge', t(locale, 'factory.promise.more', { name }))}</div>` })}
    ${promisesHtml}
    ${wordsHtml}`;
}

/**
 * How you sell — D: HOW you sell, beside WHAT you sell. The questions first
 * (the owner's), then the same facts changed directly, each with what it is
 * set to now. Staff see the facts they may change (closures, a sample's
 * address) and never the questions, which only refuse them (rule 11).
 */
function howScreen(f: FactoryView, locale: Locale, flash: Flash | null, viewer: Viewer): string {
  const m = f.menu ?? null;
  const hs = m?.howYouSell ?? null;
  const questions = !viewer.isOwner ? '' : menuGroup('questions', null, [menuRow({
    href: HS_BASE, icon: 'question', label: t(locale, 'hs.questions.title'),
    // D1 (jury fix) — a state in words; the one count is Getting started's.
    value: hs ? t(locale, hs.answered >= hs.total ? 'setup.state.done' : 'setup.state.toDo') : null,
    tone: hs && hs.answered >= hs.total ? 'ok' : undefined })]);
  // CUR — the rate door only where there is something to convert: a workspace
  // that sells in another currency than its country's own (`ratePairOf`).
  const home = currencyOfCountry(f.connection.country);
  const samples = m?.samples ?? null;
  // Audit B14 — terms and samples are the export trade's; a shop, a brand or an agency is not shown them.
  const exportRows = m !== null && !tradesForExport(m.kind) ? [] : [
    menuRow({ href: '/app/assistant/selling#terms', icon: 'terms', label: t(locale, 'terms.title'),
      value: m === null ? null : m.terms ? inLine([...(m.terms.incoterm ? [m.terms.incoterm] : []), m.terms.payment]) : t(locale, 'setup.value.notSetUp') }),
    menuRow({ href: '/app/assistant/selling#samples', icon: 'samples', label: t(locale, 'samples.title'),
      value: samples === null ? null : samples.waiting > 0 ? tn(locale, 'business.value.samplesWaiting', samples.waiting)
        : samples.price === null ? t(locale, 'setup.value.notSetUp')
        : isZero(samples.price) ? t(locale, 'business.value.free') : show.money(locale, samples.price),
      // A customer waiting for a sample is waiting for the owner; a price not stated is a setting.
      tone: samples !== null && samples.waiting > 0 ? 'warn' : undefined }),
  ];
  const rows = [
    ...exportRows,
    menuRow({ href: '/app/settings/business/hours', icon: 'closures', label: t(locale, 'closures.title'),
      value: m === null ? null : m.closure
        ? inLine([m.closure.label, t(locale, 'closures.range', { from: show.date(locale, m.closure.from), to: show.date(locale, m.closure.to) })])
        : t(locale, 'business.value.noClosures') }),
    ...(home !== null && home !== f.prices.currency ? [menuRow({ href: '/app/settings/business/currency', icon: 'rate', label: t(locale, 'business.row.rate'),
      value: m === null ? null : m.rate ? t(locale, 'rate.current', { rate: m.rate.rate, from: m.rate.from, to: m.rate.to }) : t(locale, 'setup.value.notSetUp') })] : []),
  ];
  // Phase 9 — the first door is the questions; the rest change one of the
  // same facts directly, and say so. Each row is named short, as a menu's are;
  // the page it opens keeps its full name.
  return `${head(locale, t(locale, 'factory.sellhow.title'), flash)}
    ${questions}
    <section class="sgroup">
      ${viewer.isOwner ? `<p class="sgroup-h">${esc(t(locale, 'factory.sellhow.direct'))}</p>` : ''}
      <ul class="scard">${rows.join('')}</ul>
    </section>`;
}
