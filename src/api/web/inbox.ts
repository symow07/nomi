import { extractNumerals, near } from '../../core/safety/numerals.js';
import { mentionHtml, talkCard } from './teamTalk.js';
import { listDate } from './listPager.js';
import { figuresIn, westernDigits } from '../../core/conversation/figures.js';
import { sql } from 'kysely';
import { type Money, moneyFromRow, moneyFromStored, numeralOf } from '../../core/types/money.js';
import { decimal, numeralOfDecimal } from '../../core/types/decimal.js';
import { withTenantTx, type Db, type Tx } from '../../db/client.js';
import { isLabelId, listLabels } from '../../db/labels.js';
import { openedBy } from '../../db/conversationReaders.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { loadProofLinkState } from './proof.js';
import { loadCurrentRate } from './settings.js';
import { type Person, type Viewer, OWNER_VIEW, actorName } from '../../core/conversation/people.js';
import { tenantRepos } from '../../db/repos.js';
import { type OwnerRate, convertMoney } from '../../core/commerce/exchange.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { sellsByQuantity, tradesForExport } from '../../core/owner/sellingStyle.js';
import { stageFacts, stageOf, type Stage } from '../../db/customerStage.js';
import { countryName, orderStatusName, type MessageKey } from '../../core/owner/i18n/messages.js';
import { orderSourcedOf, type OrderSourced } from '../../pipeline/orderSourced.js';
import { sayOnPage } from './shopifyOrders.js';
import { loadHandoffBrief, type HandoffBrief } from '../../db/handoffBrief.js';
import { readReply, differsOn, type ReadingField, type ReadingLine, type ReadingQuote } from '../../core/owner/reading.js';
import { ownSku } from '../../core/owner/sku.js';
import { CHANNEL_REGISTRY, type OutreachChannel } from '../../core/channel/registry.js';
import { t, assistantName, messagingOff, workspaceFrozen, workspaceFrozenWhy } from './say.js';
import { formatList, labelled, dayKey } from '../../core/owner/i18n/format.js';
import { CLOSING_SOON_MS } from '../../core/channel/window.js';
import { ownershipOf, type ConversationOwnership } from '../../core/conversation/ownership.js';
import { loadRefusals, loadUncertainSends, type Refusal, type UncertainSend } from './refusals.js';
import { replyTools, replyToolForms, composerScriptMark, toast } from './composer.js';
import { sentFile } from '../../db/replyFiles.js';
import { esc, deeper, back, byAssistant, conversationUrl, LIVE_SLOT, signalMark, atWork, NEEDS_ACT, labelLang } from './layout.js';
import { shape } from './marks.js';
import { face, faceLink, cardHref } from './faces.js';
import { brandSvg } from './brandLogos.js';
import { copilotMark } from '../../core/owner/brand.js';
import { IS_SNOOZED, IS_DONE, NOTE_MAX, type StaffNote } from '../../db/conversationShelf.js';
import { copilotOrb } from './copilotPanel.js';
import { icon, GO } from './icons.js';
import { flashBanner, type Flash } from './flash.js';
import { PROBLEM_SIGNAL_KINDS } from '../../core/scoring/signals.js';
import { UNREADABLE_KINDS, RECEIVED_KINDS, type UnreadableKind, type ReceivedKind } from '../../core/conversation/inbound.js';
import { isHoldReason, type HoldReason } from '../../core/conversation/hold.js';
import { loadTranscriptWindow } from '../../db/transcript.js';
import { productsWithPhotos, PHOTO_CHANNELS } from '../../db/productPhotos.js';
import { sendableCatalogueProducts } from '../../db/waProductCard.js';
import { detectClaims } from '../../core/safety/claims.js';
import { clauseOf, cutClaims, openClaims } from '../../core/owner/draftCut.js';
import { chosenName } from '../../db/assistants.js';
import { assistantJob } from './assistants.js';
import { waitingAskOf } from '../../db/deletionAsks.js';
import { pendingProposalOf, type PendingProposal } from '../../db/orderProposals.js';
import { orderConfirmedReply } from '../../core/conversation/templates.js';
import { fixedLanguage } from '../../core/conversation/gateLanguage.js';
import { buyerDeletionOf } from './dataRights.js';
import { notCustomerKindOf, type NotCustomerKind } from '../../db/notCustomers.js';
import { WINDOW_EXPIRED, readBuyersPage, readBuyerCounts, searchOf, DELETION_WAITING, ORDER_WAITING, UNANSWERED, WAITING_SINCE, lensOf, channelOf, channelsInUse, type InboxChannel, lastQuoteGiven, type BuyersFilter, type BuyersLens } from '../../db/buyersList.js';
import { customerValues } from '../../db/customerValue.js';
import { faceVersions } from '../../db/faces.js';
import { readAttention, type AttentionItem } from '../../db/inboxAttention.js';
import * as show from './values.js';
import { unitFor, perUnit } from './products.js';
import { quantitiesSaid } from '../../core/conversation/acceptance.js';
import { workspaceZone } from './zone.js';
import { invoiceSendingOn, invoicesOfOrder } from '../../db/invoiceSending.js';
import type { ReminderWithheld } from '../../outbound/invoiceReminders.js';
import { stateOfPlay, type Speaker } from '../../core/conversation/stateOfPlay.js';
import type { CatchUp } from '../../db/catchUp.js';
import { sendingMarkHere } from './sendingStatus.js';

/** 0229 — the procedure step the turn wrote beside the draft, read defensively from the event's payload. */
const procedureOf = (raw: unknown): { readonly title: string; readonly step: number; readonly of: number } | null => {
  if (typeof raw !== 'object' || raw === null) return null;
  const o = raw as Record<string, unknown>;
  return typeof o['title'] === 'string' && typeof o['step'] === 'number' && typeof o['of'] === 'number' ? { title: o['title'], step: o['step'], of: o['of'] } : null;
};

/** A conversation id as Postgres stores one; anything else names no conversation. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The stored problem-signal kinds shown as a takeover reason (no classifier).
 * G2c — read from core rather than copied here: the copy on Today had never
 * learned 'audio_unheard', and a third copy is how that happens again.
 */
const PROBLEM_KINDS: ReadonlySet<string> = new Set(PROBLEM_SIGNAL_KINDS);

/** G2c — a stored `received` value, as one of the kinds the owner surface names. */
/** CH7a — a link a customer's message pointed at, made a door only on Meta's own hosts, over https. */
export const refOf = (v: unknown): string | null => {
  if (typeof v !== 'string' || v.length > 2000) return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && /(^|\.)(instagram\.com|facebook\.com|fbcdn\.net|fbsbx\.com|cdninstagram\.com|fb\.com)$/.test(u.hostname) ? u.toString() : null;
  } catch { return null; }
};

const unreadableOf = (v: string | null | undefined): UnreadableKind | null =>
  typeof v === 'string' && (UNREADABLE_KINDS as readonly string[]).includes(v) ? v as UnreadableKind : null;

/** G10c — on the timeline, also a photo or voice note she was not allowed to open. */
const receivedOf = (v: string | null | undefined): ReceivedKind | null =>
  typeof v === 'string' && (RECEIVED_KINDS as readonly string[]).includes(v) ? v as ReceivedKind : null;

/**
 * M9.3 + ADR-0008 — the owner's decision desk. A VIEW over existing data;
 * actions POST to applyOwnerCommand (the one approval path). The read model is
 * language-NEUTRAL (status codes, product names as data); the renderer localizes.
 * The draft-action button VALUES stay the wire commands (发送/改/不回/收回) that
 * parseOwnerReply expects — only the labels localize.
 */

/** The catalogue name in the owner's own language. Shared — the factory page
 *  used to print the English name to a Chinese owner. */
export const productName = (locale: Locale, p: { name: string | null; nameZh: string | null }): string | null =>
  locale === 'zh' ? (p.nameZh ?? p.name) : (p.name ?? p.nameZh);

/**
 * M22 — `blocked` is reached from Today, not from a permanent tab: it is a
 * consequence of something going wrong, so it appears only when it has
 * something to show. Same rule the shell applies to contextual destinations.
 */
export type InboxFilter = BuyersFilter;
type InboxStatus = 'awaiting' | 'paused' | 'done' | 'handled';

/**
 * A — who wrote a conversation's newest message: the buyer, a person here
 * (the owner or a colleague), or the assistant.
 */
export type LastFrom = 'buyer' | 'person' | 'assistant';

export type ConversationSummary = {
  readonly conversationId: string;
  readonly buyer: string | null;
  readonly country: string | null;
  readonly status: InboxStatus;
  readonly needsAction: boolean;
  /** Phase D — who is speaking, via the ONE ownership model (M16.1). assigned_to
   *  was already selected; this stops the list collapsing "a human is waited on"
   *  and "you are handling it" into one grey status. */
  readonly ownership: ConversationOwnership;
  /**
   * M47 — the raw `assigned_to`, so the renderer can name WHICH human holds
   * it. The ownership model is unchanged and still decides whether she may
   * speak; this is only the label beside it.
   */
  readonly heldBy: string | null;
  /** A call with this customer is on. Calls come with a later plan; until then nothing sets it and no row shows it. */
  readonly onCall?: boolean;
  /** A5 — which assistant answers it. Set only when the business has more than one. */
  readonly answeredBy?: string | null;
  /** Phase D — her reply is written and waiting for you to review it. */
  readonly windowExpired?: boolean;
  readonly awaitingReview: boolean;
  /** The stored problem-signal that caused the handoff. Never inferred. */
  readonly handoffReason: string | null;
  /**
   * 0076 — a deletion request noted from this conversation waits for the
   * owner. It leads the list as its own group, whoever holds the conversation.
   * Optional so a summary built before 0076 still types.
   */
  readonly deletionWaiting?: boolean;
  /** 0080 — a customer said yes to an order and it waits for the owner's tap. Absent = none. */
  readonly orderWaiting?: boolean;
  /** 0223 — not opened since what it needs the owner for last arrived. */
  readonly unopened?: boolean;
  /** The Inbox's row (2026-11-05): how far it has got, its figure and the product's photo (`stageFacts`). Absent: not asked for. */
  readonly stage?: Stage;
  readonly value?: Money | null;
  readonly thumb?: string | null;
  readonly latestMessage: string | null;
  /** A — the last contact: when the newest message was written, either way. */
  readonly latestAt: Date | null;
  readonly product: { readonly name: string | null; readonly nameZh: string | null };
  readonly quantity: number | null;
  readonly unitPrice: Money | null;
  /**
   * A — what Customers carried and Buyers did not. The channel the
   * conversation is on; optional so a summary built before A still types.
   */
  readonly channel?: string;
  /**
   * A — "unread", as the stored messages can say it: the buyer's message is
   * the newest, and nothing has answered it. (Nothing records who has READ
   * a conversation; the buyer still waiting is the fact that exists.)
   */
  readonly unanswered?: boolean;
  /**
   * Jury fix C1 — nobody answered this conversation's newest message, the assistant holds it, it is open and not set
   * aside (`UNANSWERED`): it needs a person, from the first minute. Absent: no.
   */
  readonly waitingReply?: boolean;
  /** Jury fix C2 — since when the customer has waited here: their first message after our last. Absent or null: not waiting. */
  readonly waitingSince?: Date | null;
  /**
   * Phase 9 (V1-173) — the conversation is open (`is_active`). Since jury fix C1
   * an open one the customer wrote last needs a person (`LIST_RANK` 2). Absent: open.
   */
  readonly live?: boolean;
  /** A — who wrote the newest message. Absent: no message yet, or a summary from before A. */
  readonly lastFrom?: LastFrom;
  /**
   * The warmth run, phase 4 — the CUSTOMER the row stands for (one customer,
   * one row), their photo's version (`faceVersions`; null draws the initial),
   * what they have spent and whether Nomi counts them a regular
   * (`customerValues`). Absent on a summary built without them: no face link,
   * nothing spent, no mark.
   */
  readonly clientId?: string;
  readonly photo?: string | null;
  readonly spent?: Money | null;
  readonly regular?: boolean;
  /**
   * Phase 9 (w4-customers-04) — in "matters most", for a customer who has
   * spent nothing, the price they were last given (`lastQuoteGiven`).
   */
  readonly quoted?: Money | null;
};

export type InboxList = {
  /** Validated list URL, including the current cursor, for presentation-only return links. */
  readonly originView?: InboxFilter;
  readonly returnHref?: string;
  readonly filter: InboxFilter;
  /** G12 — how many this reader is holding. Absent viewer = 0. */
  readonly mineCount?: number;
  /** M22 — conversations holding a message that never reached the buyer. */
  readonly blockedCount: number;
  /** 0076 — conversations with a deletion request waiting for the owner. Absent = none. */
  readonly deletionCount?: number;
  readonly personalCount?: number; readonly draftCount?: number;
  readonly expiredCount?: number;
  readonly waitingCount: number;
  readonly conversations: readonly ConversationSummary[];
  /** A — the search, as it was matched (trimmed); absent or '' when there is none. */
  readonly query?: string;
  /** S2 (0196) — the workspace's labels in use, and the one the list is narrowed to. */
  readonly labels?: readonly { readonly id: string; readonly name: string; readonly buyers: number }[];
  readonly label?: { readonly id: string; readonly name: string } | null;
  /**
   * A — where this page sits in the whole list the tab and the search hold.
   * Absent on a list built before A: one page, nothing either side.
   */
  readonly page?: {
    readonly from: number; readonly to: number; readonly total: number;
    readonly next: string | null;
    readonly prev: { readonly cursor: string | null } | null;
  };
  /** A — how many channels the workspace's conversations are on; a row names its channel only past one. */
  readonly channels?: number;
  /** Phase 4 — the order the list is in: who is waiting now (the default), or who matters most. */
  readonly lens?: BuyersLens;
  /** The stage the list is narrowed to. */
  readonly stage?: Stage | null;
  /** Jury fix C3 — the channel the list is narrowed to, and the channels this workspace's conversations are on. */
  readonly channel?: InboxChannel | null;
  readonly channelsOn?: readonly InboxChannel[];
  /** The Inbox's view counts, of everything. Absent: not asked for. */
  readonly views?: { readonly quiet: number; readonly assistant: number; readonly team: number; readonly everyone: number; readonly snoozed?: number; readonly done?: number; readonly notCustomers?: number; readonly unassigned?: number; readonly customer?: number };
  /** Jury fix C9 — how many people work this Inbox: with more than one, "Mine" and "Unassigned" are views. */
  readonly teamSize?: number;
  /** Whether a sample is a stage here: a business that sells by quantity, or one a customer really asked for one. */
  readonly sampled?: boolean;
  /**
   * Phase 4 — the "needs attention" band: customers slipping away, never
   * anyone waiting for the owner (`src/db/inboxAttention.ts`). Absent or
   * empty: no band.
   */
  readonly attention?: readonly AttentionItem[];
};

function statusOf(row: { pending: number; assigned_to: string | null; closed_at: Date | null }): { status: InboxStatus; needs: boolean } {
  if (row.pending > 0) return { status: 'awaiting', needs: true };
  // M47 — the ownership module is "the ONLY place its string sentinels are
  // interpreted", and this line was interpreting them.
  if (ownershipOf(row.assigned_to) !== 'AI') return { status: 'paused', needs: false };
  if (row.closed_at !== null) return { status: 'done', needs: false };
  return { status: 'handled', needs: false };
}

/** The request's own words for the list: which tab, the search, and which page. */
export type InboxAsk = {
  /** The search box, as typed; anything that is not text is no search. */
  readonly q?: unknown;
  /** A cursor from a "Next page" door. */
  readonly after?: unknown;
  /** A cursor from a "Previous page" door. */
  readonly before?: unknown;
  /** Phase 4 — `lens=value` orders by what each customer spent; anything else is "waiting now". */
  readonly lens?: unknown;
  /** Phase 4 — read the "needs attention" band too (the first page of the whole list only). */
  readonly attention?: boolean;
  /** S2 — a label's id: only the buyers carrying it. */
  readonly label?: unknown;
  /** The Inbox's stage filter. */
  readonly stage?: unknown;
  /** Jury fix C3 — the Inbox's channel filter. */
  readonly channel?: unknown;
  /** The restyled Inbox: read each row's stage, figure and photo, and the views' counts. */
  readonly views?: boolean;
};

/**
 * A — the Buyers list: one page of the tab (and the search), in the order
 * the page groups it, with the counts of everything.
 *
 * The page, its place in the list and the tab counts are `src/db/buyersList.ts`;
 * this reads what each row shows, for the page's conversations only.
 */
export async function loadInboxList(
  db: Db, businessIdRaw: string, filter: InboxFilter,
  /** G12 — who is looking, so 'mine' means the conversations THEY hold. */
  viewerId?: string,
  ask: InboxAsk = {},
): Promise<InboxList> {
  const q = searchOf(ask.q);
  const lens = lensOf(ask.lens);
  const bid = parseBusinessId(businessIdRaw);
  if (!bid.ok) return { filter, lens, waitingCount: 0, blockedCount: 0, conversations: [], query: q };

  return withTenantTx(db, bid.value, async (tx) => {
    const labels = (await listLabels(tx, bid.value)).map((l) => ({ id: l.id, name: l.name, buyers: l.buyers }));
    const label = isLabelId(ask.label) ? (labels.find((l) => l.id === ask.label) ?? null) : null;
    const stage = stageOf(ask.stage);
    const channel = channelOf(ask.channel);
    // Who has gone quiet is the band's own verdict; the view lists those customers and nobody else.
    const attention = ask.attention === true || ask.views === true || filter === 'quiet' ? await readAttention(tx, new Date(), viewerId) : [];
    const page = await readBuyersPage(tx, { filter, ...(viewerId ? { viewerId } : {}), q, lens, after: ask.after, before: ask.before, label: label?.id ?? null, stage, channel,
      ...(filter === 'quiet' ? { among: attention.map((a) => a.clientId) } : {}) });
    const rows = page.ids.length === 0 ? [] : (await sql<{
      id: string; client_id: string; buyer: string | null; country: string | null; channel: string;
      name_zh: string | null; name: string | null; qty: number | null;
      assigned_to: string | null; closed_at: Date | null;
      last_text: string | null; last_dir: string | null; last_at: Date | null; last_origin: string | null;
      expired: boolean; pending: number; unit_price: string | null; quote_currency: string | null; handoff_reason: string | null;
      answered_by: string | null; assistants: number; deletion_waiting: boolean; order_waiting: boolean; live: boolean; unopened: boolean;
      waiting_reply: boolean; waiting_since: Date | null;
    }>`
      select ${WINDOW_EXPIRED} as expired, c.id::text as id, c.client_id::text as client_id, coalesce(pm.display_name, cl.display_name) as buyer, cl.country, c.channel, c.is_active as live,
             -- Phase 9 (V1-005) — the name only once chosen (rule 7, chosenName):
             -- the row's default name said "Lily drafted" before the owner had chosen it.
             coalesce(
               (select ${chosenName('a')} from assistants a where a.id = c.assistant_id),
               (select ${chosenName('a')} from assistants a
                 where a.business_id = c.business_id and a.is_default and a.archived_at is null)) as answered_by,
             (select count(*)::int from assistants a
               where a.business_id = c.business_id and a.archived_at is null) as assistants,
             p.name_zh, p.name, cs.inquiry_quantity as qty,
             c.assigned_to, c.closed_at,
             lm.text_content as last_text, lm.direction as last_dir, lm.sent_at as last_at,
             -- D4 — who wrote an outbound message: the sent row it was copied from.
             -- CH3 — a reply the owner typed in Meta's own app is the owner's.
             case when lm.direction = 'outbound' and lm.external_id like 'echo:%' then 'owner' else
             (select o.origin from outbound_messages o
               where o.id = (case when lm.direction = 'outbound' and lm.external_id ~ '^out:[0-9a-f-]{36}$'
                                  then substr(lm.external_id, 5)::uuid end)) end as last_origin,
             (select count(*)::int from drafts d where d.conversation_id = c.id and d.status = 'pending') as pending,
             q.unit_price_usd as unit_price, q.currency as quote_currency,
             sig.kind as handoff_reason,
             ${DELETION_WAITING} as deletion_waiting,
             ${ORDER_WAITING} as order_waiting,
             -- Jury fix C1/C2 — nobody answered the newest message; since when they have waited here.
             ${UNANSWERED} as waiting_reply, ${WAITING_SINCE} as waiting_since,
             -- 0223 — not opened since what it needs the owner for last arrived; 0250 (jury fix C9) — by this reader.
             (${openedBy(viewerId)} is null or ${openedBy(viewerId)} < greatest(
               (select max(m.sent_at) from messages m where m.conversation_id = c.id and m.direction = 'inbound'),
               (select max(d.created_at) from drafts d where d.conversation_id = c.id and d.status = 'pending'),
               (select max(s.created_at) from conversation_signals s where s.conversation_id = c.id and s.resolved_at is null))) as unopened
        from conversations c
        left join clients cl on cl.id = c.client_id
        -- Block P (0244) — the person's name (their main record's, else this one's) and the person's last contact.
        left join clients pm on pm.id = cl.person_id
        left join conversation_state cs on cs.conversation_id = c.id
        left join products p on p.id = cs.identified_product_id
        -- Phase 4 — the CUSTOMER's last contact: their newest message on any of their conversations.
        left join lateral (select m.text_content, m.direction, m.sent_at, m.external_id
                             from messages m join conversations c2 on c2.id = m.conversation_id
                            where c2.client_id in (select pr.id from clients pr where pr.person_id = cl.person_id)
                            order by m.sent_at desc, m.id desc limit 1) lm on true
        left join lateral (select unit_price_usd, currency from quotes qq
                            where qq.conversation_id = c.id order by qq.created_at desc limit 1) q on true
        left join lateral (select kind from conversation_signals cs
                            where cs.conversation_id = c.id and cs.resolved_at is null
                              and cs.kind = any(${sql.raw(`array[${[...PROBLEM_KINDS].map((k) => `'${k}'`).join(',')}]`)})
                            -- 0075: a deletion request is the reason to show whatever else
                            -- came with it ("delete my data, and get me a person").
                            order by (cs.kind = 'deletion_requested') desc, cs.created_at desc limit 1) sig on true
       where c.id = any(${[...page.ids]}::uuid[])
    `.execute(tx)).rows;

    // The page's order is the list's (`readBuyersPage`); the details come back in any order.
    const byId = new Map(rows.map((r) => [r.id, r]));
    // Phase 4 — what each customer spent, whether they are a regular, their photo: the shared readers.
    const clientIds = rows.map((r) => r.client_id);
    const [values, photos] = await Promise.all([customerValues(tx, clientIds), faceVersions(tx, clientIds)]);
    const quotes = lens === 'value' ? await lastQuoteGiven(tx, clientIds.filter((id) => !values.get(id)?.spent)) : new Map<string, Money>();
    const facts = ask.views === true ? await stageFacts(tx, page.ids) : null;
    const conversations = page.ids.flatMap((id): ConversationSummary[] => {
      const r = byId.get(id);
      if (!r) return [];
      const st = statusOf({ pending: r.pending, assigned_to: r.assigned_to, closed_at: r.closed_at });
      const lastFrom: LastFrom | undefined = r.last_dir === 'inbound' ? 'buyer'
        : r.last_dir === 'outbound' ? (r.last_origin === 'owner' ? 'person' : 'assistant') : undefined;
      return [{
        conversationId: r.id, buyer: r.buyer, country: r.country,
        // Jury fix C1 — nobody answered them: it needs a person as a waiting draft does.
        status: st.status, needsAction: st.needs || r.waiting_reply,
        ownership: ownershipOf(r.assigned_to),
        heldBy: r.assigned_to,
        answeredBy: r.assistants > 1 ? r.answered_by : null,
        windowExpired: r.expired, awaitingReview: r.pending > 0,
        handoffReason: r.handoff_reason,
        deletionWaiting: r.deletion_waiting,
        orderWaiting: r.order_waiting,
        unopened: r.unopened,
        latestMessage: r.last_text, latestAt: r.last_at,
        product: { name: r.name, nameZh: r.name_zh }, quantity: r.qty ?? null,
        // G18 — in the currency the quote was made in. Rebuilding it as dollars
        // put a "$" in front of a number that was never dollars.
        unitPrice: r.unit_price !== null ? moneyFromRow(r.unit_price, r.quote_currency ?? 'USD') : null,
        channel: r.channel,
        unanswered: lastFrom === 'buyer',
        waitingReply: r.waiting_reply,
        waitingSince: r.waiting_since,
        live: r.live,
        ...(lastFrom ? { lastFrom } : {}),
        clientId: r.client_id,
        photo: photos.get(r.client_id) ?? null,
        spent: values.get(r.client_id)?.spent ?? null,
        regular: values.get(r.client_id)?.regular === true,
        ...(quotes.has(r.client_id) ? { quoted: quotes.get(r.client_id)! } : {}),
        ...(facts ? { stage: facts.get(r.id)?.stage ?? 'asked', value: facts.get(r.id)?.value ?? null, thumb: facts.get(r.id)?.thumb ?? null } : {}),
      }];
    });

    // A9 — THE COUNTS ARE OF EVERYTHING, never of the page: `defaultFilter`
    // decides which tab opens from `waitingCount`.
    const counts = await readBuyerCounts(tx, viewerId);
    const sampled = ask.views === true ? (await sql<{ kind: string | null; any: boolean }>`
      select b.kind, exists (select 1 from sample_requests s where s.business_id = b.id) as any from businesses b where b.id = ${bid.value}::uuid`.execute(tx)).rows[0] : null;
    return {
      filter, lens, conversations, attention, stage, channel,
      ...(ask.views === true ? { channelsOn: await channelsInUse(tx) } : {}),
      ...(ask.views === true ? {
        views: { quiet: attention.length, assistant: counts.assistant, team: counts.team, everyone: counts.everyone, snoozed: counts.snoozed, done: counts.done, notCustomers: counts.notCustomers, unassigned: counts.unassigned, customer: counts.customer },
        teamSize: (await sql<{ n: number }>`select count(*)::int as n from people where archived_at is null`.execute(tx)).rows[0]?.n ?? 1,
        sampled: sampled ? sampled.any || sellsByQuantity(sampled.kind) : false,
      } : {}),
      waitingCount: counts.waiting, personalCount: counts.personal, draftCount: counts.drafts, expiredCount: counts.expired,
      blockedCount: counts.blocked,
      mineCount: counts.mine,
      deletionCount: counts.deletion,
      channels: counts.channels,
      query: q,
      labels, label: label ? { id: label.id, name: label.name } : null,
      page: { from: page.from, to: page.to, total: page.total, next: page.next, prev: page.prev },
    };
  });
}

