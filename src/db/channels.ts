import { lockedCommentReplyFacts, claimCommentPrivateReply } from './commentPrivateReplies.js';
import { zoneOf } from './zone.js';
import type { PendingQuestion } from '../core/types/conversation.js';
import { markQuestionAsked } from './pendingQuestion.js';
import { reopenFor } from './whatsappTemplates.js';
import { keepFollowUps, notePromises } from './promisedDates.js';
import { dayKey } from '../core/owner/i18n/format.js';
import { isAllowlisted } from '../channels/allowlist.js';
import { phoneVariants } from '../core/channel/phone.js';
import { carriesDisclosure, autonomyReleasedFor } from '../core/conversation/disclosure.js';
import { assistantIdForChannel } from './assistants.js';
import { allowanceOf, allowanceUsed } from './allowance.js';
import { billingHeld } from './billing.js';
import { loadKillSwitches } from './opsFlags.js';
import { assistantStopped } from './assistantStop.js';
import { outreachFacts } from './outreach.js';
import { CONTACT_CHANNELS } from '../core/outreach/consent.js';
import { LOCALES } from '../core/owner/i18n/locale.js';
import type { ChannelFacts } from '../core/channel/lifecycle.js';
import type { TemplateState } from '../core/channel/window.js';
import { DAILY_OUTBOUND_CEILING } from '../core/channel/limits.js';
import { sql } from 'kysely';
import type { Tx } from './client.js';
import type { BusinessId } from '../core/types/ids.js';
import type { OutboundStore, OutboundWorkRow, ConversationSendContext } from '../outbound/worker.js';
import type { OutboundStatus } from '../outbound/sequencer.js';
import { applyStatus, type ProviderStatus } from '../core/channel/delivery.js';
import type { ConnectionAction } from '../channels/contract.js';
import { productCardPayloads } from './waProductCard.js';

/**
 * M3 — DB-backed channel store (migration 0011). Runs inside withTenantTx
 * like every repo; RLS scopes every statement. Raw-SQL style: these tables
 * sit outside the typed core schema on purpose — they're plumbing, not
 * domain.
 */

/**
 * M25 — the installation's real template capability, threaded in from the
 * composition root rather than read from the environment here, so this module
 * stays a store and the fact stays testable. Absent = no capability, which is
 * the fail-closed answer and what every existing caller gets unchanged.
 */
export type ChannelStoreOptions = { readonly template?: TemplateState };

