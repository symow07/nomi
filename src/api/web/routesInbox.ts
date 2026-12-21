import { notCustomerKindOf, markNotCustomer } from '../../db/notCustomers.js';
import { renderFollowUps } from './followUps.js';
import { followUpsOf } from '../../db/followUps.js';
import { markConversationOpened } from '../../db/conversationOpened.js';
import { markReaderOpened, markReaderSeen, viewersOf, isPersonId } from '../../db/conversationReaders.js';
import { snoozeForOf, snoozeUntil, snoozeConversation, markConversationDone, bringConversationBack, liftQuiet, addStaffNote } from '../../db/conversationShelf.js';
import { providerRefusing } from '../../db/providerState.js';
import { copilotAllowanceOf } from '../../db/allowance.js';
import { workspaceZone } from './zone.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx, type Tx } from '../../db/client.js';
import { customerArea, customerReturnHref } from './customers.js';
import { tenantRepos } from '../../db/repos.js';
import { renderSplitInbox } from './splitInbox.js';
import { safeInboxReturn } from './inboxNavigation.js';
import { stageOf } from '../../db/customerStage.js';
import { proformaUrl } from '../../db/proformaLinks.js';
import { invoiceConversation } from '../../outbound/invoiceSend.js';
import { proofUrl } from '../../db/proofs.js';
import { decideUncertainSend } from '../../outbound/uncertain.js';
import {
  loadInboxList,
  loadConversationDetail,
  renderConversationDetail,
  buyersHref,
  type InboxFilter,
} from './inbox.js';
import {
  liveAnswer,
  conversationMark,
  buyersMark,
  conversationWatch,
  buyersWatch,
  assistantWorking,
  type LiveKind,
  railAnswer,
  railSaid,
} from './live.js';
import { renderMetaHelp } from './help.js';
import { vouchClaim } from '../../db/howYouSell.js';
import { cutClaims, cutPhrase, openClaims } from '../../core/owner/draftCut.js';
import {
  loadPeople,
} from './people.js';
import { lensOf, searchOf } from '../../db/buyersList.js';
import { handToAssistant } from '../../conversations/assistant.js';
import { assistantJob } from './assistants.js';
import { mayDo, booksMay } from '../../core/conversation/people.js';
import { renderListPane, renderPanes, paneRowOf } from './panes.js';
import { loadCustomerPanel } from '../../db/customerPanel.js';
import { loadCatchUp } from '../../db/catchUp.js';
import { recordSpendAlone } from '../../db/usage.js';
import { keepDraftEdit, keepUnsentReply, clearUnsentReply, draftTextOf, draftConversationOf, sameWords } from '../../db/ownerWords.js';
import { draftNotice } from '../../db/optOuts.js';
import { applyOwnerCommand } from '../../pipeline/approve.js';
import { confirmOrderProposal, stepIntoOrder } from '../../pipeline/orderProposal.js';
import { prepareOrderFromMaybe } from '../../pipeline/maybeOrder.js';
import { takeOver, resumeAi, handTo } from '../../conversations/takeover.js';
import { ownerReply, ownerPhoto, ownerFile, ownerProductCard } from '../../outbound/ownerReply.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { REWRITE_ACTIONS, checkRewrite } from '../../advisor/rewrite.js';
import { gateLanguage } from '../../core/conversation/gateLanguage.js';
import {
  esc,
  back,
  conversationUrl,
  missingPage,
} from './layout.js';
import { liveRegion, flashBanner, type FlashDoor } from './flash.js';
import { renderSavedReplies, renderSavedReply } from './savedReplies.js';
import { renderLabels } from './labels.js';
import { teachSuggestion } from '../../db/answerSuggestions.js';
import { latestSurveyAnswers, setSurveysAfterClose, setSurveysOn, surveyFacts } from '../../db/surveys.js';
import { renderSurveys, renderSurveySettings, FEEDBACK_SETTINGS_PAGE } from './surveys.js';
import { listLabels, putLabel, renameLabel, setLabelArchived, takeOffLabel } from '../../db/labels.js';
import { addSavedReply, buyerLanguageOf, listSavedReplies, savedReplyOf, setSavedReplyArchived, updateSavedReply } from '../../db/savedReplies.js';
import { SAVED_REPLY_LANGUAGES, boxWithSaved, savedReplyFor, savedReplyTexts } from '../../core/owner/savedReplies.js';
import type { Suggestion } from '../../pipeline/suggestReply.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, withAssistantName, needsYouCount } from './say.js';
import {
  TRANSLATE_INTO,
  type WebDeps,
  type WebKit,
} from './app.js';