/**
 * M34 — a spoken message, shown as what it is.
 *
 * The buyer's words are in the voice serif like any other person's speech; what
 * distinguishes them is a label saying they were HEARD rather than read, and a
 * form to correct the hearing. The label is not decoration: a transcript the
 * owner believes is a quote is exactly the failure this milestone exists to
 * prevent.
 *
 * When she could not make out the words at all, there is no text to show — so
 * the bubble says so plainly, and the correction form is how the owner supplies
 * what was actually said.
 */
/**
 * G2c — something the buyer sent that she cannot read, shown as what it is.
 *
 * The label is product voice (sans); his caption, when he wrote one, is his
 * words (the voice serif, like any other thing a person said). A caption
 * shown as a plain bubble would read as a line he typed, with the file it
 * described silently missing.
 */
function receivedBubble(locale: Locale, m: TimelineMessage): string {
  return `<div dir="auto" class="bubble voiced">`
    + `<div class="heard-label muted">${icon('file', 'mi')}${esc(t(locale, `received.${m.received ?? 'other'}` as MessageKey))}</div>`
    // CH7 — matched to a product of hers: the turn answered about it, and she sees which.
    + (m.about ? `<div class="muted small">${esc(t(locale, 'received.about', { name: m.about }))}</div>` : '')
    + (m.text.trim() ? `<div class="said" dir="auto">${esc(m.text)}</div>` : '')
    + `</div>`;
}

/** G7b — the price a buyer already has, and the one a held draft would give him. */
export type DraftContradiction = {
  readonly before: { readonly price: Money; readonly quantity: number; readonly at: Date };
  readonly now: { readonly price: Money; readonly quantity: number };
  /** More pieces at a higher price each — the worse of M36's two cases. */
  readonly largerQuantity: boolean;
};

/**
 * Read back from the event payload the turn wrote. Anything malformed, or in
 * a currency this build cannot price, is dropped rather than shown half-right:
 * a wrong "before" price on this card is exactly the error it exists to catch.
 */
function contradictionOf(raw: unknown): DraftContradiction | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as {
    prior?: { quantity?: unknown; unitPrice?: { amount?: unknown; currency?: unknown }; at?: unknown };
    proposedUnitPrice?: { amount?: unknown; currency?: unknown };
    proposedQuantity?: unknown; how?: unknown;
  };
  const money = (m?: { amount?: unknown; currency?: unknown }) =>
    m && (typeof m.amount === 'number' || typeof m.amount === 'string') && typeof m.currency === 'string'
      ? moneyFromStored(m.amount, m.currency) : null;
  const before = money(c.prior?.unitPrice);
  const now = money(c.proposedUnitPrice);
  const at = typeof c.prior?.at === 'string' ? new Date(c.prior.at) : null;
  const bq = c.prior?.quantity; const nq = c.proposedQuantity;
  if (!before || !now || !at || Number.isNaN(at.getTime()) || typeof bq !== 'number' || typeof nq !== 'number') return null;
  return {
    before: { price: before, quantity: bq, at }, now: { price: now, quantity: nq },
    largerQuantity: c.how === 'higher_at_larger_quantity',
  };
}

const stringsOf = (raw: unknown): readonly string[] =>
  Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : [];

/**
 * G8 — the hits from her LATEST turn only. The event and the turn row are
 * written in one transaction, so they share its timestamp; once a later turn
 * runs clean, the card is gone rather than lingering after she fixed it.
 */
async function herWordsOf(tx: Tx, conversationId: string): Promise<NonNullable<ConversationDetail['herWords']>> {
  const row = (await sql<{ hits: unknown }>`
    select e.payload->'hits' as hits from conversation_events e
     where e.conversation_id = ${conversationId} and e.type = 'forbidden_in_her_text'
       and e.created_at >= coalesce((select max(t.created_at) from turns t
                                      where t.conversation_id = ${conversationId}
                                        and t.decision->'action'->>'kind' is distinct from 'held'), '-infinity'::timestamptz)
     order by e.id desc limit 1`.execute(tx)).rows[0];
  const hits = Array.isArray(row?.hits) ? row.hits as { term?: unknown; path?: unknown }[] : [];
  return (['taught_answer', 'order_status'] as const).flatMap((path) => {
    const terms = [...new Set(hits.filter((h) => h.path === path && typeof h.term === 'string').map((h) => h.term as string))];
    return terms.length ? [{ path, terms }] : [];
  });
}

/** Her words, quoted the way each locale quotes. */
const quoted = (locale: Locale, terms: readonly string[]): string =>
  locale === 'zh' ? terms.map((x) => `「${x}」`).join('')
    : locale === 'ar' ? terms.map((x) => `«${x}»`).join('، ')
      : terms.map((x) => `“${x}”`).join(', ');

/**
 * The fix wave (w4-conversation-09) — one name or claim the reply wrote, in the
 * locale's own quotation marks, as the rest of each catalogue writes them:
 * “…” in English and Chinese, «…» in Arabic and Spanish, « … » in French.
 */
const inQuotes = (locale: Locale, x: string): string =>
  locale === 'ar' || locale === 'es' ? `«${x}»` : locale === 'fr' ? `«\u00a0${x}\u00a0»` : `“${x}”`;

/** The fold's mark for "check this": a question, in the locale's own question mark. */
const UNSURE: Readonly<Record<Locale, string>> = { en: '?', zh: '？', ar: '؟', es: '?', fr: '?' };

function contradictionBlock(c: DraftContradiction, locale: Locale): string {
  const line = (label: string, price: Money, quantity: number) =>
    `<div><span class="muted">${esc(label)}</span> <b><bdi>${esc(show.money(locale, price))}</bdi></b> <span class="muted">${
      esc(t(locale, 'inbox.draft.contradicts.for', { qty: show.quantity(locale, quantity) }))}</span></div>`;
  return `<div class="held-then">
      ${line(t(locale, 'inbox.draft.contradicts.before', { date: show.date(locale, c.before.at) }), c.before.price, c.before.quantity)}
      ${line(t(locale, 'inbox.draft.contradicts.now'), c.now.price, c.now.quantity)}
      ${c.largerQuantity ? `<div class="muted">${esc(t(locale, 'inbox.draft.contradicts.larger'))}</div>` : ''}
    </div>`;
}

function voiceBubble(locale: Locale, m: TimelineMessage, conversationId: string): string {
  const heardNothing = m.text.trim() === '';
  /**
   * G13 — THE RECORDING ITSELF. M34 asks her to type what the buyer said about
   * a note she had no way to hear: the provider's handle for the audio lived
   * only in the job that processed it. `preload="none"` so a conversation of
   * twenty notes does not fetch twenty files from WhatsApp to render a page.
   */
  const player = m.id && m.playable
    ? `<audio class="voiceplay" controls preload="none" src="/app/inbox/${encodeURIComponent(conversationId)}/voice/${encodeURIComponent(m.id)}"></audio>`
    : m.id ? `<div class="muted heard-label">${esc(t(locale, 'voice.noRecording'))}</div>` : '';
  const body = heardNothing
    ? `<div class="unheard-line muted">${icon('voice', 'mi')}${esc(t(locale, 'voice.notHeard'))}</div>`
    // The SPOKEN words keep pre-wrap — a buyer's line breaks are his. The
    // wrapper must not: `.bubble` is pre-wrap for exactly that reason, and a
    // multi-element bubble would render this file's own indentation as blank
    // lines inside it.
    : `<div class="said" dir="auto">${esc(m.text)}</div>`;
  // "Heard as" over "She could not make out the words" contradicts itself, so
  // when there is nothing to label the line speaks for itself.
  const label = heardNothing ? null
    : m.heard === 'voice_corrected' ? t(locale, 'voice.corrected') : t(locale, 'voice.heardAs');
  return `<div dir="auto" class="bubble voiced">`
    + (label ? `<div class="heard-label muted">${icon('voice', 'mi')}${esc(label)}</div>` : '')
    + player
    + body
    + (m.originalTranscript ? `<div class="orig muted" dir="auto">${esc(m.originalTranscript)}</div>` : '')
    + (m.id ? `<details class="fixheard"><summary>${esc(t(locale, 'voice.correct'))}</summary>`
        + `<form method="post" action="/app/inbox/${encodeURIComponent(conversationId)}/heard">`
        + `<input type="hidden" name="messageId" value="${esc(m.id)}" />`
        + `<textarea name="heard" rows="2" placeholder="${esc(t(locale, 'voice.correctPlaceholder'))}">${esc(heardNothing ? '' : m.text)}</textarea>`
        + `<button class="btn" type="submit">${esc(t(locale, 'autonomy.save'))}</button>`
        + `</form>`
        // G13 — her words are words she wants answered. This runs the ordinary
        // turn on them; nothing about it skips a guard or a price rule.
        + (m.heard === 'voice_corrected'
          ? `<form method="post" action="/app/inbox/${encodeURIComponent(conversationId)}/answer-now" class="answernow">`
            + `<input type="hidden" name="messageId" value="${esc(m.id)}" />`
            + `<button class="btn send" type="submit">${esc(t(locale, 'voice.answerNow'))}</button>`
            + `</form>`
          : '')
        + `</details>` : '')
    + `</div>`;
}

/** ── Conversation detail ─────────────────────────────────────────────────── */

export type TimelineMessage = {
  direction: 'inbound' | 'outbound';
  text: string;
  at: Date | null;
  /** R1 (0132) — an e-mail whose sender could not be confirmed: said under it, so it is read as possibly not theirs. */
  unconfirmed?: true;
  /**
   * M34 — how these words reached us. 'voice' means the buyer spoke and this is
   * what was heard; 'voice_corrected' means the owner has since said what he
   * actually said, and HER words are the text above. A spoken message reads
   * differently from a typed one, and pretending otherwise is what let an
   * unheard question be answered confidently.
   */
  heard?: 'voice' | 'voice_corrected' | undefined;
  /**
   * D4 — WHO wrote this. An outbound message the OWNER typed was signed with
   * her employee's name, so a conversation she had taken over read as though
   * the employee had said it. Read from the outbound row's own `origin`; absent
   * on a message from before outbound rows carried one, which reads as hers.
   */
  by?: 'owner' | 'employee' | 'outreach' | undefined;
  /** The unedited machine reading, kept when the owner has corrected it. */
  originalTranscript?: string | null | undefined;
  /** Message id, so the owner can correct what was heard. */
  id?: string | undefined;
  /**
   * G2c — something she cannot read arrived: a document, a video, a location.
   * The bubble names it, and shows his caption when he wrote one, so a file
   * never reads as a line he typed.
   */
  received?: ReceivedKind | undefined;
  /** CH7 — the catalogue product a shared post or story was matched to. */
  about?: string | undefined;
  /** G13 — the provider still has a handle for this audio, so it can be played. */
  playable?: boolean | undefined;
  /** Phase 2d — a product photo that left, by the address Nomi serves it at (`/media/<token>`). */
  photo?: string | undefined;
  /** 0247 — a file or a voice message that left, by the address Nomi serves it at (`/media/<token>/<name>`). */
  file?: { readonly path: string; readonly name: string; readonly audio: boolean } | undefined;
  /** How far a message that left got, by the channel's own receipt: absent where the channel gave none. */
  delivery?: 'sent' | 'delivered' | 'read' | undefined;
};

/** 0247 — a file or a voice message that left: a player for sound, a named door for a file. */
function sentFileBubble(locale: Locale, f: NonNullable<TimelineMessage['file']>): string {
  if (f.audio) return `<div class="bubble sent-photo sent-file sent-voice"><audio controls preload="none" src="${esc(f.path)}" aria-label="${esc(t(locale, 'conv.sent.voice'))}"></audio></div>`;
  return `<div class="bubble sent-photo sent-file"><a href="${esc(f.path)}" download="${esc(f.name)}">${icon('file', 'mi')}<bdi>${esc(f.name)}</bdi></a></div>`;
}

/** Phase 2d — a picture that left, drawn only when it is a photo Nomi serves: its path from the root, or null. */
export const sentPhotoPath = (imageUrl: string | null | undefined): string | null => {
  const m = /\/media\/([A-Za-z0-9_-]{32,})$/.exec(imageUrl ?? '');
  return m ? `/media/${m[1]}` : null;
};

/** M16.2c — the human control-plane event kinds, in conversation_events. */
export type HumanActionType = 'takeover' | 'owner_reply' | 'resume_ai' | 'draft_resolved' | 'handed_to';
const HUMAN_ACTION_TYPES = ['takeover', 'owner_reply', 'resume_ai', 'draft_resolved', 'handed_to'] as const;

/**
 * "What happened last?" — the latest human action on this conversation, from
 * conversation_events. Read-only, and deliberately NARROW: actor + kind + time
 * only. No message body, no buyer PII — just enough to answer "who touched this
 * and when".
 */
export type LastHumanAction = {
  readonly type: HumanActionType;
  readonly actor: string | null;
  readonly at: Date | null;
  /** G12 — for a hand-off, the colleague it went TO. */
  readonly to?: string | null;
};

export type ConversationDetail = {
  readonly waitingReply?: boolean;
  readonly conversationId: string;
  /**
   * 0128 — the model provider refuses for billing right now (Nomi's own
   * account with it is out of credit): the page says so while it lasts.
   * Absent = it answers.
   */
  readonly providerRefusing?: boolean;
  readonly buyer: string | null;
  /**
   * A5 — which assistant answers this conversation. Named only when the
   * business has more than one: with one, saying so tells her nothing.
   */
  readonly answeredBy?: string | null;
  /**
   * A5.2 — the name every sentence on THIS page says: the conversation's own
   * assistant, else the main one. Null when the business has no row yet.
   */
  readonly assistantName?: string | null;
  /**
   * A5.4 — who she could hand this buyer to: every live assistant, with the one
   * answering now marked. Present only when there is more than one.
   */
  readonly assistantChoices?: readonly { readonly id: string; readonly name: string; readonly role: string; readonly main: boolean; readonly current: boolean }[];
  /** Rule 154 — who answers, by job, where there is more than one assistant (every one of them is Nomi). */
  readonly answeredJob?: { readonly role: string; readonly main: boolean } | null;
  readonly country: string | null;
  readonly status: InboxStatus;
  /** The fix wave (V1-220) — `sku`: the product's own code, so the card reads "ZX-300" as the code. Optional for fixtures. */
  /** `unit`: the product's own unit ("item" for a shop, "pcs" for a factory); absent, pieces. */
  readonly product: { readonly id?: string | null; readonly name: string | null; readonly nameZh: string | null; readonly sku?: string | null; readonly unit?: string | null };
  readonly quantity: number | null;
  readonly quote: { readonly productId?: string | null; readonly unit?: string | null; readonly appliedRules?: readonly string[]; unitPrice: Money; total: Money; quantity: number } | null;
  /**
   * M35.1 — the buyer proof link for this conversation's quote. `quoteId` is
   * null when there is nothing to prove yet; `token` is null until the owner
   * issues one. She is the only person who can create or revoke it.
   */
  readonly proof: {
    readonly quoteId: string | null; readonly token: string | null;
    /** G11 — the link as a BUYER would open it. Null when no public address is set. */
    readonly url?: string | null;
  };
  readonly order: {
    status: string; reference: string; total: Money | null; id: string;
    /**
     * Phase 2c — the order's proforma link: whether the order has what a proforma needs, its live token, and (filled
     * by the route, as the price link's) the link as the customer opens it — null when no public address is set.
     */
    proforma?: { readonly ready: boolean; readonly token: string | null; readonly url?: string | null };
    /** 0226 — the issued invoice made from this order, if one: a door to it, and a Send where the workspace sends invoices. */
    invoice?: { readonly id: string; readonly key: string; readonly owed: string; readonly currency: string } | null;
  } | null;
  /** CC-25 — one window of the transcript (the newest, unless `transcript.older`), oldest first. */
  readonly messages: readonly TimelineMessage[];
  /**
   * CC-25 — which window `messages` is. `earlier` is the cursor for the
   * messages before it (null when it starts the conversation); `older` marks a
   * window further back than the newest. Absent reads as the newest window with
   * nothing before it, which is what a fixture built before CC-25 describes.
   */
  readonly transcript?: { readonly earlier: string | null; readonly older: boolean };
  readonly pendingDraft: {
    draftId: string; draftText: string; capability: string;
    /**
     * G7a — why her own rules held it, when they did. Read from the
     * `draft_pending` event the turn wrote beside the draft; absent for a
     * draft that waited only because the capability is in draft.
     */
    heldBecause?: HoldReason | null;
    /** G7b — the price he already has, beside the one this draft states. */
    contradicts?: DraftContradiction | null;
    /** G8 — the owner's words that kept stopping a reply she could not write. */
    forbidden?: readonly string[];
    /** B3 — the taught answer's prices that are not on the price list today. */
    stalePrices?: readonly string[];
    /**
     * The buyer has already had the AI disclosure, sent in place of this text
     * because he asked what he was talking to and this did not say. The card
     * says so, and the approval path refuses to send this wording unchanged.
     */
    disclosureSent?: boolean;
    /**
     * 2026-09-30 — it would have gone alone, but the customer's language has
     * no signed-off sentence saying who is answering: unread (es, fr) or none
     * at all. The card names the language and why.
     */
    withheld?: { readonly reason: 'disclosure_not_reviewed' | 'language_without_disclosure' | 'language_new' | 'language_withdrawn' | 'strict_unapproved'; readonly language: string }
      // 0226 — an invoice reminder the sweep could not send alone: the invoice's key and why it waits.
      | { readonly reason: ReminderWithheld; readonly key: string }
      // G4 — a workspace that signed itself up has not earned sending alone yet.
      // LG — nobody can tell which language the customer writes in.
      | { readonly reason: 'not_earned' | 'first_quote' | 'language_unknown' | 'language_latin_arabic' | 'owner_follow_up' | 'order_facts' } | null;
    /** CC-24 — the owner's edit of this draft, kept when its send was refused. */
    ownerEdit?: string | null;
    /** G10 — the language the reply is in (two letters), when the turn knew it. */
    language?: string | null;
    /** 0229 — the step of the owner's procedure this reply does. */
    procedure?: { readonly title: string; readonly step: number; readonly of: number; readonly do?: string } | null;
    /** G10 — the owner's translation of it, kept on the draft; never sent. */
    translation?: { readonly text: string; readonly locale: string } | null;
    /**
     * 5.5 — an `order_facts` draft's record of which of its own figures the verified Shopify order holds, and the
     * order's name (src/pipeline/orderSourced.ts). The reading names the order as their source; nothing else of the
     * order is kept. Absent or null: those figures read as having no source.
     */
    orderSourced?: OrderSourced | null;
  } | null;
  /** CC-24 — the owner's own reply, kept when it was refused before it could be queued. */
  readonly ownerUnsentReply?: string | null;
  /** S1 (0195) — the workspace's saved replies in use, offered in the reply box (titles only: the words are put in by the server). */
  readonly savedReplies?: readonly { readonly id: string; readonly title: string }[];
  readonly ownership: ConversationOwnership;
  /** R2 (0106) — the owner marked this conversation "this is me testing": it counts toward nothing. */
  readonly ownerTesting?: boolean;
  /** 0245 — set aside: snoozed until a time, or done until the customer writes again. */
  readonly setAside?: { readonly kind: 'snoozed'; readonly until: Date } | { readonly kind: 'done' } | null;
  /** Rule 176 — quiet after a polite close to a customer not here to buy: until when. */
  readonly quiet?: { readonly until: Date } | null;
  /** Jury fix C7 (0248) — the sender is set aside as spam, blocked or not a customer. */
  readonly notCustomer?: NotCustomerKind | null;
  /** 0245 — the team's own notes in this conversation: never sent. */
  readonly notes?: readonly StaffNote[];
  /** Phase 5 — the assistant is at work on the customer's newest message (`assistantWorking`, live.ts). */
  readonly working?: boolean;
  /**
   * Jury fix D4 — why Send would be refused right now, if it would (`ownerSendVerdict`, the question the act route
   * asks when Send is pressed). Present, the card's Send is switched off with this reason beside it. Display only:
   * the route still asks the same question, and the gate still decides.
   */
  readonly sendOff?: 'window_closed' | 'not_allowlisted' | 'opted_out' | null;
  /** M47/G12 — WHICH human holds it, raw. The ownership model reads it; this names it. */
  readonly heldBy?: string | null;
  /**
   * M22 — messages in THIS conversation that never reached the buyer. The
   * evidence is `outbound_messages.cancel_reason`, written by the worker when
   * `gateOutbound` refused; nothing here re-decides anything.
   */
  readonly refusals: readonly Refusal[];
  /**
   * 0052 — messages the provider was asked to send and never answered about.
   * Nobody can say whether the buyer has them, so they wait here for a person:
   * the one decision this product will not make on her behalf, because both
   * answers can reach him.
   */
  readonly uncertainSends: readonly UncertainSend[];
  readonly handoffReasons: readonly string[];   // unresolved problem-signal kinds
  /**
   * 0076 — the deletion request noted from this buyer's message, while it waits
   * for the owner; and one the owner already recorded. They outlive the
   * hand-off's reason, which handing the conversation back clears. Optional so
   * a detail built before 0076 (a fixture, the sandbox) still types.
   */
  readonly deletionAsk?: { readonly askedAt: Date } | null;
  readonly deletionRecorded?: { readonly askedAt: Date } | null;
  /**
   * 0080 — the order this customer said yes to, waiting for the owner's tap.
   * Optional so a detail built before 0080 (a fixture, the sandbox) still types.
   */
  readonly orderProposal?: PendingProposal | null;
  /** 0226 — the workspace sends invoices from Nomi: the order-confirmed preview names the next step, the order's invoice has a Send. */
  readonly invoiceSending?: boolean;
  /** 2026-10-14 — a reply that may be a yes the list did not know: their words, and the last price they were given. */
  readonly maybeYes?: {
    readonly said: string | null;
    readonly offer: {
      readonly productName: string; readonly quantity: number; readonly unit: string;
      readonly unitPrice: Money; readonly total: Money; readonly givenAt: string;
    } | null;
    /** On PR 345 — the buyer's e-mail on record, to prefill the order the owner may prepare from here. */
    readonly email?: string | null;
  } | null;
  /** M34 — why a voice note could not be heard, when one could not. */
  readonly unheardReason: string | null;
  /**
   * G2c — what arrived that she could not read, when something did. Optional
   * so a detail built before G2c (a test fixture, the sandbox) still types.
   */
  readonly unreadable?: UnreadableKind | null;
  /** CH7a — the link of what arrived (a shared post, a story), when the provider gave one. */
  readonly unreadableRef?: string | null;
  /** CH7 — the caption of the shop's own post or story it was about, when one was read and named no product. */
  readonly unreadableCaption?: string | null;
  readonly lastHumanAction: LastHumanAction | null;
  /**
   * G9b — who works here, so an actor id is read as a NAME. Actor columns
   * hold person ids since G9b; a raw uuid on her screen is not a name.
   */
  readonly people?: readonly Person[];
  /** 0250 (jury fix C9) — the other people on the team who have this conversation open now, by name. */
  readonly viewers?: readonly string[];
  /**
   * Phase D — which taught facts supported her most recent reply, by LABEL.
   * Answers "why did she say that?" from the M13 usage audit
   * (conversation_events 'knowledge_used' → product_knowledge). Read-only, and
   * empty when she answered without leaning on anything taught.
   */
  readonly knowledgeUsed: readonly string[];
  /**
   * Phase 9 (V1-221) — the claims this workspace confirmed ("certification:CE"),
   * so the card can say when a reply states one that was not. Absent reads as none.
   */
  readonly claimsAllowed?: readonly string[];
  /**
   * M43b — the rate SHE stated, or null.
   *
   * Carried on the read model rather than fetched by the renderer, because the
   * DATE has to travel with the converted figure: a rate is only trustworthy
   * beside the day she set it, and a renderer that had to look it up would
   * eventually show one without the other.
   */
  readonly rate: OwnerRate | null;
  /**
   * M44 — why the most recent quote promised no delivery date.
   *
   * The BUYER is told nothing about her calendar; this is the owner's own
   * explanation, on the screen where she would otherwise wonder why a lead time
   * she has always quoted went missing.
   */
  readonly leadTimeBlocked: { readonly label: string; readonly from: Date; readonly to: Date } | null;
  /**
   * G8 — on her latest turn, a word the owner forbade was found in the owner's
   * OWN text (her taught answer, or the order-status line), so that text was
   * not sent. Not the employee's failure, and not counted as one; shown so she
   * can fix the answer.
   */
  readonly herWords?: readonly { readonly path: 'order_status' | 'taught_answer'; readonly terms: readonly string[] }[];
  /**
   * M45 — this buyer asked for a sample, and whether she has stated a policy.
   *
   * `policyStated: false` is the case worth showing: Nomi said nothing about
   * samples because there was nothing of hers to say, and the buyer is
   * waiting. The card names the next thing to tap.
   */
  /** `samplesPage` — audit B14: false for a shop, a brand or an agency, which has no Samples page to send the owner to. */
  readonly sampleAsked: { readonly policyStated: boolean; readonly samplesPage?: boolean } | null;
  /** The design pass — the conversation's channel, for the card's "goes on …". Optional so fixtures still type. */
  readonly channel?: string;
  /** Phase 2d (0152) — the product photos the owner may send here; none on a channel that cannot carry a picture. */
  readonly photos?: readonly { readonly productId: string; readonly name: string; readonly nameZh: string | null; readonly token: string }[];
  /** Part B (5.3) — the products of the linked WhatsApp catalogue a card may carry now; WhatsApp only. */
  readonly productCards?: readonly { readonly productId: string; readonly name: string; readonly price: string; readonly currency: string }[];
  /**
   * G5b — the newest reply, when it waited past the day its channel allows and
   * was marked expired: shown for what it was, never offered to send.
   */
  readonly expiredDraft?: { readonly text: string } | null;
  /**
   * The design pass — what the newest turn read, for the approval card's
   * "Understood" and "How … read this". Read from the turn's own replay row
   * (`turns.analysis`, `turns.own_understanding`) and the quote it priced.
   * Optional so a detail built before it (a fixture, the sandbox) still types.
   */
  readonly reading?: CardReading | null;
  /**
   * THE WARMTH RUN, phase 5 — the catch-up strip's rows (`loadCatchUp`): the
   * customer's face, where they write, what they bought and spent, and the
   * rows the state of play is decided from. Set by the route. Absent (a
   * fixture, a conversation with no customer on record) the strip is the name
   * and who holds the conversation, as the header always said.
   */
  readonly catchUp?: CatchUp | null;
  /** The names of the Shopify orders verified in this conversation (`shopify_order_lookups`): a mention of one is drawn as a chip. */
  readonly shopifyOrders?: readonly string[];
  /** Rule 179 — while it waits for a person: the brief drawn from the record (db/handoffBrief.ts). */
  readonly brief?: HandoffBrief | null;
};