export function channelStore(
  tx: Tx, businessId: BusinessId, opts: ChannelStoreOptions = {},
): OutboundStore & {
  reconcileStatus(providerMessageId: string, incoming: ProviderStatus, detail: string | null): Promise<{
    outcome: 'applied' | 'ignored' | 'unknown_message';
    conversationId: string | null;
  }>;
  recordAudit(action: ConnectionAction, actor: string, detail: Record<string, unknown>): Promise<void>;
} {
  async function logTransition(outboundId: string, from: string, to: string, detail: string | null) {
    await sql`
      insert into outbound_transitions (business_id, outbound_id, from_status, to_status, detail)
      values (${businessId}, ${outboundId}, ${from}, ${to}, ${detail})
    `.execute(tx);
  }

  return {
    claimCommentPrivateReply: (id, now) => claimCommentPrivateReply(tx, businessId, id, now),
    async load(conversationId) {
      const res = await sql<{
        id: string; seq: number; status: OutboundStatus; requires_order: boolean;
        attempts: number; sent_at: Date | null; to_wa_id: string | null; body: string;
        origin: 'employee' | 'owner' | 'outreach'; sending_since: Date | null;
        kind: string; media_url: string | null; channel: string; subject: string | null;
        automated: boolean; asks: PendingQuestion | null; notice: 'handoff' | 'opt_out' | null; approved: boolean;
        next_retry_at: Date | null;
      }>`
        select id, seq, status, requires_order, attempts, sent_at, to_wa_id, body,
               origin, sending_since, kind, media_url, channel, subject, asks, notice, approved, next_retry_at,
               -- C4.b — released by a follow-up schedule rather than a person; S6 (0202) — or a survey the sweep asked.
               -- 0226 — or an invoice reminder the sweep sent.
               (exists (select 1 from sequence_sends ss where ss.outbound_id = outbound_messages.id)
                or exists (select 1 from invoice_reminders ir where ir.outbound_id = outbound_messages.id)
                or exists (select 1 from survey_asks sa where sa.outbound_id = outbound_messages.id)) as automated
          from outbound_messages
         where conversation_id = ${conversationId}
         order by seq
      `.execute(tx);

      const zone = await zoneOf(tx, businessId);
      const ctxRes = await sql<{
        assigned_to: string | null; last_inbound_at: Date | null;
        pilot_mode: boolean | null; activated_at: Date | null;
        buyer_wa_id: string | null; sent_today: number; send_ceiling: number | null;
        channel: string | null; buyer_locale: string | null;
      }>`
        select c.assigned_to, c.channel, cl.preferred_language as buyer_locale,
               -- G10b — the BUYER's window, not the channel's.
               cc.last_inbound_at,
               ch.pilot_mode, ch.activated_at,
               cc.channel_user_id as buyer_wa_id,
               (select count(*)::int from outbound_messages om
                 where om.business_id = c.business_id and om.origin = 'employee'
                   and om.status in ('sent','delivered','read')
                   -- TZ — the day is the workspace's own, in its zone.
                   and om.sent_at >= (date_trunc('day', now() at time zone ${zone})
                                       at time zone ${zone})) as sent_today,
               -- CEIL (0085) — this workspace's own ceiling: 50 for one made
               -- since, 200 for those that existed.
               (select bz.daily_send_ceiling from businesses bz where bz.id = c.business_id) as send_ceiling
          from conversations c
          -- M51.2 — the budget is no longer read here: G3's one reader
          -- (allowanceOf, below) gives the numbers and core/budget.ts
          -- checkBudget judges them, for this gate, the hold and Today alike.
          left join clients cl on cl.id = c.client_id
          left join channels ch on ch.business_id = c.business_id and ch.kind = 'whatsapp'
          -- G10b — ONE row, deterministically. A buyer with two WhatsApp
          -- identities on one client would otherwise multiply this query's
          -- rows, and the first of them is whichever the planner returned:
          -- his window would come and go between two identical calls.
          --
          -- C4.a — and on THIS conversation's own channel. It was the literal
          -- 'whatsapp', so an e-mail conversation resolved no recipient and no
          -- window: the gate then refused every mail as window_closed, naming a
          -- rule e-mail does not have. Unchanged for every existing row, where
          -- conversations.channel IS 'whatsapp'.
          left join lateral (
            select cc.channel_user_id, cc.last_inbound_at from client_channels cc
             where cc.client_id = c.client_id and cc.channel = c.channel
             order by cc.last_inbound_at desc nulls last, cc.created_at, cc.id limit 1
          ) cc on true
         where c.id = ${conversationId}
      `.execute(tx);
      const c = ctxRes.rows[0];

      const cards = await productCardPayloads(tx, businessId,
        res.rows.filter((r) => r.kind === 'product' && (r.status === 'queued' || r.status === 'sending')).map((r) => r.id));
      const rows: OutboundWorkRow[] = res.rows.map((r) => ({
        id: r.id, seq: r.seq, status: r.status, requiresOrder: r.requires_order,
        attempts: r.attempts, sentAt: r.sent_at, to: r.to_wa_id ?? '', body: r.body,
        origin: r.origin, sendingSince: r.sending_since,
        kind: r.kind, mediaUrl: r.media_url, retryAt: r.next_retry_at,
        channel: r.channel, subject: r.subject,
        ...(r.automated ? { automated: true } : {}),
        ...(r.asks ? { asks: r.asks } : {}),
        ...(r.notice ? { notice: r.notice } : {}),
        ...(r.approved ? { approved: true } : {}),
        // Part B (5.3) — a product card carries the item only while it still matches what Meta accepted; null
        // otherwise, which the worker refuses (never its words as text).
        ...(r.kind === 'product' ? { product: cards.get(r.id) ?? null } : {}),
      }));
      /**
       * C4.a — WHICH CHANNEL THIS CONVERSATION IS ON, because the three facts
       * below belong to a channel and not to the business.
       *
       * `channels` holds one row per (business, kind) and only 'whatsapp' has
       * one. Reading activation and pilot mode from it for an e-mail would make
       * whether her mail may leave depend on whether her WhatsApp is live —
       * two unrelated things joined by a literal. C4.d gives every channel its
       * own row and this reads it the same way for all of them; until then the
       * rule is stated here rather than implied by a join.
       */
      const channel = c?.channel ?? 'whatsapp';
      const hasChannelRow = channel === 'whatsapp';
      // M18.2 — pilot mode + allowlist resolved INSIDE this transaction, so the
      // gate decides on current state. Both fail closed: a missing channel row
      // counts as pilot mode ON, an unresolved buyer number as not allowed.
      // M20.1 — CONNECTED is not ACTIVATED. `activated_at` is written only by
      // the owner's explicit decision; a missing channel row means not live.
      //
      // C4.a — for a channel with no `channels` row, activation is not the gate
      // that stops a message; the OUTREACH gate is. An e-mail needs no provider
      // onboarding and no number to go live on: what stands between her and a
      // stranger's inbox is her writing-first switch, her verified sending
      // domain, his consent, his suppression and her daily cap — every one of
      // them checked below, and every one of them absent by default. Reporting
      // `not_activated` here instead would refuse for a reason she cannot act on
      // and hide the five she can.
      const activated = hasChannelRow ? c?.activated_at != null : true;
      /**
       * And the pilot allowlist is WhatsApp's list, by its own column: digits
       * only (`pilot_allowlist.phone ~ '^[0-9]{7,15}$'`, 0021), so no address
       * can be on it and enforcing it on e-mail would refuse every mail forever
       * while telling her to add a buyer she has no way to add.
       *
       * What limits an e-mail instead is CONSENT, which is stronger than a list:
       * a first mail may only go to someone who wrote to her or whom she named
       * herself, and a suppression outranks both. E-mail gets its own list in
       * C4.d, when activation becomes per channel.
       */
      const pilotMode = hasChannelRow ? (c?.pilot_mode ?? true) : false;
      const recipientAllowed = pilotMode
        ? await isAllowlisted(tx, businessId, c?.buyer_wa_id ?? null)
        : true;
      // M34.6 — the ops kill switch, resolved INSIDE this transaction like the
      // allowlist, so the gate decides on the flag as it stands right now
      // rather than as it stood when the message was queued.
      const switches = await loadKillSwitches(tx, businessId);
      // 0070 — the owner's Stop, in the same transaction and for the same
      // reason: a reply queued before Stop was pressed must not leave after it.
      const stopped = await assistantStopped(tx, businessId);

      /**
       * C4.a — the outreach facts, resolved ONLY when a message here starts a
       * conversation rather than continuing one.
       *
       * Read at send time like every other fact the gate uses: consent she
       * recorded this morning and a suppression that arrived this afternoon must
       * both bind a row queued yesterday. Resolved through `outreachFacts`, the
       * same function her contacts page renders, so what she was told about this
       * buyer and what happens to this row cannot disagree.
       *
       * Absent when nothing here is outreach — a reply costs no extra queries —
       * and absent when the conversation's channel is not one an identity can
       * exist on. The worker refuses an outreach row with no facts rather than
       * sending it: `outreach_unchecked`.
       */
      const initiates = rows.some((r) => r.origin === 'outreach');
      const reachable = CONTACT_CHANNELS.find((k) => k === channel);
      const outreach = initiates && reachable && c?.buyer_wa_id
        ? await outreachFacts(tx, businessId, {
            channel: reachable, identity: c.buyer_wa_id,
            templateState: opts.template ?? 'none', now: new Date(),
          })
        : null;
      // G11 — his own language, for anything the BUYER will read: today the
      // unsubscribe page a mail must link to. 'en' is not assumed here; a null
      // stays null and the caller decides, because a wrong language stated
      // confidently is worse than a fallback named as one.
      const buyerLocale = LOCALES.find((l) => l === c?.buyer_locale) ?? null;
      // 0153 — and whether a native reader signed the disclosure in it: the send gate refuses anything automated to
      // a buyer whose language on record was never signed. None on record stays absent (the turn decides those).
      const buyerLanguage = c?.buyer_locale ? (autonomyReleasedFor(c.buyer_locale) ? 'reviewed' as const : 'unreviewed' as const) : null;
      // C4.c — his latest e-mail's Message-ID, so what she sends into his thread
      // threads under it. Stored as the message's external id, 'email:<id>'.
      const inReplyTo = channel === 'email'
        ? (await sql<{ id: string }>`
            select substr(external_id, 7) as id from messages
             where conversation_id = ${conversationId} and direction = 'inbound'
               and external_id like 'email:%'
             order by sent_at desc limit 1`.execute(tx)).rows[0]?.id ?? null
        : null;

      // 0133 — who sends a first e-mail or follow-up, for its footer: read only when one is queued here.
      const senderRow = initiates && channel === 'email'
        ? (await sql<{ name: string; postal_address: string | null; default_language: string | null }>`
            select name, postal_address, default_language from businesses where id = ${businessId}`.execute(tx)).rows[0]
        : undefined;
      const sender = senderRow ? {
        businessName: senderRow.name, postalAddress: senderRow.postal_address,
        locale: LOCALES.find((l) => l === senderRow.default_language) ?? 'en',
      } : null;
      // WA-S — only a WhatsApp conversation has a window a template reopens.
      const reopen = channel === 'whatsapp' ? await reopenFor(tx, businessId, c?.buyer_locale ?? null) : null;
      // 0135 — did this buyer ask, on this channel, to stop? Read at send time like
      // every other fact here, under every identity a row here is addressed to.
      const identities = [...new Set([c?.buyer_wa_id ?? '', ...rows.map((r) => r.to)].filter((x) => x !== ''))];
      const optOutAt = identities.length === 0 ? null : (await sql<{ at: Date | null }>`
        select max(last_asked_at) as at from opt_outs
         where business_id = ${businessId} and channel = ${channel}
           and identity = any(${identities}::text[]) and lifted_at is null`.execute(tx)).rows[0]?.at ?? null;
      // 0215 — a TikTok conversation's counts: TikTok limits how many messages the account sends (tiktokLimits.ts).
      const tiktok = channel === 'tiktok' ? await tiktokHistory(tx, conversationId) : null;
      const commentPrivateReplies = rows.some(r => r.kind === 'comment_private_reply')
        ? await lockedCommentReplyFacts(tx, businessId, conversationId, rows.filter(r => r.kind === 'comment_private_reply').map(r => r.id))
        : undefined;
      const ctx: ConversationSendContext = {
        ...(commentPrivateReplies ? { commentPrivateReplies } : {}),
        ...(tiktok ? { tiktok } : {}),
        assignedTo: c?.assigned_to ?? null,
        // M51.2 — ONE rule, applied here. A tenant with no budget row is not
        // paused: absence is "she has set no ceiling", never "stop". G3 — the
        // numbers from the one reader, which charges a practice copy's sends to
        // the workspace that pays (P5).
        // G3 — the day's allowance used pauses the assistant: queued replies wait for a person.
        paused: allowanceUsed(await allowanceOf(tx)),
        // D4 (2026-10-12) — a lapsed subscription FREEZES the workspace (0117's hold, read here at send
        // time): nothing at all is sent, the owner's own replies included, until it is renewed.
        frozen: await billingHeld(tx),
        lastInboundAt: c?.last_inbound_at ?? null,
        // M25 — THE template entry point (TEMPLATE_ENTRY_POINT in
        // core/channel/templateReadiness.ts names it). No longer a literal: it
        // is `templateState()` resolved at boot from the provider and the
        // templates the operator recorded as approved. While it resolves to
        // 'none' a closed window refuses as `window_closed`; the moment a real
        // approval is recorded it becomes `window_needs_owner`, gate unchanged.
        template: opts.template ?? 'none',
        activated,
        pilotMode,
        recipientAllowed,
        silenced: switches.globalSilence,
        stopped,
        // M18.5 — counts EMPLOYEE messages actually sent today, so an owner
        // reply is never blocked by the ceiling.
        dailyCeilingReached: (c?.sent_today ?? 0) >= (c?.send_ceiling ?? DAILY_OUTBOUND_CEILING),
        ...(buyerLocale ? { buyerLocale } : {}),
        ...(buyerLanguage ? { buyerLanguage } : {}),
        ...(outreach ? { outreach } : {}),
        ...(inReplyTo ? { inReplyTo } : {}),
        ...(sender ? { sender } : {}),
        ...(optOutAt ? { optOut: { lastAskedAt: optOutAt } } : {}),
      };
      // WA-S — a business whose own number has the reopening template APPROVED
      // reopens a closed window with it, for this customer: the template state
      // above is the installation's; this is the one thing that overrides it.
      return { rows, ctx: reopen ? { ...ctx, template: 'approved', reopen } : ctx };
    },

    /**
     * M22 — a refused send is recorded with the reason it was ACTUALLY refused
     * for. This wrote `blocked_not_allowlisted` for every reason it was handed,
     * including `not_activated`; the truth lived only in `detail`, so anything
     * reading the trail by action read a falsehood. One verb (`send_refused`,
     * 0023), the real reason in the payload — the same shape `gateOutbound`
     * returns, carried through unaltered.
     *
     * This RECORDS a decision the gate already made. It does not make one.
     */
    async recordRefusal(outboundId, to, reason) {
      await sql`
        insert into channel_audit (business_id, action, actor, detail)
        values (${businessId}, 'send_refused', 'system',
                ${JSON.stringify({ outboundId, to, reason })}::jsonb)
      `.execute(tx);
    },

    async transition(id, to, detail) {
      const prev = await sql<{ status: string }>`
        select status from outbound_messages where id = ${id} for update
      `.execute(tx);
      const from = prev.rows[0]?.status ?? 'unknown';
      await sql`
        update outbound_messages
           set status = ${to},
               sending_since = case when ${to} = 'sending' then now() else sending_since end,
               sent_at       = case when ${to} = 'sent' then now() else sent_at end,
               delivered_at  = case when ${to} = 'delivered' then now() else delivered_at end,
               read_at       = case when ${to} = 'read' then now() else read_at end,
               cancel_reason = case when ${to} = 'canceled' then ${detail} else cancel_reason end,
               attempts      = case when ${to} = 'sending' then attempts + 1 else attempts end,
               last_error    = coalesce(${detail}, last_error)
         where id = ${id}
      `.execute(tx);
      await logTransition(id, from, to, detail);
      // G10a — what actually LEFT, on the timeline the owner reads. Nothing
      // wrote a sent reply into `messages`, so her conversation page showed
      // drafts and refusals and never the words that reached the buyer. At
      // 'sent' — the provider accepted it — and once per outbound row.
      if (to === 'sent') {
        await sql`
          insert into messages (conversation_id, external_id, direction, input_type, text_content, image_url, sent_at, quote_id)
          select conversation_id, ${'out:' + id}, 'outbound',
                 case when media_url is null then 'text' else 'image' end, body, media_url, now(),
                 -- 0224 — the quote the words carried: what the customer was told, and when.
                 quote_id
            from outbound_messages where id = ${id}
          on conflict do nothing
        `.execute(tx);
        // 0083 — and what it promised, for when: read from the words that left.
        await notePromises(tx, id, dayKey(new Date(), await zoneOf(tx, businessId)));
        // B13 — and the follow-ups promised before it are kept by it: the seller got back to the customer.
        await keepFollowUps(tx, id);
      }
    },

    async reopenedWith(id, conversationId, sentText, keptWords) {
      // What the customer received is what the transcript shows; the words wait in her box.
      await sql`update outbound_messages set body = ${sentText} where id = ${id}`.execute(tx);
      if (keptWords.trim()) {
        await sql`update conversations set owner_unsent_reply = ${keptWords}, owner_unsent_reply_at = now()
                   where id = ${conversationId}::uuid and business_id = ${businessId}::uuid`.execute(tx);
      }
    },
    async markQuestionAsked(conversationId, asks) {
      await markQuestionAsked(tx, conversationId, asks);
    },

    async markDisclosureDelivered(conversationId) {
      // The first time stays: it is when he was told. The transaction's clock,
      // not the caller's: it is the `sent_at` the 'sent' transition just wrote,
      // so a stamp rebuilt from the rows (reconcileStatus) reads the same.
      await sql`
        update conversations set ai_disclosure_delivered_at = now()
         where id = ${conversationId}::uuid and ai_disclosure_delivered_at is null
      `.execute(tx);
    },

    async recordProviderId(id, providerMessageId) {
      await sql`
        update outbound_messages set provider_message_id = ${providerMessageId}
         where id = ${id}
      `.execute(tx);
    },

    async scheduleRetry(id, delayMs, error) {
      await sql`
        update outbound_messages
           set next_retry_at = now() + make_interval(secs => ${delayMs / 1000}),
               last_error = ${error}
         where id = ${id}
      `.execute(tx);
    },

    async deadLetter(id, error) {
      await sql`
        update outbound_messages
           set dead_lettered_at = now(), last_error = ${error}
         where id = ${id}
      `.execute(tx);
    },

    /** Status webhook → monotonic reconciliation; ignored events still audited.
     * Returns the conversation so the caller can re-drive its outbound queue
     * (a 'delivered' may unblock the next ordered message). */
    async reconcileStatus(providerMessageId, incoming, detail) {
      const res = await sql<{ id: string; status: OutboundStatus; conversation_id: string; body: string }>`
        select id, status, conversation_id, body from outbound_messages
         where provider_message_id = ${providerMessageId} for update
      `.execute(tx);
      const row = res.rows[0];
      if (!row) return { outcome: 'unknown_message', conversationId: null };

      const verdict = applyStatus(row.status, incoming);
      if (!verdict.apply) {
        await logTransition(row.id, row.status, row.status, `ignored ${incoming}: ${verdict.reason}`);
        return { outcome: 'ignored', conversationId: row.conversation_id };
      }
      await this.transition(row.id, verdict.next, detail);
      // 0079 — accepted, then reported undeliverable: that message told him
      // nothing after all. The stamp is rebuilt from what still stands, so the
      // next reply sent alone says it again and a repeated opener is answered.
      if (verdict.next === 'failed' && carriesDisclosure(row.body)) {
        const standing = await sql<{ body: string; sent_at: Date }>`
          select body, sent_at from outbound_messages
           where conversation_id = ${row.conversation_id}::uuid
             and status in ('sent', 'delivered', 'read') and sent_at is not null
           order by sent_at
        `.execute(tx);
        const first = standing.rows.find((r) => carriesDisclosure(r.body))?.sent_at ?? null;
        await sql`
          update conversations set ai_disclosure_delivered_at = ${first}
           where id = ${row.conversation_id}::uuid
        `.execute(tx);
      }
      if (verdict.next === 'delivered' || verdict.next === 'read') {
        await sql`
          update channels set last_delivered_at = now(), consecutive_send_failures = 0,
                              updated_at = now()
           where business_id = ${businessId} and kind = 'whatsapp'
        `.execute(tx);
      }
      return { outcome: 'applied', conversationId: row.conversation_id };
    },

    async recordAudit(action, actor, detail) {
      await sql`
        insert into channel_audit (business_id, channel_id, action, actor, detail)
        select ${businessId}, id, ${action}, ${actor}, ${JSON.stringify(detail)}::jsonb
          from channels where business_id = ${businessId} and kind = 'whatsapp'
      `.execute(tx);
    },
  };
}

