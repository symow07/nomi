import { ASSISTANT_PAGE_NOW } from './settingsNavigation.js';
import { renderAskBox, renderTopicsPage, isTopic, TOPIC_STEP, ASK_PATH, TOPICS_PATH } from './askAsCustomer.js';
import { renderKnowsPage, knowsView, KNOWS_PATH } from './knowHowPage.js';
import { readVault, readLearned, learnedFilter } from '../../db/knowHow.js';
import { askedQuestion, QUESTION_MAX, type AskAnswer } from '../../pipeline/askAsCustomer.js';
import type { FirstLookResult } from '../../pipeline/firstLook.js';
import { renderFirstLook, LOOK_PATH, LOOK_VERDICT_PATH, VERDICTS, type Verdict } from './firstLook.js';
import { recordVerdicts, verdictCounts, type VerdictRow } from '../../db/firstLook.js';
import {registerPaymentRoutes} from './paymentRoutes.js';
import { readKnowledgeProductsPage,readKnowledgeFactsPage,readKnowledgeReadingsPage } from '../../db/assistantKnowledge.js';
import { renderAssistantKnowledge,knowledgeView,knowledgeOpen } from './assistantKnowledge.js';
import { loadStarter, renderStarterPack } from './starterPack.js';
import { assistantReturnHref } from './assistantNavigation.js';
import { listProcedures, addProcedure, archiveProcedure } from '../../db/procedures.js';
import { listChecks, checkById, caseTexts, decideCheck } from '../../db/cases.js';
import { renderChecksPage, renderCheckPage } from './cases.js';
import { touchWords } from '../../core/owner/cases.js';
import { applyChange, stagedChangeOf } from '../../pipeline/caseChecks.js';
import { renderProceduresPage, exampleOf } from './procedures.js';
import { renderShopifyOrdersPage, SHOPIFY_ORDERS_PAGE, type ShopifyConnectRefusal } from './shopifyOrders.js';
import { readShopifyForm } from '../../core/onboard/shopifyGraphql.js';
import { readStoreGrant } from '../../net/shopifyOrders.js';
import {
  disconnectShopify, liveShopifyConnection, recentOrderLookups, saveShopifyConnection, sealShopifyCredential, setAnswerOrders,
} from '../../db/shopifyConnections.js';
import { validateProcedure } from '../../core/owner/procedures.js';
import { type Decimal } from '../../core/types/decimal.js';
import { loadReady, renderReady } from './ready.js';
import { workspaceCurrency } from '../../db/currency.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { withTenantTx } from '../../db/client.js';
import {
  liveAnswer,
  conversationMark,
  practiceWatch,
  assistantWorking,
} from './live.js';
import { practiceMediaKind } from '../../db/practiceMedia.js';
import {
  renderProductMissing,
} from './products.js';
import {
  importedProducts,
  askAboutThree,
  renderAskedQuestions,
} from './importFlow.js';
import { shopifyTransport } from '../../net/shopifyAdmin.js';
import { publicFetcher } from '../../net/publicFetch.js';
import { mayDo, booksMay } from '../../core/conversation/people.js';
import { recordSpendAlone } from '../../db/usage.js';
import {
  saveIdentifiers,
  saveBusinessProfile,
  saveZone,
  saveCurrency,
  removeForbidden,
  restoreForbidden,
  saveSamplePolicy,
  saveSampleAddress,
  markSampleHandled,
  PROFILE_DETAILS_PAGE,
  HOURS_PAGE,
  SELLING_PAGE,
} from './settings.js';
import { BUSINESS_SCREEN_PATH } from './factory.js';
import { draftTextOf, sameWords } from '../../db/ownerWords.js';
import {
  loadProductKnowledge,
  renderProductKnowledge,
  renderKnowledgeRefusal,
  teachKnowledge,
  correctKnowledge,
  archiveKnowledge,
  restoreKnowledge,
  setCertification,
  type KnowledgeFlash,
} from './knowledge.js';
import { loadKnowledgeOps, loadUsageFacts, renderKnowledgeOps, renderKnowledgePeriod, parseRange as parseKnowledgeRange } from './knowledge-insights.js';
import {
  loadPracticeView, renderSandbox, sayInPractice, sayMediaInPractice, parseTotal,
  renderPracticeChecklist, practiceUrl, tryItemsFor, trySays, packSays,
} from './sandbox.js';
import { practiceCopyOf, refreshPractice, activePracticeConversation, startPracticeOver, setPractice, practiceSettings, PRACTICE_DAILY_LIMIT, practiceLinesToday, practiceProductName, practicePackOf, askedOnCopy } from '../../db/practice.js';
import { packFor, isPackCase } from '../../core/owner/practicePack.js';
import { observeChecklist, settleTotals } from '../../db/practiceChecklist.js';
import { loadReadiness } from '../../db/readiness.js';
import { SCENARIOS } from '../../trust/scenarios.js';
import { applyOwnerCommand } from '../../pipeline/approve.js';
import { confirmOrderProposal, stepIntoOrder } from '../../pipeline/orderProposal.js';
import { takeOver, resumeAi } from '../../conversations/takeover.js';
import { ownerReply } from '../../outbound/ownerReply.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { clashWith } from '../../core/owner/siteClash.js';
import { taughtFacts } from '../../db/siteReading.js';
import { discoverSite, readSitePages, readDocument, renderIntakeForms, renderSitePages, SITE_PAGES_AT_MOST, type DocumentRefusal } from './knowledgeIntake.js';
import { startPageFacts, loadProposal, confirmPageFacts, renderPageFactsForm, renderProposal, renderReread, rereadCharge, rereadPageFacts, sourceLabel, isPasted, type PageFactsKept, type PageFactsRefusal } from './pageFacts.js';
import {
  esc,
  missingPage,
} from './layout.js';
import { saidFlash, liveRegion } from './flash.js';
import { answerSuggestions, dismissSuggestion, teachSuggestion } from '../../db/answerSuggestions.js';
import { renderAnswerSuggestions } from './answerSuggestions.js';
import { TAUGHT_KNOWN_MIN_RELEVANCE } from '../../pipeline/turn.js';
import { parseCookies, type OwnerSession } from './session.js';
import { type Locale, SERVED_LANGUAGES } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, assistantName } from './say.js';
import {
  COOKIE,
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerKnowledgeRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    CHECKS,
    UUID,
    WORDS,
    authed,
    bidOf,
    checkFirst,
    facts,
    flashTo,
    keptFrom,
    localeOf,
    mayNow,
    movedPage,
    ownerOnly,
    ownerSendWindow,
    page,
    personOf,
    productWordsOf,
    profileBody,
    sellingBody,
    sentBack,
    sessionOf,
    takeFlash,
  } = kit;

    app.post('/app/settings/samples', async (req, reply) => {
    // Phase 4 — what a sample costs is a price. Recording an address or
    // marking one sent (below) stays the job of whoever handles it.
    const s = await ownerOnly(req, reply, 'price_rules', '/app/settings/samples');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await saveSamplePolicy(deps.db, s.businessId, {
      price: b['price'] ?? null, credited: b['credited'] === 'on', now: new Date(),
    });
    const kept = keptFrom(locale, `samples.flash.${r.code}`, b);
    if (kept) return sentBack(req, reply, 'settings', await sellingBody(s, locale, null, kept));
    return flashTo(reply, `${SELLING_PAGE}#samples`, `samples.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/samples/:id/address', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const address = String((req.body as { address?: string } | undefined)?.address ?? '');
    const r = await saveSampleAddress(deps.db, s.businessId, (req.params as { id: string }).id, address);
    return flashTo(reply, '/app/customers/samples', r.code === 'saved' ? 'samples.flash.address' : 'samples.flash.failed');
  });

  app.post('/app/settings/samples/:id/handled', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const r = await markSampleHandled(deps.db, s.businessId, (req.params as { id: string }).id, personOf(s).id, new Date());
    return flashTo(reply, '/app/customers/samples', r.code === 'done' ? 'samples.flash.done' : 'samples.flash.failed');
  });

  app.post('/app/settings/forbidden/:id/remove', async (req, reply) => {
    const sess = sessionOf(req);
    if (!sess) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = await removeForbidden(deps.db, sess.businessId, id);
    return r.code === 'removed'
      ? flashTo(reply, WORDS, 'forbidden.flash.removed', undefined, `/app/settings/forbidden/${id}/restore`)
      : flashTo(reply, WORDS, `forbidden.flash.${r.code}` as MessageKey);
  });

  // Phase 5 — Undo, from the notice that followed removing a word.
  app.post('/app/settings/forbidden/:id/restore', async (req, reply) => {
    const sess = sessionOf(req);
    if (!sess) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = UUID.test(id) ? await restoreForbidden(deps.db, sess.businessId, id) : { code: 'failed' as const };
    return flashTo(reply, WORDS, r.code === 'restored' ? 'forbidden.flash.restored' : 'forbidden.flash.failed');
  });

  app.post('/app/settings', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    // Rule 104 — a tab opened before the overhaul may still post the time zone alone here. It carries no profile, so it
    // saves the zone (its one home now: Hours and closures) and nothing else. A form that carries the profile's name
    // is the whole profile, and is checked whole, as it always was.
    if (b['name'] === undefined && typeof b['zone'] === 'string' && b['zone'] !== '') {
      const zoneSaved = await saveZone(deps.db, s.businessId, b['zone']);
      facts.evict(s.businessId);
      return flashTo(reply, HOURS_PAGE, zoneSaved === 'saved' ? 'ws.flash.saved' : 'settings.flash.zoneInvalid');
    }
    const input = {
      name: String(b['name'] ?? ''), description: String(b['description'] ?? ''),
      location: String(b['location'] ?? ''), workingHours: String(b['working_hours'] ?? ''),
      contactEmail: String(b['contact_email'] ?? ''), contactPhone: String(b['contact_phone'] ?? ''),
      languagesServed: SERVED_LANGUAGES.filter((l) => b[`lang_${l}`] !== undefined),
      // 0133 — only when the form carries it: a form without the field leaves the address as it is.
      ...(typeof b['postal_address'] === 'string' ? { postalAddress: b['postal_address'] } : {}),
    };
    const r = await saveBusinessProfile(deps.db, s.businessId, input, personOf(s).id);
    facts.evict(s.businessId);   // D — a complete profile is a setup step done
    if (r.code === 'saved') {
      // Phase 3 — the profile page is ONE form: the zone and the currency ride
      // with it. Each keeps its own rule: any zone this build knows; the
      // currency only from the owner, and only until the first price is set.
      if (typeof b['zone'] === 'string' && b['zone'] !== '') {
        if ((await saveZone(deps.db, s.businessId, b['zone'])) !== 'saved') {
          return flashTo(reply, '/app/settings/profile#zone', 'settings.flash.zoneInvalid');
        }
        facts.evict(s.businessId);
      }
      if (typeof b['currency'] === 'string' && b['currency'] !== '' && personOf(s).isOwner) {
        const c = await saveCurrency(deps.db, s.businessId, b['currency']);
        if (c !== 'saved') return flashTo(reply, '/app/settings/profile#zone', c === 'fixed' ? 'settings.flash.currencyFixed' : 'settings.flash.currencyInvalid');
      }
      return flashTo(reply, '/app/settings/profile', 'settings.flash.profileSaved');
    }
    // M20.4 (F-07) — a rejected save re-RENDERS the owner's own submission with
    // the bad field marked. Redirecting would reload from the database and throw
    // away everything she typed, which is the M21 defect.
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.profile'), active: 'settings',
      bodyHtml: await profileBody(s, locale, saidFlash(locale, 'settings.flash.profileFix'), { draft: {
        name: input.name, description: input.description, location: input.location,
        workingHours: input.workingHours, contactEmail: input.contactEmail,
        contactPhone: input.contactPhone, languagesServed: input.languagesServed,
        ...(input.postalAddress !== undefined ? { postalAddress: input.postalAddress } : {}),
      }, errors: r.errors }, r.errors.name ? 'details' : r.errors.description || r.errors.location ? 'main' : 'contact'),
    }));
  });

  /**
   * E2 (0206) — the business's ICE, IF and RC with its court: the owner's (the identity the books and the FEC carry).
   * A refused field is said under it, with everything typed still in the form.
   */
  app.post('/app/settings/identifiers', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'business_identifiers', '/app/settings/profile#identifiers');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const input = { ice: String(b['ice'] ?? ''), taxId: String(b['tax_id'] ?? ''), rc: String(b['rc'] ?? ''), rcCourt: String(b['rc_court'] ?? '') };
    const r = await saveIdentifiers(deps.db, s.businessId, input, personOf(s).id);
    if (r.code === 'saved') return flashTo(reply, `${PROFILE_DETAILS_PAGE}#identifiers`, 'settings.flash.identifiersSaved');
    return reply.code(422).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.profile'), active: 'settings',
      bodyHtml: await profileBody(s, locale, saidFlash(locale, 'settings.flash.profileFix'), { ids: { draft: input, errors: r.errors } }, 'details'),
    }));
  });

  // ── M13/M14 Factory Knowledge: ops overview + teach/correct ────────────────
  // The Knowledge surface leads with a READ-ONLY operations view (M14) — the
  // weekly report, questions to answer (derived gaps), recent changes — then
  // the teach surface (M13). All numbers are real counts; no invented metrics.
  /** The knowledge page; `kept` (phase 6) — a page that came to nothing, said under its own form. */
  app.get('/app/knowledge',movedPage('/app/assistant/knowledge'));
  app.get('/app/knowledge/from-page/:id',(req,reply)=>movedPage('/app/assistant/knowledge/readings/'+encodeURIComponent((req.params as {id:string}).id))(req,reply));
  app.get('/app/knowledge/from-page/:id/again',(req,reply)=>movedPage('/app/assistant/knowledge/readings/'+encodeURIComponent((req.params as {id:string}).id)+'/again')(req,reply));
  app.get('/app/knowledge/:id',(req,reply)=>movedPage('/app/assistant/knowledge/products/'+encodeURIComponent((req.params as {id:string}).id))(req,reply));
  const knowledgeFrom=(req:FastifyRequest,fallback='/app/assistant/knowledge?view=facts')=>assistantReturnHref(((req.method==='POST'?req.body:req.query) as {from?:unknown}|undefined)?.from,fallback);
  const readingReturn=(req:FastifyRequest,id:string)=>{const from=knowledgeFrom(req,'');return '/app/assistant/knowledge/readings/'+encodeURIComponent(id)+(from?'?from='+encodeURIComponent(from):'');};
  const knowledgeBody = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale, kept: PageFactsKept | null = null,
    intake: { readonly fileError?: DocumentRefusal | PageFactsRefusal | null; readonly siteError?: PageFactsRefusal | null; readonly site?: string } | null = null,
    asked: AskAnswer | null = null) => {
    const query=(req.query??{}) as {range?:unknown;teach?:unknown;view?:unknown;q?:unknown;state?:unknown;page?:unknown;open?:unknown};
    const range=parseKnowledgeRange(typeof query.range==='string'?query.range:undefined);
    const prefill=typeof query.teach==='string'?query.teach:'';
    const view=kept?'readings':prefill?'facts':knowledgeView(query.view);
    const q=typeof query.q==='string'?query.q.slice(0,200):'';
    const state=typeof query.state==='string'?query.state:view==='products'?'active':'all';
    const bid=parseBusinessId(s.businessId);if(!bid.ok)return missingPage(locale,t(locale,'knowledge.empty'),{href:ASSISTANT_PAGE_NOW,label:t(locale,'nav.assistant')});
    const [ops,pages,given]=await Promise.all([
      loadKnowledgeOps(deps.db,s.businessId,range),
      withTenantTx(deps.db,bid.value,async tx=>({
        products:await readKnowledgeProductsPage(tx,bid.value,{page:Number(query.page),q,...(state==='all'||state==='inactive'?{state}: {})}),
        facts:await readKnowledgeFactsPage(tx,bid.value,{page:Number(query.page),q}),
        readings:await readKnowledgeReadingsPage(tx,bid.value,{page:Number(query.page),q,...(state==='pending'||state==='approved'||state==='replaced'?{state}: {})}),
        // Jury fix D7b — the questions customers of this kind usually ask.
        starter:await loadStarter(tx,bid.value),
      })),
      withTenantTx(deps.db,bid.value,tx=>answerSuggestions(tx,bid.value,new Date(),TAUGHT_KNOWN_MIN_RELEVANCE)),
    ]);
    const returnHref=assistantReturnHref(req.url,'/app/assistant/knowledge?view='+view);
    return renderAssistantKnowledge(locale,{view,q,state,range,prefill,returnHref,...pages,ask:renderAskBox(locale,asked),open:knowledgeOpen(query.open),readingOpen:kept!==null||intake!==null,flash:kept||intake?null:takeFlash(req,reply),
      gaps:renderKnowledgeOps(ops,locale,new Date(),null,{embedded:true}),starter:renderStarterPack(pages.starter,locale),suggestions:renderAnswerSuggestions(locale,given,{...personOf(s),isOwner:await mayNow(s,'answers_given')},new Date()),period:renderKnowledgePeriod(ops,locale,new Date()),
      readingForm:deps.pageFactsReader?renderPageFactsForm(locale,kept)+renderIntakeForms(locale,{pdf:Boolean(deps.pdfReadable&&deps.pageTranscriber),...intake}):(kept?`<p role="alert">${esc(t(locale,`pageFacts.refused.${kept.reason}` as MessageKey))}</p>`:'')+`<p>${esc(t(locale,'assistantKnowledge.readerUnavailable'))}</p><a href="/app/assistant/knowledge?view=facts&amp;open=teach#teach">${esc(t(locale,'assistantArea.teach'))}</a>`,
    });
  };
  app.get('/app/assistant/knowledge', authed('knowledge', async (s, req, locale, reply) => {
    return knowledgeBody(s, req, reply, locale);
  }));
  /**
   * Jury fix D9 — "Ask it as a customer": the answer is drawn on the page that answers the POST (it is never kept, so
   * there is nothing to redirect to). Anyone who teaches may ask; the calls are paid, within the day's allowance.
   */
  /**
   * Jury fix J4 — the free first look (STRAT-28, STRAT-M6): before any card or channel, the owner pastes a few real
   * customer messages and sees the drafts. Drawn on the page that answers the POST (nothing is kept to redirect to);
   * the "Would you send this?" answers are the one thing kept (0264). Anyone who teaches may use it, as "Ask it as a
   * customer"; the calls are paid, within the day's allowance.
   */
  const lookCounts = (s: { businessId: string }) => {
    const b = parseBusinessId(s.businessId);
    return b.ok ? withTenantTx(deps.db, b.value, (tx) => verdictCounts(tx)) : Promise.resolve({ asIs: 0, smallEdit: 0, rewrite: 0 });
  };
  app.get(LOOK_PATH, authed('knowledge', async (s, req, locale, reply) =>
    renderFirstLook(locale, { input: null, result: null, counts: await lookCounts(s), flash: takeFlash(req, reply) })));
  app.post(LOOK_PATH, authed('knowledge', async (s, req, locale) => {
    const b = (req.body ?? {}) as { messages?: unknown; products?: unknown };
    const input = { messages: String(b.messages ?? '').slice(0, 4000), products: String(b.products ?? '').slice(0, 4000) };
    const result: FirstLookResult = !deps.firstLook ? { ok: false, reason: 'unavailable' } : await deps.firstLook(s.businessId, input);
    return renderFirstLook(locale, { input, result, counts: await lookCounts(s), flash: null });
  }));
  app.post(LOOK_VERDICT_PATH, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId);
    const b = (req.body ?? {}) as Record<string, unknown>;
    const n = Math.min(5, Math.max(0, Number.parseInt(String(b['n'] ?? '0'), 10) || 0));
    const rows: VerdictRow[] = [];
    for (let i = 0; i < n; i++) {
      const v = String(b[`v${i}`] ?? '');
      if (!(VERDICTS as readonly string[]).includes(v)) continue;
      rows.push({ verdict: v as Verdict, handed: String(b[`h${i}`] ?? '') === '1', path: String(b[`p${i}`] ?? '').replace(/[^a-z_]/g, '').slice(0, 40) });
    }
    if (!bid.ok || rows.length === 0) return flashTo(reply, LOOK_PATH, 'j4.flash.none');
    await withTenantTx(deps.db, bid.value, (tx) => recordVerdicts(tx, bid.value, personOf(s).id, rows));
    return flashTo(reply, LOOK_PATH, 'j4.flash.saved');
  });

  app.post(ASK_PATH, authed('knowledge', async (s, req, locale, reply) => {
    const question = askedQuestion((req.body as { question?: unknown } | undefined)?.question).slice(0, QUESTION_MAX + 1);
    const asked: AskAnswer = !question ? { ok: false, question, reason: 'empty' }
      : !deps.askAsCustomer ? { ok: false, question, reason: 'unavailable' }
      : await deps.askAsCustomer(s.businessId, question);
    return knowledgeBody(s, req, reply, locale, null, null, asked);
  }));

  /**
   * EXT — a page of her site, proposed as facts; nothing written until she
   * ticks lines. Teaching facts is everyone's work (rule 11), and so is this.
   */
  app.post('/app/knowledge/from-page', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as { address?: string; text?: string };
    const out = await startPageFacts(deps.db, s.businessId, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    }, { address: String(b.address ?? ''), text: String(b.text ?? '') });
    // B19 — a page already read and still waiting for her ticks opens that reading, and says so; 0220 — so does one
    // she approved, where reading it again is its own step (what it uses of the allowance is shown first).
    if (out.ok) return out.again === 'waiting' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.again')
      : out.again === 'approved' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.readBefore')
      : reply.redirect(`/app/assistant/knowledge/readings/${out.id}`, 303);
    // Phase 6 — the knowledge page again, the reason under the form and what was typed still in it.
    return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: await knowledgeBody(s, req, reply, locale, { address: String(b.address ?? ''), text: String(b.text ?? ''), reason: out.reason }),
    }));
  });
  /**
   * Jury fix D11 (AGENT-12, AGENT-M1) — THE WHOLE SITE. The GET lists the site's pages (its home page fetched, no model
   * asked: free); the POST reads the ones she ticked, each as one page always was. Everyone's work, as a page is.
   */
  const sitePage = (req: FastifyRequest, locale: Locale, bodyHtml: string) => page(req, { title: t(locale, 'd11.site.title'), active: 'knowledge', bodyHtml });
  app.get('/app/assistant/knowledge/site', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const address = String((req.query as { address?: unknown } | undefined)?.address ?? '').slice(0, 500);
    if (!deps.pageFactsReader) return reply.redirect('/app/assistant/knowledge?view=readings');
    const out = await discoverSite(deps.db, s.businessId, deps.storeFetcher ?? publicFetcher, address, await rereadCharge(deps.db, s.businessId));
    if (!out.ok) return reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: await knowledgeBody(s, req, reply, locale, null, { siteError: out.reason, site: address }),
    }));
    return reply.type('text/html; charset=utf-8').send(sitePage(req, locale, renderSitePages(locale, out.view, takeFlash(req, reply))));
  });
  app.post('/app/knowledge/from-site/read', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, unknown>;
    const address = String(b['address'] ?? '').slice(0, 500);
    const back = `/app/assistant/knowledge/site?address=${encodeURIComponent(address)}`;
    const urls = Object.keys(b).filter((k) => /^page:\d+$/.test(k)).slice(0, SITE_PAGES_AT_MOST).map((k) => String(b[k] ?? ''));
    if (urls.length === 0) return flashTo(reply, back, 'd11.site.flash.none');
    const out = await readSitePages(deps.db, s.businessId, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    }, urls);
    if (out.stopped && out.read === 0) return flashTo(reply, back, `pageFacts.refused.${out.stopped}` as MessageKey);
    return out.failed > 0 ? flashTo(reply, back, 'd11.site.flash.failed', { n: out.read + out.already, failed: out.failed })
      : flashTo(reply, back, 'd11.site.flash.read', { n: out.read + out.already });
  });
  /**
   * Jury fix D11 — A DOCUMENT as knowledge: a Word document, a spreadsheet or a text file opened here (free), a PDF
   * transcribed first (paid, within the allowance, only where the provider reads PDFs). Its lines wait for her ticks.
   */
  app.post('/app/knowledge/from-file', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const refuse = async (why: DocumentRefusal | PageFactsRefusal) => reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: deps.pageFactsReader ? await knowledgeBody(s, req, reply, locale, null, { fileError: why })
        : `<p role="alert">${esc(t(locale, 'pageFacts.refused.not_configured'))}</p>`,
    }));
    if (!deps.pageFactsReader) return refuse('not_configured');
    let got: { bytes: Buffer; name: string } | null = null;
    try { const f = await req.file(); if (f) got = { bytes: await f.toBuffer(), name: f.filename || 'document' }; }
    catch (err) { return refuse((err as { code?: unknown } | null)?.code === 'FST_REQ_FILE_TOO_LARGE' ? 'too_large' : 'upload_failed'); }
    if (!got || got.bytes.length === 0) return refuse('upload_failed');
    const out = await readDocument(deps.db, s.businessId, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
      transcriber: deps.pageTranscriber, pdfReadable: deps.pdfReadable === true,
      transcribed: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    }, got);
    if (out.ok) return out.again === 'waiting' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.again')
      : out.again === 'approved' ? flashTo(reply, `/app/assistant/knowledge/readings/${out.id}`, 'pageFacts.flash.readBefore')
      : reply.redirect(`/app/assistant/knowledge/readings/${out.id}`, 303);
    return refuse(out.reason);
  });
  app.get('/app/assistant/knowledge/readings/:id', authed('knowledge', async (s, req, locale, reply) => {
    const p = await loadProposal(deps.db, s.businessId, (req.params as { id: string }).id);
    if (!p) { reply.code(404); return missingPage(locale, t(locale, 'pageFacts.notFound'), { href: '/app/assistant/knowledge', label: t(locale, 'knowledge.back') }); }
    // Rule 175 — a page's line that disagrees with what she taught is shown beside it, and cannot be ticked.
    const bid = parseBusinessId(s.businessId);
    const taught = bid.ok && !p.decidedAt && !p.replacedBy && /^https?:\/\//.test(p.source)
      ? await withTenantTx(deps.db, bid.value, (tx) => taughtFacts(tx, bid.value)) : [];
    const held = new Map(p.lines.flatMap((l) => { const c = clashWith(l.fact, taught); return c ? [[l.key, c.content] as const] : []; }));
    return renderProposal(p, locale, takeFlash(req, reply), Boolean(deps.pageFactsReader),knowledgeFrom(req,'/app/assistant/knowledge?view=readings'), held);
  }));
  /**
   * 0220 — READ THE PAGE AGAIN. The GET is the confirm step and spends nothing: what happens to this reading, what
   * the new one uses of today's allowance, that finding nothing still uses it. The POST makes the one paid reading.
   */
  const rereadPage = (req: FastifyRequest, locale: Locale, bodyHtml: string) => page(req, { title: t(locale, 'pageFacts.reread.title'), active: 'knowledge', bodyHtml });
  app.get('/app/assistant/knowledge/readings/:id/again', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const p = await loadProposal(deps.db, s.businessId, (req.params as { id: string }).id);
    if (!p) return reply.code(404).type('text/html; charset=utf-8').send(rereadPage(req, locale,
      missingPage(locale, t(locale, 'pageFacts.notFound'), { href: '/app/assistant/knowledge', label: t(locale, 'knowledge.back') })));
    // Nothing to read again: no reader here, text that was pasted, or a reading a newer one already replaced.
    if (!deps.pageFactsReader || p.replacedBy || isPasted(p.source)) return reply.redirect(`/app/assistant/knowledge/readings/${encodeURIComponent(p.id)}`);
    return reply.type('text/html; charset=utf-8').send(rereadPage(req, locale, renderReread(p, await rereadCharge(deps.db, s.businessId), locale,null,knowledgeFrom(req,'/app/assistant/knowledge?view=readings'))));
  });
  app.post('/app/knowledge/from-page/:id/again', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const out = await rereadPageFacts(deps.db, s.businessId, id, personOf(s).name, {
      fetcher: deps.storeFetcher ?? publicFetcher, reader: deps.pageFactsReader,
      spent: (u) => recordSpendAlone(deps.db, s.businessId, u, { turn: false }),
    });
    if (out.ok) return flashTo(reply, readingReturn(req,out.id), out.again ? 'pageFacts.flash.again' : 'pageFacts.flash.reread');
    const reason = out.reason;
    const p = reason === 'gone' ? null : await loadProposal(deps.db, s.businessId, id);
    if (!p || reason === 'gone') return reply.redirect(readingReturn(req,id));
    return reply.code(400).type('text/html; charset=utf-8').send(rereadPage(req, locale,
      renderReread(p, await rereadCharge(deps.db, s.businessId), locale, reason,knowledgeFrom(req,'/app/assistant/knowledge?view=readings'))));
  });
  app.post('/app/knowledge/from-page/:id/confirm', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const ticked = Object.keys(b).filter((k) => k.startsWith('line:') && b[k] !== undefined).map((k) => k.slice('line:'.length));
    const p = await loadProposal(deps.db, s.businessId, id);
    if (!p) return reply.redirect('/app/assistant/knowledge');
    const label = t(locale, 'pageFacts.label', { source: sourceLabel(locale, p.source) });
    const r = await confirmPageFacts(deps.db, s.businessId, id, personOf(s).name, ticked, label);
    if (r.kind === 'gone') return reply.redirect(readingReturn(req,id));
    if (r.kind === 'none_ticked') return flashTo(reply, readingReturn(req,id), 'pageFacts.flash.noneTicked');
    // Rule 175 — what disagreed with what she taught was not written: said so; all of it held leaves the reading open.
    if (r.n === 0) return flashTo(reply, readingReturn(req,id), 'site.flash.allHeld', { n: r.held });
    if (r.held > 0) return flashTo(reply, knowledgeFrom(req,'/app/assistant/knowledge?view=readings'), 'site.flash.someHeld', { n: r.n, held: r.held });
    // 0220 — approving a reading of a page she had approved before replaced that reading's lines: said so.
    if (p.rereadOf) return flashTo(reply, knowledgeFrom(req,'/app/assistant/knowledge?view=readings'), 'pageFacts.flash.replaced');
    return flashTo(reply, knowledgeFrom(req,'/app/assistant/knowledge?view=readings'), 'pageFacts.flash.written', { n: r.n });
  });

  app.get('/app/assistant/knowledge/products/:id', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const id = (req.params as { id: string }).id;
    const d = await loadProductKnowledge(deps.db, s.businessId, id);
    if (!d) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: renderProductMissing(locale, { href: '/app/assistant/knowledge', label: t(locale, 'knowledge.back') }),
    }));
    const usage = await loadUsageFacts(deps.db, s.businessId, id);
    const flash = takeFlash(req, reply);
    const prefill = typeof (req.query as { teach?: string }).teach === 'string' ? (req.query as { teach: string }).teach : '';
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.knowledge'), active: 'knowledge',
      bodyHtml: renderProductKnowledge(d, locale, flash, { usage, prefill, now: new Date(),from:knowledgeFrom(req,'/app/assistant/knowledge?view=products') }),
    }));
  });

  // Teach/correct/archive/cert → redirect back to the product page (or the index
  // for business-level rows) with a localized flash. All owner-authenticated.
  // Phase 5 — Knowledge itself says what was done now, so a business-wide fact's notice lands there too.
  const kBack = (reply: FastifyReply, req: FastifyRequest, productId: string, code: KnowledgeFlash | 'invalid') =>
    flashTo(reply, knowledgeFrom(req,productId ? `/app/assistant/knowledge/products/${encodeURIComponent(productId)}` : '/app/assistant/knowledge?view=facts'), `knowledge.flash.${code}` as MessageKey);
  /**
   * S5 (Phase 5, item 17; 0199) — an answer a person gave, taught or set aside. The owner's alone: nothing a person
   * wrote to one buyer becomes what the assistant says to every buyer unless the owner says so. Teach writes a
   * business-wide taught answer in the words left in the form, and decides the question in the same transaction.
   */
  const givenBody = (req: FastifyRequest) => {
    const b = (req.body ?? {}) as { question?: unknown; label?: unknown; content?: unknown };
    const str = (v: unknown) => (typeof v === 'string' ? v : '');
    return { question: str(b.question), label: str(b.label), content: str(b.content) };
  };
  app.post('/app/knowledge/answers/teach', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'answers_given', '/app/assistant/knowledge#answers-given'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/assistant/knowledge');
    const b = givenBody(req);
    const r = await withTenantTx(deps.db, bid.value, (tx) => teachSuggestion(tx, bid.value, { ...b, actor: personOf(s).id }));
    return flashTo(reply, '/app/assistant/knowledge#answers-given', `knowledge.given.flash.${r}` as MessageKey);
  });
  app.post('/app/knowledge/answers/dismiss', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'answers_given', '/app/assistant/knowledge#answers-given'); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/assistant/knowledge');
    const r = await withTenantTx(deps.db, bid.value, (tx) => dismissSuggestion(tx, bid.value, givenBody(req).question, personOf(s).id));
    return flashTo(reply, '/app/assistant/knowledge#answers-given', `knowledge.given.flash.${r}` as MessageKey);
  });
  const knowledgeRefusal=(req:FastifyRequest,reply:FastifyReply,action:'teach'|'correct')=>{
    const body=(req.body??{}) as Record<string,unknown>,from=assistantReturnHref(body['from'],'');
    if(!from)return null;
    const str=(key:string)=>typeof body[key]==='string'?body[key] as string:'';
    const b={productId:str('productId'),id:str('id'),kind:str('kind'),label:str('label'),content:str('content')},locale=localeOf(req);
    return reply.code(422).type('text/html; charset=utf-8').send(page(req,{title:t(locale,'nav.knowledge'),active:'knowledge',bodyHtml:renderKnowledgeRefusal(locale,action,b,from)}));
  };
  app.get(CHECKS, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: ASSISTANT_PAGE_NOW, label: t(locale, 'nav.assistant') });
    return renderChecksPage(locale, await withTenantTx(deps.db, bid.value, (tx) => listChecks(tx, bid.value)), takeFlash(req, reply));
  }));
  app.get(`${CHECKS}/:id`, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId); const id = (req.params as { id: string }).id;
    if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return missingPage(locale, t(locale, 'knowledge.empty'), { href: CHECKS, label: t(locale, 'cases.title') });
    const got = await withTenantTx(deps.db, bid.value, async (tx) => { const c = await checkById(tx, bid.value, id); return c ? { c, texts: await caseTexts(tx, bid.value, c.refs) } : null; });
    if (!got) { reply.code(404); return missingPage(locale, t(locale, 'cases.flash.gone'), { href: CHECKS, label: t(locale, 'cases.title') }); }
    if (got.c.status === 'running') reply.header('refresh', '5');
    return renderCheckPage(locale, mayDo(personOf(s), 'capability_grant'), got.c, got.texts, takeFlash(req, reply));
  }));
  for (const decision of ['kept', 'reverted'] as const) {
    app.post(`${CHECKS}/:id/${decision === 'kept' ? 'keep' : 'revert'}`, async (req, reply) => {
      const s = await ownerOnly(req, reply, 'capability_grant', CHECKS); if (!s) return reply;
      const id = (req.params as { id: string }).id;
      const bid = parseBusinessId(s.businessId); if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, CHECKS, 'cases.flash.gone');
      class Refused extends Error { constructor(readonly why: string) { super(why); } }
      try {
        const out = await withTenantTx(deps.db, bid.value, async (tx) => {
          const d = await decideCheck(tx, bid.value, id, personOf(s).id, decision);
          if (d === 'not_done' || d === 'gone') return d;
          if (decision === 'kept') {
            const change = stagedChangeOf(d.kind, d.change);
            const applied = change ? await applyChange(tx, bid.value, personOf(s).id, change) : { ok: false as const, why: 'change' };
            if (!applied.ok) throw new Refused(applied.why);   // rolls the decision back with it
          }
          return 'done';
        });
        if (out === 'not_done') return flashTo(reply, `${CHECKS}/${id}`, 'cases.flash.notDone');
        if (out === 'gone') return flashTo(reply, CHECKS, 'cases.flash.gone');
        facts.evict(s.businessId);
        return flashTo(reply, `${CHECKS}/${id}`, decision === 'kept' ? 'cases.flash.kept' : 'cases.flash.reverted');
      } catch (e) {
        if (e instanceof Refused) return flashTo(reply, `${CHECKS}/${id}`, 'cases.flash.failed', { why: e.why });
        throw e;
      }
    });
  }

  // 0237 — order questions from Shopify: read by anyone signed in; connecting, the switch and disconnecting are the
  // owner's (`messaging_activation`: the switch lets the assistant tell a customer something new). The credential is
  // read from the request, checked with Shopify, sealed, and never drawn, logged or sent back.
  app.get(SHOPIFY_ORDERS_PAGE, authed('settings', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'shopifyOrders.notConnected'), { href: '/app/settings/business', label: t(locale, 'settingsArea.business') });
    const [connection, lookups] = await withTenantTx(deps.db, bid.value, async (tx) =>
      [await liveShopifyConnection(tx, bid.value), await recentOrderLookups(tx, bid.value)] as const);
    return { title: t(locale, 'side.shopify'), bodyHtml: renderShopifyOrdersPage(locale, {
      owner: mayDo(personOf(s), 'messaging_activation'), connection, lookups, flash: takeFlash(req, reply),
      oneButton: Boolean(deps.shopifyApp && deps.publicBaseUrl && deps.credentialKey),
    }) };
  }));
  app.post(`${SHOPIFY_ORDERS_PAGE}/connect`, { logLevel: 'warn' }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'people.flash.failed');
    const again = (code: ShopifyConnectRefusal, address: string) => reply.code(400).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'side.shopify'), active: 'settings',
      bodyHtml: renderShopifyOrdersPage(locale, { owner: true, connection: null, lookups: [], flash: null, refused: { code, address },
        oneButton: Boolean(deps.shopifyApp && deps.publicBaseUrl && deps.credentialKey) }),
    }));
    const f = readShopifyForm((req.body ?? {}) as Record<string, unknown>);
    if (!f.ok) return again(f.refusal === 'not_myshopify' ? 'not_myshopify' : f.refusal === 'spaces' ? 'spaces' : 'choose_one', f.address);
    if (!deps.credentialKey) return again('unavailable', f.shop);
    const grant = await readStoreGrant(f.shop, f.credential, deps.shopifyTransport ?? shopifyTransport);
    if (!grant.ok) return again(grant.refusal, f.shop);
    const ciphertext = sealShopifyCredential(f.credential, deps.credentialKey);
    await withTenantTx(deps.db, bid.value, (tx) => saveShopifyConnection(tx, bid.value, {
      shop: f.shop, way: f.credential.way, ciphertext, scopes: grant.scopes, version: grant.version, by: personOf(s).id,
    }));
    return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'shopifyOrders.flash.connected');
  });
  app.post(`${SHOPIFY_ORDERS_PAGE}/switch`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'people.flash.failed');
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = await withTenantTx(deps.db, bid.value, (tx) => setAnswerOrders(tx, bid.value, on, personOf(s).id));
    return flashTo(reply, `${SHOPIFY_ORDERS_PAGE}#switch`, !done ? 'shopifyOrders.flash.nothing' : on ? 'shopifyOrders.flash.on' : 'shopifyOrders.flash.off');
  });
  app.post(`${SHOPIFY_ORDERS_PAGE}/disconnect`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', SHOPIFY_ORDERS_PAGE); if (!s) return reply;
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, SHOPIFY_ORDERS_PAGE, 'people.flash.failed');
    const done = await withTenantTx(deps.db, bid.value, (tx) => disconnectShopify(tx, bid.value, personOf(s).id));
    return flashTo(reply, SHOPIFY_ORDERS_PAGE, done ? 'shopifyOrders.flash.disconnected' : 'shopifyOrders.flash.nothing');
  });

  // Jury fix D9 (AGENT-M8) — the topics that always come to the owner: one-step procedures whose step is the hand-off.
  // Rule 160 — what the assistant knows: the selling know-how (rule 159) and the answers it learned (rule 153). Read only.
  app.get(KNOWS_PATH, authed('knowledge', async (s, req, locale) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: ASSISTANT_PAGE_NOW, label: t(locale, 'nav.assistant') });
    const q = req.query as { view?: unknown; show?: unknown };
    const view = knowsView(q.view);
    const bodyHtml = view === 'vault'
      ? renderKnowsPage(locale, { view, ...await withTenantTx(deps.db, bid.value, (tx) => readVault(tx)) })
      : await (async () => {
        const filter = learnedFilter(q.show);
        return renderKnowsPage(locale, { view, filter, ...await withTenantTx(deps.db, bid.value, (tx) => readLearned(tx, filter)) });
      })();
    return { title: t(locale, 'kh.title'), bodyHtml };
  }));
  app.get(TOPICS_PATH, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: ASSISTANT_PAGE_NOW, label: t(locale, 'nav.assistant') });
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listProcedures(tx, bid.value));
    return { title: t(locale, 'd9.topics.title'), bodyHtml: renderTopicsPage(locale, await mayNow(s, 'teach_rules'), rows.filter(isTopic), takeFlash(req, reply)) };
  }));
  app.post(TOPICS_PATH, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', TOPICS_PATH); if (!s) return reply;
    const title = String((req.body as { title?: unknown } | undefined)?.title ?? '');
    const v = validateProcedure({ title, steps: TOPIC_STEP });
    if (!v.ok) return flashTo(reply, `${TOPICS_PATH}#new-topic`, `procedures.flash.refused.${v.problem}` as MessageKey, { step: v.step ?? 0 });
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, TOPICS_PATH, 'people.flash.failed');
    const staged = await checkFirst(s, { kind: 'procedure', title, steps: TOPIC_STEP }, v.value.title, touchWords([v.value.title]));
    if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    await withTenantTx(deps.db, bid.value, (tx) => addProcedure(tx, bid.value, personOf(s).id, v.value));
    return flashTo(reply, TOPICS_PATH, 'd9.topics.flash.added');
  });
  app.post(`${TOPICS_PATH}/:id/remove`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', TOPICS_PATH); if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, TOPICS_PATH, 'people.flash.failed');
    const done = await withTenantTx(deps.db, bid.value, (tx) => archiveProcedure(tx, bid.value, personOf(s).id, id));
    return flashTo(reply, TOPICS_PATH, done ? 'd9.topics.flash.removed' : 'people.flash.failed');
  });

  // 0229 — the owner's procedures: read by anyone signed in, written by the owner (it directs what the assistant does).
  const PROCEDURES = '/app/assistant/knowledge/procedures';
  app.get(PROCEDURES, authed('knowledge', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return missingPage(locale, t(locale, 'knowledge.empty'), { href: ASSISTANT_PAGE_NOW, label: t(locale, 'nav.assistant') });
    const rows = await withTenantTx(deps.db, bid.value, (tx) => listProcedures(tx, bid.value));
    // Jury fix D9 — a topic that comes to the owner is a procedure too, listed on its own page.
    // Jury fix B9 — "Start from an example" fills the form; nothing is saved until the owner saves it.
    const example = exampleOf((req.query as { example?: unknown } | undefined)?.example);
    return renderProceduresPage(locale, await mayNow(s, 'teach_rules'), rows.filter((p) => !isTopic(p)), takeFlash(req, reply), example);
  }));
  app.post(PROCEDURES, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', PROCEDURES); if (!s) return reply;
    const f = (req.body ?? {}) as Record<string, unknown>;
    const v = validateProcedure({ title: String(f['title'] ?? ''), steps: String(f['steps'] ?? '') });
    if (!v.ok) return flashTo(reply, `${PROCEDURES}#new-procedure`, `procedures.flash.refused.${v.problem}` as MessageKey, { step: v.step ?? 0 });
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return flashTo(reply, PROCEDURES, 'people.flash.failed');
    const staged = await checkFirst(s, { kind: 'procedure', title: String(f['title'] ?? ''), steps: String(f['steps'] ?? '') }, v.value.title, touchWords([v.value.title]));
    if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    await withTenantTx(deps.db, bid.value, (tx) => addProcedure(tx, bid.value, personOf(s).id, v.value));
    return flashTo(reply, PROCEDURES, 'procedures.flash.added');
  });
  app.post(`${PROCEDURES}/:id/archive`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'teach_rules', PROCEDURES); if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const bid = parseBusinessId(s.businessId); if (!bid.ok || !/^[0-9a-f-]{36}$/i.test(id)) return flashTo(reply, PROCEDURES, 'people.flash.failed');
    const done = await withTenantTx(deps.db, bid.value, (tx) => archiveProcedure(tx, bid.value, personOf(s).id, id));
    return flashTo(reply, PROCEDURES, done ? 'procedures.flash.archived' : 'people.flash.failed');
  });

  app.post('/app/knowledge/teach', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { productId?: string; kind?: string; label?: string; content?: string };
    const productId = b.productId ? String(b.productId) : null;
    // 0230 — before it goes live: the saved cases that touch it run first, when there are any.
    const staged = await checkFirst(s, { kind: 'knowledge', productId, knowledgeKind: String(b.kind ?? ''), label: String(b.label ?? ''), content: String(b.content ?? '') },
      String(b.label ?? '').trim().slice(0, 200), touchWords([b.label, b.content, ...(productId ? await productWordsOf(s, productId) : [])]));
    if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    const r = await teachKnowledge(deps.db, s.businessId, { productId, kind: String(b.kind ?? ''), label: String(b.label ?? ''), content: String(b.content ?? '') });
    if(r.code==='invalid'){const response=knowledgeRefusal(req,reply,'teach');if(response)return response;}
    return kBack(reply, req, productId ?? '', r.code);
  });
  app.post('/app/knowledge/correct', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { id?: string; content?: string; productId?: string };
    const r = await correctKnowledge(deps.db, s.businessId, String(b.id ?? ''), String(b.content ?? ''));
    if(r.code==='invalid'){const response=knowledgeRefusal(req,reply,'correct');if(response)return response;}
    return kBack(reply, req, String(b.productId ?? ''), r.code);
  });
  app.post('/app/knowledge/archive', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { id?: string; productId?: string };
    const id = String(b.id ?? '');
    const r = await archiveKnowledge(deps.db, s.businessId, id);
    const productId = String(b.productId ?? '');
    // Phase 5 — archived at once; the notice carries the way back, on the product's page or on Knowledge.
    return UUID.test(id)
      ? flashTo(reply, knowledgeFrom(req,productId ? `/app/assistant/knowledge/products/${encodeURIComponent(productId)}` : '/app/assistant/knowledge?view=facts'),
          `knowledge.flash.${r.code}` as MessageKey, undefined, `/app/knowledge/${id}/restore${encodeURIComponent(knowledgeFrom(req)).length<=1800?'?from='+encodeURIComponent(knowledgeFrom(req)):''}`)
      : kBack(reply, req, productId, r.code);
  });
  app.post('/app/knowledge/:id/restore', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = UUID.test(id) ? await restoreKnowledge(deps.db, s.businessId, id) : { code: 'invalid' as const, productId: null };
    return flashTo(reply,assistantReturnHref((req.query as {from?:unknown}).from,r.productId?`/app/assistant/knowledge/products/${encodeURIComponent(r.productId)}`:'/app/assistant/knowledge?view=facts'),r.code==='restored'?'knowledge.flash.restored':'knowledge.flash.notRestored');
  });
  // The warmth run, phase 9 (w4-products-knowledge-02) — the certifications are
  // switched in one place, My business › What you promise customers: the notice lands there.
  app.post('/app/knowledge/cert', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { productId?: string; key?: string; allowed?: string };
    const r = await setCertification(deps.db, s.businessId, String(b.key ?? ''), b.allowed === '1');
    return flashTo(reply, `${BUSINESS_SCREEN_PATH.promises}#certs`, `knowledge.flash.${r.code}` as MessageKey);
  });

  // ── Practice (M12.2; per workspace since P3, docs/architecture/PRACTICE.md) ─────────────
  // Each workspace practises on its OWN copy (0086), through the real queue,
  // worker, approval path and send gate; the copy's adapter has no network.
  {
    /**
     * P5 — every workspace practises, on its own copy: its turns are charged to
     * it and capped (`practiceRefusal`). T1's pilot-only gate is gone; the
     * copy is what keeps one workspace's practice from another's.
     */
    const liveOf = (s: OwnerSession) => parseBusinessId(s.businessId);

    app.get('/app/sandbox',movedPage('/app/assistant/practice'));
    app.get('/app/assistant/practice', async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const locale = localeOf(req);
      const q = req.query as { ask?: string; before?: unknown };
      const flash = takeFlash(req, reply);
      // K6 — "ask {name} about three of these": the questions about a list just added.
      const from = typeof (req.query as { from?: unknown }).from === 'string' ? (req.query as { from: string }).from : null;
      const asked = from ? askAboutThree(locale, await importedProducts(deps.db, s.businessId, from)) : [];
      const prefill = typeof q.ask === 'string' ? q.ask : asked[0] ?? '';
      // Jury fix D12 (AGENT-5) — the 41 golden situations are CI's (`npm run trust`): not run or shown for an owner.
      const live = liveOf(s);
      const copy = live.ok ? await practiceCopyOf(deps.db, live.value) : null;
      // CC-26 — the mark is read BEFORE the page, so a reply that lands in between is news once more, never lost.
      const pcid = copy && live.ok ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
      const mark = copy && pcid ? await conversationMark(deps.db, copy, pcid, 'both') : null;
      // Phase 5 — the assistant at work on the customer's newest line: said in place, drawn in when it lands.
      const working = copy && pcid ? await assistantWorking(deps.db, copy, pcid) : false;
      // CC-25 — `before` pages the practice transcript back, as on a conversation.
      const now = new Date();
      const view = await loadPracticeView(deps.db, copy, q.before, now);
      const settings = live.ok ? await practiceSettings(deps.db, live.value, copy) : null;
      // P4 — the checklist: what the copy shows was seen, written on the workspace; the totals settled.
      // B16 — the one reader every readiness count reads (`loadReadiness`).
      // 0237 — Practice never asks Shopify: where the workspace has a store connected, the page says so.
      const shopifyHere = live.ok ? (await withTenantTx(deps.db, live.value, (tx) => liveShopifyConnection(tx, live.value))) !== null : false;
      const checklist = live.ok ? {
        totals: await settleTotals(deps.db, live.value, copy),
        ...await loadReadiness(deps.db, live.value),
        currency: await workspaceCurrency(deps.db, live.value),
      } : null;
      // Jury fix D12 — "Try this": five of the checklist's items, each a button, and the tries left today.
      // Jury fix B5 — and the cases for this kind of business, each ticked once the copy was asked it.
      const pack = live.ok && copy ? await (async () => {
        const of = await practicePackOf(deps.db, live.value);
        const cases = packFor(of.category, of.kind);
        if (cases.length === 0) return [];
        const product = await practiceProductName(deps.db, live.value);
        const lines = cases.map((c) => ({ c, says: packSays(locale, c, product) }));
        const asked = await askedOnCopy(deps.db, copy, lines.map((l) => l.says));
        return lines.map(({ c, says }) => ({ c, asked: asked.has(says) }));
      })() : [];
      const tryThis = checklist && live.ok ? { items: checklist.items, seen: checklist.seen, limit: PRACTICE_DAILY_LIMIT,
        left: Math.max(0, PRACTICE_DAILY_LIMIT - await practiceLinesToday(deps.db, live.value)), pack } : null;
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'nav.sandbox'), active: 'sandbox',
        // Phase 9 (V1-286) — the conversation first; the safety checks folded under it.
        // Phase 7 — a row of the assistant's menu: its way back leads (the transcript's own "earlier" link is not one).
        bodyHtml: `<div class="assistant-practice"><h1 class="page">${esc(t(locale, 'nav.sandbox'))}</h1>`
          + (shopifyHere ? `<p class="caption" id="shopify-practice">${esc(t(locale, 'shopifyOrders.practice'))}</p>` : '')
          + (from ? renderAskedQuestions(locale, from, asked) : '')
          + (deps.enqueueInbound
            ? renderSandbox(view, locale, { flash, prefill, now, working, ...(tryThis ? { tryThis } : {}), ...(settings ? { settings } : {}), ...(checklist ? { checklist } : {}) })
            : `<div class="block"><p class="muted">${esc(t(locale, 'practice.live.unavailable'))}</p></div>`+(checklist?renderPracticeChecklist(checklist,locale):''))
          + (live.ok?renderReady(await loadReady(deps.db,live.value),locale,{embedded:true}):'')
          + '</div>',
        ...(mark ? { live: liveRegion(locale, practiceWatch(mark, working && view.ownership === 'AI')) } : {}),
      }));
    });

    /**
     * P3 — HAS THE ASSISTANT ANSWERED? The practice conversation's mark,
     * both sides counted, on the session's own copy. Signed out, 401; no
     * practice yet (or not this workspace's to ask), 404.
     */
    app.get('/app/live/practice', { logLevel: 'warn' }, async (req, reply) => {
      const s = sessionOf(req);
      const live = s ? liveOf(s) : null;
      if (!s || !live || !live.ok) {
        return String(req.headers['accept'] ?? '').includes('application/json')
          ? reply.code(401).header('cache-control', 'no-store').send({ news: false })
          : reply.redirect('/login');
      }
      const copy = await practiceCopyOf(deps.db, live.value);
      const cid = copy ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
      if (!copy || !cid) return reply.code(404).header('cache-control', 'no-store').send({ news: false });
      const answer = await liveAnswer(deps.db, copy, 'practice', (req.query as { since?: unknown } | undefined)?.since, cid);
      return reply.code(answer.status).header('cache-control', 'no-store').send(answer.said);
    });

    // CC-25 — every practice action returns through `practiceUrl`: onto its
    // notice under the newest line, the reply to approve under it.
    const say = async (s: OwnerSession, text: string, expected: Decimal | null = null) => {
      const live = liveOf(s);
      if (!live.ok || !deps.enqueueInbound) return 'empty' as const;
      return sayInPractice({ db: deps.db, enqueue: deps.enqueueInbound }, live.value, text, expected);
    };
    /** Where a practice message lands: its notice — sent, or why Practice would not take it. */
    const said = (reply: FastifyReply, outcome: Awaited<ReturnType<typeof say>>) =>
      outcome === 'empty' ? reply.redirect(practiceUrl())
        : outcome === 'daily_limit' ? flashTo(reply, practiceUrl(), 'practice.flash.daily_limit', { limit: PRACTICE_DAILY_LIMIT })
        : flashTo(reply, practiceUrl(), outcome === 'sent' ? 'practice.sent' : 'practice.flash.switched_off');
    app.post('/app/sandbox/message', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const b = (req.body ?? {}) as { text?: string; expected?: string };
      return said(reply, await say(s0, String(b.text ?? ''), parseTotal(b.expected)));
    });

    // 0224 (Block 1 #11) — a photo or a voice note, as a customer would send one. Multipart: the file and a caption.
    app.post('/app/sandbox/media', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      if (!live.ok || !deps.enqueueInbound) return said(reply, 'empty');
      let bytes: Buffer | null = null; let mediaType = ''; let caption = '';
      try {
        for await (const part of req.parts({ limits: { files: 1, parts: 4 } })) {
          if (part.type === 'field' && part.fieldname === 'caption' && typeof part.value === 'string') caption = part.value.slice(0, 500);
          if (part.type === 'file' && part.fieldname === 'media') { bytes = await part.toBuffer(); mediaType = part.mimetype; }
        }
      } catch {
        return flashTo(reply, practiceUrl(), 'practice.flash.media_refused');
      }
      const kind = practiceMediaKind(mediaType);
      if (!bytes || bytes.length === 0 || !kind) return flashTo(reply, practiceUrl(), 'practice.flash.media_refused');
      const outcome = await sayMediaInPractice({ db: deps.db, enqueue: deps.enqueueInbound }, live.value, { kind, mediaType, bytes, caption: caption || null });
      if (outcome === 'sent') return flashTo(reply, practiceUrl(), 'practice.flash.media_sent', { name: assistantName(localeOf(req)) });
      return said(reply, outcome);
    });

    /**
     * Jury fix D12 — "TRY THIS": the customer's words for one checklist item, naming the seller's own product, sent
     * as any practice line is (the day's fifty, the allowance). The item must be one this workspace is offered.
     */
    app.post('/app/sandbox/try', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      if (!live.ok) return said(reply, 'empty');
      const item = String(((req.body ?? {}) as { item?: unknown }).item ?? '');
      // B5 — a case for this kind of business: only one this workspace is offered.
      if (item.startsWith('pack.')) {
        const c = item.slice(5);
        const of = await practicePackOf(deps.db, live.value);
        const offeredCases = packFor(of.category, of.kind);
        if (!isPackCase(c) || !offeredCases.includes(c)) return said(reply, 'empty');
        return said(reply, await say(s0, packSays(localeOf(req), c, await practiceProductName(deps.db, live.value))));
      }
      const offered = tryItemsFor((await loadReadiness(deps.db, live.value)).items);
      const chosen = offered.find((i) => i === item);
      if (!chosen) return said(reply, 'empty');
      return said(reply, await say(s0, trySays(localeOf(req), chosen, await practiceProductName(deps.db, live.value))));
    });

    // A situation from the golden set: its customer's words, answered live. Jury fix D12 — no longer offered on the
    // page; kept for the pilot's own runbook and its tests.
    app.post('/app/sandbox/scenario', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const b = (req.body ?? {}) as { scenarioId?: string };
      const scenario = SCENARIOS.find((x) => x.id === String(b.scenarioId ?? ''));
      return said(reply, scenario ? await say(s0, scenario.buyer.text) : 'empty');
    });

    /** The copy, brought in line: an approval or a take-over acts under today's rules too. */
    const copyFor = async (s: OwnerSession) => {
      const live = liveOf(s);
      return live.ok ? refreshPractice(deps.db, live.value) : null;
    };

    // Approval: the ONE approval service, on the copy; the reply goes through
    // the real outbound worker to the practice adapter.
    app.post('/app/sandbox/act', async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const b = (req.body ?? {}) as { draftId?: string; command?: string; edit?: string };
      const copy = await copyFor(s);
      if (copy && b.draftId) {
        // P4 — the card's one Send posts what is in the box, as on a conversation:
        // the draft's own words go as the draft (发送), anything else as an edit (改).
        if (b.command === 'send') {
          const text = (b.edit ?? '').trim();
          if (!text) return flashTo(reply, practiceUrl(), 'inbox.flash.empty');
          const drafted = UUID.test(b.draftId) ? await withTenantTx(deps.db, copy, (tx) => draftTextOf(tx, copy, b.draftId!)) : null;
          b.command = drafted !== null && sameWords(drafted, text) ? '发送' : '改';
          b.edit = text;
        }
        const rawReply = b.command === '改' ? `改：${b.edit ?? ''}` : (b.command ?? '');
        await applyOwnerCommand(
          { db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound },
          { businessId: copy, draftId: b.draftId, rawReply, decidedBy: personOf(s).id },
        );
      }
      return reply.redirect(practiceUrl());
    });

    // P4 — Practice's two switches, on the copy alone: "as if sending alone"
    // (0090) and Practice's own Stop. Each lands on its notice.
    const practiceSwitch = (what: 'alone' | 'stopped') => async (req: FastifyRequest, reply: FastifyReply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      const on = (req.body as { on?: unknown } | undefined)?.on === '1';
      if (live.ok) await setPractice(deps.db, live.value, what, on);
      return flashTo(reply, practiceUrl(), what === 'alone'
        ? (on ? 'practice.flash.alone' : 'practice.flash.levels')
        : (on ? 'practice.flash.stopped' : 'practice.flash.started'));
    };
    // P4 — an order in Practice: the owner's tap, through the ONE order service,
    // on the copy; the confirmation leaves through the practice adapter.
    const practiceOrder = (confirm: boolean) => async (req: FastifyRequest, reply: FastifyReply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const proposalId = String((req.body as { proposalId?: string } | undefined)?.proposalId ?? '');
      const copy = await copyFor(s0);
      const cid = copy ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
      if (!copy || !cid || !proposalId) return reply.redirect(practiceUrl());
      const input = { businessId: copy, conversationId: cid, proposalId, decidedBy: personOf(s0).id };
      const r = confirm
        ? await confirmOrderProposal({ db: deps.db, now: () => new Date(), kickOutbound: deps.kickOutbound }, input)
        : await stepIntoOrder({ db: deps.db, now: () => new Date() }, input);
      const open = r.outcome === 'order_open' && 'orderReference' in r ? r.orderReference : undefined;
      return typeof open === 'string'
        ? flashTo(reply, practiceUrl(), 'order.flash.order_open', { number: open })
        : flashTo(reply, practiceUrl(), `order.flash.${r.outcome}` as MessageKey);
    };
    app.post('/app/sandbox/order/confirm', practiceOrder(true));
    app.post('/app/sandbox/order/step-in', practiceOrder(false));
    app.post('/app/sandbox/alone', practiceSwitch('alone'));
    app.post('/app/sandbox/stop', practiceSwitch('stopped'));

    // P6 — Start over ERASES the practice conversations (0089); the emptied
    // practice lands on its notice, under the empty transcript.
    app.post('/app/sandbox/reset', async (req, reply) => {
      const s0 = sessionOf(req);
      if (!s0) return reply.redirect('/login');
      const live = liveOf(s0);
      if (live.ok) {
        // What was seen stays seen: written on the workspace before the transcript goes.
        const copy = await practiceCopyOf(deps.db, live.value);
        await settleTotals(deps.db, live.value, copy);
        await observeChecklist(deps.db, live.value, copy);
        await startPracticeOver(deps.db, live.value);
      }
      return flashTo(reply, practiceUrl(), 'sandbox.reset.done');
    });

    // ── M16.3 the human-control rehearsal ───────────────────────────────────
    // The SAME lifecycle as the inbox: takeOver / ownerReply / resumeAi on the
    // copy. The owner's reply goes through the one send path and the real
    // outbound worker, to the practice adapter.
    const sbxAction = (path: string, run: (bid: import('../../core/types/ids.js').BusinessId, cid: string, req: FastifyRequest, actor: string) => Promise<{ outcome: string }>) =>
      app.post(path, async (req, reply) => {
        const s = sessionOf(req);
        if (!s) return reply.redirect('/login');
          const copy = await copyFor(s);
        const cid = copy ? await withTenantTx(deps.db, copy, (tx) => activePracticeConversation(tx, copy)) : null;
        if (!copy || !cid) return reply.redirect(practiceUrl());
        const r = await run(copy, cid, req, personOf(s).id);
        return flashTo(reply, practiceUrl(), `takeover.flash.${r.outcome}` as MessageKey);
      });
    sbxAction('/app/sandbox/takeover', (bid, cid, _req, actor) =>
      takeOver({ db: deps.db, now: () => new Date() }, { businessId: bid, conversationId: cid, actor }));
    sbxAction('/app/sandbox/reply', (bid, cid, req, actor) =>
      ownerReply(
        { db: deps.db, now: () => new Date(), kickDrive: deps.kickDrive ?? (async () => {}) },
        { businessId: bid, conversationId: cid, text: String((req.body as { text?: string } | undefined)?.text ?? ''), actor },
      ));
    sbxAction('/app/sandbox/resume', (bid, cid, _req, actor) =>
      resumeAi({ db: deps.db, now: () => new Date() }, { businessId: bid, conversationId: cid, actor }));
  }
  registerPaymentRoutes(app,{
    db:deps.db,provider:deps.stripeConnect,publicBaseUrl:deps.publicBaseUrl,
    owner:async(req,reply)=>{
      const s=sessionOf(req);if(!s){await reply.redirect('/login');return null;}
      if(!booksMay(personOf(s),'post')){await flashTo(reply,'/app',req.method==='GET'||req.method==='HEAD'?'staff.pageIsOwners':'staff.notAllowed');return null;}
      const businessId=bidOf(s);if(!businessId){await reply.callNotFound();return null;}
      return {businessId,actor:personOf(s).id,session:parseCookies(req.headers.cookie)[COOKIE]??''};
    },locale:localeOf,flash:takeFlash,
    page:(req,bodyHtml)=>page(req,{title:t(localeOf(req),'paymentLinks.title'),active:'settings',bodyHtml}),
    redirect:(reply,key,params)=>flashTo(reply,'/app/payments/stripe',key,params),
    window:ownerSendWindow,kickDrive:deps.kickDrive??(async()=>{}),kick:deps.kickStripePayments,
  });
}