export type CardReading = {
  /** The analysis's `primary_intent`; null on a turn no model read (fast path). */
  readonly intent: string | null;
  readonly quantity: { readonly value: number; readonly unit: string } | null;
  /** The language the customer wrote in, as the analysis detected it. */
  readonly language: string | null;
  /** The fields a second, separate reading differed on; null when there was none to compare. */
  readonly differsOn: readonly ReadingField[] | null;
  readonly quote: ReadingQuote | null;
};

/** The analysis fields the card reads, from a stored turn; nothing else is trusted. */
function cardReadingOf(
  analysis: Record<string, unknown> | null, own: unknown,
  q: { unit_price_usd: string; total_usd: string; quantity: number; discount_pct: string; lead_time_days: number | null; moq: number | null } | undefined,
): CardReading {
  const intent = analysis?.['intent'] as Record<string, unknown> | undefined;
  const language = analysis?.['language'] as Record<string, unknown> | undefined;
  const qty = intent?.['quantityMentioned'] as { value?: unknown; unit?: unknown } | null | undefined;
  return {
    intent: typeof intent?.['primary'] === 'string' ? intent['primary'] : null,
    quantity: qty && typeof qty.value === 'number' ? { value: qty.value, unit: typeof qty.unit === 'string' ? qty.unit : '' } : null,
    language: typeof language?.['detected'] === 'string' ? language['detected'] : null,
    differsOn: differsOn(own),
    quote: q ? {
      unitPrice: numeralOfDecimal(decimal(q.unit_price_usd)), total: numeralOfDecimal(decimal(q.total_usd)), quantity: q.quantity,
      discountPct: Number(q.discount_pct), leadTimeDays: q.lead_time_days, moq: q.moq,
    } : null,
  };
}

export async function loadConversationDetail(
  db: Db, businessIdRaw: string, conversationId: string,
  /**
   * Injected, like every other clock on this surface. It was `new Date()`
   * inside the loader, which is the shape that produces a test passing all day
   * and failing once at a boundary — and the shape this repo already avoids
   * everywhere else: the ROUTE reads the clock, the loader is given it.
   */
  now: Date = new Date(),
  /**
   * CC-25 — the request's `before`, as it arrived: the cursor for an older
   * window of the transcript. Anything that is not one is the newest window.
   */
  before: unknown = null,
): Promise<ConversationDetail | null> {
  const bid = parseBusinessId(businessIdRaw);
  // An address that cannot name a conversation is not found — it used to reach
  // Postgres as a uuid it could not parse, and came back as the crash page.
  if (!bid.ok || !UUID.test(conversationId)) return null;

  return withTenantTx(db, bid.value, async (tx) => {
    const head = (await sql<{
      id: string; buyer: string | null; country: string | null;
      product_id: string | null; name_zh: string | null; name: string | null; sku: string | null; unit: string | null; qty: number | null;
      waiting_reply: boolean; assigned_to: string | null; closed_at: Date | null; pending: number;
      answered_by: string | null; answered_role: string | null; answered_main: boolean | null; assistants: number; owner_unsent_reply: string | null; channel: string; owner_testing: boolean;
      snoozed: boolean; snoozed_until: Date | null; done: boolean; not_customer_kind: string | null; quiet_until: Date | null;
    }>`
      select ${UNANSWERED} as waiting_reply, cl.not_customer_kind, case when cs.quiet_until > now() then cs.quiet_until end as quiet_until, ${IS_SNOOZED} as snoozed, c.snoozed_until, ${IS_DONE} as done, c.id, c.channel, cl.display_name as buyer, cl.country, p.id::text as product_id, p.name_zh, p.name, p.sku, p.unit,
             cs.inquiry_quantity as qty, c.assigned_to, c.closed_at, c.owner_unsent_reply, c.owner_testing,
             -- A5: the conversation's own assistant; one that started before
             -- there was a second belongs to the main one.
             -- Phase 9 (V1-005) — the name only once chosen (rule 7, chosenName):
             -- the row's default name said "Lily drafted" before the owner had chosen it.
             coalesce(
               (select ${chosenName('a')} from assistants a where a.id = c.assistant_id),
               (select ${chosenName('a')} from assistants a
                 where a.business_id = c.business_id and a.is_default and a.archived_at is null)) as answered_by,
             -- Rule 154 — every assistant is Nomi: the page tells them apart by job (assistantJob).
             (select a.role from assistants a where a.id = coalesce(c.assistant_id,
               (select d.id from assistants d where d.business_id = c.business_id and d.is_default and d.archived_at is null))) as answered_role,
             (select a.is_default from assistants a where a.id = coalesce(c.assistant_id,
               (select d.id from assistants d where d.business_id = c.business_id and d.is_default and d.archived_at is null))) as answered_main,
             (select count(*)::int from assistants a
               where a.business_id = c.business_id and a.archived_at is null) as assistants,
             (select count(*)::int from drafts d where d.conversation_id = c.id and d.status = 'pending') as pending
        from conversations c
        left join clients cl on cl.id = c.client_id
        left join conversation_state cs on cs.conversation_id = c.id
        left join products p on p.id = cs.identified_product_id
       where c.id = ${conversationId} limit 1
    `.execute(tx)).rows[0];
    if (!head) return null;

    // M34 — `transcription` holds the ORIGINAL machine reading and is never
    // overwritten (archive, never erase); `text_content` holds the words in
    // force. They differ exactly when the owner has corrected a transcript,
    // which is how the surface can show both.
    //
    // CC-25 — the NEWEST window, not the oldest two hundred: on a long thread
    // the question she was about to answer was not on the page at all.
    const transcript = await loadTranscriptWindow(tx, head.id, before);
    const messages = transcript.rows
      // G2c — something she could not read is SHOWN, named, even with no
      // caption: a file the buyer sent must not be invisible to the owner. A
      // reaction or a sticker is recorded and left out — nothing was asked.
      .filter((m) => m.text_content !== null || m.input_type === 'voice' || receivedOf(m.received) !== null)
      .map((m): TimelineMessage => {
        const spoken = m.input_type === 'voice' || m.input_type === 'voice_transcribed';
        const corrected = spoken && m.transcription !== null && m.transcription !== m.text_content;
        const received = m.input_type === 'unknown' ? receivedOf(m.received) : null;
        return {
          direction: m.direction === 'inbound' ? 'inbound' : 'outbound',
          text: m.text_content ?? '',
          at: m.sent_at,
          ...(m.origin === 'owner' || m.origin === 'outreach' ? { by: m.origin } : {}),
          ...(spoken ? { heard: corrected ? 'voice_corrected' as const : 'voice' as const, id: m.id } : {}),
          ...(corrected ? { originalTranscript: m.transcription } : {}),
          ...(received ? { received } : {}),
          ...(received && m.about ? { about: m.about } : {}),
          // G13 — a note recorded before 0043 has no handle, and says so.
          ...(spoken && m.media ? { playable: true } : {}),
          ...(m.direction === 'inbound' && m.sender === 'unconfirmed' ? { unconfirmed: true as const } : {}),
          ...(m.direction === 'outbound' && m.input_type === 'image' && sentPhotoPath(m.image_url) ? { photo: sentPhotoPath(m.image_url)! } : {}),
          ...(m.direction === 'outbound' && m.input_type === 'image' && sentFile(m.image_url) ? { file: sentFile(m.image_url)! } : {}),
          ...(m.direction === 'outbound' && (m.delivery === 'sent' || m.delivery === 'delivered' || m.delivery === 'read') ? { delivery: m.delivery } : {}),
        };
      });

    const q = (await sql<{
      unit_price_usd: string; total_usd: string; quantity: number; product_id: string; currency: string;
      lead_time_withheld: { label?: unknown; from?: unknown; to?: unknown } | null;
      discount_pct: string; lead_time_days: number | null; moq: number | null; applied_rules: string[]; unit: string | null;
    }>`
      select q.unit_price_usd, q.total_usd, q.quantity, q.product_id, q.currency, q.lead_time_withheld,
             q.discount_pct, q.lead_time_days, p.moq, q.applied_rules, p.unit
        from quotes q left join products p on p.id = q.product_id
       where q.conversation_id = ${conversationId} order by q.created_at desc limit 1
    `.execute(tx)).rows[0];

    // The design pass — what the newest turn read, from its own replay row.
    const turn = (await sql<{ analysis: Record<string, unknown> | null; own_understanding: unknown }>`
      select analysis, own_understanding from turns
       where conversation_id = ${conversationId} order by created_at desc limit 1
    `.execute(tx)).rows[0];

    // G4 — the BUYER's latest order, not only one confirmed in this
    // conversation. Confirming closes the conversation; when he writes again
    // weeks later it is a new one, and the owner reading his "where is my
    // order?" must see — and reach — the order he is asking about.
    const o = (await sql<{ id: string; status: string; order_reference: string; total_value_usd: string | null; currency: string;
      proforma_token: string | null; proforma_ready: boolean }>`
      select o.id::text as id, o.status, o.order_reference, o.total_value_usd, o.currency, o.proforma_token,
             -- Phase 2c — what a proforma needs (\`proformaText\`): a price, the owner's payment terms, a delivery term.
             (o.agreed_unit_price_usd is not null and o.total_value_usd is not null
              and o.payment_terms is not null and o.incoterm is not null) as proforma_ready from orders o
       where o.client_id = (select client_id from conversations where id = ${conversationId})
       order by o.created_at desc limit 1
    `.execute(tx)).rows[0];

    // G7a/G7b — why her rules held it, and the prices behind that, from the
    // `draft_pending` event the turn wrote beside THIS draft.
    const draft = (await sql<{
      id: string; draft_text: string; capability: string; owner_edit: string | null; pending: Record<string, unknown> | null;
      translation: string | null; translation_locale: string | null; sourced: unknown;
    }>`
      select d.id, d.draft_text, d.capability, d.owner_edit, d.translation, d.translation_locale,
             (select e.payload from conversation_events e
               where e.conversation_id = d.conversation_id and e.type = 'draft_pending'
                 and e.payload->>'draftId' = d.id::text
               order by e.id desc limit 1) as pending,
             (select e.payload from conversation_events e
               where e.conversation_id = d.conversation_id and e.type = 'order_sourced'
                 and e.payload->>'draftId' = d.id::text
               order by e.id desc limit 1) as sourced
        from drafts d where d.conversation_id = ${conversationId} and d.status = 'pending'
       order by d.created_at desc, d.id desc limit 1
    `.execute(tx)).rows[0];

    // G5b — the newest reply, if the day its channel allows ran out while it waited.
    const expired = (await sql<{ status: string; draft_text: string }>`
      select status, draft_text from drafts where conversation_id = ${conversationId}
       order by created_at desc, id desc limit 1`.execute(tx)).rows[0];

    // M22 — what did not reach this buyer. Read through the shared loader, so
    // the conversation, the inbox tab and Today can never disagree. Inside THIS
    // transaction: its own would hold a second connection (the connection cliff).
    const refusals = await loadRefusals(tx, businessIdRaw, { conversationId });
    const uncertainSends = await loadUncertainSends(tx, businessIdRaw, { conversationId });

    // Takeover reason (M16.1): unresolved PROBLEM signals — stored data, no classifier.
    const signalRows = (await sql<{ kind: string; payload: Record<string, unknown> | null }>`
      select kind, payload from conversation_signals
       where conversation_id = ${conversationId} and resolved_at is null
    `.execute(tx)).rows;
    const handoffReasons = signalRows.map((r) => r.kind).filter((k) => PROBLEM_KINDS.has(k));
    const maybeRow = signalRows.find((r) => r.kind === 'maybe_confirmation');
    const maybeYes = maybeRow ? {
      said: typeof maybeRow.payload?.['said'] === 'string' ? maybeRow.payload['said'] as string : null,
      offer: (maybeRow.payload?.['offer'] ?? null) as NonNullable<ConversationDetail['maybeYes']>['offer'],
      email: (await sql<{ email: string | null }>`select cl.email from clients cl
        join conversations c on c.client_id = cl.id where c.id = ${conversationId}`.execute(tx)).rows[0]?.email ?? null,
    } : null;
    // M34 — WHY she could not hear it decides what the owner should do about
    // it, so the reason travels to the surface rather than collapsing into
    // "something went wrong".
    const unheardReason = signalRows.find((r) => r.kind === 'audio_unheard')
      ? String((signalRows.find((r) => r.kind === 'audio_unheard')!.payload ?? {})['reason'] ?? 'transcription_failed')
      : null;
    // G2c — and WHAT arrived that she could not read, so the owner knows what
    // to go and look at rather than only that something went wrong.
    const unreadableRow = signalRows.find((r) => r.kind === 'media_unreadable');
    const unreadable = unreadableRow
      ? (unreadableOf(String((unreadableRow.payload ?? {})['received'] ?? 'other')) ?? 'other')
      : null;
    // CH7a — the post's or story's own link, when the provider gave one: only
    // an https address on Meta's own hosts is ever made a door.
    const unreadableRef = refOf((unreadableRow?.payload ?? {})['ref']);
    // CH7 — and what the shop's own post says, when it was read and named no one product.
    const capRaw = (unreadableRow?.payload ?? {})['caption'];
    const unreadableCaption = typeof capRaw === 'string' && capRaw.trim() ? capRaw.slice(0, 600) : null;

    // M16.2c "what happened last?": the latest human action — kind + actor + time
    // only. payload->>'actor' is a human/agent id, never buyer data; no body read.
    const lastAct = (await sql<{ type: string; actor: string | null; to: string | null; at: Date | null }>`
      select type, payload->>'actor' as actor, payload->>'to' as to, created_at as at
        from conversation_events
       where conversation_id = ${conversationId}
         and type in ('takeover', 'owner_reply', 'resume_ai', 'draft_resolved', 'handed_to')
       order by created_at desc, id desc limit 1
    `.execute(tx)).rows[0];
    const lastHumanAction: LastHumanAction | null =
      lastAct && (HUMAN_ACTION_TYPES as readonly string[]).includes(lastAct.type)
        ? { type: lastAct.type as HumanActionType, actor: lastAct.actor, to: lastAct.to, at: lastAct.at }
        : null;

    // Phase D: the taught facts behind her latest reply — the M13 usage audit,
    // joined to its labels. No new storage; both tables already exist.
    const knowledgeUsed = (await sql<{ label: string }>`
      select k.label
        from conversation_events e
        join lateral jsonb_array_elements_text(e.payload->'ids') as kid(id) on true
        join product_knowledge k on k.id = kid.id::uuid
       where e.conversation_id = ${conversationId} and e.type = 'knowledge_used'
         and e.id = (select max(id) from conversation_events
                      where conversation_id = ${conversationId} and type = 'knowledge_used')
       limit 6
    `.execute(tx)).rows.map((r) => r.label);

    const quoteUnit = q ? moneyFromRow(q.unit_price_usd, q.currency) : null;
    const quoteTotal = q ? moneyFromRow(q.total_usd, q.currency) : null;

    const st = statusOf({ pending: head.pending, assigned_to: head.assigned_to, closed_at: head.closed_at });
    return {
      conversationId: head.id, waitingReply: head.waiting_reply, buyer: head.buyer, country: head.country, status: st.status,
      product: { id: head.product_id, name: head.name, nameZh: head.name_zh, sku: head.sku, unit: head.unit }, quantity: head.qty ?? null,
      // G18 — both halves in the quote's OWN currency, and no dollar fallback:
      // a row whose currency this build cannot price is a row it must not put a
      // "$" in front of, so the context line is left off instead.
      quote: quoteUnit && quoteTotal && q ? { productId: q.product_id, unit: q.unit, appliedRules: q.applied_rules, unitPrice: quoteUnit, total: quoteTotal, quantity: q.quantity } : null,
      proof: await loadProofLinkState(tx, conversationId),
      order: o ? {
        id: o.id, status: o.status, reference: o.order_reference,
        total: o.total_value_usd !== null ? moneyFromRow(o.total_value_usd, o.currency) : null,
        proforma: { ready: o.proforma_ready && o.total_value_usd !== null && moneyFromRow(o.total_value_usd, o.currency) !== null, token: o.proforma_token },
        invoice: (await invoicesOfOrder(tx, bid.value, o.id))[0] ?? null,
      } : null,
      messages,
      transcript: { earlier: transcript.earlier, older: transcript.older },
      expiredDraft: expired?.status === 'expired' ? { text: expired.draft_text } : null,
      pendingDraft: draft
        ? { draftId: draft.id, draftText: draft.draft_text, capability: draft.capability,
            heldBecause: isHoldReason(draft.pending?.['heldBecause']) ? draft.pending['heldBecause'] : null,
            contradicts: contradictionOf(draft.pending?.['contradicts']),
            forbidden: stringsOf(draft.pending?.['forbidden']),
            stalePrices: stringsOf(draft.pending?.['stalePrices']),
            disclosureSent: draft.pending?.['disclosureSent'] === true,
            withheld: withheldOf(draft.pending?.['withheld']),
            ownerEdit: draft.owner_edit,
            language: typeof draft.pending?.['language'] === 'string' ? String(draft.pending['language']).slice(0, 8) : null,
            procedure: procedureOf(draft.pending?.['procedure']),
            translation: draft.translation && draft.translation_locale ? { text: draft.translation, locale: draft.translation_locale } : null,
            // 5.5 — only beside a draft that waits because it uses an order.
            orderSourced: withheldOf(draft.pending?.['withheld'])?.reason === 'order_facts' ? orderSourcedOf(draft.sourced) : null }
        : null,
      ownerUnsentReply: head.owner_unsent_reply,
      ownerTesting: head.owner_testing === true,
      setAside: head.snoozed && head.snoozed_until ? { kind: 'snoozed' as const, until: head.snoozed_until } : head.done ? { kind: 'done' as const } : null,
      notCustomer: notCustomerKindOf(head.not_customer_kind),
      quiet: head.quiet_until ? { until: head.quiet_until } : null,
      notes: (await sql<{ id: string; at: Date; text: string; by: string | null; name: string | null }>`
        select id::text as id, created_at as at, note as text, written_by as by, written_name as name from conversation_notes
         where conversation_id = ${conversationId}::uuid order by created_at, id limit 200`.execute(tx)).rows,
      ownership: ownershipOf(head.assigned_to),
      heldBy: head.assigned_to,
      answeredBy: head.assistants > 1 ? head.answered_by : null,
      answeredJob: head.assistants > 1 && head.answered_role ? { role: head.answered_role, main: head.answered_main === true } : null,
      assistantName: head.answered_by,
      ...(head.assistants > 1 ? { assistantChoices: (await sql<{ id: string; name: string; role: string; main: boolean; current: boolean }>`
        select a.id::text as id, a.name, a.role, a.is_default as main,
               a.id = coalesce((select c.assistant_id from conversations c where c.id = ${conversationId}),
                               (select d.id from assistants d
                                 where d.business_id = a.business_id and d.is_default and d.archived_at is null)) as current
          from assistants a
         where a.business_id = ${bid.value}::uuid and a.archived_at is null
         order by a.is_default desc, a.created_at`.execute(tx)).rows } : {}),
      refusals,
      uncertainSends,
      handoffReasons,
      deletionAsk: await waitingAskOf(tx, conversationId).then((a) => (a ? { askedAt: a.askedAt } : null)),
      deletionRecorded: await buyerDeletionOf(tx, conversationId)
        .then((r) => (r?.state === 'open' ? { askedAt: r.askedAt } : null)),
      orderProposal: await pendingProposalOf(tx, conversationId),
      invoiceSending: await invoiceSendingOn(tx, bid.value),
      maybeYes,
      unheardReason,
      unreadable,
      unreadableRef,
      unreadableCaption,
      rate: await loadCurrentRate(tx, bid.value),
      leadTimeBlocked: withheldFrom(q?.lead_time_withheld ?? null),
      herWords: await herWordsOf(tx, conversationId),
      sampleAsked: await sampleAsk(tx, bid.value, conversationId),
      lastHumanAction,
      people: (await sql<{ id: string; name: string; is_owner: boolean }>`
        select id::text as id, name, is_owner from people
         where business_id = ${bid.value}::uuid and archived_at is null`.execute(tx))
        .rows.map((p) => ({ id: p.id, name: p.name, isOwner: p.is_owner })),
      knowledgeUsed,
      claimsAllowed: (await tenantRepos(tx, bid.value).catalog.claimsPolicy(head.product_id ?? null)).filter((c) => c.allowed).map((c) => `${c.kind}:${c.claimKey}`),
      channel: head.channel,
      // Phase 2d — the photos the owner can send here: only on a channel that carries a picture.
      photos: PHOTO_CHANNELS.includes(head.channel) ? await productsWithPhotos(tx) : [],
      // Part B (5.3) — and the catalogue products a product card may carry, on WhatsApp only.
      productCards: head.channel === 'whatsapp' ? await sendableCatalogueProducts(tx, bid.value) : [],
      // The quote's figures are read with or without a turn on record.
      reading: cardReadingOf(turn?.analysis ?? null, turn?.own_understanding ?? null, q),
      shopifyOrders: (await sql<{ order_name: string }>`
        select distinct order_name from shopify_order_lookups
         where conversation_id = ${conversationId}::uuid and outcome = 'verified' and order_name is not null`.execute(tx)).rows.map((r) => r.order_name),
      brief: ownershipOf(head.assigned_to) === 'WAITING_HUMAN' ? await loadHandoffBrief(tx, bid.value, conversationId) : null,
    };
  });
}

/** ── Renderers (pure, mobile-first, localized, escaped) ───────────────────── */

/**
 * Phase 5 — the assistant at work, in place: its mark, what it is doing, and three
 * dots that breathe (still for a reader who asked for less motion). A polite
 * status, so a screen reader hears it once. Practice draws the same line.
 */
export const workingLine = (locale: Locale): string => atWork(t(locale, 'conv.working', { name: assistantName(locale) }), true);

// The conversation's own state — only meaningful while SHE holds it. Once a
// human is involved, `statusOf` calls every assigned conversation 'paused',
// which contradicts the ownership the page states; ownership is the truth.
// Phase 4 — waiting is ○ amber, done is ✓ green; paused is neither, and says so in grey.
const statusPill = (locale: Locale, status: InboxStatus, needs: boolean): string =>
  `<span class="pill ${needs ? 'warn' : status === 'paused' ? 'muted' : 'ok'}">${esc(t(locale, `inbox.status.${status}` as MessageKey))}</span>`;

/**
 * The buyer, in one inline run: name, country. The name is isolated, so a
 * Latin name inside an Arabic line keeps its own order and the separator stays
 * between the two (the conversation page's header and the buyer's page draw
 * the same run).
 *
 * The icons run (2026-10-04) — no flag. It was an emoji, drawn by the device's
 * colour-emoji font (two bare letters on Windows); the country's own name, in
 * the owner's language, already follows the customer's, so the flag only said
 * it a second time in a face the product does not control.
 */
export const buyerWho = (locale: Locale, buyer: string | null, country: string | null): string => {
  const name = buyer ?? t(locale, 'common.buyer');
  const cn = countryName(locale, country);
  return `<b><bdi>${esc(name)}</bdi></b>${cn ? `<span class="muted"> · ${esc(cn)}</span>` : ''}`;
};

/**
 * D3 — every channel a conversation can be on has a name in the catalogue, and
 * this reads it. Two had none (`email`, `messenger`) and two were spelled out
 * here instead, so the page printed `conv.channel.email` at the owner as though
 * it were a word.
 */
export const channelName = (locale: Locale, c: string): string => t(locale, `conv.channel.${c}` as MessageKey);

/**
 * Where the customer writes: the channel's word, and their address on it where
 * it is one a person reads (a number, an e-mail) — the customer panel's line
 * and the catch-up strip's, drawn once. A WhatsApp number is stored as its
 * digits and shown the way it is dialled. Phase 9 — an address reads left to
 * right in every language: a bare <bdi> has no letter to go by, and Arabic put
 * the + last.
 */
export const reachedOn = (locale: Locale, channel: string, address: string | null): string =>
  `${esc(channelName(locale, channel))}${address ? ` <bdi dir="ltr">${esc(channel === 'whatsapp' && /^\d+$/.test(address) ? `+${address}` : address)}</bdi>` : ''}`;

/**
 * THE WARMTH RUN, phase 5 — whose words a line of the transcript is: the
 * customer's, a person's here (the owner, or a colleague replying as the
 * business), or the assistant's. A sent row with no origin on record reads as
 * the assistant's, as the caption under it always said (D4). One answer for
 * the conversation and Practice, so the two cannot mark them differently.
 */
export const speakerOf = (m: { readonly direction: 'inbound' | 'outbound'; readonly by?: string | undefined }): Speaker =>
  m.direction === 'inbound' ? 'buyer' : m.by === 'owner' ? 'person' : 'assistant';

/**
 * The bubble a typed line sits in. What the assistant said is on its wash
 * (`by-as`), with its name tag in the caption under it; a person's
 * reply and the customer's words keep the plain bubble. A wash, never a frame.
 */
export const bubbleClass = (s: Speaker): string => (s === 'assistant' ? 'bubble by-as' : 'bubble');

/**
 * THE UI CORRECTION (2026-11-13, audit F14) — a long message in the thread. An e-mail brings its sender's footer, the
 * history it quotes and addresses hundreds of characters long, and on a phone they put the reply two screens below
 * the customer's own words. Such a message is shown as its opening — up to where the quoted history or the signature
 * begins, a few lines at most, a very long address shortened to where it leads — with the whole message one press
 * away, in place, and closed again by the same press. NOTHING is cut from what is kept: opened, the bubble holds the
 * message exactly as it arrived. An address is never made a link: what a stranger sends is read, not followed (the
 * rule the shared-post card keeps, CH7a). A message of ordinary length is drawn exactly as before.
 */