/**
 * G10c — the three facts that decide whether she may answer this buyer AT ALL
 * during the pilot: is she live, is pilot mode on, is he on the owner's list.
 * Read inside the worker's own transaction, like the send gate reads them. A
 * missing channel row is "not live" — nothing can be sent, so a draft is
 * still rehearsal — and an unresolved buyer is not on the list.
 */
export async function pilotFactsFor(
  tx: Tx, businessId: BusinessId, conversationId: string,
): Promise<{ activated: boolean; pilotMode: boolean; allowlisted: boolean }> {
  const row = (await sql<{ activated: boolean | null; pilot_mode: boolean | null; wa_id: string | null; channel: string | null }>`
    select ch.activated_at is not null as activated, ch.pilot_mode, cc.channel_user_id as wa_id, c.channel
      from conversations c
      left join channels ch on ch.business_id = c.business_id and ch.kind = 'whatsapp'
      left join lateral (
        select cc.channel_user_id from client_channels cc
         where cc.client_id = c.client_id and cc.channel = 'whatsapp'
         order by cc.last_inbound_at desc nulls last, cc.created_at, cc.id limit 1
      ) cc on true
     where c.id = ${conversationId} limit 1`.execute(tx)).rows[0];
  const pilotMode = row?.pilot_mode ?? true;
  /**
   * F1 — THE PILOT LIST IS WHATSAPP'S LIST, here as on the send path.
   *
   * It is digits only (0021): an Instagram account, a Page visitor or an e-mail
   * address cannot be on it. This read the buyer's WHATSAPP identity for every
   * conversation, so the moment the owner started her (2026-09-19) every buyer
   * on another channel had no such identity, read as "not on the list", and was
   * recorded and never answered — silently, on three of four channels, while
   * WhatsApp worked. The send path already knew (`sendFactsFor`: "the pilot
   * allowlist is WhatsApp's list, by its own column"); the door in did not.
   *
   * What limits those channels instead is theirs: a buyer there wrote FIRST, a
   * reply is only possible inside the platform's own window, and e-mail is
   * limited by consent. An unknown conversation is still treated as WhatsApp.
   */
  const onWhatsApp = (row?.channel ?? 'whatsapp') === 'whatsapp';
  return {
    activated: row?.activated === true,
    pilotMode,
    allowlisted: pilotMode && onWhatsApp ? await isAllowlisted(tx, businessId, row?.wa_id ?? null) : true,
  };
}

