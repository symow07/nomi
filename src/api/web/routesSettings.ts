import * as show from './values.js';
import { weekFromForm, weekText, dayName } from '../../core/owner/week.js';
import { asciiDigits } from '../../core/safety/numerals.js';
import { channelsFromForm } from './assistants.js';
import { renderSettingsIndex, type SettingsMenuFacts } from './settingsArea.js';
import { settingsFacts } from '../../db/settingsStates.js';
import { roundDecimal, signOf } from '../../core/types/decimal.js';
import { guideFileAt } from './guide.js';
import { GO_LIVE_PATH } from '../../db/goLive.js';
import { copilotAllowanceFor } from '../../db/allowance.js';
import { notifyOperatorOfHelpRequest } from '../../pipeline/notify.js';
import { workspaceZone } from './zone.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx, type Tx } from '../../db/client.js';
import { readCustomerSelection } from '../../db/customers.js';
import { readDetails } from '../../db/customerEdits.js';
import { renderAbout } from './customerAdd.js';
import { readFieldValues } from '../../db/customerFields.js';
import { renderCustomerRecord, customerArea, customerReturnHref } from './customers.js';
import { renderPersonSection, renderSamePersonPage, samePersonBack } from './samePerson.js';
import { dismissPair, linkPersons, makeLinkCode, personView, setPersonMain, suggestedPairs, unlinkPerson } from '../../db/persons.js';
import { cardOpenedFrom, renderCustomerPreview } from './customerCard.js';
import { loadCustomerPreview } from '../../db/customerPreview.js';
import { tenantRepos } from '../../db/repos.js';
import { APPS_PAGE, renderAppsPage } from './appsPage.js';
import { makeProformaLink, stopProformaLink } from '../../db/proformaLinks.js';
import { processorLabel } from '../../core/legal/processors.js';
import {
  loadChannels,
  notificationNumberSection,
  CHANNELS_HOME,
  saveOwnerPhone,
} from './channels.js';
import { addOrderLine, removeOrderLine, setPaymentState, setShippingAddress, isPaymentState } from '../../db/orderLines.js';
import type { Kept } from './rows.js';
import { loadPhoneAlerts, addPhone, removePhone, testPhones, renderPhoneAlerts, loadAlertWays, chooseAlertWay, alertWayNow, alertsFrom, NOTIFICATIONS_SAVE, type AlertsKept } from './phoneAlerts.js';
import { loadOrder, recordOrderUpdate, renderOrder, proformaText, proformaFileName, orderTitle } from './orders.js';
import {
  loadPeople,
  addPerson,
  removePerson,
  renamePerson,
  setPersonRole,
  renderPeople,
  TEAM_PAGE,
  TEAM_INVITE_PAGE,
  TEAM_ROLES_PAGE,
  awayDay,
  mintIssuedCode,
  readIssuedCode,
  ISSUED_COOKIE,
  ISSUED_PATH,
  ISSUED_TTL_MS,
  INVITE_DAYS,
  TEAM_LINK_ACTION,
} from './people.js';
import {
  addAssistantFromForm, archiveAssistantById, assistantFlash, loadAssistants, updateAssistantFromForm,
} from './assistants.js';
import { randomBytes } from 'node:crypto';
import { booksMay, mayDo, validatePerson } from '../../core/conversation/people.js';
import { NAME_HOME } from './employee.js';
import { loadCustomerFile } from './conversations.js';
import { labelsBlock, customerFacts } from './panes.js';
import { loadCustomerPanel } from '../../db/customerPanel.js';
import { recordSpendAlone } from '../../db/usage.js';
import { loadCalendar } from '../../db/calendar.js';
import {
  saveIdentifiers,
  loadBusinessProfile,
  saveBusinessProfile,
  loadZoneChoice,
  saveZone,
  loadCurrencyChoice,
  saveCurrency,
  addForbidden,
  loadRates,
  setRate,
  renderCurrency,
  loadClosures,
  addClosure,
  removeClosure,
  restoreClosure,
  renderHours,
  closureDateField,
  validateProfile,
  PROFILE_PAGE,
  PROFILE_DETAILS_PAGE,
  PROFILE_CONTACT_PAGE,
  PROFILE_PART_PAGE,
  type ProfilePart,
  HOURS_PAGE,
  HOLIDAY_PAGE,
  CURRENCY_PAGE,
} from './settings.js';
import { validateIdentifiers } from '../../core/books/identifiers.js';
import { isZone } from '../../core/owner/zones.js';
import { BUSINESS_SCREEN_PATH } from './factory.js';
import {
  attest,
  nameAssistant,
  runValidation,
  type AttestKey,
} from './pilot.js';
import { COSTS_PAGE, renderCostsPage } from './costReport.js';
import { loadCostReport } from '../../db/costReport.js';
import { monthStart } from '../../core/owner/costReport.js';
import { parseBusinessId, type BusinessId } from '../../core/types/ids.js';
import { advisorRoutes, ownName, type AdvisorIO } from './advisor.js';
import { helpRoutes, helpForCopilot } from './helpPanel.js';
import { conversationAdvisorRoutes } from './conversationAdvisor.js';
import { renderCopilotPanel } from './copilotPanel.js';
import { advisorHistoryRoutes } from './advisorHistory.js';
import {
  conversationUrl,
  missingPage,
} from './layout.js';
import { saidFlash, flashBanner, type Flash } from './flash.js';
import { validateOwnerPhone } from '../../pipeline/notify.js';
import { loadBusinessKind, saveBusinessKind, businessKindProblem, businessKindUnchanged } from './businessKind.js';
import { rotationOf, setPersonTurn, setRotationOn } from '../../db/rotation.js';
import { renderTeamGroups, TEAM_GROUPS_PAGE } from './teamGroups.js';
import { groupsView, teamPeople, makeCode, setGroup, matchMember, setTrusted, unlinkGroup } from '../../db/teamGroups.js';
import { labelsOf, listLabels } from '../../db/labels.js';
import { readTypedAmount } from '../../core/commerce/amount.js';
import { isBooksCountry } from '../../core/books/countryPacks.js';
import { dayKey, addDays, dayStart } from '../../core/owner/i18n/format.js';
import { livenessKey } from './liveness.js';
import {
  lookupLogin,
  inviteLogin,
  type InviteOutcome,
} from '../../db/accounts.js';
import { setupTokenHash } from '../../security/setupLink.js';
import { hashPassword } from '../../security/password.js';
import { normalizeEmail, isEmailShape } from '../../core/owner/signup.js';
import { parseCookies, type OwnerSession } from './session.js';
import { type Locale, SERVED_LANGUAGES } from '../../core/owner/i18n/locale.js';
import { type MessageKey, t as mailT } from '../../core/owner/i18n/messages.js';
import { t, outreachShown, booksShown, businessName } from './say.js';
import { saveMorningSetting } from '../../db/morningSummary.js';
import { parseQuietHours } from '../../core/owner/morningSummary.js';
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerSettingsRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    CHECKS,
    UUID,
    WORDS,
    authed,
    booksSetupOf,
    checkFirst,
    codeMail,
    customerActionHref,
    customerQuery,
    facts,
    flashTo,
    hostChannels,
    keptFrom,
    legalFacts,
    liveness,
    localeOf,
    movedPage,
    ownerOnly,
    ownerPage,
    page,
    personOf,
    profileBody,
    promisesBody,
    sentBack,
    sessionOf,
    takeFlash,
    technicalFor,
    whatsappConfigured,
    writeCookie,
  } = kit;

    // Phase 4b (audit F2 / F4) — the machine room, one door from Getting ready
  // and owner-only: credential shapes, the engine's own checks, the build.
  // G6 — and the installation's: it describes this deployment, not a
  // workspace, so only the owner of the installation's own workspace reaches
  // it. Anyone else is told there is no such page.
  // Rule 104 — the page is the LAST section of Settings › Channels now (`#technical`, folded, read-only); this
  // address answers with it, opened, for the same person as before and nobody else.
  app.get('/app/settings/channels/technical', {
    preHandler: async (req, reply) => {
      const s = sessionOf(req);
      if (s && s.businessId !== deps.businessId) return reply.callNotFound();
    },
  }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    return reply.redirect(`${CHANNELS_HOME}?open=technical#technical`, 302);
  });
  // Jury fix B11 (0262) — what customers cost, every workspace, one UTC month: the technical details' reader only.
  app.get(COSTS_PAGE, {
    preHandler: async (req, reply) => {
      const s = sessionOf(req);
      if (s && s.businessId !== deps.businessId) return reply.callNotFound();
    },
  }, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    if (!technicalFor(s)) return reply.callNotFound();
    const now = new Date();
    const raw = (req.query as { month?: unknown } | undefined)?.month;
    const start = monthStart(typeof raw === 'string' ? raw : null, now);
    if (!start) return reply.redirect(COSTS_PAGE, 302);
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'b11.title'), active: 'settings',
      bodyHtml: renderCostsPage(locale, start, await loadCostReport(deps.db, start), now, deps.businessId) }));
  });

  // Phase 4 — Getting ready's answers are the owner's: each one is a
  // condition for going live, and going live is the owner's call.
  app.post('/app/onboarding/attest', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    const which = String((req.body as { which?: string } | undefined)?.which ?? '') as AttestKey;
    // Phase 9 — backup_tested and secrets_rotated are the operator's
    // (tools/installation-checks.mjs), never an owner's tick.
    if (!(which in ({ owner_ready: 1, claims_reviewed: 1 } as Record<string, number>))) {
      return reply.redirect(GO_LIVE_PATH, 302);   // nothing was confirmed, so nothing says so
    }
    await attest(deps.db, s.businessId, which);
    // Jury fix D7 — "None of these" on Promises and words comes back there.
    const back = which === 'claims_reviewed' && (req.body as { from?: unknown } | undefined)?.from === 'promises' ? `${BUSINESS_SCREEN_PATH.promises}#certs` : GO_LIVE_PATH;
    return flashTo(reply, back, 'pilot.flash.attested');
  });

  // The assistant's name, confirmed before she can be switched on. Its own
  // route rather than a branch of /attest: this one carries an answer, and the
  // attest route exists precisely because those items have no answer to carry.
  app.post('/app/onboarding/assistant-name', async (req, reply) => {
    // Phase 9 (V1-420) — confirmed on the assistant's Name screen, it comes back there.
    const to = (req.body as { from?: unknown } | undefined)?.from === 'employee' ? NAME_HOME : GO_LIVE_PATH;
    const s = await ownerOnly(req, reply, 'messaging_activation', to);
    if (!s) return reply;
    const raw = String((req.body as { name?: string } | undefined)?.name ?? '');
    const r = await nameAssistant(deps.db, s.businessId, raw, personOf(s).id);
    if (!r.ok) return flashTo(reply, to, `pilot.assistant.problem.${r.problem}` as MessageKey);
    // Confirming is what makes the name SHOWN (chosenName), so the cached
    // "no name yet" must go now, not a minute from now.
    facts.evict(s.businessId);
    return flashTo(reply, to, 'pilot.flash.attested');
  });

  app.post('/app/onboarding/validate', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'messaging_activation', GO_LIVE_PATH);
    if (!s) return reply;
    const r = await runValidation(deps.db, s.businessId);
    return flashTo(reply, GO_LIVE_PATH, 'pilot.flash.validated', { pass: r.pass, total: r.total });
  });

  // ── M11.1 Business Profile & Owner Settings (owner-authenticated only) ─────
  /**
   * THE GUIDED PATH — the five setup steps in order, each with where it
   * stands, its door, and its video (`guide.ts`). Anyone signed in may read it;
   * each door leads where the step is done, and that page decides who may.
   */
  // The guide's videos and their captions: only names the folder holds, of the one shape.
  app.get('/assets/guide/:file', async (req, reply) => {
    const found = guideFileAt((req.params as { file: string }).file);
    if (!found) return reply.callNotFound();
    return reply.header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff')
      .type(found.type).send(found.body);
  });

  /**
   * THE WARMTH RUN (2026-10-03), phase 1 — Settings: a short menu of two rows,
   * My business and Setup, each with where it stands, and Log out at its foot.
   * Log out left the rail; this is where it lives now.
   */
  // THE ADVISOR (the advisor batch, 2026-10-06; docs/architecture/ADVISOR-GROUNDING.md). Its routes are given these five
  // things and nothing more: who asks, their language, the shell, the advisor's read-only pool and the model
  // that words its facts. No sender, queue or setting is within their reach (advisor.ts;
  // tests/parity/advisor-build.test.ts holds the line).
  const advisorIO: AdvisorIO = {
    viewer: (req) => { const s = sessionOf(req); return s ? { businessId: s.businessId, viewerId: personOf(s).id, name: ownName(s.person, businessName()) } : null; },
    locale: (req) => localeOf(req),
    page: (req, o) => page(req, o),
    db: deps.advisorDb ?? null,
    model: deps.advisorModel ?? null,
    // A4 — its metering: the day's allowance, asked before a question reaches the model, and what the question used,
    // written on the workspace's ledger. Two narrow ports on the app's pool: an answer, and one write of usage.
    // H3 (jury fix, 0258) — Copilot's OWN allowance, apart from the one the assistant needs to answer customers.
    allowanceUsed: (businessId) => copilotAllowanceFor(deps.db, businessId).then((a) => a.used),
    allowance: (businessId) => copilotAllowanceFor(deps.db, businessId).then((a) => ({ left: a.left, cap: a.cap }), () => null),
    spent: (businessId, u) => recordSpendAlone(deps.db, businessId, u, { turn: false, copilot: true }),
    // H5 (jury fix) — one Copilot: a question its records do not know is asked of Help's guides.
    ...(deps.advisorModel ? { help: helpForCopilot(deps.advisorModel) } : {}),
    // 0130 — the advisor's memory: a narrow port (keep, open, forget), never a writable pool.
    memory: deps.advisorMemory ?? null,
    processor: (locale) => processorLabel(legalFacts.processor, locale),
    provider: deps.advisorProvider ?? null,
    flashTo: (reply, path, key, params) => flashTo(reply, path, key, params),
    takeFlash: (req, reply) => takeFlash(req, reply),
  };
  advisorRoutes(app, advisorIO);
  // Block 6.1 — the "?" on every page: its guides, a question the advisor's model answers from them (metered by the
  // advisor's own two ports), and "Write to us" by the operator's mail (helpPanel.ts).
  helpRoutes(app, {
    viewer: (req) => {
      const s = sessionOf(req); if (!s) return null;
      const p = personOf(s);
      return { businessId: s.businessId, personId: p.id, role: p.isOwner ? 'owner' : p.kind === 'accountant' ? 'accountant' : 'staff' };
    },
    locale: (req) => localeOf(req),
    page: (req, o) => page(req, o),
    model: deps.advisorModel ?? null,
    allowanceUsed: advisorIO.allowanceUsed,
    spent: advisorIO.spent,
    write: deps.systemMail
      ? (businessId, r) => notifyOperatorOfHelpRequest({ db: deps.db, mail: deps.systemMail! }, deps.businessId, businessId, r)
      : null,
    flashTo: (reply, path, key, params) => flashTo(reply, path, key, params),
    takeFlash: (req, reply) => takeFlash(req, reply),
  });
  conversationAdvisorRoutes(app, {
    ...advisorIO, renderCopilotPanel, ...(deps.suggestReply ? { suggest: deps.suggestReply } : {}),
    viewer: (req) => { const s = sessionOf(req); return s && personOf(s).kind !== 'accountant' ? advisorIO.viewer(req) : null; },
  });
  // 0130 — Settings → Your data → the advisor's history: each person's own switch and download; the owner's
  // workspace switch and delete-without-reading (src/api/web/advisorHistory.ts). The same narrow port.
  advisorHistoryRoutes(app, {
    viewer: (req) => { const s = sessionOf(req); if (!s) return null; const p = personOf(s); return { businessId: s.businessId, personId: p.id, isOwner: p.isOwner }; },
    locale: (req) => localeOf(req),
    page: (req, o) => page(req, o),
    memory: deps.advisorMemory ?? null,
    processor: (locale) => processorLabel(legalFacts.processor, locale),
    flashTo: (reply, path, key, params) => flashTo(reply, path, key, params),
    takeFlash: (req, reply) => takeFlash(req, reply),
    dialect: (locale) => show.csvDialectFor(locale),
  });
  /**
   * Jury fixes, S1 — the facts behind the Settings menu's marks, read fresh for this person. A failed read draws the
   * menu without marks rather than with wrong ones.
   */
  const settingsMenuFacts = async (s: OwnerSession): Promise<SettingsMenuFacts | null> => {
    const bid = parseBusinessId(s.businessId);
    if (!bid.ok) return null;
    try {
      const who = personOf(s);
      const [facts, ways, phones] = await Promise.all([
        withTenantTx(deps.db, bid.value, (tx) => settingsFacts(tx, bid.value)),
        loadAlertWays(deps.db, s.businessId, who.id, whatsappApproved()),
        loadPhoneAlerts(deps.db, s.businessId, phonePerson(s), deps.push ?? null),
      ]);
      const reach = !!ways && (!!ways.email || ways.whatsapp === 'open' || ways.whatsapp === 'early');
      // The Books rows' marks: the same three steps Books › Overview's setup card reads (null where it cannot be read).
      const books = await booksSetupOf(bid.value).then((b) => ({
        country: isBooksCountry(b.country), opening: !!b.start && b.years > 0 && b.opening !== false, accounts: b.accounts,
      })).catch(() => null);
      return { ...facts, alertsReach: reach || phones.phones.length > 0, named: who.name.trim() !== '', books };
    } catch { return null; }
  };
  const settingsIndexBody = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale): Promise<string> =>
    renderSettingsIndex(locale, takeFlash(req, reply), personOf(s), await settingsMenuFacts(s),
      String((req.query as { q?: unknown } | undefined)?.q ?? ''));
  app.get('/app/settings', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    return reply.type('text/html; charset=utf-8').send(page(req,{title:t(locale,'nav.settings'),active:'settings',bodyHtml:await settingsIndexBody(s,req,reply,locale)}));
  });
  // Jury fix E8: one page for everything that is not a channel. A team member and the accountant are sent away, as
  // from any other owner-only Settings page.
  app.get(APPS_PAGE, authed('settings', async (_s, _req, locale) => ({ title: t(locale, 'side.apps'), bodyHtml: renderAppsPage(locale) })));
  // Rule 104: the older group addresses show the one Settings menu page.
  app.get('/app/settings/personal', authed('settings',async (s,req,locale,reply)=>({title:t(locale,'nav.settings'),bodyHtml:await settingsIndexBody(s,req,reply,locale)})));
  // Rule 104 — the language is ONE select on You › Account (`#language`), saved with that page's Save. The older
  // address answers with it; `/locale?set=` still switches for anything that learned it as a link.
  app.get('/app/settings/personal/language', movedPage('/app/settings/personal/account#language'));
  // The design pass (UI-PASS 7) — the business profile, on its own page.
  // ── G5b Alerts on your phone: anyone signed in turns them on for their own phone ──
  const phonePerson = (s: OwnerSession): string | null => {
    const id = personOf(s).id;
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : null;
  };
  // The warmth run, phase 8 — the page is Notifications: what reaches anyone
  // outside Nomi, how it reaches this person (their own choice, 0124), and the phones.
  const whatsappApproved = (): boolean => deps.metaReview?.state === 'approved';
  // Phase 9 (w4-settings-a-10) — opened from the channels screen's card, its way back leads there.
  // Rule 104 — the page as it is drawn, and as a refused Save is sent back (what was typed kept, the reason under its field).
  const notificationsView = async (s: OwnerSession) => ({
    ...await loadPhoneAlerts(deps.db, s.businessId, phonePerson(s), deps.push ?? null),
    ways: await loadAlertWays(deps.db, s.businessId, personOf(s).id, whatsappApproved()),
  });
  const notificationsBody = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale,
    kept?: AlertsKept & { readonly phone?: string; readonly phoneBad?: boolean }): Promise<string> => {
    const number = await loadChannels(deps.db, s.businessId, whatsappConfigured, deps.templateState ?? 'none', hostChannels(s.businessId).number);
    const view = await notificationsView(s);
    // Jury fix S4 (2026-12-04): the monthly e-mail's switch lives here now (the owner's).
    const bidM = parseBusinessId(s.businessId);
    const monthMail = personOf(s).isOwner && bidM.ok ? { on: (await withTenantTx(deps.db, bidM.value, (tx) => sql<{ off: boolean }>`
      select month_report_mail_off_at is not null as off from businesses where id = ${bidM.value}::uuid`.execute(tx))).rows[0]?.off !== true,
      email: view.ways?.email ?? null } : undefined;
    return renderPhoneAlerts(view, locale, takeFlash(req, reply), { ...(monthMail ? { monthMail } : {}),
      numberHtml: notificationNumberSection(number, locale, personOf(s), kept?.phone === undefined ? undefined : { phone: kept.phone, invalid: kept.phoneBad === true }),
      numberIsField: personOf(s).isOwner, ...(kept ? { kept } : {}),
    });
  };
  app.get(NOTIFICATIONS_SAVE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'alerts.title'), bodyHtml: await notificationsBody(s, req, reply, locale),
  })));
  /**
   * Rule 104 — Notifications' ONE Save: the way, the morning summary with its quiet hours, and the notification
   * number. Everything sent is checked first; a refusal sends the page back with what was typed and the reason under
   * its field, and nothing is saved. Then the existing saves, each only for what was on the form and changed: the
   * way a person did not change is not written (so the owner's default stays "the default"), and the number is the
   * owner's alone, as its own route holds it.
   */
  app.post(NOTIFICATIONS_SAVE, async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const bid = parseBusinessId(s.businessId);
    const isOwner = personOf(s).isOwner;
    const morningSent = isOwner && b['morning'] === '1';
    const quiet = morningSent ? parseQuietHours(b['quietFrom'], b['quietUntil']) : null;
    const phoneSent = isOwner && mayDo(personOf(s), 'messaging_activation') && typeof b['phone'] === 'string';
    const phone = phoneSent ? validateOwnerPhone(String(b['phone'])) : null;
    const quietBad = morningSent && !quiet, phoneBad = phone !== null && !phone.ok;
    if (!bid.ok) return flashTo(reply, NOTIFICATIONS_SAVE, 'alerts.flash.bad');
    if (quietBad || phoneBad) {
      const body = await notificationsBody(s, req, reply, locale, {
        ...(typeof b['channel'] === 'string' ? { channel: b['channel'] } : {}),
        ...(morningSent ? { morningOn: b['on'] === '1', quietFrom: String(b['quietFrom'] ?? ''), quietUntil: String(b['quietUntil'] ?? ''), quietBad } : {}),
        ...(phoneSent ? { phone: String(b['phone']), phoneBad } : {}),
      });
      return reply.code(422).type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'alerts.title'), active: 'settings', bodyHtml: body }));
    }
    // The way: written only when the person chose another than the one in use.
    let wayBad = false;
    if (typeof b['channel'] === 'string') {
      const view = await notificationsView(s);
      if (view.ways && alertWayNow(view.ways, view) !== b['channel']) {
        wayBad = (await chooseAlertWay(deps.db, s.businessId, personOf(s).id, b['channel'], { approved: whatsappApproved(), pushOn: Boolean(deps.push) })) === null;
      }
    }
    let morningFailed = false;
    if (morningSent && quiet) {
      morningFailed = !(await withTenantTx(deps.db, bid.value, (tx) =>
        saveMorningSetting(tx, bid.value, { on: b['on'] === '1', quietFrom: quiet.from, quietUntil: quiet.until })).catch(() => false));
    }
    if (phone?.ok) {
      const current = (await loadChannels(deps.db, s.businessId, whatsappConfigured)).ownerPhone;
      if ((current ?? '') !== (phone.value ?? '')) await saveOwnerPhone(deps.db, s.businessId, String(b['phone']), personOf(s).id);
    }
    return flashTo(reply, NOTIFICATIONS_SAVE, wayBad ? 'alerts.flash.wayBad' : morningFailed ? 'alerts.flash.morningBad' : 'set.flash.saved');
  });
  app.post('/app/settings/alerts/channel', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const way = await chooseAlertWay(deps.db, s.businessId, personOf(s).id, b['channel'],
      { approved: whatsappApproved(), pushOn: Boolean(deps.push) });
    return flashTo(reply, alertsFrom(b['from']) === 'channels' ? '/app/settings/alerts?from=channels' : '/app/settings/alerts',
      way ? 'alerts.flash.way' : 'alerts.flash.wayBad');
  });
  /**
   * Phase 2a (0150) — the owner's morning summary: on or off, and the quiet hours (both or neither, never the same
   * hour twice). The owner's own: a colleague's form is never drawn, and a colleague's post changes nothing.
   */
  app.post('/app/settings/alerts/morning', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const quiet = parseQuietHours(b['quietFrom'], b['quietUntil']);
    const bid = parseBusinessId(s.businessId);
    if (!quiet || !bid.ok || !personOf(s).isOwner) return flashTo(reply, '/app/settings/alerts#morning', 'alerts.flash.morningBad');
    const ok = await withTenantTx(deps.db, bid.value, (tx) =>
      saveMorningSetting(tx, bid.value, { on: b['on'] === '1', quietFrom: quiet.from, quietUntil: quiet.until })).catch(() => false);
    return flashTo(reply, '/app/settings/alerts#morning', ok ? 'alerts.flash.morning' : 'alerts.flash.morningBad');
  });
  app.post('/app/settings/alerts/phone', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const ok = deps.push ? await addPhone(deps.db, s.businessId, phonePerson(s), String(b['subscription'] ?? ''), String(b['device'] ?? '')) : false;
    return flashTo(reply, '/app/settings/alerts', ok ? 'alerts.flash.on' : 'alerts.flash.bad');
  });
  app.post('/app/settings/alerts/phone/:id/remove', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const ok = await removePhone(deps.db, s.businessId, phonePerson(s), (req.params as { id: string }).id);
    return flashTo(reply, '/app/settings/alerts', ok ? 'alerts.flash.removed' : 'alerts.flash.bad');
  });
  app.post('/app/settings/alerts/test', async (req, reply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const n = deps.push ? await testPhones(deps.db, s.businessId, phonePerson(s), deps.push, localeOf(req)) : 0;
    return flashTo(reply, '/app/settings/alerts', n > 0 ? 'alerts.flash.tested' : 'alerts.flash.testNone');
  });
  app.get(PROFILE_PAGE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'settingsArea.profile'),
    bodyHtml: await profileBody(s, locale, takeFlash(req, reply)),
  })));
  // Jury fix S5 (2026-12-04) — the profile's two later parts, each with its own Save (sent to the same POST).
  app.get(PROFILE_DETAILS_PAGE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'profile.details'),
    bodyHtml: await profileBody(s, locale, takeFlash(req, reply), {}, 'details'),
  })));
  app.get(PROFILE_CONTACT_PAGE, authed('settings', async (s, req, locale, reply) => ({
    title: t(locale, 'profile.contact'),
    bodyHtml: await profileBody(s, locale, takeFlash(req, reply), {}, 'contact'),
  })));
  /**
   * Rule 104 — the page's ONE Save: the profile, the legal identifiers (the owner's, where they are asked) and the
   * kind, country and website, in one submission. Everything is validated first; then the save functions that were
   * always there are called, each keeping its own rule. A refusal returns the page with everything typed kept and
   * the refusal under its field. Working hours are not on this page (Hours and closures): they are left as stored.
   */
  app.post(PROFILE_PAGE, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const stored = await loadBusinessProfile(deps.db, s.businessId);
    // Jury fix S5 — the profile is drawn in three parts, each a form of its own: a field a part does not carry is
    // left as it is stored, never cleared by omission. The languages travel with the main part.
    const part: ProfilePart = b['part'] === 'details' || b['part'] === 'contact' ? b['part'] : 'main';
    const sent = (k: string, was: string | null): string => (typeof b[k] === 'string' ? String(b[k]) : was ?? '');
    const input = {
      name: sent('name', stored.name), description: sent('description', stored.description),
      location: sent('location', stored.location), workingHours: stored.workingHours ?? '',
      contactEmail: sent('contact_email', stored.contactEmail), contactPhone: sent('contact_phone', stored.contactPhone),
      languagesServed: part === 'main' ? SERVED_LANGUAGES.filter((l) => b[`lang_${l}`] !== undefined) : stored.languagesServed,
      // 0133 — only when the form carries it: a form without the field leaves the address as it is.
      ...(typeof b['postal_address'] === 'string' ? { postalAddress: b['postal_address'] } : {}),
    };
    // The identifiers are the owner's (`business_identifiers`), and only where the page asks them.
    const idsSent = mayDo(personOf(s), 'business_identifiers') && !!stored.identifiers && typeof b['ice'] === 'string';
    const idsInput = { ice: String(b['ice'] ?? ''), taxId: String(b['tax_id'] ?? ''), rc: String(b['rc'] ?? ''), rcCourt: String(b['rc_court'] ?? '') };
    // The kind, country and website: an answer to save only when one of the three was changed.
    const kindNow = await loadBusinessKind(deps.db, s.businessId);
    const kindSent = typeof b['kind'] === 'string' || typeof b['country'] === 'string' || typeof b['website'] === 'string';
    const typedKind = { kind: sent('kind', kindNow.kind), country: sent('country', kindNow.country), website: sent('website', kindNow.website) };
    const kindChanged = kindSent && !businessKindUnchanged(kindNow, typedKind);

    const profile = validateProfile(input);
    const ids = idsSent ? validateIdentifiers(idsInput) : null;
    const kindProblem = kindChanged ? businessKindProblem(typedKind) : null;
    if (!profile.ok || (ids !== null && !ids.ok) || kindProblem) {
      // A refusal comes back on the part that holds the field that was wrong (an older form sent every field at once).
      const e = profile.ok ? {} : profile.errors;
      // The country is asked on the main part; the kind and website on the details part.
      const refusedPart: ProfilePart = kindProblem === 'country' ? 'main' : kindProblem || (ids !== null && !ids.ok) || e.name ? 'details'
        : e.description || e.location ? 'main' : e.contactEmail || e.contactPhone || e.postalAddress ? 'contact' : part;
      return sentBack(req, reply, 'settings', await profileBody(s, locale, saidFlash(locale, 'settings.flash.profileFix'), {
        draft: {
          name: input.name, description: input.description, location: input.location,
          contactEmail: input.contactEmail, contactPhone: input.contactPhone, languagesServed: input.languagesServed,
          ...(input.postalAddress !== undefined ? { postalAddress: input.postalAddress } : {}),
        },
        errors: profile.ok ? {} : profile.errors,
        ...(idsSent ? { ids: { draft: idsInput, errors: ids !== null && !ids.ok ? ids.errors : {} } } : {}),
        kind: {
          view: kindSent ? { kind: typedKind.kind || null, country: typedKind.country || null, website: typedKind.website } : kindNow,
          kept: kindProblem ? keptFrom(locale, `business.kind.bad.${kindProblem}`, typedKind) : null,
        },
      }, refusedPart));
    }
    const saved = await saveBusinessProfile(deps.db, s.businessId, input, personOf(s).id);
    if (idsSent) await saveIdentifiers(deps.db, s.businessId, idsInput, personOf(s).id);
    if (kindChanged) await saveBusinessKind(deps.db, s.businessId, typedKind, personOf(s).id);
    facts.evict(s.businessId);   // D — a complete profile is a setup step done; the country decides how an amount is written
    return flashTo(reply, PROFILE_PART_PAGE[part], saved.code === 'saved' ? 'settings.flash.profileSaved' : 'settings.flash.profileFix');
  });
  // ── A2 · what kind of business this is ────────────────────────────────────
  // Sign-up asks once; this is where she changes it, and where a workspace made
  // before sign-up asked gives the answer for the first time.
  app.get('/app/settings/business', authed('settings', async (s,req,locale,reply) => ({title:t(locale,'nav.settings'),bodyHtml:await settingsIndexBody(s,req,reply,locale)})));
  app.post('/app/settings/business', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const typed = { kind: String(b['kind'] ?? ''), country: String(b['country'] ?? ''), website: String(b['website'] ?? '') };
    // Phase 9 (w4-settings-a-11) — a refused answer is sent back with the three kept and the wrong one marked.
    const problem = businessKindProblem(typed);
    const kept = problem ? keptFrom(localeOf(req), `business.kind.bad.${problem}`, typed) : null;
    if (kept) {
      return sentBack(req, reply, 'settings', await profileBody(s, localeOf(req), null,
        { kind: { view: { kind: typed.kind || null, country: typed.country || null, website: typed.website }, kept } },
        // Jury fix S5: the country is one of the profile's three questions; the kind and the website are on "details".
        problem === 'country' ? 'main' : 'details'));
    }
    const r = await saveBusinessKind(deps.db, s.businessId, typed, personOf(s).id);
    facts.evict(s.businessId);   // Phase 9 (V1-009) — the country decides how an amount is written on every page
    return flashTo(reply, PROFILE_DETAILS_PAGE, r === 'saved' ? 'business.kind.saved' : 'business.kind.invalid');
  });

  // ── M37.5 · the words she may never say ───────────────────────────────────
  // Reached from settings. Without this surface the guard would be M35 again:
  // something buyers are subject to that no owner can configure.
  // The settings overhaul (rule 104) — a section of Settings › Assistant › Promises and words (`WORDS`); the page's
  // older address is sent there (SETTINGS_MOVES).
  app.post('/app/settings/forbidden', async (req, reply) => {
    const sess = sessionOf(req);
    if (!sess) return reply.redirect('/login');
    const locale = localeOf(req);
    const body = (req.body ?? {}) as { term?: string; note?: string };
    const r = await addForbidden(deps.db, sess.businessId, String(body.term ?? ''), String(body.note ?? ''));
    const kept = keptFrom(locale, `forbidden.flash.${r.code}`, body);
    if (kept) return sentBack(req, reply, 'settings', await promisesBody(sess, locale, null, kept));
    return flashTo(reply, WORDS, `forbidden.flash.${r.code}` as MessageKey);
  });

  // M43b — the rate SHE will honour. Never a live rate she did not approve.
  /** Rule 104 — Currency as it is drawn: the selling currency and the rate, one page. */
  const currencyBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null): Promise<string> =>
    renderCurrency(await loadRates(deps.db, s.businessId), await loadCurrencyChoice(deps.db, s.businessId), locale, flash, personOf(s), kept);
  app.get(CURRENCY_PAGE, authed('settings', async (sess, req, locale, reply) => ({
    title: t(locale, 'settingsArea.currency'), bodyHtml: await currencyBody(sess, locale, takeFlash(req, reply)) })));
  /**
   * Rule 104 — the page's ONE Save: the currency (the owner's, only until the first price: `saveCurrency` decides)
   * and the rate (`setRate`, which validates and INSERTS). A rate typed in the same Save that changes the currency
   * was typed for the old pair: the currency is saved, the rate is not, and the notice says so.
   */
  app.post(CURRENCY_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'price_rules', CURRENCY_PAGE);
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const raw = String(b['rate'] ?? '').trim();
    const before = await loadCurrencyChoice(deps.db, s.businessId);
    const wanted = typeof b['currency'] === 'string' ? b['currency'].trim().toUpperCase() : '';
    if (wanted !== '' && before !== null && wanted !== before.currency) {
      const c = await saveCurrency(deps.db, s.businessId, wanted);
      if (c !== 'saved') return flashTo(reply, CURRENCY_PAGE, c === 'fixed' ? 'settings.flash.currencyFixed' : 'settings.flash.currencyInvalid');
      facts.evict(s.businessId);
      return flashTo(reply, CURRENCY_PAGE, raw === '' ? 'ws.flash.saved' : 'ws.flash.rateAgain');
    }
    if (raw === '') return flashTo(reply, CURRENCY_PAGE, 'ws.flash.saved');
    const r = await setRate(deps.db, s.businessId, raw, new Date());
    if (r.code === 'set') return flashTo(reply, CURRENCY_PAGE, 'rate.flash.set', { rate: r.rate.rate, from: r.rate.from, to: r.rate.to });
    const kept = keptFrom(locale, `rate.flash.${r.code}`, { rate: raw });
    if (kept) return sentBack(req, reply, 'settings', await currencyBody(s, locale, null, kept));
    return flashTo(reply, CURRENCY_PAGE, `rate.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/rate', async (req, reply) => {
    // Phase 4 — the rate she honours converts every price: money, hers.
    const s = await ownerOnly(req, reply, 'price_rules', '/app/settings/rate');
    if (!s) return reply;
    const locale = localeOf(req);
    const raw = (req.body as { rate?: string } | undefined)?.rate ?? null;
    const r = await setRate(deps.db, s.businessId, raw, new Date());
    if (r.code === 'set') return flashTo(reply, '/app/settings/rate', 'rate.flash.set', { rate: r.rate.rate, from: r.rate.from, to: r.rate.to });
    const kept = keptFrom(locale, `rate.flash.${r.code}`, { rate: raw ?? '' });
    if (kept) return sentBack(req, reply, 'settings', await currencyBody(s, locale, null, kept));
    return flashTo(reply, '/app/settings/rate', `rate.flash.${r.code}` as MessageKey);
  });

  // M44 — the days her factory is shut. She states them; nothing is assumed.
  /** Rule 104 — Hours and closures as it is drawn: the closed days, then the working hours and the time zone. */
  const hoursBody = async (s: OwnerSession, locale: Locale, flash: Flash | null, kept: Kept | null = null,
    hours: Parameters<typeof renderHours>[4] = null, part: Parameters<typeof renderHours>[5] = 'main'): Promise<string> =>
    renderHours({ workingHours: (await loadBusinessProfile(deps.db, s.businessId)).workingHours, zone: await loadZoneChoice(deps.db, s.businessId),
      closures: (await loadClosures(deps.db, s.businessId)).closures }, locale, flash, kept, hours, part);
  app.get(HOURS_PAGE, authed('settings', async (sess, req, locale, reply) => ({
    title: t(locale, 'settingsArea.hours'), bodyHtml: await hoursBody(sess, locale, takeFlash(req, reply)) })));
  // Jury fix S5 (2026-12-04): "Add a holiday", a page of its own.
  app.get(HOLIDAY_PAGE, authed('settings', async (sess, req, locale, reply) => ({
    title: t(locale, 'hours.holiday.add'), bodyHtml: await hoursBody(sess, locale, takeFlash(req, reply), null, null, 'holiday') })));
  /**
   * Rule 104 — the page's ONE Save: the working hours and the time zone, which have their one home here. Both are
   * checked first; then the working hours are saved with the profile's own save (the rest of the profile as it is
   * stored, the postal address untouched) and the zone with its own.
   */
  app.post(HOURS_PAGE, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const p = await loadBusinessProfile(deps.db, s.businessId);
    // Jury fix S4 (2026-12-04): the week, day by day, written as the one line the assistant reads (core/owner/week.ts).
    // A tab opened before the week may still send the line as typed.
    let typed = String(b['working_hours'] ?? '');
    if (b['week'] !== undefined) {
      const w = weekFromForm(b);
      if (!w.ok) {
        return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, null,
          { error: t(locale, 'hours.bad', { day: dayName(locale, w.day) }) }));
      }
      typed = weekText(w.week);
    }
    const input = {
      name: p.name, description: p.description ?? '', location: p.location ?? '', workingHours: typed,
      contactEmail: p.contactEmail ?? '', contactPhone: p.contactPhone ?? '', languagesServed: p.languagesServed,
    };
    const v = validateProfile(input);
    if (!v.ok && v.errors.workingHours) {
      return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, null,
        { typed, error: t(locale, `settings.err.${v.errors.workingHours}` as MessageKey, { n: 200 }) }));
    }
    // Something else in the stored profile no longer passes: it is fixed where it is drawn.
    if (!v.ok) return flashTo(reply, PROFILE_PAGE, 'settings.flash.profileFix');
    const zone = typeof b['zone'] === 'string' && b['zone'] !== '' ? b['zone'] : null;
    if (zone !== null && !isZone(zone)) return flashTo(reply, HOURS_PAGE, 'settings.flash.zoneInvalid');
    if (typed.trim() !== (p.workingHours ?? '')) await saveBusinessProfile(deps.db, s.businessId, input, personOf(s).id);
    if (zone !== null && (await saveZone(deps.db, s.businessId, zone)) !== 'saved') return flashTo(reply, HOURS_PAGE, 'settings.flash.zoneInvalid');
    facts.evict(s.businessId);
    return flashTo(reply, HOURS_PAGE, 'ws.flash.saved');
  });

  app.post('/app/settings/closures', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    // The warmth run, phase 9 (V1-008) — each date arrives as day, month and year; put together, validated as before.
    // Jury fix S4 (2026-12-04): "Add a holiday" sends one date and a count of days; the last day is counted from them.
    const from = closureDateField(b, 'from');
    const days = Number(asciiDigits(String(b['days'] ?? '')).trim());
    if (b['days'] !== undefined && (!Number.isInteger(days) || days < 1 || days > 366)) {
      const kept = keptFrom(locale, 'hours.holiday.daysBad', b);
      if (kept) return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, kept, null, 'holiday'));
    }
    const lastDay = (): string | null => {
      if (b['days'] === undefined) return closureDateField(b, 'to');
      if (!from || from === 'not-a-date') return from;
      const d = new Date(`${from}T00:00:00Z`);
      if (Number.isNaN(d.getTime())) return 'not-a-date';
      d.setUTCDate(d.getUTCDate() + days - 1);
      return d.toISOString().slice(0, 10);
    };
    const r = await addClosure(deps.db, s.businessId, { label: b['label'] ?? null, from, to: lastDay() });
    if (r.code === 'added') return flashTo(reply, '/app/settings/closures', 'closures.flash.added', { label: r.label });
    const kept = keptFrom(locale, `closures.flash.${r.code}`, b);
    if (kept) return sentBack(req, reply, 'settings', await hoursBody(s, locale, null, kept, null, 'holiday'));
    return flashTo(reply, '/app/settings/closures', `closures.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/closures/:id/remove', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = await removeClosure(deps.db, s.businessId, id);
    return r.code === 'removed'
      ? flashTo(reply, '/app/settings/closures', 'closures.flash.removed', undefined, `/app/settings/closures/${id}/restore`)
      : flashTo(reply, '/app/settings/closures', `closures.flash.${r.code}` as MessageKey);
  });

  // Phase 5 — Undo, from the notice that followed removing a closure.
  app.post('/app/settings/closures/:id/restore', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const r = UUID.test(id) ? await restoreClosure(deps.db, s.businessId, id) : { code: 'failed' as const };
    return flashTo(reply, '/app/settings/closures', r.code === 'restored' ? 'closures.flash.restored' : 'closures.flash.failed');
  });

  // M46 — one order: what she recorded, the proforma, and the form that
  // records the next thing. Reached from the conversation it came out of.
  /**
   * THE WARMTH RUN (2026-10-03), phase 3 — a customer's profile card, as a
   * page. Every face in the product links here; the page's script lifts the
   * card into a sheet over the page it was opened from. Another business's
   * customer is not found, as a missing one is (row security).
   *
   * Phase 9 — waiting is read as THIS reader sees it (the Inbox's rule), and
   * the conversation the card was opened from (the page that asked for it,
   * this site's own conversation page) is told to the card: its door does
   * not lead back to it, and the page's back link does.
   */
  /**
   * Block P (0244) — THE SAME PERSON. Customers → Possible same person lists each open pair; the customer's page links,
   * unlinks, makes a record main and makes a link code. Owner and team; the accountant's guard turns them away, and
   * the database refuses them too. Every write is the database's function, naming who did it; nothing moves.
   */
  app.get('/app/customers/same-person', authed('customers', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    const pairs = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => suggestedPairs(tx, 50)) : [];
    return { title: t(locale, 'samePerson.title'),
      bodyHtml: customerArea(renderSamePersonPage(pairs, locale, new Date(), flashBanner(takeFlash(req, reply))), locale, 'all') };
  }));
  const samePersonWrite = (
    write: (tx: Tx, req: FastifyRequest, by: string) => Promise<unknown>, done: MessageKey,
  ) => async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req); if (!s) return reply.redirect('/login');
    const bid = parseBusinessId(s.businessId); if (!bid.ok) return reply.redirect('/app/customers');
    const back = samePersonBack((req.body as { back?: unknown } | undefined)?.back);
    try {
      await withTenantTx(deps.db, bid.value, (tx) => write(tx, req, personOf(s).id));
    } catch (e) {
      const code = (e as { code?: unknown }).code;
      return flashTo(reply, back, code === 'NP003' ? 'samePerson.flash.limit' : 'samePerson.flash.refused');
    }
    return flashTo(reply, back, done);
  };
  const pairOf = (req: FastifyRequest): readonly [string, string] => {
    const b = (req.body ?? {}) as { a?: unknown; b?: unknown };
    const a = typeof b.a === 'string' && UUID.test(b.a) ? b.a : null;
    const c = typeof b.b === 'string' && UUID.test(b.b) ? b.b : null;
    if (!a || !c) throw Object.assign(new Error('two customers'), { code: 'NP001' });
    return [a, c];
  };
  const clientOf = (req: FastifyRequest): string => {
    const id = (req.params as { clientId: string }).clientId;
    if (!UUID.test(id)) throw Object.assign(new Error('a customer'), { code: 'NP001' });
    return id;
  };
  app.post('/app/customers/same-person/link', samePersonWrite((tx, req, by) => { const [a, b] = pairOf(req); return linkPersons(tx, a, b, by); }, 'samePerson.flash.linked'));
  app.post('/app/customers/same-person/dismiss', samePersonWrite((tx, req, by) => { const [a, b] = pairOf(req); return dismissPair(tx, a, b, by); }, 'samePerson.flash.dismissed'));
  app.post('/app/customers/:clientId/person/unlink', samePersonWrite((tx, req, by) => unlinkPerson(tx, clientOf(req), by), 'samePerson.flash.unlinked'));
  app.post('/app/customers/:clientId/person/main', samePersonWrite((tx, req, by) => setPersonMain(tx, clientOf(req), by), 'samePerson.flash.main'));
  app.post('/app/customers/:clientId/person/code', samePersonWrite((tx, req, by) => makeLinkCode(tx, clientOf(req), by), 'samePerson.flash.code'));

  // Rule 148 (2026-12-09) — the preview a face opens (design A): its own page, which the sheet fetches and lifts.
  app.get('/app/customers/:clientId/card', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { clientId: string }).clientId;
    const preview = bid.ok && UUID.test(id) ? await withTenantTx(deps.db, bid.value, (tx) => loadCustomerPreview(tx, {
      businessId: bid.value, clientId: id, viewerId: personOf(s).id, books: booksShown() && booksMay(personOf(s), 'see') })) : null;
    if (!preview) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.customers'), active: 'customers',
      bodyHtml: missingPage(locale, t(locale, 'inbox.notFound'), { href: '/app/customers', label: t(locale, 'customers.back') }),
    }));
    const openedFrom = cardOpenedFrom(req.headers.referer, req.headers.host);
    return reply.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: preview.selection.card.name ?? t(locale, 'common.buyer'), active: 'customers',
      bodyHtml: renderCustomerPreview(preview, locale, new Date(), openedFrom),
    }));
  });

  app.get('/app/customers/:clientId', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const bid = parseBusinessId(s.businessId);
    const id = (req.params as { clientId: string }).clientId;
    const query = customerQuery(req);
    // An explicit invalid selection is a refusal, never a fallback to a different conversation.
    const rawConversation = (req.query as Record<string,unknown>)['conversation'];
    const selection = bid.ok && (rawConversation === undefined || typeof rawConversation === 'string')
      ? await withTenantTx(deps.db, bid.value, (tx) => readCustomerSelection(tx, {businessId:bid.value,clientId:id,viewerId:personOf(s).id,
        ...query,...(query.conversation !== undefined ? {conversationId:query.conversation} : {})})) : null;
    if (!selection) return reply.code(404).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'nav.customers'), active: 'customers',
      bodyHtml: missingPage(locale, t(locale, 'inbox.notFound'), { href: '/app/customers', label: t(locale, 'customers.back') }),
    }));
    const file = selection.conversationId ? await loadCustomerFile(deps.db,s.businessId,selection.conversationId,
      {realOnly:true,expectedClientId:selection.card.clientId}) : null;
    if (selection.conversationId && !file) return reply.callNotFound();
    // A label put on from this page comes back with `opened`: the conversation the page was first opened from (2026-11-29).
    const openedParam = (req.query as Record<string, unknown>)['opened'];
    const openedAsked = cardOpenedFrom(req.headers.referer, req.headers.host) ?? (typeof openedParam === 'string' && UUID.test(openedParam) ? openedParam.toLowerCase() : null);
    // Only a conversation of THIS customer, in this workspace, is a way back: another workspace's id (or another customer's)
    // is dropped, never drawn as a link or carried in a form (the authorization walk).
    const openedFrom = openedAsked && bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ id: string }>`
      select id::text as id from conversations where id = ${openedAsked}::uuid and business_id = ${bid.value}::uuid
         and client_id = ${selection.card.clientId}::uuid`.execute(tx)).rows[0]?.id ?? null) : null;
    // S2 (0196) — the customer's labels, and the workspace's to pick from: on their page (the owner, 2026-11-29).
    const labelled = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => ({
      clientId: selection.card.clientId, labels: await labelsOf(tx, bid.value, selection.card.clientId),
      allLabels: (await listLabels(tx, bid.value)).map((l) => l.name) })) : null;
    // What the panel beside a conversation knew, for the conversation this page is open on (the owner, 2026-11-29).
    const now = new Date();
    const panel = bid.ok && selection.conversationId && file ? await withTenantTx(deps.db, bid.value, (tx) => loadCustomerPanel(tx, selection.conversationId!)) : null;
    const today = dayKey(now, workspaceZone());
    const factsHtml = panel && selection.conversationId ? customerFacts(panel, (await loadCalendar(deps.db, s.businessId, {
      from: today, to: addDays(today, 15), category: null, buyer: panel.clientId, outreach: outreachShown(),
    }, now)).entries.filter((e) => e.at >= now || e.allDay).slice(0, 4), locale, now, selection.conversationId) : '';
    // Block P (0244) — the person this customer belongs to: their records, what may be them, the link code, the history.
    const linkQ = (req.query as Record<string, unknown>)['link'];
    const person = bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => personView(tx, selection.card.clientId, typeof linkQ === 'string' ? linkQ : '')) : null;
    const personHtml = person ? renderPersonSection(person, selection.card.clientId, locale, now, `/app/customers/${selection.card.clientId}`) : '';
    // Jury fix G4 — their own details beside the timeline; the owner changes them on a page of its own.
    const about = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => {
      const d = await readDetails(tx, bid.value, selection.card.clientId);
      return d ? { d, own: await readFieldValues(tx, bid.value, selection.card.clientId) } : null;
    }) : null;
    const aboutHtml = about ? renderAbout(locale, selection.card.clientId, about.d, mayDo(personOf(s), 'data_rights'), about.own) : '';
    return reply.type('text/html; charset=utf-8').header('cache-control', 'private, no-store').send(page(req, {
      title: selection.card.name ?? t(locale, 'common.buyer'), active: 'customers',
      bodyHtml: customerArea(renderCustomerRecord(selection,file,locale,now,personOf(s),
        {openedFrom,...(query.from === undefined ? {} : {returnHref:customerReturnHref(query.from)}),flash:takeFlash(req,reply),
          ...(labelled ? {labelsHtml:labelsBlock(labelled,locale,null,{...(openedFrom ? {opened:openedFrom} : {}),
            ...(selection.conversationId ? {conversation:selection.conversationId} : {}),...(query.from !== undefined ? {from:query.from} : {})})} : {}),
          ...(factsHtml ? {factsHtml} : {}),personHtml,aboutHtml}),locale,'all'),
    }));
  });

  app.get('/app/orders/:id', authed('customers', async (sess, req, locale, reply) => {
    const id = (req.params as { id: string }).id;
    const v = UUID.test(id) ? await loadOrder(deps.db, sess.businessId, id) : null;
    if (!v) { reply.code(404); return missingPage(locale, t(locale, 'order.notFound'), { href: '/app/customers/orders', label: t(locale, 'customers.ordersBack') }); }
    // Phase 9 of the warmth run (V1-184) — the tab names whose order it is, as the heading does.
    const from = customerQuery(req).from;
    return { bodyHtml: customerArea(renderOrder(v, locale, takeFlash(req, reply), { publicBaseUrl: deps.publicBaseUrl,
      ...(from === undefined ? {} : {returnHref:customerReturnHref(from)}) }),locale,'orders'), title: orderTitle(locale, v) };
  }));

  // Phase 9 (V1-188) — the proforma as a file, the same text the page shows:
  // "copy it into your own paperwork" had nothing to take it with.
  app.get('/app/orders/:id/proforma.txt', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const v = UUID.test(id) ? await loadOrder(deps.db, s.businessId, id) : null;
    const text = v ? proformaText(v) : null;
    if (!v || !text) return reply.callNotFound();
    return reply.type('text/plain; charset=utf-8')
      .header('content-disposition', `attachment; filename="${proformaFileName(v)}"`)
      .header('cache-control', 'no-store')
      .send(`${text}\n`);
  });

  /**
   * Phase 2c (0151) — the order's proforma link, made or turned off from the conversation or the order (`from`
   * says which page to return to). Making it needs what the proforma needs (`proformaText`), sends nothing, and is
   * idempotent; both are written on the conversation's trail, as the price link's are.
   */
  const proformaLinkAction = (verb: '' | '/off') =>
    app.post(`/app/orders/:id/proforma-link${verb}`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const id = (req.params as { id: string }).id;
      const from = ((req.body ?? {}) as Record<string, string | undefined>)['from'];
      const bid = parseBusinessId(s.businessId);
      const v = bid.ok && UUID.test(id) ? await loadOrder(deps.db, s.businessId, id) : null;
      const to = v && from === 'conversation' ? conversationUrl(v.conversationId) : `/app/orders/${encodeURIComponent(id)}`;
      if (!bid.ok || !v || (verb === '' && proformaText(v) === null)) return flashTo(reply, to, 'pi.owner.flash.failed');
      const done = await withTenantTx(deps.db, bid.value, async (tx) => {
        if (verb === '/off') {
          if (!(await stopProformaLink(tx, bid.value, v.orderId))) return false;
          await tenantRepos(tx, bid.value).events.append(v.conversationId as never, 'proforma_link_off', { orderId: v.orderId });
          return true;
        }
        const made = await makeProformaLink(tx, bid.value, v.orderId);
        if (!made) return false;
        if (made.made) await tenantRepos(tx, bid.value).events.append(v.conversationId as never, 'proforma_link_made', { orderId: v.orderId });
        return true;
      });
      return flashTo(reply, to, done ? (verb === '/off' ? 'pi.owner.flash.off' : 'pi.owner.flash.made') : 'pi.owner.flash.failed');
    });
  proformaLinkAction('');
  proformaLinkAction('/off');

  app.post('/app/orders/:id/update', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const id = (req.params as { id: string }).id;
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const r = await recordOrderUpdate(deps.db, s.businessId, id, {
      state: b['state'] ?? '', note: b['note'] ?? null, trackingReference: b['tracking'] ?? null,
      actor: personOf(s).id, now: new Date(),
    });
    return flashTo(reply, customerActionHref(req, `/app/orders/${encodeURIComponent(id)}`), `order.flash.${r.code === 'recorded' ? 'recorded' : r.code}` as MessageKey);
  });

  // Jury fix G3 (0259) — an order's payment mark, its address, and its lines: anyone who works on orders, as the
  // stage is. Each answers on the order's page.
  const orderAction = (path: string, act: (tx: Tx, bid: BusinessId, id: string, b: Record<string, string | undefined>,
    s: NonNullable<ReturnType<typeof sessionOf>>, params: Record<string, string>) => Promise<MessageKey>) =>
    app.post(`/app/orders/:id${path}`, async (req, reply) => {
      const s = sessionOf(req);
      if (!s) return reply.redirect('/login');
      const params = req.params as Record<string, string>;
      const id = params['id'] ?? '';
      const bid = parseBusinessId(s.businessId);
      const to = customerActionHref(req, `/app/orders/${encodeURIComponent(id)}`);
      if (!bid.ok || !UUID.test(id)) return flashTo(reply, to, 'order.flash.failed');
      const b = (req.body ?? {}) as Record<string, string | undefined>;
      const key = await withTenantTx(deps.db, bid.value, (tx) => act(tx, bid.value, id, b, s, params));
      return flashTo(reply, to, key);
    });
  orderAction('/payment', async (tx, bid, id, b) => {
    const st = b['state'];
    return isPaymentState(st) && await setPaymentState(tx, bid, id, st, new Date()) ? 'juryG.order.flash.payment' : 'order.flash.failed';
  });
  orderAction('/address', async (tx, bid, id, b) => {
    const a = (b['address'] ?? '').trim().slice(0, 500) || null;
    return await setShippingAddress(tx, bid, id, a) ? 'juryG.order.flash.address' : 'order.flash.failed';
  });
  orderAction('/lines', async (tx, bid, id, b, s) => {
    const productId = (b['product'] ?? '').trim();
    const description = (b['description'] ?? '').trim().slice(0, 200) || null;
    const option = (b['option'] ?? '').trim().slice(0, 200) || null;
    const qty = Number((b['quantity'] ?? '').trim());
    const rawPrice = (b['price'] ?? '').trim();
    const read = rawPrice === '' ? null : readTypedAmount(rawPrice);
    const price = read === null || read === 'ambiguous' || signOf(read) < 0 ? null : roundDecimal(read, 4);
    if ((!UUID.test(productId) && !description) || !Number.isInteger(qty) || qty < 1 || qty > 1_000_000
      || (rawPrice !== '' && price === null)) return 'juryG.order.flash.lineRefused';
    const n = await addOrderLine(tx, bid, id, { productId: UUID.test(productId) ? productId : null, description, option,
      quantity: qty, unitPrice: price === null ? null : String(price), actor: personOf(s).id });
    return n === null ? 'juryG.order.flash.lineRefused' : 'juryG.order.flash.lineAdded';
  });
  orderAction('/lines/:n/remove', async (tx, bid, id, _b, s, params) =>
    await removeOrderLine(tx, bid, id, Number(params['n']), personOf(s).id) ? 'juryG.order.flash.lineRemoved' : 'order.flash.failed');

  const teamBid = (raw: string): BusinessId | null => { const b = parseBusinessId(raw); return b.ok ? b.value : null; };
  // M47 — who works here. OWNER ONLY: handing someone a way in is hers — and
  // since G9a the page too, not only the form's POST.
  app.get('/app/settings/team', ownerPage('people', 'settings', '/app/settings/setup', async (sess, req, reply, locale) => {
    // A code is shown ONCE: read from the cookie the POST set, and cleared in
    // the same response. Never in a URL, never stored.
    const cookie = parseCookies(req.headers.cookie)[ISSUED_COOKIE];
    const justIssued = readIssuedCode(deps.sessionSecret, cookie, Date.now());
    if (cookie !== undefined) writeCookie(reply, ISSUED_COOKIE, '', { path: ISSUED_PATH, maxAgeSec: 0 });
    return renderPeople({
      people: await loadPeople(deps.db, sess.businessId), justIssued,
      business: businessName(),
      // S3 (0198) — hand-offs in turn.
      ...(teamBid(sess.businessId) ? { rotation: await withTenantTx(deps.db, teamBid(sess.businessId)!, (tx) => rotationOf(tx, teamBid(sess.businessId)!)) } : {}),
    }, locale,
      takeFlash(req, reply));
  }));

  // Jury fix S4 (2026-12-04) — Team's two sub-pages: inviting someone, and the whole table of what each role can do.
  app.get(TEAM_INVITE_PAGE, ownerPage('people', 'settings', '/app/settings/setup', async (sess, req, reply, locale) =>
    // J2 — the people too: anyone who still signs in with a code can be sent a link from here.
    renderPeople({ people: await loadPeople(deps.db, sess.businessId), justIssued: null, business: businessName() }, locale, takeFlash(req, reply), new Date(), 'invite')));
  app.get(TEAM_ROLES_PAGE, ownerPage('people', 'settings', '/app/settings/setup', async (_sess, req, reply, locale) =>
    renderPeople({ people: [], justIssued: null, business: businessName() }, locale, takeFlash(req, reply), new Date(), 'roles')));

  /**
   * Block G (0255) — Settings → Team groups: the team's own Telegram groups, the owner's (`people`, as Team is). A code
   * made here is drawn on the page this POST answers with: never in an address, kept only as its hash.
   */
  const isUuid = (x: string): boolean => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
  const teamGroupsPage = async (s: OwnerSession, req: FastifyRequest, reply: FastifyReply, locale: Locale,
    code: { purpose: 'group' | 'member'; code: string; who?: string } | null) => {
    const bid = teamBid(s.businessId)!;
    const v = await withTenantTx(deps.db, bid, async (tx) => ({ groups: await groupsView(tx, bid), people: await teamPeople(tx, bid) }));
    const body = renderTeamGroups({ bot: deps.teamGroupsBot ?? null, ...v, code, now: new Date() }, locale, takeFlash(req, reply));
    return reply.type('text/html; charset=utf-8').send(page(req, { title: t(locale, 'tgPage.title'), active: 'people', bodyHtml: body }));
  };
  app.get(TEAM_GROUPS_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/setup');
    if (!s || !teamBid(s.businessId)) return reply;
    return teamGroupsPage(s, req, reply, localeOf(req), null);
  });
  app.post(`${TEAM_GROUPS_PAGE}/code`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid || !deps.teamGroupsBot) return reply.redirect(TEAM_GROUPS_PAGE);
    const code = await withTenantTx(deps.db, bid, (tx) => makeCode(tx, bid, 'group', null, personOf(s).id));
    return teamGroupsPage(s, req, reply, localeOf(req), { purpose: 'group', code });
  });
  app.post(`${TEAM_GROUPS_PAGE}/member-code`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid || !deps.teamGroupsBot) return reply.redirect(TEAM_GROUPS_PAGE);
    const person = String((req.body as { person?: unknown } | undefined)?.person ?? '');
    const made = await withTenantTx(deps.db, bid, async (tx) => {
      const who = (await teamPeople(tx, bid)).find((p) => p.id === person && !p.accountant);
      return who ? { code: await makeCode(tx, bid, 'member', who.id, personOf(s).id), who: who.name } : null;
    });
    if (!made) return flashTo(reply, TEAM_GROUPS_PAGE, 'tgPage.flash.notSaved');
    return teamGroupsPage(s, req, reply, localeOf(req), { purpose: 'member', code: made.code, who: made.who });
  });
  app.post(`${TEAM_GROUPS_PAGE}/:id/access`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const access = (req.body as { access?: unknown } | undefined)?.access;
    const id = (req.params as { id: string }).id;
    const done = (access === 'public' || access === 'team') && isUuid(id)
      && await withTenantTx(deps.db, bid, (tx) => setGroup(tx, bid, id, { access }, personOf(s).id));
    return flashTo(reply, `${TEAM_GROUPS_PAGE}#group-${id}`, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/:id/money`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = isUuid(id) && await withTenantTx(deps.db, bid, (tx) => setGroup(tx, bid, id, { money: on }, personOf(s).id));
    return flashTo(reply, `${TEAM_GROUPS_PAGE}#group-${id}`, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/:id/unlink`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const done = isUuid(id) && await withTenantTx(deps.db, bid, (tx) => unlinkGroup(tx, bid, id, personOf(s).id));
    return flashTo(reply, TEAM_GROUPS_PAGE, done ? 'tgPage.flash.unlinked' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/members/:id/match`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const person = String((req.body as { person?: unknown } | undefined)?.person ?? '');
    const done = isUuid(id) && (person === '' || isUuid(person)) && await withTenantTx(deps.db, bid, async (tx) => {
      // An accountant is never a group's team member: matched, they would see what only the team sees.
      if (person !== '' && !(await teamPeople(tx, bid)).some((p) => p.id === person && !p.accountant)) return false;
      return matchMember(tx, bid, id, person === '' ? null : person, personOf(s).id);
    });
    return flashTo(reply, TEAM_GROUPS_PAGE, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });
  app.post(`${TEAM_GROUPS_PAGE}/members/:id/trusted`, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_GROUPS_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_GROUPS_PAGE);
    const id = (req.params as { id: string }).id;
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = isUuid(id) && await withTenantTx(deps.db, bid, (tx) => setTrusted(tx, bid, id, on, personOf(s).id));
    return flashTo(reply, TEAM_GROUPS_PAGE, done ? 'tgPage.flash.saved' : 'tgPage.flash.notSaved');
  });

  /** S3 (0198) — hand-offs in turn, on or off, and one person's place in it: the owner's (`people`). */
  app.post('/app/settings/people/turn', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people#turn');
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect('/app/settings/people');
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    await withTenantTx(deps.db, bid, (tx) => setRotationOn(tx, bid, on));
    return flashTo(reply, '/app/settings/people#turn', on ? 'turn.flash.on' : 'turn.flash.off');
  });
  app.post('/app/settings/people/:id/turn', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people#turn');
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect('/app/settings/people');
    const f = (req.body ?? {}) as { inTurn?: unknown; awayUntil?: unknown };
    const day = typeof f.awayUntil === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(f.awayUntil) ? f.awayUntil : '';
    // Away until the END of that day, in the workspace's own day; an empty box is "here".
    const awayUntil = day ? dayStart(addDays(day, 1), workspaceZone()) : null;
    const done = await withTenantTx(deps.db, bid, (tx) => setPersonTurn(tx, bid, (req.params as { id: string }).id, { inRotation: f.inTurn === '1', awayUntil }));
    return flashTo(reply, '/app/settings/people#turn', done ? 'turn.flash.saved' : 'turn.flash.notSaved');
  });

  /**
   * Rule 104 — "In turn" is a switch in a person's row: it acts at once, and leaves the day they are away until as
   * it is (the older route above sets both, for a form that carries both).
   */
  /** J7 (rule 138) — the owner makes a member of the team a team lead, or a lead a member of the team again. */
  app.post('/app/settings/people/:id/role', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', `${TEAM_PAGE}#people`);
    if (!s) return reply;
    const id = (req.params as { id: string }).id;
    const role = (req.body as { role?: unknown } | undefined)?.role;
    if (role !== 'team' && role !== 'lead') return flashTo(reply, `${TEAM_PAGE}#people`, 'people.flash.failed');
    const r = await setPersonRole(deps.db, s.businessId, id, role);
    return flashTo(reply, `${TEAM_PAGE}#people`, r === 'failed' ? 'people.flash.failed' : r === 'same' ? 'j7.flash.same' : 'j7.flash.changed');
  });
  app.post('/app/settings/people/:id/in-turn', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people#turn');
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect('/app/settings/people');
    const id = (req.params as { id: string }).id;
    const on = (req.body as { on?: unknown } | undefined)?.on === '1';
    const done = await withTenantTx(deps.db, bid, async (tx) => {
      const person = (await rotationOf(tx, bid)).people.find((p) => p.id === id);
      return person ? setPersonTurn(tx, bid, id, { inRotation: on, awayUntil: person.awayUntil }) : false;
    });
    return flashTo(reply, `${TEAM_PAGE}#people`, done ? 'turn.flash.saved' : 'turn.flash.notSaved');
  });
  /**
   * Rule 104 — Team's ONE Save: every person's "Away until" (a date is a field), and a name asked of someone called
   * by the business's name. The names are checked first; then only what was changed is saved, each with the save it
   * always had (`setPersonTurn`, which keeps the person in turn or not as they are; `renamePerson`).
   */
  app.post(TEAM_PAGE, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', TEAM_PAGE);
    if (!s) return reply;
    const bid = teamBid(s.businessId); if (!bid) return reply.redirect(TEAM_PAGE);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const now = new Date();
    const names = Object.entries(b).flatMap(([k, v]) => /^name_[0-9a-f-]{36}$/i.test(k) && typeof v === 'string' && v.trim() !== '' ? [{ id: k.slice(5), name: v }] : []);
    for (const n of names) {
      const v = validatePerson(n.name);
      if (!v.ok) return flashTo(reply, TEAM_PAGE, `people.flash.${v.error}` as MessageKey);
    }
    let failed = false;
    await withTenantTx(deps.db, bid, async (tx) => {
      for (const p of (await rotationOf(tx, bid)).people) {
        const sent = b[`away_${p.id}`];
        if (p.accountant || typeof sent !== 'string') continue;
        const day = /^\d{4}-\d{2}-\d{2}$/.test(sent) ? sent : '';
        if (day === awayDay(p.awayUntil, now)) continue;
        // Away until the END of that day, in the workspace's own day; an empty box is "here".
        if (!await setPersonTurn(tx, bid, p.id, { inRotation: p.inRotation, awayUntil: day ? dayStart(addDays(day, 1), workspaceZone()) : null })) failed = true;
      }
    });
    for (const n of names) if ((await renamePerson(deps.db, s.businessId, n.id, n.name)).code !== 'renamed') failed = true;
    return flashTo(reply, TEAM_PAGE, failed ? 'turn.flash.notSaved' : 'ws.flash.saved');
  });

  /**
   * Jury fix J2 (0257; SELLER-21, SELLER-M6, SELLER-36, BOOKS-35) — a teammate is invited by a link, not handed a code.
   * The login and its one-time link to choose a password are made by `invite_login`; the link is e-mailed where this
   * installation sends mail, and shown once on Team (a five-minute cookie, never a URL) to share on WhatsApp or copy.
   * The access code `addPerson` still makes is never shown: the person's way in is their own e-mail and password.
   */
  const inviteLinkOf = (req: FastifyRequest, token: string, locale: Locale): string =>
    `${(deps.publicBaseUrl ?? `${req.protocol}://${req.hostname}`).replace(/\/+$/, '')}/login/set-password?t=${token}&l=${locale}`;
  const issueInvite = async (
    req: FastifyRequest, reply: FastifyReply, s: OwnerSession, person: { id: string; name: string }, email: string,
  ): Promise<InviteOutcome> => {
    const locale = localeOf(req);
    const token = randomBytes(32).toString('base64url');
    const outcome = await inviteLogin(deps.db, {
      businessId: s.businessId, personId: person.id, email,
      passwordHash: await hashPassword(randomBytes(32).toString('base64url')),
      tokenHash: setupTokenHash(token), minutes: INVITE_DAYS * 24 * 60, madeBy: `invite:${personOf(s).id}`,
    }).catch((): InviteOutcome => 'bad');
    if (outcome !== 'made' && outcome !== 'again') return outcome;
    const link = inviteLinkOf(req, token, locale);
    let mailedTo: string | null = null;
    if (codeMail) {
      const sent = await codeMail.send({
        to: email, subject: mailT(locale, 'invite.mail.subject', { business: businessName() ?? 'Nomi' }),
        // As the reset mail: the address isolated, the link bare on its own line.
        text: mailT(locale, 'invite.mail.body', { name: person.name, business: businessName() ?? 'Nomi', link, days: INVITE_DAYS }),
      }).catch(() => ({ ok: false as const, error: 'unreachable' }));
      if (sent.ok) mailedTo = email;
      else req.log.warn({ reason: sent.error }, 'invitation mail could not be sent');
    }
    writeCookie(reply, ISSUED_COOKIE, mintIssuedCode(deps.sessionSecret, { name: person.name, link, mailedTo }, Date.now()),
      { path: ISSUED_PATH, maxAgeSec: Math.floor(ISSUED_TTL_MS / 1000) });
    return outcome;
  };

  app.post('/app/settings/people', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const body = (req.body as { name?: string; email?: string; accountant?: string } | undefined) ?? {};
    const name = String(body.name ?? '');
    const email = normalizeEmail(String(body.email ?? ''));
    // A6 — an accountant only where the books are on (the box is not drawn elsewhere; a forged one is refused).
    if (body.accountant === 'on' && !booksShown()) return flashTo(reply, TEAM_INVITE_PAGE, 'people.flash.failed');
    if (!isEmailShape(email) || email.length > 254) return flashTo(reply, TEAM_INVITE_PAGE, 'invite.flash.email');
    // Checked before anyone is added, so a refused address leaves nobody behind.
    if (await lookupLogin(deps.db, email).catch(() => null)) return flashTo(reply, TEAM_INVITE_PAGE, 'invite.flash.taken');
    const r = await addPerson(deps.db, s.businessId, deps.sessionSecret, name, body.accountant === 'on' ? 'accountant' : 'team');
    if (r.code !== 'added') {
      return flashTo(reply, TEAM_INVITE_PAGE, `people.flash.${r.code}` as MessageKey);
    }
    const outcome = await issueInvite(req, reply, s, { id: r.id, name: r.name }, email);
    if (outcome !== 'made') {
      // The address was taken between the check and the write, or the write failed: the person goes again.
      await removePerson(deps.db, s.businessId, r.id).catch(() => undefined);
      return flashTo(reply, TEAM_INVITE_PAGE, outcome === 'taken' ? 'invite.flash.taken' : 'people.flash.failed');
    }
    return flashTo(reply, '/app/settings/people', 'invite.flash.invited', { name: r.name });
  });

  /** J2 — someone already on the team who still signs in with a code gets a link to an e-mail sign-in of their own. */
  app.post(TEAM_LINK_ACTION, async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const body = (req.body as { person?: string; email?: string } | undefined) ?? {};
    const email = normalizeEmail(String(body.email ?? ''));
    const id = String(body.person ?? '');
    if (!isEmailShape(email) || email.length > 254) return flashTo(reply, TEAM_INVITE_PAGE, 'invite.flash.email');
    const person = (await loadPeople(deps.db, s.businessId)).find((p) => p.id === id && !p.isOwner);
    if (!person) return flashTo(reply, TEAM_INVITE_PAGE, 'people.flash.failed');
    const outcome = await issueInvite(req, reply, s, person, email);
    if (outcome === 'made' || outcome === 'again') return flashTo(reply, '/app/settings/people', 'invite.flash.invited', { name: person.name });
    const key: MessageKey = outcome === 'taken' ? 'invite.flash.taken' : outcome === 'signed_in' ? 'invite.flash.signedIn'
      : outcome === 'other_email' ? 'invite.flash.otherEmail' : 'people.flash.failed';
    return flashTo(reply, TEAM_INVITE_PAGE, key);
  });

  // A5 — who answers buyers. Owner-only by the same rule as people: it is the team.
  const teamFlash = (reply: FastifyReply, key: MessageKey, params?: Record<string, string | number>) =>
    flashTo(reply, '/app/assistant/name#assistants', key, params);

  app.post('/app/settings/people/assistants', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const r = await addAssistantFromForm(deps.db, s.businessId, (req.body ?? {}) as Record<string, unknown>, personOf(s).id);
    facts.evict(s.businessId);
    return teamFlash(reply, assistantFlash(r.outcome, 'added'), { who: r.name });
  });

  app.post('/app/settings/people/assistants/:id', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const body = (req.body ?? {}) as Record<string, unknown>;
    // Jury fix D15 (SELLER-28) — Save on the main assistant while its name waits IS the confirmation (rule 2): the
    // same write the old "Confirm the name" made (nameAssistant), before the rest of the form is saved.
    let confirmed = false;
    if (body['confirm_name'] === '1') {
      const main = (await loadAssistants(deps.db, s.businessId)).find((a) => a.isDefault);
      if (main && main.id === (req.params as { id: string }).id) {
        const r = await nameAssistant(deps.db, s.businessId, String(body['name'] ?? ''), personOf(s).id);
        if (!r.ok) return teamFlash(reply, `pilot.assistant.problem.${r.problem}` as MessageKey);
        facts.evict(s.businessId);
        confirmed = true;
      }
    }
    // 0230 — before it goes live: every saved case runs against the new voice first, when there are any.
    if (/^[0-9a-f-]{36}$/i.test((req.params as { id: string }).id)) {
      const staged = await checkFirst(s, { kind: 'voice', assistantId: (req.params as { id: string }).id, input: { name: String(body['name'] ?? ''), role: String(body['role'] ?? ''), note: String(body['note'] ?? ''),
        channels: channelsFromForm(body), tone: String(body['tone'] ?? ''), length: String(body['length'] ?? ''), emoji: String(body['emoji'] ?? '') } }, String(body['name'] ?? '').trim().slice(0, 200), []);
      if (staged) return flashTo(reply, `${CHECKS}/${staged}`, 'cases.flash.started', { n: 0 });
    }
    const outcome = await updateAssistantFromForm(deps.db, s.businessId, (req.params as { id: string }).id,
      body, personOf(s).id);
    facts.evict(s.businessId);
    return teamFlash(reply, confirmed && outcome === 'saved' ? 'as.d15.flash.confirmed' : assistantFlash(outcome, 'saved'));
  });

  app.post('/app/settings/people/assistants/:id/archive', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const outcome = await archiveAssistantById(deps.db, s.businessId, (req.params as { id: string }).id, personOf(s).id);
    return teamFlash(reply, assistantFlash(outcome, 'archived'));
  });

  // The design pass (UI-PASS 5) — a person called by the business's name is
  // asked for their own; the owner's act, like adding and removing people.
  app.post('/app/settings/people/:id/name', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const r = await renamePerson(deps.db, s.businessId, (req.params as { id: string }).id,
      String((req.body as { name?: string } | undefined)?.name ?? ''));
    return r.code === 'renamed'
      ? flashTo(reply, '/app/settings/people', 'people.flash.renamed', { name: r.name })
      : flashTo(reply, '/app/settings/people', `people.flash.${r.code}` as MessageKey);
  });

  app.post('/app/settings/people/:id/remove', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'people', '/app/settings/people');
    if (!s) return reply;
    const r = await removePerson(deps.db, s.businessId, (req.params as { id: string }).id);
    // S1 — signed out NOW, not within the minute the answer is remembered for.
    liveness.evict(livenessKey(s.businessId, (req.params as { id: string }).id));
    return flashTo(reply, '/app/settings/people', r.code === 'removed' ? 'people.flash.removed' : 'people.flash.failed');
  });
}