export const LONG_MESSAGE = { chars: 480, lines: 10, address: 72 } as const;
/** Where an e-mail stops being this message: a quoted line, the "wrote:" line above one, a forwarded header, a signature's rule. */
const QUOTED_FROM = [
  /^(?:(?:kind|best|warm) regards|regards|sincerely|cordialement|bien cordialement|saludos|atentamente)[,!.]?$/i,
  /^(?:此致|此致敬礼|敬上)[，。！]?$/, /^(?:مع (?:أطيب |خالص )?التحيات|مع تحياتي)[،,.]?$/,
  /^>/, /^-{2,} ?(?:original message|forwarded message|message d'origine|mensaje original)\b/i, /^-- ?$/, /^_{8,}$/,
  /^on .{4,160} wrote:$/i, /^le .{4,160} a écrit ?:$/i, /^el .{4,160} escribió:$/i, /^em .{4,160} escreveu:$/i,
  /^.{0,120}(?:写道|寫道)[:\uFF1A]$/, /^(?:في|بتاريخ) .{4,160} كتب.{0,60}[:\uFF1A]$/,
  /^(?:from|sent|de|envoyé|enviado|发件人|من) ?[:\uFF1A] .+@.+/i,
] as const;
const LONG_ADDRESS = /\bhttps?:\/\/[^\s<>"']+/gi;
const shortAddress = (url: string): string => {
  if (Array.from(url).length <= LONG_MESSAGE.address) return url;
  const m = /^https?:\/\/([^\/?#]+)/i.exec(url);
  return m ? `${m[1]}/…` : url;
};
/** The opening of a long message, or null when the message is drawn whole. */
export function messageOpening(text: string): string | null {
  const lines = text.split('\n');
  const quoted = lines.findIndex((l, i) => i > 0 && QUOTED_FROM.some((r) => r.test(l.trim())) && lines.slice(0, i).some((b) => b.trim() !== ''));
  // An address is shortened before the opening is measured: three hundred characters of it are not the message's words.
  let head = (quoted > 0 ? lines.slice(0, quoted) : lines).slice(0, LONG_MESSAGE.lines).join('\n').replace(LONG_ADDRESS, shortAddress);
  const chars = Array.from(head);
  if (chars.length > LONG_MESSAGE.chars) {
    const cut = chars.slice(0, LONG_MESSAGE.chars).join('');
    const space = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('\n'));
    head = space > LONG_MESSAGE.chars / 2 ? cut.slice(0, space) : cut;
  }
  const opening = head.trimEnd();
  // Nothing worth a press is held back: a line or two, or an address a little over the line.
  const held = Array.from(text.trimEnd()).length - Array.from(opening).length;
  const heldLines = text.trimEnd().split('\n').length - opening.split('\n').length;
  return opening !== '' && (held > 120 || heldLines >= 4) ? opening : null;
}
/** A typed line in its bubble: whole, or — a long one — its opening with the whole message one press away. */
export function messageBubble(locale: Locale, text: string, cls: string, refs: readonly OrderRef[] = []): string {
  const said = (x: string): string => withOrderChips(esc(x), refs);
  const opening = messageOpening(text);
  if (opening === null) return `<div dir="auto" class="${cls}">${said(text)}</div>`;
  return `<div class="${cls} long"><details class="msg-long"><summary><span dir="auto" class="msg-opening">${said(opening)}${opening.endsWith('…') ? '' : '…'}</span>`
    + `<span class="msg-toggle"><span class="mt-more">${esc(t(locale, 'conv.message.whole'))}</span><span class="mt-less">${esc(t(locale, 'conv.message.less'))}</span></span></summary>`
    + `<div dir="auto" class="msg-whole">${said(text)}</div><button type="button" class="msg-close" data-message-close hidden>${esc(t(locale, 'conv.message.less'))}</button></details></div>`;
}

/**
 * AN ORDER NAMED IN A MESSAGE (the owner, 2026-11-30: "if you mention any Shopify order … highlighted", in Nomi's own
 * colours). Only an order on record is a chip: a Shopify order this conversation's own lookup verified (its name is
 * all Nomi keeps of it, so the chip is a mark and not a door), or the customer's order in Nomi (a door to it). A
 * number nobody verified stays plain words: the chip says "this is a real order", and it must be true.
 */
export type OrderRef = { readonly name: string; readonly kind: 'shopify' | 'order'; readonly href?: string; readonly title: string };
export function orderRefsOf(d: Pick<ConversationDetail, 'shopifyOrders' | 'order'>, locale: Locale): readonly OrderRef[] {
  return [
    ...(d.shopifyOrders ?? []).map((name): OrderRef => ({ name, kind: 'shopify', title: t(locale, 'conv.chip.shopify') })),
    ...(d.order ? [{ name: d.order.reference, kind: 'order' as const, href: `/app/orders/${encodeURIComponent(d.order.id)}`, title: t(locale, 'order.open') }] : []),
  ].filter((r) => r.name.trim().length >= 2);
}
/** `html` is already escaped; a name is matched whole (not inside a longer number or word), longest first. */
export function withOrderChips(html: string, refs: readonly OrderRef[]): string {
  if (refs.length === 0) return html;
  const byName = new Map(refs.map((r) => [esc(r.name), r]));
  const names = [...byName.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return html.replace(new RegExp(`(?<![\\p{L}\\p{N}#_-])(?:${names.join('|')})(?![\\p{L}\\p{N}_-])`, 'gu'), (hit) => {
    const r = byName.get(hit)!;
    const inner = `${r.kind === 'shopify' ? brandSvg('rc-logo', 'shopify', 14) : ''}<bdi>${hit}</bdi>`;
    return r.href ? `<a class="ref-chip" href="${esc(r.href)}" title="${esc(r.title)}">${inner}</a>` : `<span class="ref-chip" title="${esc(r.title)}">${inner}</span>`;
  });
}

/**
 * Why a customer needs the owner, in the Buyers row's own words (its badge):
 * an order waiting, a deletion asked, the stored reason they were handed over
 * (never inferred), a reply to review, or a conversation the owner holds.
 * Today's first block says the same words (`today.ts`).
 */
export function needsWhy(
  locale: Locale,
  c: Pick<ConversationSummary, 'orderWaiting' | 'deletionWaiting' | 'ownership' | 'handoffReason' | 'awaitingReview' | 'answeredBy' | 'waitingReply'>,
): string {
  if (c.orderWaiting) return t(locale, 'buyers.badge.order');
  if (c.deletionWaiting) return t(locale, 'buyers.group.deletion');
  if (c.ownership === 'WAITING_HUMAN') {
    return c.handoffReason ? t(locale, `takeover.reason.${c.handoffReason}` as MessageKey) : t(locale, 'buyers.badge.waitingUnknown');
  }
  // Phase 9 (inbox-calendar-new-01) — the short form unless the name tells two
  // assistants apart: "Review your assistant's reply" ran to 412 px on a 390 px phone.
  if (c.awaitingReview) return c.answeredBy ? t(locale, 'buyers.badge.review', { name: c.answeredBy }) : t(locale, 'buyers.badge.reviewShort');
  // Jury fix C1 — nobody answered them yet.
  if (c.waitingReply === true) return t(locale, 'buyers.row.noReply');
  return t(locale, 'buyers.badge.yours');
}

/**
 * Phase 9 (V1-228, V1-258, V1-278) — a unit price is per ONE piece: "$1.45/pc",
 * "$1.45/ud.", as the reply itself says it. It read "$1.45/pcs" beside a draft
 * saying "$1.45/pc".
 */
export const perPiece = (locale: Locale, m: Money): string => `${show.money(locale, m)}/${t(locale, 'product.unit.pc')}`;

/** The `withheld` a turn wrote beside a draft, checked; anything else is none. */
function withheldOf(v: unknown): { reason: 'disclosure_not_reviewed' | 'language_without_disclosure' | 'language_new' | 'language_withdrawn' | 'strict_unapproved'; language: string }
  | { reason: 'not_earned' | 'first_quote' | 'language_unknown' | 'language_latin_arabic' | 'owner_follow_up' | 'order_facts' }
  | { reason: ReminderWithheld; key: string } | null {
  if (typeof v !== 'object' || v === null) return null;
  const { reason, language, key } = v as { reason?: unknown; language?: unknown; key?: unknown };
  // 0237 — a reply built on a verified Shopify order (or its fixed refusal) always waits for the owner.
  if (reason === 'not_earned' || reason === 'first_quote' || reason === 'language_unknown' || reason === 'order_facts') return { reason };
  if (reason === 'owner_follow_up') return { reason };
  // B7 — Arabic in Latin letters: still nobody's language to send alone in, named on the card.
  if (reason === 'language_latin_arabic') return { reason };
  // 0226 — an invoice reminder the sweep could not send alone: which invoice, and why it waits.
  if ((reason === 'invoice_window' || reason === 'invoice_language' || reason === 'invoice_mailbox' || reason === 'invoice_held' || reason === 'invoice_unnamed')
    && typeof key === 'string') return { reason, key: key.slice(0, 40) };
  if ((reason !== 'disclosure_not_reviewed' && reason !== 'language_without_disclosure' && reason !== 'language_new'
    && reason !== 'language_withdrawn' && reason !== 'strict_unapproved') || typeof language !== 'string') return null;
  return { reason, language: language.slice(0, 8) };
}

/**
 * The row's glimpse of the last message: its first ninety characters, counted
 * as characters — cutting by UTF-16 units split an emoji into a broken glyph.
 */
// Phase 9 (V1-164) — cut where a word ends, and say it was cut: at 90 characters
// mid-word, "…lead time 25" read as a whole sentence on a laptop. The warmth
// run's phase 9 — and long enough that the row's own width cuts it (with "…"),
// not the server: at 90 a desktop row stopped with a fifth of it empty.
const PREVIEW_CHARS = 200;
export const preview = (text: string): string => {
  const chars = Array.from(text);
  if (chars.length <= PREVIEW_CHARS) return text;
  const head = chars.slice(0, PREVIEW_CHARS).join('');
  const space = head.lastIndexOf(' ');
  return `${(space > PREVIEW_CHARS * 0.6 ? head.slice(0, space) : head).trimEnd()}…`;
};

/** Their words asked something: a question mark in any of the scripts (`inboxAttention.ts`'s rule for "asked"). */
export const asksSomething = (text: string | null | undefined): boolean => typeof text === 'string' && /[?？؟]/.test(text);

/**
 * A — an address on the Buyers list that keeps what the owner is looking at:
 * the tab, the search, the page. The search is written as typed; only the five
 * characters that would change what the address means are escaped, so a name
 * in any script puts no `%` into the page (the owner surface's rule) and the
 * browser encodes the rest on the way out. A cursor is digits, hex, `-`, `_`,
 * a point and a `v` already (`src/db/buyersList.ts`).
 *
 * Phase 4 — and the lens: `lens=value` for "matters most"; "waiting now" is
 * the list's own address and writes nothing. `filter=all` is never written
 * any more: the whole list IS the list (an old address with it still answers).
 */
export const buyersHref = (o: {
  readonly filter?: InboxFilter | undefined; readonly lens?: BuyersLens | undefined; readonly q?: string;
  readonly after?: string | null; readonly before?: string | null;
  /** S2 — a label's id. */
  readonly label?: string | null | undefined;
  /** The Inbox's stage filter. */
  readonly stage?: Stage | null | undefined;
  /** Jury fix C3 — the Inbox's channel filter. */
  readonly channel?: InboxChannel | null | undefined;
  /** The restyled Inbox opens on "Needs you" while someone waits, so "Everyone" has to say so. */
  readonly originView?: InboxFilter | undefined;
  readonly explicit?: boolean;
}): string => {
  const typed = (v: string): string => v
    .replace(/[%&+#=]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/\s/g, '+');
  const parts = [
    o.filter && (o.filter !== 'all' || o.explicit) ? `filter=${o.filter}` : '',
    o.q && o.filter === 'all' && o.originView ? `originView=${o.originView}` : '',
    o.stage ? `stage=${o.stage}` : '',
    o.channel ? `channel=${o.channel}` : '',
    o.lens === 'value' ? 'lens=value' : '',
    o.q ? `q=${typed(o.q)}` : '',
    o.label ? `label=${o.label}` : '',
    o.after ? `after=${o.after}` : '',
    o.before ? `before=${o.before}` : '',
  ].filter(Boolean);
  return `/app/inbox${parts.length ? `?${parts.join('&')}` : ''}`;
};

/** Shared ownership state for the Inbox and Today. */
export type RowState = 'needs' | 'yours' | 'hers';
export const rowState = (c: ConversationSummary): RowState =>
  c.orderWaiting === true || c.deletionWaiting === true || c.ownership === 'WAITING_HUMAN' || c.awaitingReview || c.waitingReply === true ? 'needs'
    : c.ownership === 'OWNER_CONTROLLED' ? 'yours' : 'hers';
/** The owner's rule (2026-11-04): a row that needs you is bold until it is opened. Bold means that and nothing else. */
export const isNew = (c: ConversationSummary): boolean => rowState(c) === 'needs' && c.unopened === true;

/**
 * Phase 9 (V1-182) — the searched words, marked in a name or a product as the
 * row shows it: matched without case, the way the search matched. Escaped
 * first, so the mark wraps only the owner's own text.
 */
export const markHit = (text: string, q: string | undefined): string => {
  const needle = (q ?? '').trim();
  if (!needle) return esc(text);
  const at = text.toLocaleLowerCase().indexOf(needle.toLocaleLowerCase());
  if (at < 0 || text.toLocaleLowerCase().length !== text.length) return esc(text);
  return `${esc(text.slice(0, at))}<mark class="hit">${esc(text.slice(at, at + needle.length))}</mark>${esc(text.slice(at + needle.length))}`;
};

/**
 * The list's groups in "waiting now", by the same predicates the list is
 * ORDERED by (`src/db/buyersList.ts`), so a page is a run of whole groups:
 * an order waiting (0080), a deletion request (0076), needs you, a person
 * here holds it, then the assistant's — those the customer wrote last first.
 */
export function waitingGroups(all: readonly ConversationSummary[]): {
  readonly orders: readonly ConversationSummary[]; readonly deletion: readonly ConversationSummary[];
  readonly needsYou: readonly ConversationSummary[]; readonly yours: readonly ConversationSummary[];
  readonly hersWaiting: readonly ConversationSummary[]; readonly hersRest: readonly ConversationSummary[];
} {
  const orders = all.filter((c) => c.orderWaiting === true);
  const deletion = all.filter((c) => !orders.includes(c) && c.deletionWaiting === true);
  const rest = all.filter((c) => !orders.includes(c) && !deletion.includes(c));
  const needsYou = rest.filter((c) => c.ownership === 'WAITING_HUMAN' || c.awaitingReview || c.waitingReply === true);
  const yours = rest.filter((c) => c.ownership === 'OWNER_CONTROLLED' && !needsYou.includes(c));
  const hers = rest.filter((c) => !needsYou.includes(c) && !yours.includes(c));
  // Phase 9 (V1-173) — the assistant's open conversations a customer wrote last, headed apart.
  const hersWaiting = hers.filter((c) => c.unanswered === true && c.live !== false);
  return { orders, deletion, needsYou, yours, hersWaiting, hersRest: hers.filter((c) => !hersWaiting.includes(c)) };
}

/** A date in the band: the month and day, with the year once it is far enough back to need one. */
export const sinceDate = listDate;

/** "What happened last?" — a localized one-liner: kind + who + when. No body. */
function lastActionLine(a: LastHumanAction, locale: Locale, now: Date, people: readonly Person[], viewer: Viewer): string {
  // G9b — a name, never an id: "Xiao Chen replied", or "you" for the reader.
  // G12 — and for a hand-off, the name that matters is who it went TO.
  const who = actorName(a.type === 'handed_to' ? a.to ?? null : a.actor, people, viewer, {
    you: t(locale, 'takeover.actor.you'), owner: t(locale, 'people.held.owner'), gone: t(locale, 'people.held.gone'),
  });
  const phrase = t(locale, `takeover.last.${a.type}` as MessageKey, { who, name: assistantName(locale) });
  const when = a.at ? ` · ${show.when(locale, a.at, now)}` : '';
  return `<div class="lastact muted">${esc(labelled(locale, t(locale, 'takeover.lastLabel'), phrase + when))}</div>`;
}

/**
 * M22 — a message that did not reach this buyer, in three sentences: what
 * happened, why, and what the owner can do about it.
 *
 * The tone is deliberate. Nothing here blames her employee: every one of these
 * is a rule the OWNER set or a rule WhatsApp sets, working exactly as intended.
 * The failure being reported is that nobody said so — not that the gate refused.
 *
 * Read-only. It renders `outbound_messages.cancel_reason` and can change nothing.
 */
/**
 * 0052 — "we do not know whether this went." Her words are shown back, because
 * what she is judging is whether a second copy would embarrass her, and the two
 * buttons are the whole decision. No default, no countdown: nothing happens
 * until a person chooses.
 */
function uncertainCard(us: readonly UncertainSend[], locale: Locale, now: Date): string {
  if (us.length === 0) return '';
  return `<div class="card unsure">
    ${stateHead('warn', t(locale, 'unsure.title'))}
    ${us.map((u) => `<div class="rf">
      <div class="rf-w">${esc(t(locale, 'unsure.what'))}</div>
      <blockquote class="unsure-q" dir="auto">${esc(u.body)}</blockquote>
      <div class="rf-y muted">${esc(t(locale, 'unsure.why'))}</div>
      <div class="rf-t muted">${esc(show.when(locale, u.at, now))}</div>
      <div class="unsure-a">
        <form method="post" action="/app/outbound/${esc(u.outboundId)}/send-again" class="inline">
          <button class="btn send" type="submit">${esc(t(locale, 'unsure.again'))}</button></form>
        <form method="post" action="/app/outbound/${esc(u.outboundId)}/leave" class="inline">
          <button class="btn" type="submit">${esc(t(locale, 'unsure.leave'))}</button></form>
      </div>
    </div>`).join('')}
  </div>`;
}

function refusalCard(rs: readonly Refusal[], locale: Locale, now: Date, channel = 'whatsapp'): string {
  if (rs.length === 0) return '';
  // G5b — the window that closed is the conversation's own channel's, named.
  const name = assistantName(locale);
  const say = { name, channel: channelName(locale, channel) };
  return `<div class="card refused">
    ${stateHead('bad', t(locale, 'refused.title'))}
    ${rs.map((r) => {
      // 4.1 (0240) — refused while frozen because the trial ended with no card: said in its own words.
      const trial = r.reason === 'frozen' && workspaceFrozen() && workspaceFrozenWhy() === 'trial_over';
      return `<div class="rf">
      <div class="rf-w">${esc(t(locale, `refused.what.${r.reason}` as MessageKey, say))}</div>
      <div class="rf-y muted">${esc(t(locale, trial ? 'refused.frozen.trialOver.why' : `refused.why.${r.reason}` as MessageKey, say))}</div>
      <div class="rf-d">${esc(t(locale, trial ? 'refused.frozen.trialOver.do' : `refused.do.${r.reason}` as MessageKey, say))}</div>
      <div class="rf-t muted">${esc(show.when(locale, r.at, now))}</div>
    </div>`;
    }).join('')}
  </div>`;
}

/**
 * G12 — whose it is, by name. "You're handling this" is only true for the
 * person holding it; to anyone else it is a colleague's conversation.
 */
function holderLabel(d: ConversationDetail, locale: Locale, viewer: Viewer): string {
  const mine = d.heldBy === undefined || d.heldBy === null
    || (viewer.id !== undefined && d.heldBy === viewer.id)
    || (d.heldBy === 'owner' && viewer.isOwner);
  return mine
    ? t(locale, 'takeover.status.owner')
    : t(locale, 'people.holding', {
        who: actorName(d.heldBy ?? null, d.people ?? [], viewer, {
          you: t(locale, 'takeover.actor.you'), owner: t(locale, 'people.held.owner'), gone: t(locale, 'people.held.gone'),
        }),
      });
}

/**
 * Jury fix C9 (DESK-14) — whose it is, in the head, where more than one person works the Inbox: the holder's name (or
 * "Not assigned") opens a short list to give the conversation to anyone on the team, the reader too. The same
 * hand-over as before (`handTo`); it was only in the reply box's menu, and only sometimes.
 */
function assignControl(d: ConversationDetail, locale: Locale, viewer: Viewer): string {
  const held = d.ownership === 'OWNER_CONTROLLED';
  const label = held ? holderLabel(d, locale, viewer) : t(locale, 'conv.assignee.none');
  const holds = (p: Person): boolean => d.heldBy === p.id || (d.heldBy === 'owner' && p.isOwner);
  // The reader is never a row (w4-conversation-18): taking it yourself is its own button below.
  const isViewer = (p: Person): boolean => (viewer.id ? p.id === viewer.id : p.isOwner);
  const choices = (d.people ?? []).filter((p) => !(held && holds(p)) && !isViewer(p));
  // The owner, 2026-12-11: "for the assigning put it in details in the 3 dots": whose it is, and the hand-over, live in
  // the head's More menu, under their own small heading, like the team's note.
  const status = `<p class="cu-assignee">${esc(label)}</p>`;
  if (choices.length === 0) return `<div class="conv-assign"><p class="conv-menu-h">${esc(t(locale, 'conv.assign.label'))}</p>${status}</div>`;
  return `<form method="post" action="/app/inbox/${esc(encodeURIComponent(d.conversationId))}/handto" class="handto conv-assign">
          <p class="conv-menu-h"><label for="assign-to">${esc(t(locale, 'conv.assign.label'))}</label></p>${status}
          <select id="assign-to" name="personId" required>${choices.map((p) =>
            `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select>
          <button class="btn" type="submit">${esc(t(locale, 'conv.assign.button'))}</button>
        </form>`;
}

/**
 * CC-25 — who speaks, in the header. The ownership card now sits under the
 * transcript, beside what the owner does about it; the header still says whose
 * conversation this is, so nobody scrolls to find out. While the assistant
 * holds it, the conversation's own state says it, as it always has.
 */
function headerPill(d: ConversationDetail, locale: Locale, viewer: Viewer): string {
  switch (d.ownership) {
    case 'AI': return statusPill(locale, d.status, d.pendingDraft !== null);
    case 'WAITING_HUMAN': return `<span class="pill warn">${esc(t(locale, 'takeover.status.waiting'))}</span>`;
    case 'OWNER_CONTROLLED': return `<span class="pill owner">${esc(holderLabel(d, locale, viewer))}</span>`;
  }
}

/** M16.1/M16.2c — the human control surface, driven purely by ownership. */
/**
 * 0080 — THE ORDER A CUSTOMER SAID YES TO, waiting for the owner's tap.
 *
 * First on the page's list of things to do, because nothing else is decided
 * until it is: exactly what they said yes to, that nothing has been confirmed
 * or sent, the sentence they will be sent when the owner confirms (the
 * reference is only known then), and the owner's two answers — confirm it, or
 * step into the conversation and answer them in their own words. Both are
 * buttons in forms that post: each changes something.
 */
/** Where the order card's two forms post: the conversation's own routes, or Practice's (P4). */
export type OrderTargets = { readonly confirm: string; readonly stepIn: string };

export function orderCard(d: ConversationDetail, locale: Locale, targets?: OrderTargets): string {
  const p = d.orderProposal;
  if (!p) return '';
  const cid = encodeURIComponent(d.conversationId);
  const to: OrderTargets = targets ?? { confirm: `/app/inbox/${cid}/order/confirm`, stepIn: `/app/inbox/${cid}/order/step-in` };
  const fields: readonly (readonly [MessageKey, string])[] = [
    ['order.field.product', p.productName],
    ['order.field.quantity', show.quantityOf(locale, p.quantity, unitFor(locale, p.unit, p.quantity))],
    // 2026-10-14 (the owner) — the price itself, beside the quantity it is for, before any button.
    ['order.field.unitPrice', show.money(locale, p.unitPrice)],
    ['order.field.total', show.money(locale, p.total)],
    // 2026-10-15 — only when they gave one: an order needs no e-mail, and no line stands empty.
    ...(p.email ? [['order.card.email', p.email] as const] : []),
    ...(p.paymentTerms ? [['order.card.terms', p.paymentTerms] as const] : []),
  ];
  const willSend = orderConfirmedReply({
    orderReference: t(locale, 'order.card.reference'),
    productName: p.productName, quantity: p.quantity, unit: p.unit,
    // LG — the sentence the customer will read, in their language.
    language: fixedLanguage(p.customerLanguage),
    // 0226 — and the next step, where this workspace sends invoices from Nomi.
    invoiceNext: d.invoiceSending === true,
  });
  return `<div class="card draft order" role="region" id="order">
      <h2>${esc(t(locale, 'order.card.title'))}</h2>
      <p class="muted review-intro">${esc(t(locale, 'order.card.intro'))}</p>
      ${p.said ? `<p class="muted">${esc(t(locale, 'order.card.said'))}</p>
      <blockquote class="unsure-q" dir="auto">${esc(p.said)}</blockquote>` : ''}
      ${/* B2-V01: keep the four decision figures together; a phone reserves their own band above Confirm.
           Optional contact/terms rows stay in the same document order below them. */ ''}<ul class="rows order-facts">${fields.slice(0, 4).map(([k, v]) => `<li class="row"><span class="muted">${esc(t(locale, k))}</span> <bdi>${esc(v)}</bdi></li>`).join('')}</ul>
      ${fields.length > 4 ? `<ul class="rows order-extra">${fields.slice(4).map(([k, v]) => `<li class="row"><span class="muted">${esc(t(locale, k))}</span> <bdi>${esc(v)}</bdi></li>`).join('')}</ul>` : ''}
      ${p.unquoted ? `<p class="fwarn" role="alert">${esc(t(locale, 'order.card.unquoted'))}</p>` : ''}
      <p class="muted">${esc(t(locale, 'order.card.willSend'))}</p>
      <div dir="auto" class="proposed">${esc(willSend)}</div>
      <div class="acts answer">
        <form method="post" action="${esc(to.confirm)}" class="inline">
          <input type="hidden" name="proposalId" value="${esc(p.id)}" />
          <button class="${NEEDS_ACT}" type="submit">${esc(t(locale, 'order.action.confirm'))}</button>
        </form>
        <form method="post" action="${esc(to.stepIn)}" class="inline">
          <input type="hidden" name="proposalId" value="${esc(p.id)}" />
          <button class="btn" type="submit" aria-describedby="order-set-aside-note">${esc(t(locale, 'order.action.stepIn'))}</button>
          <p id="order-set-aside-note" class="order-action-note" dir="auto">${esc(t(locale, 'order.action.setAsideHint'))}</p>
        </form>
      </div>
      <p class="muted revoke-note">${esc(t(locale, 'order.action.stepIn.note'))}</p>
    </div>`;
}

/**
 * Rule 179 — the brief for whoever answers: what was asked, the order named (and whether it matched its e-mail), on
 * the website chat whether an e-mail can reach them and the shop's page they wrote from. Only what is on record.
 */
export function briefHtml(b: HandoffBrief, locale: Locale): string {
  const rows = [
    b.asked ? `<li><span class="muted">${esc(t(locale, 'brief.asked'))}</span> <q dir="auto">${esc(b.asked)}</q></li>` : '',
    b.order ? `<li><span class="muted">${esc(t(locale, 'brief.order'))}</span> <bdi>${esc(b.order.name)}</bdi> · ${esc(t(locale, b.order.checked ? 'brief.order.checked' : 'brief.order.unchecked'))}</li>` : '',
    b.page !== null ? `<li><span class="muted">${esc(t(locale, 'brief.page'))}</span> <bdi dir="ltr">${esc(b.page)}</bdi></li>` : '',
    b.web ? `<li><span class="muted">${esc(t(locale, 'brief.email'))}</span> ${esc(t(locale, b.emailGiven ? 'brief.email.yes' : 'brief.email.no'))}</li>` : '',
  ].filter(Boolean);
  return rows.length ? `<div class="brief"><p class="brief-h">${esc(t(locale, 'brief.title'))}</p><ul>${rows.join('')}</ul></div>` : '';
}

function replyDeadline(d: ConversationDetail): Date | null {
  const channel = d.channel ?? d.catchUp?.channel;
  const hours = channel ? CHANNEL_REGISTRY[channel as OutreachChannel]?.replyWindowHours : null;
  if (hours == null) return null;
  const heard = d.catchUp?.lastFromThemAt ?? [...d.messages].reverse().find(m => m.direction === 'inbound')?.at;
  return heard ? new Date(new Date(heard).getTime() + hours * 3_600_000) : null;
}

function assistantStatus(d: ConversationDetail, locale: Locale, now: Date): string {
  if (!d.waitingReply) return t(locale, 'takeover.status.ai');
  const until = replyDeadline(d);
  return t(locale, until && until <= now ? 'queue.next' : 'inbox.cue.waiting');
}

function takeoverCard(d: ConversationDetail, locale: Locale, now: Date, viewer: Viewer): string {
  const cid = encodeURIComponent(d.conversationId);
  const reasons = d.handoffReasons.length
    ? `<div class="why muted">${esc(labelled(locale, t(locale, 'takeover.why'),
        formatList(locale, d.handoffReasons.map((k) => t(locale, `takeover.reason.${k}` as MessageKey)))))}</div>`
    : '';
  const last = d.lastHumanAction ? lastActionLine(d.lastHumanAction, locale, now, d.people ?? [], viewer) : '';
  const brief = d.ownership === 'WAITING_HUMAN' && d.brief ? briefHtml(d.brief, locale) : '';
  // One control per act: while the approval card is up, its "Hand to me" is the take-over.
  const takeBtn = d.pendingDraft ? '' : `<form method="post" action="/app/inbox/${cid}/takeover" class="inline${d.ownership === 'WAITING_HUMAN' ? ' answer' : ''}"><button class="${d.ownership !== 'WAITING_HUMAN' ? 'btn' : NEEDS_ACT}" type="submit"${d.orderProposal ? ' aria-describedby="order-keep-waiting-note"' : ''}>${esc(t(locale, 'takeover.action.take'))}</button>${d.orderProposal ? `<p id="order-keep-waiting-note" class="order-action-note" dir="auto">${esc(t(locale, 'order.action.keepWaitingHint'))}</p>` : ''}</form>`;

  /**
   * G12 — pass it to the colleague who can answer it. Offered once there is
   * more than one person here, and never back to whoever already holds it.
   * A staff member has no phone number, so this list is how they learn a
   * conversation is theirs.
   */
  // …and only where there are colleagues: a business of one has nobody to hand it to.
  // Phase 9 (V1-218, V1-251) — nor to yourself where taking it already has its
  // own control ("Take over", or the draft card's "Hand to me"): a second one
  // offering "Hand to [You]" did the same. Held by a colleague, it is the way.
  /*
   * The fix wave (w4-conversation-03, -04, -18) — Nomi has one owner and no
   * team machinery (UI-BENCHMARK §10). Handing on to a colleague stays only
   * where a PERSON must answer: the conversation waits for a person, or a
   * colleague holds it. On a conversation the assistant holds — answered, or
   * with a reply waiting under the draft card — it is gone. The reader is never
   * an option in the list: taking it yourself is its own button ("Hand to me"),
   * which for a conversation a colleague holds posts the same hand-to with your
   * own id ("Confier à [moi]" was not French).
   */
  const isViewer = (p: Person): boolean => (viewer.id ? p.id === viewer.id : p.isOwner);
  const me = (d.people ?? []).find(isViewer) ?? null;
  const personMustAnswer = d.ownership !== 'AI';
  const others = personMustAnswer && (d.people ?? []).length > 1
    ? (d.people ?? []).filter((p) => p.id !== d.heldBy && !isViewer(p)) : [];
  const handToForm = others.length === 0 ? '' : `
    <form method="post" action="/app/inbox/${cid}/handto" class="handto">
      <label class="muted" for="handto">${esc(t(locale, 'handto.label'))}</label>
      <select id="handto" name="personId" required>
        ${others.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}
      </select>
      <button class="btn" type="submit">${esc(t(locale, 'handto.button'))}</button>
    </form>`;
  // Held by a colleague: taking it yourself is handing it to yourself.
  const heldByOther = d.ownership === 'OWNER_CONTROLLED' && me !== null && d.heldBy !== null && d.heldBy !== undefined
    && d.heldBy !== me.id && !(d.heldBy === 'owner' && viewer.isOwner);
  const takeFromColleague = heldByOther ? `
    <form method="post" action="/app/inbox/${cid}/handto" class="inline">
      <input type="hidden" name="personId" value="${esc(me!.id)}" />
      <button class="btn" type="submit">${esc(t(locale, 'takeover.action.take'))}</button>
    </form>` : '';

  const ownerPill = esc(holderLabel(d, locale, viewer));
  // Jury fix C9 (DESK-3, DESK-M3) — sending into a conversation a colleague holds, or one a colleague has open now,
  // asks first: two people must not answer one customer twice.
  const holderName = heldByOther ? (d.people ?? []).find((p) => p.id === d.heldBy || (d.heldBy === 'owner' && p.isOwner))?.name ?? null : null;
  const sendAsks = holderName ? ` data-confirm="${esc(t(locale, 'conv.send.held', { who: holderName }))}"`
    : (d.viewers ?? []).length > 0 ? ` data-viewing-ask data-confirm="${esc(t(locale, 'conv.send.viewing', { who: (d.viewers ?? []).join(', ') }))}"`
    : (d.people ?? []).length > 1 ? ' data-viewing-ask' : '';
  // 0247 — the reply box's tools: what this conversation's channel carries, and nothing it does not.
  const unavailable = sendingUnavailable(locale);
  const toolsFor = { conversationId: d.conversationId, channel: unavailable ? null : d.channel ?? null, channelName: channelName(locale, d.channel ?? 'whatsapp') };
  const tools = replyTools(locale, toolsFor);
  // Rule 155 (the owner, 2026-12-09: "the typing box shouldn't be there if [the assistant] is handling the conversation. It
  // should only pop if a real person is writing… when you click hand to me"): the box is drawn only for a conversation a
  // person holds. This replaces jury fix C5's box under the assistant's bar; "Hand to me" is the one way to it.
  // The owner, 20:58 UTC ("should also be hidden inside the details"): the tick is in the box's menu, and still the reply form's own field.
  const handBack = unavailable ? '' : `<label class="handback caption"><input type="checkbox" name="handback" value="1" form="reply-form"> ${esc(t(locale, 'takeover.handBack'))}</label>`;

  switch (d.ownership) {
    case 'AI':
      // The fix wave (w4-conversation-03) — with a reply waiting, the draft card above is the whole
      // story and its "Hand to me" the take-over: a second card under it repeated "it waits for your OK".
      if (d.pendingDraft) return '';
      // Phase 9 (conversation-new-06) — with nothing waiting, the card says so itself: in a dashed box
      // of its own the line read as an empty drop zone, narrower than the cards around it.
      // The cleanup (2026-11-26) - the pill is the whole statement; "No reply is waiting for you here" added nothing.
      // The owner, 2026-11-29 ("boxy … feels just like it's broken"): one quiet bar, not a box. A live dot that breathes while
      // the assistant holds the conversation, its words, what happened last beside them, and "Hand to me" at the bar's end.
      // The owner, 2026-12-11 ("the dot is a bit vibe coded … calm and fancy"): Nomi's own seal in a blush disc, which
      // breathes, in place of the green dot; the words over what happened last; "Hand to me" a quiet button at the end.
      // Rule 176 (the owner, 2026-12-14: one tap) — quiet a day after a polite close to someone not here to buy: the bar says
      // until when, and "Let Nomi answer" ends the quiet before "Hand to me".
      if (d.quiet) {
        return `<div class="card takeover dock is-quiet"><span class="dock-seal" aria-hidden="true">${copilotMark(28, 'cm')}</span><div class="dock-words"><p class="dock-state"><span class="pill as">${esc(t(locale, 'conv.quiet.until', { when: show.shortWhen(locale, d.quiet.until, now) }))}</span></p>${last}</div><form method="post" action="/app/inbox/${cid}/unquiet" class="inline"><button class="btn ghost" type="submit" title="${esc(t(locale, 'conv.quiet.hint'))}">${esc(t(locale, 'conv.quiet.lift'))}</button></form>${takeBtn}</div>`;
      }
      return `<div class="card takeover dock"><span class="dock-seal" aria-hidden="true">${copilotMark(28, 'cm')}</span><div class="dock-words"><p class="dock-state"><span class="pill as">${esc(assistantStatus(d, locale, now))}</span></p>${d.waitingReply && (replyDeadline(d)?.getTime() ?? Infinity) <= now.getTime() ? `<small>${esc(t(locale,'discover.assignment'))}</small>` : ''}${last}</div>${takeBtn}</div>`;
    case 'WAITING_HUMAN':
      return `<div class="card takeover warn"><span class="pill warn">${esc(t(locale, 'takeover.status.waiting'))}</span>${reasons}${brief}${last}${takeBtn}${handToForm}</div>`;
    case 'OWNER_CONTROLLED':
      // The owner, 2026-12-01 ("so crowded … people can be intimidated … clear and simple"): ONE box. The pill is the
      // head's (kept here for a screen reader), and everything that is not typing a reply — who holds it, what was
      // done last, handing it on, a product's photo or card, handing it back — waits in the box's own menu.
      return `<div class="card takeover owner calm">
        <span class="pill owner">${ownerPill}</span>
        ${/* The warmth pass — the reply answers a customer waiting for the reader: the deep fill (NEEDS_ACT); held by a colleague, it is theirs, and ink. */ ''}<form method="post" action="/app/inbox/${cid}/reply" class="replyform" id="reply-form">
          ${/* The owner, 2026-11-30: the box says what it is and where its words go, as its first line. */ ''}<p class="reply-to">${esc(t(locale, 'conv.reply.on', { channel: channelName(locale, d.channel ?? 'whatsapp') }))}</p>
          ${/* Rule 155 — giving it back now, in sight, at the end of the box's first line (the owner, 21:14 UTC: a row of its own made the box "bigger for no reason"). */ ''}<button class="btn reply-resume" type="submit" formaction="/app/inbox/${cid}/resume" formnovalidate>${esc(t(locale, 'takeover.action.resume'))}</button>
          ${d.ownerUnsentReply ? `<p class="muted" role="note">${esc(t(locale, 'takeover.reply.kept'))}</p>` : ''}
          ${/* The UI correction, Block 2 — what fills the box comes first, then the box and its Send together (`answer`): on a
               phone the two are the band above the tab bar, and at every size the keyboard's order is the order drawn.
               Block 3 PR 4 — the words the assistant would write now, put in the box after what is typed; nothing is sent. */ ''}<div class="reply-tools"><button class="btn ghost" type="submit" formaction="/app/conversations/${encodeURIComponent(d.conversationId)}/copilot/suggest" formnovalidate>${esc(t(locale, 'copilot.suggest'))}</button>
          ${savedReplyPick(d, locale)}${rewriteTools(d.conversationId, locale)}</div>
          <div class="answer">${/* A placeholder is not a label (docs/PRE-LAUNCH.md item 6): the box is named for a screen reader in the same words. */ ''}<textarea name="text" rows="2" dir="auto" placeholder="${esc(t(locale, 'takeover.replyPlaceholder'))}" aria-label="${esc(t(locale, 'takeover.replyPlaceholder'))}" required data-copilot-holder="${esc(d.heldBy ?? 'owner')}" data-keep="${esc(`${d.conversationId}:reply`)}">${esc(d.ownerUnsentReply ?? '')}</textarea>
          ${unavailable ? `<p class="fwarn" id="reply-off" role="note">${esc(unavailable)}</p>` : ''}
          ${/* 0247 — the box's tools, between the words and Send (so the keyboard reaches them in the order drawn, and a
               phone's band holds them); a chosen file or a recording waits over them until it is sent or put away. */ ''}<div class="tk-trays">${tools.trays}</div>${tools.tools}
          <button class="${heldByOther ? 'btn send' : NEEDS_ACT}" ${unavailable ? 'type="button" disabled aria-describedby="reply-off"' : `type="submit"${sendAsks}`}>${esc(t(locale, 'takeover.action.reply'))}</button></div>
        </form>
        ${unavailable ? '' : replyToolForms(toolsFor)}
        <div class="tk-pop reply-more"><button type="button" class="tk-btn rm-open" data-tk-open aria-expanded="false" title="${esc(t(locale, 'inbox.cue.actions'))}"><span class="sr">${esc(t(locale, 'inbox.cue.actions'))}</span></button>
          <div class="tk-panel rm-menu" popover="manual" role="group" aria-label="${esc(t(locale, 'inbox.cue.actions'))}">
            ${last}
            ${handBack}
            ${takeFromColleague}
            ${handToForm}
            ${unavailable ? '' : photoForm(d, locale)}
            ${!unavailable && viewer.isOwner ? productCardForm(d, locale) : ''}
            ${(d.savedReplies ?? []).length === 0 ? `<a class="rm-door" href="/app/replies">${esc(t(locale, 'savedReplies.make'))}</a>` : ''}
          </div></div>
      </div>`;
  }
}

/**
 * S1 (Phase 5, item 18) — a saved reply put in the box: chosen here, and its words (in the buyer's language where it
 * has them) placed after what is already in the box, by the server (`/saved-reply`, the same form: what was typed
 * goes with it). It never sends: the person reads, edits, and sends with the box's own button. No saved reply yet:
 * the door to make one.
 */
/**
 * H4 (jury fix, DESK-7) — the reply box's own tools, folded under one word: the words typed made warmer, shorter or more
 * formal, put into the customer's language, or written out. Each is a submit of the reply form to its own address, so
 * the typed words go with it and come back in the box; nothing is sent (src/advisor/rewrite.ts checks every figure).
 */
function rewriteTools(conversationId: string, locale: Locale): string {
  const to = `/app/conversations/${encodeURIComponent(conversationId)}/copilot/rewrite`;
  const actions = ['friendly', 'short', 'formal', 'translate', 'expand'] as const;
  return `<details class="rewrite-tools"><summary class="btn ghost">${esc(t(locale, 'copilot.rewrite.label'))}</summary><div class="rw-list">${
    actions.map((a) => `<button class="btn ghost" type="submit" formaction="${to}" formnovalidate name="action" value="${a}">${esc(t(locale, `copilot.rewrite.${a}`))}</button>`).join('')}</div></details>`;
}

function savedReplyPick(d: ConversationDetail, locale: Locale): string {
  const replies = d.savedReplies ?? [];
  const door = `<a class="caption" href="/app/replies">${esc(t(locale, replies.length === 0 ? 'savedReplies.make' : 'savedReplies.manage'))}</a>`;
  // The owner, 2026-12-01: with none yet, the door to make one waits in the box's menu, not on its bar.
  if (replies.length === 0) return '';
  return `<div class="saved-pick">
      <select name="saved" aria-label="${esc(t(locale, 'savedReplies.pick'))}">${replies.map((r) => `<option value="${esc(r.id)}">${esc(r.title)}</option>`).join('')}</select>
      <button class="btn ghost" type="submit" formaction="/app/inbox/${encodeURIComponent(d.conversationId)}/saved-reply" formnovalidate>${esc(t(locale, 'savedReplies.insert'))}</button>
      ${door}
    </div>`;
}

/**
 * Phase 2d (0152) — the owner holding the conversation sends a product's photo: the products with a photo Nomi
 * serves, the conversation's own product first. Nothing on a channel that cannot carry a picture, or with no photo.
 */
function photoForm(d: ConversationDetail, locale: Locale): string {
  const photos = d.photos ?? [];
  if (photos.length === 0) return '';
  const own = d.product?.name ?? null;
  const ordered = [...photos].sort((a, b) => Number(b.name === own) - Number(a.name === own));
  return `<form method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/photo" class="photosend">
      <label class="muted" for="photo-pick">${esc(t(locale, 'photo.send.label'))}</label>
      <select id="photo-pick" name="product" required>${ordered.map((p) =>
        `<option value="${esc(p.productId)}">${esc(productName(locale, { name: p.name, nameZh: p.nameZh }) ?? p.name)}</option>`).join('')}</select>
      <button class="btn" type="submit">${esc(t(locale, 'photo.send.button'))}</button>
    </form>`;
}

/**
 * Part B (5.3) — the OWNER sends one product of their linked WhatsApp catalogue as a product card. Only the products
 * Meta holds as they are now; the conversation's own product first. Each option says what the transcript will say.
 */
function cardChoice(locale: Locale, p: { readonly name: string; readonly price: string; readonly currency: string }): string {
  const m = moneyFromRow(p.price, p.currency);
  // The owner's own product name and the price, each isolated (rule 38): an option cannot hold a <bdi>.
  return `${show.isolate(locale, p.name)} \u00b7 ${m ? show.money(locale, m) : show.isolate(locale, `${p.price} ${p.currency}`)}`;
}

function productCardForm(d: ConversationDetail, locale: Locale): string {
  const cards = d.productCards ?? [];
  if (cards.length === 0) return '';
  const own = d.product?.name ?? null;
  const ordered = [...cards].sort((a, b) => Number(b.name === own) - Number(a.name === own));
  return `<form method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/product-card" class="photosend">
      <label class="muted" for="card-pick">${esc(t(locale, 'card.send.label'))}</label>
      <select id="card-pick" name="product" required>${ordered.map((p) =>
        `<option value="${esc(p.productId)}">${esc(cardChoice(locale, p))}</option>`).join('')}</select>
      <button class="btn" type="submit">${esc(t(locale, 'card.send.button'))}</button>
    </form>`;
}

/**
 * M35.1 — the owner's control over the buyer-facing link.
 *
 * It lives beside the quote, because that is the thing being proved. Issuing is
 * one tap; the URL is shown so she can paste it anywhere; revoking is one tap
 * and makes the page a 404 — indistinguishable from a link that never existed.
 */
function proofRow(d: ConversationDetail, locale: Locale): string {
  if (!d.proof.quoteId) return '';
  const cid = encodeURIComponent(d.conversationId);
  if (!d.proof.token) {
    return `<form method="post" action="/app/inbox/${cid}/proof" class="proofrow">
      <button class="btn" type="submit">${esc(t(locale, 'proof.owner.issue'))}</button>
    </form>`;
  }
  // G11 — the whole link, or the plain reason it cannot be sent. A relative
  // path was never something she could paste to a buyer.
  return `<div class="proofrow">
    <span class="muted">${esc(t(locale, d.proof.url ? 'proof.owner.live' : 'proof.owner.noAddress'))}</span>
    ${d.proof.url ? `<code class="prooflink"><bdi>${esc(d.proof.url)}</bdi></code>` : ''}
    <form method="post" action="/app/inbox/${cid}/proof/revoke" class="inline">
      <button class="btn danger" type="submit"
        onclick="return confirm(this.dataset.confirm)"
        data-confirm="${esc(t(locale, 'proof.owner.revokeConfirm'))}"
      >${esc(t(locale, 'proof.owner.revoke'))}</button>
    </form>
  </div>`;
}

/**
 * Phase 2c — the owner's control over the order's proforma link, beside the order on the conversation and on the
 * order's own page: one tap makes it (nothing is sent), the whole link to copy, a look at the page as the customer
 * sees it, and one tap turns it off. Nothing when the order lacks what a proforma needs — the order page says which.
 */
export function proformaRow(
  order: { readonly id: string; readonly proforma?: { readonly ready: boolean; readonly token: string | null; readonly url?: string | null } },
  locale: Locale, from: 'conversation' | 'order',
): string {
  const p = order.proforma;
  if (!p || !p.ready) return '';
  const action = `/app/orders/${encodeURIComponent(order.id)}/proforma-link`;
  const back = `<input type="hidden" name="from" value="${from}">`;
  if (!p.token) {
    return `<form method="post" action="${action}" class="proofrow">${back}
      <span class="muted">${esc(t(locale, 'pi.owner.none'))}</span>
      <button class="btn" type="submit">${esc(t(locale, 'pi.owner.make'))}</button>
    </form>`;
  }
  return `<div class="proofrow">
    <span class="muted">${esc(t(locale, p.url ? 'pi.owner.live' : 'pi.owner.noAddress'))}</span>
    ${p.url ? `<code class="prooflink"><bdi>${esc(p.url)}</bdi></code>
    <a class="deeper" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(t(locale, 'pi.owner.open'))}${GO}</a>` : ''}
    <form method="post" action="${action}/off" class="inline">${back}
      <button class="btn danger" type="submit"
        onclick="return confirm(this.dataset.confirm)"
        data-confirm="${esc(t(locale, 'pi.owner.offConfirm'))}"
      >${esc(t(locale, 'pi.owner.off'))}</button>
    </form>
  </div>`;
}

/**
 * M44 — did a closure she stated withhold the date this quote would have
 * promised?
 *
 * G5 — READ FROM THE QUOTE, no longer re-derived. This used to re-run the
 * closure check against TODAY's closures, on the view that the calendar is hers
 * and may change. But the card says "no delivery date was promised", which is a
 * statement about what the QUOTE said — and a closure added after a date was
 * promised made the card state the opposite of what the buyer was told. The
 * quote now records what it said (0040); the buyer's proof page and this card
 * read the same record, so they cannot disagree.
 */
function withheldFrom(
  stored: { label?: unknown; from?: unknown; to?: unknown } | null,
): { label: string; from: Date; to: Date } | null {
  if (!stored || typeof stored.label !== 'string') return null;
  const from = new Date(String(stored.from ?? ''));
  const to = new Date(String(stored.to ?? ''));
  return Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())
    ? null : { label: stored.label, from, to };
}

/**
 * M45 — did this buyer ask for a sample, and could she be answered?
 *
 * Two rows, no inference: the request exists because the buyer's own words
 * matched, and the policy exists because the owner wrote it.
 */
async function sampleAsk(
  tx: Tx, businessId: BusinessId, conversationId: string,
): Promise<{ policyStated: boolean; samplesPage: boolean } | null> {
  const asked = (await sql<{ id: string }>`
    select id from sample_requests
     where business_id = ${businessId} and conversation_id = ${conversationId}
       and handled_at is null limit 1`.execute(tx)).rows[0];
  if (!asked) return null;
  const kind = (await sql<{ kind: string | null }>`select kind from businesses where id = ${businessId}`.execute(tx)).rows[0]?.kind ?? null;
  return { policyStated: (await tenantRepos(tx, businessId).catalog.samplePolicy()) !== null, samplesPage: tradesForExport(kind) };
}

/**
 * M43b — the same total, in the money she thinks in. Or nothing at all.
 *
 * ABSENT WHEN SHE HAS NOT STATED A RATE. Not "approximately", not a live rate,
 * not last month's: a figure in ￥ that she did not authorise the arithmetic
 * for is a number from outside her rules, which is the one thing this product
 * refuses everywhere else. She sets a rate on the settings page and it appears.
 *
 * When it does appear, the DATE appears with it, because a rate she set in
 * January is her decision to keep or change and she cannot make that decision
 * without seeing it.
 */
function inHerMoney(total: Money, rate: OwnerRate | null, locale: Locale): string {
  if (!rate) return '';
  const c = convertMoney(total, rate.to, [rate]);
  if (!c.ok) return '';
  return ` · <span class="her-money">${esc(show.money(locale, c.value.money))} <span class="muted">${
    esc(t(locale, 'rate.at', { date: show.date(locale, rate.statedAt) }))}</span></span>`;
}

/**
 * A5.4 — hand this buyer to another assistant. The owner (and, J7, a team lead) decides who
 * answers, so only they are shown it; and with one assistant there is no choice
 * to offer. A closed conversation has nobody answering it.
 */
function assistantControl(d: ConversationDetail, locale: Locale, viewer: Viewer): string {
  const choices = d.assistantChoices ?? [];
  if (!(viewer.isOwner || viewer.lead) || choices.length < 2 || d.status === 'done') return '';
  return `<form method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/assistant" class="as-hand">
      <label class="muted" for="as-hand">${esc(t(locale, 'conv.assistant.label'))}</label>
      <select id="as-hand" name="assistant">${choices.map((c) =>
        `<option value="${esc(c.id)}"${c.current ? ' selected' : ''}>${esc(assistantJob(locale, c))}</option>`).join('')}</select>
      <button class="btn" type="submit">${esc(t(locale, 'conv.assistant.button'))}</button>
    </form>`;
}

/**
 * The design pass (2026-09-29) — every other card on this page is drawn as a
 * state of the one card: a dot, the state's own words, then why and what to
 * do. `warn` waits for the owner; `bad` did not happen. The word carries the
 * state; the dot only marks it, so nothing rests on colour alone.
 */
const stateHead = (tone: 'warn' | 'bad', title: string): string =>
  `<p class="stateline rf-h">${signalMark(tone === 'warn' ? 'waiting' : 'failed')} <b>${esc(title)}</b></p>`;

/**
 * G5b — a reply that waited past the day its channel allows. It was never
 * sent and cannot be now: the card says so and where the owner can still
 * answer (the channel's own app), instead of a Send the channel would refuse.
 */
function expiredCard(d: ConversationDetail, locale: Locale): string {
  if (!d.expiredDraft || d.pendingDraft) return '';
  const say = { name: assistantName(locale), channel: channelName(locale, d.channel ?? 'whatsapp') };
  return `<div class="card refused">
    ${stateHead('bad', t(locale, 'expired.title'))}
    <blockquote class="unsure-q" dir="auto">${esc(d.expiredDraft.text)}</blockquote>
    <div class="rf-y muted">${esc(t(locale, 'expired.why', say))}</div>
    <div class="rf-d">${esc(t(locale, 'expired.do', say))}</div>
  </div>`;
}

/**
 * THE APPROVAL CARD (the design pass, 2026-09-29; rebuilt in phase 2 of the UI
 * rebuild, 2026-10-02). One card, one decision, drawn decision first: who
 * drafted it and where it goes; what made it wait, if anything; the reply ONCE,
 * in the only box on the page; the acts — Send (the one fill), then Hand to me
 * and No reply needed, both outlined; and last, one quiet line that opens to
 * what was understood and how the reply was read.
 *
 * Phase 2 took out what the page already shows or what did nothing: the
 * customer's message is directly above the card in the transcript, so the card
 * no longer repeats it, nor who asked and when; "Edit" only put the cursor in
 * a box that is always editable, so it went; and the card stays in the page's
 * own order on every width — it no longer docks over the transcript, so
 * opening "How … read this" pushes nothing over the customer's words.
 *
 * ONE FORM, ONE SEND. The box is the reply: Send posts what is in it, and the
 * route sends it as it was drafted or as the owner's edit, through the same
 * approval path as before (`command=send`). Hand to me posts the same form to
 * the take-over route. Nothing here needs the script.
 *
 * "No reply needed" is its own act, not a fourth button: the customer wrote
 * "thanks 👍", a reply was drafted, and the right answer is silence without
 * taking the conversation over (it was Skip). It changes something, so it is
 * a button; it is the quiet one, words at the far end, so the row still reads
 * as three choices about the reply.
 *
 * Moved off the card: "Stop doing this alone" lives on the assistant's page,
 * where how much it sends alone is set; the paragraphs that explained the
 * buttons are gone — the labels say what the buttons do. What made the draft
 * wait (its hold, the disclosure, a contradicted price, a forbidden word) is
 * the card's state line, drawn before anything else on it.
 */
/**
 * Where the card's two forms post. A conversation's own routes, unless the card
 * is drawn elsewhere: Practice (P4) draws this same card for the practice copy's
 * reply, posting to its own routes — one card, one approval path.
 */
export type ApprovalTargets = {
  readonly act: string; readonly handTo: string;
  /** G10 — where "translate it for me" posts; absent (Practice), no button. */
  readonly translate?: string;
  /** Jury fix D5 — the act route takes Remove and "Remove … and send"; absent (Practice), the warnings stay in the fold. */
  readonly fix?: boolean;
  /** Jury fix D5 — "It's right — save it" on a claim: the owner's alone, as How you sell is. */
  readonly vouch?: boolean;
  /** Jury fix D10 — "Also save this as the answer" beside Send: the owner's alone, as Knowledge's taught answers are. */
  readonly teach?: boolean;
};

function sendingUnavailable(locale: Locale): string {
  return workspaceFrozen() ? t(locale, 'send.frozen') : messagingOff() ? t(locale, 'send.off') : '';
}

export function approvalCard(d: ConversationDetail, locale: Locale, now: Date, targets?: ApprovalTargets): string {
  const p = d.pendingDraft;
  if (!p) return '';
  const cid = encodeURIComponent(d.conversationId);
  const to: ApprovalTargets = targets ?? { act: `/app/inbox/${cid}/act`, handTo: `/app/inbox/${cid}/takeover`, translate: `/app/inbox/${cid}/translate`, fix: true };
  const name = assistantName(locale);
  const channel = d.channel ? channelName(locale, d.channel) : null;
  const { closing, state, foreign, how, window, fixes, cutSend, unavailable } = approvalChecks(d, p, locale, now, to);
  // Jury fix D5 — an unconfirmed claim takes the strong button from Send: "Remove 'CE certified' and send" when every
  // claim comes out cleanly, none when one cannot; "Send as written" stays, plain.
  const primary = cutSend ? (cutSend.clean ? { command: 'cutsend', label: cutSend.label } : null)
    : { command: 'send', label: t(locale, 'inbox.action.send') };

  // Who drafted it, and where Send sends it. Who asked and when is the
  // transcript's caption directly above the card; it is not said twice.
  // The owner, 2026-11-29 ("just the logo everywhere"): the assistant's name says who drafted it; the seal is not repeated here.
  const top = `<div class="top"><span class="as">${copilotMark(16, 'cm')} ${
    esc(t(locale, 'card.drafted', { name }))}</span>${channel ? `<span class="k">${esc(t(locale, 'card.goes', { channel }))}</span>` : ''}</div>`;

  return `<section class="card draft" id="approve" aria-labelledby="approve-h">
      ${/* The UI correction (2026-11-13, F12's fix round) — what the reply is, why it waits, the reply and its two
           answers are one block (`draft-dock`), so a phone can hold that block above its tab bar WHOLE: the two
           answers never rest over the reply's own words. "No reply needed" follows the block in a form of its own,
           carrying the draft it puts away: that command never read the box, so what it does is unchanged. */ ''}<div class="draft-dock">
      <h2 id="approve-h" class="sr">${esc(t(locale, 'buyers.review.title', { name }))}</h2>
      ${top}
      ${closing}
      ${state}
      ${foreign}
      <form method="post" action="${esc(to.act)}" class="approve">
        <input type="hidden" name="draftId" value="${esc(p.draftId)}" />
        <label for="reply" class="sr">${esc(t(locale, 'card.reply'))}</label>
        ${p.ownerEdit ? `<p class="muted" role="note">${esc(t(locale, 'inbox.edit.kept'))}</p>` : ''}
        ${/* CC-24 — the box opens with the owner's kept edit, else with the draft itself: an edit, not a retyping.
             CC-26 — and what is typed in it is kept by the page's script, by conversation and box, until it is sent. */ ''}<textarea id="reply" name="edit" rows="${replyRows(p.ownerEdit ?? p.draftText)}" dir="auto" data-keep="${esc(`${d.conversationId}:edit`)}">${esc(p.ownerEdit ?? p.draftText)}</textarea>
        ${fixes}
        ${/* Jury fix D10 (AGENT-26, AGENT-M14) — teaching at the moment of correction: ticked, the words that go are kept
             as the answer to this customer's question, for every customer who asks it. Unticked by default. */ ''}${
          to.teach && !unavailable ? `<label class="teach-it"><input type="checkbox" name="teach" value="1" /> ${esc(t(locale, 'card.d10.teach'))}</label>` : ''}
        ${unavailable ? `<p class="fwarn" id="send-off" role="note">${esc(unavailable)}</p>` : ''}
        <div class="acts">
          ${unavailable
            ? `<button class="btn" type="button" disabled aria-describedby="send-off">${esc(t(locale, 'inbox.action.send'))}</button>`
            : `${primary ? `<button class="${NEEDS_ACT}" type="submit" name="command" value="${primary.command}">${esc(primary.label)}</button>` : ''}${
              cutSend ? `<button class="btn" type="submit" name="command" value="send">${esc(t(locale, 'card.d5.sendAsIs'))}</button>` : ''}`}
          <button class="btn" type="submit" formaction="${esc(to.handTo)}">${esc(t(locale, 'card.handToMe'))}</button>
        </div>
      </form>
      </div>
        ${/* Phase 9 (V1-237) — the owner's call (2026-10-03): "No reply needed" leaves the row of
             the two answers and sits on its own line under them, with the window; it puts
             the reply away for good, so it asks first. What it does when pressed is unchanged. */ ''}<form method="post" action="${esc(to.act)}" class="acts-more">
          <input type="hidden" name="draftId" value="${esc(p.draftId)}" />
          <button class="btn" type="submit" name="command" value="不回"
            onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'card.noReply.confirm'))}">${esc(t(locale, 'card.noReply'))}</button>
          ${window ? `<p class="src">${window}</p>` : ''}
        </form>
      ${how}
    </section>`;
}

/**
 * Everything the card checks before Send — what made the reply wait, the window's clock, a language the owner may not
 * read, each figure's and claim's source — one definition, drawn by the card above and by the Split Today preview's
 * decision card, so neither can lose one. `statesPrice`: the reply's own words carry a price or a total.
 */
export function approvalChecks(d: ConversationDetail, p: NonNullable<ConversationDetail['pendingDraft']>, locale: Locale, now: Date, to: ApprovalTargets) {
  const name = assistantName(locale);
  const channel = d.channel ? channelName(locale, d.channel) : null;
  const lastIn = [...d.messages].reverse().find((m) => m.direction === 'inbound') ?? null;
  const r = d.reading ?? null;

  // What made it wait: a dot, the state's word, then today's sentence for it.
  const waitsHtml = (sentence: string) => `<p class="stateline" role="note">${signalMark('waiting')} <b>${
    esc(t(locale, 'card.waiting'))}</b> ${sentence}</p>`;
  const waits = (sentence: string, english = false) => waitsHtml(english ? `<bdi lang="en" dir="ltr">${esc(sentence)}</bdi>` : esc(sentence));
  const state = [
    p.heldBecause ? waits(t(locale, `inbox.draft.held.${p.heldBecause}` as MessageKey, { name })) : '',
    // 0229 — which step of the owner's procedure this reply does.
    p.procedure ? `<p class="stateline" role="note">${esc(t(locale, 'inbox.draft.procedure', { title: p.procedure.title, step: p.procedure.step, of: p.procedure.of, do: p.procedure.do ?? '' }))}</p>` : '',
    p.disclosureSent ? waits(t(locale, 'inbox.draft.held.disclosure_sent', { name })) : '',
    // 5.5 — its sentence is English only: on an Arabic page it is set apart as English, its full stop on its own side.
    p.withheld?.reason === 'order_facts' ? waitsHtml(sayOnPage(locale, 'inbox.draft.held.order_facts', { name }))
    : p.withheld ? waits('language' in p.withheld
      ? t(locale, `inbox.draft.held.${p.withheld.reason}`, { name, language: languageName(locale, p.withheld.language) })
      : 'key' in p.withheld
        ? t(locale, `inbox.draft.held.${p.withheld.reason}`, { name, key: String(p.withheld.key) })
        : t(locale, `inbox.draft.held.${p.withheld.reason}`, { name }), p.withheld.reason === 'owner_follow_up' && labelLang(locale, 'inbox.draft.held.owner_follow_up') !== undefined) : '',
    p.contradicts ? contradictionBlock(p.contradicts, locale) : '',
    p.forbidden?.length ? `<p class="held-why"><bdi>${esc(t(locale, 'inbox.draft.held.words', { terms: quoted(locale, p.forbidden) }))}</bdi></p>` : '',
    // B3 — the figures themselves, and the one place that fixes them.
    p.stalePrices?.length ? `<p class="held-why"><bdi>${esc(t(locale, 'inbox.draft.held.stalePrices', { figures: quoted(locale, p.stalePrices) }))}</bdi> <a href="/app/assistant/knowledge">${esc(t(locale, 'inbox.draft.held.stalePrices.fix'))}</a></p>` : '',
  ].join('');

  // 5.5 (t1r's ruling, 2026-11-10) — a code the order record names ("1Z999AA10123456784") is listed whole, as written,
  // never as its digit runs; every other figure as G10 lists it, all in the order the reply writes them.
  const figuresListed = (text: string, sourced: OrderSourced | null): string[] => {
    const codes = [...new Set((sourced?.figures ?? []).flatMap((f) =>
      typeof f !== 'number' && f.kind === 'identifier' && f.written && text.includes(f.written) ? [f.written] : []))];
    if (codes.length === 0) return figuresIn(text);
    let masked = text;
    for (const c of codes) masked = masked.split(c).join(' '.repeat(c.length));
    const western = westernDigits(masked);
    return [...figuresIn(masked).map((n) => ({ n, at: western.indexOf(n) })), ...codes.map((n) => ({ n, at: text.indexOf(n) }))]
      .sort((a, b) => a.at - b.at).map((x) => x.n);
  };
  // G10 (decision 38) — a reply in a language the owner may not read: said so,
  // its figures listed in Western digits from the reply itself, and a
  // translation into the owner's own language on request — never sent.
  const foreign = p.language && p.language !== locale ? (() => {
    const nums = figuresListed(p.draftText, p.orderSourced ?? null);
    const tr = p.translation && p.translation.locale === locale ? p.translation.text : null;
    return `<div class="foreign">
      ${waits(t(locale, 'card.foreign', { language: languageName(locale, p.language!) }))}
      ${nums.length ? `<p class="muted">${esc(t(locale, 'card.foreign.figures'))} ${nums.map((n) => `<bdi dir="ltr">${esc(n)}</bdi>`).join(', ')}</p>` : ''}
      ${tr ? `<p class="k">${esc(t(locale, 'card.foreign.translation', { language: languageName(locale, locale) }))}</p>
      <blockquote class="said" dir="auto">${esc(tr)}</blockquote>`
        : to.translate ? `<form method="post" action="${esc(to.translate)}"><input type="hidden" name="draftId" value="${esc(p.draftId)}" />
      <button class="btn" type="submit">${esc(t(locale, 'card.foreign.translate', { language: languageName(locale, locale) }))}</button></form>` : ''}
    </div>`;
  })() : '';

  // Understood: what they want, the product, the quantity (only if they gave one), the language.
  const prod = productName(locale, d.product);
  const intentKey = r?.intent ? `card.intent.${r.intent}` as MessageKey : null;
  const understood = [
    intentKey && t(locale, intentKey) !== intentKey ? t(locale, intentKey) : null,
    prod,
    r?.quantity ? show.quantityOf(locale, r.quantity.value, r.quantity.unit || t(locale, 'product.unit.pcs')) : null,
    r?.language ? languageName(locale, r.language) : null,
  ].filter((x): x is string => !!x);
  const und = understood.length
    ? `<p class="und"><span class="k">${esc(labelled(locale, t(locale, 'card.understood'), '').trimEnd())}</span> <span>${understood.map((x) => `<bdi>${esc(x)}</bdi>`).join(' · ')}</span></p>`
    : '';

  // How it was read: one line per product name and figure in the reply, each with its source.
  const read = readReply({
    reply: p.draftText,
    includeSmallFigures: true,
    productNames: [d.product.name, d.product.nameZh].filter((x): x is string => !!x),
    // The quote's figures always count: from the loader with the extras it read,
    // else the three the page already holds.
    quote: r?.quote ?? (d.quote ? {
      unitPrice: numeralOf(d.quote.unitPrice), total: numeralOf(d.quote.total), quantity: d.quote.quantity,
      discountPct: 0, leadTimeDays: null, moq: null,
    } : null),
    theirTexts: d.messages.filter((m) => m.direction === 'inbound').map((m) => m.text),
    heldQuantity: d.quantity,
    productCodes: [ownSku(d.product.sku)].filter((x): x is string => x !== null),
    // 5.5 — the figures of this reply its verified Shopify order holds, as recorded beside the draft.
    orderFigures: p.orderSourced?.figures ?? [],
  });
  const figure = (l: Extract<ReadingLine, { kind: 'figure' }>): string =>
    l.words !== undefined ? l.words
    : l.source === 'price' && d.quote ? show.money(locale, d.quote.unitPrice)
    : l.source === 'total' && d.quote ? show.money(locale, d.quote.total)
    : l.value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  // The fix wave (w4-conversation-01) — "check this" is not "waiting for you": ink, and a question
  // mark, never the magenta ○. (w4-conversation-07) — each part in a span of the page's direction,
  // so in Arabic the figure stands beside its mark, not at the far edge of the row.
  // (w4-conversation-08) — a code in the pointer never breaks at its hyphen.
  const line = (ok: boolean, said: string, source: string, where = '', inspection = '') =>
    `<li><span class="${ok ? 'mk' : 'mk check'}" aria-hidden="true">${ok ? shape('ok') : UNSURE[locale]}</span><span><bdi>${esc(said)}</bdi></span><span>${source}${
      where ? ` <bdi class="muted">${esc(where).replace(/[^\s]*[\p{L}\p{N}]-[\p{L}\p{N}][^\s]*/gu, (w) => `<span class="fig">${w}</span>`)}</bdi>` : ''}</span>${inspection}</li>`;
  // Phase 9 (V1-242) — the product's name kept whole where the line has room:
  // «سعر LED String Lights / 10m في قائمة أسعارك» broke the name in two.
  const priceSource = (product: string): string =>
    esc(t(locale, 'card.source.price', { product: '\u0000' })).replace('\u0000', `<bdi class="pname">${esc(product)}</bdi>`);
  // Phase 9 (V1-220) — where in the reply a figure stands: "300" alone was
  // unreadable; "…model ZX-300 has…" says it came from the model's name.
  const whereIn = (value: number): string => {
    const text = p.draftText;
    const forms = [String(value), value.toLocaleString('en-US')];
    const at = forms.map((f) => text.indexOf(f)).filter((i) => i >= 0).sort((x, y) => x - y)[0];
    if (at === undefined) return '';
    const from = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 14)) + 1);
    const toSpace = text.indexOf(' ', Math.min(text.length, at + String(value).length + 10));
    const to = toSpace < 0 ? text.length : toSpace;
    return `${from > 0 ? '…' : ''}${text.slice(from, to).trim()}${to < text.length ? '…' : ''}`;
  };
  const inspectFigure = (l: Extract<ReadingLine, { kind: 'figure' }>): string => {
    if (l.source === 'unsourced' || l.source === 'order') return '';
    const inspect = (body: string) => `<details class="reading-proof"><summary>${esc(t(locale, 'inbox.tools.source', { value: figure(l) }))}</summary>${body}</details>`;
    if (l.source === 'their_words') {
      const index = d.messages.findIndex((m) => m.direction === 'inbound' && (l.words !== undefined ? m.text === l.customerText : extractNumerals(m.text).some((n) => near(n.value, l.value))));
      const message = d.messages[index];
      return inspect(message ? `<blockquote dir="auto">${esc(message.text)}</blockquote><a href="#message-${index}">${esc(t(locale, 'inbox.tools.messageSource'))}</a>`
        : `<p>${esc(t(locale, 'inbox.tools.recordedQuantity'))}</p>`);
    }
    if (l.source === 'discount' || l.source === 'lead_time') {
      const kind = l.source === 'discount' ? 'discount_pct' : 'lead_time_days';
      const savedRule = d.quote?.appliedRules?.some((rule) => rule.startsWith(`${kind}:`) && near(Number(rule.slice(kind.length + 1)), l.value));
      const recorded = t(locale, savedRule ? (l.source === 'discount' ? 'inbox.tools.savedDiscount' : 'inbox.tools.savedLeadTime') : 'inbox.tools.savedQuoteValue', { value: l.value.toLocaleString('en-US', { maximumFractionDigits: 4 }) });
      // Current controls are labelled as such; they are not a historical rule snapshot.
      const current = l.source === 'discount' ? `<a href="/app/assistant/prices#volume">${esc(t(locale, 'inbox.tools.currentPriceRules'))}</a>`
        : !savedRule && d.quote?.productId ? `<a href="/app/products/${encodeURIComponent(d.quote.productId)}">${esc(t(locale, 'inbox.tools.currentProduct'))}</a>` : '';
      return inspect(`<p>${esc(recorded)}</p>${current}`);
    }
    const productId = d.quote?.productId;
    if (!productId) return '';
    const calculation = d.quote && (l.source === 'price' || l.source === 'total')
      ? `${show.quantity(locale, d.quote.quantity)} × ${show.money(locale, d.quote.unitPrice)} = ${show.money(locale, d.quote.total)}` : '';
    return inspect(`${calculation ? `<p><bdi>${esc(calculation)}</bdi></p>` : ''}<a href="/app/products/${encodeURIComponent(productId)}">${esc(t(locale, 'inbox.tools.currentProduct'))}</a>`);
  };
  const reasons = [
    ...read.lines.map((l) => l.kind === 'product'
      ? line(true, inQuotes(locale, l.name), esc(t(locale, 'card.source.product')))
      : l.kind === 'code' ? line(true, l.code, esc(t(locale, 'card.source.code')))
      : line(l.source !== 'unsourced', figure(l), (l.source === 'price'
        ? (prod ? priceSource(prod) : esc(t(locale, 'card.source.priceAny')))
        : l.source === 'order' ? sayOnPage(locale, 'card.source.order', { order: p.orderSourced?.order ?? '' })
        : esc(t(locale, `card.source.${l.source}` as MessageKey))), l.source === 'unsourced' ? whereIn(l.value) : '', inspectFigure(l))),
    ...d.knowledgeUsed.map((k) => line(true, k, esc(t(locale, 'card.source.taught')))),
    // Phase 9 (V1-221, V1-253) — a claim the reply makes (a certification, a
    // term, a guarantee), and whether you confirmed it: "CE certified" stood in
    // a draft with nothing on the card, while no certification was confirmed.
    ...detectClaims(p.draftText).map((c) => {
      const confirmed = (d.claimsAllowed ?? []).includes(`${c.kind}:${c.claimKey}`);
      return line(confirmed, inQuotes(locale, c.matchedText), esc(t(locale, confirmed ? 'card.source.claim' : 'card.source.claimUnconfirmed')));
    }),
    ...(r?.differsOn === null || r?.differsOn === undefined ? []
      : r.differsOn.length === 0 ? [line(true, t(locale, 'card.checked'), esc(t(locale, 'card.checked.same')))]
      : [line(false, t(locale, 'card.checked.differs'), esc(t(locale, 'card.checked.differsOn', {
          fields: formatList(locale, r.differsOn.map((f) => t(locale, `card.field.${f}` as MessageKey))),
        })))]),
  ];
  // One quiet line under the acts, opening downward: what was understood, and
  // how the reply was read. A figure nothing accounts for is said on the line
  // itself, with the ○ that marks it in the list it opens.
  // Phase 9 (V1-222) — which figure, and which claim: "Not every figure has a
  // source" sent the owner into the fold to find out. A count of reasons beside
  // it said nothing the owner acts on, so the line carries only what needs them.
  const unsourced = [...new Set(read.lines.flatMap((l) => (l.kind === 'figure' && l.source === 'unsourced' ? [figure(l)] : [])))];
  const unconfirmed = [...new Set(detectClaims(p.draftText)
    .filter((c) => !(d.claimsAllowed ?? []).includes(`${c.kind}:${c.claimKey}`)).map((c) => inQuotes(locale, c.matchedText)))];
  // The fix wave (w4-conversation-02) — both, when both: a claim you never confirmed was left
  // off the line whenever a figure had no source, and the owner had to open the fold to learn it.
  const check = (words: string) => `<span class="c check"><span aria-hidden="true">${UNSURE[locale]}</span> ${esc(words)}</span>`;
  const warnings = (unsourced.length ? check(t(locale, 'card.unsourcedWhich', { figures: formatList(locale, unsourced) })) : '')
    + (unconfirmed.length ? check(t(locale, 'card.unconfirmedWhich', { claims: formatList(locale, unconfirmed) })) : '');
  // Jury fix D5 (DESK-29, AGENT-6, AGENT-25) — where the card can act on them, each thing it cannot vouch for is a
  // whole sentence above Send, with Remove, "It's right — save it" and Edit beside it; the fold keeps only its list.
  const box = p.ownerEdit ?? p.draftText;
  const claimsOpen = to.fix ? openClaims(box, d.claimsAllowed ?? []) : [];
  const writtenIn = (value: number): string | null =>
    [String(value), value.toLocaleString('en-US')].find((f) => box.includes(f)) ?? null;
  const figuresOpen = to.fix ? [...new Map(read.lines.flatMap((l) => {
    if (l.kind !== 'figure' || l.source !== 'unsourced') return [];
    const written = writtenIn(l.value);
    return written ? [[written, { written, shown: figure(l) }] as const] : [];
  })).values()] : [];
  const productId = d.quote?.productId ?? null;
  const editLink = `<a class="fix-edit" href="#reply">${esc(t(locale, 'card.d5.edit'))}</a>`;
  const fixRow = (sentence: string, cut: string, save: string): string =>
    `<li><p><span class="mk check" aria-hidden="true">${UNSURE[locale]}</span> <span>${sentence}</span></p><div class="fix-acts">${
      `<button class="btn" type="submit" name="cut" value="${esc(cut)}">${esc(t(locale, 'card.d5.remove'))}</button>`}${save}${editLink}</div></li>`;
  const fixRows = [
    ...claimsOpen.map((c) => fixRow(esc(t(locale, 'card.d5.claim', { claim: '\u0001' })).replace('\u0001', `<bdi>${esc(inQuotes(locale, c.matchedText))}</bdi>`), `claim:${c.kind}:${c.claimKey}`,
      to.vouch ? `<button class="btn" type="submit" name="vouch" value="${esc(`${c.kind}:${c.claimKey}`)}">${esc(t(locale, 'card.d5.vouch'))}</button>` : '')),
    ...figuresOpen.map((f) => {
      const clause = clauseOf(box, f.written) ?? f.written;
      const teach = `/app/assistant/knowledge${productId ? `/products/${encodeURIComponent(productId)}` : ''}?teach=${encodeURIComponent(clause.slice(0, 120))}#teach`;
      return fixRow(esc(t(locale, 'card.d5.figure', { figure: '\u0000', clause: '\u0001' }))
        .replace('\u0000', `<bdi class="fig">${esc(f.shown)}</bdi>`).replace('\u0001', `<bdi>${esc(inQuotes(locale, clause))}</bdi>`),
        `figure:${f.written}`, `<a class="fix-save" href="${esc(teach)}">${esc(t(locale, 'card.d5.vouch'))}</a>`);
    }),
  ];
  const fixes = fixRows.length
    ? `<div class="fixes" role="group" aria-labelledby="fixes-h"><p class="k" id="fixes-h">${esc(t(locale, 'card.d5.title'))}</p><ul>${fixRows.join('')}</ul></div>`
    : '';
  // An unconfirmed claim: Send is no longer the strongest button. "Remove 'CE certified' and send" is, when every
  // claim comes out cleanly; when one cannot (its clause carries the price), there is no strong button at all.
  const cutSend = claimsOpen.length ? {
    label: t(locale, 'card.d5.cutSend', { claims: formatList(locale, claimsOpen.map((c) => inQuotes(locale, c.matchedText))) }),
    clean: cutClaims(box, claimsOpen) !== null,
  } : null;
  const how = reasons.length || und
    ? `<details class="reading"><summary><span class="t">${esc(t(locale, 'card.reasons', { name }))}</span>${
        warnings && !fixes ? `<span class="approval-warnings">${warnings}</span>` : ''}</summary>${
        und}${reasons.length ? `<ul class="reasons">${reasons.join('')}</ul>` : ''}</details>`
    : '';

  // The reply's window, where the channel has one: until when it can still go.
  const hours = d.channel ? CHANNEL_REGISTRY[d.channel as OutreachChannel]?.replyWindowHours ?? null : null;
  const until = hours !== null && lastIn?.at ? new Date(lastIn.at.getTime() + hours * 3_600_000) : null;
  const window = channel && until && until > now
    ? `<span>${esc(t(locale, 'card.window', { channel, time: show.until(locale, until, now) }))}</span>` : '';
  // CH5 — the window's clock: under two hours left, the card says so first, in words.
  const closing = channel && until && until > now && until.getTime() - now.getTime() <= CLOSING_SOON_MS
    ? `<p class="stateline" role="note">${signalMark('waiting')} <b>${esc(t(locale, 'card.closingSoon'))}</b> ${
        esc(t(locale, 'card.closingIn', { channel, left: show.timeLeft(locale, until.getTime() - now.getTime()) }))}</p>`
    : '';

  const statesPrice = read.lines.some((l) => l.kind === 'figure' && (l.source === 'price' || l.source === 'total'));
  // Practice posts only to its own simulation and never needs live messaging.
  const unavailable = d.sendOff ? t(locale, `card.sendOff.${d.sendOff}` as MessageKey)
    : to.act === '/app/sandbox/act' ? '' : sendingUnavailable(locale);
  return { closing, state, foreign, how, window, statesPrice, fixes, cutSend, unavailable };
}

