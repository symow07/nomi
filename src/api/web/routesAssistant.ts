import * as show from './values.js';
import { readFollowUpRule } from '../../core/conversation/followUps.js';
import { followUpRule, saveFollowUpRule, cancelFollowUp, type FollowUpRun } from '../../db/followUps.js';
import { dailyAssistantScreen } from './assistantArea.js';
import { renderNameIdentity } from './assistants.js';
import { SETTINGS_MOVES, assistantMoved } from './settingsNavigation.js';
import { GO_LIVE_PATH } from '../../db/goLive.js';
import { CAPABILITIES, type Capability } from '../../core/conversation/autonomy.js';
import { earnedRung } from '../../db/ramp.js';
import { rungOf, rungOfLevel } from '../../core/trust/ramp.js';
import type { FastifyInstance } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx, lockConversation } from '../../db/client.js';
import { tenantRepos } from '../../db/repos.js';
import { issueProofLink, revokeProofLink, loadProofLinkState } from './proof.js';
import {
  PRICES_PATH,
} from './priceRules.js';
import {
  loadAssistants,
} from './assistants.js';
import { renderFollowUpsPage, FOLLOW_UPS_PAGE } from './employee.js';
import { loadEmployee, renderEmployee, screenHref, NAME_HOME, PERMISSIONS_SAVE, type PermissionsExtra } from './employee.js';
import { loadCustomerFile, renderCustomerFile, renameBuyer, customerFileTitle } from './conversations.js';
import { liftOptOut, recordOwnersOptOut } from '../../db/optOuts.js';
import { autonomyReleased } from '../../core/conversation/disclosure.js';
import { aloneNow } from '../../core/conversation/aloneNow.js';
import { promoteCapability, revokeCapability, chooseAutonomyLevel } from '../../pipeline/capability.js';
import { isAutonomyLevel, levelOf, type AutonomyLevel } from '../../core/conversation/autonomyLevel.js';
import { defaultAssistantName } from '../../core/owner/assistants.js';
import { answerSpotCheck } from '../../pipeline/spotChecks.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import {
  conversationUrl,
  MERGED_INTO_BUYERS,
  missingPage,
  ASSISTANT_HOME,
} from './layout.js';
import { type Flash } from './flash.js';
import { buyerDeletionNote, BUYER_NOTE_MAX } from './dataRights.js';
import { eraseCustomerNow, erasureNotice, renderEraseAsk } from './erasure.js';
import { dismissDeletionAsk } from '../../db/deletionAsks.js';
import { samePersonOf } from '../../db/samePerson.js';
import { markLedgerMailed } from '../../db/erasureMail.js';
import { type OwnerSession } from './session.js';
import { type Locale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import {
  ledgerIds,
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerAssistantRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    UUID,
    customerActionHref,
    facts,
    flashTo,
    localeOf,
    movedPage,
    ownerOnly,
    page,
    personOf,
    sentBack,
    sessionOf,
    takeFlash,
  } = kit;

    // THE WARMTH RUN, phase 7 — the landing: the name, how much the assistant
  // does alone (the control, whole), and the menu. THE ADVISOR RUN (2026-10-06) —
  // one level into Settings (`ASSISTANT_HOME`), its first row; the rail's slot is the advisor's.
  /**
   * The settings overhaul (rule 104) — Reply permissions, drawn: the profile, the follow-up rule as it stands (or as
   * a refused Save typed it), for this viewer.
   */
  const permissionsBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, extra: PermissionsExtra = {}): Promise<string> => {
    const e = await loadEmployee(deps.db, s.businessId);
    const rule = extra.followUps ?? await withTenantTx(deps.db, s.businessId as BusinessId, tx => followUpRule(tx, s.businessId));
    return renderEmployee(e, locale, flash, personOf(s), { ...extra, followUps: rule });
  };
  app.get(ASSISTANT_HOME, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.permissions'), active: 'settings', bodyHtml: await permissionsBody(s, locale, takeFlash(req, reply)),
    }));
  });
  /** What a follow-up form typed, as a rule the page can draw again when the Save is refused. */
  const typedFollowUp = (input: { enabled?: unknown; delayDays?: unknown; wording?: unknown }) => ({
    enabled: input.enabled === '1', delayDays: /^[1-7]$/.test(String(input.delayDays)) ? Number(input.delayDays) : 2,
    wording: typeof input.wording === 'string' ? input.wording : '',
  });
  // The follow-up rule alone: the address the older form posted to, which still answers (rule 104: POST paths stay).
  // Jury fix D6 — the follow-up rule is a page of its own, with its own Save; Reply permissions links to it.
  app.get(FOLLOW_UPS_PAGE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const rule = await withTenantTx(deps.db, s.businessId as BusinessId, tx => followUpRule(tx, s.businessId));
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'perm.d6.followUps'), active: 'settings', bodyHtml: renderFollowUpsPage(locale, takeFlash(req, reply), rule, personOf(s)),
    }));
  });
  app.post(FOLLOW_UPS_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', FOLLOW_UPS_PAGE); if (!s) return reply;
    const input = (req.body ?? {}) as { enabled?: unknown; delayDays?: unknown; wording?: unknown };
    const parsed = readFollowUpRule(input);
    if (!parsed.ok) return sentBack(req, reply, 'settings',
      renderFollowUpsPage(localeOf(req), null, typedFollowUp(input), personOf(s), parsed.reason));
    await withTenantTx(deps.db, s.businessId as BusinessId, tx => saveFollowUpRule(tx, s.businessId, parsed.rule, new Date()));
    return flashTo(reply, FOLLOW_UPS_PAGE, 'followUp.flash.saved');
  });
  app.post('/app/inbox/:conversationId/follow-ups/:runId/skip', async (req, reply) => {
    const { conversationId, runId } = req.params as { conversationId: string; runId: string };
    const here = UUID.test(conversationId) ? conversationUrl(conversationId) : '/app/inbox';
    const s = await ownerOnly(req, reply, 'capability_grant', here); if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(conversationId) || !UUID.test(runId)) return reply.redirect(here);
    const skipped = await withTenantTx(deps.db, bid.value, async tx => {
      await lockConversation(tx, conversationId);
      const run = (await sql<FollowUpRun>`select * from follow_up_runs where business_id = ${bid.value}::uuid
        and conversation_id = ${conversationId}::uuid and id = ${runId}::uuid
        and state in ('scheduled', 'draft', 'window_closed') for no key update skip locked`.execute(tx)).rows[0];
      return run ? cancelFollowUp(tx, run, 'owner_skipped', true) : false;
    });
    return flashTo(reply, here, skipped ? 'followUp.flash.skipped' : 'followUp.flash.changed');
  });
  // The settings overhaul (rule 104) — Settings › Assistant › Name and identity: the name customers read (confirmed
  // by its own act), one assistant's name, job and voice with the page's one Save (`?edit=` names another), who
  // answers, and adding one. "How sending without you works" is cut as a page (SETTINGS_MOVES sends it to Reply
  // permissions); the other former screens are sections of Reply permissions or pages of the Assistant area.
  app.get(NAME_HOME, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const flash = takeFlash(req, reply);
    const viewer = personOf(s);
    const e = await loadEmployee(deps.db, s.businessId);
    const edit = String((req.query as { edit?: unknown }).edit ?? '');
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.identity'), active: 'settings',
      bodyHtml: renderNameIdentity({ named: e.assistantNamed, pending: (e.pendingName ?? '').trim() || defaultAssistantName(locale) },
        viewer.isOwner ? await loadAssistants(deps.db, s.businessId) : [], locale, flash, viewer, UUID.test(edit) ? edit : null),
    }));
  });
  // G4 / R2 — the workspace's own rung, in its own transaction; a failure reads as none.
  const rungFor = async (businessIdRaw: string): Promise<0 | 1 | 2> => {
    const b = parseBusinessId(businessIdRaw);
    if (!b.ok) return 0;
    return withTenantTx(deps.db, b.value, (tx) => earnedRung(tx)).catch(() => 0 as const);
  };
  const KINDS = `${ASSISTANT_HOME}#reply-types`;
  const capAction = (verb: string, run: (biz: string, cap: string, actor: string) => Promise<{ code: import('../../pipeline/capability.js').CapabilityFlash }>) =>
    app.post(`${ASSISTANT_HOME}/capability/:capability/${verb}`, async (req, reply) => {
      // OWNER ONLY: deciding what Nomi may do unsupervised is the trust ladder
      // itself, and it is her judgement about her own business risk.
      const s = await ownerOnly(req, reply, 'capability_grant', ASSISTANT_HOME);
      if (!s) return reply;
      const cap = (req.params as { capability: string }).capability;
      // A name that is not a capability is an address that does not exist (it was a 500: the write below threw).
      if (!(CAPABILITIES as readonly string[]).includes(cap)) return reply.callNotFound();
      // The single-capability grant is the same decision as a level, so it is
      // held to the same gate. Taking one back is never refused.
      if (verb === 'promote' && !(deps.autonomyReleased ?? autonomyReleased)()) {
        return flashTo(reply, KINDS, 'autonomy.flash.notReleased');
      }
      // G4 / R2 — and a workspace that signed itself up grants nothing past its rung.
      // (confirm_order is refused by the grant itself.)
      const need = rungOf(cap as Capability);
      if (verb === 'promote' && need <= 2 && need > await rungFor(s.businessId)) {
        return flashTo(reply, KINDS, 'autonomy.flash.notEarned');
      }
      const r = await run(s.businessId, cap, personOf(s).id);
      // Back to the table the buttons are in (Reply permissions › Each kind of reply), its notice at the top.
      return flashTo(reply, KINDS, `employee.flash.${r.code}` as MessageKey);
    });
  // T1 — how much she does on her own is the owner's choice, from day one. The
  // same gate as a single grant: it is the same decision, made for several at once.
  /**
   * Why a level may not be chosen, or null. The native-review gate, enforced where the choice is SAVED rather than
   * only where it is shown: a page that hides a control is a suggestion; a route that refuses it is the rule.
   * `waits` is always allowed: it is the setting that sends nothing without her, so nothing unreviewed can reach a
   * buyer through it — and it is how she takes back what she gave. G4 (0102) — and in a workspace that signed itself
   * up, sending alone is earned, not chosen; `waits` is never refused.
   */
  const levelRefusal = async (businessId: string, level: AutonomyLevel): Promise<MessageKey | null> =>
    level !== 'waits' && !(deps.autonomyReleased ?? autonomyReleased)() ? 'autonomy.flash.notReleased'
      : rungOfLevel(level) > await rungFor(businessId) ? 'autonomy.flash.notEarned' : null;
  /** The level, chosen (`chooseAutonomyLevel`, unchanged): the notice to show, or null when it did not save. */
  const chooseLevel = async (s: OwnerSession, level: AutonomyLevel): Promise<MessageKey | null> => {
    const r = await chooseAutonomyLevel(deps.db, s.businessId, level, personOf(s).id)
      .catch(() => ({ ok: false, changed: 0 }));
    if (!r.ok) return null;
    // V1-417 — the notice says what happens now, by the page's own answer (`aloneNow`).
    const held = level !== 'waits' && await loadEmployee(deps.db, s.businessId)
      .then((e) => aloneNow({ capabilities: e.capabilities, released: (deps.autonomyReleased ?? autonomyReleased)(), named: e.assistantNamed,
        ...(e.earned === undefined ? {} : { earned: e.earned }), stopped: e.stopped === true, silenced: e.silenced === true }).hold !== null)
      .catch(() => false);
    return held ? 'autonomy.flash.savedHeld' : 'autonomy.flash.saved';
  };
  // The level alone: the address the older form posted to; "Set every reply to wait for me" and "Choose this level
  // again" on Reply permissions still post here.
  app.post(`${ASSISTANT_HOME}/autonomy`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', ASSISTANT_HOME);
    if (!s) return reply;
    const level = String((req.body as { level?: string } | undefined)?.level ?? '');
    if (!isAutonomyLevel(level)) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, 'people.flash.failed');
    const refused = await levelRefusal(s.businessId, level);
    if (refused) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, refused);
    return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, await chooseLevel(s, level) ?? 'people.flash.failed');
  });
  /**
   * The settings overhaul (rule 104) — REPLY PERMISSIONS' ONE SAVE: the level and the follow-up rule, the page's
   * fields. Everything is checked first, by the checks the two older routes make (`levelRefusal`,
   * `readFollowUpRule`); a refusal draws the page again with everything typed kept and the reason under its field;
   * then the two saves that were always called are called (`chooseAutonomyLevel`, `saveFollowUpRule`).
   *
   * The level is chosen only when it was CHOSEN: the form carries the level the page was drawn with (`level_was`),
   * and a Save that leaves that level ticked while it is still the one set changes nothing about it. Choosing a
   * level, even the same one, is the owner deciding again (it ends a language's withdrawal and restamps the choice,
   * `chooseAutonomyLevel`), so a Save that only edits the follow-up words must not do it by the way; the page offers
   * "Choose this level again" where that is wanted. No level sent (none of the three applies and none was ticked, or
   * the workspace is offered none) leaves every kind as it is.
   */
  app.post(PERMISSIONS_SAVE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'capability_grant', ASSISTANT_HOME);
    if (!s) return reply;
    const input = (req.body ?? {}) as { level?: unknown; level_was?: unknown; enabled?: unknown; delayDays?: unknown; wording?: unknown; part?: unknown };
    // Jury fix D6 — the page's Save now carries the levels alone (the follow-ups have their own page): the rule is
    // left exactly as it is. A form drawn before the split still sends both, and both are saved as before.
    const levelsOnly = input.part === 'levels';
    const sent = typeof input.level === 'string' ? input.level : '';
    if (sent !== '' && !isAutonomyLevel(sent)) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, 'people.flash.failed');
    const level = sent !== '' && isAutonomyLevel(sent) ? sent : null;
    const set = level === null ? null : await loadEmployee(deps.db, s.businessId)
      .then((e) => levelOf(Object.fromEntries(e.capabilities.map((c) => [c.capability, c.mode]))));
    const chosen = level !== null && !(level === input.level_was && level === set);
    const refused = chosen ? await levelRefusal(s.businessId, level) : null;
    const parsed = levelsOnly ? { ok: true as const, rule: null } : readFollowUpRule(input);
    if (refused || !parsed.ok) return sentBack(req, reply, 'settings', await permissionsBody(s, localeOf(req), null, {
      ...(parsed.ok ? (parsed.rule ? { followUps: parsed.rule } : {}) : { followUps: typedFollowUp(input) }), followUpError: parsed.ok ? null : parsed.reason, level, levelError: refused,
    }));
    let said: MessageKey = 'followUp.flash.saved';
    if (chosen) {
      const saved = await chooseLevel(s, level);
      if (!saved) return flashTo(reply, `${ASSISTANT_HOME}#on-her-own`, 'people.flash.failed');
      said = saved;
    }
    if (parsed.rule) { const rule = parsed.rule; await withTenantTx(deps.db, s.businessId as BusinessId, tx => saveFollowUpRule(tx, s.businessId, rule, new Date())); }
    else if (!chosen) said = 'perm.d6.flash.unchanged';
    return flashTo(reply, ASSISTANT_HOME, said);
  });
  capAction('promote', (b, c, actor) => promoteCapability(deps.db, b, c, actor));
  capAction('revoke', (b, c, actor) => revokeCapability(deps.db, b, c, actor));

  // THE ADVISOR RUN — the assistant's page moved into Settings. Its old address still arrives: a bookmark,
  // an alert's link, a tab left open. A page is sent on (302, as /app/conversations is; the browser keeps the
  // #part); a form posted from a page drawn before the move goes on as itself, method and fields kept (308),
  // to the one handler above — so nothing posted to the old address is lost, and nothing is handled twice.
  // Signed out, they say nothing of where anything moved: the sign-in first, like every other /app route (M35).
  app.get('/app/employee', async (req, reply) => sessionOf(req) ? reply.redirect(ASSISTANT_HOME, 302) : reply.redirect('/login'));
  app.get('/app/employee/*', (req, reply) => {
    const suffix=(req.params as {'*':string})['*'];
    return movedPage(dailyAssistantScreen(suffix) ?? assistantMoved(`/app/settings/${'assistant'}/${suffix}`) ?? ASSISTANT_HOME)(req,reply);
  });
  app.post('/app/employee/*', async (req, reply) => !sessionOf(req) ? reply.redirect('/login')
    : reply.redirect(assistantMoved(`/app/settings/${'assistant'}/${(req.params as { '*': string })['*']}`) ?? ASSISTANT_HOME, 308));

  // ── M34.7 抽查: the owner answers a spot check ────────────────────────────
  // The buttons post the wire words parseSpotCheckReply already understands
  // (好 / 有问题) and the correction box posts whatever she typed — the same
  // shape as the inbox's draft actions, and the reason that parser needed no
  // change to become reachable.
  app.post(`${ASSISTANT_HOME}/spot-check/:id`, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const answer = String((req.body as { answer?: string } | undefined)?.answer ?? '');
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect(ASSISTANT_HOME);
    const r = await withTenantTx(deps.db, bid.value, (tx) => answerSpotCheck(tx, bid.value, id, answer));
    const key = !r.answered ? 'spotcheck.flash.gone'
      : r.verdict === 'correct' ? 'spotcheck.flash.ok'
      : r.verdict === 'serious' ? 'spotcheck.flash.problem'
      : 'spotcheck.flash.fixed';
    // Phase 7 — back to the checks, where the next one waits (or the screen says none do).
    return flashTo(reply, '/app/assistant/review', key as MessageKey);
  });

  // ── M35.1 · the owner issues and revokes the buyer's proof link ───────────
  //
  // It lives on the conversation because that is where the quote lives. Both
  // actions are audited on the conversation like every other owner action, and
  // both go through the same session guard as the rest of /app.
  const proofAction = (
    verb: string,
    run: (biz: string, cid: string) => Promise<{ code: 'issued' | 'revoked' | 'failed' }>,
  ) =>
    app.post(`/app/inbox/:conversationId/proof${verb}`, async (req, reply) => {
      const sess = sessionOf(req);
      if (!sess) return reply.redirect('/login');
      const cid = (req.params as { conversationId: string }).conversationId;
      const r = await run(sess.businessId, cid);
      return flashTo(reply, conversationUrl(cid), `proof.owner.flash.${r.code}` as MessageKey);
    });

  proofAction('', async (biz, cid) => {
    const bid = parseBusinessId(biz);
    if (!bid.ok) return { code: 'failed' as const };
    const quoteId = await withTenantTx(deps.db, bid.value, (tx) =>
      loadProofLinkState(tx, cid).then((p) => p.quoteId));
    if (!quoteId) return { code: 'failed' as const };
    const issued = await issueProofLink(deps.db, biz, quoteId);
    if (!issued) return { code: 'failed' as const };
    await withTenantTx(deps.db, bid.value, (tx) =>
      tenantRepos(tx, bid.value).events.append(cid as never, 'proof_issued', { quoteId }));
    return { code: 'issued' as const };
  });

  proofAction('/revoke', async (biz, cid) => {
    const bid = parseBusinessId(biz);
    if (!bid.ok) return { code: 'failed' as const };
    const state = await withTenantTx(deps.db, bid.value, (tx) => loadProofLinkState(tx, cid));
    if (!state.token) return { code: 'failed' as const };
    const r = await revokeProofLink(deps.db, biz, state.token);
    if (!r.revoked) return { code: 'failed' as const };
    await withTenantTx(deps.db, bid.value, (tx) =>
      tenantRepos(tx, bid.value).events.append(cid as never, 'proof_revoked', { quoteId: state.quoteId }));
    return { code: 'revoked' as const };
  });

  // The old list is now the complete Customers directory. A signed-in, temporary redirect carries its search.
  app.get(MERGED_INTO_BUYERS, async (req, reply) => {
    if (!sessionOf(req)) return reply.redirect('/login');
    const q = (req.query as { q?: unknown } | undefined)?.q;
    const typed = typeof q === 'string' ? q.trim() : '';
    return reply.redirect(typed ? `/app/customers?q=${encodeURIComponent(typed)}` : '/app/customers');
  });

  // ── M9.7 the buyer's own page: what is known about one buyer ──────────────
  app.get('/app/conversations/:conversationId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const bid = parseBusinessId(s.businessId);
    const linked = bid.ok && UUID.test(conversationId) ? (await withTenantTx(deps.db, bid.value, (tx) =>
      sql<{client_id:string|null}>`select client_id::text from conversations where id = ${conversationId}::uuid
        and business_id = ${bid.value}::uuid and not owner_testing`.execute(tx))).rows[0] : null;
    if (!linked) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title:t(locale,'nav.customers'),active:'customers',
      bodyHtml:missingPage(locale,t(locale,'conv.notFound'),{href:'/app/customers',label:t(locale,'customers.back')}),
    }));
    if (linked.client_id) return movedPage(`/app/customers/${encodeURIComponent(linked.client_id)}?conversation=${encodeURIComponent(conversationId.toLowerCase())}`)(req, reply);
    // Keep the old clientless file contract; there is no client ID to manufacture for a canonical record.
    const file = await loadCustomerFile(deps.db, s.businessId, conversationId);
    if (!file) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.inbox'), active: 'inbox',
      bodyHtml: missingPage(locale, t(locale, 'conv.notFound'), { href: '/app/inbox', label: t(locale, 'inbox.detail.back') }),
    }));
    const flash = takeFlash(req, reply);
    return reply.type('text/html; charset=utf-8').send(page(req, {
      title: customerFileTitle(locale, file), active: 'inbox',
      bodyHtml: renderCustomerFile(file, locale, new Date(), flash, personOf(s)),
    }));
  });

  /**
   * 0126 — the old "Record the request" button. Deleting is now one act
   * (below); a page left open from before posts here and is told so: nothing
   * is recorded, nothing erased.
   */
  app.post('/app/conversations/:conversationId/deletion', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = `/app/conversations/${encodeURIComponent(conversationId)}#deletion`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    return flashTo(reply, here, 'conv.deletion.flash.moved');
  });

  /**
   * 0126 — "DELETE THIS CUSTOMER'S DATA NOW": the request (theirs from chat,
   * one already open, or a new one with the owner's note of how they asked)
   * and the database's erasure, in one transaction (`eraseCustomerNow`).
   * OWNER-ONLY twice: the route (`data_rights`) and the database
   * (`erase_customer` checks the person, and takes the workspace from the
   * transaction — another business's customer cannot be reached). With no
   * script, the first post is answered with a page that asks. After it, the
   * owner lands on Your data, where the request shows as done, and the notice
   * says what went and what stayed. Nothing is sent to the customer (rule 18).
   * The operator is sent the erasure's ledger line, ids only — the copy that
   * outlives a restore.
   */
  app.post('/app/conversations/:conversationId/deletion/erase', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const from = b['from'] === 'data' ? 'data' : 'conversation';
    const here = from === 'data' ? '/app/settings/data#buyers' : `/app/conversations/${encodeURIComponent(conversationId)}#deletion`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    const locale = localeOf(req);
    const raw = String(b['note'] ?? '');
    const checked = raw.trim() === '' ? null : buyerDeletionNote(raw);
    if (checked && !checked.ok) return flashTo(reply, here, 'conv.deletion.flash.note_long', { n: BUYER_NOTE_MAX });
    const note = checked?.ok ? checked.value : null;
    if (b['asked'] !== '1') {
      // With no script: the page that asks. It names who, and what goes and stays.
      const bid = parseBusinessId(s.businessId);
      const buyer = bid.ok && /^[0-9a-f-]{36}$/i.test(conversationId)
        ? await withTenantTx(deps.db, bid.value, async (tx) => {
            const row = (await sql<{ name: string | null; client: string }>`
              select c.display_name as name, c.id::text as client from conversations v join clients c on c.id = v.client_id
               where v.id = ${conversationId}::uuid`.execute(tx)).rows[0];
            return row ? { name: row.name, samePerson: await samePersonOf(tx, row.client) } : undefined;
          }) : undefined;
      if (!buyer) return reply.redirect('/app/inbox');
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'erase.ask.title'), active: 'inbox',
        bodyHtml: renderEraseAsk(locale, { conversationId, buyer: buyer.name, note, from, samePerson: buyer.samePerson }),
      }));
    }
    const r = await eraseCustomerNow(deps.db, s.businessId, conversationId, note, personOf(s).id);
    if (r.outcome === 'not_found') return reply.redirect('/app/inbox');
    if (r.outcome === 'note_missing') return flashTo(reply, here, 'conv.deletion.flash.note_missing');
    if (r.outcome === 'note_long') return flashTo(reply, here, 'conv.deletion.flash.note_long', { n: BUYER_NOTE_MAX });
    if (r.outcome === 'not_owner') return flashTo(reply, here, 'staff.notAllowed');
    if (r.outcome === 'busy') return flashTo(reply, here, 'data.flash.busy');
    if (r.outcome === 'refused') {
      req.log.error({ err: r.error }, 'a customer erasure was refused');
      if (deps.reportError) void deps.reportError(r.error, 'web', { route: 'POST /app/conversations/:conversationId/deletion/erase', businessId: s.businessId });
      return flashTo(reply, here, 'data.flash.eraseRefused');
    }
    facts.evict(s.businessId);
    if (deps.systemMail && deps.legalContact) {
      const mail = erasureNotice('customer', r.lines);
      void deps.systemMail.send({ to: deps.legalContact, ...mail }).then(
        // D12 (0141) — noted once it went; if it did not, the fifteen-minute job sends the lines.
        async (m) => { if (!m.ok) req.log.warn({ reason: m.error }, 'customer erasure notice could not be sent'); else await markLedgerMailed(deps.db, ledgerIds(r.lines)); },
        (e: unknown) => req.log.warn({ err: e }, 'customer erasure notice could not be sent'),
      );
    }
    // What went, then each thing that stayed and why — in the owner's words.
    return flashTo(reply, '/app/settings/data#buyers', [
      { key: 'data.flash.erased' },
      ...(r.samePerson > 0 ? [{ key: 'data.flash.erasedSamePerson' as const, params: { n: show.count(locale, r.samePerson) } }] : []),
      ...(r.ordersKept > 0 ? [{ key: 'data.flash.erasedOrders' as const, params: { n: show.count(locale, r.ordersKept) } }] : []),
      ...(r.doNotContactKept > 0 ? [{ key: 'data.flash.erasedDoNotContact' as const }] : []),
      { key: 'data.flash.erasedRecord' },
    ]);
  });

  /**
   * 0076 — the owner decides a request noted from a message was not a
   * deletion request. Owner-only, like recording one: it is the business's
   * answer to a buyer's legal request. Nothing is deleted and nothing is sent;
   * the row stops waiting and keeps who decided and when.
   */
  app.post('/app/conversations/:conversationId/deletion/dismiss', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = `/app/conversations/${encodeURIComponent(conversationId)}`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    const r = await dismissDeletionAsk(deps.db, s.businessId, conversationId, personOf(s).id);
    return flashTo(reply, here, r === 'dismissed' ? 'conv.deletion.flash.dismissed'
      : r === 'not_waiting' ? 'conv.deletion.flash.not_waiting' : 'data.flash.failed');
  });

  /**
   * 0135 — the customer asked to hear from the business again: only the owner
   * lifts their stop (`messaging_activation` — who may be written to is a
   * go-live condition, rule 11). On the audit trail; the row stays as the
   * record that they once asked.
   */
  app.post('/app/conversations/:conversationId/opt-out/lift', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = customerActionHref(req, `/app/conversations/${encodeURIComponent(conversationId)}`);
    const s = await ownerOnly(req, reply, 'messaging_activation', here);
    if (!s) return reply;
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return reply.redirect('/app/inbox');
    const r = await withTenantTx(deps.db, bid.value, (tx) => liftOptOut(tx, bid.value, { conversationId, actor: personOf(s).id, now: new Date() }));
    return flashTo(reply, `${here}#opt-out`, r === 'lifted' ? 'conv.optOut.flash.lifted' : 'conv.optOut.flash.none');
  });

  /**
   * 0135 — a message that asked to stop and was not caught: anyone looking
   * after the customer records it. It only ever stops sending.
   */
  app.post('/app/conversations/:conversationId/opt-out/record', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = customerActionHref(req, `/app/conversations/${encodeURIComponent(conversationId)}`);
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok || !UUID.test(conversationId)) return reply.redirect('/app/inbox');
    const r = await withTenantTx(deps.db, bid.value, async (tx) => {
      await lockConversation(tx, conversationId);
      return recordOwnersOptOut(tx, bid.value, { conversationId, actor: personOf(s).id, now: new Date() });
    });
    return flashTo(reply, `${here}#opt-out`, r === 'no_identity' ? 'conv.optOut.flash.none' : 'conv.optOut.flash.recorded');
  });

  // What she calls him — owner or staff, whoever is looking after him. The
  // channel's own name fills the blank first; this is the correction.
  app.post('/app/conversations/:conversationId/name', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const raw = String((req.body as { name?: unknown } | undefined)?.name ?? '');
    const r = await renameBuyer(deps.db, s.businessId, conversationId, raw, personOf(s).name);
    if (r === 'not_found') return reply.redirect('/app/inbox');
    const key = `conv.flash.name${r === 'saved' ? 'Saved' : r === 'cleared' ? 'Cleared' : 'Invalid'}` as MessageKey;
    return flashTo(reply, customerActionHref(req, `/app/conversations/${encodeURIComponent(conversationId)}`), key, { buyer: t(locale, 'common.buyer') });
  });

  app.get('/app/business/prices', movedPage(PRICES_PATH));
  for(const [old,destination] of Object.entries(SETTINGS_MOVES)) app.get(old,movedPage(destination));
  for(const suffix of ['', '/confirm'])app.get('/app/business/selling/:q'+suffix,(req,reply)=>movedPage('/app/assistant/selling/'+encodeURIComponent(String((req.params as {q:string}).q).replaceAll('_','-'))+suffix)(req,reply));
  app.get('/app/replies', movedPage('/app/inbox/replies'));
  app.get('/app/replies/:id', (req, reply) => movedPage(`/app/inbox/replies/${encodeURIComponent((req.params as { id: string }).id)}`)(req, reply));
  app.get('/app/analytics', movedPage('/app/results'));
  app.get('/app/guide', movedPage(GO_LIVE_PATH));
  app.get('/app/onboarding', movedPage(GO_LIVE_PATH));
  app.get('/app/onboarding/activity', movedPage('/app/results'));
  app.get(screenHref('month'), movedPage('/app/results#assistant'));

  for (const [old, current] of [
    ['/app/labels', '/app/customers/labels'], ['/app/surveys', '/app/customers/feedback'],
    ['/app/contacts', '/app/customers/outreach'], ['/app/contacts/suppress', '/app/customers/outreach/suppress'],
    ['/app/contacts/write', '/app/customers/outreach/write'], ['/app/prospects', '/app/customers/outreach/find'],
    ['/app/sequences', '/app/customers/outreach/sequences'],
  ] as const) app.get(old, movedPage(current));
  app.get('/app/sequences/:id', (req, reply) => movedPage(`/app/customers/outreach/sequences/${encodeURIComponent((req.params as {id:string}).id)}`)(req, reply));
}