/**
 * Block 4.4 — the one lock under which a WhatsApp customer is made, per workspace: by ensureConversation for a number
 * nobody has, and by the customer import for its whole file (src/db/contactImports.ts). Held to the transaction's end.
 */
export async function lockNewCustomers(tx: Tx, businessId: BusinessId): Promise<void> {
  await sql`select pg_advisory_xact_lock(hashtextextended(${`new-customer:${businessId}`}, 0))`.execute(tx);
}

/**
 * Find-or-create the client + active conversation for a channel identity.
 * Tenant comes from the channel credential (caller resolved it) — NEVER from
 * the payload. Runs inside the caller's tenant transaction.
 *
 * C4.a — `channel` is a parameter rather than the literal 'whatsapp' it was,
 * because the first e-mail she writes needs exactly this: a client, an identity
 * row holding his address, and a conversation on 'email' so the whole product —
 * her inbox, the timeline, the refusal cards, `enqueueOutboundRow` — reads it as
 * the thread it is instead of as a WhatsApp thread with an address in it.
 *
 * Defaulted, so every existing caller writes precisely the rows it wrote before.
 *
 * ── WHY AN ACTIVE CONVERSATION IS FOUND PER CHANNEL ───────────────────────
 *
 * The lookup was "this client's newest active conversation", full stop. For one
 * channel that is the same thing; for two it is not. A buyer mid-WhatsApp
 * conversation who is also on her e-mail list would have had her first mail
 * queued into his WhatsApp thread, where the recipient join resolves his number
 * and the mail goes out as a text message with no subject. The channel is part
 * of the identity of a conversation, so it is part of finding one.
 */