/**
 * Phase 2 — the reply box shows the whole draft: where the browser can, it
 * grows to its text (`field-sizing: content`); elsewhere it opens with enough
 * rows for the draft at a phone's width (about 32 characters a line), never
 * fewer than three nor more than ten. A draft cut off just above Send was the
 * audit's complaint.
 */
export const replyRows = (text: string): number => {
  const lines = text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(Array.from(l).length / 32)), 0);
  return Math.min(10, Math.max(3, lines));
};

/** A language's name in the owner's language ("English", "英语", "الإنجليزية"); the code if unknown. */
export function languageName(locale: Locale, code: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** A transcript this short sits whole in a laptop's first screen under the strip (V1-239). */
const FEW_MESSAGES = 6;
const FEW_CHARS = 600;

/** The strip's separator: a line may break after it, never before it. */
const CU_SEP = '&nbsp;· ';


/**
 * THE WARMTH RUN (2026-10-03), phase 5 — THE CATCH-UP STRIP. Whoever opens a
 * conversation may never have seen it: the owner, or whoever runs the
 * socials. Above the messages, in the first screen on a phone, it says who
 * this is, where they write, what they have bought and spent, and where things
 * stand now.
 *
 *   - Their face, which opens their card (`faceLink`), and their name — the
 *     page's one heading, drawn as the header always drew it (`buyerWho`).
 *   - Where they write (`reachedOn`, the panel's own line); what they bought —
 *     the products of their orders that stand, "Canvas tote ×2, Apron" — and
 *     what they spent (`customerValues`), or "Nothing bought yet"; what this
 *     conversation is about, when it is not something they bought: "Asked
 *     about LED String Lights 10m, 5,000 pcs" (the conversation's product and
 *     quantity, else the panel's reading or the newest price worked out for
 *     them); "Regular" when Nomi counts them one.
 *   - The fix wave (w4-conversation-05, -15): a customer who bought nothing
 *     had no line about buying at all, and the product under the strip was
 *     unlabelled — bought, or asked about? — and repeated what "Bought" named.
 *     It is the strip's own labelled line now, said once.
 *   - THE STATE OF PLAY (`stateOfPlay`, pure, its precedence in one place):
 *     the pill says who it waits for — "Needs you" whenever the Buyers list
 *     puts them under it, in its words; otherwise who holds the conversation,
 *     as the header said — and the line after it says why, or what happened
 *     last.
 *
 * The rest of the customer stays in the panel beside the conversation on a
 * wide screen; the strip does not repeat it on a phone. Right to left, the
 * face sits at the start (the right) and every name, figure and address is
 * isolated.
 */
function catchUpStrip(d: ConversationDetail, locale: Locale, now: Date, viewer: Viewer): string {
  const c = d.catchUp ?? null;
  const who = d.buyer ?? t(locale, 'common.buyer');
  const spoken = (d.reading?.language ?? '').trim().toLowerCase().slice(0, 2);
  const writesIn = /^[a-z]{2}$/.test(spoken) && spoken !== locale.slice(0, 2).toLowerCase() ? spoken : null;
  const row = {
    orderWaiting: Boolean(d.orderProposal), deletionWaiting: Boolean(d.deletionAsk), ownership: d.ownership,
    handoffReason: d.handoffReasons[0] ?? null, awaitingReview: d.pendingDraft !== null && d.ownership === 'AI',
    answeredBy: d.answeredBy ?? null,
  };
  const waitingForUs = d.waitingReply && !row.orderWaiting && !row.deletionWaiting && !row.awaitingReview && d.ownership === 'AI';
  const play = waitingForUs ? { kind: 'needs' as const } : stateOfPlay({
    orderWaiting: row.orderWaiting, deletionWaiting: row.deletionWaiting,
    handedOver: d.ownership === 'WAITING_HUMAN', handoffReason: row.handoffReason, replyToReview: row.awaitingReview,
    lastOrder: c?.lastOrder ?? null, quoteSentAt: c?.quoteSentAt ?? null,
    lastFromThemAt: c?.lastFromThemAt ?? null, lastMessage: c?.lastMessage ?? null,
  }, now);
  /*
   * The cleanup (2026-11-26, the owner: "nothing bought yet, answered, gone quiet, nothing since, Wed Oct 28") — ONE
   * line under the name, and nothing the page says again lower down:
   *   - a reply waiting for the owner's OK is the draft card's own line, directly under the thread: the head is silent;
   *   - "Gone quiet" is the whole state where the assistant holds the conversation (the day is the thread's own
   *     divider, and the pill's hover); where a person holds it, who holds it stays and "Gone quiet" follows;
   *   - "Last message · who · when" restated the thread's last bubble: the pill alone;
   *   - ONE state: where the assistant holds the conversation and the rows tell where things stand (an order, a quote
   *     waiting, who spoke last), that is the state; "Answered" beside it said two things. Who holds it, where a
   *     person does, stays.
   */
  const reviewOnly = play.kind === 'needs' && row.awaitingReview && !row.orderWaiting && !row.deletionWaiting && d.ownership === 'AI';
  const quietSince = play.kind === 'quiet' ? t(locale, 'catchup.state.quietSince', { date: show.date(locale, play.since) }) : '';
  const until = replyDeadline(d);
  const left = until && until > now ? until.getTime() - now.getTime() : null;
  const waitingForMessage = until && left === null && d.waitingReply && !row.orderWaiting && !row.deletionWaiting && !row.awaitingReview;
  const pill = waitingForMessage ? `<span class="pill">${esc(t(locale,'discover.wait'))}</span>`
    : reviewOnly ? ''
    : play.kind === 'needs' ? `<span class="pill warn">${esc(t(locale, 'inbox.filter.pending'))}</span>`
    : play.kind === 'quiet' && d.ownership === 'AI' && c ? `<span class="pill" title="${esc(quietSince)}">${esc(t(locale, 'catchup.state.quiet'))}</span>`
    : d.ownership === 'AI' && c && d.status !== 'paused' && (play.kind === 'ordered' || play.kind === 'quoted' || play.kind === 'talking' || play.kind === 'none') ? ''
    // The second test (2026-11-26) - "Answered" over "{name} is handling this": the card under the thread says it, once.
    : d.ownership === 'AI' && d.status === 'handled' && d.pendingDraft === null ? ''
    // Jury fix C9 — with a team, who holds it is the head's assignee (below the name), not a second pill.
    : d.ownership === 'OWNER_CONTROLLED' && (d.people ?? []).length > 1 ? ''
    : headerPill(d, locale, viewer);

  // Jury fix C9 (DESK-14, DESK-M3) — with more than one person on the Inbox: whose it is (the name opens the hand-over),
  // and anyone else who has it open now, so two people do not answer one customer twice.
  const viewers = d.viewers ?? [];
  // The line is drawn empty and hidden with a team, so the page's twenty-second question can fill it (liveScript).
  const viewing = viewers.length > 0 || (d.people ?? []).length > 1
    ? `<p class="cu-viewing" role="status"${viewers.length > 0 ? '' : ' hidden'}><span class="ok-viewing" aria-hidden="true"></span><bdi>${viewers.length > 0 ? esc(t(locale, 'conv.viewing', { who: viewers.join(', ') })) : ''}</bdi></p>` : '';
  const whoLine = viewing ? `<div class="cu-who">${viewing}</div>` : '';

  const speaker = (s: Speaker): string => s === 'buyer' ? `<bdi>${esc(who)}</bdi>`
    : s === 'person' ? esc(t(locale, 'conv.by.you')) : byAssistant(assistantName(locale));
  const head = (key: MessageKey): string => `<b>${esc(t(locale, key))}</b>`;
  // The fix wave (w4-conversation-14) — a line breaks only after a separator, never
  // before one, and never inside a time, a name or a reference: "Last message ·
  // Your assistant" over "· 16:31", and "USAB-de300000-" over "0001", read as broken.
  const when = (at: Date): string => `<span class="fig">${esc(show.shortWhen(locale, at, now))}</span>`;
  const story = !c || reviewOnly ? '' : ((): string => {
    switch (play.kind) {
      case 'needs': return waitingForUs && c.lastFromThemAt
        ? esc(t(locale, 'inbox.cue.wrote', { time: show.waited(locale, c.lastFromThemAt, now) }))
        : `<b><bdi>${esc(needsWhy(locale, row))}</bdi></b>`;
      case 'ordered': return [head('catchup.state.ordered'), `<bdi class="fig">${esc(play.reference)}</bdi>`, when(play.at)].join(CU_SEP);
      case 'quoted': return [head('catchup.state.quoted'), when(play.at)].join(CU_SEP);
      case 'quiet': return d.ownership === 'AI' ? '' : `<span title="${esc(quietSince)}">${head('catchup.state.quiet')}</span>`;
      case 'talking': return [head('catchup.state.talking'), `<span class="fig">${speaker(play.from)}</span>`, when(play.at)].join(CU_SEP);
      case 'last': return '';
      case 'none': return head('catchup.state.none');
    }
  })();

  // The owner, 2026-11-29: what they bought, asked about and spent is on their card (opened from the face and the
  // name), not typed under the name here.

  /*
   * The owner, 2026-12-11 ("it looks so outdated, and at the same time it just feels empty … not crowded, useful"): under
   * the name, ONE row of small facts, each with its mark — where things stand (a dot in its colour), where the customer
   * is, how long their channel still takes a reply, the language they write in. The channel's own mark sits on the
   * face. What they bought and spent stays on their card (the owner, 2026-11-29), and so does their address (2026-11-30).
   */
  const ch = d.channel ?? c?.channel ?? null;
  const chName = ch ? channelName(locale, ch) : '';
  const chLogo = ch === 'whatsapp' || ch === 'instagram' || ch === 'messenger' || ch === 'telegram' || ch === 'tiktok'
    ? brandSvg('cu-ch-i', ch, 14, `-cu-${ch}`) : ch === 'tiktok_shop' ? brandSvg('cu-ch-i', 'tiktok', 14, '-cu-tiktok_shop') : ch === 'email' ? icon('email', 'cu-ch-i') : ch === 'web_chat' ? icon('ch-chat', 'cu-ch-i') : '';
  const badge = c && chLogo ? `<span class="cu-ch" title="${esc(chName)}">${chLogo}<span class="sr">${esc(chName)}</span></span>` : '';
  const place = countryName(locale, d.country ?? null);
  const fact = (cls: string, mark: string, words: string, title = ''): string =>
    `<span class="cu-fact ${cls}"${title ? ` title="${esc(title)}"` : ''}>${mark}<span>${words}</span></span>`;
  const facts = [
    place ? fact('cu-place', icon('place', 'mi'), `<bdi>${esc(place)}</bdi>`) : '',
    until && left === null ? fact('cu-window soon', icon('reply-window', 'mi'), esc(t(locale, 'inbox.cue.closed', { channel: chName }))) : '',
    until && left !== null ? fact(`cu-window${left <= CLOSING_SOON_MS ? ' soon' : ''}`, icon('reply-window', 'mi'),
      esc(t(locale, 'catchup.window', { left: show.timeLeftShort(locale, left) })),
      t(locale, 'card.window', { channel: chName, time: show.until(locale, until, now) })) : '',
    writesIn ? `<span class="cu-lang">${icon('language', 'mi')}<span>${esc(t(locale, 'conv.writesIn', { language: languageName(locale, writesIn) }))}</span></span>` : '',
  ].filter(Boolean).join('');
  const stateHtml = pill || story ? `<p class="cu-state">${pill}${story ? `<span class="cu-story">${story}</span>` : ''}</p>` : '';

  // Beside the face: who, and under the name the row of facts. The tools stand at the row's end.
  return `<header class="catchup${c ? '' : ' bare'}">
      ${c ? faceLink({ clientId: c.clientId, name: d.buyer, photo: c.photo }, { size: 'l', label: t(locale, 'catchup.card', { who }),
        ...(customerActive(d, now) ? { after: `<span class="ok-dot" title="${esc(t(locale, 'conv.active.now'))}"></span>` } : {}) }) : ''}${badge}
      ${/* CC-20 — the buyer is what this page is about: its one heading. */ ''}<h1 class="who">${/* The owner, 2026-11-29 — the name is the door to who they are: their card where there is one, else their page. */ ''}${c
        ? `<a class="who-door" href="${cardHref(c.clientId)}" data-card>${buyerWho(locale, d.buyer, null)} <span class="cu-details">${esc(t(locale, 'panel.fileDoor'))}</span></a>`
        : `<a class="who-door" href="/app/conversations/${esc(encodeURIComponent(d.conversationId))}">${buyerWho(locale, d.buyer, null)}</a>`}</h1>
      ${/* Where things stand, "with a different color" (the owner, 2026-11-30), first in the row of facts. */ ''}${stateHtml || facts
        ? `<div class="cu-line" data-play="${waitingForMessage ? 'expired' : esc(play.kind)}">${stateHtml}${facts}</div>` : ''}
      ${whoLine}${sendingMarkHere(locale)}
    </header>`;
}

/** The customer wrote within the last five minutes: the one thing Nomi knows about whether they are there now. */
export const ACTIVE_WINDOW_MS = 5 * 60_000;
export const customerActive = (d: Pick<ConversationDetail, 'catchUp' | 'messages'>, now: Date): boolean => {
  const at = d.catchUp?.lastFromThemAt ?? [...d.messages].reverse().find((m) => m.direction === 'inbound')?.at ?? null;
  return at !== null && now.getTime() - new Date(at).getTime() >= 0 && now.getTime() - new Date(at).getTime() <= ACTIVE_WINDOW_MS;
};

export function renderConversationDetail(
  d: ConversationDetail, locale: Locale, now: Date, flash: Flash | null, viewer: Viewer = OWNER_VIEW,
  options: { readonly returnHref?: string } = {},
): string {
  // The price line in the quoted product's own unit (jury fix L1): a shop's "1 item · $34.00/item", never a factory's
  // "pcs". A quote for another product than the conversation's carries that product's unit.
  const unit = d.quote?.unit ?? d.product.unit ?? 'pcs';
  const prod = productName(locale, d.product);
  // Each figure isolated: in Arabic one run of quantity, unit, price and total
  // reordered itself ("1.45$/قطعة"). The separators keep the page's direction.
  const iso = (x: string): string => `<bdi>${esc(x)}</bdi>`;
  const fig = (x: string): string => `<bdi class="fig">${esc(x)}</bdi>`;
  const context = (d.quote || d.order) ? `<div class="ctx">
      ${d.quote ? `<div><span class="muted">${esc(t(locale, 'inbox.ctx.quote'))}</span> ${[
        fig(show.quantityOf(locale, d.quote.quantity, unitFor(locale, unit, d.quote.quantity))),
        fig(unit === 'pcs' ? perPiece(locale, d.quote.unitPrice) : perUnit(locale, d.quote.unitPrice, unit)),
        fig(`${t(locale, 'product.detail.total')} ${show.money(locale, d.quote.total)}`),
      ].join(' · ')}${inHerMoney(d.quote.total, d.rate, locale)}</div>` : ''}
      ${d.order ? `<div><span class="muted">${esc(t(locale, 'inbox.ctx.order'))}</span> ${[
        iso(d.order.reference), iso(orderStatusName(locale, d.order.status)),
        ...(d.order.total !== null ? [iso(show.money(locale, d.order.total))] : []),
      ].join(' · ')}${d.order.total !== null ? inHerMoney(d.order.total, d.rate, locale) : ''}
        <a class="deeper" href="/app/orders/${esc(d.order.id)}">${esc(t(locale, 'order.open'))}${GO}</a></div>` : ''}
      ${proofRow(d, locale)}
      ${d.order ? proformaRow(d.order, locale, 'conversation') : ''}
      ${d.order?.invoice ? invoiceRow(d.conversationId, d.order.invoice, d.invoiceSending === true, locale) : ''}
    </div>` : '';

  /**
   * CC-25 — one window of the transcript, oldest at the top, newest at the
   * bottom, the newest marked `latest` so a link can land on it: the page
   * opens there from Buyers, with the reply waiting directly underneath.
   *
   * "Earlier messages" is a door to the window before this one; a window
   * further back has "Latest messages" to come home. Both land on the newest
   * message the page they open shows — both are `conversationUrl`, like every
   * other way into this page.
   *
   * After an action the page lands on the NOTICE instead, which sits right
   * under the newest message (below): landing on the message put the notice
   * off the screen whenever that message was long — an e-mail, a list of
   * questions — and the notice is the one thing she came back to read.
   */
  const older = d.transcript?.older === true;
  const earlier = d.transcript?.earlier ?? null;
  // The notice pops over the thread now (the owner, 2026-12-01), so the newest message is always where the page lands.
  const last = d.messages.length - 1;
  const dayOf = (m: TimelineMessage): string | null => (m.at ? dayKey(m.at, workspaceZone()) : null);
  const divider = (m: TimelineMessage, i: number): string => {
    const k = dayOf(m);
    return k !== null && (i === 0 || dayOf(d.messages[i - 1]!) !== k)
      ? `<p class="tday"><span>${esc(show.day(locale, m.at!, now))}</span></p>` : '';
  };
  // The fix wave (V1-239) — a conversation short enough to sit whole in a laptop's first screen is
  // not scrolled at all to reach its newest message: with the catch-up strip above it, landing there
  // moved the page 41-65 px and cut through the way back. The stylesheet does it (`.timeline.few`),
  // on a wide screen only; on a phone the newest message still lands with the reply under it.
  const few = !older && !earlier && d.messages.length <= FEW_MESSAGES
    && d.messages.reduce((n, m) => n + m.text.length, 0) <= FEW_CHARS;
  /*
   * The cleanup (2026-11-26, the owner: "below every single message, there is date and the sender") - messages one
   * speaker sends within a few minutes are ONE run: the assistant's name stands over the run's first bubble, the time
   * under its last. A bubble inside a run keeps its own caption for a screen reader and shows it under the pointer or
   * the keyboard's focus (`.msg.mid`). The customer's name is the page's heading and the side their bubbles stand on;
   * the caption keeps it for a screen reader only. "You" stays: a person's reply and the assistant's share a side.
   */
  const RUN_GAP_MS = 5 * 60_000;
  const sameRun = (a: TimelineMessage | undefined, b: TimelineMessage | undefined): boolean =>
    !!a && !!b && speakerOf(a) === speakerOf(b) && !!a.at && !!b.at && dayOf(a) === dayOf(b)
    && Math.abs(b.at.getTime() - a.at.getTime()) <= RUN_GAP_MS;
  /*
   * The owner, 2026-11-30 (after Intercom's inbox): "the exact hour that the message has been sent at, it's outside and
   * looks so disturbing … merged", "the seen", "the picture, and shows whether the person is online or not".
   *   - The time, and how far a message that left got (the channel's own receipt: Sent, Delivered, Seen), are the
   *     bubble's last line, inside it (the stylesheet sets `.ts` in the bubble's foot).
   *   - Who spoke stands beside the last bubble of their run: the customer's face, the assistant's mark on its blush, a
   *     person's on ink. A dot on it says what is true and no more: the customer wrote within the last five minutes
   *     (no channel tells Nomi who is online), the assistant holds the conversation now.
   */
  const refs = orderRefsOf(d, locale);
  const customerHere = customerActive(d, now);
  const liveDot = (title: string): string => `<span class="ok-dot" title="${esc(title)}"></span>`;
  const whoBeside = (m: TimelineMessage): string => {
    const s = speakerOf(m);
    if (s === 'buyer') {
      return `<span class="msg-face" aria-hidden="true">${d.catchUp ? face({ clientId: d.catchUp.clientId, name: d.buyer, photo: d.catchUp.photo }, 'xs')
        : `<span class="face face-xs"><span class="face-i">${icon('person', 'fi')}</span></span>`}${customerHere ? liveDot(t(locale, 'conv.active.now')) : ''}</span>`;
    }
    return s === 'assistant'
      ? `<span class="msg-face is-as" aria-hidden="true"><span class="msg-seal">${copilotMark(24, 'cm')}</span>${d.ownership === 'AI' && !d.providerRefusing ? liveDot(assistantStatus(d, locale, now)) : ''}</span>`
      : `<span class="msg-face is-me" aria-hidden="true"><span class="face face-xs"><span class="face-i">${icon('person', 'fi')}</span></span></span>`;
  };
  // 0245 — the team's notes stand where they were written, between the messages: amber, and marked as never sent.
  const notes = d.notes ?? [];
  const noteHtml = (n: StaffNote): string => `<div class="thread-note" role="note"><p class="tn-by">${esc(t(locale, 'conv.note.kind'))}${n.name ? ` · <bdi>${esc(n.name)}</bdi>` : ''} · ${esc(show.time(locale, n.at))}</p><div class="tn-text" dir="auto">${mentionHtml(n.text, d.people ?? [])}</div></div>`;
  const notesBefore = (m: TimelineMessage | undefined, i: number): string => {
    const from = i === 0 ? (older || earlier ? d.messages[0]?.at?.getTime() ?? 0 : -Infinity) : d.messages[i - 1]?.at?.getTime() ?? -Infinity;
    const to = m ? m.at?.getTime() ?? -Infinity : Infinity;
    return notes.filter((n) => n.at.getTime() >= from && n.at.getTime() < to).map(noteHtml).join('');
  };
  const receipt = (m: TimelineMessage): string => m.delivery
    ? `<span class="rcpt${m.delivery === 'read' ? ' is-seen' : ''}">${esc(t(locale, `conv.receipt.${m.delivery}` as MessageKey))}</span>` : '';
  const timeline = d.messages.length
    ? `<div class="timeline${few ? ' few' : ''}">${d.messages.map((m, i) => `${notesBefore(m, i)}${divider(m, i)}<span id="message-${i}"></span>
        <div${i === last ? ' id="latest"' : ''} class="msg ${m.direction}${sameRun(m, d.messages[i + 1]) ? ' mid" tabindex="0' : ''}">
          ${/* The fix wave (w4-conversation-17) — what the assistant said is marked BEFORE its words, as phase 5
               meant: under a long reply the mark came after it. The caption under keeps the time. */ ''}${
            m.direction === 'outbound' && m.by !== 'owner' && !sameRun(d.messages[i - 1], m) ? `<div class="msg-by">${byAssistant(assistantName(locale))}</div>` : ''}
          ${m.heard ? voiceBubble(locale, m, d.conversationId)
            : m.received ? receivedBubble(locale, m)
            : m.photo ? `<div class="bubble sent-photo"><img src="${esc(m.photo)}" alt="${esc(t(locale, 'photo.sent.alt'))}" loading="lazy" /></div>`
            : m.file ? sentFileBubble(locale, m.file)
            : messageBubble(locale, m.text, bubbleClass(speakerOf(m)), refs)}
          ${m.unconfirmed ? `<p class="note muted" role="note">${esc(t(locale, 'conv.senderUnconfirmed'))}</p>` : ''}
          <div class="ts muted">${[m.at ? esc(show.time(locale, m.at)) : '',
            // The design pass (UI-PASS 5): each speaker by their name — the
            // customer's, "You", the assistant's — never a role word; a
            // customer with no name yet is just their message.
            m.direction === 'outbound' && m.by === 'owner' ? esc(t(locale, 'conv.by.you')) : '', receipt(m)].filter(Boolean).join(' · ')}${
            m.direction === 'inbound' && d.buyer ? `<span class="sr"> · <bdi>${esc(d.buyer)}</bdi></span>` : ''}</div>
          ${/* Who spoke, beside the run's last bubble: the last thing in the message, placed by the stylesheet. */ ''}${sameRun(m, d.messages[i + 1]) ? '' : whoBeside(m)}
        </div>`).join('')}${notesBefore(undefined, d.messages.length)}</div>`
    // "No messages yet" only where it is true: not on a window further back,
    // and not on one whose every message was a reaction left out (G2c).
    : older || earlier ? ''
    : `<div class="empty muted">${esc(t(locale, 'inbox.detail.noMessages'))}</div>`;
  const log = `<div class="block"><h2>${esc(t(locale, 'inbox.detail.log'))}</h2>
      ${earlier ? back(conversationUrl(d.conversationId, earlier), t(locale, 'inbox.log.earlier')) : ''}
      ${timeline}
      ${older ? deeper(conversationUrl(d.conversationId), t(locale, 'inbox.log.latest')) : ''}
    </div>`;

  const cidPath = encodeURIComponent(d.conversationId);
  const draftCard = approvalCard(d, locale, now, {
    act: `/app/inbox/${cidPath}/act`, handTo: `/app/inbox/${cidPath}/takeover`, translate: `/app/inbox/${cidPath}/translate`,
    fix: true, vouch: viewer.isOwner, teach: viewer.isOwner,
  });
  // Phase 5 — while the assistant is at work on the newest message, the place
  // its reply will take says so, directly under that message; the page's
  // script draws the reply in when it lands. "No reply" is not said meanwhile.
  const working = d.working === true && d.ownership === 'AI' ? workingLine(locale) : '';

  // Phase D — "why did she say that?", from the stored usage audit. Shown only
  // while SHE is speaking: once a human takes over it is no longer the question.
  const knew = d.ownership === 'AI' && d.knowledgeUsed.length > 0 && !d.pendingDraft
    ? `<div class="block knew"><h2>${esc(t(locale, 'buyers.knew.title'))}</h2>
        <ul class="knewlist">${d.knowledgeUsed.map((k) => `<li>${esc(k)}</li>`).join('')}</ul></div>`
    : '';

  /**
   * M34 — the unheard card. Same three-part shape as a refusal (M22): what
   * happened, why, what you do about it. CC-25: it follows the transcript now,
   * because the silence it explains is the newest thing in it.
   */
  const unheardCard = d.unheardReason
    ? `<div class="card refused">
        ${stateHead('warn', t(locale, 'unheard.title'))}
        <div class="rf">
          <div class="rf-w">${esc(t(locale, 'unheard.what', { name: assistantName(locale) }))}</div>
          <div class="rf-y muted">${esc(t(locale, `unheard.why.${d.unheardReason}` as MessageKey))}</div>
          <div class="rf-d">${esc(t(locale, `unheard.do.${d.unheardReason}` as MessageKey))}</div>
        </div>
      </div>`
    : '';

  /**
   * G2c — the same three parts for something she could not open: what
   * arrived, why she did not answer, what the owner does about it.
   */
  const unreadableCard = d.unreadable
    ? `<div class="card refused">
        ${stateHead('warn', t(locale, 'unreadable.title'))}
        <div class="rf">
          <div class="rf-w">${esc(t(locale, 'unreadable.what', {
            name: assistantName(locale),
            what: t(locale, `received.${d.unreadable}` as MessageKey),
          }))}</div>
          <div class="rf-y muted">${esc(t(locale, d.unreadable === 'photo' || d.unreadable === 'voice' ? 'unreadable.why.channel' : 'unreadable.why', { name: assistantName(locale) }))}</div>
          <div class="rf-d">${esc(t(locale, 'unreadable.do'))}</div>
          ${d.unreadableCaption ? `<div class="rf-d muted" dir="auto">${esc(t(locale, 'unreadable.caption', { caption: d.unreadableCaption }))}</div>` : ''}
          ${d.unreadableRef ? deeper(esc(d.unreadableRef), t(locale, 'unreadable.open'), '', 'rel="noopener noreferrer" target="_blank"') : ''}
        </div>
      </div>`
    : '';

  /**
   * G10c — someone not on her pilot list wrote. Same three parts: what came,
   * why she did not answer, and the two things the owner can do about it.
   */
  const unlistedCard = d.handoffReasons.includes('unlisted_number')
    ? `<div class="card refused">
        ${stateHead('warn', t(locale, 'unlisted.title'))}
        <div class="rf">
          <div class="rf-w">${esc(t(locale, 'unlisted.what', { name: assistantName(locale) }))}</div>
          <div class="rf-y muted">${esc(t(locale, 'unlisted.why', { name: assistantName(locale) }))}</div>
          <div class="rf-d"><a href="/app/settings/business">${esc(t(locale, 'unlisted.do'))}</a></div>
        </div>
      </div>`
    : '';

  /**
   * 0075 — the buyer asked for their data to be deleted. The same three parts:
   * nothing went and a person answers; why nothing about it may be promised in
   * the chat; what to do — decide in the deletion section of the buyer's page
   * (CC-02, `#deletion`), then reply in person. Deciding is the owner's; staff
   * are told so, where the page itself would tell them.
   *
   * 0076 — the card outlives the hand-off. Handing the conversation back
   * clears the hand-off's reason, not the request: while one noted from this
   * buyer's message waits, the card stays and says when it was noted; once the
   * owner recorded one, a new ask says it is already recorded, and since when
   * (0126: the owner deletes it, on the customer's page; nothing waits for anyone else).
   */
  /**
   * 2026-10-14 — MAY BE SAYING YES. The owner: "If it says 'this buyer may be confirming' with a Confirm button, I am
   * one tap away from confirming an order on a model's guess… Show me the mismatch, don't hide it behind a verb." So,
   * before anything: their words, verbatim; the last price they were actually given (product, quantity, unit price,
   * total, when); and, when their message names another quantity than that price was for, the mismatch, said plainly.
   * No Confirm here, on purpose. On PR 345 (the owner: "what do I actually do when the buyer HAS said yes in a phrasing
   * that wasn't on the list?… if it's a dead end, build one"): one form that PREPARES the order — a quantity and the
   * buyer's e-mail; the price is theirs or the list's, said as such (src/pipeline/maybeOrder.ts) — and the order card
   * that follows has the Confirm, every fact above it. Where their words name another quantity, the field starts
   * EMPTY: the owner types the quantity they mean. Not shown while an order already waits.
   */
  const maybe = d.maybeYes;
  const said = maybe?.said ?? null;
  const offer = maybe?.offer ?? null;
  const otherQuantities = said && offer ? quantitiesSaid(said).filter((n) => n !== offer.quantity) : [];
  const maybeYesCard = maybe && d.handoffReasons.includes('maybe_confirmation')
    ? `<div class="card refused" id="maybe-yes">
        ${stateHead('warn', t(locale, 'maybeYes.title'))}
        <div class="rf">
          <div class="rf-w">${esc(t(locale, 'maybeYes.what'))}</div>
          ${said ? `<p class="muted">${esc(t(locale, 'order.card.said'))}</p>
          <blockquote class="unsure-q" dir="auto">${esc(said)}</blockquote>` : ''}
          ${offer ? `<p class="muted">${esc(t(locale, 'maybeYes.offer'))}</p>
          <ul class="rows">
            <li class="row"><span class="muted">${esc(t(locale, 'order.field.product'))}</span> <bdi>${esc(offer.productName)}</bdi></li>
            <li class="row"><span class="muted">${esc(t(locale, 'order.field.quantity'))}</span> <bdi>${esc(show.quantityOf(locale, offer.quantity, unitFor(locale, offer.unit, offer.quantity)))}</bdi></li>
            <li class="row"><span class="muted">${esc(t(locale, 'order.field.unitPrice'))}</span> <bdi>${esc(show.money(locale, offer.unitPrice))}</bdi></li>
            <li class="row"><span class="muted">${esc(t(locale, 'order.field.total'))}</span> <bdi>${esc(show.money(locale, offer.total))}</bdi></li>
            <li class="row"><span class="muted">${esc(t(locale, 'maybeYes.given'))}</span> ${esc(show.date(locale, new Date(offer.givenAt)))}</li>
          </ul>` : `<div class="rf-t">${esc(t(locale, 'maybeYes.noOffer'))}</div>`}
          ${otherQuantities.length && offer ? `<div class="rf-t" role="alert"><strong>${esc(t(locale, 'maybeYes.mismatch', {
            said: otherQuantities.join(', '), given: show.quantityOf(locale, offer.quantity, unitFor(locale, offer.unit, offer.quantity)) }))}</strong></div>` : ''}
          <div class="rf-d muted">${esc(t(locale, 'maybeYes.do'))}</div>
          ${offer && !d.orderProposal ? `<form method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/maybe-yes/order" class="pform maybe-order">
            <p class="muted">${esc(t(locale, 'maybeYes.prepare.intro'))}</p>
            <label class="fld"><span class="muted">${esc(t(locale, 'order.field.quantity'))}</span>
              <input type="number" name="quantity" min="1" step="1" inputmode="numeric" required value="${otherQuantities.length ? '' : esc(String(offer.quantity))}" /></label>
            <label class="fld"><span class="muted">${esc(t(locale, 'maybeYes.prepare.email'))}</span>
              <input type="email" name="email" dir="ltr" value="${esc(maybe.email ?? '')}" /></label>
            <button class="btn" type="submit">${esc(t(locale, 'maybeYes.prepare.button'))}</button>
          </form>` : ''}
        </div>
      </div>`
    : '';

  const deletionAsked = d.handoffReasons.includes('deletion_requested');
  const deletionCard = deletionAsked || d.deletionAsk
    ? `<div class="card refused">
        ${stateHead('warn', t(locale, 'deletionAsked.title'))}
        <div class="rf">
          ${deletionAsked ? `<div class="rf-w">${esc(t(locale, 'deletionAsked.what', { name: assistantName(locale) }))}</div>` : ''}
          ${d.deletionAsk
            ? `<div class="rf-t">${esc(t(locale, 'deletionAsked.noted', { date: show.date(locale, d.deletionAsk.askedAt) }))}</div>`
            : d.deletionRecorded
              ? `<div class="rf-t">${esc(t(locale, 'deletionAsked.recorded', { date: show.date(locale, d.deletionRecorded.askedAt) }))}</div>`
              : ''}
          <div class="rf-y muted">${esc(t(locale, 'deletionAsked.why'))}</div>
          <div class="rf-d">${viewer.isOwner
            ? `<a href="/app/conversations/${encodeURIComponent(d.conversationId)}#deletion">${esc(t(locale, 'deletionAsked.do'))}</a>`
            : esc(t(locale, 'staff.deletionAsked'))}</div>
        </div>
      </div>`
    : '';

  /**
   * 0128 — handed over because the model provider refused for billing. The
   * same three parts: nothing was written or sent; why — Nomi's own account
   * ran out of credit, not the owner's, nothing to pay, Nomi's team told; what
   * to do — reply in person. It stays with the conversation after the provider
   * answers again, like every hand-over's reason. While the provider refuses,
   * a conversation it has not touched says the same in one line, so no page
   * leaves the owner waiting for a reply that cannot come.
   */
  const billingCard = d.handoffReasons.includes('provider_billing')
    ? `<div class="card refused" id="provider-billing">
        ${stateHead('warn', t(locale, 'providerBilling.title'))}
        <div class="rf">
          <div class="rf-w">${esc(t(locale, 'providerBilling.what', { name: assistantName(locale) }))}</div>
          <div class="rf-y muted">${esc(t(locale, 'providerBilling.why'))}</div>
          <div class="rf-d">${esc(t(locale, 'providerBilling.do'))}</div>
        </div>
      </div>`
    : d.providerRefusing
      ? `<div class="card refused" id="provider-billing">
        ${stateHead('warn', t(locale, 'today.providerBilling.title', { name: assistantName(locale) }))}
        <div class="rf"><div class="rf-y muted">${esc(t(locale, 'conv.providerBilling'))}</div></div>
      </div>`
      : '';

  /**
   * M44 — she promised no date, and this says which of her own closures is the
   * reason. Same three-part shape as the refusal and unheard cards: what
   * happened, why, and what she can go and do about it.
   */
  const closedCard = d.leadTimeBlocked
    ? `<div class="card refused">
        ${stateHead('warn', t(locale, 'closures.blocked.title'))}
        <div class="rf">
          <div class="rf-y muted">${esc(t(locale, 'closures.blocked.body', {
            label: d.leadTimeBlocked.label,
            from: show.date(locale, d.leadTimeBlocked.from),
            to: show.date(locale, d.leadTimeBlocked.to),
          }))}</div>
          <div class="rf-d"><a href="/app/settings/business/hours">${
            esc(t(locale, 'closures.blocked.action'))}</a></div>
        </div>
      </div>`
    : '';

  /**
   * G8 — her own text carried a word she forbade. Same three-part shape: what
   * happened, why, and where she fixes it.
   */
  const herWordsCard = d.herWords?.length
    ? `<div class="card refused">
        ${stateHead('bad', t(locale, 'herwords.title'))}
        ${d.herWords.map((w) => `<div class="rf">
          <div class="rf-y muted"><bdi>${esc(t(locale, `herwords.${w.path}` as MessageKey, { terms: quoted(locale, w.terms), name: assistantName(locale) }))}</bdi></div>
          <div class="rf-d"><a href="${w.path === 'taught_answer' ? '/app/assistant/knowledge' : '/app/assistant/words'}">${
            esc(t(locale, `herwords.action.${w.path}` as MessageKey))}</a></div>
        </div>`).join('')}
      </div>`
    : '';

  /**
   * M45 — she is told that a sample was asked for, and when she has stated
   * nothing, that THAT is why Nomi did not answer. Same three-part shape as
   * every other card here: what happened, why, what to do about it.
   */
  const sampleCard = d.sampleAsked
    ? `<div class="card${d.sampleAsked.policyStated || d.sampleAsked.samplesPage === false ? '' : ' refused'}">
        ${stateHead('warn', t(locale, 'samples.asked.title'))}
        ${d.sampleAsked.policyStated || d.sampleAsked.samplesPage === false ? '' : `<div class="rf">
          <div class="rf-y muted">${esc(t(locale, 'samples.asked.unstated', { name: assistantName(locale) }))}</div>
          <div class="rf-d"><a href="/app/settings/business/samples">${esc(t(locale, 'samples.asked.action'))}</a></div>
        </div>`}
      </div>`
    : '';

  /**
   * CC-25 — THE NOTICE IS WHERE SHE LANDS. Every action on this page sends her
   * back to `#latest`, and what the action said is drawn there: under the
   * newest message, above what she does next, and carrying the mark itself so
   * the page opens on it however long that message is. At the top of the page
   * it was a screen or a whole transcript away from where she had been, and
   * she scrolled up to learn whether it went. `flashBanner` still paints it;
   * this only decides where.
   */
  const flashHtml = toast(locale, flashBanner(flash));

  /**
   * CC-25 — THE ORDER OF THE PAGE. The transcript first; then what the owner
   * does about its newest message: her reply for approval, directly under the
   * question it answers, and the ownership card (take over, hand to, the
   * owner's own reply box); then what went wrong and why; then her sources and
   * the deal. It was the other way round, and she approved replies with the
   * buyer's question off the screen.
   *
   * A window further back is for reading: it shows the transcript and the way
   * home, and nothing to act on — an approval under a message from last week
   * would sit directly under the wrong question.
   */
  const acts = older ? '' : `
    ${orderCard(d, locale)}
    ${working}
    ${d.ownership === 'OWNER_CONTROLLED' ? '' : draftCard}
    ${takeoverCard(d, locale, now, viewer)}
    ${maybeYesCard}
    ${deletionCard}
    ${unheardCard}
    ${unreadableCard}
    ${unlistedCard}
    ${closedCard}
    ${herWordsCard}
    ${sampleCard}
    ${uncertainCard(d.uncertainSends, locale, now)}
    ${refusalCard(d.refusals, locale, now, d.channel)}
    ${expiredCard(d, locale)}
    ${knew}
    ${context}`;

  /*
   * THE UI CORRECTION (2026-11-13, audit F12) — the work starts at once. A compact head (the way back, who, where
   * things stand, the two tools and a labelled "More" for what is rarely pressed), then the thread as its own
   * scroll region, then what the owner does about its newest message, held under it. Every card and control that
   * was here is still here, in CC-25's order: the transcript, then the reply for approval, then the rest.
   */
  // 0245 — the conversation set aside (the owner, 2026-12-01): Snooze until a time, Done until the customer writes.
  // One control (the owner, 2026-11-30: "they just look crowded next to each other … merge any together"): Done, and at
  // its end a clock that opens the three lengths of a snooze. Set aside, the same place says so and offers the way back.
  // Jury fix C7 (0248) — a sender set aside: the same place says what they were marked as, and offers the way back.
  const cid = encodeURIComponent(d.conversationId);
  const shelf = d.notCustomer
    ? `<form class="conv-setaside is-aside" method="post" action="/app/inbox/${cid}/not-customer"><span class="conv-aside">${esc(t(locale, `conv.notCustomer.is.${d.notCustomer}` as MessageKey))}</span><input type="hidden" name="kind" value="" /><button class="btn conv-done" type="submit">${esc(t(locale, 'conv.notCustomer.undo'))}</button></form>`
    : d.setAside
    ? `<form class="conv-setaside is-aside" method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/reopen"><span class="conv-aside">${d.setAside.kind === 'snoozed'
        ? esc(t(locale, 'conv.shelf.snoozedUntil', { when: show.shortWhen(locale, d.setAside.until, now) })) : esc(t(locale, 'conv.shelf.isDone'))}</span><button class="btn conv-done" type="submit">${esc(t(locale, 'conv.shelf.back'))}</button></form>`
    // The owner, 2026-12-11 (a reference: "Snooze" and "Close" side by side): Snooze, a soft button with its word, then
    // Done, the one dark button. Snooze first, so the eye ends on the act that finishes.
    : `<div class="conv-setaside">
        <details class="conv-snooze"><summary title="${esc(t(locale, 'conv.shelf.snooze'))}">${icon('reply-window', 'mi')}<span class="conv-snooze-w">${esc(t(locale, 'conv.shelf.snooze'))}</span></summary>
        <form class="conv-more-menu" method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/snooze"><p class="conv-menu-h">${esc(t(locale, 'conv.shelf.snooze'))}</p>${(['hours', 'tomorrow', 'week'] as const).map((k) =>
          `<button class="btn ghost quiet" type="submit" name="for" value="${k}">${esc(t(locale, `conv.shelf.${k}`))}</button>`).join('')}</form></details>
        <form method="post" action="/app/inbox/${encodeURIComponent(d.conversationId)}/done"><button class="btn conv-done" type="submit" title="${esc(t(locale, 'conv.shelf.doneHint'))}">${icon('check', 'mi')}${esc(t(locale, 'conv.shelf.done'))}</button></form></div>`;
  // Jury fix C7 (DESK-32) — spam, block, not a customer: anyone who works the Inbox, asked first (the row leaves the
  // Inbox, drafts stop, and it never counts toward the plan; "Not customers" holds them, with the way back).
  const setAsideForm = d.notCustomer ? '' : `<form method="post" action="/app/inbox/${cid}/not-customer" class="conv-notcustomer"><p class="conv-menu-h">${esc(t(locale, 'conv.notCustomer.h'))}</p>${
    (['spam', 'blocked', 'not_customer'] as const).map((k) => `<button class="btn ghost quiet" type="submit" name="kind" value="${k}" onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'conv.notCustomer.confirm'))}">${esc(t(locale, `conv.notCustomer.mark.${k}` as MessageKey))}</button>`).join('')}</form>`;
  const more = `<details class="conv-more"><summary title="${esc(t(locale, 'inbox.cue.actions'))}"><span class="conv-more-name">${esc(t(locale, 'inbox.cue.actions'))}</span></summary><div class="conv-more-menu">
    ${!d.notCustomer && !d.setAside ? `<div class="conv-menu-shortcuts">
      <details><summary>${esc(t(locale,'conv.shelf.snooze'))}</summary>
        <form method="post" action="/app/inbox/${cid}/snooze">${(['hours','tomorrow','week'] as const).map(k =>
          `<button class="btn ghost quiet" type="submit" name="for" value="${k}">${esc(t(locale,`conv.shelf.${k}`))}</button>`).join('')}</form></details>
      <form method="post" action="/app/inbox/${cid}/done"><button class="btn ghost quiet" type="submit">${esc(t(locale,'conv.shelf.done'))}</button></form></div>` : ''}
    ${(d.people ?? []).length > 1 ? assignControl(d, locale, viewer) : ''}
    ${/* Rule 155 (the owner, 2026-12-09: "not removed, just… hidden under the details") — a note for the team, kept in this menu. */ ''}<form method="post" action="/app/inbox/${cid}/note" class="conv-note"><p class="conv-menu-h"><label for="conv-note-text">${esc(t(locale, 'inbox.cue.private'))}</label></p>
        <textarea id="conv-note-text" name="note" rows="2" maxlength="${NOTE_MAX}" required dir="auto" placeholder="${esc(t(locale, 'conv.note.placeholder'))}" aria-describedby="conv-note-hint"></textarea>
        <p class="caption muted" id="conv-note-hint">${esc(t(locale, 'conv.note.hint'))}</p>
        <button class="btn" type="submit">${esc(t(locale, 'autonomy.save'))}</button></form>
    ${/* Rule 178 — this customer, as a card in a team message. */ ''}<a class="conv-toteam" href="${esc(talkCard(d.conversationId))}">${esc(t(locale, 'conv.more.toTeam'))}</a>
    ${setAsideForm}
    ${/* R2 — "this is me testing": the owner's own messages to the shop count toward nothing on the ramp. */ ''}${
      viewer.isOwner ? `<form method="post" action="/app/inbox/${esc(encodeURIComponent(d.conversationId))}/testing" class="inline testing">
      ${d.ownerTesting ? `<span class="muted small">${esc(t(locale, 'conv.testing.on'))}</span>` : ''}
      <input type="hidden" name="testing" value="${d.ownerTesting ? 'off' : 'on'}" />
      ${/* Phase 9 (V1-219, V1-255) — an act, said as one, and asked first when it takes a conversation out of the count. */ ''}<button class="btn ghost quiet" type="submit"${d.ownerTesting ? ''
        : ` onclick="return confirm(this.dataset.confirm)" data-confirm="${esc(t(locale, 'conv.testing.confirm'))}"`}>${esc(t(locale, d.ownerTesting ? 'conv.testing.unmark' : 'conv.testing.mark'))}</button></form>` : ''}
    </div></details>`;
  return `
    <div class="conv-top">
    <div class="dhead">
      ${back(esc(options.returnHref ?? '/app/inbox'), t(locale, 'inbox.detail.back'))}
      ${LIVE_SLOT}
      <nav class="conversation-actions" aria-label="${esc(t(locale, 'inbox.tools.label'))}">
      ${/* The owner, 2026-11-29 — the pane is Copilot alone: its door is here, a real link to the same GET. The customer's facts
           are their card, opened from their face and name below; there is no second door to them. */ ''}
      <a class="cp-open" href="/app/inbox/${encodeURIComponent(d.conversationId)}/copilot" data-open-tool="ask" aria-controls="conversation-tools" aria-expanded="false" title="${esc(t(locale, 'inbox.tools.open'))}">${/* The owner, 2026-12-01: "the same thing that we have been using for closing it, to be there for opening it, but as a button": the pane's own glyph, its side still empty, with Copilot's orb where the pane will stand. */ ''}<span class="cp-door" aria-hidden="true">${copilotOrb()}</span><span class="cp-open-name">${esc(t(locale, 'inbox.tools.ask'))}</span></a>
      ${shelf}
      ${more}
    </nav>
    </div>
    ${catchUpStrip(d, locale, now, viewer)}
    ${d.answeredBy ? `<div class="muted subline"><bdi>${esc(t(locale, 'conv.answeredBy', { who: d.answeredJob ? assistantJob(locale, d.answeredJob) : d.answeredBy }))}</bdi></div>` : ''}
    ${older ? '' : assistantControl(d, locale, viewer)}
    ${/* The fix wave (w4-conversation-05, -15) — the strip names it, labelled; this line stays only where the strip has no customer rows. */ ''}${
      !d.catchUp && (prod || d.quantity !== null) ? `<div class="muted subline">${[
      prod ? `<bdi>${esc(prod)}</bdi>` : '',
      d.quantity !== null ? `<bdi>${esc(show.quantityOf(locale, d.quantity, unitFor(locale, unit, d.quantity)))}</bdi>` : '',
    ].filter(Boolean).join(' · ')}</div>` : ''}
    </div>
    ${/* The owner, 2026-12-01: what an action said, and that the assistant cannot write just now, pop over the thread and leave. */ ''}${
      flashHtml || (!older && billingCard) ? `<div class="conv-toasts">${flashHtml}${older ? '' : toast(locale, billingCard, 'billing')}</div>` : ''}
    <div class="conv-thread" role="region" tabindex="0" aria-label="${esc(t(locale, 'inbox.detail.log'))}"><div class="conv-thread-in">
    ${log}
    </div></div>
    ${/* 0247 — Copilot's pane arrives after the page has loaded: the page names its tools' script itself. */ ''}${composerScriptMark()}
    <div class="conv-acts"${bandOf(acts)}${/* Rule 155 — an act has just been taken here (the notice says which): the reply box arrives. */ flashHtml ? ' data-arrives' : ''}>
    ${acts}
    </div>`;
}

