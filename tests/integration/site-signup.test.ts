import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import Fastify from 'fastify';
import { PASSING_BOT_CHECK } from './signUpWithCode.js';

/**
 * SITE (opening step 4; V9, 2026-12-03) — the site's button is sign-up only while sign-up is open in force, asked on
 * every request as the door asks it: the operator's switch in the database, a sender for the code, a bot check. Until
 * then, and the moment it closes, it leads to the request page: POSTed, robot-checked, kept, told to the operator.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const PILOT = `5e700000-0000-4000-8000-${RUN}0001`;

d('SITE · the button follows sign-up (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let admin: pg.Client;
  let db: import('../../src/db/client.js').Db;
  let withCheck: import('fastify').FastifyInstance;
  let withoutCheck: import('fastify').FastifyInstance;
  const mail: { to: string; subject: string; text: string }[] = [];
  const OPERATOR = `operator-${RUN}@nomi.example`;
  const setSwitch = (mode: string | null) => admin.query(`update signup_settings set mode = $1, set_by = 'site test' where id`, [mode]);
  const site = async (app: import('fastify').FastifyInstance) => (await app.inject({ method: 'GET', url: '/site' })).body;
  const ask = (app: import('fastify').FastifyInstance, fields: Record<string, string>) => app.inject({
    method: 'POST', url: '/request', headers: { 'content-type': 'application/x-www-form-urlencoded', 'x-forwarded-for': `198.51.100.${Math.floor(Math.random() * 200) + 1}` },
    payload: new URLSearchParams(fields).toString(),
  });
  const kept = async (email: string) => (await admin.query(`select business, sells, channels from site_requests where email = $1`, [email])).rows;

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL });
    await admin.connect();
    await admin.query(`insert into businesses (id, name) values ($1, $2)`, [PILOT, `SITE installation ${RUN}`]);
    const person = (await admin.query(`insert into people (business_id, name, is_owner) values ($1, 'Operator', true) returning id::text as id`, [PILOT])).rows[0].id;
    await admin.query(`insert into logins (business_id, person_id, email, password_hash) values ($1, $2, $3, 'scrypt$never-used')`, [PILOT, person, OPERATOR]);
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    const base = {
      db, businessId: PILOT, accessCode: `site-${RUN}`, sessionSecret: 'a-test-session-secret-of-sufficient-length',
      signupMode: 'invite', legalContact: 'hello@nomi.example', publicBaseUrl: 'https://app.nomi.test',
      systemMail: { from: 'no-reply@nomi.test', send: async (m: { to: string; subject: string; text: string }) => { mail.push(m); return { ok: true as const }; } },
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
    };
    withCheck = Fastify({ logger: false });
    registerWebApp(withCheck, { ...base, botCheck: PASSING_BOT_CHECK } as unknown as Parameters<typeof registerWebApp>[1]);
    await withCheck.ready();
    withoutCheck = Fastify({ logger: false });
    registerWebApp(withoutCheck, base as unknown as Parameters<typeof registerWebApp>[1]);
    await withoutCheck.ready();
  }, 60_000);
  afterAll(async () => {
    await setSwitch(null);
    await withCheck?.close(); await withoutCheck?.close(); await db?.destroy(); await admin?.end();
  });

  it('BY INVITATION (the deployment\'s mode): the request page, no sign-up', async () => {
    await setSwitch(null);
    const html = await site(withCheck);
    expect(html).toContain('href="/request"');
    expect(html).not.toContain('/signup');
  });

  it('THE SWITCH OPENS IT: the button goes to sign-up, on the next request; /request leads there too', async () => {
    await setSwitch('open');
    const html = await site(withCheck);
    expect(html).toContain('href="/signup"');
    expect(html).not.toContain('/request');
    const res = await withCheck.inject({ method: 'GET', url: '/request' });
    expect(res.statusCode).toBe(303);
    expect(res.headers['location']).toBe('/signup');
  });

  it('OPEN WITHOUT A BOT CHECK reads as invite, and so does the site', async () => {
    const html = await site(withoutCheck);
    expect(html).toContain('href="/request"');
    expect(html).not.toContain('/signup');
  });

  it('CLOSED AGAIN: the request page, at once', async () => {
    await setSwitch('closed');
    expect(await site(withCheck)).not.toContain('/signup');
    expect((await withCheck.inject({ method: 'GET', url: '/request' })).statusCode).toBe(200);
  });

  it('A REQUEST: kept, told to the operator, and "Sent" at its own address with nothing typed in it', async () => {
    await setSwitch(null);
    const email = `shop-${RUN}@example.test`;
    const res = await ask(withCheck, { email, business: 'Sand & Sea', sells: 'linen shirts', channels: 'Instagram', 'cf-turnstile-response': 'ok' });
    expect(res.statusCode).toBe(303);
    expect(res.headers['location']).toBe('/request/sent');
    expect(await kept(email)).toEqual([{ business: 'Sand & Sea', sells: 'linen shirts', channels: 'Instagram' }]);
    await vi.waitFor(() => expect(mail.some((m) => m.to === OPERATOR && m.text.includes(email))).toBe(true));
    // Marked told once the mail left, so tools/site-requests.mjs shows the untold first.
    await vi.waitFor(async () => expect((await admin.query(`select told_at from site_requests where email = $1`, [email])).rows[0]?.told_at).not.toBeNull());
    const sent = await withCheck.inject({ method: 'GET', url: '/request/sent' });
    expect(sent.body).toContain('We answer within one working day');
  });

  it('A ROBOT: the field a person never fills is thanked and dropped; a failed check is refused, nothing kept', async () => {
    const email = `robot-${RUN}@example.test`;
    const trap = await ask(withCheck, { email, business: 'Bots', hp_leave_empty: 'http://spam.example' });
    expect(trap.statusCode).toBe(303);
    expect(await kept(email)).toEqual([]);
    const failing = Fastify({ logger: false });
    const { registerWebApp } = await import('../../src/api/web/app.js');
    registerWebApp(failing, { db, businessId: PILOT, accessCode: `site-${RUN}`, sessionSecret: 'a-test-session-secret-of-sufficient-length',
      signupMode: 'invite', secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      botCheck: { ...PASSING_BOT_CHECK, verify: async () => false } } as unknown as Parameters<typeof registerWebApp>[1]);
    await failing.ready();
    try {
      const res = await ask(failing, { email, business: 'Bots' });
      expect(res.statusCode).toBe(400);
      expect(res.body).toContain('role="alert"');
      expect(await kept(email)).toEqual([]);
    } finally { await failing.close(); }
  });

  it('180 DAYS: an old request goes once a day, without waiting for a new one; a recent one stays', async () => {
    const old = `old-${RUN}@example.test`, fresh = `fresh-${RUN}@example.test`;
    await admin.query(`insert into site_requests (email, business, created_at) values ($1, 'Old', now() - interval '181 days'), ($2, 'Fresh', now())`, [old, fresh]);
    const { sql } = await import('kysely');
    const n = Number((await sql<{ n: string }>`select site_requests_forget()::text as n`.execute(db)).rows[0]?.n ?? 0);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(await kept(old)).toEqual([]);
    expect(await kept(fresh)).toHaveLength(1);
  });

  it('A WRONG ADDRESS: the form again with what was typed, and nothing kept', async () => {
    const res = await ask(withCheck, { email: 'not an address', business: 'Shop' });
    expect(res.statusCode).toBe(400);
    expect(res.body).toContain('value="Shop"');
  });
});