const validFilter = (requested: unknown): requested is InboxFilter =>
  requested === 'personal' || requested === 'drafts' || requested === 'expired' || requested === 'pending'
  || requested === 'blocked' || requested === 'deletion' || requested === 'quiet' || requested === 'assistant'
  || requested === 'team' || requested === 'all' || requested === 'snoozed' || requested === 'done'
  || requested === 'notcustomers' || requested === 'mine' || requested === 'unassigned' || requested === 'customer';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerInboxRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    UUID,
    authed,
    facts,
    flashTo,
    localeOf,
    mayNow,
    messagingEnabled,
    ownerOnly,
    ownerSendVerdict,
    ownerSendWindow,
    page,
    personOf,
    quiet,
    sendInvoiceFrom,
    sessionOf,
    splitRail,
    takeFlash,
  } = kit;

    // ── M9.3 Inbox: list, detail, and the ONE approval action ────────────────
  // A — Buyers is the one list of every buyer (Customers merged into it): a
  // tab, a search and a page, each from the address, so every door keeps
  // what the owner was looking at.
  app.get('/app/inbox', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const query = (req.query ?? {}) as { filter?: unknown; originView?: unknown; q?: unknown; after?: unknown; before?: unknown; lens?: unknown; label?: unknown; stage?: unknown; channel?: unknown };
    // The warmth run, phase 4 — two lenses on one list, the lens in the address.
    const lens = lensOf(query.lens);
    const ask = { q: query.q, after: query.after, before: query.before, lens, label: query.label };
    const searching = typeof ask.q === 'string' && ask.q.trim() !== '';
    // Search spans everyone. Both Clear and submitting an empty field restore the originating queue.
    const originView = query.filter === 'all' && validFilter(query.originView) ? query.originView : undefined;
    const requested = !searching && originView ? originView : query.filter;
    // Jury fix C9 (DESK-4) — "Mine" is a view again, and "Unassigned" beside it, where two or more people answer
    // customers. Alone, both mean the whole list: their addresses lead to it, keeping the lens and the search.
    if ((requested === 'mine' || requested === 'unassigned') && (await loadPeople(deps.db, s.businessId)).length < 2) {
      return reply.redirect(buyersHref({ lens, q: searching ? searchOf(ask.q) : '' }));
    }
    const me = personOf(s).id;
    // "All" is the list itself; a narrowing is "Needs you" (Today's doors),
    // "Did not send" or "Deletion requests" (rule 18).
    // CC-26 — the list's mark BEFORE the list: a change between the two reads
    // is announced once too often, never lost.
    const bid = parseBusinessId(s.businessId);
    const mark = bid.ok ? await buyersMark(deps.db, bid.value) : null;
    // The approved Inbox uses the existing list definitions and every supported view.
    {
      const view: InboxFilter = validFilter(requested)
        ? requested
        // It opens on who needs the owner while someone does; a find looks across everyone.
        : !searching && (needsYouCount() ?? 0) > 0 ? 'pending' : 'all';
      const source = new URL(safeInboxReturn(req.url) ?? '/app/inbox', 'http://localhost');
      source.searchParams.set('filter', view);
      const shown = { ...await loadInboxList(deps.db, s.businessId, view, me, { ...ask, stage: query.stage, channel: query.channel, views: true }),
        ...(searching && originView ? { originView } : {}),
        returnHref: safeInboxReturn(source.pathname + source.search) ?? '/app/inbox' };
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'nav.inbox'), active: 'inbox', wide: true, split: splitRail(personOf(s), locale),
        bodyHtml: renderSplitInbox(shown, locale, new Date(), await loadPeople(deps.db, s.businessId)),
        ...(mark && bid.ok ? { live: liveRegion(locale, buyersWatch(mark, buyersHref({ filter: view, lens, q: shown.query ?? '', label: shown.label?.id ?? null, stage: stageOf(query.stage), channel: shown.channel ?? null, explicit: true }))) } : {}),
      }));
    }
  });

  app.get('/app/inbox/:conversationId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const conversationId = (req.params as { conversationId: string }).conversationId;
    // ONE clock for the request: the loader decides whether a closure blocks a
    // date with the same "now" the renderer uses for its timestamps.
    const now = new Date();
    // CC-25 — `before` pages the transcript back; anything else is the newest window.
    const before = (req.query as { before?: unknown } | undefined)?.before;
    // CC-26 — the conversation's mark BEFORE the page: a message that lands
    // between the two reads is announced once too often, never lost.
    const bid = parseBusinessId(s.businessId);
    const mark = bid.ok ? await conversationMark(deps.db, bid.value, conversationId) : null;
    const loaded = await loadConversationDetail(deps.db, s.businessId, conversationId, now, before);
    // Phase 5 — the assistant at work on it: said in place, and the page's script draws the reply in.
    const detail = loaded && bid.ok && !loaded.transcript?.older
      ? { ...loaded, working: await assistantWorking(deps.db, bid.value, conversationId) } : loaded;
    if (!detail) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.inbox'), active: 'inbox',
      bodyHtml: missingPage(locale, t(locale, 'inbox.notFound'), { href: '/app/inbox', label: t(locale, 'inbox.detail.back') }),
    }));
    const flash = takeFlash(req, reply);
    // G11 — the proof link as a buyer would open it, built from the address
    // this installation is reachable at. Absent, the row says so.
    const withProof = {
      ...detail,
      proof: { ...detail.proof, url: detail.proof.token ? proofUrl(deps.publicBaseUrl, detail.proof.token) : null },
      // S1 (0195) — the saved replies in use, for the reply box.
      savedReplies: bid.ok ? (await withTenantTx(deps.db, bid.value, (tx) => listSavedReplies(tx, bid.value))).map((r) => ({ id: r.id, title: r.title })) : [],
      // Phase 2c — the proforma's link the same way.
      order: detail.order?.proforma?.token
        ? { ...detail.order, proforma: { ...detail.order.proforma, url: proformaUrl(deps.publicBaseUrl, detail.order.proforma.token) } }
        : detail.order,
    };
    /**
     * The design pass — the panes: the list this conversation came from (Buyers'
     * own, its default tab) and the customer it is with, with their dates from
     * the calendar's own loader. The stylesheet decides which a screen shows.
     */
    const me = personOf(s).id;
    const people = await loadPeople(deps.db, s.businessId);
    // 0223 — opened: before the list beside it is read, so this row is not bold there.
    if (bid.ok) await markConversationOpened(deps.db, bid.value, conversationId);
    // 0250 (jury fix C9) — and opened by this person; who else on the team has it open now.
    if (bid.ok) await markReaderOpened(deps.db, bid.value, conversationId, me);
    const viewers = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => viewersOf(tx, conversationId, isPersonId(me) ? me : null)) : [];
    // A record returns to the exact Inbox scope, page and row it came from.
    const returnHref = safeInboxReturn((req.query as { from?: unknown } | undefined)?.from) ?? '/app/inbox';
    const source = new URL(returnHref, 'http://localhost').searchParams;
    const requestedView = source.get('filter');
    const listFilter = validFilter(requestedView) ? requestedView : 'all';
    const originView = source.get('originView');
    const list = { ...await loadInboxList(deps.db, s.businessId, listFilter, me, {
      q: source.get('q'), lens: lensOf(source.get('lens')), label: source.get('label'), stage: source.get('stage'), channel: source.get('channel'),
      after: source.get('after') ?? undefined, before: source.get('before') ?? undefined, views: true,
    }), ...(listFilter === 'all' && validFilter(originView) ? { originView } : {}), returnHref };
    // The owner, 2026-11-29: the pane beside a conversation is Copilot alone ("there should be no customer"): the customer's
    // facts are their card and their page (labels included), so only what the head's catch-up line reads is loaded here.
    const customer = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => loadCustomerPanel(tx, conversationId)) : null;
    // The warmth run, phase 5 — the catch-up strip over the messages: their face, what they bought, where things stand.
    const catchUp = customer && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => loadCatchUp(tx, customer, conversationId, now)) : null;
    // 0128 — whether the model provider refuses for billing, said on the page while it lasts.
    const refusing = await providerRefusing(deps.db);
    const followUps = bid.ok ? await withTenantTx(deps.db, bid.value, tx => followUpsOf(tx, bid.value, conversationId)) : [];
    // Jury fix D4 — Send is switched off, with its reason, when pressing it would be refused: the same question the act
    // route asks (`ownerSendVerdict`), asked before the press. The line that answers a stop is let past it, as there.
    const pendingId = detail.pendingDraft?.draftId;
    const sendOff = pendingId && bid.ok ? await (async () => {
      const notice = UUID.test(pendingId) ? (await withTenantTx(deps.db, bid.value, (tx) => draftNotice(tx, bid.value, pendingId))) === 'opt_out' : false;
      const v = await ownerSendVerdict(bid.value, conversationId, { notice });
      return v === 'window_closed' || v === 'not_allowlisted' || v === 'opted_out' ? v : null;
    })().catch(() => null) : null;
    // J7 — a team lead is shown the choice of assistant (read from their row, so a role change holds at once).
    const leadHere = await mayNow(s, 'assign_assistant');
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: detail.buyer ?? t(locale, 'common.buyer'), active: 'inbox', wide: true,
      // A5.2 — this page is about ONE conversation, so it says its assistant's name.
      bodyHtml: withAssistantName(detail.assistantName, () => renderPanes(
        // Phase 9 (V1-257) — and the open conversation, when the tab beside it does not list it.
        renderListPane(list, locale, now, conversationId, people,
          list.conversations.find((c) => c.conversationId === conversationId)
            ?? { ...paneRowOf(detail), ...(customer ? { clientId: customer.clientId } : {}) }),
        renderConversationDetail({ ...withProof, catchUp, providerRefusing: refusing, sendOff, viewers }, locale, now, flash, { ...personOf(s), lead: leadHere }, { returnHref })
          + renderFollowUps(locale, followUps, personOf(s).isOwner, now),
        '', { conversationId, locale })),
      // CC-26 — and its line names the same assistant.
      ...(mark && bid.ok ? { live:
        withAssistantName(detail.assistantName, () => liveRegion(locale, conversationWatch(conversationId, mark, detail.working === true && detail.ownership === 'AI'))) } : {}),
    }));
  });

  /**
   * CC-26 — HAS ANYTHING ARRIVED SINCE THIS PAGE WAS DRAWN?
   *
   * Asked by the page's own script (`liveScript.ts`) every twenty seconds while
   * the tab is in view, with the mark the page was drawn at; answered by
   * comparing it with the mark now (`src/api/web/live.ts`). Everyone signed in
   * may ask — owner and staff see the same buyers — and a stopped assistant or
   * a paused business changes nothing here: a buyer who writes is still news.
   *
   * Signed out, the script is told so plainly (401) and stops; a person who
   * types this address into a browser is sent to sign in, like every address
   * here. Another business's conversation is not found (404). Never kept by a
   * cache: the answer is about now.
   */
  const liveAsk = (kind: LiveKind) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) {
      return String(req.headers['accept'] ?? '').includes('application/json')
        ? reply.code(401).header('cache-control', 'no-store').send({ news: false })
        : reply.redirect('/login');
    }
    const q = (req.query ?? {}) as { since?: unknown };
    const id = String((req.params as { conversationId?: string } | undefined)?.conversationId ?? '');
    // 0250 (jury fix C9) — an open conversation's page asking for news says its reader is still there.
    if (kind === 'conversation' && s.person) await markReaderSeen(deps.db, bid.value, id, s.person.id);
    const answer = await liveAnswer(deps.db, bid.value, kind, q.since, id);
    // …and who else has it open now, in the reader's words: the head's line and Send's question follow without a reload.
    if (kind === 'conversation' && answer.status === 200) {
      const me = personOf(s).id, locale = localeOf(req);
      const names = await withTenantTx(deps.db, bid.value, (tx) => viewersOf(tx, id, isPersonId(me) ? me : null));
      const viewing = names.length > 0
        ? { line: t(locale, 'conv.viewing', { who: names.join(', ') }), ask: t(locale, 'conv.send.viewing', { who: names.join(', ') }) }
        : { line: '', ask: '' };
      return reply.code(200).header('cache-control', 'no-store').send({ ...answer.said, viewing });
    }
    return reply.code(answer.status).header('cache-control', 'no-store').send(answer.said);
  };
  // The home run — Home's own address; the old one still answers, for a tab drawn before the rename.
  app.get('/app/live/home', quiet, liveAsk('today'));
  app.get('/app/live/today', quiet, liveAsk('today'));
  app.get('/app/live/buyers', quiet, liveAsk('buyers'));
  app.get('/app/live/conversation/:conversationId', quiet, liveAsk('conversation'));
  app.get('/app/live/channels', quiet, liveAsk('channels'));
  app.get('/app/live/billing', quiet, liveAsk('billing'));
  /**
   * The warmth run, phase 8 — the rail's question, from every signed-in page
   * (`railAnswer` in live.ts): how many customers need this reader now, and,
   * when that rose, who and why, for the toast. Counted for the reader, as the
   * rail is; signed out, 401 and the script stops, as above.
   */
  app.get('/app/live/rail', quiet, async (req, reply) => {
    const s = sessionOf(req);
    const bid = s ? parseBusinessId(s.businessId) : null;
    if (!s || !bid || !bid.ok) {
      return String(req.headers['accept'] ?? '').includes('application/json')
        ? reply.code(401).header('cache-control', 'no-store').send({ n: 0 })
        : reply.redirect('/login');
    }
    const answer = await railAnswer(deps.db, bid.value, personOf(s).id, ((req.query ?? {}) as { since?: unknown }).since);
    return reply.code(answer.status).header('cache-control', 'no-store')
      .send(answer.status === 200 ? railSaid(localeOf(req), answer) : { n: 0 });
  });

  // CH2 — what to check at each step of connecting a Page, and why.
  // Phase 9 — it lights Setup, where the Channels page it belongs to sits, and
  // speaks of the step list only where this installation shows one (CH1).
  app.get('/app/settings/channels/meta/help', authed('settings', async (_s, _req, locale) => ({
    title: t(locale, 'help.meta.title'),
    bodyHtml: renderMetaHelp(locale, { statusShown: !!(deps.metaConnect?.login && deps.metaConnect.credentialKey) }),
  })));

  // The ONLY mutation: resolve a pending draft through applyOwnerCommand.
  // POST only; Post/Redirect/Get so a refresh never re-submits.
  //
  // CC-25 — every action on a conversation sends her back through
  // `conversationUrl` (`#latest`): onto the notice it leaves, drawn under the
  // newest message, with the next thing to do under that. Back to the bare
  // address, she landed at the top of the page and scrolled down to where she
  // had been.
  // G10 (decision 38) — translate a waiting reply for its owner to check. Kept
  // on the draft for the owner's eyes only: never sent, never offered as the
  // reply. A model call, so it is held to the day's allowance and counted.
  app.post('/app/inbox/:conversationId/translate', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const locale = localeOf(req);
    const back = conversationUrl(cid);
    const draftId = String((req.body as { draftId?: string } | undefined)?.draftId ?? '');
    const draft = /^[0-9a-f-]{36}$/i.test(draftId) ? await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ draft_text: string }>`
      select draft_text from drafts where id = ${draftId}::uuid and conversation_id = ${cid}::uuid and status = 'pending'`
      .execute(tx)).rows[0]).catch(() => undefined) : undefined;
    if (!draft) return flashTo(reply, back, 'inbox.flash.translate.gone');
    if (!deps.draftTranslator) return flashTo(reply, back, 'inbox.flash.translate.unavailable');
    // H3 (jury fix, 0258) — a translation for the person reading is Copilot's spend, held to Copilot's own allowance.
    if ((await withTenantTx(deps.db, bid.value, (tx) => copilotAllowanceOf(tx))).used) return flashTo(reply, back, 'inbox.flash.translate.allowance');
    const done = await deps.draftTranslator.translate({ text: draft.draft_text, toLanguage: TRANSLATE_INTO[locale] }).catch(() => null);
    if (done) await recordSpendAlone(deps.db, s.businessId, { llmCalls: 1, ...done.usage }, { turn: false, copilot: true });
    if (!done) return flashTo(reply, back, 'inbox.flash.translate.failed');
    await withTenantTx(deps.db, bid.value, (tx) => sql`
      update drafts set translation = ${done.text.slice(0, 8000)}, translation_locale = ${locale}, translated_at = now()
       where id = ${draftId}::uuid and status = 'pending'`.execute(tx));
    return reply.redirect(back);
  });

  // R2 (0106) — "this is me testing": the owner's own test messages to the shop
  // count toward nothing on the ramp. Owner only: it changes what the ramp counts.
  app.post('/app/inbox/:conversationId/testing', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', '/app/inbox');
    if (!s) return reply;
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(cid)) return reply.redirect('/app/inbox');
    const on = String((req.body as { testing?: string } | undefined)?.testing ?? '') === 'on';
    await withTenantTx(deps.db, bid.value, (tx) => sql`
      update conversations set owner_testing = ${on} where id = ${cid}::uuid and business_id = ${bid.value}::uuid`.execute(tx));
    return flashTo(reply, conversationUrl(cid), on ? 'conv.testing.flash.on' : 'conv.testing.flash.off');
  });

  // Jury fix C7 (0248, DESK-32) — spam, blocked, not a customer; or brought back (an empty kind). Anyone who works the
  // Inbox (owner and staff); the accountant never reaches a conversation. Marking rejects the sender's waiting drafts.
  app.post('/app/inbox/:conversationId/not-customer', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    if (personOf(s).kind === 'accountant') return reply.redirect('/app/inbox');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const raw = (req.body as { kind?: unknown } | undefined)?.kind;
    const kind = notCustomerKindOf(raw);
    if (raw !== '' && kind === null) return reply.redirect(conversationUrl(cid));
    const changed = await withTenantTx(deps.db, bid.value, (tx) => markNotCustomer(tx, bid.value, cid, kind, personOf(s).id));
    if (!changed) return reply.redirect(conversationUrl(cid));
    return flashTo(reply, conversationUrl(cid), kind ? 'conv.notCustomer.flash.marked' : 'conv.notCustomer.flash.back');
  });

  // 0245 — a conversation set aside, brought back, and a note for the team. Anyone signed in who works the Inbox;
  // nothing here sends anything, and the customer's next message outdates a snooze or a "done" by itself.
  for (const step of ['snooze', 'done', 'reopen', 'unquiet', 'note'] as const) {
    app.post(`/app/inbox/:conversationId/${step}`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const cid = (req.params as { conversationId: string }).conversationId;
      const bid = parseBusinessId(s.businessId);
      if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
      const body = (req.body ?? {}) as { for?: string; note?: string };
      if (step === 'snooze') {
        const choice = snoozeForOf(body.for);
        if (choice) await snoozeConversation(deps.db, bid.value, cid, snoozeUntil(choice, new Date(), workspaceZone()));
      } else if (step === 'done') await markConversationDone(deps.db, bid.value, cid, new Date(), personOf(s).id);
      else if (step === 'reopen') await bringConversationBack(deps.db, bid.value, cid);
      // Rule 176 — a quiet lifted early (the owner, 2026-12-14: one tap instead of Take over then Hand back).
      else if (step === 'unquiet') { if (personOf(s).kind !== 'accountant') await liftQuiet(deps.db, bid.value, cid); }
      else await addStaffNote(deps.db, bid.value, cid, String(body.note ?? ''), personOf(s));
      return reply.redirect(conversationUrl(cid));
    });
  }

  app.post('/app/inbox/:conversationId/act', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const body = (req.body ?? {}) as { draftId?: string; command?: string; edit?: string; cut?: string; vouch?: string; teach?: string; next?: string };
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !body.draftId) return reply.redirect(conversationUrl(conversationId));
    // R2 (docs/PRE-LAUNCH.md) — the draft must be THIS conversation's. Every check below (the window, the allowlist,
    // the kept edit) is asked of the conversation in the address, so a draft of another conversation posted here
    // would have gone past them. Here it is not found, and nothing is done.
    const ownConversation = UUID.test(conversationId) && UUID.test(body.draftId)
      ? await withTenantTx(deps.db, bid.value, (tx) => draftConversationOf(tx, bid.value, body.draftId!)) : null;
    if (ownConversation === null || ownConversation !== conversationId.toLowerCase()) {
      return flashTo(reply, conversationUrl(conversationId), 'inbox.flash.not_found');
    }
    facts.evict(s.businessId);   // D — the first approved reply is the last setup step

    // Jury fix D5 (DESK-29, AGENT-6) — the draft card's own fixes. Nothing here sends: Remove takes the clause out and
    // keeps what is left as the owner's edit; "It's right — save it" allows the claim (the owner's alone) and keeps the
    // box as it was. Each reads the words from the box as posted, never from the button: a claim or a figure the box
    // no longer holds is said to be gone, and nothing is written.
    // Jury fix D7c (0252) — with what is true of the product the conversation is about, as the guard reads it.
    // The product this conversation is about, if one: the claims guard, a vouch and a taught answer all read it.
    const aboutProduct = (tx: Tx): Promise<string | null> => sql<{ p: string | null }>`select identified_product_id::text as p
      from conversation_state where conversation_id = ${conversationId}::uuid`.execute(tx).then((r) => r.rows[0]?.p ?? null);
    const allowedClaims = async (): Promise<string[]> => withTenantTx(deps.db, bid.value, async (tx) =>
      (await tenantRepos(tx, bid.value).catalog.claimsPolicy(await aboutProduct(tx))).filter((c) => c.allowed).map((c) => `${c.kind}:${c.claimKey}`));
    const box = body.edit ?? '';
    const keepBox = async (text: string): Promise<void> => {
      const drafted = await withTenantTx(deps.db, bid.value, (tx) => draftTextOf(tx, bid.value, body.draftId!));
      if (drafted === null || !sameWords(drafted, text)) {
        await withTenantTx(deps.db, bid.value, (tx) => keepDraftEdit(tx, bid.value, body.draftId!, text.trim()));
      }
    };
    if (!body.command && typeof body.cut === 'string') {
      const [what, ...rest] = body.cut.split(':');
      const phrase = what === 'claim'
        ? openClaims(box, await allowedClaims()).find((c) => `${c.kind}:${c.claimKey}` === rest.join(':'))?.matchedText ?? null
        : what === 'figure' && rest.join(':').length <= 40 ? rest.join(':') : null;
      const cut = phrase ? cutPhrase(box, phrase) : null;
      if (!cut) return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.gone');
      if (!cut.text.trim()) return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.empty');
      await keepBox(cut.text);
      return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.removed');
    }
    if (!body.command && typeof body.vouch === 'string') {
      if (!mayDo(personOf(s), 'price_rules')) return flashTo(reply, conversationUrl(conversationId), 'staff.notAllowed');
      const claim = openClaims(box, await allowedClaims()).find((c) => `${c.kind}:${c.claimKey}` === body.vouch);
      if (!claim) return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.gone');
      const forProduct = await withTenantTx(deps.db, bid.value, async (tx) => {
        const p = await aboutProduct(tx);
        await vouchClaim(tx, bid.value, claim.kind, claim.claimKey, personOf(s).id, p);
        return p !== null;
      });
      if (box.trim()) await keepBox(box);
      return flashTo(reply, conversationUrl(conversationId), forProduct ? 'card.d5.flash.vouchedProduct' : 'card.d5.flash.vouched');
    }
    // "Remove 'CE certified' and send": every claim the box makes that is not allowed comes out, then it goes as the
    // owner's edit through the one path below. One that cannot come out cleanly sends nothing; the box is kept.
    if (body.command === 'cutsend') {
      const cut = cutClaims(box, openClaims(box, await allowedClaims()));
      if (cut === null) {
        if (box.trim()) await keepBox(box);
        return flashTo(reply, conversationUrl(conversationId), 'card.d5.flash.notClean');
      }
      body.command = 'send';
      body.edit = cut;
    }

    // The design pass — the approval card's one Send posts what is in the box:
    // the draft's own words go as the draft (发送), anything else as the
    // owner's edit (改). The approval path below is the same either way. An
    // empty box sends nothing, and says so.
    if (body.command === 'send') {
      const text = body.edit ?? '';
      if (!text.trim()) return flashTo(reply, conversationUrl(conversationId), 'inbox.flash.empty');
      const drafted = UUID.test(body.draftId)
        ? await withTenantTx(deps.db, bid.value, (tx) => draftTextOf(tx, bid.value, body.draftId!)) : null;
      body.command = drafted !== null && sameWords(drafted, text) ? '发送' : '改';
      body.edit = text.trim();
    }

    // G10 — the question the reply route asks, asked here too. Approving said
    // "sent" when the gate was about to refuse it. Live, and this buyer cannot
    // be reached RIGHT NOW (his window is shut, or he is not on her pilot
    // list): the draft stays pending and she is told why — when he writes
    // again she approves it then. Not live at all: unchanged — an approval
    // before going live is her decision recorded, and she is told nothing went.
    const sends = body.command === '发送' || body.command === '改';
    // 0135 — the line that answers a stop, sent as written, is let past the stop it answers.
    const notice = body.command === '发送' && UUID.test(body.draftId)
      ? (await withTenantTx(deps.db, bid.value, (tx) => draftNotice(tx, bid.value, body.draftId!))) === 'opt_out' : false;
    const verdict = sends ? await ownerSendVerdict(bid.value, conversationId, { notice }) : 'ok';
    if (verdict === 'window_closed' || verdict === 'not_allowlisted' || verdict === 'opted_out') {
      // CC-24 — refused before it reached the draft service: the edit is kept on
      // the draft all the same, and the edit box opens with it.
      if (body.command === '改') {
        await withTenantTx(deps.db, bid.value, (tx) => keepDraftEdit(tx, bid.value, body.draftId!, body.edit ?? ''));
      }
      return flashTo(reply, conversationUrl(conversationId), `inbox.blocked.${verdict}` as MessageKey);
    }
    const notLive = !messagingEnabled || verdict === 'not_activated' || verdict === 'not_connected';

    // 改 carries the owner's text; other commands map straight to the parser.
    const rawReply = body.command === '改' ? `改：${body.edit ?? ''}` : (body.command ?? '');
    const r = await applyOwnerCommand(
      { db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound },
      { businessId: bid.value, draftId: body.draftId, rawReply, decidedBy: personOf(s).id, conversationId: ownConversation },
    );
    const key: MessageKey = (r.outcome === 'sent' || r.outcome === 'edited_sent') && notLive
      ? 'inbox.flash.sentNotLive'
      : `inbox.flash.${r.outcome}` as MessageKey;
    // Jury fix D10 (AGENT-26, AGENT-M14) — "Also save this as the answer": once the reply has gone (or been approved
    // before going live), the words that went become the taught answer to this customer's question, as Knowledge's
    // "Answers you gave" would keep them. The owner's alone; a question already decided is left as it is, and said so.
    if (body.teach === '1' && (r.outcome === 'sent' || r.outcome === 'edited_sent') && await mayNow(s, 'answers_given')) {
      const taught = await withTenantTx(deps.db, bid.value, async (tx) => {
        const q = (await sql<{ question: string | null; words: string | null }>`
          select t.input->>'text' as question, coalesce(d.sent_text, d.draft_text) as words
            from drafts d join turns t on t.message_id = d.turn_message_id
           where d.id = ${body.draftId!}::uuid and d.business_id = ${bid.value}::uuid`.execute(tx)).rows[0];
        if (!q?.question || !q.words) return 'invalid' as const;
        // PR 512 review — a conversation about one product teaches that product's answer, never every product's.
        return teachSuggestion(tx, bid.value, { question: q.question, label: q.question.trim().slice(0, 200), content: q.words, actor: personOf(s).id,
          productId: await aboutProduct(tx) });
      }).catch(() => 'invalid' as const);
      if (taught === 'taught' || taught === 'already') {
        return flashTo(reply, conversationUrl(conversationId), `card.d10.flash.${taught}${notLive ? 'NotLive' : ''}` as MessageKey);
      }
    }
    // Jury fix C8 (DESK-6) — sent or set aside from Today's queue: back to Today, where the next reply waits.
    const decided = r.outcome === 'sent' || r.outcome === 'edited_sent' || r.outcome === 'skipped';
    return flashTo(reply, body.next === 'today' && decided ? '/app' : conversationUrl(conversationId), key);
  });

  // ── M16.1 Human takeover: take over / owner reply / return to AI ───────────
  // Ownership moves through src/core/conversation/ownership; the owner reply
  // uses the ONE send path; nothing here is a second approval or send system.
  const takeoverFlash = (reply: FastifyReply, cid: string, outcome: string): FastifyReply => {
    const key: MessageKey = outcome === 'sent' && !messagingEnabled
      ? 'inbox.flash.sentNotLive'
      : `takeover.flash.${outcome}` as MessageKey;
    return flashTo(reply, conversationUrl(cid), key);
  };

  app.post('/app/inbox/:conversationId/takeover', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    // M47 — whoever is signed in takes it, by name.
    const r = await takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * 0080 — THE OWNER'S TAP ON AN ORDER a customer said yes to.
   *
   * Confirm: the order is created and only then is the customer told, through
   * the same outbound path as an approved draft — so the questions the draft
   * route asks are asked here too. A customer who cannot be reached right now
   * (their window is shut, or they are not on the pilot list) is not told a
   * confirmation that would be refused: the order keeps waiting and the owner
   * is told why. Not live at all: the order is recorded, and the owner is told
   * that nothing was sent.
   *
   * Step in: the proposal is set aside and the conversation is the owner's.
   * Neither is owner-only (core/conversation/people.ts: staff record orders).
   */
  app.post('/app/inbox/:conversationId/order/confirm', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    const proposalId = String((req.body as { proposalId?: string } | undefined)?.proposalId ?? '');
    if (!bid.ok || !proposalId) return reply.redirect(conversationUrl(cid));
    const verdict = await ownerSendVerdict(bid.value, cid);
    if (verdict === 'window_closed' || verdict === 'not_allowlisted' || verdict === 'opted_out') {
      return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    }
    const notLive = !messagingEnabled || verdict === 'not_activated' || verdict === 'not_connected';
    const r = await confirmOrderProposal(
      { db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound },
      // 2026-11-30 — confirming drafts the order's invoice: the books' stand-in customer is named in this reader's language.
      // Only on the tap of someone who may post in the books: they are closed to staff by the database's own policy.
      { businessId: bid.value, conversationId: cid, proposalId, decidedBy: personOf(s).id,
        ...(booksMay(personOf(s), 'post') ? { invoiceFor: t(localeOf(req), 'books.orderParty.name') } : {}) },
    );
    if (r.invoiceError !== undefined && deps.reportError) void deps.reportError(r.invoiceError, 'web', { route: 'POST /app/inbox/:conversationId/order/confirm (invoice draft)', businessId: s.businessId });
    // The conversation already holds an open order: said in words, naming it, with a door to it; the proposal waits.
    if (r.outcome === 'order_open' && r.orderId && r.orderReference) {
      // The door's label is a door's words, not a notice: it has no tone of its own (the notice's is a refusal).
      const door: FlashDoor = { href: `/app/orders/${r.orderId}`, key: 'order.openDoor', params: { number: r.orderReference } };
      return flashTo(reply, conversationUrl(cid), 'order.flash.order_open', { number: r.orderReference }, undefined, door);
    }
    const key: MessageKey = r.outcome === 'confirmed' && notLive
      ? 'order.flash.confirmedNotLive'
      : `order.flash.${r.outcome}` as MessageKey;
    // The invoice it drafted is said, with a door to it.
    if (r.invoiceId) {
      // The door's label is a door's words, not a notice: it has no tone of its own.
      const draft: FlashDoor = { href: `/app/books/invoices/${r.invoiceId}`, key: 'order.invoiceDoor' };
      return flashTo(reply, conversationUrl(cid), [{ key }, { key: 'order.flash.invoiceDrafted' }], undefined, undefined, draft);
    }
    return flashTo(reply, conversationUrl(cid), key);
  });

  /**
   * On PR 345 — "may be saying yes" → a prepared order (src/pipeline/maybeOrder.ts): the owner's judgment that it is a
   * yes, at the price this buyer was given (or the list's, said as such). Nothing is confirmed or sent: the order card
   * that follows has the Confirm. Not owner-only, like that card.
   */
  app.post('/app/inbox/:conversationId/maybe-yes/order', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect(conversationUrl(cid));
    const body = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await prepareOrderFromMaybe(deps.db, {
      businessId: bid.value, conversationId: cid, quantity: Number(body['quantity'] ?? ''),
      email: String(body['email'] ?? ''), by: personOf(s).id,
    });
    return flashTo(reply, conversationUrl(cid), `order.flash.prepare.${r.outcome}` as MessageKey);
  });

  app.post('/app/inbox/:conversationId/order/step-in', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    const proposalId = String((req.body as { proposalId?: string } | undefined)?.proposalId ?? '');
    if (!bid.ok || !proposalId) return reply.redirect(conversationUrl(cid));
    const r = await stepIntoOrder({ db: deps.db, now: () => new Date() },
      { businessId: bid.value, conversationId: cid, proposalId, decidedBy: personOf(s).id });
    return flashTo(reply, conversationUrl(cid), `order.flash.${r.outcome}` as MessageKey);
  });

  /**
   * 0052 — her answer about a message nobody could account for.
   *
   * Not owner-only, for the reason taking a conversation over is not: whoever
   * holds the thread is who can judge whether the buyer has it, and the name
   * goes on the decision either way. "Send it" produces an ordinary queued row,
   * so it meets the gate again like every other message; "leave it" closes it
   * as canceled, which is the honest record — this product never saw it leave.
   */
  const uncertainAction = (path: string, decision: 'send_again' | 'leave_it'): void => {
    app.post(path, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const id = (req.params as { outboundId: string }).outboundId;
      const r = await decideUncertainSend(deps.db, s.businessId, id, decision, personOf(s).name);
      const key: MessageKey = r.done
        ? (decision === 'send_again' ? 'unsure.flash.again' : 'unsure.flash.left')
        : 'unsure.flash.gone';
      // The worker is what sends; this only asks it to look again.
      if (r.done && decision === 'send_again' && r.conversationId) {
        await (deps.kickDrive ?? (async () => {}))(s.businessId, r.conversationId);
      }
      const where = r.conversationId ? conversationUrl(r.conversationId) : '/app/inbox';
      return flashTo(reply, where, key);
    });
  };
  uncertainAction('/app/outbound/:outboundId/send-again', 'send_again');
  uncertainAction('/app/outbound/:outboundId/leave', 'leave_it');

  // G12 — hand it to a named colleague. Not owner-only: passing work to the
  // person who can answer it IS the job (core/conversation/people.ts).
  app.post('/app/inbox/:conversationId/handto', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const to = String((req.body as { personId?: string } | undefined)?.personId ?? '');
    const r = await handTo({ db: deps.db, now: () => new Date() },
      { businessId: bid.value, conversationId: cid, actor: personOf(s).id, toPersonId: to });
    return r.outcome === 'handed'
      ? flashTo(reply, conversationUrl(cid), 'takeover.flash.handed', { name: r.toName ?? '' })
      : flashTo(reply, conversationUrl(cid), `takeover.flash.${r.outcome}` as MessageKey);
  });

  // A5.4 — hand this buyer to another assistant. Owner-only, by the rule the
  // team page follows: who answers a buyer is who is on the team.
  app.post('/app/inbox/:conversationId/assistant', async (req, reply) => {
    const cid = (req.params as { conversationId: string }).conversationId;
    const back = conversationUrl(cid);
    const s = await ownerOnly(req, reply, 'assign_assistant', back);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const to = String((req.body as { assistant?: string } | undefined)?.assistant ?? '');
    const r = await handToAssistant(deps.db,
      { businessId: bid.value, conversationId: cid, assistantId: to, actor: personOf(s).id });
    return r.outcome === 'changed' || r.outcome === 'same'
      ? flashTo(reply, back, `conv.assistant.flash.${r.outcome}` as MessageKey, { who: assistantJob(localeOf(req), r) })
      : flashTo(reply, back, 'people.flash.failed');
  });

  app.post('/app/inbox/:conversationId/reply', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const body = (req.body ?? {}) as { text?: string; takeover?: unknown; handback?: unknown };
    const text = String(body.text ?? '');
    // M20.4 (F-09) — the M21 rehearsal accepted a reply after the owner had
    // stopped messaging and told her "等着发出去" (waiting to send). The gate
    // then correctly canceled it and nothing said so. Ask the SAME facts the
    // gate reads before accepting, so the answer she gets is the true one.
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') {
      // CC-24 — refused before it was queued: the reply waits in the box.
      await withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, text));
      return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    }
    // Jury fix C5 (DESK-2) — the box under the assistant's bar, or on a conversation that waits for a person, takes it
    // over as it sends: only once the send window said yes, and only with words to send. Already held, nothing changes.
    if (body.takeover === '1' && text.trim() !== '') {
      const taken = await takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
      if (taken.outcome !== 'taken_over' && taken.outcome !== 'invalid_state') {
        await withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, text));
        return takeoverFlash(reply, cid, taken.outcome);
      }
    }
    const r = await ownerReply(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, text, actor: personOf(s).id },
    );
    await withTenantTx(deps.db, bid.value, (tx) => (r.outcome === 'sent'
      ? clearUnsentReply(tx, bid.value, cid)
      : keepUnsentReply(tx, bid.value, cid, text)));
    // Jury fix C5 — "Hand back after this reply": once the reply is queued, the conversation goes back to the assistant.
    // A refusal (the assistant is stopped, the allowance is used…) says why it stays, in its own words.
    if (r.outcome === 'sent' && body.handback === '1') {
      const back = await resumeAi({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
      if (back.outcome !== 'resumed') return takeoverFlash(reply, cid, back.outcome);
      if (!reopening && messagingEnabled) return flashTo(reply, conversationUrl(cid), 'takeover.flash.sentBack');
    }
    // WA-S — it goes as the reopening template; her words come back to the box.
    if (r.outcome === 'sent' && reopening) return flashTo(reply, conversationUrl(cid), 'inbox.flash.reopening');
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * S1 (Phase 5, item 18) — A SAVED REPLY PUT IN THE BOX. The reply form's second button: what is typed comes with it,
   * and the saved words (the buyer's language where the reply has them) go after it, kept in the box as CC-24 keeps a
   * reply (`owner_unsent_reply`). NOTHING IS SENT: the person reads, edits and sends with the box's own button, by the
   * one way an owner's reply goes — the send window, the allowlist, a stop, a frozen workspace all apply there.
   */
  app.post('/app/inbox/:conversationId/saved-reply', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const body = (req.body ?? {}) as { text?: unknown; saved?: unknown };
    const typed = typeof body.text === 'string' ? body.text.slice(0, 4000) : '';
    const done = await withTenantTx(deps.db, bid.value, async (tx) => {
      const saved = await savedReplyOf(tx, bid.value, typeof body.saved === 'string' ? body.saved : '');
      if (!saved || saved.archived) return false;
      const words = savedReplyFor(saved.texts, await buyerLanguageOf(tx, bid.value, cid), localeOf(req));
      if (!words) return false;
      const there = (await sql<{ n: number }>`select count(*)::int as n from conversations where business_id = ${bid.value}::uuid and id = ${cid}::uuid`.execute(tx)).rows[0]!.n > 0;
      if (!there) return false;
      await keepUnsentReply(tx, bid.value, cid, boxWithSaved(typed, words.text));
      return true;
    });
    return flashTo(reply, conversationUrl(cid), done ? 'savedReplies.flash.inserted' : 'savedReplies.flash.notInserted');
  });

  /**
   * Block 3 PR 4 — "SUGGEST A REPLY": the reply form's second button, or the Copilot panel's tap (JSON). The words the
   * assistant would write now, every guard on them, go in the box after what was typed, kept as CC-24 keeps a reply —
   * or, for the panel, come back as JSON with nothing written. NOTHING IS SENT: the person reads, changes and sends with
   * the box's own button, by the one way an owner's reply goes (src/pipeline/suggestReply.ts). Owner and staff.
   */
  app.post('/app/conversations/:conversationId/copilot/suggest', async (req, reply) => {
    const asJson = String(req.headers.accept ?? '').includes('application/json');
    const json = (code: number, body: unknown) => reply.code(code).header('cache-control', 'no-store').send(body);
    const s = sessionOf(req);
    if (!s || personOf(s).kind === 'accountant') return asJson ? json(401, { ok: false, reason: 'not_signed_in' }) : reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return asJson ? json(404, { ok: false, reason: 'not_found' }) : reply.redirect('/app/inbox');
    const r: Suggestion = deps.suggestReply ? await deps.suggestReply(s.businessId, cid) : { ok: false, reason: 'unavailable' };
    if (asJson) return r.ok ? json(200, { ok: true, text: r.text }) : json(r.reason === 'not_found' ? 404 : 409, { ok: false, reason: r.reason });
    if (!r.ok) return r.reason === 'not_found' ? reply.redirect('/app/inbox') : flashTo(reply, conversationUrl(cid), `copilot.flash.notSuggested.${r.reason}` as MessageKey);
    const typed = typeof (req.body as { text?: unknown } | undefined)?.text === 'string' ? String((req.body as { text: string }).text).slice(0, 4000) : '';
    await withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, boxWithSaved(typed, r.text)));
    return flashTo(reply, conversationUrl(cid), 'copilot.flash.suggested');
  });

  /**
   * H4 (jury fix, DESK-7) — THE REPLY BOX'S TOOLS: the words typed made warmer, shorter or more formal, put into the
   * customer's language, or written out from a few words. Copilot's work, held to Copilot's allowance and on its ledger.
   * The new words go back in the box (kept as CC-24 keeps a reply) only if they carry exactly the figures, currencies and
   * links typed (src/advisor/rewrite.ts); otherwise the box keeps what was typed. NOTHING IS SENT. Owner and staff.
   */
  app.post('/app/conversations/:conversationId/copilot/rewrite', async (req, reply) => {
    const s = sessionOf(req);
    if (!s || personOf(s).kind === 'accountant') return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const body = req.body as { text?: unknown; action?: unknown } | undefined;
    const typed = typeof body?.text === 'string' ? body.text.slice(0, 4000) : '';
    const action = REWRITE_ACTIONS.find((a) => a === body?.action) ?? null;
    const back = conversationUrl(cid);
    const there = await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ n: number }>`
      select count(*)::int as n from conversations where id = ${cid}::uuid and business_id = ${bid.value}::uuid`.execute(tx)).rows[0]!.n > 0);
    if (!there) return reply.redirect('/app/inbox');
    const keep = (text: string) => withTenantTx(deps.db, bid.value, (tx) => keepUnsentReply(tx, bid.value, cid, text));
    if (!typed.trim() || !action) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.empty'); }
    if (!deps.replyRewriter) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.failed'); }
    const read = await withTenantTx(deps.db, bid.value, async (tx) => ({
      used: (await copilotAllowanceOf(tx)).used,
      said: (await sql<{ text: string | null }>`select coalesce(transcription, text_content) as text from messages
        where conversation_id = ${cid}::uuid and direction = 'inbound' order by sent_at desc, id desc limit 5`.execute(tx)).rows
        .map((r) => (r.text ?? '').trim()).filter(Boolean),
      // The language an earlier analysis recorded for this customer: Latin script is read only with it (rule 65).
      known: (await sql<{ l: string | null }>`select cl.preferred_language as l from conversations c join clients cl on cl.id = c.client_id
        where c.id = ${cid}::uuid`.execute(tx)).rows[0]?.l ?? null,
    }));
    if (read.used) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.allowance'); }
    let language: string | null = null;
    if (action === 'translate') {
      const code = gateLanguage(read.said, read.known);
      language = /^[a-z]{2,3}$/.test(code) && code !== 'und' ? new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? null : null;
      if (!language) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.language'); }
    }
    const done = await deps.replyRewriter.rewrite({ text: typed, action, language, customerWrote: read.said[0] ?? null }).catch(() => null);
    if (done) await recordSpendAlone(deps.db, s.businessId, { llmCalls: 1, ...done.usage }, { turn: false, copilot: true });
    if (!done) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.failed'); }
    if (!checkRewrite(typed, done.text, action).ok) { await keep(typed); return flashTo(reply, back, 'copilot.flash.rewrite.refused'); }
    await keep(done.text.slice(0, 4000));
    return flashTo(reply, back, 'copilot.flash.rewrite.done');
  });

  /**
   * S2 (Phase 5, item 19; 0196) — LABELS ON BUYERS, put on and taken off from the buyer's panel, kept on their own page
   * (renamed, archived, in use again). Owner and staff; the accountant never reaches a page outside the books, and the
   * database refuses them these rows. Back to the conversation the panel was beside.
   */
  const labelBack = (req: FastifyRequest): string => {
    const body = req.body as { back?: unknown; record?: unknown } | undefined;
    const b = body?.back;
    // The owner, 2026-11-29: labels are put on from the customer's own page now, and the form comes back to that page with
    // the way back it had (the conversation it was opened from, the list's filters). The customer is the URL's, never the body's.
    if (body?.record !== undefined) {
      const id = (req.params as { clientId?: string }).clientId ?? '';
      if (!UUID.test(id)) return '/app/inbox';
      const f = req.body as { opened?: unknown; conversation?: unknown; from?: unknown };
      const q = new URLSearchParams();
      if (typeof f.opened === 'string' && UUID.test(f.opened)) q.set('opened', f.opened);
      if (typeof f.conversation === 'string' && UUID.test(f.conversation)) q.set('conversation', f.conversation);
      if (typeof f.from === 'string') q.set('from', customerReturnHref(f.from));
      return `/app/customers/${encodeURIComponent(id)}${q.size ? `?${q}` : ''}#labels`;
    }
    return typeof b === 'string' && UUID.test(b) ? `${conversationUrl(b).replace(/#.*$/, '')}#labels` : '/app/inbox';
  };
  app.post('/app/buyers/:clientId/labels', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/inbox');
    const locale = localeOf(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => putLabel(tx, bid.value, (req.params as { clientId: string }).clientId,
      (req.body as { name?: unknown } | undefined)?.name, personOf(s).id));
    if (out.kind === 'refused') return flashTo(reply, labelBack(req), 'labels.flash.refused', { why: t(locale, `labels.refused.${out.reason}` as MessageKey) });
    return flashTo(reply, labelBack(req), out.kind === 'put' ? 'labels.flash.put' : 'labels.flash.already', { name: out.name });
  });
  app.post('/app/buyers/:clientId/labels/:labelId/off', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/inbox');
    const { clientId, labelId } = req.params as { clientId: string; labelId: string };
    const done = await withTenantTx(deps.db, bid.value, (tx) => takeOffLabel(tx, bid.value, clientId, labelId, personOf(s).id));
    return flashTo(reply, labelBack(req), done ? 'labels.flash.off' : 'labels.flash.notOn');
  });
  /**
   * S6 (Phase 5, item 20; 0202) — HOW DID WE DO? The page under Buyers; the switch is the owner's: it lets the assistant
   * write to buyers on its own, which is going live (rule 11).
   */
  app.get('/app/customers/feedback', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const now = new Date();
    const [facts, answers] = await withTenantTx(deps.db, bid.value, async (tx) => [await surveyFacts(tx, bid.value, now), await latestSurveyAnswers(tx, bid.value)] as const);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'surveys.title'), active: 'customers',
      bodyHtml: customerArea(`${flashBanner(takeFlash(req, reply))}${renderSurveys(locale, facts, answers, personOf(s), now)}`, locale, 'feedback') }));
  });
  // Rule 203 — the questions' switches, in Settings.
  app.get(FEEDBACK_SETTINGS_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    if (personOf(s).kind === 'accountant') return reply.redirect('/app/settings');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app');
    const facts = await withTenantTx(deps.db, bid.value, (tx) => surveyFacts(tx, bid.value, new Date()));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'settings.feedback.title'), active: 'settings',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderSurveySettings(locale, facts, personOf(s))}` }));
  });
  app.post('/app/surveys', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', FEEDBACK_SETTINGS_PAGE); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect(FEEDBACK_SETTINGS_PAGE);
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    await withTenantTx(deps.db, bid.value, (tx) => setSurveysOn(tx, bid.value, on));
    return flashTo(reply, FEEDBACK_SETTINGS_PAGE, on ? 'surveys.flash.on' : 'surveys.flash.off');
  });
  // Jury fix K4 (0260) — the after-close switch: the owner's, like the order's (rule 11).
  app.post('/app/surveys/after-close', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', FEEDBACK_SETTINGS_PAGE); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect(FEEDBACK_SETTINGS_PAGE);
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    await withTenantTx(deps.db, bid.value, (tx) => setSurveysAfterClose(tx, bid.value, on));
    return flashTo(reply, FEEDBACK_SETTINGS_PAGE, on ? 'surveys.flash.closedOn' : 'surveys.flash.closedOff');
  });
  app.get('/app/customers/labels', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listLabels(tx, bid.value, { archived: true }));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'labels.pageTitle'), active: 'customers',
      bodyHtml: customerArea(`${flashBanner(takeFlash(req, reply))}${renderLabels(locale, rows)}`, locale, 'labels') }));
  });
  app.post('/app/labels/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const out = await withTenantTx(deps.db, bid.value, (tx) => renameLabel(tx, bid.value, (req.params as { id: string }).id,
      (req.body as { name?: unknown } | undefined)?.name));
    if (out.kind === 'refused' && out.reason === 'not_found') return reply.callNotFound();
    return out.kind === 'renamed' ? flashTo(reply, '/app/labels', 'labels.flash.renamed')
      : flashTo(reply, '/app/labels', 'labels.flash.refused', { why: t(localeOf(req), `labels.refused.${out.reason}` as MessageKey) });
  });
  for (const [path, archived] of [['archive', true], ['restore', false]] as const) {
    app.post(`/app/labels/:id/${path}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
      const done = await withTenantTx(deps.db, bid.value, (tx) => setLabelArchived(tx, bid.value, (req.params as { id: string }).id, personOf(s).id, archived));
      return flashTo(reply, '/app/labels', done ? (archived ? 'labels.flash.archived' : 'labels.flash.restored') : 'labels.flash.notRestored');
    });
  }

  /**
   * S1 — THE SAVED REPLIES, kept by whoever answers buyers (owner and staff; the accountant never reaches a page
   * outside the books, and the database refuses them these rows, 0195).
   */
  const savedForm = (req: FastifyRequest) => {
    const f = (req.body ?? {}) as Record<string, unknown>;
    const text = (k: string) => (typeof f[k] === 'string' ? (f[k] as string).slice(0, 4000) : '');
    return { title: text('title').slice(0, 200), texts: savedReplyTexts(Object.fromEntries(SAVED_REPLY_LANGUAGES.map((l) => [l, text(`text_${l}`)]))) };
  };
  const savedWhy = (locale: Locale, reason: string) => t(locale, `savedReplies.refused.${reason}` as MessageKey);
  app.get('/app/inbox/replies', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listSavedReplies(tx, bid.value, { archived: true }));
    const query = req.query as { q?: unknown; new?: unknown };
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'savedReplies.title'), active: 'inbox',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderSavedReplies(locale, rows, { query: typeof query.q === 'string' ? query.q : '', create: query.new === '1' })}` }));
  });
  app.post('/app/replies', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const f = savedForm(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => addSavedReply(tx, bid.value, personOf(s).id, f.title, f.texts));
    return out.kind === 'added' ? flashTo(reply, '/app/replies', 'savedReplies.flash.added')
      : flashTo(reply, '/app/replies?new=1#new-reply', 'savedReplies.flash.refused', { why: savedWhy(localeOf(req), out.reason) });
  });
  app.get('/app/inbox/replies/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const locale = localeOf(req);
    const row = await withTenantTx(deps.db, bid.value, (tx) => savedReplyOf(tx, bid.value, (req.params as { id: string }).id));
    if (!row) return reply.callNotFound();
    return reply.type('text/html; charset=utf-8').send(page(req, { title: row.title, active: 'inbox',
      bodyHtml: `${flashBanner(takeFlash(req, reply))}${renderSavedReply(locale, row)}` }));
  });
  app.post('/app/replies/:id', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
    const id = (req.params as { id: string }).id;
    const f = savedForm(req);
    const out = await withTenantTx(deps.db, bid.value, (tx) => updateSavedReply(tx, bid.value, id, personOf(s).id, f.title, f.texts));
    if (out.kind === 'refused' && out.reason === 'not_found') return reply.callNotFound();
    return out.kind === 'saved' ? flashTo(reply, `/app/replies/${id}`, 'savedReplies.flash.saved')
      : flashTo(reply, `/app/replies/${id}`, 'savedReplies.flash.refused', { why: savedWhy(localeOf(req), out.reason) });
  });
  for (const [path, archived] of [['archive', true], ['restore', false]] as const) {
    app.post(`/app/replies/:id/${path}`, async (req, reply) => {
      const s = sessionOf(req); if (!s) return reply.redirect('/login');
      const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.callNotFound();
      const id = (req.params as { id: string }).id;
      const done = await withTenantTx(deps.db, bid.value, (tx) => setSavedReplyArchived(tx, bid.value, id, personOf(s).id, archived));
      return flashTo(reply, `/app/replies/${id}`, done ? (archived ? 'savedReplies.flash.archived' : 'savedReplies.flash.restored') : 'savedReplies.flash.notRestored');
    });
  }
  app.post('/app/inbox/:conversationId/invoice/send', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    if (!booksMay(personOf(s), 'post')) return flashTo(reply, conversationUrl(cid), 'invoice.flash.ownerOnly');
    const invoiceId = String((req.body as { invoice?: string } | undefined)?.invoice ?? '');
    // Only an invoice whose order is THIS conversation's goes from this page.
    if (!UUID.test(invoiceId) || (await invoiceConversation(deps.db, bid.value, invoiceId)) !== cid) return flashTo(reply, conversationUrl(cid), 'invoice.flash.not_found');
    return flashTo(reply, conversationUrl(cid), await sendInvoiceFrom(bid.value, invoiceId, personOf(s).id));
  });

  /**
   * Phase 2d (0152) — the owner sends a product's photo in the conversation they hold: the same checks as their
   * words (`ownerSendWindow`), and inside WhatsApp's 24 hours only — the reopening template carries no picture.
   */
  app.post('/app/inbox/:conversationId/photo', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const productId = String((req.body as { product?: string } | undefined)?.product ?? '');
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    if (reopening) return flashTo(reply, conversationUrl(cid), 'photo.flash.window');
    const r = await ownerPhoto(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, productId, actor: personOf(s).id, publicBaseUrl: deps.publicBaseUrl },
    );
    if (r.outcome === 'sent') return flashTo(reply, conversationUrl(cid), messagingEnabled ? 'photo.flash.sent' : 'inbox.flash.sentNotLive');
    if (r.outcome === 'no_photo' || r.outcome === 'no_address' || r.outcome === 'photo_unsupported') {
      return flashTo(reply, conversationUrl(cid), `photo.flash.${r.outcome}` as MessageKey);
    }
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * 0247 — the person holding the conversation sends a file of their own (`/attach`: a picture, a PDF) or a voice
   * message they recorded (`/voice`): the same checks as their words (`ownerSendWindow`), and inside WhatsApp's 24
   * hours only — the reopening template carries no file. One file, read whole; what it is comes from its own bytes.
   */
  const sendOwnFile = (as: 'file' | 'voice') => async (req: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const back = conversationUrl(cid);
    let bytes: Buffer | null = null;
    let filename: string | null = null;
    try {
      for await (const part of req.parts({ limits: { files: 1, parts: 2 } })) {
        if (part.type === 'file') {
          const got = await part.toBuffer();
          if (part.fieldname === 'file') { bytes = got; filename = part.filename ?? null; }
        }
      }
    } catch (err) {
      const code = (err as { code?: unknown } | null)?.code;
      return flashTo(reply, back, code === 'FST_REQ_FILE_TOO_LARGE' ? 'attach.flash.too_large' : 'attach.flash.failed');
    }
    if (!bytes || bytes.length === 0) return flashTo(reply, back, 'attach.flash.empty');
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') return flashTo(reply, back, `inbox.blocked.${verdict}` as MessageKey);
    if (reopening) return flashTo(reply, back, 'attach.flash.window');
    const r = await ownerFile(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, bytes, filename, as, actor: personOf(s).id, publicBaseUrl: deps.publicBaseUrl },
    );
    if (r.outcome === 'sent') return flashTo(reply, back, !messagingEnabled ? 'inbox.flash.sentNotLive' : as === 'voice' ? 'attach.flash.voiceSent' : 'attach.flash.sent');
    if (r.outcome === 'empty' || r.outcome === 'too_large' || r.outcome === 'not_a_file' || r.outcome === 'not_a_voice' || r.outcome === 'voice_format'
      || r.outcome === 'file_unsupported' || r.outcome === 'no_address') {
      return flashTo(reply, back, `attach.flash.${r.outcome}` as MessageKey);
    }
    return takeoverFlash(reply, cid, r.outcome);
  };
  app.post('/app/inbox/:conversationId/attach', sendOwnFile('file'));
  app.post('/app/inbox/:conversationId/voice', sendOwnFile('voice'));

  /**
   * Part B (5.3) — the OWNER sends one product of their linked WhatsApp catalogue as a product card: the same checks
   * as their words (`ownerSendWindow`), inside the customer's 24 hours only — the reopening template carries no card.
   * Through the one writer; the worker checks the item again before anything leaves.
   */
  app.post('/app/inbox/:conversationId/product-card', async (req, reply) => {
    const cid = (req.params as { conversationId: string }).conversationId;
    const s = await ownerOnly(req, reply, 'price_rules', UUID.test(cid) ? conversationUrl(cid) : '/app/inbox');
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(cid)) return reply.redirect('/app/inbox');
    const productId = String((req.body as { product?: string } | undefined)?.product ?? '');
    const { verdict, reopening } = await ownerSendWindow(bid.value, cid);
    if (verdict !== 'ok') return flashTo(reply, conversationUrl(cid), `inbox.blocked.${verdict}` as MessageKey);
    if (reopening) return flashTo(reply, conversationUrl(cid), 'card.flash.window');
    const r = await ownerProductCard(
      { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
      { businessId: bid.value, conversationId: cid, productId, actor: personOf(s).id },
    );
    if (r.outcome === 'sent') return flashTo(reply, conversationUrl(cid), messagingEnabled ? 'card.flash.sent' : 'inbox.flash.sentNotLive');
    if (r.outcome === 'not_sendable' || r.outcome === 'card_unsupported') return flashTo(reply, conversationUrl(cid), `card.flash.${r.outcome}` as MessageKey);
    return takeoverFlash(reply, cid, r.outcome);
  });

  /**
   * M34 — the owner corrects what was heard.
   *
   * ARCHIVE, NEVER ERASE. `transcription` keeps the machine's original reading
   * untouched; `text_content` takes the owner's words, so everything downstream
   * (the timeline, a future turn, an export) reads what she said was said. The
   * audit row carries both, so a correction reads as a correction rather than
   * as a message that was always that way.
   *
   * NOT A SECOND TRANSCRIBER. This writes down a human's testimony about what a
   * human said; it makes no claim of its own and re-runs nothing.
   */
  /**
   * G13 — PLAY THE NOTE. Session-gated (staff too: whoever holds the
   * conversation needs to hear it), tenant-scoped, and streamed rather than
   * stored: the bytes are fetched from the provider at the moment she presses
   * play, with her own channel credential, and never written down here.
   */
  app.get('/app/inbox/:conversationId/voice/:messageId', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const { conversationId: cid, messageId } = req.params as { conversationId: string; messageId: string };
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const expired = () => reply.code(404).type('text/html; charset=utf-8')
      .header('cache-control', 'no-store')
      .send(page(req, {
        title: t(localeOf(req), 'nav.inbox'), active: 'inbox',
        bodyHtml: `<div class="block"><p class="muted">${esc(t(localeOf(req), 'voice.expired'))}</p>`
          + `${back(conversationUrl(cid), t(localeOf(req), 'inbox.detail.back'))}</div>`,
      }));

    // The id comes from the ROW, never from the URL: a media id in a query
    // string would let anyone signed in fetch any file the token names.
    const media = await withTenantTx(deps.db, bid.value, (tx) => sql<{ media: string | null }>`
      select provider_media_id as media from messages
       where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
         and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
       limit 1
    `.execute(tx).then((r) => r.rows[0]?.media ?? null));
    const audioFetcher = (deps.audioFor ? await deps.audioFor(s.businessId).catch(() => undefined) : undefined) ?? deps.audio;
    if (!media || !audioFetcher) return expired();

    const got = await audioFetcher(media);
    if (!got.ok) return expired();
    return reply
      .header('content-type', got.mediaType)
      .header('cache-control', 'private, no-store')
      .header('content-disposition', 'inline')
      .send(Buffer.from(got.base64, 'base64'));
  });

  /**
   * G13 — ANSWER WHAT SHE TYPED. Her words go through the ordinary turn in the
   * worker (the models live there), so nothing here skips a guard or a rule.
   */
  app.post('/app/inbox/:conversationId/answer-now', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const messageId = String((req.body as { messageId?: string } | undefined)?.messageId ?? '');
    const bid = parseBusinessId(s.businessId);
    const back0 = conversationUrl(cid);
    if (!bid.ok || !messageId || !deps.kickAnswer) return reply.redirect(back0);

    const said = await withTenantTx(deps.db, bid.value, (tx) => sql<{ text: string | null }>`
      select text_content as text from messages
       where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
         and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
       limit 1
    `.execute(tx).then((r) => r.rows[0]?.text ?? null));
    if (!said || !said.trim()) return reply.redirect(back0);

    /**
     * A note she could not hear put a PERSON in charge of this conversation
     * (G2c), and a person in charge is the one rule that keeps the employee
     * quiet. Asking for an answer is handing it back to her — the existing
     * `resumeAi`, which also soft-resolves the signal that flagged it, so the
     * turn does not immediately hand it over again. Already hers to answer?
     * `resumeAi` says invalid_state and nothing changes.
     */
    const handedBack = await resumeAi({ db: deps.db, now: () => new Date() },
      { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
    // 0070 — stopped: nothing asks the assistant for an answer, and the
    // conversation stays with its person, on "Needs you".
    if (handedBack.outcome === 'assistant_stopped' || handedBack.outcome === 'assistant_silenced' || handedBack.outcome === 'allowance_used' || handedBack.outcome === 'billing_lapsed' || handedBack.outcome === 'billing_trial_over') {
      return flashTo(reply, back0, `takeover.flash.${handedBack.outcome}`);
    }
    await deps.kickAnswer(s.businessId, cid, `${messageId}:answer`, said);
    return flashTo(reply, `${back0}`, 'voice.flash.answering');
  });

  app.post('/app/inbox/:conversationId/heard', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const body = req.body as { messageId?: string; heard?: string } | undefined;
    const messageId = String(body?.messageId ?? '');
    const heard = String(body?.heard ?? '').trim();
    const back = conversationUrl(cid);
    if (!messageId || !heard) return reply.redirect(back);

    const corrected = await withTenantTx(deps.db, bid.value, async (tx) => {
      // G2a — ONLY A BUYER'S VOICE NOTE. This route used to accept any message
      // id in the conversation, so a crafted post could rewrite her own reply or
      // a typed buyer message and relabel it as something the buyer SAID.
      //
      // The ORIGINAL is whatever `transcription` already holds — set on first
      // correction, left alone on every later one, so the machine's reading
      // survives however many times the owner refines her own.
      const before = (await sql<{ text_content: string | null; transcription: string | null }>`
        select text_content, transcription from messages
         where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
           and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
         limit 1
      `.execute(tx)).rows[0];
      if (!before) return false;
      // An UNHEARD note has no machine reading at all. Recording that reading as
      // the empty string — rather than leaving it null — is what lets the page
      // label her words "Corrected by you" instead of "Heard as": null would
      // claim the machine heard exactly what she typed.
      await sql`
        update messages
           set text_content = ${heard},
               transcription = coalesce(transcription, ${before.text_content ?? ''}),
               input_type = 'voice_transcribed'
         where id = ${messageId}::uuid and conversation_id = ${cid}::uuid
           and direction = 'inbound' and input_type in ('voice', 'voice_transcribed')
      `.execute(tx);
      // `channel_audit` has `channel_id` (nullable) and a NOT NULL `actor`
      // (migration 0011). The insert that named a `channel` column failed on
      // every call and rolled the correction back with it.
      await sql`
        insert into channel_audit (business_id, action, actor, detail)
        values (${bid.value}, 'transcript_corrected', ${personOf(s).id},
                ${JSON.stringify({
                  conversationId: cid, messageId,
                  before: before.transcription ?? before.text_content ?? '', after: heard,
                })}::jsonb)
      `.execute(tx);
      return true;
    });
    if (!corrected) return reply.redirect(back);
    return flashTo(reply, `${back}`, 'voice.flash.corrected');
  });

  app.post('/app/inbox/:conversationId/resume', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const cid = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const r = await resumeAi({ db: deps.db, now: () => new Date() }, { businessId: bid.value, conversationId: cid, actor: personOf(s).id });
    return takeoverFlash(reply, cid, r.outcome);
  });
}
