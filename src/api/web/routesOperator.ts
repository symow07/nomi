import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sql } from 'kysely';
import { withTenantTx } from '../../db/client.js';
import { parseBusinessId } from '../../core/types/ids.js';
import { parseCookies } from './session.js';
import {
  OPERATOR_BASE, OPERATOR_COOKIE, attentionOf, utcDays, FLAG_WORDS,
} from '../../core/ops/operatorConsole.js';
import { newOperatorToken, hashOperatorToken, newOperatorCode, hashOperatorCode, looksLikeCode } from '../../security/operatorSession.js';
import {
  isOperator, issueOperatorCode, unsentOperatorCode, openOperatorSession, checkOperatorSession, endOperatorSession, isSessionRefused,
  opWorkspaces, opUsage, opSpend, opErrors, opFailedSends, opChannels, opQuiet, opBackups, opFlags, opDoors, opInvitations,
  opConnectionAsks, opSiteRequests, opAudit, opSuspend, opRestore, opFlagSet, opFlagClear, opDecideConnection, opInviteMake,
  opInviteRevoke, opSignupMode, opSpendCeiling, opSendCeiling, opTrialGrant, opExempt, opEarned, type PageToCall,
  type OperatorSessionRow, operatorPasskeyIds, issuePasskeyOpenChallenge, operatorPasskeyKey, refusedOperatorPasskey,
  openOperatorSessionWithPasskey, opPasskeys, opPasskeyAddChallenge, opPasskeyAdd, opPasskeyRemove,
} from '../../db/operatorConsole.js';
import { newPasskeyChallenge, hashPasskeyChallenge, passkeyParty, registrationVerdict, checkAssertion, assertionCredential, clientChallenge, clientDataShape } from '../../security/passkey.js';
import { providerHealth } from '../../db/providerState.js';
import { readSchemaState } from '../../db/schemaVersion.js';
import { decryptSecret } from '../../security/credentials.js';
import { subscribeMetaPage, unsubscribeMetaPage } from '../../channels/meta/connect.js';
import { summariseUsage } from './operatorUsage.js';
import {
  operatorPage, outcomeNotice, renderDoor, renderOverview, renderWorkspaces, renderWorkspace, renderMoney, renderTrouble,
  renderDoorsPage, renderInstallation, renderLog, renderPasskeys, parseFilter, filterWorkspaces, type DoorState, type OpTab,
} from './operatorConsole.js';
import type { WebDeps, WebKit } from './app.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_MS = 86_400_000;

/**
 * Rule 195 — THE OPERATOR'S CONSOLE (`/operator`). Its own door, not a workspace role:
 *
 *   1. A signed-in person whom `tools/operators.mjs` put on the operator list asks for a code; it goes to their
 *      sign-in address. Anyone else is told the page is not for them.
 *   2. The code opens a console session: a random token in its own cookie (`yf_op`: HttpOnly, SameSite=Strict, only
 *      under /operator), its SHA-256 in the database. 30 minutes idle, 8 hours at most.
 *   3. Every read and every action goes to a definer function that passes `operator_gate` with that hash, so the
 *      database itself refuses a request without a live session, and logs every one that has one.
 *
 * A POST must come from this site (its Origin, when the browser sends one, is this host). Nothing a customer wrote is
 * read here.
 */
