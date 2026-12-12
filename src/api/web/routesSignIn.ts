import * as show from './values.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { TERMS_VERSION } from './legal.js';
import { signupHeldForTransfer } from '../../core/legal/transfer.js';
import { canonicalCountry } from '../../core/owner/business.js';
import {
  personForCode,
  ownerPerson,
  hashCode,
} from './people.js';
import { randomBytes } from 'node:crypto';
import {
  loginPage,
  type LoginProblem,
  signupPage,
  verifyPage,
  setPasswordPage,
  forgotPasswordPage,
  type SetPasswordProblem,
} from './layout.js';
import { type FlashPart } from './flash.js';
import { refusedByCap } from '../../core/ops/mailCap.js';
import { issueOtp, reissueOtp, redeemOtp } from '../../db/otp.js';
import {
  newOtpCode, otpHash, mintPendingOtp, readPendingOtp, mintKnownDevice, isKnownDevice, maskEmail,
  OTP_TTL_SECONDS, PENDING_TTL_MS, DEVICE_TTL_MS, type OtpPurpose,
} from '../../security/otp.js';
import { makeThrottle } from './throttle.js';
import { livenessKey } from './liveness.js';
import {
  lookupLogin,
  recordLoginAttempt,
  personForCodeHash,
  provisionAccount,
  inviteIsOpen,
  selfServeCount,
  setupLinkEmail,
  spendSetupLink,
  requestRecoveryLink,
  markLoginEmailProven,
} from '../../db/accounts.js';
import { SETUP_TOKEN, setupTokenHash } from '../../security/setupLink.js';
import { hashPassword, verifyPassword, spendAVerification, PASSWORD_MIN, PASSWORD_MAX } from '../../security/password.js';
import { validateSignup, normalizeEmail, isEmailShape, type SignupMode, type SignupProblem, type SignupField } from '../../core/owner/signup.js';
import { BOT_CHECK_WIDGET, limitedDomainOf } from './botCheck.js';
import { checkSignup, markSignupAttempt, markSignupRefused, markSignupWorkspace, newSignupDeviceId, signupDigests, type SignupCheck } from '../../db/signupMarks.js';
import { claimSignupThrottle } from '../../db/signupGuard.js';
import { codeMatches, parseCookies, SESSION_TTL_MS, type OwnerSession } from './session.js';
import { type Locale, parseLocale } from '../../core/owner/i18n/locale.js';
import { type MessageKey, t as mailT } from '../../core/owner/i18n/messages.js';
import { t } from './say.js';
import { codeLetterBlocks, codeLetterTitle, type LetterBlock } from '../../core/owner/mailLetter.js';

/** Rule 169 — the sign-in code's mail: its words as before, and its letter with the code drawn large. */
function otpMail(locale: Locale, code: string): { subject: string; text: string; heading: string; letter: readonly LetterBlock[] } {
  const text = t(locale, 'otp.mail.body', { code });
  return { subject: t(locale, 'otp.mail.subject', { code }), text, heading: codeLetterTitle(locale), letter: codeLetterBlocks(code, text) };
}
import {
  type WebDeps,
  type WebKit,
} from './app.js';