/**
 * The UI correction, Block 2 — which of the page's answers stand in a phone's band above the tab bar (conversationStyle.ts):
 * the order's two, else the waiting reply's three, else the owner's own reply and its Send, else "Hand to me". Named from
 * what was actually drawn, so the stylesheet never makes a band of something that is not on the page. One at most.
 */
export const bandOf = (acts: string): string => {
  const band = acts.includes('<div class="acts answer">') ? 'order' : acts.includes(' class="approve">') ? 'approve'
    : acts.includes('<div class="answer">') ? 'reply' : acts.includes(' class="inline answer">') ? 'take' : null;
  return band ? ` data-band="${band}"` : '';
};

/**
 * 0226 — the issued invoice made from the order, beside the proforma row: a door to its page, and — where the workspace
 * sends invoices from Nomi — one button that sends it in THIS conversation (as a PDF where the channel carries files,
 * else the proforma link; outbound/invoiceSend.ts). Off, the door alone: the invoice page says how to turn it on.
 */
export function invoiceRow(
  conversationId: string, invoice: { readonly id: string; readonly key: string; readonly owed: string; readonly currency: string },
  sending: boolean, locale: Locale,
): string {
  const owed = moneyFromRow(invoice.owed, invoice.currency);
  const figure = owed ? ` · ${show.money(locale, owed)}` : '';
  const door = `<a class="deeper" href="/app/books/invoices/${esc(invoice.id)}#send">${esc(t(locale, 'invoice.row.open'))}${GO}</a>`;
  if (!sending) return `<div class="proofrow"><span class="muted">${esc(t(locale, 'invoice.row.title', { key: invoice.key }))}${esc(figure)}</span> ${door}</div>`;
  return `<form method="post" action="/app/inbox/${encodeURIComponent(conversationId)}/invoice/send" class="proofrow">
      <input type="hidden" name="invoice" value="${esc(invoice.id)}">
      <span class="muted">${esc(t(locale, 'invoice.row.title', { key: invoice.key }))}${esc(figure)}</span> ${door}
      <button class="btn" type="submit">${esc(t(locale, 'invoice.row.send'))}</button>
    </form>`;
}