export function registerOperatorRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const { sessionOf } = kit;
  const mail = deps.codeMail ?? deps.systemMail ?? null;

  // The console's own cookie, written whole so the cookie registry's reader sees its lifetime: 8 hours, the session's
  // own limit in 0287 (tests/parity/operator-console.test.ts holds the two equal).
  const OP_COOKIE_FLAGS = 'HttpOnly; Path=/operator; SameSite=Strict; Max-Age=28800';
  const secure = deps.secureCookie ? '; Secure' : '';
  const writeOpCookie = (reply: FastifyReply, value: string | null) => {
    if (value === null) reply.header('set-cookie', `${OPERATOR_COOKIE}=; ${OP_COOKIE_FLAGS.replace(/Max-Age=\d+/, 'Max-Age=0')}${secure}`);
    else reply.header('set-cookie', `${OPERATOR_COOKIE}=${value}; ${OP_COOKIE_FLAGS}${secure}`);
  };
  const tokenHashOf = (req: FastifyRequest): string | null => {
    const raw = parseCookies(req.headers.cookie)[OPERATOR_COOKIE];
    return raw && /^[A-Za-z0-9_-]{40,60}$/.test(raw) ? hashOperatorToken(raw) : null;
  };
  // `same-origin`, never `no-referrer`: under no-referrer a browser sends `Origin: null` with the console's own forms,
  // and the Origin check below refuses them (the owner's first sign-in, 2026-12-15). Other sites still get no referrer.
  const html = (reply: FastifyReply, body: string, status = 200) =>
    reply.code(status).type('text/html; charset=utf-8').header('x-frame-options', 'DENY').header('referrer-policy', 'same-origin').send(body);
  const form = (req: FastifyRequest): Record<string, string> => {
    const b = req.body as Record<string, unknown> | string | undefined;
    if (typeof b === 'string') return Object.fromEntries(new URLSearchParams(b));
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(b ?? {})) if (typeof v === 'string') out[k] = v;
    return out;
  };

  // A POST from another site is refused before anything runs (the cookie's SameSite=Strict is the first line).
  app.addHook('preHandler', async (req, reply) => {
    if (!(req.url === OPERATOR_BASE || req.url.startsWith(`${OPERATOR_BASE}/`) || req.url.startsWith(`${OPERATOR_BASE}?`))) return;
    // Nobody reaches the console without the app's own sign-in first, as every other page.
    if (!appPerson(req)) return reply.redirect(`/login?next=${encodeURIComponent(`${OPERATOR_BASE}/sign-in`)}`, 302);
    if (req.method !== 'POST') return;
    const origin = req.headers.origin;
    if (!origin) return;
    let host: string | null = null;
    try { host = new URL(origin).host; } catch { host = null; }
    if (host !== req.headers.host) return reply.code(403).type('text/plain; charset=utf-8').send('Refused: this form did not come from this site.');
  });

  /** The person the app's own sign-in names, if any (the code goes to their sign-in address). */
  const appPerson = (req: FastifyRequest): { readonly id: string; readonly businessId: string } | null => {
    const s = sessionOf(req);
    const id = s?.person?.id;
    return s && id && UUID_RE.test(id) ? { id, businessId: s.businessId } : null;
  };
  const loginEmail = async (p: { id: string; businessId: string }): Promise<string | null> => {
    const bid = parseBusinessId(p.businessId);
    if (!bid.ok) return null;
    return withTenantTx(deps.db, bid.value, async (tx) => (await sql<{ email: string }>`
      select email from logins where person_id = ${p.id}::uuid and archived_at is null limit 1`.execute(tx)).rows[0]?.email ?? null);
  };
  const masked = (email: string): string => {
    const [u = '', dom = ''] = email.split('@');
    return `${u.slice(0, 2)}${'•'.repeat(Math.max(1, u.length - 2))}@${dom}`;
  };

  /**
   * Every console page: the session, or the door. A session the database refuses mid-page (it lapsed between the
   * check and the read) sends the operator back to the door with the cookie cleared.
   */
  type Ctx = { readonly token: string; readonly me: OperatorSessionRow; readonly now: Date };
  const consolePage = (tab: OpTab | null, title: string, draw: (ctx: Ctx, req: FastifyRequest, reply: FastifyReply) => Promise<string | null>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const token = tokenHashOf(req);
      const me = token ? await checkOperatorSession(deps.db, token) : null;
      if (!token || !me) {
        if (token) writeOpCookie(reply, null);
        return reply.redirect(`${OPERATOR_BASE}/sign-in`, 302);
      }
      try {
        const body = await draw({ token, me, now: new Date() }, req, reply);
        if (body === null) return reply;
        const done = (req.query as { done?: unknown } | undefined)?.done;
        return html(reply, operatorPage({ title, active: tab, who: me.name, body, notice: outcomeNotice(typeof done === 'string' ? done : null) }));
      } catch (e) {
        if (isSessionRefused(e)) { writeOpCookie(reply, null); return reply.redirect(`${OPERATOR_BASE}/sign-in`, 302); }
        throw e;
      }
    };
  const consoleAction = (draw: (ctx: Ctx, f: Record<string, string>, req: FastifyRequest, reply: FastifyReply) => Promise<string | FastifyReply>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const token = tokenHashOf(req);
      if (!token) return reply.redirect(`${OPERATOR_BASE}/sign-in`, 303);
      try {
        const me = await checkOperatorSession(deps.db, token);
        if (!me) { writeOpCookie(reply, null); return reply.redirect(`${OPERATOR_BASE}/sign-in`, 303); }
        const r = await draw({ token, me, now: new Date() }, form(req), req, reply);
        return typeof r === 'string' ? reply.redirect(r, 303) : r;
      } catch (e) {
        if (isSessionRefused(e)) { writeOpCookie(reply, null); return reply.redirect(`${OPERATOR_BASE}/sign-in`, 303); }
        throw e;
      }
    };
  const namesOf = (ws: readonly { id: string; name: string }[]): Map<string, string> => new Map(ws.map((w) => [w.id, w.name]));

  // ── the door ───────────────────────────────────────────────────────────────────────────────────────────────────

  const door = async (req: FastifyRequest, reply: FastifyReply, problem?: DoorState) => {
    const p = appPerson(req);
    if (!p) return reply.redirect(`/login?next=${encodeURIComponent(`${OPERATOR_BASE}/sign-in`)}`, 302);
    // Someone who is not an operator is sent back to the app: the console does not say it is here.
    if (!(await isOperator(deps.db, p.id))) return reply.redirect('/app', 302);
    const passkey = party !== null && (await operatorPasskeyIds(deps.db, p.id)).length > 0;
    if (!mail && !passkey) return html(reply, renderDoor({ kind: 'no_mail' }), 503);
    const s = problem ?? { kind: 'ask' as const };
    return html(reply, renderDoor(s.kind === 'ask' ? { ...s, passkey } : s));
  };
  app.get(`${OPERATOR_BASE}/sign-in`, async (req, reply) => {
    const token = tokenHashOf(req);
    if (token && await checkOperatorSession(deps.db, token)) return reply.redirect(OPERATOR_BASE, 303);
    return door(req, reply);
  });
  app.post(`${OPERATOR_BASE}/code`, async (req, reply) => {
    const p = appPerson(req);
    if (!p || !mail || !(await isOperator(deps.db, p.id))) return door(req, reply);
    const email = await loginEmail(p);
    if (!email) return door(req, reply, { kind: 'ask', problem: 'not_sent' });
    const code = newOperatorCode();
    if (!(await issueOperatorCode(deps.db, p.id, hashOperatorCode(deps.sessionSecret, code)))) return door(req, reply, { kind: 'ask', problem: 'slowed' });
    const sent = await mail.send({
      to: email, locale: 'en', subject: `${code} is your Nomi operator code`, heading: 'Your operator code',
      text: `Your code to open the Nomi operator console: ${code}\n\nIt works for ten minutes. If you did not ask for it, someone has your Nomi password: change it now.`,
      letter: [{ k: 'lead', text: 'Your code to open the Nomi operator console:' }, { k: 'code', code },
        { k: 'fine', text: 'It works for ten minutes. If you did not ask for it, someone has your Nomi password: change it now.' }],
    }).catch((e: unknown) => ({ ok: false as const, error: String(e) }));
    if (!sent.ok) { await unsentOperatorCode(deps.db, p.id); return door(req, reply, { kind: 'ask', problem: 'not_sent' }); }
    return html(reply, renderDoor({ kind: 'code', to: masked(email) }));
  });
  app.post(`${OPERATOR_BASE}/open`, async (req, reply) => {
    const p = appPerson(req);
    if (!p || !(await isOperator(deps.db, p.id))) return door(req, reply);
    const code = (form(req)['code'] ?? '').replace(/\s+/g, '');
    const email = await loginEmail(p);
    const to = email ? masked(email) : 'your sign-in address';
    if (!looksLikeCode(code)) return html(reply, renderDoor({ kind: 'code', to, problem: 'wrong' }));
    const t = newOperatorToken();
    const r = await openOperatorSession(deps.db, p.id, hashOperatorCode(deps.sessionSecret, code), t.hash);
    if (r === 'opened') { writeOpCookie(reply, t.token); return reply.redirect(OPERATOR_BASE, 303); }
    if (r === 'not_operator') return door(req, reply);
    return html(reply, renderDoor({ kind: 'code', to, problem: r === 'wrong' ? 'wrong' : 'expired' }));
  });
  // ── a passkey instead of the code (0288; the owner, 2026-12-15: "Passkey, code as backup") ─────────────────────
  // JSON both ways: the door's one script runs the browser's ceremony. Every answer is checked here before the
  // database is asked to spend its challenge and open the session.
  const party = passkeyParty(deps.publicBaseUrl);
  const json = (reply: FastifyReply, body: Record<string, unknown>) => reply.type('application/json; charset=utf-8').send(body);
  const nope = (reply: FastifyReply, say: string) => json(reply, { ok: false, say });
  /**
   * The JSON body as an object. In production the ingress app keeps every application/json body as raw text (webhook
   * signatures are over bytes: src/api/ingress.ts), so the passkey routes parse it here.
   */
  const jsonBody = (req: FastifyRequest): Record<string, unknown> => {
    const b: unknown = req.body;
    if (typeof b === 'string') { try { const o: unknown = JSON.parse(b); return o && typeof o === 'object' ? o as Record<string, unknown> : {}; } catch { return {}; } }
    return b && typeof b === 'object' ? b as Record<string, unknown> : {};
  };
  /** What a passkey request carried, for the log: names, kinds and lengths only, never a value. */
  const requestShape = (req: FastifyRequest): Record<string, unknown> => {
    const b: unknown = req.body;
    const fields = Object.fromEntries(Object.entries(jsonBody(req)).slice(0, 12)
      .map(([k, v]) => [k.slice(0, 40), typeof v === 'string' ? `string:${v.length}` : typeof v]));
    return { content_type: String(req.headers['content-type'] ?? '').slice(0, 80), content_length: req.headers['content-length'] ?? null,
      body: typeof b, fields, agent: String(req.headers['user-agent'] ?? '').slice(0, 160) };
  };
  const challengeOf = (raw: unknown): string | null => {
    if (typeof raw !== 'string' || raw.length > 4000) return null;
    try { const c = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { challenge?: unknown }; return clientChallenge(c.challenge); }
    catch { return null; }
  };
  app.post(`${OPERATOR_BASE}/passkey/start`, async (req, reply) => {
    const p = appPerson(req);
    if (!p || !party || !(await isOperator(deps.db, p.id))) return nope(reply, 'Sign in again, then try.');
    const allow = await operatorPasskeyIds(deps.db, p.id);
    if (allow.length === 0) return nope(reply, 'You have no passkey yet. Send yourself a code.');
    const c = newPasskeyChallenge();
    if (!(await issuePasskeyOpenChallenge(deps.db, p.id, c.hash))) return nope(reply, 'Too many tries in a short time. Wait fifteen minutes.');
    return json(reply, { ok: true, challenge: c.challenge, rpId: party.rpId, allow });
  });
  app.post(`${OPERATOR_BASE}/passkey/open`, async (req, reply) => {
    const p = appPerson(req);
    if (!p || !party || !(await isOperator(deps.db, p.id))) return nope(reply, 'Sign in again, then try.');
    const body = jsonBody(req);
    const credentialId = assertionCredential(body);
    const challenge = challengeOf(body['clientDataJSON']);
    const key = credentialId ? await operatorPasskeyKey(deps.db, p.id, credentialId) : null;
    if (!credentialId || !challenge || !key) {
      app.log.warn({ passkey_refused: !challenge ? 'challenge' : 'unknown_key', client_data: !challenge ? clientDataShape(body['clientDataJSON']) : undefined, request: !challenge ? requestShape(req) : undefined }, 'operator passkey did not open the console');
      await refusedOperatorPasskey(deps.db, p.id); return nope(reply, 'That passkey does not open this console. Send yourself a code.'); }
    const ok = checkAssertion(body, { challenge, origin: party.origin, rpId: party.rpId }, key);
    if (!ok) {
      app.log.warn({ passkey_refused: 'assertion' }, 'operator passkey did not open the console');
      await refusedOperatorPasskey(deps.db, p.id); return nope(reply, 'That did not work. Try again, or send yourself a code.'); }
    const t = newOperatorToken();
    const r = await openOperatorSessionWithPasskey(deps.db, p.id, credentialId, hashPasskeyChallenge(challenge), ok.signCount, t.hash);
    if (r === 'opened') { writeOpCookie(reply, t.token); return json(reply, { ok: true, to: OPERATOR_BASE }); }
    return nope(reply, r === 'replayed' ? 'This passkey looks copied. Send yourself a code, then remove it under Passkeys.' : 'That took too long. Try again.');
  });

  app.post(`${OPERATOR_BASE}/sign-out`, async (req, reply) => {
    const token = tokenHashOf(req);
    if (token) await endOperatorSession(deps.db, token);
    writeOpCookie(reply, null);
    return reply.redirect('/app', 303);
  });

  // ── the pages ──────────────────────────────────────────────────────────────────────────────────────────────────

  const priced = async (token: string, now: Date) => {
    const days = utcDays(now, 30);
    const rows = await opUsage(deps.db, token, days[0]!, days[days.length - 1]!);
    return { days, rows, summary: summariseUsage(rows), today: summariseUsage(rows.filter((r) => r.day === days[days.length - 1])).usd };
  };

  app.get(OPERATOR_BASE, consolePage('overview', 'Overview', async ({ token, now }) => {
    const [workspaces, money, spend, errors, failed, channels, backups, asks, requests, flags, provider, schema] = await Promise.all([
      opWorkspaces(deps.db, token), priced(token, now), opSpend(deps.db, token), opErrors(deps.db, token),
      opFailedSends(deps.db, token, new Date(now.getTime() - DAY_MS)), opChannels(deps.db, token), opBackups(deps.db, token),
      opConnectionAsks(deps.db, token), opSiteRequests(deps.db, token), opFlags(deps.db, token), providerHealth(deps.db), readSchemaState(deps.db),
    ]);
    const errors24h = errors.filter((e) => now.getTime() - e.lastSeen.getTime() < DAY_MS).length;
    const failedSends24h = failed.reduce((n, f) => n + f.failed, 0);
    const last = backups[0] ?? null;
    return renderOverview({
      now, workspaces, costToday: money.today, cost30: money.summary.usd, errors24h, failedSends24h, lastBackup: last, spend,
      attention: attentionOf({
        now, connectionAsksWaiting: asks.filter((a) => a.decision === null).length, errors24h, failedSends24h,
        channelsTrouble: channels.filter((c) => c.status === 'needs_attention' || c.status === 'degraded').length,
        lastBackupAt: last?.takenAt ?? null, lastBackupDrillPassed: last?.drillPassed ?? null,
        spendShare: spend ? Math.max(spend.tokens / spend.maxTokens, spend.calls / spend.maxCalls) : null,
        providerRefusing: provider.refusingSince !== null, schemaStale: schema.stale,
        untoldSiteRequests: requests.filter((r) => !r.told).length,
        pastDue: workspaces.filter((w) => w.billingStatus === 'past_due').length,
        suspended: workspaces.filter((w) => w.suspended).length,
        globalFlags: [...new Set(flags.filter((f) => f.businessId === null).map((f) => f.flag))],
      }),
    });
  }));

  app.get(`${OPERATOR_BASE}/workspaces`, consolePage('workspaces', 'Workspaces', async ({ token, now }, req) => {
    const filter = parseFilter((req.query as { show?: unknown } | undefined)?.show);
    const [all, money] = await Promise.all([opWorkspaces(deps.db, token), priced(token, now)]);
    return renderWorkspaces(filterWorkspaces(all, filter, now), filter, all.length, money.summary.byWorkspace, now);
  }));

  app.get(`${OPERATOR_BASE}/workspaces/:id`, consolePage('workspaces', 'Workspace', async ({ token, now }, req, reply) => {
    const id = (req.params as { id: string }).id;
    if (!UUID_RE.test(id)) { reply.callNotFound(); return null; }
    const [all, money, channels, failed, errors, quiet, flags, asks] = await Promise.all([
      opWorkspaces(deps.db, token), priced(token, now), opChannels(deps.db, token),
      opFailedSends(deps.db, token, new Date(now.getTime() - 7 * DAY_MS)), opErrors(deps.db, token), opQuiet(deps.db, token),
      opFlags(deps.db, token), opConnectionAsks(deps.db, token),
    ]);
    const w = all.find((x) => x.id === id);
    if (!w) { reply.callNotFound(); return null; }
    return renderWorkspace({
      w, now, installation: id === deps.businessId,
      cost30: money.summary.byWorkspace.get(id) ?? { usd: 0, calls: 0, tokens: 0 },
      channels: channels.filter((c) => c.businessId === id), failed: failed.filter((f) => f.businessId === id),
      errors: errors.filter((e) => e.businessId === id), quiet: quiet.filter((q) => q.businessId === id),
      flags: flags.filter((f) => f.businessId === id), ask: asks.find((a) => a.businessId === id) ?? null,
    });
  }));

  app.get(`${OPERATOR_BASE}/money`, consolePage('money', 'Money', async ({ token, now }) => {
    const [workspaces, money, spend] = await Promise.all([opWorkspaces(deps.db, token), priced(token, now), opSpend(deps.db, token)]);
    return renderMoney({ now, days: money.days, summary: money.summary, today: money.today, spend, names: namesOf(workspaces), workspaces });
  }));

  app.get(`${OPERATOR_BASE}/trouble`, consolePage('trouble', 'Trouble', async ({ token, now }) => {
    const [workspaces, errors, failed, channels, quiet, provider] = await Promise.all([
      opWorkspaces(deps.db, token), opErrors(deps.db, token), opFailedSends(deps.db, token, new Date(now.getTime() - 7 * DAY_MS)),
      opChannels(deps.db, token), opQuiet(deps.db, token), providerHealth(deps.db),
    ]);
    return renderTrouble({ now, names: namesOf(workspaces), provider, errors, failed, channels, quiet });
  }));

  const doorsBody = async (token: string, now: Date, newTicket: Parameters<typeof renderDoorsPage>[0]['newTicket'] = null) => {
    const [workspaces, doors, invitations, asks, requests, flags] = await Promise.all([
      opWorkspaces(deps.db, token), opDoors(deps.db, token), opInvitations(deps.db, token), opConnectionAsks(deps.db, token),
      opSiteRequests(deps.db, token), opFlags(deps.db, token),
    ]);
    return renderDoorsPage({
      now, doors, deploymentMode: deps.signupMode ?? 'invite', cap: deps.signupCap ?? null,
      selfServe: workspaces.filter((w) => w.signedUpAt !== null).length, invitations, asks, requests,
      approvalsOn: flags.some((f) => f.flag === 'approve_connections' && f.businessId === null), newTicket,
    });
  };
  app.get(`${OPERATOR_BASE}/doors`, consolePage('doors', 'Doors', async ({ token, now }) => doorsBody(token, now)));

  app.get(`${OPERATOR_BASE}/installation`, consolePage('installation', 'Installation', async ({ token, now }) => {
    const [workspaces, backups, flags, schema] = await Promise.all([
      opWorkspaces(deps.db, token), opBackups(deps.db, token), opFlags(deps.db, token), readSchemaState(deps.db),
    ]);
    return renderInstallation({ now, schema, commit: deps.runningCommit ?? null, backups, flags, names: namesOf(workspaces) });
  }));

  app.get(`${OPERATOR_BASE}/log`, consolePage('log', 'Log', async ({ token, now }, req) => {
    const reads = (req.query as { reads?: unknown } | undefined)?.reads === '1';
    const [rows, workspaces] = await Promise.all([opAudit(deps.db, token, 200, reads), opWorkspaces(deps.db, token)]);
    return renderLog(rows, namesOf(workspaces), now, reads);
  }));

  app.get(`${OPERATOR_BASE}/passkeys`, consolePage('passkeys', 'Passkeys', async ({ token, now }) =>
    renderPasskeys(await opPasskeys(deps.db, token), now, party !== null)));

  /** A console call that answers JSON (the passkey page's script): the session, or a sentence to show. */
  const consoleJson = (draw: (ctx: Ctx, body: Record<string, unknown>, reply: FastifyReply, req: FastifyRequest) => Promise<FastifyReply>) =>
    async (req: FastifyRequest, reply: FastifyReply) => {
      const token = tokenHashOf(req);
      const me = token ? await checkOperatorSession(deps.db, token) : null;
      if (!token || !me || !party) return nope(reply, 'The console closed. Reload the page.');
      try { return await draw({ token, me, now: new Date() }, jsonBody(req), reply, req); }
      catch (e) { if (isSessionRefused(e)) { writeOpCookie(reply, null); return nope(reply, 'The console closed. Reload the page.'); } throw e; }
    };
  app.post(`${OPERATOR_BASE}/passkeys/start`, consoleJson(async ({ token, me }, _b, reply) => {
    const c = newPasskeyChallenge();
    const who = await opPasskeyAddChallenge(deps.db, token, c.hash);
    if (!who?.ok) return nope(reply, 'Too many tries in a short time. Wait fifteen minutes.');
    return json(reply, {
      ok: true, challenge: c.challenge, rpId: party!.rpId, userId: Buffer.from(who.personId).toString('base64url'),
      userName: `${who.name} · Nomi operator`, exclude: await operatorPasskeyIds(deps.db, me.personId),
    });
  }));
  app.post(`${OPERATOR_BASE}/passkeys/add`, consoleJson(async ({ token }, body, reply, req) => {
    const challenge = challengeOf(body['clientDataJSON']);
    const v = challenge ? registrationVerdict(body, { challenge, origin: party!.origin, rpId: party!.rpId }) : null;
    if (!challenge || !v || !v.ok) {
      // The word is the first check that failed, so a refusal can be told apart in the log and on the page.
      const why = v && !v.ok ? v.why : 'challenge';
      app.log.warn({ passkey_refused: why, expected_origin: party!.origin, saw_origin: v && !v.ok ? v.sawOrigin : undefined,
        client_data: why === 'challenge' ? clientDataShape(body['clientDataJSON']) : undefined, request: why === 'challenge' ? requestShape(req) : undefined }, 'operator passkey not added');
      return nope(reply, `The passkey could not be checked (${why}). Try again.`);
    }
    const k = v.passkey;
    const name = typeof body['name'] === 'string' ? body['name'] : '';
    const r = await opPasskeyAdd(deps.db, token, hashPasskeyChallenge(challenge), { ...k, name });
    if (r === 'added') return json(reply, { ok: true, to: `${OPERATOR_BASE}/passkeys?done=added` });
    // 'expired' is also a challenge this server never issued or already spent: the database cannot tell them apart.
    return nope(reply, r === 'taken' ? 'That passkey is already kept.' : 'That took too long (challenge). Try again.');
  }));
  app.post(`${OPERATOR_BASE}/passkeys/remove`, consoleAction(async ({ token }, f) => {
    const id = f['id'] ?? '';
    const r = UUID_RE.test(id) ? await opPasskeyRemove(deps.db, token, id) : 'not_found';
    return `${OPERATOR_BASE}/passkeys?done=${r}`;
  }));

  // ── the actions ────────────────────────────────────────────────────────────────────────────────────────────────

  const done = (path: string, outcome: string) => `${path}${path.includes('?') ? '&' : '?'}done=${encodeURIComponent(outcome)}`;
  const wsPath = (id: string) => `${OPERATOR_BASE}/workspaces/${id}`;
  const idOf = (req: FastifyRequest): string | null => { const id = (req.params as { id?: string }).id ?? ''; return UUID_RE.test(id) ? id : null; };
  const int = (v: string | undefined): number | null => (v && /^\d{1,12}$/.test(v.trim()) ? Number(v.trim()) : null);

  /** Meta, after the commit: a suspended workspace's Page stops being sent its messages, a restored one gets them back. */
  const callMeta = async (page: PageToCall | null, subscribe: boolean, req: FastifyRequest): Promise<void> => {
    const mc = deps.metaConnect ?? null;
    if (!page || !mc?.credentialKey) return;
    try {
      const token = decryptSecret(page.tokenCiphertext, mc.credentialKey).plain;
      if (subscribe) await subscribeMetaPage({ pageId: page.pageId, token }, mc.graphVersion, mc.fetchImpl);
      else await unsubscribeMetaPage({ pageId: page.pageId, token }, mc.graphVersion, mc.fetchImpl);
    } catch (e) {
      req.log.warn({ err: e }, 'the Page could not be told at Meta after a console action');
      if (deps.reportError) void deps.reportError(e, 'web', { route: `POST ${OPERATOR_BASE} (meta ${subscribe ? 'subscribe' : 'unsubscribe'})` });
    }
  };

  app.post(`${OPERATOR_BASE}/workspaces/:id/suspend`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    const r = await opSuspend(deps.db, token, id, f['reason'] ?? '', deps.businessId);
    await callMeta(r.page, false, req);
    return done(wsPath(id), r.outcome);
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/restore`, consoleAction(async ({ token }, _f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    const r = await opRestore(deps.db, token, id);
    await callMeta(r.page, true, req);
    return done(wsPath(id), r.outcome);
  }));
  const flagOf = (f: Record<string, string>, scope: 'workspace' | 'installation'): string | null => {
    const flag = f['flag'] ?? '';
    const w = FLAG_WORDS[flag];
    return w && (scope === 'installation' || w.scope === 'both') ? flag : null;
  };
  app.post(`${OPERATOR_BASE}/workspaces/:id/flag/set`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); const flag = flagOf(f, 'workspace'); if (!id) return `${OPERATOR_BASE}/workspaces`;
    return done(`${wsPath(id)}#switches`, flag ? await opFlagSet(deps.db, token, flag, id, f['reason'] ?? '') : 'invalid');
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/flag/clear`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); const flag = flagOf(f, 'workspace'); if (!id) return `${OPERATOR_BASE}/workspaces`;
    return done(`${wsPath(id)}#switches`, flag ? await opFlagClear(deps.db, token, flag, id) : 'invalid');
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/connection`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    const decision = f['decision'] === 'approved' || f['decision'] === 'refused' ? f['decision'] : null;
    const r = decision ? await opDecideConnection(deps.db, token, id, decision, f['note'] ?? null) : 'invalid';
    return done(f['back'] === 'doors' ? `${OPERATOR_BASE}/doors#approvals` : wsPath(id), r);
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/send-ceiling`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    const n = int(f['ceiling']);
    return done(`${wsPath(id)}#act`, n === null ? 'invalid' : await opSendCeiling(deps.db, token, id, n));
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/trial`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    const n = int(f['days']);
    return done(`${wsPath(id)}#act`, n === null ? 'invalid' : await opTrialGrant(deps.db, token, id, n));
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/exempt`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    return done(`${wsPath(id)}#act`, await opExempt(deps.db, token, id, f['exempt'] === 'yes'));
  }));
  app.post(`${OPERATOR_BASE}/workspaces/:id/earned`, consoleAction(async ({ token }, f, req) => {
    const id = idOf(req); if (!id) return `${OPERATOR_BASE}/workspaces`;
    return done(`${wsPath(id)}#act`, await opEarned(deps.db, token, id, f['earned'] === 'yes'));
  }));

  app.post(`${OPERATOR_BASE}/money/ceiling`, consoleAction(async ({ token }, f) => {
    const tokens = int(f['tokens']); const calls = int(f['calls']);
    const ok = (tokens === null || tokens > 0) && (calls === null || calls > 0) && (tokens !== null || calls !== null);
    return done(`${OPERATOR_BASE}/money#ceiling`, ok ? await opSpendCeiling(deps.db, token, tokens, calls) : 'invalid');
  }));

  app.post(`${OPERATOR_BASE}/installation/flag/set`, consoleAction(async ({ token }, f) => {
    const flag = flagOf(f, 'installation');
    return done(`${OPERATOR_BASE}/installation#switches`, flag ? await opFlagSet(deps.db, token, flag, null, f['reason'] ?? '') : 'invalid');
  }));
  app.post(`${OPERATOR_BASE}/installation/flag/clear`, consoleAction(async ({ token }, f) => {
    const flag = flagOf(f, 'installation');
    return done(`${OPERATOR_BASE}/installation#switches`, flag ? await opFlagClear(deps.db, token, flag, null) : 'invalid');
  }));

  app.post(`${OPERATOR_BASE}/doors/signup`, consoleAction(async ({ token }, f) => {
    const m = f['mode'];
    const mode = m === 'open' || m === 'invite' || m === 'closed' ? m : m === 'deployment' ? null : undefined;
    return done(`${OPERATOR_BASE}/doors#signup`, mode === undefined ? 'invalid' : await opSignupMode(deps.db, token, mode));
  }));
  app.post(`${OPERATOR_BASE}/doors/invite/revoke`, consoleAction(async ({ token }, f) =>
    done(`${OPERATOR_BASE}/doors#invitations`, await opInviteRevoke(deps.db, token, f['ref'] ?? ''))));
  // The new link is drawn in this answer and never put in an address: it is the ticket, shown once.
  app.post(`${OPERATOR_BASE}/doors/invite`, consoleAction(async ({ token, me, now }, f, req, reply) => {
    const days = int(f['days']);
    const r = days === null ? { outcome: 'invalid' as const } : await opInviteMake(deps.db, token, f['note'] ?? '', days);
    if (r.outcome !== 'made') return done(`${OPERATOR_BASE}/doors`, 'invalid');
    const base = (deps.publicBaseUrl ?? `${deps.secureCookie ? 'https' : 'http'}://${req.headers.host ?? ''}`).replace(/\/+$/, '');
    const body = await doorsBody(token, now, { link: `${base}/signup?invite=${r.ticket}`, note: (f['note'] ?? '').trim(), expiresAt: r.expiresAt });
    return html(reply, operatorPage({ title: 'Doors', active: 'doors', who: me.name, body }));
  }));
}