/** The owner's web surface, one area: split out of app.ts (2026-12-09) with no change to what any route does. */
export function registerSignInRoutes(app: FastifyInstance, deps: WebDeps, kit: WebKit): void {
  const {
    botCheck,
    botWidget,
    callerOf,
    codeMail,
    codec,
    forgotOnDoor,
    html,
    liveness,
    localeOf,
    loginThrottle,
    noticeOnNextPage,
    passwordVersionOf,
    personKindOf,
    recoveryOn,
    sessionOf,
    setCookie,
    setLocaleCookie,
    signInFailures,
    signupModeNow,
    signupThrottle,
    toldOfSignup,
    writeCookie,
  } = kit;

    /**
   * PWR2 — a reset or "password changed" mail that could not leave is written
   * down (`app_errors`) and the operator hears of it. The door said "on its
   * way" whatever happened — it must, or it would tell a stranger which
   * addresses sign in here — so nobody else would ever know. Kept: the
   * transport's own phrase with any address taken out; never the link.
   */
  const reportDoorMail = (what: 'recovery' | 'password_changed', error: string): void => {
    if (!deps.reportError) return;
    const reason = error.replace(/[^\s@<>"']+@[^\s@<>"']+/g, '<address>').slice(0, 300);
    const e = new Error(`${what} mail could not be sent: ${reason}`);
    // Two names, so the two are two rows (one fingerprint each), not one that hides the other.
    e.name = what === 'recovery' ? 'RecoveryMailFailed' : 'PasswordChangedMailFailed';
    void deps.reportError(e, 'web', { route: what === 'recovery' ? 'POST /login/forgot' : 'POST /login/set-password' })
      .catch(() => undefined);
  };
  const signIn = async (reply: FastifyReply, businessId: string, person: NonNullable<OwnerSession['person']>, next = '/app', pv?: number) => {
    // A5 (0175) — the person's kind, read at the door from their own row, signed into the session: an accountant's
    // session reaches the books and nothing else, and lands there. The kind never changes (0175), so it never goes stale.
    const kind = await personKindOf(businessId, person.id);
    const who = kind === 'accountant' ? { ...person, kind } : person;
    setCookie(reply, codec.sign({ businessId, exp: Date.now() + SESSION_TTL_MS, person: who, ...(pv === undefined ? {} : { pv }) }),
      Math.floor(SESSION_TTL_MS / 1000));
    return reply.redirect(kind === 'accountant' ? '/app/books' : next);
  };

  app.get('/login', async (req, reply) => {
    if (sessionOf(req)) return reply.redirect('/app');
    const signupMode = await signupModeNow();
    return reply.type('text/html; charset=utf-8').send(
      loginPage({ locale: localeOf(req), path: req.url, signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor,
        withCode: (req.query as { with?: string }).with === 'code' }));
  });

  /**
   * A1 — a factory makes its own workspace.
   *
   * The page never says whether an address has an account before she submits,
   * and after she does it says so only about the address SHE typed — which she
   * could learn by trying to sign in anyway. The tenant is made by one definer
   * function (0055); this route cannot insert a business any other way.
   */
  /*
   * AGE — jury fix J1 (2026-12-07): the age is one tick, "I am 18 or older" (`adult`), refused by name when left
   * empty. There is no number to change any more, so the day-long "told" cookie that held an under-age answer went
   * with it (`yf_age_told`).
   */
  /**
   * Phase 1 (0148) — TRIAL-ABUSE SCORING. This browser's sign-up cookie: a random id, kept 180 days, sent only to
   * the sign-up form. It is how a second workspace from the same browser is seen; it is kept only as a one-way code.
   */
  const SIGNUP_COOKIE = 'yf_signup';
  /**
   * The score is one of the database's limits on the door, so it runs where they do: the production composition
   * (`signupGuard`, main.ts). A test's app without them — one that signs many up from one address on purpose —
   * is not scored, as it is not throttled.
   */
  const scoring = Boolean(deps.signupGuard);
  const signupDeviceOf = (req: FastifyRequest): string | undefined => parseCookies(req.headers.cookie)[SIGNUP_COOKIE];
  const keepSignupDevice = (req: FastifyRequest, reply: FastifyReply): void => {
    // 180 days, the marks' own window (SIGNUP_MARK_DAYS), written out so the cookie table's reader checks it.
    if (!signupDeviceOf(req)) writeCookie(reply, SIGNUP_COOKIE, newSignupDeviceId(), { path: '/signup', maxAgeSec: 15552000 });
  };
  /** A sign-up that scored high is refused, said plainly, with the way to a person — never a silent block. */
  const riskRefusal = (reply: FastifyReply, locale: Locale) =>
    html(reply, 403, signupPage({ locale, path: '/signup', mode: 'open', passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, riskRefused: true }));
  /**
   * A business in the EU, the EEA or the UK waits until counsel confirms how its customers' data may leave
   * (src/core/legal/transfer.ts): said plainly, with the way to a person, and nothing it typed is kept.
   */
  const transferHeld = (country: string): boolean => signupHeldForTransfer(country, deps.euUkSignupOpen === true);
  const transferRefusal = (reply: FastifyReply, locale: Locale, mode: SignupMode) =>
    html(reply, 403, signupPage({ locale, path: '/signup', mode, passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, transferHeld: true }));
  app.get('/signup', async (req, reply) => {
    if (sessionOf(req)) return reply.redirect('/app');
    const signupMode = await signupModeNow();
    if (scoring && signupMode !== 'closed') keepSignupDevice(req, reply);
    const invite = String((req.query as { invite?: string }).invite ?? '').trim().slice(0, 64);
    return html(reply, 200, signupPage({
      locale: localeOf(req), path: req.url, mode: signupMode, passwordMin: PASSWORD_MIN,
      contact: deps.legalContact ?? null, values: { invite }, botCheck: botWidget,
    }));
  });

  app.post('/signup', async (req, reply) => {
    const locale = localeOf(req);
    const signupMode = await signupModeNow();
    const b = (req.body ?? {}) as Record<string, string | undefined>;
    // One name per box (`channel_whatsapp`), like the languages on her profile:
    // this app's form reader keeps the LAST of a repeated name, so a shared
    // name would silently keep one tick and drop the rest.
    const raw = {
      factory: String(b['factory'] ?? ''), name: String(b['name'] ?? ''), email: String(b['email'] ?? ''),
      password: String(b['password'] ?? ''), invite: String(b['invite'] ?? ''),
      kind: String(b['kind'] ?? ''), sells: String(b['sells'] ?? ''), country: String(b['country'] ?? ''),
      website: String(b['website'] ?? ''), teamSize: String(b['teamSize'] ?? ''),
      // The zone box of the country chosen (zone_<country>, layout.ts FOLLOW_CSS); `zone` from an older page.
      zone: String(b[`zone_${String(b['country'] ?? '').trim().toUpperCase()}`] || b['zone'] || ''),
      currency: String(b['currency'] ?? ''), terms: String(b['terms'] ?? ''), adult: String(b['adult'] ?? ''),
      channels: Object.keys(b).filter((k) => k.startsWith('channel_') && b[k] !== undefined).map((k) => k.slice('channel_'.length)).slice(0, 12),
    };
    const again = (code: number, extra: { problems?: Partial<Record<SignupField, string>>; error?: string }) =>
      html(reply, code, signupPage({
        locale, path: '/signup', mode: signupMode, passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, botCheck: botWidget,
        values: {
          factory: raw.factory, name: raw.name, email: raw.email, invite: raw.invite, kind: raw.kind, sells: raw.sells,
          country: raw.country.toUpperCase(), website: raw.website, teamSize: raw.teamSize, channels: raw.channels, zone: raw.zone,
          currency: raw.currency, terms: raw.terms === 'on', adult: raw.adult === 'on',
        }, ...extra,
      }));
    if (signupMode === 'closed') return again(403, {});
    if (!signupThrottle.allow(callerOf(req), Date.now())) return again(429, { error: t(locale, 'signup.error.slow') });
    // BOT (0114) — the same limit in the database: it survives a deploy and is
    // shared by every process. A database that cannot count refuses the try.
    if (deps.signupGuard && !(await claimSignupThrottle(deps.db, 'caller', callerOf(req), deps.signupGuard.attemptsPerCaller).catch(() => false))) {
      return again(429, { error: t(locale, 'signup.error.slow') });
    }

    const v = validateSignup(raw, { mode: signupMode, passwordMin: PASSWORD_MIN, passwordMax: PASSWORD_MAX });
    // The EU, the EEA and the UK — held before anything is spent or sent, and before she is asked anything more
    // (a zone, a currency) for a workspace that cannot open.
    if (transferHeld(canonicalCountry(raw.country.trim().toUpperCase()))) return transferRefusal(reply, locale, signupMode);
    if (!v.ok) {
      const sentence = (p: SignupProblem): string => t(locale, `signup.problem.${p}` as MessageKey, { n: PASSWORD_MIN });
      const problems: Partial<Record<SignupField, string>> = {};
      for (const [field, p] of Object.entries(v.problems) as [SignupField, SignupProblem][]) problems[field] = sentence(p);
      return again(400, { problems });
    }
    // BOT — a person, not a script, before anything is spent: the provider's
    // answer for the token the widget put in the form. Every mode, when the
    // installation has a check; a provider that does not answer is a refusal.
    if (botCheck && !(await botCheck.verify(String(b[BOT_CHECK_WIDGET[botCheck.provider].field] ?? ''), callerOf(req)))) {
      return again(400, { error: t(locale, 'signup.error.botcheck') });
    }
    // Checked BEFORE the slow hash is spent, so a bad ticket costs nothing.
    if (signupMode === 'invite' && !(await inviteIsOpen(deps.db, v.value.invite!).catch(() => false))) {
      return again(400, { error: t(locale, 'signup.error.invite_not_open') });
    }
    // G1 — the cohort cap, before a code is sent for a place there is not.
    if (deps.signupCap != null && (await selfServeCount(deps.db).catch(() => 0)) >= deps.signupCap) {
      return again(403, { error: t(locale, 'signup.error.full') });
    }
    /**
     * Phase 1 (0148) — THE SCORE, before a code is sent: what this sign-up shares with the workspaces signed up
     * before it, and how fast it comes (core/owner/signupRisk.ts). High is refused here, plainly, with a way to a
     * person; medium goes on, and its workspace needs a card and has no free trial. A sign-up the operator
     * vouched for — invite mode, or an open invitation in open mode — is scored and marked, never refused.
     * In open mode a database that cannot count refuses the try, as the throttle does.
     */
    const vouched = signupMode === 'invite'
      || (v.value.invite !== null && await inviteIsOpen(deps.db, v.value.invite).catch(() => false));
    const risk: (SignupCheck & { readonly vouched: boolean }) | null = !scoring ? null
      : await checkSignup(deps.db, signupDigests(deps.sessionSecret, {
        deviceId: signupDeviceOf(req), ip: callerOf(req), headers: req.headers, email: v.value.email,
      }), v.value.email).then((c) => ({ ...c, vouched })).catch(() => null);
    if (risk) await markSignupAttempt(deps.db, risk.digests).catch(() => undefined);
    if (scoring && !vouched && !risk) return again(503, { error: t(locale, 'signup.error.failed') });
    if (!vouched && risk?.score.tier === 'high') {
      // Which marks, never whose: the reasons and the points, nothing a person typed.
      req.log.warn({ reasons: risk.score.reasons, points: risk.score.points }, 'sign-up refused by the abuse check');
      // 0149 — counted for the operator's digest: the reasons and points only.
      await markSignupRefused(deps.db, risk.score).catch(() => undefined);
      return riskRefusal(reply, locale);
    }
    const wanted = {
      factory: v.value.factory, language: locale, ownerName: v.value.name, email: v.value.email,
      passwordHash: await hashPassword(v.value.password),
      invite: v.value.invite, inviteRequired: signupMode === 'invite',
      profile: v.value.profile, termsVersion: TERMS_VERSION, adultConfirmed: true, risk,
    };
    // A3 — with a sender, the address has to answer first.
    // Audit batch 5 (2026-10-31) — and the page never says whether it has a workspace already: the door hides which
    // addresses exist, so sign-up does too. An address that has one gets the same reply (a code waits on /verify)
    // and a mail of its own — "you already have a workspace", how to sign in, and no code. Its owner learns it;
    // a stranger learns nothing.
    if (otpOn) {
      // BOT (0114) — codes to one company's domain, by the hour.
      if (!(await domainAllows(wanted.email))) return again(429, { error: t(locale, 'verify.error.slow') });
      const taken = await lookupLogin(deps.db, wanted.email).catch(() => null);
      const sent = await sendCode(reply, locale, wanted.email, 'signup', wanted, null, taken ? {
        subject: mailT(locale, 'signup.taken.mail.subject'),
        text: mailT(locale, 'signup.taken.mail.body', { email: show.isolate(locale, wanted.email), link: `${(deps.publicBaseUrl ?? '').replace(/\/+$/, '')}/login` }),
      } : undefined);
      if (sent !== 'sent') return again(sent === 'slow' ? 429 : 502, { error: t(locale, sent === 'slow' ? 'verify.error.slow' : 'verify.error.mail') });
      return reply.redirect('/verify');
    }
    const made = await provisionAccount(deps.db, { ...wanted, cap: deps.signupCap ?? null });
    if (made.code !== 'created') {
      return again(made.code === 'failed' ? 500 : made.code === 'full' ? 403 : 400, { error: t(locale, `signup.error.${made.code}` as MessageKey) });
    }
    await markWorkspace(req, made.businessId, risk);
    toldOfSignup(made.businessId);
    noticeOnNextPage(reply, welcomeFor(risk));
    return signIn(reply, made.businessId, { id: made.personId, name: v.value.name, isOwner: true },
      // Phase 3b — a new workspace lands on the one path: Getting started, its five steps in order.
      '/app/guide', await passwordVersionOf(made.businessId, made.personId));
  });

  app.post('/login', async (req, reply) => {
    const body = (req.body ?? {}) as { code?: string; email?: string; password?: string };
    const signupMode = await signupModeNow();
    const code = String(body.code ?? '');

    /**
     * A1 — HER OWN E-MAIL AND PASSWORD, for a factory that signed itself up.
     *
     * The e-mail names the business, so nobody is asked "which factory?". An
     * unknown address spends the same slow verification a known one does and
     * gets the same sentence, so the door does not say which addresses exist.
     * A caller past its wrong tries is told to wait WITHOUT the password being
     * checked: the lock must not become an oracle that still answers
     * right-or-wrong — nor, since B11, one that says the address exists.
     */
    // Phase 9 (V1-037) — the e-mail form sends both fields, and asks the page,
    // not the browser, to say that one is empty; the code form sends neither.
    if (typeof body.email === 'string' || typeof body.password === 'string') {
      const locale = localeOf(req);
      const email = normalizeEmail(String(body.email ?? ''));
      const password = String(body.password ?? '');
      const refuse = (status: number, problem: LoginProblem) =>
        html(reply, status, loginPage({ locale, path: '/login', problem, email, signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
      if (email === '') return refuse(400, 'email_missing');
      if (password === '') return refuse(400, 'password_missing');
      if (!loginThrottle.allow(callerOf(req), Date.now())) return refuse(429, 'slow');
      // B11 — a caller past its five wrong tries on this address is told to wait, before anything is looked up.
      const triesHere = `${callerOf(req)}|${email}`;
      if (signInFailures.spent(triesHere, Date.now())) return refuse(429, 'locked');
      const wrong = () => { signInFailures.allow(triesHere, Date.now()); return refuse(401, 'password'); };
      const login = await lookupLogin(deps.db, email).catch(() => null);
      if (!login) { await spendAVerification(password); return wrong(); }
      const knownDevice = isKnownDevice(deps.sessionSecret, parseCookies(req.headers.cookie)[DEVICE_COOKIE], login.loginId, Date.now());
      /*
       * B11 — THE DATABASE'S LOCK (five wrong tries from anywhere, login_record 0055) still stops guessing from many
       * callers — but only on a browser this login has never signed in from, and it is answered there exactly as a
       * wrong password (the slow check spent, the same words): it neither says the address exists nor keeps the
       * owner out of their own browser. A right password from a new browser still has the e-mailed code to pass (A3).
       */
      if (login.lockedUntil && login.lockedUntil.getTime() > Date.now() && !knownDevice) {
        await spendAVerification(password);
        return wrong();
      }
      const ok = password.length <= PASSWORD_MAX && await verifyPassword(password, login.passwordHash);
      await recordLoginAttempt(deps.db, login.loginId, ok).catch(() => undefined);
      if (!ok) return wrong();
      // A3 — the password was right. From a browser we have not seen for THIS
      // login, the address has to answer too. If the code cannot be sent she is
      // let in: a sender that is down must not lock every owner out.
      if (otpOn && !knownDevice) {
        const sent = await sendCode(reply, locale, email, 'device', null, login.loginId);
        if (sent === 'sent') return reply.redirect('/verify');
        if (sent === 'slow') return refuse(429, 'slow');
      }
      return signIn(reply, login.businessId, login.person, '/app', await passwordVersionOf(login.businessId, login.person.id));
    }

    /**
     * M47 — TWO WAYS IN, AND THE OWNER'S IS UNCHANGED.
     *
     * Her code is still the environment's, compared the way it always was, so
     * a staff table can never become a way to impersonate her and losing that
     * table cannot lock her out of her own business. Staff codes are rows.
     *
     * The owner is tried FIRST: if the same string ever matched both, hers
     * wins, and the more privileged answer is the one that does not depend on
     * a query.
     */
    let person: OwnerSession['person'];
    /**
     * EVERY CODE WAITS ITS TURN, the owner's too. A caller past the limit is told to wait BEFORE either code is
     * compared, whether the guess is right or wrong, so guessing the owner's code is as slow as guessing a staff
     * code (the IDOR audit, 2026-10-08; before it, a right guess got in at any rate). Only the tries are counted
     * (below, as before), never the owner's own sign-in: an office behind one address is not locked out by its
     * own owner. The throttle is in memory: the owner's login still depends on no query.
     */
    if (loginThrottle.spent(callerOf(req), Date.now())) {
      return html(reply, 429, loginPage({ locale: localeOf(req), path: '/login', problem: 'slow', signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
    }
    if (codeMatches(code, deps.accessCode)) {
      /**
       * HER LOGIN NEVER DEPENDS ON A QUERY. The row is only her NAME; if the
       * database is unreachable, or `people` is empty, or the read throws, she
       * still gets in with the sentinel that has always meant her. A person
       * table that can lock the owner out of her own business is a worse
       * failure than an unnamed takeover.
       */
      const owner = await ownerPerson(deps.db, deps.businessId).catch(() => null);
      person = owner ?? { id: 'owner', name: 'Owner', isOwner: true };
    } else {
      /**
       * A STAFF CODE FAILS CLOSED, for the opposite reason: a code that cannot
       * be verified must not be accepted. An unreachable database means nobody
       * new gets in, which is the safe direction.
       */
      // A1 — a staff code names its OWN business (0055, person_for_code), so
      // the people a second factory adds can sign in too. It is tried against
      // the environment's business first, exactly as before, so nothing about
      // the pilot's staff depends on the new lookup.
      if (!loginThrottle.allow(callerOf(req), Date.now())) {
        return html(reply, 429, loginPage({ locale: localeOf(req), path: '/login', problem: 'slow', signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
      }
      const mine = code.trim() === '' ? null
        : await personForCode(deps.db, deps.businessId, deps.sessionSecret, code).catch(() => null);
      const theirs = mine || code.trim() === '' ? null
        : await personForCodeHash(deps.db, hashCode(deps.sessionSecret, code)).catch(() => null);
      if (!mine && !theirs) {
        return reply.code(401).type('text/html; charset=utf-8')
          .send(loginPage({ locale: localeOf(req), path: '/login?with=code', error: true, signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
      }
      if (theirs) return signIn(reply, theirs.businessId, theirs.person);
      person = mine!;
    }

    return signIn(reply, deps.businessId, person);
  });

  /**
   * 0078 — CHOOSE YOUR PASSWORD, from the link tools/add-login.mjs prints.
   *
   * Opening it spends nothing (a messenger drawing a preview fetches it too);
   * saving spends it, once, and sets the password the same way a password
   * change does. Then she signs in on the ordinary door with it — so a browser
   * we have not seen still answers the e-mailed code (A3), and nothing here is
   * a second way past it.
   *
   * The token is in the address, so these routes write no request line to the
   * log (`warn`), and the page asks for no referrer to be sent onward.
   */
  const quietDoor = { logLevel: 'warn' } as const;
  const setupLinkOf = async (raw: unknown): Promise<{ token: string; email: string } | null> => {
    const token = typeof raw === 'string' ? raw.trim() : '';
    if (!SETUP_TOKEN.test(token)) return null;
    const email = await setupLinkEmail(deps.db, setupTokenHash(token)).catch(() => null);
    return email ? { token, email } : null;
  };
  const setPwPage = (req: FastifyRequest, reply: FastifyReply, status: number,
    link: { token: string; email: string } | null, problem: SetPasswordProblem | null = null, locale: Locale = localeOf(req)) =>
    reply.code(status).header('referrer-policy', 'no-referrer').header('cache-control', 'no-store')
      .type('text/html; charset=utf-8')
      .send(setPasswordPage({ locale, path: '/login/set-password', passwordMin: PASSWORD_MIN,
        passwordMax: PASSWORD_MAX, link, problem, recoveryOn, contact: deps.legalContact ?? null }));

  /**
   * PWR2 — the link the page was opened with, held for this one address
   * (HttpOnly, an hour), so that switching language — through `/locale`, which
   * comes back here without the token — still finds it. The token itself stays
   * out of everything the page links to. Spent or gone, it is forgotten.
   */
  const SETLINK_COOKIE = 'yf_setlink';
  const keepSetLink = (reply: FastifyReply, token: string | null) =>
    writeCookie(reply, SETLINK_COOKIE, token ?? '', { path: '/login/set-password', maxAgeSec: token ? 3600 : 0 });

  app.get('/login/set-password', quietDoor, async (req, reply) => {
    const q = req.query as { t?: unknown; l?: unknown } | undefined;
    const held = parseCookies(req.headers.cookie)[SETLINK_COOKIE];
    const raw = q?.t !== undefined && q.t !== '' ? q.t : held;
    // No link at all is somebody at the wrong door, not a spent link: the door.
    if (raw === undefined || raw === '') return reply.redirect('/login');
    // PWR2 — the link opens in the language its mail was written in (`l`); the
    // choice is kept, as the switcher's `/locale` keeps it.
    const chosen = typeof q?.l === 'string' ? parseLocale(q.l) : null;
    if (chosen) setLocaleCookie(reply, chosen);
    const link = await setupLinkOf(raw);
    if (link) keepSetLink(reply, link.token);
    else if (held) keepSetLink(reply, null);
    return setPwPage(req, reply, link ? 200 : 404, link, null, chosen ?? localeOf(req));
  });

  app.post('/login/set-password', quietDoor, async (req, reply) => {
    const b = (req.body ?? {}) as { t?: unknown; password?: unknown; repeat?: unknown };
    const signupMode = await signupModeNow();
    if (!loginThrottle.allow(callerOf(req), Date.now())) {
      return html(reply, 429, loginPage({ locale: localeOf(req), path: '/login', problem: 'slow', signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor }));
    }
    const link = await setupLinkOf(b.t);
    if (!link) { keepSetLink(reply, null); return setPwPage(req, reply, 404, null); }
    const password = typeof b.password === 'string' ? b.password : '';
    const repeat = typeof b.repeat === 'string' ? b.repeat : '';
    // The same rules sign-up holds a password to (core/owner/signup.ts).
    const problem: SetPasswordProblem | null = password.length < PASSWORD_MIN ? 'short'
      : password.length > PASSWORD_MAX ? 'long'
      : password.trim().toLowerCase() === link.email ? 'is_email'
      : password !== repeat ? 'mismatch' : null;
    if (problem) return setPwPage(req, reply, 400, link, problem);
    const email = await spendSetupLink(deps.db, setupTokenHash(link.token), await hashPassword(password)).catch(() => null);
    keepSetLink(reply, null);
    if (!email) return setPwPage(req, reply, 404, null);
    // PWR2 — every other session of this login ends NOW: the password stamp it
    // was opened with no longer matches, and this process forgets the answer it
    // held for a minute (as a password change on Setup does).
    const who = await lookupLogin(deps.db, email).catch(() => null);
    if (who) liveness.evict(livenessKey(who.businessId, who.person.id));
    // PWR2 — and the address hears of it: if it was not the owner, they know
    // at once and can ask for a link of their own. Best effort, after the reply.
    if (recoveryOn) {
      const locale = localeOf(req);
      const base = (deps.publicBaseUrl ?? '').replace(/\/+$/, '');
      // A mail is not a page: the catalogue's plain sentence (`mailT`), the
      // address alone isolated, each address of ours bare on its own line.
      const contact = deps.legalContact ? mailT(locale, 'setpw.changed.mail.contact', { contact: show.isolate(locale, deps.legalContact) }) : '';
      void codeMail!.send({
        to: email, locale, subject: mailT(locale, 'setpw.changed.mail.subject'),
        text: `${mailT(locale, 'setpw.changed.mail.body', { email: show.isolate(locale, email), forgot: `${base}/login/forgot` })}${contact}`,
      }).then((m) => { if (!m.ok && !refusedByCap(m)) reportDoorMail('password_changed', m.error); })
        .catch(() => reportDoorMail('password_changed', 'unreachable'));
    }
    return html(reply, 200, loginPage({
      locale: localeOf(req), path: '/login', email, notice: t(localeOf(req), 'login.passwordSet'),
      signupOpen: signupMode !== 'closed', signupMode, recoveryOn: forgotOnDoor,
    }));
  });

  /**
   * PWR (0084) — "E-MAIL ME A LINK". The owner who forgot the password asks
   * for a one-time link to 0078's page. The answer is the same page, sent at
   * once, whether or not the address signs in here: the token is made, stored
   * (hashed) and mailed after the reply has gone. Three links an hour per
   * login are counted in the database; five asks an hour per caller here.
   */
  const RECOVERY_MINUTES = 60;
  const recoveryThrottle = makeThrottle({ max: 5, windowMs: 60 * 60_000 });
  const forgot = (req: FastifyRequest, extra: Omit<Parameters<typeof forgotPasswordPage>[0], 'locale' | 'path' | 'minutes'> = {}) =>
    forgotPasswordPage({ locale: localeOf(req), path: '/login/forgot', minutes: RECOVERY_MINUTES,
      // PWR2 — no system mail: the page says who sets a new password, and asks for nothing.
      ...(recoveryOn ? {} : { mailOff: true, contact: deps.legalContact ?? null }), ...extra });
  app.get('/login/forgot', async (req, reply) => {
    if (!forgotOnDoor) return reply.redirect('/login');
    return html(reply, 200, forgot(req));
  });
  app.post('/login/forgot', async (req, reply) => {
    if (!forgotOnDoor) return reply.redirect('/login');
    if (!recoveryOn) return html(reply, 200, forgot(req));
    if (!recoveryThrottle.allow(callerOf(req), Date.now())) return html(reply, 429, forgot(req, { problem: 'slow' }));
    const raw = (req.body as { email?: unknown } | undefined)?.email;
    const email = normalizeEmail(typeof raw === 'string' ? raw : '');
    if (!isEmailShape(email) || email.length > 254) return html(reply, 400, forgot(req, { problem: 'email', email }));
    const locale = localeOf(req);
    const log = req.log;
    void (async () => {
      const token = randomBytes(32).toString('base64url');
      const to = await requestRecoveryLink(deps.db, email, setupTokenHash(token), RECOVERY_MINUTES).catch(() => null);
      if (!to) return;
      // PWR2 — `l`: the page opens in the language this mail is written in.
      const link = `${(deps.publicBaseUrl ?? '').replace(/\/+$/, '')}/login/set-password?t=${token}&l=${locale}`;
      const mailed = await codeMail!.send({
        to, locale, subject: mailT(locale, 'forgot.mail.subject'),
        // PWR2 — a mail is not a page: the catalogue's plain sentence (`mailT`).
        // The address alone is isolated inside an Arabic sentence; the link
        // stays bare on its own line — a mark around it would be taken into
        // the address by a mail program that makes it a link, and spoil the token.
        text: mailT(locale, 'forgot.mail.body', { email: show.isolate(locale, to), link, minutes: RECOVERY_MINUTES }),
      }).catch(() => ({ ok: false as const, error: 'unreachable' }));
      // A fixed phrase per way tried — never the address, never the link.
      if (!mailed.ok) {
        log.warn({ reason: mailed.error }, 'recovery mail could not be sent');
        if (!refusedByCap(mailed)) reportDoorMail('recovery', mailed.error);
      }
    })();
    return html(reply, 200, forgot(req, { sent: email }));
  });

  /**
   * A3 — A CODE BY E-MAIL, when an account is made and when a browser we have
   * not seen signs in.
   *
   * What waits is in the DATABASE (0058), not in the cookie: the cookie only
   * says WHICH waiting code this browser may type, signed, for half an hour.
   * For a sign-up the row holds everything she typed and the password HASH, so
   * nothing becomes a tenant — and no invitation is spent — until the code
   * comes back. A code is never logged and never stored; only its keyed hash.
   */
  const OTP_COOKIE = 'yf_otp';
  const DEVICE_COOKIE = 'yf_dev';
  const otpOn = Boolean(codeMail);
  const verifyThrottle = makeThrottle({ max: 30, windowMs: 10 * 60_000 });
  /**
   * BOT (0114) — a sign-up code to a company's own domain counts against that
   * domain's hour; a public provider's address (one person each) does not.
   * Without the composition's guard (a test's app), nothing is counted.
   */
  const domainAllows = async (email: string): Promise<boolean> => {
    const domain = limitedDomainOf(email);
    if (!deps.signupGuard || !domain) return true;
    return claimSignupThrottle(deps.db, 'domain', domain, deps.signupGuard.codesPerDomain).catch(() => false);
  };

  type PendingSignup = {
    readonly factory: string; readonly language: string; readonly ownerName: string; readonly email: string;
    readonly passwordHash: string; readonly invite: string | null; readonly inviteRequired: boolean;
    readonly profile: Parameters<typeof provisionAccount>[1]['profile'];
    /** G1 — the terms agreed on the form; absent on a sign-up pending from before G1. */
    readonly termsVersion?: string | null;
    /** AGE — "18 or older" was ticked (J1); absent on a sign-up pending from before AGE. */
    readonly adultConfirmed?: boolean;
    /** Phase 1 (0148) — the score and its marks, written when the workspace is made; absent from before it. */
    readonly risk?: (SignupCheck & { readonly vouched: boolean }) | null;
  };
  /** Phase 1 — the workspace's marks and tier; a failure is logged, never the sign-up's undoing. */
  const markWorkspace = async (req: FastifyRequest, businessId: string, risk: PendingSignup['risk']): Promise<void> => {
    if (!risk) return;
    await markSignupWorkspace(deps.db, businessId, risk, risk.vouched)
      .catch((e: unknown) => { req.log.warn({ err: e }, 'sign-up marks could not be written'); });
  };
  /** A medium sign-up is told at once that a card comes before the first channel: no surprise later. */
  const welcomeFor = (risk: PendingSignup['risk']): MessageKey | readonly FlashPart[] =>
    risk && !risk.vouched && risk.score.tier === 'medium'
      ? [{ key: 'signup.welcome' }, { key: 'signup.welcome.card' }] : 'signup.welcome';

  /** Issues a code, mails it, and points the browser at /verify. False: tell her why not. */
  const sendCode = async (
    reply: FastifyReply, locale: Locale, email: string, purpose: OtpPurpose, payload: PendingSignup | null, loginId: string | null,
    /** Audit batch 5 — a sign-up to an address that has a workspace: the code is made as ever (the page cannot tell), never mailed. */
    instead?: { readonly subject: string; readonly text: string },
  ): Promise<'sent' | 'slow' | 'mail'> => {
    const code = newOtpCode();
    const id = await issueOtp(deps.db, {
      email, purpose, codeHash: otpHash(deps.sessionSecret, email, purpose, code), payload, loginId, ttlSeconds: OTP_TTL_SECONDS,
    }).catch(() => null);
    if (!id) return 'slow';
    const message = instead ?? otpMail(locale, code);
    const mailed = await codeMail!.send({ to: email, locale, ...message }).catch(() => ({ ok: false as const, error: 'unreachable' }));
    // MAIL — today's caps hold: the page says to slow down, as for too many codes in an hour.
    if (refusedByCap(mailed)) return 'slow';
    if (!mailed.ok) {
      // Said in the log, because the page can only say "try again": a fixed
      // phrase or a status code per way tried — never the address or the code.
      reply.log.warn({ reason: mailed.error, purpose }, 'system mail could not be sent');
      return 'mail';
    }
    writeCookie(reply, OTP_COOKIE, mintPendingOtp(deps.sessionSecret, { id, email, purpose }, Date.now()),
      { path: '/verify', maxAgeSec: Math.floor(PENDING_TTL_MS / 1000) });
    return 'sent';
  };
  const pendingOf = (req: FastifyRequest) =>
    readPendingOtp(deps.sessionSecret, parseCookies(req.headers.cookie)[OTP_COOKIE], Date.now());
  const rememberDevice = (reply: FastifyReply, loginId: string) =>
    writeCookie(reply, DEVICE_COOKIE, mintKnownDevice(deps.sessionSecret, loginId, Date.now()),
      { path: '/', maxAgeSec: Math.floor(DEVICE_TTL_MS / 1000) });

  app.get('/verify', async (req, reply) => {
    const pending = pendingOf(req);
    if (!pending) return reply.redirect('/login');
    const notice = (req.query as { sent?: string }).sent === '1' ? t(localeOf(req), 'verify.resent') : null;
    return html(reply, 200, verifyPage({
      locale: localeOf(req), path: '/verify', maskedEmail: maskEmail(pending.email), purpose: pending.purpose, notice,
    }));
  });

  app.post('/verify', async (req, reply) => {
    const locale = localeOf(req);
    const signupMode = await signupModeNow();
    const pending = pendingOf(req);
    if (!pending) return reply.redirect('/login');
    const again = (status: number, key: MessageKey) => html(reply, status, verifyPage({
      locale, path: '/verify', maskedEmail: maskEmail(pending.email), purpose: pending.purpose, error: t(locale, key),
    }));
    if (!verifyThrottle.allow(callerOf(req), Date.now())) return again(429, 'verify.error.slow');
    const code = String((req.body as { code?: string } | undefined)?.code ?? '');
    const r = await redeemOtp(deps.db, pending.id, otpHash(deps.sessionSecret, pending.email, pending.purpose, code))
      .catch(() => ({ ok: false as const, reason: 'gone' as const }));
    if (!r.ok) return again(r.reason === 'wrong' ? 401 : 400, `verify.error.${r.reason}` as MessageKey);

    writeCookie(reply, OTP_COOKIE, '', { path: '/verify', maxAgeSec: 0 });
    if (r.purpose === 'signup') {
      const p = r.payload as PendingSignup;
      // G1 — the sign-up mode as it is NOW, not as it was when the code was
      // sent: closed refuses, and invite asks for a ticket whatever the code said.
      if (signupMode === 'closed') {
        return html(reply, 403, signupPage({ locale, path: '/signup', mode: 'closed', passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null }));
      }
      // …and the EU, the EEA and the UK as they stand NOW: a code sent before the hold opens nothing after it.
      if (transferHeld(p.profile.country)) return transferRefusal(reply, locale, signupMode);
      const made = await provisionAccount(deps.db, { ...p, inviteRequired: signupMode === 'invite', cap: deps.signupCap ?? null });
      if (made.code !== 'created') {
        // The address was taken, or the invitation spent, while the code was in her inbox.
        return html(reply, 400, signupPage({
          locale, path: '/signup', mode: signupMode, passwordMin: PASSWORD_MIN, contact: deps.legalContact ?? null, botCheck: botWidget,
          values: { factory: p.factory, name: p.ownerName, email: p.email, invite: p.invite ?? '' },
          error: t(locale, `signup.error.${made.code}` as MessageKey),
        }));
      }
      const login = await lookupLogin(deps.db, p.email).catch(() => null);
      if (login) {
        rememberDevice(reply, login.loginId);
        // PWR2 (0129) — the address answered the code: a reset link may go there.
        await markLoginEmailProven(deps.db, login.loginId).catch(() => undefined);
      }
      await markWorkspace(req, made.businessId, p.risk ?? null);
      toldOfSignup(made.businessId);
      noticeOnNextPage(reply, welcomeFor(p.risk ?? null));
      return signIn(reply, made.businessId, { id: made.personId, name: p.ownerName, isOwner: true },
        // Phase 3b — a new workspace lands on the one path: Getting started, its five steps in order.
        '/app/guide', await passwordVersionOf(made.businessId, made.personId));
    }
    // A browser we had not seen, and now have.
    const login = await lookupLogin(deps.db, r.email).catch(() => null);
    if (!login || login.loginId !== r.loginId) return reply.redirect('/login');
    rememberDevice(reply, login.loginId);
    // PWR2 (0129) — the address answered the code: a reset link may go there.
    await markLoginEmailProven(deps.db, login.loginId).catch(() => undefined);
    return signIn(reply, login.businessId, login.person, '/app', await passwordVersionOf(login.businessId, login.person.id));
  });

  app.post('/verify/resend', async (req, reply) => {
    const locale = localeOf(req);
    const pending = pendingOf(req);
    if (!pending || !otpOn) return reply.redirect('/login');
    const fail = (status: number, key: MessageKey) => html(reply, status, verifyPage({
      locale, path: '/verify', maskedEmail: maskEmail(pending.email), purpose: pending.purpose, error: t(locale, key),
    }));
    if (!verifyThrottle.allow(callerOf(req), Date.now())) return fail(429, 'verify.error.slow');
    if (pending.purpose === 'signup' && !(await domainAllows(pending.email))) return fail(429, 'verify.error.slow');
    const code = newOtpCode();
    const next = await reissueOtp(deps.db, pending.id, otpHash(deps.sessionSecret, pending.email, pending.purpose, code), OTP_TTL_SECONDS)
      .catch(() => null);
    if (!next) return fail(429, 'verify.error.slow');
    const mailed = await codeMail!.send({ to: next.email, locale, ...otpMail(locale, code) }).catch(() => ({ ok: false as const, error: 'unreachable' }));
    if (refusedByCap(mailed)) return fail(429, 'verify.error.slow');
    if (!mailed.ok) return fail(502, 'verify.error.mail');
    writeCookie(reply, OTP_COOKIE, mintPendingOtp(deps.sessionSecret, { id: next.id, email: next.email, purpose: next.purpose }, Date.now()),
      { path: '/verify', maxAgeSec: Math.floor(PENDING_TTL_MS / 1000) });
    return reply.redirect('/verify?sent=1');
  });
}
