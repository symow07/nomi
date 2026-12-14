import { MEANING_FLOOR } from '../llm/embed.js';
import { optionsOf } from '../core/commerce/options.js';
import { earnedRung } from './ramp.js';
import { sellingAnswers } from '../core/owner/sellingStyle.js';
import { zoneOf } from './zone.js';
import { sql } from 'kysely';
/**
 * Q1 — one earlier message, at most this long, in the analyser's history: a
 * pasted catalogue in the history would otherwise cost more than the turn.
 */
const HISTORY_MESSAGE_CHARS = 1000;
import { autonomyReleasedFor } from '../core/conversation/disclosure.js';
import { assistantIdForChannel, chosenName } from './assistants.js';
import { notOwnerTesting } from './handled.js';
import type { AssistantRole, VoiceEmoji, VoiceLength, VoiceTone } from '../core/owner/assistants.js';
import { activeProcedures } from './procedures.js';
import { closureDate } from '../core/commerce/closures.js';
import { isReportedOrderState, ORDER_STALE_DAYS_DEFAULT } from '../core/commerce/orderState.js';
import { writeOrderState } from './orders.js';
import { nextOrderReference } from './orderNumbers.js';
import { moneyFromRow, moneyFromStored, usd } from '../core/types/money.js';
import type { Tx } from './client.js';
import type {
  AuditRepo,
  CatalogRepo,
  ClientRepo,
  ConversationRepo,
  EventLog,
  OrderRepo,
  SignalRepo,
  Tenant,
} from './ports.js';
import type { BusinessId, ClientId, ConversationId, OrderId } from '../core/types/ids.js';
import { parseEmail } from '../core/types/ids.js';
import type { ConversationState, OffTopicWhy } from '../core/types/conversation.js';
import type {
  ConfirmableOrder,
  NegotiationRule,
  PriceTier,
  PricingPolicy,
  Product,
  RuleAction,
  RuleCondition,
} from '../core/types/commerce.js';
import type { Signal } from '../core/scoring/signals.js';
import { PRODUCT_CLAIMS, type AllowedClaim, type ClaimKind } from '../core/safety/claims.js';
import type { KnowledgeSnippet } from '../core/types/knowledge.js';
import { disclosesFirst, loadKillSwitches } from './opsFlags.js';
import { answerBankRepo } from './answerBank.js';
import { knowHowRepo } from './knowHow.js';
import { issueProofLinkTx } from './proofs.js';
import { noteDeletionAsk } from './deletionAsks.js';
import { recordOptOut } from './optOuts.js';
import { proposeOrder, pendingProposalOf } from './orderProposals.js';
import { readFromSite, taughtFacts } from './siteReading.js';
import { clashWith } from '../core/owner/siteClash.js';

const ENGINE_VERSION = process.env['ENGINE_VERSION'] ?? 'dev';

/** pg returns numeric as string. Exactly one conversion point, right here. */
const num = (v: string | number | null): number => (v === null ? 0 : Number(v));
/** A1 — a stored amount stays its exact text; a missing one is zero, as `num` reads it. */
const amountOf = (v: string | null): string => (v === null ? '0' : v);
/** An amount inside a JSON payload: text since A1, a number before it; anything else is zero. */
const storedAmount = (v: unknown): string | number => (typeof v === 'string' || typeof v === 'number' ? v : '0');