export async function ensureConversation(
  tx: Tx,
  businessId: BusinessId,
  identity: string,
  profileName: string | null,
  channel: 'whatsapp' | 'email' | 'instagram' | 'messenger' | 'web_chat' | 'telegram' | 'tiktok' | 'tiktok_shop' = 'whatsapp',
): Promise<{ conversationId: string; clientId: string }> {
  // One person at a time (2026-12-16). Two first messages sent a moment apart ("Hi", "how much is it?") arrive as two
  // deliveries at once: each found nobody, each made a customer, and the second one's had no address to answer on, so
  // that message was never answered. The second now waits here and finds what the first made. Held to the commit.
  await sql`select pg_advisory_xact_lock(hashtextextended(${`first-contact:${businessId}:${channel}:${identity}`}, 0))`.execute(tx);
  // A WhatsApp id is looked for in both its forms (`phoneVariants`): a Mexican or Brazilian customer the owner
  // brought in from a file, or added by hand, is stored under the number as typed, which is not the id WhatsApp
  // writes from. The exact id wins when both exist.
  const ids = channel === 'whatsapp' ? [...phoneVariants(identity)] : [identity];
  const lookup = () => sql<{ client_id: string; display_name: string | null; channel_user_id: string }>`
    select cc.client_id, cl.display_name, cc.channel_user_id from client_channels cc
      join clients cl on cl.id = cc.client_id
     where cc.business_id = ${businessId} and cc.channel = ${channel} and cc.channel_user_id = any(${ids}::text[])
     order by (cc.channel_user_id = ${identity}) desc, cc.created_at, cc.id
     limit 1
  `.execute(tx);
  let existing = await lookup();
  // Block 4.4 — customers brought in from a file are written under this lock (src/db/contactImports.ts). A WhatsApp
  // number nobody has is looked for again once it is held, so a customer an import was adding at this very moment is
  // found, never made a second time.
  if (!existing.rows[0] && channel === 'whatsapp') {
    await lockNewCustomers(tx, businessId);
    existing = await lookup();
  }
  let clientId = existing.rows[0]?.client_id;

  // Found under the typed form: from now on the row carries the id WhatsApp writes from, so a reply, a stop and the
  // same-person links all meet the customer's own messages. The customer's phone moves with it when it was that form.
  const stored = existing.rows[0]?.channel_user_id;
  if (clientId && stored !== undefined && stored !== identity) {
    await sql`
      update client_channels set channel_user_id = ${identity}
       where business_id = ${businessId} and client_id = ${clientId} and channel = ${channel} and channel_user_id = ${stored}
    `.execute(tx);
    await sql`update clients set phone = ${identity} where id = ${clientId} and phone = ${stored}`.execute(tx);
  }

  // A name that arrives later fills a blank, never overwrites: the first
  // Instagram and Page messages carried no name at all (a scoped id is all the
  // webhook has), so a buyer she already knows as "Buyer" gets his name the
  // next time he writes. One she typed herself stays — hers wins.
  if (clientId && profileName && existing.rows[0]?.display_name == null) {
    await sql`update clients set display_name = ${profileName} where id = ${clientId}`.execute(tx);
  }

  if (!clientId) {
    // `clients.phone` is the WhatsApp identity and nothing else: M38's derived
    // consent reads it as "he wrote to us on WhatsApp", so putting an address
    // there would manufacture a consent record out of a mail she sent HIM. The
    // address goes in `clients.email`, which has existed since 0005 and which
    // nothing derives consent from.
    const client = await sql<{ id: string }>`
      insert into clients (business_id, display_name, phone, email)
      values (${businessId}, ${profileName},
              ${channel === 'whatsapp' ? identity : null},
              ${channel === 'email' ? identity : null})
      returning id
    `.execute(tx);
    clientId = client.rows[0]!.id;
    // 0155 — unique per workspace: this workspace's address for this buyer, whoever else they write to.
    await sql`
      insert into client_channels (business_id, client_id, channel, channel_user_id)
      values (${businessId}, ${clientId}, ${channel}, ${identity})
      on conflict (business_id, channel, channel_user_id) do nothing
    `.execute(tx);
  }

  const active = await sql<{ id: string }>`
    select id from conversations
     where client_id = ${clientId} and channel = ${channel} and is_active
     order by created_at desc limit 1
  `.execute(tx);
  let conversationId = active.rows[0]?.id;

  if (!conversationId) {
    // A5 — who answers is decided once, when the conversation starts: the
    // assistant given this channel, else the default. Null while the business
    // has a single assistant and no row for her yet, which reads as the default.
    const assistantId = await assistantIdForChannel(tx, businessId, channel);
    const conv = await sql<{ id: string }>`
      insert into conversations (business_id, client_id, channel, assistant_id)
      values (${businessId}, ${clientId}, ${channel}, ${assistantId}::uuid)
      returning id
    `.execute(tx);
    conversationId = conv.rows[0]!.id;
    await sql`
      insert into conversation_state (conversation_id)
      values (${conversationId}) on conflict (conversation_id) do nothing
    `.execute(tx);
  }
  return { conversationId, clientId };
}

