import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { offlineModels } from '../pipeline/fakes.js';
import { signUpWithCode, type Outbox, PASSING_BOT_CHECK } from './signUpWithCode.js';
import { softPasskey } from '../fixtures/softPasskey.js';

/**
 * Rule 195 (0288) — a passkey opens the operator's console (the owner, 2026-12-15: "Passkey, code as backup").
 *
 * What is proved, through the production composition's own door: a passkey is added only inside a live console
 * session; the door then offers it; it opens a session in the same strict cookie as the code; a challenge opens at
 * most one session; a counter that goes backwards (a copied key) opens nothing; a removed passkey no longer opens;
 * someone who is not an operator gets no challenge; and every step is in the log.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

const RUN = randomUUID().slice(0, 8);
const PILOT = `0be80000-0000-4000-8000-${RUN}0001`;
const ORIGIN = 'https://nomi.test';
const RP = 'nomi.test';
const OPERATOR = { factory: `Passkey Shop ${RUN}`, name: 'Sam', email: `sam-pk-${RUN}@operator.example`, password: `operator-password-${RUN}`,
  kind: 'brand', sells: 'Candles', country: 'MA', currency: 'USD', website: '', teamSize: '2-5', terms: 'on', adult: 'on' };
const OWNER = { factory: `Passkey Owner ${RUN}`, name: 'Ines', email: `ines-pk-${RUN}@owner.example`, password: `owner-password-${RUN}`,
  kind: 'online_shop', sells: 'Scarves', country: 'AE', currency: 'USD', website: '', teamSize: '2-5', terms: 'on', adult: 'on' };

type Res = { statusCode: number; headers: Record<string, unknown>; body: string };
const cookieOf = (r: Res, name: string): string =>
  ([] as string[]).concat(r.headers['set-cookie'] as string | string[] ?? []).map((c) => c.split(';')[0]!)
    .find((c) => c.startsWith(`${name}=`) && c !== `${name}=`) ?? '';

d('Rule 195 · a passkey opens the operator console (requires DATABASE_URL + MIGRATE_DATABASE_URL)', { timeout: 120_000 }, () => {
  let prod: import('../../src/main.js').Production;
  let admin: pg.Client;
  const outbox: Outbox = [];
  let opSession = '';
  let ownerSession = '';
  let opCookie = '';
  const pk = softPasskey();

  const form = (url: string, fields: Record<string, string>, cookie = '') => prod.app.inject({
    method: 'POST', url, headers: { 'content-type': 'application/x-www-form-urlencoded', host: RP, origin: ORIGIN, ...(cookie ? { cookie } : {}) },
    payload: new URLSearchParams(fields).toString(),
  });
  const post = (url: string, body: Record<string, unknown>, cookie: string) => prod.app.inject({
    method: 'POST', url, headers: { 'content-type': 'application/json', host: RP, origin: ORIGIN, cookie }, payload: JSON.stringify(body),
  });
  const get = (url: string, cookie = '') => prod.app.inject({ method: 'GET', url, headers: { host: RP, ...(cookie ? { cookie } : {}) } });
  const tool = (args: string[]) => spawnSync(process.execPath, ['tools/operators.mjs', ...args], {
    cwd: ROOT, encoding: 'utf8', timeout: 60_000, env: { ...process.env, MIGRATE_DATABASE_URL: MIGRATE_URL ?? '' },
  });
  const audit = async (action: string) => (await admin.query(
    `select a.outcome, a.detail from operator_audit a join logins l on l.person_id = a.person_id
      where l.email = $1 and a.action = $2 order by a.id desc limit 1`, [OPERATOR.email, action])).rows[0];
  const codeFor = (email: string) => [...outbox].reverse().find((m) => m.to === email && /operator code/.test(m.subject))?.subject.match(/\d{6}/)?.[0] ?? '';
  /** The door's script: ask for a challenge, sign it, send it back. */
  const signIn = async (count?: number) => {
    const start = (await post('/operator/passkey/start', {}, opSession)).json() as { ok: boolean; challenge: string; allow: string[] };
    expect(start.ok).toBe(true);
    return { start, res: await post('/operator/passkey/open', pk.assert(start.challenge, ORIGIN, RP, count === undefined ? {} : { count }), opSession) };
  };

  beforeAll(async () => {
    process.env['PILOT_BUSINESS_ID'] = PILOT;
    process.env['SIGNUP_MODE'] = 'open';
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`insert into businesses (id, name) values ($1, $2)`, [PILOT, `Passkey installation ${RUN}`]);
    const { buildProduction } = await import('../../src/main.js');
    prod = await buildProduction({
      provider: 'disabled', DATABASE_URL: DATABASE_URL!, ANTHROPIC_API_KEY: 'test-key-not-real-just-shape-valid',
      META_GRAPH_API_VERSION: 'v23.0', WEBHOOK_VERIFY_TOKEN: 'operator-passkey-verify', CREDENTIAL_KEY: 'd'.repeat(64), PORT: 0,
      PUBLIC_BASE_URL: ORIGIN,
    }, {
      models: offlineModels(), logger: false, botCheck: PASSING_BOT_CHECK, signupGuard: null,
      systemMail: { from: 'no-reply@nomi.test', send: async (m) => { outbox.push(m); return { ok: true }; } },
    } as Parameters<typeof buildProduction>[1]);
    const op = await signUpWithCode(form, outbox, OPERATOR);
    opSession = cookieOf(op, 'yf_session');
    const own = await signUpWithCode(form, outbox, OWNER);
    ownerSession = cookieOf(own, 'yf_session');
    expect(opSession && ownerSession).toBeTruthy();
    expect(tool(['add', OPERATOR.email, '--by', 'test', '--yes']).status).toBe(0);
  }, 90_000);

  afterAll(async () => {
    delete process.env['SIGNUP_MODE'];
    await admin?.end();
    await prod?.close();
  });

  it('someone who is not an operator gets no challenge, and nothing is added without a console session', async () => {
    expect((await post('/operator/passkey/start', {}, ownerSession)).json()).toMatchObject({ ok: false });
    expect((await post('/operator/passkeys/start', {}, opSession)).json()).toMatchObject({ ok: false });
    // An operator with no passkey yet is offered only the code.
    const door = await get('/operator/sign-in', opSession);
    expect(door.statusCode).toBe(200);
    expect(door.body).not.toContain('op-pk-open');
    expect((await post('/operator/passkey/start', {}, opSession)).json()).toMatchObject({ ok: false });
  });

  it('inside a console session a passkey is added, once, and named', async () => {
    await form('/operator/code', {}, opSession);
    const opened = await form('/operator/open', { code: codeFor(OPERATOR.email) }, opSession);
    opCookie = cookieOf(opened, 'yf_op');
    expect(opCookie).toBeTruthy();
    const both = `${opSession}; ${opCookie}`;
    expect((await get('/operator/passkeys', both)).body).toContain('No passkey yet.');

    const start = (await post('/operator/passkeys/start', {}, both)).json() as { ok: boolean; challenge: string; rpId: string; exclude: string[] };
    expect(start).toMatchObject({ ok: true, rpId: RP, exclude: [] });
    // Signed for another site: refused, and the challenge is still unspent for the real answer.
    expect((await post('/operator/passkeys/add', { ...pk.register(start.challenge, 'https://evil.example', RP), name: 'x' }, both)).json()).toMatchObject({ ok: false });
    const added = (await post('/operator/passkeys/add', { ...pk.register(start.challenge, ORIGIN, RP), name: 'MacBook' }, both)).json();
    expect(added).toMatchObject({ ok: true, to: '/operator/passkeys?done=added' });
    expect(await audit('passkey.add')).toMatchObject({ outcome: 'added' });
    // The same challenge again adds nothing.
    expect((await post('/operator/passkeys/add', { ...pk.register(start.challenge, ORIGIN, RP), name: 'Again' }, both)).json()).toMatchObject({ ok: false });
    const page = await get('/operator/passkeys', both);
    expect(page.body).toContain('MacBook');
    expect(page.body).not.toContain('Again');
  });

  it('the door offers the passkey, and it opens a session in the same strict cookie', async () => {
    const door = await get('/operator/sign-in', opSession);
    expect(door.statusCode).toBe(200);
    expect(door.body).toContain('id="op-pk-open"');
    expect(door.body).toContain('Send me a code instead');
    const { start, res } = await signIn();
    expect(start.allow).toEqual([pk.id.toString('base64url')]);
    expect(res.json()).toMatchObject({ ok: true, to: '/operator' });
    const set = ([] as string[]).concat(res.headers['set-cookie'] as string[]).find((c) => c.startsWith('yf_op='))!;
    expect(set).toMatch(/HttpOnly; Path=\/operator; SameSite=Strict/);
    const cookie = cookieOf(res, 'yf_op');
    expect((await get('/operator', `${opSession}; ${cookie}`)).statusCode).toBe(200);
    expect(await audit('session.open')).toMatchObject({ outcome: 'opened_passkey', detail: { passkey: 'MacBook' } });
  });

  it('a challenge opens one session at most; a wrong signature and a copied key open none', async () => {
    const start = (await post('/operator/passkey/start', {}, opSession)).json() as { challenge: string };
    const answer = pk.assert(start.challenge, ORIGIN, RP);
    expect((await post('/operator/passkey/open', answer, opSession)).json()).toMatchObject({ ok: true });
    const again = await post('/operator/passkey/open', answer, opSession);
    expect(again.json()).toMatchObject({ ok: false });
    expect(cookieOf(again, 'yf_op')).toBe('');

    const other = softPasskey();
    const s2 = (await post('/operator/passkey/start', {}, opSession)).json() as { challenge: string };
    const forged = { ...other.assert(s2.challenge, ORIGIN, RP), id: pk.id.toString('base64url') };
    expect((await post('/operator/passkey/open', forged, opSession)).json()).toMatchObject({ ok: false });
    expect(await audit('session.open')).toMatchObject({ outcome: 'passkey_refused' });

    const { res } = await signIn(1);
    expect(res.json()).toMatchObject({ ok: false });
    expect(await audit('session.open')).toMatchObject({ outcome: 'passkey_replayed' });
  });

  it('the app role cannot read the passkey tables; a removed passkey no longer opens', async () => {
    const app = new pg.Client({ connectionString: DATABASE_URL });
    await app.connect();
    try {
      await expect(app.query(`select * from operator_passkeys`)).rejects.toThrow(/permission denied/);
      await expect(app.query(`select * from operator_passkey_challenges`)).rejects.toThrow(/permission denied/);
      await expect(app.query(`select * from op_passkeys($1)`, ['0'.repeat(64)])).rejects.toMatchObject({ code: '42501' });
    } finally { await app.end(); }
    const both = `${opSession}; ${opCookie}`;
    const id = (await admin.query(`select k.id::text as id from operator_passkeys k join logins l on l.person_id = k.person_id where l.email = $1`, [OPERATOR.email])).rows[0].id;
    const removed = await form('/operator/passkeys/remove', { id }, both);
    expect(removed.headers['location']).toBe('/operator/passkeys?done=removed');
    expect(await audit('passkey.remove')).toMatchObject({ outcome: 'removed' });
    expect((await post('/operator/passkey/start', {}, opSession)).json()).toMatchObject({ ok: false });
    expect((await get('/operator/sign-in', opSession)).body).not.toContain('op-pk-open');
  });
});