export function tenantRepos(tx: Tx, businessId: BusinessId): Tenant {
  // ── conversations ──────────────────────────────────────────────────────────
  const conversations: ConversationRepo = {
    async loadState(id) {
      const row = await tx
        .selectFrom('conversations as c')
        .innerJoin('conversation_state as cs', 'cs.conversation_id', 'c.id')
        .innerJoin('clients as cl', 'cl.id', 'c.client_id')
        .select([
          'c.id', 'c.business_id', 'c.client_id', 'c.phase as conv_phase', 'c.channel',
          'c.assigned_to', 'c.is_active', 'c.ai_disclosed_at', 'c.ai_disclosure_delivered_at',
          'cs.identified_product_id', 'cs.product_confidence',
          'cs.product_confirmed_by_client', 'cs.inquiry_quantity', 'cs.inquiry_unit',
          'cs.problem_score', 'cs.lead_score', 'cs.pending_question',
          'cs.turn_count', 'cs.context_summary', 'cs.procedure_id', 'cs.procedure_step',
          'cs.off_topic_strikes', 'cs.quiet_until', 'cs.quiet_why',
          'cl.email as client_email', 'cl.display_name', 'cl.preferred_language',
        ])
        .where('c.id', '=', id)
        .executeTakeFirst();
      if (!row) return null;

      const email = row.client_email ? parseEmail(row.client_email) : null;
      return {
        conversationId: row.id as ConversationId,
        businessId: row.business_id as BusinessId,
        clientId: row.client_id as ClientId,
        phase: row.conv_phase as ConversationState['phase'],
        turnCount: row.turn_count,
        scores: { problem: row.problem_score, lead: row.lead_score },
        product: row.identified_product_id
          ? {
              productId: row.identified_product_id as never,
              confidence: num(row.product_confidence),
              confirmedByClient: row.product_confirmed_by_client,
              matchMethod: 'text',
            }
          : null,
        quantity: row.inquiry_quantity
          ? { value: row.inquiry_quantity, unit: row.inquiry_unit ?? 'pcs' }
          : null,
        contact: { email: email?.ok ? email.value : null },
        pendingQuestion: row.pending_question as ConversationState['pendingQuestion'],
        assignedTo: row.assigned_to as ConversationState['assignedTo'],
        // G11 — remembered from his own messages, so a turn with no analysis
        // (a fast path, an injection) still answers in the language he writes.
        preferredLanguage: row.preferred_language ?? null,
        contextSummary: row.context_summary,
        aiDisclosedAt: row.ai_disclosed_at,
        aiDisclosureDeliveredAt: row.ai_disclosure_delivered_at,
        // 0229 — where it stands in the owner's procedure, if in one.
        procedure: row.procedure_id && row.procedure_step ? { id: row.procedure_id, step: row.procedure_step } : null,
        // Rule 176 (0281) — not about the business, in a row; and the quiet after the polite close.
        offTopicStrikes: row.off_topic_strikes,
        quiet: row.quiet_until && row.quiet_why ? { until: row.quiet_until, why: row.quiet_why as OffTopicWhy } : null,
        // Rule 179 — the channel it is on: the website chat asks for an e-mail when it hands over.
        channel: row.channel,
      };
    },

    async saveState(state) {
      await tx
        .updateTable('conversation_state')
        .set({
          phase: state.phase,
          identified_product_id: state.product?.productId ?? null,
          product_confidence: state.product?.confidence ?? 0,
          product_confirmed_by_client: state.product?.confirmedByClient ?? false,
          inquiry_quantity: state.quantity?.value ?? null,
          inquiry_unit: state.quantity?.unit ?? null,
          client_email_collected: state.contact.email !== null,
          problem_score: state.scores.problem,
          lead_score: state.scores.lead,
          // The legacy blended score: nothing reads it since n8n was deleted
          // (M28). The write stays until a migration drops the column (ADR-0007).
          escalation_score: state.scores.problem,
          pending_question: state.pendingQuestion,
          turn_count: state.turnCount,
          last_message_at: new Date(),
          procedure_id: state.procedure?.id ?? null,
          procedure_step: state.procedure?.step ?? null,
          // Rule 176 — a state that does not say (built before 0281) leaves them as they are.
          ...(state.offTopicStrikes !== undefined ? { off_topic_strikes: state.offTopicStrikes } : {}),
          ...(state.quiet !== undefined
            ? { quiet_until: state.quiet?.until ?? null, quiet_why: state.quiet?.why ?? null } : {}),
        })
        .where('conversation_id', '=', state.conversationId)
        .execute();

      await tx
        .updateTable('conversations')
        .set({
          phase: state.phase,
          assigned_to: state.assignedTo,
          // The warmth run (w4-whole-03) — a hand-over a turn makes is stamped
          // as `assign()` stamps one, so the moment a customer began to wait is
          // on record; an unchanged holder keeps its stamp.
          assigned_at: sql<Date | null>`case when ${state.assignedTo}::text is null then null
            when assigned_to is distinct from ${state.assignedTo}::text then now() else assigned_at end`,
          ai_disclosed_at: state.aiDisclosedAt,
        })
        .where('id', '=', state.conversationId)
        .execute();
    },

    async markAiDisclosed(id, at) {
      await tx.updateTable('conversations').set({ ai_disclosed_at: at })
        .where('id', '=', id).execute();
    },

    async recentMessages(id, { limit, excluding }) {
      const rows = (await sql<{ direction: string; text: string | null }>`
        select direction, coalesce(nullif(text_content, ''), transcription, '') as text
          from messages
         where conversation_id = ${id}::uuid
           and not coalesce(is_duplicate, false)
           and (external_id is null or not (external_id = any(${[...excluding]}::text[])))
         order by sent_at desc, id desc
         limit ${limit}`.execute(tx)).rows;
      return rows.reverse().map((r) => ({
        direction: r.direction === 'outbound' ? 'outbound' as const : 'inbound' as const,
        text: (r.text ?? '').slice(0, HISTORY_MESSAGE_CHARS),
      }));
    },

    async findActiveByClient(clientId) {
      const row = await tx
        .selectFrom('conversations')
        .select('id')
        .where('client_id', '=', clientId)
        .where('is_active', '=', true)
        .limit(1)
        .executeTakeFirst();
      return row ? conversations.loadState(row.id as ConversationId) : null;
    },

    async create(clientId, channel) {
      const conv = await tx
        .insertInto('conversations')
        .values({
          business_id: businessId, client_id: clientId, channel,
          phase: 'warm_intake', is_active: true, assigned_to: null,
          assigned_at: null, closed_at: null,
          // A5 — who answers is decided wherever a conversation is created.
          assistant_id: await assistantIdForChannel(tx, businessId, channel),
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await tx
        .insertInto('conversation_state')
        .values({
          conversation_id: conv.id, phase: 'warm_intake',
          product_confidence: 0, product_confirmed_by_client: false,
          inquiry_quantity: null, inquiry_unit: null, client_email_collected: false,
          escalation_score: 0, problem_score: 0, lead_score: 0,
          pending_question: null, turn_count: 0,
          last_message_at: new Date(), identified_product_id: null,
          context_summary: null,
        })
        .execute();
      const state = await conversations.loadState(conv.id as ConversationId);
      if (!state) throw new Error('conversation vanished after create');
      return state;
    },

    async assign(id, agent) {
      await tx
        .updateTable('conversations')
        .set({ assigned_to: agent, assigned_at: agent ? new Date() : null })
        .where('id', '=', id)
        .execute();
    },

    async close(id) {
      await tx
        .updateTable('conversations')
        .set({ phase: 'closed', is_active: false, closed_at: new Date() })
        .where('id', '=', id)
        .execute();
    },
    // A5.3 — the conversation's own assistant, archived or not (a conversation
    // she held still names her); else the main one; else nobody.
    async speaker(id) {
      const r = (await sql<{
        a_name: string | null; a_role: AssistantRole | null; a_note: string | null;
        a_tone: VoiceTone | null; a_length: VoiceLength | null; a_emoji: VoiceEmoji | null;
        b_name: string; b_kind: string | null; b_country: string | null; b_description: string | null;
      }>`
        select ${chosenName('a')} as a_name, a.role as a_role, a.note as a_note, a.tone as a_tone, a.length as a_length, a.emoji as a_emoji,
               b.name as b_name, b.kind as b_kind, b.country as b_country, b.description as b_description
          from conversations c
          join businesses b on b.id = c.business_id
          left join assistants a on a.id = coalesce(c.assistant_id,
               (select d.id from assistants d
                 where d.business_id = c.business_id and d.is_default and d.archived_at is null))
         where c.id = ${id}::uuid and c.business_id = ${businessId}::uuid`.execute(tx)).rows[0];
      if (!r) return null;
      // Rule 149 — HOW THIS BUSINESS TALKS: the owner's own newest replies (typed in Nomi, edited from a draft, or written
      // in the channel's own app), for the writer to match their tone. Never one with a figure, an address, a link or
      // the name of the customer it went to: the writer copies the voice, and nothing in it can carry another
      // customer's facts. Never from a conversation the owner marked as a test.
      const house = (await sql<{ t: string }>`
        select m.text_content as t
          from messages m
          join conversations c on c.id = m.conversation_id and c.business_id = ${businessId}::uuid
          join clients cl on cl.id = c.client_id
          left join outbound_messages o on m.external_id = 'out:' || o.id::text
         where m.direction = 'outbound' and (o.origin = 'owner' and o.kind = 'text' or o.id is null and m.external_id like 'echo:%')
           and length(m.text_content) between 12 and 300
           and m.text_content !~ '[0-9@]' and m.text_content !~* 'https?://|www[.]'
           and (coalesce(cl.display_name, '') = '' or position(lower(split_part(cl.display_name, ' ', 1)) in lower(m.text_content)) = 0)
           and ${notOwnerTesting('m.conversation_id')}
         order by m.sent_at desc limit 3`.execute(tx)).rows.map((x) => x.t.trim());
      return {
        name: r.a_name, role: r.a_role, note: r.a_note,
        ...(house.length ? { houseStyle: house } : {}),
        // Block 3 PR 1 — the voice, only where an assistant row answers (the left join found one).
        ...(r.a_tone && r.a_length && r.a_emoji ? { voice: { tone: r.a_tone, length: r.a_length, emoji: r.a_emoji } } : {}),
        business: { name: r.b_name, kind: r.b_kind, country: r.b_country, description: r.b_description },
      };
    },
  };

  // ── clients ────────────────────────────────────────────────────────────────
  const clients: ClientRepo = {
    async saveEmail(clientId, email) {
      await tx.updateTable('clients').set({ email }).where('id', '=', clientId).execute();
    },
    async touchLastSeen(clientId) {
      await tx.updateTable('clients').set({ last_seen_at: new Date() })
        .where('id', '=', clientId).execute();
    },
    // G11 — his language, as he writes it. Two letters, from the analyser.
    async savePreferredLanguage(clientId, language) {
      await sql`update clients set preferred_language = ${language.slice(0, 2).toLowerCase()}
                 where id = ${clientId}`.execute(tx);
    },
  };

  // ── catalog ────────────────────────────────────────────────────────────────
  const catalog: CatalogRepo = {
    async product(id) {
      const r = await tx.selectFrom('products').selectAll()
        .where('id', '=', id).where('is_active', '=', true).executeTakeFirst();
      if (!r) return null;
      return {
        id: r.id as Product['id'],
        businessId: r.business_id as BusinessId,
        sku: r.sku, name: r.name, moq: r.moq, unit: r.unit,
        leadTimeDays: r.lead_time_days, customizable: r.customizable,
      };
    },

    // PC (2026-10-04) — her active products' names, in every column a name is
    // written in, and their codes: one read per turn, for the numeral guard.
    async productWords() {
      const r = await sql<{ name: string; name_zh: string | null; sku: string }>`
        select name, name_zh, sku from products
         where business_id = ${businessId} and is_active
         order by created_at, id`.execute(tx);
      return r.rows.map((x) => ({ names: [x.name, x.name_zh], sku: x.sku }));
    },

    // VAR (0111) — read through product_options(): a practice copy's are its live product's.
    async productOptions(productId) {
      return optionsOf((await sql<{ o: unknown }>`select product_options(${productId}::uuid) as o`.execute(tx)).rows[0]?.o);
    },

    async livePrices() {
      const rows = await sql<{ unit_price_usd: string | null; currency: string }>`
        select t.unit_price_usd, t.currency from price_tiers t
          join products p on p.id = t.product_id
         where p.business_id = ${businessId} and p.is_active`.execute(tx);
      // A currency this build cannot price is dropped, as priceTiers drops it: a taught price is then off the list.
      return rows.rows.flatMap((r) => { const m = moneyFromRow(amountOf(r.unit_price_usd), r.currency); return m ? [m] : []; });
    },

    async priceTiers(productId) {
      const rows = await tx.selectFrom('price_tiers').selectAll()
        .where('product_id', '=', productId).orderBy('min_qty').execute();
      // M43a — a tier whose currency this build cannot price is DROPPED, never
      // defaulted to USD. Defaulting is how a row in another currency becomes a
      // dollar quote; dropping it makes the quote refuse for want of a tier,
      // which is the fail-closed answer.
      return rows.flatMap((r): PriceTier[] => {
        const unitPrice = moneyFromRow(amountOf(r.unit_price_usd), r.currency);
        return unitPrice === null ? [] : [{
          productId: r.product_id as PriceTier['productId'],
          minQty: r.min_qty, maxQty: r.max_qty,
          unitPrice,
        }];
      });
    },

    async pricingPolicy(productId) {
      // Product-specific policy wins; business-wide default is the fallback.
      const r = await tx.selectFrom('pricing_policy').selectAll()
        .where((eb) => productId
          ? eb.or([eb('product_id', '=', productId), eb('product_id', 'is', null)])
          : eb('product_id', 'is', null))
        .orderBy(sql`product_id is null`) // false (specific) sorts first
        .limit(1)
        .executeTakeFirst();
      if (!r) return null;
      const floorPrice = moneyFromRow(amountOf(r.floor_price_usd), r.currency);
      // A floor this build cannot read is not "no floor" — it is a policy row
      // that exists and cannot be enforced. Returning null here means the quote
      // engine applies NO floor, so this must not be reached: the currency
      // check constraint in 0030 refuses the write in the first place.
      if (floorPrice === null) return null;
      return {
        businessId: r.business_id as BusinessId,
        productId: r.product_id as PricingPolicy['productId'],
        floorPrice,
        maxDiscountPct: num(r.max_discount_pct),
        humanRequiredAbovePct: num(r.human_required_above_pct),
      };
    },

    async negotiationRules() {
      const rows = await tx.selectFrom('negotiation_rules').selectAll()
        .where('is_active', '=', true).orderBy('priority').execute();
      return rows.map((r): NegotiationRule => ({
        businessId: r.business_id as BusinessId,
        priority: r.priority,
        condition: r.condition as RuleCondition,
        action: r.action as RuleAction,
      }));
    },

    // M37.5 — live rows only; archived terms are history, not policy.
    // 0229 — the owner's live procedures, for the analyser's list and the writer's step.
    procedures: () => activeProcedures(tx, businessId),

    async forbiddenTerms() {
      const r = await sql<{ term: string }>`
        select term from forbidden_terms
         where business_id = ${businessId} and archived_at is null
         order by created_at`.execute(tx);
      return r.rows.map((x) => x.term);
    },

    // M44 — live rows only; an archived closure is history, not a calendar.
    async factoryClosures() {
      const r = await sql<{ label: string; starts_on: Date; ends_on: Date }>`
        select label, starts_on, ends_on from factory_closures
         where business_id = ${businessId} and archived_at is null
         order by starts_on`.execute(tx);
      return r.rows.map((x) => ({
        label: x.label,
        from: closureDate(x.starts_on),
        to: closureDate(x.ends_on),
      }));
    },

    // G6 — newest in force, as with her sample policy and her rate.
    async tradeTerms() {
      // V1-537 — the delivery term is null when she ships under none.
      const r = await sql<{ payment_terms: string; incoterm: string | null; stated_at: Date }>`
        select payment_terms, incoterm, stated_at from trade_terms
         where business_id = ${businessId} order by stated_at desc, id desc limit 1`.execute(tx);
      const row = r.rows[0];
      return row ? { paymentTerms: row.payment_terms, incoterm: row.incoterm, statedAt: row.stated_at } : null;
    },

    // M45 — the most recently stated policy is the one in force. A currency
    // this build cannot price is not a policy it can quote: dropped, not
    // defaulted, exactly as every other money read here.
    async samplePolicy() {
      const r = await sql<{ price_amount: string; currency: string; credited_on_first_order: boolean; stated_at: Date }>`
        select price_amount, currency, credited_on_first_order, stated_at
          from sample_policy where business_id = ${businessId}
         order by stated_at desc limit 1`.execute(tx);
      const row = r.rows[0];
      if (!row) return null;
      const price = moneyFromRow(row.price_amount, row.currency);
      return price === null ? null : {
        price,
        creditedOnFirstOrder: row.credited_on_first_order,
        statedAt: row.stated_at,
      };
    },

    // K5 · RT — read on the business row, so a change on its page binds the next turn.
    async selling() {
      const r = (await sql<{ prices_to_owner: boolean; kind: string | null; quantity_first: boolean | null }>`
        select prices_to_owner, kind, quantity_first from businesses where id = ${businessId}`.execute(tx)).rows[0];
      const kind = r?.kind ?? null;
      return {
        pricesToOwner: r?.prices_to_owner ?? false, kind,
        quantityFirst: sellingAnswers(kind, { quantityFirst: r?.quantity_first ?? null }).quantityFirst,
      };
    },

    async claimsPolicy(productId: string | null = null) {
      const rows = await sql<{ kind: string; claim_key: string; allowed: boolean }>`
        select kind, claim_key, allowed from claims_policy`.execute(tx);
      // Jury fix D7c (0252) — and what the owner said is true of the product the conversation is about: allowed for
      // that product only. Another product, or none identified, reads the business's rows alone.
      const own = productId === null ? [] : (await sql<{ kind: string; claim_key: string }>`
        select kind, claim_key from product_claims where product_id = ${productId}::uuid and allowed`.execute(tx)).rows;
      const policy = [...rows.rows, ...own.map((r) => ({ ...r, allowed: true }))].map((r): AllowedClaim => ({
        kind: r.kind as ClaimKind, claimKey: r.claim_key, allowed: r.allowed,
      }));
      // CK (0110) — the product claims bind a workspace that signed itself up,
      // and any workspace whose owner picked what it sells. One the operator
      // made and nobody categorised keeps saying what it said before (a live
      // pilot's "100% cotton" is not held overnight); a practice copy answers
      // as its workspace.
      const enforced = (await sql<{ e: boolean }>`
        select (p.signed_up_at is not null or p.product_category is not null) as e
          from businesses me join businesses p on p.id = coalesce(me.practice_of, me.id)
         where me.id = current_business_id()`.execute(tx)).rows[0]?.e ?? true;
      if (enforced) return policy;
      const stated = new Set(policy.filter((p) => p.kind === 'product_attribute').map((p) => p.claimKey));
      return [...policy, ...PRODUCT_CLAIMS.filter((k) => !stated.has(k))
        .map((claimKey): AllowedClaim => ({ kind: 'product_attribute', claimKey, allowed: true }))];
    },

    async bundleRules() { return []; },        // schema exists; wiring lands with recommendations
    async substitutions() { return []; },      // idem

  };

  // ── orders ─────────────────────────────────────────────────────────────────
  const orders: OrderRepo = {
    async create(conversationId, order: ConfirmableOrder, actor = 'employee') {
      const conv = await tx.selectFrom('conversations')
        .select(['client_id']).where('id', '=', conversationId)
        .executeTakeFirstOrThrow();

      // 0162 — the workspace's own count (2026-0001), raised in this
      // transaction: never the installation's shared counter.
      const orderReference = await nextOrderReference(tx, businessId);

      try {
        const row = await tx.insertInto('orders').values({
          order_reference: orderReference,
          business_id: businessId,
          client_id: conv.client_id,
          conversation_id: conversationId,
          product_id: order.productId,
          quantity: order.quantity.value,
          unit: order.quantity.unit,
          agreed_unit_price_usd: order.unitPrice.amount,
          total_value_usd: order.total.amount,
          currency: order.total.currency,
          client_email: order.email,
          // G6 — hers at the moment he confirmed, or null: kept with the order
          // so a document he already holds is not rewritten when she changes
          // her terms later.
          payment_terms: order.paymentTerms,
          incoterm: order.incoterm,
          status: 'confirmed',
          quote_id: null,
          confirmed_at: new Date(),
        }).returning(['id', 'order_reference']).executeTakeFirstOrThrow();

        // G4 — the order's FIRST entry in its history, written by the one
        // writer of that history. Without it the log had no head, the lookup
        // (which reads the log, not the cache) found nothing, and "where is my
        // order?" fell through to the model the minute after he confirmed.
        await writeOrderState(tx, businessId, row.id, {
          state: 'confirmed', note: null, trackingReference: null,
          actor, at: new Date(),
        });

        return {
          orderId: row.id as OrderId,
          orderReference: row.order_reference,
          alreadyExisted: false,
        };
      } catch (e: unknown) {
        // orders_one_open_per_conversation (ADR-0004): a second confirmation is
        // not an error — it is the SAME order. Idempotent by construction.
        if ((e as { code?: string }).code === '23505') {
          const existing = await tx.selectFrom('orders')
            .select(['id', 'order_reference'])
            .where('conversation_id', '=', conversationId)
            .where('status', '!=', 'cancelled')
            .executeTakeFirstOrThrow();
          return {
            orderId: existing.id as OrderId,
            orderReference: existing.order_reference,
            alreadyExisted: true,
          };
        }
        throw e;
      }
    },
    // M46 — the latest thing SHE recorded. The log is the history; this reads
    // its newest row rather than `orders.status`, so the answer a buyer gets
    // and the record she keeps cannot disagree.
    //
    // G4 — his latest ORDER, by buyer. Confirming closes the conversation, so
    // the question always arrives in a new one; `orders.client_id` is indexed
    // and set on every order, so this needs no join through conversations.
    async latestForClient(clientId) {
      const r = await sql<{
        order_id: string; reference: string; state: string; at: Date;
        note: string | null; tracking_reference: string | null; by_actor: string;
      }>`
        select o.id as order_id, o.order_reference as reference,
               u.state, u.at, u.note, u.by_actor,
               -- THE ONE ON FILE, not the one on this update row. She typed the
               -- courier's number once; a later note that did not repeat it
               -- must not tell a waiting buyer there is no tracking.
               o.tracking_reference
          from orders o
          join lateral (
            select state, at, note, by_actor from order_updates u
             where u.order_id = o.id
             order by u.at desc, u.id desc limit 1
          ) u on true
         -- Block P (0244, P6) — and the person's other rows that proof links (the same phone or e-mail, the
         -- customer's own code): never a link a person made by hand (the owner's decision 2, 2026-11-29).
         where o.business_id = ${businessId} and o.client_id = any(person_verified_rows(${clientId}::uuid))
         order by o.created_at desc
         limit 1
      `.execute(tx);
      const row = r.rows[0];
      if (!row || !isReportedOrderState(row.state)) return null;
      return {
        orderId: row.order_id,
        reference: row.reference,
        update: {
          state: row.state, at: row.at, note: row.note,
          trackingReference: row.tracking_reference, by: row.by_actor,
        },
      };
    },
  };

  // ── signals ────────────────────────────────────────────────────────────────
  const signals: SignalRepo = {
    async unresolved(conversationId) {
      const rows = await tx.selectFrom('conversation_signals')
        .select(['kind', 'payload'])
        .where('conversation_id', '=', conversationId)
        .where('resolved_at', 'is', null)
        .execute();
      return rows.map((r) => {
        const p = (r.payload ?? {}) as Record<string, unknown>;
        switch (r.kind) {
          case 'repeated_ambiguity':
            return { kind: 'repeated_ambiguity', turns: Number(p['turns'] ?? 2) } as Signal;
          case 'high_value': {
            // M43a — a stored signal keeps the currency it was raised in. Rows
            // written before 0030 carry none; they were all USD, and saying so
            // here is a statement about history rather than a default applied
            // to new data.
            const total = moneyFromStored(storedAmount(p['total'] ?? p['totalUsd']), String(p['currency'] ?? 'USD'));
            return { kind: 'high_value', total: total ?? usd('0') } as Signal;
          }
          case 'audio_unheard':
            return { kind: 'audio_unheard', reason: String(p['reason'] ?? 'transcription_failed') } as Signal;
          case 'media_unreadable':
            return { kind: 'media_unreadable', received: String(p['received'] ?? 'other') } as Signal;
          default:
            return { kind: r.kind } as Signal;
        }
      });
    },

    async record(conversationId, signal) {
      const { kind, ...payload } = signal as { kind: Signal['kind'] } & Record<string, unknown>;
      // One active signal per kind per conversation: refresh, don't stack.
      await tx.updateTable('conversation_signals')
        .set({ resolved_at: new Date() })
        .where('conversation_id', '=', conversationId)
        .where('kind', '=', kind)
        .where('resolved_at', 'is', null)
        .execute();
      await tx.insertInto('conversation_signals').values({
        conversation_id: conversationId,
        business_id: businessId,
        kind,
        payload: JSON.stringify(payload),
        resolved_at: null,
      }).execute();
    },

    async resolve(conversationId, kind) {
      await tx.updateTable('conversation_signals')
        .set({ resolved_at: new Date() })
        .where('conversation_id', '=', conversationId)
        .where('kind', '=', kind)
        .where('resolved_at', 'is', null)
        .execute();
    },
  };

  // ── events (append-only analytics) ─────────────────────────────────────────
  const events: EventLog = {
    async append(conversationId, type, payload = {}) {
      await tx.insertInto('conversation_events').values({
        business_id: businessId,
        conversation_id: conversationId,
        type,
        payload: JSON.stringify(payload),
      }).execute();
    },
  };

  // ── audit (replay records) ─────────────────────────────────────────────────
  const audit: AuditRepo = {
    // M36 — the client's own price history for this product, newest first.
    // Joined through conversations because quotes carry a conversation, not a
    // client: the same buyer across two threads is one buyer.
    async priorQuotesForClient(clientId, productId) {
      // G7b — only prices he was actually GIVEN. A quote whose reply became a
      // draft counts once she approved it unchanged (发送 — `applyOwnerCommand`
      // sets 'approved' in its own transaction, which is what makes a new price
      // the baseline); one still pending, skipped, rewritten or expired never
      // set his expectation. A quote with no draft went out on its own — or
      // was stopped later, which is counted too: over-counting history only
      // asks her more often, and under-counting it is how he gets contradicted.
      const r = await sql<{ quantity: number; unit_price_usd: string; currency: string; created_at: Date }>`
        select q.quantity, q.unit_price_usd, q.currency, q.created_at
          from quotes q
          join conversations c on c.id = q.conversation_id
         -- Block P (0244, P6) — the person's rows that proof links count as the same buyer.
         where c.client_id = any(person_verified_rows(${clientId}::uuid)) and q.product_id = ${productId}
           and q.business_id = ${businessId}
           and not exists (
             select 1 from turns t join drafts d on d.turn_message_id = t.message_id
              where t.quote_id = q.id and d.status <> 'approved')
         order by q.created_at desc limit 10
      `.execute(tx);
      // A prior quote in a currency this build cannot price is dropped rather
      // than compared: M36's consistency guard would otherwise order two
      // amounts that were never comparable.
      return r.rows.flatMap((x) => {
        const unitPrice = moneyFromRow(x.unit_price_usd, x.currency);
        return unitPrice === null ? [] : [{ quantity: x.quantity, unitPrice, at: x.created_at }];
      });
    },
    async recordQuote(q) {
      const row = await tx.insertInto('quotes').values({
        business_id: businessId,
        conversation_id: q.conversationId,
        product_id: q.productId,
        quantity: q.quantity,
        inputs: JSON.stringify(q.inputs),
        unit_price_usd: q.unitPrice.amount,
        discount_pct: q.discountPct,
        total_usd: q.total.amount,
        currency: q.total.currency,
        requires_human: q.requiresHuman,
        applied_rules: [...q.appliedRules],
        engine_version: ENGINE_VERSION,
        // G5 — what the quote said about delivery (0040).
        lead_time_days: q.leadTimeDays,
        lead_time_withheld: q.leadTimeWithheld
          ? JSON.stringify({
              label: q.leadTimeWithheld.label,
              from: q.leadTimeWithheld.from.toISOString().slice(0, 10),
              to: q.leadTimeWithheld.to.toISOString().slice(0, 10),
            })
          : null,
      }).returning('id').executeTakeFirstOrThrow();
      return { quoteId: row.id };
    },

    async recordTurn(t) {
      await tx.insertInto('turns').values({
        message_id: t.messageId,
        business_id: businessId,
        conversation_id: t.conversationId,
        state_before: JSON.stringify(t.stateBefore),
        input: JSON.stringify(t.input),
        analysis: t.analysis === null ? null : JSON.stringify(t.analysis),
        retrieved: t.retrieved === null ? null : JSON.stringify(t.retrieved),
        decision: JSON.stringify(t.decision),
        quote_id: t.quoteId,
        engine: 'service',
        engine_version: ENGINE_VERSION,
        prompt_version: t.promptVersion,
        model_id: t.modelId,
        latency_ms: t.latencyMs,
        answer_path: t.measure?.path ?? null,
        llm_calls: t.measure?.llmCalls ?? null,
        input_tokens: t.measure?.inputTokens ?? null,
        cached_input_tokens: t.measure?.cachedInputTokens ?? null,
        output_tokens: t.measure?.outputTokens ?? null,
        analyser_avoidable: t.measure?.analyserAvoidable ?? null,
        own_understanding: t.measure?.ownUnderstanding ? JSON.stringify(t.measure.ownUnderstanding) : null,
      })
      .onConflict((oc) => oc.column('message_id').doNothing()) // replays are idempotent
      .execute();
    },
  };

  // autonomy_policy + drafts (migration 0009) — raw SQL, like db/channels.ts,
  // since they sit outside the typed core schema. Both are existing tables.
  const autonomy: import('./ports.js').AutonomyRepo = {
    // M34.9 — the decision is core (demotionDecision), the write is here, and
    // the evidence load is the SAME one promotion uses. Three call sites, one
    // definition of what the evidence is: the alternative was a second copy of
    // that query, which is the bug this repo pays for most often.
    async selfDemote({ capability, violations, language }) {
      const { loadCapabilityEvidence, autoDemote } = await import('../pipeline/capability.js');
      const { demotionDecision } = await import('../core/trust/evidence.js');
      const base = await loadCapabilityEvidence(tx, capability);
      // The violation this turn produced is not yet queryable — commitTurn
      // appends the event in the same transaction — so it is added here rather
      // than read back, which also keeps the decision on THIS turn's facts.
      const evidence = { ...base, policyViolations: base.policyViolations + violations };
      // 0163 — narrowed to the language it happened in; everywhere only when nobody could tell the language.
      return autoDemote(tx, businessId, capability, demotionDecision(evidence), evidence, language);
    },
    // 0163 — withdrawn in this language until the owner chooses again.
    withdrawnIn: async (capability, language) => (await sql<{ v: boolean }>`
      select exists (select 1 from language_withdrawals
                      where business_id = ${businessId} and capability = ${capability}
                        and language = ${language} and lifted_at is null) as v`.execute(tx)).rows[0]?.v === true,
    released: (language) => autonomyReleasedFor(language),
    // G4 / R2 — the workspace's own rung, a practice copy's from its workspace (0106).
    earnedRung: () => earnedRung(tx),
    // R3 — the product's first quote, sent by the owner (0107).
    quoteVetted: async (productId) => (await sql<{ v: boolean }>`select quote_vetted(${productId}::uuid) as v`.execute(tx)).rows[0]?.v === true,
    // LG — the first five replies in a language, approved by the owner (0108).
    languageProven: async (language) => (await sql<{ v: boolean }>`select language_proven(${language}) as v`.execute(tx)).rows[0]?.v === true,
    // 0159 — the operator's hold on a language in this workspace.
    held: async (language) => (await sql<{ v: boolean }>`
      select ${language}::text = any(languages_held) as v from businesses where id = ${businessId}`.execute(tx)).rows[0]?.v === true,
    async grants() {
      const r = await sql<{ capability: string; mode: string; time_window: string | null }>`
        select capability, mode, time_window from autonomy_policy where business_id = ${businessId}
      `.execute(tx);
      return r.rows.map((row) => ({
        capability: row.capability as import('../core/conversation/autonomy.js').Capability,
        mode: row.mode as 'draft' | 'auto',
        timeWindow: row.time_window,
      }));
    },
  };

  // M34.6 — ops_flags (migration 0014). The same loader the SEND gate uses, so
  // "is she silenced?" has one answer and one query, not two that can drift.
  const ops: import('./ports.js').OpsRepo = {
    switches: () => loadKillSwitches(tx, businessId),
    disclosesFirst: () => disclosesFirst(tx, businessId),
  };

  const drafts: import('./ports.js').DraftRepo = {
    async create(input) {
      const r = await sql<{ id: string }>`
        insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status,
                            replaced_by_disclosure, asks, notice, quote_id)
        values (${businessId}, ${input.conversationId}, ${input.capability},
                ${input.draftText}, ${input.turnMessageId}, 'pending',
                ${input.replacedByDisclosure ?? false}, ${input.asks ?? null}, ${input.notice ?? null}, ${input.quoteId ?? null}::uuid)
        returning id
      `.execute(tx);
      return { draftId: r.rows[0]!.id };
    },
  };

  // ── samples (M45) ────────────────────────────────────────────────────────
  const samples: import('./ports.js').SampleRepo = {
    async record(conversationId, askedText) {
      // ON CONFLICT DO NOTHING against the one-OPEN-per-conversation index: the
      // first time he asked is the fact worth keeping, and a re-ask must not
      // reset the clock on a request she has been sitting on for two days.
      //
      // The predicate is repeated in the conflict target because Postgres
      // matches a partial index by its predicate as well as its columns — and
      // that is the behaviour we want: once she has handled the last request,
      // there is no conflict and a buyer asking again raises a new one.
      await sql`
        insert into sample_requests (business_id, conversation_id, asked_text)
        values (${businessId}, ${conversationId}, ${askedText})
        on conflict (conversation_id) where handled_at is null do nothing
      `.execute(tx);
    },
  };

  // 0076 — the request is written down when it arrives (db/deletionAsks.ts).
  const deletionAsks: import('./ports.js').DeletionAskRepo = {
    note: (input) => noteDeletionAsk(tx, businessId, input),
  };

  // 0135 — a buyer who says stop (db/optOuts.ts).
  const optOuts: import('./ports.js').OptOutRepo = {
    record: (input) => recordOptOut(tx, businessId, { conversationId: input.conversationId, by: 'buyer', now: input.now }),
  };

  // ── knowledge (M13) ──────────────────────────────────────────────────────
  // Read-only in the turn: the identified product's active rows + business-level,
  // ranked by relevance then confidence tier. retrieve_knowledge runs under RLS.
  const knowledge: import('./ports.js').KnowledgeRepo = {
    async retrieve({ query, productId, k, meaning }) {
      const rows = await sql<{
        id: string; product_id: string | null; kind: string;
        label: string; content: string; source: string; relevance: number; via: string;
      }>`
        select * from retrieve_knowledge(${businessId}::uuid, ${query}, ${productId}::uuid, ${k},
                                         ${meaning ? [...meaning] : null}::real[], ${MEANING_FLOOR}::real)
      `.execute(tx);
      // Rule 175 — a line read from the site that disagrees with what the owner taught is left out: what she taught wins.
      const fromSite = await readFromSite(tx, businessId, rows.rows.map((r) => r.id));
      const taught = fromSite.size > 0 ? await taughtFacts(tx, businessId) : [];
      return rows.rows.filter((r) => !fromSite.has(r.id) || clashWith(r.content, taught) === null).map((r) => ({
        id: r.id, productId: r.product_id, kind: r.kind as KnowledgeSnippet['kind'],
        label: r.label, content: r.content, source: r.source as KnowledgeSnippet['source'],
        relevance: Number(r.relevance),
        // B2 (0268) — found by meaning: it informs the writer, it never answers alone.
        ...(r.via === 'semantic' ? { via: 'semantic' as const } : {}),
      }));
    },
  };

  // G11 — the buyer's proof link, minted in THIS transaction (db/proofs.ts).
  const proofs: import('./ports.js').ProofRepo = {
    issue: (quoteId) => issueProofLinkTx(tx, businessId, quoteId),
  };

  // 0080 — the order a customer said yes to, waiting for the owner (db/orderProposals.ts).
  const orderProposals: import('./ports.js').OrderProposalRepo = {
    propose: (input) => proposeOrder(tx, businessId, input),
    waiting: async (conversationId) => (await pendingProposalOf(tx, conversationId)) !== null,
  };

  return {
    businessId, conversations, clients, catalog, orders, samples, deletionAsks, optOuts, orderProposals, signals, events, audit, autonomy, ops, drafts, knowledge, proofs,
    bank: answerBankRepo(tx, businessId),
    knowHow: knowHowRepo(tx, businessId),
    zone: () => zoneOf(tx, businessId),
    hours: async () => (await sql<{ h: string | null }>`select working_hours as h from businesses where id = ${businessId}`.execute(tx)).rows[0]?.h ?? null,
    orderStaleDays: async () => (await sql<{ d: number }>`select order_stale_days as d from businesses where id = ${businessId}`.execute(tx)).rows[0]?.d ?? ORDER_STALE_DAYS_DEFAULT,
  };
}