/**
 * Whether the person behind an identity is already known by name — so the
 * composition asks the channel for one only when it would fill a blank, not on
 * every message. `undefined`: never seen; `null`: seen, unnamed.
 */
export async function knownClientName(
  tx: Tx, channel: string, identity: string,
): Promise<string | null | undefined> {
  const r = await sql<{ display_name: string | null }>`
    select cl.display_name from client_channels cc
      join clients cl on cl.id = cc.client_id
     where cc.channel = ${channel} and cc.channel_user_id = ${identity} limit 1
  `.execute(tx);
  return r.rows.length === 0 ? undefined : r.rows[0]!.display_name;
}

/**
 * Queue a reply as an outbound row (the drive loop sends it). Seq is
 * per-conversation under the caller's advisory lock; recipient wa_id comes
 * from the conversation's own channel identity.
 */
export async function enqueueOutboundRow(
  tx: Tx,
  businessId: BusinessId,
  conversationId: string,
  body: string,
  origin: 'employee' | 'owner' | 'outreach' = 'employee',
  /**
   * C4.a — what an e-mail needs and a WhatsApp message does not.
   *
   * Optional so every existing caller is unchanged, and the row it writes is
   * byte-for-byte what it wrote before: channel defaults to 'whatsapp' in the
   * column, and a subject has no meaning there.
   */
  mail: { readonly subject: string } | null = null,
  /**
   * 0080 — the question this message asks the customer, if any. Written on the
   * row, and made the conversation's pending question by the send path when
   * the provider accepts it (worker.ts), never before.
   */
  asks: PendingQuestion | null = null,
  /**
   * 0135 — one of the fixed sentences that must reach a buyer a person holds:
   * the line that answers a stop, or the hand-off sentence (sendGate.ts).
   */
  notice: 'handoff' | 'opt_out' | null = null,
  /**
   * 0136 — a person decided this should go (the owner's send on a draft, an
   * order confirmed). Only such a row, or the owner's own words, may reopen a
   * closed window with the template.
   */
  approved = false,
  /**
   * Phase 2d (0152) — a photo Nomi serves, at its absolute public address: the row goes as a picture
   * (`kind = 'image'`, 0024), its body the caption. The worker still refuses one it does not serve (F1).
   * 0226 — or a document (`kind: 'document'`, an invoice as a PDF), the same way.
   * Part B (5.3) — or a WhatsApp product card (`kind: 'product'`, no address): its item is kept beside the row
   * (`wa_catalogue_sends`) and its body is what the transcript shows.
   */
  media: { readonly url: string; readonly kind?: 'image' | 'document' | 'audio' } | { readonly url: null; readonly kind: 'product' } | null = null,
  /**
   * Audit batch 1 (B8) — false where the caller's own transaction makes the row exactly once (a person's approval,
   * an order confirmed): two identical replies approved minutes apart are two replies, and both go. Left true for a
   * job that may run again, which the identical-body check below keeps from queueing its reply twice.
   */
  dedupe = true,
  /** 0224 — the quote whose figure this message carries; copied onto the sent `messages` row by the 'sent' transition. */
  quoteId: string | null = null,
  /**
   * 5.4 — the owner's one private reply to an Instagram comment (`kind = 'comment_private_reply'`): addressed to the
   * commenter's own identity on the comment, never to whichever identity the conversation heard from last.
   */
  comment: { readonly recipient: string } | null = null,
): Promise<string | null> {
  // 5.4 — a private reply to a comment is words only: Meta's one private reply carries no picture or document here.
  if (comment && media) throw new Error('enqueueOutboundRow: a comment reply carries no media');
  // C4.a — the identity to send to is the conversation's OWN channel, not
  // WhatsApp's. This join was `cc.channel = 'whatsapp'` and returned null for
  // anything else, which is why an e-mail could be composed and never queued.
  const to = await sql<{ channel_user_id: string; channel: string }>`
    select cc.channel_user_id, c.channel
      from conversations c
      join client_channels cc on cc.client_id = c.client_id and cc.channel = c.channel
     where c.id = ${conversationId} and c.business_id = ${businessId}
     order by cc.last_inbound_at desc nulls last, cc.created_at, cc.id
     limit 1
  `.execute(tx);
  const recipient = comment ? comment.recipient : to.rows[0]?.channel_user_id;
  const channel = comment ? 'instagram' : to.rows[0]?.channel ?? 'whatsapp';
  if (!recipient) return null;   // no channel identity — nothing to send to

  /**
   * C4.c — HER ANSWER TO HIS REPLY needs a subject, and the one it has is not
   * invented: "Re: " and the subject of the mail he answered, which is how every
   * mail client names a reply and what he will look for in his inbox. Only for a
   * person answering on an e-mail thread; a first mail or a sequence step always
   * carries the subject she wrote, and a thread with no subject to reply to
   * stays without one — the worker then refuses it `subject_missing`, visibly.
   */
  let subject = mail?.subject ?? null;
  if (subject === null && channel === 'email' && (origin === 'owner' || origin === 'employee')) {
    // E1 — and for HER answer too, now that a buyer's mail can start a thread:
    // the subject of the last mail on it, hers or his, whichever is newer.
    const last = (await sql<{ subject: string }>`
      select subject from (
        select subject, created_at as at from outbound_messages
         where conversation_id = ${conversationId} and subject is not null
        union all
        select subject, sent_at as at from messages
         where conversation_id = ${conversationId} and direction = 'inbound' and subject is not null
      ) s order by at desc limit 1`.execute(tx)).rows[0]?.subject ?? null;
    subject = last === null ? null : /^re:/i.test(last.trim()) ? last : `Re: ${last}`;
  }

  // At-least-once jobs: a retry after commit must not queue the reply twice.
  // Employee replies dedupe on identical recent body; owner text never does
  // (repeating yourself on purpose is a human right). Outreach does not dedupe
  // on body either: two contacts can honestly receive the same first line.
  const row = await sql<{ id: string }>`
    insert into outbound_messages
      (business_id, conversation_id, seq, body, origin, to_wa_id, channel, subject, asks, notice, approved, kind, media_url, quote_id)
    select ${businessId}, ${conversationId},
           coalesce(max(seq), 0) + 1, ${body}, ${origin}, ${recipient},
           ${channel}, ${subject}, ${asks}::text, ${notice}, ${approved},
           ${comment ? 'comment_private_reply' : media ? media.kind ?? 'image' : 'text'}, ${media?.url ?? null}, ${quoteId}::uuid
      from outbound_messages where conversation_id = ${conversationId}
    having ${origin} <> 'employee' or not ${dedupe} or not exists (
      select 1 from outbound_messages
       where conversation_id = ${conversationId} and body = ${body}
         and origin = 'employee' and status not in ('failed','canceled')
         and created_at > now() - interval '10 minutes')
    returning id
  `.execute(tx);
  return row.rows[0]?.id ?? null;
}

