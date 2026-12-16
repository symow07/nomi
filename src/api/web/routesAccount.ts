import * as show from './values.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx } from '../../db/client.js';
import { loadOperationsSnapshot } from './operations.js';
import { loadSplitData, renderSplitToday } from './splitToday.js';
import { loadKnowledgeOps } from './knowledge-insights.js';
import { loadPendingSpotChecks } from '../../pipeline/spotChecks.js';
import { loadInsights, renderInsights } from './insights.js';
import {
  unsubscribeMetaPage,
} from '../../channels/meta/connect.js';
import {
  todayMark,
  todayDecisionRevision,
  todayWatch,
} from './live.js';
import { loadToday } from './today.js';
import { liveMetaAccount } from '../../db/metaAccounts.js';
import { decryptSecret } from '../../security/credentials.js';
import {
  renamePerson,
} from './people.js';
import { booksMay, validatePerson } from '../../core/conversation/people.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { liveRegion, flashBanner } from './flash.js';
import { renderAccount, ACCOUNT_SAVE } from './account.js';
import { renderInstall, INSTALL_PATH } from './installPage.js';
import { csvFile, csvFilename } from '../../core/owner/csv.js';
import { recordExport } from './dataExport.js';
import { loadBuyerCopy } from './buyerCopy.js';
import { askWorkspaceDeletion, withdrawDeletion } from './dataRights.js';
import { closeWorkspace, erasureNotice, renderCloseAsk } from './erasure.js';
import { markLedgerMailed } from '../../db/erasureMail.js';
import { livenessKey } from './liveness.js';
import {
  loginOfPerson,
  setPassword,
} from '../../db/accounts.js';
import { hashPassword, verifyPassword, PASSWORD_MIN, PASSWORD_MAX } from '../../security/password.js';
import { localPath, SESSION_TTL_MS, type OwnerSession } from './session.js';
import { type Locale, parseLocale } from '../../core/owner/i18n/locale.js';
import { type MessageKey } from '../../core/owner/i18n/messages.js';
import { t, booksShown, viewerRole } from './say.js';
import {
  ledgerIds,
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerAccountRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    UUID,
    accountName,
    authed,
    codec,
    endedSessions,
    exportThrottle,
    facts,
    flashTo,
    liveness,
    localeOf,
    loginThrottle,
    messagingEnabled,
    ownerOnly,
    page,
    passwordVersionOf,
    personOf,
    recoveryOn,
    sessionOf,
    setCookie,
    setLocaleCookie,
    splitRail,
    takeFlash,
  } = kit;

    /**
   * D7 (the data-protection audit, 2026-10-12) — the copy for ONE customer, when
   * they ask what is kept about them: every row of the same person (D3), one
   * file. Owner-only, throttled with the other downloads, written on the
   * business's own audit trail, never cached.
   */
  app.get('/app/conversations/:conversationId/copy.csv', async (req, reply) => {
    const conversationId = (req.params as { conversationId: string }).conversationId;
    const here = `/app/conversations/${encodeURIComponent(conversationId)}#copy`;
    const s = await ownerOnly(req, reply, 'data_rights', here);
    if (!s) return reply;
    if (!exportThrottle.allow(`export:${s.businessId}`, Date.now())) {
      return flashTo(reply, here, 'data.export.flash.tooMany');
    }
    const copy = await loadBuyerCopy(deps.db, s.businessId, conversationId);
    if (!copy) return reply.callNotFound();
    await recordExport(deps.db, s.businessId, 'customer-copy', copy.sheet.rows.length, personOf(s).id);
    const locale = localeOf(req);
    // In the reader's plain letters, as the other downloads are named.
    const name = locale === 'es' ? 'copia-del-cliente' : locale === 'fr' ? 'copie-client' : 'customer-copy';
    return reply
      .type('text/csv; charset=utf-8')
      .header('content-disposition', `attachment; filename="${csvFilename(name, new Date())}"`)
      .header('cache-control', 'no-store')
      .send(csvFile(copy.sheet.header, copy.sheet.rows, show.csvDialectFor(locale)));
  });

  /**
   * The workspace that cannot close itself asks the Nomi team instead.
   *
   * 0126 — closing is the owner's own act (below), for every workspace but
   * the installation's own (the one the access code opens): that one is never
   * erased from inside it, so its owner records a request here and the
   * operator carries it out with tools/erase-workspace.mjs — the same steps
   * closing runs. Any other workspace posting here (a page left open from
   * before closing was a button) is told where it went; nothing is recorded.
   *
   * THE NAME IS TYPED; pressing twice is ONE request (0064's index). A
   * REQUEST NOBODY HEARS IS A ROW IN A TABLE: the operator is told the day it
   * is asked, at LEGAL_CONTACT_EMAIL, after the row is written and never
   * instead of it; the ids and the date, never the note.
   */
  app.post('/app/settings/data/delete', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/data');
    if (!s) return reply;
    if (!(s.businessId === deps.businessId || personOf(s).id === 'owner')) {
      return flashTo(reply, '/app/settings/data#close', 'data.flash.moved');
    }
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const note = String(b['note'] ?? '').trim().slice(0, 500) || null;
    const r = await askWorkspaceDeletion(deps.db, s.businessId, String(b['name'] ?? ''), personOf(s).id, note);
    if (r === 'asked' && deps.systemMail && deps.legalContact) {
      const when = new Date().toISOString().slice(0, 10);
      void deps.systemMail.send({
        to: deps.legalContact,
        subject: `Deletion requested · ${s.businessId}`,
        text: `The installation's own workspace asked for everything to be deleted.\n\n`
          + `workspace: ${s.businessId}\nasked by: ${personOf(s).id}\nasked on: ${when}\n\n`
          + `Follow docs/operations/DATA-DELETION-RUNBOOK.md — offer the export first; tools/erase-workspace.mjs carries it out.\n`,
      }).then(
        (m) => { if (!m.ok) req.log.warn({ reason: m.error }, 'deletion request notice could not be sent'); },
        (e: unknown) => req.log.warn({ err: e }, 'deletion request notice could not be sent'),
      );
    }
    return flashTo(reply, '/app/settings/data#close', `data.flash.${r}` as MessageKey);
  });

  /**
   * 0126 — THE OWNER CLOSES THE WORKSPACE, AND IT IS ERASED AT ONCE (the
   * owner's direction, 2026-10-04: "delete them … when the workspace closes";
   * no grace — the typed name and the asking are the guard, and the copy of
   * everything is one row above on the same page).
   *
   * Owner only, twice: the route (`data_rights`) and the database
   * (`close_workspace` checks the person is this workspace's owner, and takes
   * the workspace from the transaction). Never the installation's own
   * workspace — the one the access code opens — nor a practice copy, nor while
   * a paid plan runs. With no script the first post is answered with a page
   * that asks; then the database erases everything, the session is ended and
   * the owner lands, signed out, on a page that says what happened. Everyone
   * else signed in to it is signed out at their next page (S1: their person is
   * gone). The operator is sent the erasure's ledger line, ids only.
   */
  app.post('/app/settings/data/close', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/data');
    if (!s) return reply;
    const locale = localeOf(req);
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    const typed = String(b['name'] ?? '').slice(0, 200);
    if (s.businessId === deps.businessId || personOf(s).id === 'owner') {
      return flashTo(reply, '/app/settings/data#close', 'data.flash.protected');
    }
    const bid = parseBusinessId(s.businessId);
    const name = bid.ok ? await withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ name: string }>`
      select name from businesses where id = ${bid.value}::uuid`.execute(tx)).rows[0]?.name ?? '') : '';
    if (typed.trim().toLocaleLowerCase() !== name.trim().toLocaleLowerCase() || name === '') {
      return flashTo(reply, '/app/settings/data#close', 'data.flash.name_wrong');
    }
    if (b['asked'] !== '1') {
      return reply.type('text/html; charset=utf-8').send(page(req, {
        title: t(locale, 'data.title'), active: 'settings', bodyHtml: renderCloseAsk(locale, typed, name),
      }));
    }
    // Block 1 #8 (2026-11-06) — the Page's subscription at Meta goes with the workspace: read BEFORE the erasure takes the
    // row, told to Meta AFTER the closure is committed (as suspend-workspace does), a failure recorded, the closure
    // complete either way — nothing of theirs may keep arriving at a webhook for a workspace that no longer exists.
    const mc = deps.metaConnect ?? null;
    const metaPage = mc?.credentialKey && bid.ok ? await withTenantTx(deps.db, bid.value, (tx) => liveMetaAccount(tx, bid.value)).catch(() => null) : null;
    const r = await closeWorkspace(deps.db, s.businessId, typed, personOf(s).id);
    if (r.outcome === 'closed' && metaPage && mc?.credentialKey) {
      try {
        const token = decryptSecret(metaPage.ciphertext, mc.credentialKey).plain;
        await unsubscribeMetaPage({ pageId: metaPage.pageId, token }, mc.graphVersion, mc.fetchImpl);
      } catch (e) {
        req.log.warn({ err: e }, 'the closed workspace\'s Page could not be unsubscribed at Meta');
        if (deps.reportError) void deps.reportError(e, 'web', { route: 'POST /app/settings/data/close (meta unsubscribe)', businessId: s.businessId });
      }
    }
    if (r.outcome === 'refused') {
      req.log.error({ err: r.error }, 'closing a workspace was refused by the erasure');
      if (deps.reportError) void deps.reportError(r.error, 'web', { route: 'POST /app/settings/data/close', businessId: s.businessId });
      return flashTo(reply, '/app/settings/data#close', 'data.flash.eraseRefused');
    }
    if (r.outcome !== 'closed') {
      return flashTo(reply, '/app/settings/data#close', ({
        name_wrong: 'data.flash.name_wrong', protected: 'data.flash.protected', paid: 'data.flash.paid',
        not_owner: 'staff.notAllowed', busy: 'data.flash.busy', books_first: 'data.flash.booksFirst', papers_first: 'data.flash.papersFirst',
      } as const)[r.outcome]);
    }
    facts.evict(s.businessId);
    liveness.evictBusiness(s.businessId);
    if (deps.systemMail && deps.legalContact) {
      const mail = erasureNotice('workspace', r.line ? [r.line] : []);
      void deps.systemMail.send({ to: deps.legalContact, ...mail }).then(
        // D12 (0141) — noted once it went; if it did not, the fifteen-minute job sends the line.
        async (m) => { if (!m.ok) req.log.warn({ reason: m.error }, 'workspace erasure notice could not be sent'); else await markLedgerMailed(deps.db, ledgerIds(r.line ? [r.line] : [])); },
        (e: unknown) => req.log.warn({ err: e }, 'workspace erasure notice could not be sent'),
      );
    }
    setCookie(reply, '', 0);
    return reply.redirect('/closed');
  });

  app.post('/app/settings/data/withdraw', async (req, reply) => {
    const s = await ownerOnly(req, reply, 'data_rights', '/app/settings/data');
    if (!s) return reply;
    const id = String((req.body as { id?: string } | undefined)?.id ?? '');
    const r = UUID.test(id)
      ? await withdrawDeletion(deps.db, s.businessId, id, personOf(s).id)
      : 'failed';
    return flashTo(reply, '/app/settings/data', `data.flash.${r}` as MessageKey);
  });

  /**
   * The password, changed against the present one. One function for the older route and for Account's one Save
   * (rule 104): what it answers is the notice's key, and for a refusal about one field, which field.
   */
  const changePassword = async (s: OwnerSession, reply: FastifyReply, current: string, next: string):
    Promise<{ readonly key: MessageKey; readonly field?: 'current' | 'next' }> => {
    const bid = parseBusinessId(s.businessId);
    const mine = bid.ok ? await loginOfPerson(deps.db, bid.value, personOf(s).id).catch(() => null) : null;
    if (!bid.ok || !mine) return { key: 'account.flash.failed' };
    if (!loginThrottle.allow(`pw:${personOf(s).id}`, Date.now())) return { key: 'account.flash.failed' };
    if (!(await verifyPassword(current, mine.passwordHash))) return { key: 'account.flash.wrong', field: 'current' };
    if (next.length < PASSWORD_MIN || next.length > PASSWORD_MAX) return { key: 'account.flash.short', field: 'next' };
    const saved = await setPassword(deps.db, bid.value, personOf(s).id, await hashPassword(next)).catch(() => false);
    if (saved) {
      // S1 — every OTHER session she has open ends now; this one is re-issued
      // with the new password's stamp, so she stays on the page she is on.
      liveness.evict(livenessKey(s.businessId, personOf(s).id));
      const pv = await passwordVersionOf(s.businessId, personOf(s).id);
      setCookie(reply, codec.sign({ businessId: s.businessId, exp: Date.now() + SESSION_TTL_MS, person: personOf(s), ...(pv === undefined ? {} : { pv }) }),
        Math.floor(SESSION_TTL_MS / 1000));
    }
    return { key: saved ? 'account.flash.changed' : 'account.flash.failed' };
  };
  app.post('/app/settings/account/password', async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const b = (req.body ?? {}) as { current?: string; next?: string };
    const r = await changePassword(s, reply, String(b.current ?? ''), String(b.next ?? ''));
    return flashTo(reply, '/app/settings/account', r.key, { n: PASSWORD_MIN });
  });

  /**
   * The language a person reads Nomi in: the cookie, and for the signed-in OWNER the language their alerts use (a
   * colleague switching their own page leaves the owner's alerts alone; a link from another site switches the page
   * but never the alerts — the IDOR audit, 2026-10-08). One function for `/locale` and for Account's one Save.
   */
  const applyLocale = async (req: FastifyRequest, reply: FastifyReply, set: Locale): Promise<void> => {
    setLocaleCookie(reply, set);
    const s = sessionOf(req);
    const bid = s && personOf(s).isOwner && req.headers['sec-fetch-site'] !== 'cross-site' ? parseBusinessId(s.businessId) : null;
    if (bid?.ok) {
      try {
        await withTenantTx(deps.db, bid.value, (tx) =>
          sql`update businesses set owner_locale = ${set} where id = ${bid.value}`.execute(tx));
      } catch { /* best-effort: the cookie already applied the switch */ }
    }
  };

  /**
   * Rule 104 — Account's ONE Save: the password (only when the person filled its fields) and the language. Checked
   * first: a refusal about the password sends the page back with the reason under its field and nothing saved, the
   * language included. A password is never drawn back.
   */
  app.post(ACCOUNT_SAVE, async (req, reply) => {
    const s = sessionOf(req);
    if (!s) return reply.redirect('/login');
    const locale = localeOf(req);
    const b = (req.body ?? {}) as { current?: string; next?: string; language?: string; name?: string };
    const current = String(b.current ?? ''), next = String(b.next ?? '');
    const language = parseLocale(b.language);
    const bid = parseBusinessId(s.businessId);
    const mine = bid.ok ? await loginOfPerson(deps.db, bid.value, personOf(s).id).catch(() => null) : null;
    const named = await accountName(s);
    const sentBack = (errors: { current?: string; next?: string; name?: string }) => reply.code(422).type('text/html; charset=utf-8').send(page(req, {
      title: t(locale, 'settingsArea.account'), active: 'settings',
      bodyHtml: renderAccount({ email: mine?.email ?? null, passwordMin: PASSWORD_MIN, recovery: recoveryOn, accountant: personOf(s).kind === 'accountant',
        errors, ...(language ? { keptLanguage: language } : {}),
        ...(named.name !== undefined ? { name: b.name ?? named.name, ...(errors.name ? { nameError: errors.name } : {}) } : {}) }, locale, null),
    }));
    let changed = false;
    // Jury fix S4 (2026-12-04): the person's own name, saved with the page's one Save. Checked before anything is
    // written, and written only after the password: a refused Save changes nothing.
    const renaming = named.name !== undefined && typeof b.name === 'string' && b.name.trim() !== named.name.trim();
    if (renaming) {
      const v = validatePerson(b.name);
      if (!v.ok) return sentBack({ name: t(locale, `people.flash.${v.error}` as MessageKey) });
    }
    if (current !== '' || next !== '') {
      if (current === '') return sentBack({ current: t(locale, 'set.account.pw.both') });
      if (next === '') return sentBack({ next: t(locale, 'set.account.pw.both') });
      const r = await changePassword(s, reply, current, next);
      if (r.field) return sentBack({ [r.field]: t(locale, r.key, { n: PASSWORD_MIN }) });
      if (r.key !== 'account.flash.changed') return flashTo(reply, ACCOUNT_SAVE, r.key, { n: PASSWORD_MIN });
      changed = true;
    }
    if (renaming) {
      const r = await renamePerson(deps.db, s.businessId, personOf(s).id, b.name ?? null);
      if (r.code !== 'renamed') return sentBack({ name: t(locale, `people.flash.${r.code}` as MessageKey) });
      facts.evict(s.businessId);
      // The session carries the person's name (the page's frame reads it): re-issued with the new one.
      const pv = await passwordVersionOf(s.businessId, personOf(s).id);
      setCookie(reply, codec.sign({ businessId: s.businessId, exp: Date.now() + SESSION_TTL_MS, person: { ...personOf(s), name: r.name },
        ...(pv === undefined ? {} : { pv }) }), Math.floor(SESSION_TTL_MS / 1000));
    }
    if (language && language !== locale) await applyLocale(req, reply, language);
    return flashTo(reply, ACCOUNT_SAVE, changed ? 'account.flash.changed' : 'set.flash.saved');
  });

  // V1 close-out — Setup signs out with a BUTTON (a form that posts here):
  // ending the session is an action, not a place. The address itself still
  // signs out for anything that learned it as a link.
  // 0243 — and the session ends on the server too: before, the browser was only told to forget the cookie, and a copy
  // of it kept opening the app until it expired (a week). A session signed before 0243 carries no id and cannot be
  // ended this way; it expires as it always did.
  const logout = async (req: FastifyRequest, reply: FastifyReply) => {
    const s = sessionOf(req);
    if (s?.sid) {
      await endedSessions.end(s.sid, s.exp, Date.now())
        .catch((e: unknown) => req.log.warn({ err: e }, 'a signed-out session could not be recorded; it ends in this process only'));
    }
    setCookie(reply, '', 0);
    return reply.redirect('/login');
  };
  app.get('/logout', logout);
  app.post('/logout', logout);

  // ADR-0008: public language switch. Sets the yf_locale cookie, returns to `next`.
  app.get('/locale', async (req, reply) => {
    const q = req.query as { set?: string; next?: string };
    const set = parseLocale(q.set);
    const next = localPath(q.next) ?? '/app';
    // Persist for the logged-in OWNER so WhatsApp alerts use the same language (`applyLocale`).
    if (set) await applyLocale(req, reply, set);
    return reply.redirect(next);
  });

  // ── Operations Home (M16.2b) — "what needs my attention today?" ──────────
  // The landing page now renders the M16.2a operations snapshot: the read model
  // is the boundary, so this route composes loadOperationsSnapshot +
  // renderSplitToday and queries nothing else. Counts only; no new metrics.
  // Rule 191 — how to put Nomi on a home screen. Anyone signed in; reads nothing. Alerts are offered where the person has them.
  app.get(INSTALL_PATH, authed('settings', (s, _req, locale) => ({
    title: t(locale, 'install.title'), bodyHtml: renderInstall(locale, personOf(s).kind !== 'accountant'),
  })));
  app.get('/app', authed('home', async (s, req, locale, reply) => {
    const bid = parseBusinessId(s.businessId);
    const decisionRevision = bid.ok ? await todayDecisionRevision(deps.db, bid.value) : undefined;
    // Phase B: Today composes two EXISTING read models — the operations snapshot
    // and the pilot feedback loop. No new query, no new storage.
    // M34.10 — plus the insights, which are the only part of this page that
    // tells the owner what to DO rather than what happened.
    // The warmth run (phase 2) — plus the day in three zones: who waits for
    // you (the Inbox's own rows), what the assistant handled, three figures.
    const [snapshot, insights, today] = await Promise.all([
      // A1 — HER business, from her session. This read the environment's one
      // business, which was the same thing until a second factory could sign in.
      loadOperationsSnapshot(deps.db, s.businessId, 'today', deps.provider, messagingEnabled),
      loadInsights(deps.db, s.businessId, personOf(s).id),
      loadToday(deps.db, s.businessId, personOf(s).id, new Date()),
    ]);
    // The approved Today layout uses the same readers and approval commands on every installation.
    {
      const person = personOf(s);
      const now = new Date();
      const loaded = await loadSplitData(deps.db, s.businessId, { showBooks: booksShown() && booksMay(person, 'see'), needs: today.needs.review ? [today.needs.review, ...today.needs.rows] : today.needs.rows }, now);
      // Rule 158 — the assistant's day-to-day work is Today's now: the sent replies to check and the questions to teach.
      const assistantWork = viewerRole() === 'accountant' || !bid.ok ? undefined : await Promise.all([
        withTenantTx(deps.db, bid.value, (tx) => loadPendingSpotChecks(tx, bid.value)),
        loadKnowledgeOps(deps.db, s.businessId, 'month'),
      ]).then(([checks, ops]) => ({ checks: checks.length, questions: ops.gaps.map((g) => g.question) })).catch(() => undefined);
      const data = { ...loaded, booksOffer: !booksShown() && person.isOwner, ...(assistantWork ? { assistantWork } : {}) };
      return {
        title: t(locale, 'split.title'), wide: true,
        split: splitRail(person, locale),
        // The notice a refusal sent here (a team member who opened the books, rule 122) is drawn, not dropped.
        bodyHtml: flashBanner(takeFlash(req, reply)) + renderSplitToday(snapshot, locale, today, renderInsights(insights, locale, { bare: true }), data, now),
        live: liveRegion(locale, todayWatch(todayMark(snapshot.attention, snapshot.providerRefusing === true, decisionRevision), data.decision !== null)),
      };
    }
  }));
}
