import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { offlineModels } from '../pipeline/fakes.js';
import { signUpWithCode, type Outbox, PASSING_BOT_CHECK } from './signUpWithCode.js';

/**
 * Rule 195 — the operator's console at /operator, through the production composition's own door.
 *
 * What is proved: a signed-in owner who is not an operator gets nothing; an operator gets in only with the code mailed
 * to her sign-in address, into a cookie of its own; every page answers; an action does what the tool does and is
 * logged with its outcome; a form from another site, a token nobody issued and an operator who was removed are all
 * refused; and the database itself refuses the functions without a live session.
 *
 * Nothing here changes an installation-wide switch or the sign-up mode: other files run beside this one.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const RUN = randomUUID().slice(0, 8);
const PILOT = `0be70000-0000-4000-8000-${RUN}0001`;
const SHOP = `0be70000-0000-4000-8000-${RUN}0002`;
const CREDENTIAL_KEY = 'c'.repeat(64);
const PAGE = `8${RUN.replace(/[^0-9]/g, '3').padEnd(8, '3')}01`;
const OPERATOR = { factory: `Operator Shop ${RUN}`, name: 'Sam', email: `sam-${RUN}@operator.example`, password: `operator-password-${RUN}`,
  kind: 'brand', sells: 'Candles', country: 'MA', currency: 'USD', website: '', teamSize: '2-5', terms: 'on', adult: 'on' };
const OWNER = { factory: `Plain Owner ${RUN}`, name: 'Ines', email: `ines-${RUN}@owner.example`, password: `owner-password-${RUN}`,
  kind: 'online_shop', sells: 'Scarves', country: 'AE', currency: 'USD', website: '', teamSize: '2-5', terms: 'on', adult: 'on' };

type Res = { statusCode: number; headers: Record<string, unknown>; body: string };
const cookieOf = (r: Res, name: string): string =>
  ([] as string[]).concat(r.headers['set-cookie'] as string | string[] ?? []).map((c) => c.split(';')[0]!)
    .find((c) => c.startsWith(`${name}=`) && c !== `${name}=`) ?? '';
const rawCookies = (r: Res): string[] => ([] as string[]).concat(r.headers['set-cookie'] as string | string[] ?? []);

d('Rule 195 · the operator\'s console (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let prod: import('../../src/main.js').Production;
  let admin: pg.Client;
  const outbox: Outbox = [];
  let mailFails = false;
  const meta: { method: string; url: string }[] = [];
  let ownerSession = '';
  let opSession = '';
  let opCookie = '';

  const form = (url: string, fields: Record<string, string>, cookie = '', headers: Record<string, string> = {}) => prod.app.inject({
    method: 'POST', url, headers: { 'content-type': 'application/x-www-form-urlencoded', host: 'nomi.test', ...(cookie ? { cookie } : {}), ...headers },
    payload: new URLSearchParams(fields).toString(),
  });
  const get = (url: string, cookie = '') => prod.app.inject({ method: 'GET', url, headers: { host: 'nomi.test', ...(cookie ? { cookie } : {}) } });
  const both = () => `${opSession}; ${opCookie}`;
  const tool = (args: string[]) => {
    const r = spawnSync(process.execPath, ['tools/operators.mjs', ...args], {
      cwd: ROOT, encoding: 'utf8', timeout: 60_000, env: { ...process.env, MIGRATE_DATABASE_URL: MIGRATE_URL ?? '' },
    });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const audit = async (action: string) => (await admin.query(
    `select a.action, a.target_workspace::text as target, a.outcome from operator_audit a
       join operators o on o.person_id = a.person_id join logins l on l.person_id = o.person_id
      where l.email = $1 and a.action = $2 order by a.id desc limit 1`, [OPERATOR.email, action])).rows[0];
  const codeFor = (email: string) => [...outbox].reverse().find((m) => m.to === email && /operator code/.test(m.subject))?.subject.match(/\d{6}/)?.[0] ?? '';

  beforeAll(async () => {
    process.env['PILOT_BUSINESS_ID'] = PILOT;
    process.env['SIGNUP_MODE'] = 'open';
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    const { deriveKey, encryptSecret, credentialFingerprint } = await import('../../src/security/credentials.js');
    const key = deriveKey(CREDENTIAL_KEY);
    await admin.query(`insert into businesses (id, name) values ($1, $2)`, [PILOT, `Console installation ${RUN}`]);
    await admin.query(`insert into businesses (id, name, signed_up_at) values ($1, $2, now())`, [SHOP, `Console Shop ${RUN}`]);
    const pageToken = `page-token-${RUN}`;
    await admin.query(`insert into meta_accounts (business_id, page_id, page_name, token_ciphertext, fingerprint, scopes, connected_by)
                       values ($1, $2, 'Console Shop Page', $3, $4, 'pages_messaging', 'test')`, [SHOP, PAGE, encryptSecret(pageToken, key), credentialFingerprint(pageToken)]);

    const { buildProduction } = await import('../../src/main.js');
    prod = await buildProduction({
      provider: 'disabled', DATABASE_URL: DATABASE_URL!, ANTHROPIC_API_KEY: 'test-key-not-real-just-shape-valid',
      META_GRAPH_API_VERSION: 'v23.0', WEBHOOK_VERIFY_TOKEN: 'operator-console-verify', CREDENTIAL_KEY, PORT: 0,
      PUBLIC_BASE_URL: 'https://nomi.test',
    }, {
      models: offlineModels(), logger: false, botCheck: PASSING_BOT_CHECK, signupGuard: null,
      systemMail: { from: 'no-reply@nomi.test', send: async (m) => { if (mailFails) return { ok: false, error: 'test: the mail did not go' }; outbox.push(m); return { ok: true }; } },
      metaFetch: async (url, init) => { meta.push({ method: init.method, url }); return { status: 200, text: async () => '{"success":true}' }; },
    } as Parameters<typeof buildProduction>[1]);
    const op = await signUpWithCode(form, outbox, OPERATOR);
    expect(op.statusCode, op.body.slice(0, 300)).toBe(302);
    opSession = cookieOf(op, 'yf_session');
    const own = await signUpWithCode(form, outbox, OWNER);
    expect(own.statusCode, own.body.slice(0, 300)).toBe(302);
    ownerSession = cookieOf(own, 'yf_session');
    expect(opSession && ownerSession).toBeTruthy();
  }, 90_000);

  afterAll(async () => {
    delete process.env['SIGNUP_MODE'];
    await admin?.end();
    await prod?.close();
  });

  it('no session at all goes to the app\'s sign-in; a page without the console cookie goes to the door', async () => {
    for (const [method, url] of [['GET', '/operator/sign-in'], ['GET', '/operator'], ['POST', '/operator/code'], ['POST', `/operator/workspaces/${SHOP}/suspend`]] as const) {
      const r = await prod.app.inject({ method, url, headers: { host: 'nomi.test' } });
      expect([r.statusCode, r.headers['location']], `${method} ${url}`).toEqual([302, '/login?next=%2Foperator%2Fsign-in']);
    }
    const page = await get('/operator/workspaces', ownerSession);
    expect([page.statusCode, page.headers['location']]).toEqual([302, '/operator/sign-in']);
  });

  it('an owner who is not an operator is sent back to the app, no code is mailed and none opens', async () => {
    const r = await get('/operator/sign-in', ownerSession);
    expect([r.statusCode, r.headers['location']]).toEqual([302, '/app']);
    const before = outbox.length;
    const asked = await form('/operator/code', {}, ownerSession);
    expect([asked.statusCode, asked.headers['location']]).toEqual([302, '/app']);
    expect(outbox.length).toBe(before);
    const opened = await form('/operator/open', { code: '123456' }, ownerSession);
    expect([opened.statusCode, opened.headers['location']]).toEqual([302, '/app']);
  });

  it('the tool adds an operator only with --yes, by sign-in address', () => {
    const dry = tool(['add', OPERATOR.email, '--by', 'test']);
    expect(dry.code, dry.err).toBe(0);
    expect(dry.out).toMatch(/dry run/i);
    const r = tool(['add', OPERATOR.email, '--by', 'test', '--yes']);
    expect(r.code, r.err).toBe(0);
    const list = tool(['list']);
    expect(list.out).toContain(OPERATOR.factory);
  });

  it('a code whose mail did not go is logged as not sent, and lapses', async () => {
    mailFails = true;
    try {
      const r = await form('/operator/code', {}, opSession);
      expect(r.statusCode).toBe(200);
      expect(r.body).not.toContain('name="code"');
    } finally { mailFails = false; }
    expect(await audit('code.send')).toMatchObject({ outcome: 'not_sent' });
    const live = (await admin.query(`select count(*)::int as n from operator_codes c join logins l on l.person_id = c.person_id
      where l.email = $1 and c.used_at is null and c.expires_at > now()`, [OPERATOR.email])).rows[0].n;
    expect(live).toBe(0);
  });

  it('a wrong code opens nothing; the mailed code opens a session in its own strict cookie', async () => {
    const asked = await form('/operator/code', {}, opSession);
    expect(asked.statusCode).toBe(200);
    expect(asked.body).toContain('name="code"');
    const code = codeFor(OPERATOR.email);
    expect(code).toMatch(/^\d{6}$/);
    expect(await audit('code.send')).toMatchObject({ outcome: 'issued' });
    const wrong = await form('/operator/open', { code: code === '000000' ? '111111' : '000000' }, opSession);
    expect(wrong.statusCode).toBe(200);
    expect(cookieOf(wrong, 'yf_op')).toBe('');
    const opened = await form('/operator/open', { code }, opSession);
    expect([opened.statusCode, opened.headers['location']]).toEqual([303, '/operator']);
    const set = rawCookies(opened).find((c) => c.startsWith('yf_op='))!;
    expect(set).toContain('HttpOnly');
    expect(set).toContain('SameSite=Strict');
    expect(set).toContain('Path=/operator');
    opCookie = cookieOf(opened, 'yf_op');
    expect(await audit('session.open')).toMatchObject({ outcome: 'opened' });
    // Used once: the same code again opens nothing.
    const again = await form('/operator/open', { code }, opSession);
    expect(cookieOf(again, 'yf_op')).toBe('');
    expect(await audit('session.open')).toMatchObject({ outcome: 'expired' });
  });

  it('every page answers, names the workspaces, and logs the look', async () => {
    for (const path of ['/operator', '/operator/workspaces', `/operator/workspaces/${SHOP}`, '/operator/money', '/operator/trouble',
      '/operator/doors', '/operator/installation', '/operator/log', '/operator/log?reads=1']) {
      const r = await get(path, both());
      expect(r.statusCode, `${path}: ${r.body.slice(0, 200)}`).toBe(200);
      expect(r.headers['x-frame-options']).toBe('DENY');
    }
    expect((await get('/operator/workspaces', both())).body).toContain(`Console Shop ${RUN}`);
    expect(await audit('read.workspaces')).toBeTruthy();
  });

  it('a form from another site is refused before anything runs', async () => {
    const r = await form(`/operator/workspaces/${SHOP}/suspend`, { reason: 'x' }, both(), { origin: 'https://evil.example' });
    expect(r.statusCode).toBe(403);
    const n = (await admin.query(`select count(*)::int as n from ops_flags where business_id = $1 and cleared_at is null`, [SHOP])).rows[0].n;
    expect(n).toBe(0);
  });

  it('suspend and restore do what the tool does, tell Meta after the commit, and leave their outcome in the log', async () => {
    const s = await form(`/operator/workspaces/${SHOP}/suspend`, { reason: 'console test' }, both(), { origin: 'https://nomi.test' });
    expect([s.statusCode, s.headers['location']]).toEqual([303, `/operator/workspaces/${SHOP}?done=suspended`]);
    expect((await admin.query(`select count(*)::int as n from ops_flags where business_id = $1 and flag = 'global_silence' and cleared_at is null`, [SHOP])).rows[0].n).toBe(1);
    expect(meta.some((c) => c.method === 'DELETE' && c.url.includes(`${PAGE}/subscribed_apps`))).toBe(true);
    expect(await audit('workspace.suspend')).toEqual({ action: 'workspace.suspend', target: SHOP, outcome: 'suspended' });
    const r = await form(`/operator/workspaces/${SHOP}/restore`, {}, both());
    expect(r.headers['location']).toBe(`/operator/workspaces/${SHOP}?done=restored`);
    expect((await admin.query(`select count(*)::int as n from ops_flags where business_id = $1 and cleared_at is null`, [SHOP])).rows[0].n).toBe(0);
    expect(meta.some((c) => c.method === 'POST' && c.url.includes(`${PAGE}/subscribed_apps`))).toBe(true);
    expect(await audit('workspace.restore')).toMatchObject({ outcome: 'restored' });
  });

  it('the installation\'s own workspace cannot be suspended from here', async () => {
    const r = await form(`/operator/workspaces/${PILOT}/suspend`, { reason: 'no' }, both());
    expect(r.headers['location']).toBe(`/operator/workspaces/${PILOT}?done=installation`);
  });

  it('a per-workspace switch goes on and off; an installation-only switch is refused on one workspace', async () => {
    const on = await form(`/operator/workspaces/${SHOP}/flag/set`, { flag: 'force_draft', reason: 'console test' }, both());
    expect(on.headers['location']).toMatch(/done=on/);
    expect((await admin.query(`select count(*)::int as n from ops_flags where business_id = $1 and flag = 'force_draft' and cleared_at is null`, [SHOP])).rows[0].n).toBeGreaterThan(0);
    const off = await form(`/operator/workspaces/${SHOP}/flag/clear`, { flag: 'force_draft' }, both());
    expect(off.headers['location']).toMatch(/done=off/);
    const wrong = await form(`/operator/workspaces/${SHOP}/flag/set`, { flag: 'billing_required', reason: 'x' }, both());
    expect(wrong.headers['location']).toMatch(/done=invalid/);
  });

  it('an invitation link is shown once in the answer, never in an address, and can be taken back', async () => {
    const r = await form('/operator/doors/invite', { note: `Console ${RUN}`, days: '7' }, both());
    expect(r.statusCode).toBe(200);
    expect(r.headers['location']).toBeUndefined();
    const link = /https:\/\/nomi\.test\/signup\?invite=([A-Za-z0-9_-]+)/.exec(r.body);
    expect(link).toBeTruthy();
    const list = await get('/operator/doors', both());
    expect(list.body).not.toContain(link![1]!);
    const ref = link![1]!.slice(0, 8);
    expect(list.body).toContain(ref);
    const back = await form('/operator/doors/invite/revoke', { ref }, both());
    expect(back.headers['location']).toMatch(/done=revoked/);
  });

  it('the database refuses the console\'s functions without a live session, and the app role cannot read its tables', async () => {
    const app = new pg.Client({ connectionString: DATABASE_URL });
    await app.connect();
    try {
      await expect(app.query(`select * from op_workspaces($1)`, ['0'.repeat(64)])).rejects.toMatchObject({ code: '42501' });
      await expect(app.query(`select * from operators`)).rejects.toThrow(/permission denied/);
      await expect(app.query(`select * from operator_audit`)).rejects.toThrow(/permission denied/);
    } finally { await app.end(); }
    const bogus = await get('/operator', `${opSession}; yf_op=${'A'.repeat(43)}`);
    expect([bogus.statusCode, bogus.headers['location']]).toEqual([302, '/operator/sign-in']);
  });

  it('removing the operator ends her session at once', async () => {
    const r = tool(['remove', OPERATOR.email, '--by', 'test', '--yes']);
    expect(r.code, r.err).toBe(0);
    const page = await get('/operator', both());
    expect([page.statusCode, page.headers['location']]).toEqual([302, '/operator/sign-in']);
    expect((await get('/operator/sign-in', opSession)).headers['location']).toBe('/app');
  });

  it('signing out ends the session in the database, not only the cookie', async () => {
    tool(['add', OPERATOR.email, '--by', 'test', '--yes']);
    await form('/operator/code', {}, opSession);
    const opened = await form('/operator/open', { code: codeFor(OPERATOR.email) }, opSession);
    const cookie = cookieOf(opened, 'yf_op');
    expect(cookie).toBeTruthy();
    const out = await form('/operator/sign-out', {}, `${opSession}; ${cookie}`);
    expect(out.headers['location']).toBe('/app');
    expect((await get('/operator', `${opSession}; ${cookie}`)).headers['location']).toBe('/operator/sign-in');
  });
});