/**
 * M20.4 (F-09) — resolve the facts an owner-facing precheck needs, from the same
 * columns `channelStore.load` uses for the gate. Read-only; authorises nothing.
 */
export async function ownerSendFacts(
  tx: Tx, businessId: BusinessId, conversationId: string, providerConfigured: boolean,
): Promise<{
  facts: ChannelFacts; recipientAllowed: boolean; pilotMode: boolean; lastInboundAt: Date | null;
  /** C4.c — the conversation's own channel; the precheck above is WhatsApp's. */
  channel: string;
}> {
  const row = (await sql<{
    status: string | null; activated_at: Date | null; disconnected_at: Date | null;
    pilot_mode: boolean | null; cred: boolean | null; buyer_wa_id: string | null;
    last_inbound_at: Date | null; channel: string | null;
  }>`
    select ch.status, ch.activated_at, ch.disconnected_at, ch.pilot_mode, c.channel,
           (select bool_or(cc.is_active) from channel_credentials cc
             where cc.business_id = ${businessId} and cc.channel = 'whatsapp') as cred,
           cc2.channel_user_id as buyer_wa_id, cc2.last_inbound_at
      from conversations c
      left join channels ch on ch.business_id = c.business_id and ch.kind = 'whatsapp'
      -- G10b — one identity, the most recently heard from (see load()).
      -- The buyer's window is measured on the channel HE wrote on. This said
      -- 'whatsapp' until 2026-09-18, so an Instagram or Page buyer had no last
      -- message at all here and every reply she typed was refused as "outside
      -- his window" — minutes after he wrote.
      left join lateral (
        select cc.channel_user_id, cc.last_inbound_at from client_channels cc
         where cc.client_id = c.client_id and cc.channel = c.channel
         order by cc.last_inbound_at desc nulls last, cc.created_at, cc.id limit 1
      ) cc2 on true
     where c.id = ${conversationId} limit 1
  `.execute(tx)).rows[0];

  const pilotMode = row?.pilot_mode ?? true;
  return {
    facts: {
      hasChannel: row?.status != null,
      status: row?.status ?? null,
      credentialActive: row?.cred === true,
      providerConfigured,
      activatedAt: row?.activated_at ?? null,
      disconnectedAt: row?.disconnected_at ?? null,
    },
    pilotMode,
    recipientAllowed: pilotMode ? await isAllowlisted(tx, businessId, row?.buyer_wa_id ?? null) : true,
    // G10b — so she is told, when she presses send, that his window is shut.
    lastInboundAt: row?.last_inbound_at ?? null,
    channel: row?.channel ?? 'whatsapp',
  };
}

/**
 * 0215 — what TikTok's limits are counted from (src/core/channel/tiktokLimits.ts): this conversation's own messages,
 * the customer's and the account's. The account's are every outbound message — Nomi's, and the owner's from TikTok's
 * own app (recorded from the echoes) — because TikTok counts the account's, not the tool's.
 */
export async function tiktokHistory(tx: Tx, conversationId: string): Promise<import('../core/channel/tiktokLimits.js').TikTokHistory> {
  const r = (await sql<{ first_in: Date | null; last_in: Date | null; replied: boolean; since_first: number; since_quiet: number }>`
    with ins as (
      select min(sent_at) as first_in, max(sent_at) as last_in
        from messages where conversation_id = ${conversationId}::uuid and direction = 'inbound')
    select ins.first_in, ins.last_in,
           exists (select 1 from messages m where m.conversation_id = ${conversationId}::uuid and m.direction = 'outbound'
                    and m.sent_at < ins.last_in) as replied,
           (select count(*)::int from messages m where m.conversation_id = ${conversationId}::uuid and m.direction = 'outbound'
                    and m.sent_at >= ins.first_in) as since_first,
           (select count(*)::int from messages m where m.conversation_id = ${conversationId}::uuid and m.direction = 'outbound'
                    and m.sent_at > ins.last_in + interval '48 hours') as since_quiet
      from ins`.execute(tx)).rows[0];
  return {
    firstInboundAt: r?.first_in ?? null, lastInboundAt: r?.last_in ?? null, repliedToUs: r?.replied ?? false,
    sentSinceFirst: r?.since_first ?? 0, sentSinceQuiet: r?.since_quiet ?? 0,
  };
}
