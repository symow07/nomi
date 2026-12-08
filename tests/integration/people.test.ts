import {settingsHref} from '../../src/api/web/settingsNavigation.js';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { seedRunTenant, flashSaid} from './tenant.js';
import { inviteTeammate } from './teamInvite.js';
import { t } from '../../src/core/owner/i18n/messages.js';

/**
 * M47 — more than one human, end to end.
 *
 * The parity suite proves the predicate and the page. Only Postgres and a real
 * request can prove that a staff code actually logs someone in, that the code
 * is not recoverable from the row, that a sales assistant is refused the four
 * owner-only things AND allowed everything else, and that `assigned_to` now
 * names WHICH human — while the AI-silent gate behaves exactly as before.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd470000-0000-4000-8000-${RUN}0001`;
const SECRET = 'a-test-session-secret-of-sufficient-length';

d('M47 · more than one human (requires DATABASE_URL)', () => {
  let app: import('fastify').FastifyInstance;
  let db: import('../../src/db/client.js').Db;
  let ownerCookie = '';
  let staffCookie = '';
  let staffId = '';
  let convId = '';
  const CODE = 'people-test-owner-code';

  const login = async (code: string) => {
    const res = await app.inject({
      method: 'POST', url: '/login', payload: `code=${encodeURIComponent(code)}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    return { status: res.statusCode, cookie: String(res.headers['set-cookie'] ?? '').split(';')[0] ?? '' };
  };

  const post = (cookie: string, url: string, payload?: string) =>
    app.inject({
      method: 'POST', url,
      headers: { cookie, ...(payload ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
      ...(payload ? { payload } : {}),
    });

  const tx = async <T>(fn: (t: import('../../src/db/client.js').Tx) => Promise<T>): Promise<T> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const bid = parseBusinessId(BIZ); if (!bid.ok) throw new Error('fixture');
    return withTenantTx(db, bid.value, fn);
  };

  beforeAll(async () => {
    await seedRunTenant();
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    convId = await tx(async (t) => {
      // D — a workspace WITH the outreach area: the owner-only routes this
      // suite walks include the writing-first switch.
      await sql`insert into businesses (id, name, outreach_area) values (${BIZ}, 'People Test Factory', true)
                on conflict (id) do nothing`.execute(t);
      // NO owner row is inserted here, on purpose: this business is created
      // AFTER 0035 ran, exactly like a new tenant or a freshly seeded demo.
      // Her first login is what creates it.
      const client = (await sql<{ id: string }>`
        insert into clients (business_id, phone, display_name)
        values (${BIZ}, ${`+8613${RUN}`}, 'Ahmed') returning id::text as id`.execute(t)).rows[0]!.id;
      return (await sql<{ id: string }>`
        insert into conversations (business_id, client_id, channel, phase)
        values (${BIZ}, ${client}::uuid, 'whatsapp', 'warm_intake') returning id::text as id
      `.execute(t)).rows[0]!.id;
    });

    process.env['PILOT_BUSINESS_ID'] = BIZ;
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: false,
      kickOutbound: async () => {}, kickDrive: async () => {},
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    ownerCookie = (await login(CODE)).cookie;
    expect(ownerCookie).not.toBe('');
  }, 60_000);

  afterAll(async () => { await app?.close(); await db?.destroy(); });

  // Jury fix J2 (0257) — a teammate is invited by e-mail: the owner is shown the invitation's link once (to share on
  // WhatsApp or copy), the teammate chooses a password through it and signs in with their own e-mail.
  const STAFF_EMAIL = `xiao-chen-${RUN}@example.com`;
  const STAFF_PASSWORD = `a-long-test-password-${RUN}`;
  let staffLink = '';
  const signInWithEmail = async (email: string, password: string) => {
    const res = await app.inject({
      method: 'POST', url: '/login', payload: `email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    return { status: res.statusCode, cookie: String(res.headers['set-cookie'] ?? '').split(';')[0] ?? '' };
  };

  it('THE PRODUCTION CALLER: the owner invites someone by e-mail, and sees the link ONCE — never in a URL', async () => {
    const res = await post(ownerCookie, '/app/settings/people', `name=Xiao%20Chen&email=${encodeURIComponent(STAFF_EMAIL)}`);
    expect(res.statusCode).toBe(302);
    const location = String(res.headers['location']);

    // G9a — what is shown once rides a short-lived HttpOnly cookie scoped to this page.
    const set = String(res.headers['set-cookie'] ?? '');
    expect(set).toMatch(/^yf_issued=/);
    expect(set).toContain('HttpOnly');
    expect(set).toContain('Path=/app/settings/team');
    expect(Number(set.match(/Max-Age=(\d+)/)?.[1])).toBeLessThanOrEqual(300);
    const issued = set.split(';')[0]!;

    const page = await app.inject({ method: 'GET', url: settingsHref(location), headers: { cookie: `${ownerCookie}; ${issued}` } });
    staffLink = (/id="invite-link"[^>]*value="([^"]+)"/.exec(page.body)?.[1] ?? '').replace(/&amp;/g, '&');
    expect(staffLink).toMatch(/\/login\/set-password\?t=[A-Za-z0-9_-]{43}&l=en$/);
    expect(page.body).toContain('https://wa.me/?text=');
    expect(location).not.toContain('set-password');
    expect(page.body).toContain('Xiao Chen');
    // No mail sender here: the page says so, and the link is the way.
    expect(page.body).toContain(t('en', 'invite.issued.notMailed'));
    expect(String(page.headers['set-cookie'] ?? '')).toMatch(/^yf_issued=; .*Max-Age=0/);
    const again = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: ownerCookie } });
    expect(again.body).not.toContain(staffLink.split('t=')[1]!.split('&')[0]!);

    staffId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and not is_owner and archived_at is null
    `.execute(t).then((r) => r.rows[0]!.id));
  });

  it('THE LOGIN IS MADE, unused, and its link is not readable by the application', async () => {
    const row = await tx((t) => sql<{ email: string; used: boolean }>`
      select email, last_login_at is not null as used from logins where person_id = ${staffId}::uuid and archived_at is null
    `.execute(t).then((r) => r.rows[0]!));
    expect(row).toEqual({ email: STAFF_EMAIL, used: false });
    await expect(tx((t) => sql`select 1 from login_setups`.execute(t))).rejects.toThrow(/permission denied/);
    // An address already signing in elsewhere is refused, and nobody is added for it.
    const before = await tx((t) => sql<{ n: number }>`select count(*)::int as n from people where business_id = ${BIZ}`.execute(t).then((r) => r.rows[0]!.n));
    const dup = await post(ownerCookie, '/app/settings/people', `name=Someone&email=${encodeURIComponent(STAFF_EMAIL)}`);
    expect(dup.statusCode).toBe(302);
    expect(await tx((t) => sql<{ n: number }>`select count(*)::int as n from people where business_id = ${BIZ}`.execute(t).then((r) => r.rows[0]!.n))).toBe(before);
  });

  it('THEY GET THEIR OWN WAY IN — a password of their own, through the link, once', async () => {
    const token = /[?&]t=([^&]+)/.exec(staffLink)![1]!;
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    const pw = `t=${token}&password=${encodeURIComponent(STAFF_PASSWORD)}&repeat=${encodeURIComponent(STAFF_PASSWORD)}`;
    expect((await app.inject({ method: 'POST', url: '/login/set-password', headers: form, payload: pw })).statusCode).toBe(200);
    expect((await app.inject({ method: 'POST', url: '/login/set-password', headers: form, payload: pw })).statusCode, 'once').toBe(404);
    const r = await signInWithEmail(STAFF_EMAIL, STAFF_PASSWORD);
    expect(r.status).toBe(302);
    expect(r.cookie).not.toBe('');
    staffCookie = r.cookie;
    expect(staffCookie).not.toBe(ownerCookie);

    const home = await app.inject({ method: 'GET', url: '/app', headers: { cookie: staffCookie } });
    expect(home.statusCode).toBe(200);
    // Signed in once, the owner can no longer send a fresh link for this login: the password is the teammate's.
    const relink = await post(ownerCookie, '/app/settings/people/link', `person=${staffId}&email=${encodeURIComponent(STAFF_EMAIL)}`);
    expect(String(relink.headers['location'])).toBe('/app/settings/team/invite');
  });

  it('a wrong code is still refused, and sets no cookie', async () => {
    const r = await login('AAAAA-BBBBB');
    expect(r.status).toBe(401);
    expect(r.cookie).toBe('');
  });

  it('A SALES ASSISTANT MAY NOT do ANY owner-only thing — every route, walked, signed in as staff', async () => {
    // G9a — this walk replaces the source tests that read 900 characters after
    // each route name: they could not tell a gate from a comment mentioning one.
    for (const [url, payload] of [
      ['/app/assistant/permissions/capability/quote/promote', undefined],
      ['/app/assistant/permissions/capability/quote/revoke', undefined],
      ['/app/business/activate', 'confirm=yes'],
      ['/app/business/deactivate', 'confirm=yes'],
      ['/app/business/prices', 'floor=0.30&maxDiscountPct=10&askAbovePct=7'],
      ['/app/settings/people', 'name=Someone%20Else'],
      [`/app/settings/people/${randomUUID()}/remove`, undefined],
      [`/app/settings/people/${randomUUID()}/name`, 'name=Someone'],
      ['/app/channels/outreach', 'channel=whatsapp&enabled=true'],
      ['/app/channels/domain', 'domain=example.com&selector=s1'],
      ['/app/channels/domain/check', undefined],
      ['/app/channels/whatsapp/connect', undefined],
      ['/app/settings/terms', 'payment=T%2FT&incoterm=FOB'],
      // Phase 4 — going live and money: every route is walked in
      // phase4-permissions.test.ts; one of each kind here keeps this list whole.
      ['/app/onboarding/attest', 'which=owner_ready'],
      ['/app/business/allowlist/add', 'phone=%2B971500009999&label=test'],
      ['/app/channels/whatsapp/disconnect', undefined],
      ['/app/settings/rate', 'rate=7.1'],
      // CC-02a — recording a buyer's request to be deleted is the owner's.
      [`/app/conversations/${randomUUID()}/deletion`, 'note=asked%20on%20WhatsApp'],
    ] as const) {
      const res = await post(staffCookie, url, payload);
      expect(res.statusCode, url).toBe(302);
      expect(flashSaid(res, SECRET), url).toContain('Only the owner');
    }
    // G9a — and the PAGES behind the two most sensitive forms: her floor, and
    // the form that hands someone a way in.
    for (const url of ['/app/settings/people', '/app/assistant/prices']) {
      const res = await app.inject({ method: 'GET', url: settingsHref(url), headers: { cookie: staffCookie } });
      expect(res.statusCode, url).toBe(302);
      expect(flashSaid(res, SECRET), url).toContain('Only the owner');
    }
    const oldPrices = await app.inject({ method: 'GET', url: '/app/business/prices', headers: { cookie: staffCookie } });
    expect(oldPrices.statusCode).toBe(302);
    expect(oldPrices.headers['location']).toBe('/app/assistant/prices');
    // and nothing happened: no second person, no price rule
    expect(await tx((t) => sql<{ n: number }>`
      select count(*)::int as n from people where business_id = ${BIZ} and archived_at is null
    `.execute(t).then((r) => r.rows[0]!.n))).toBe(2);
  });

  it('staff are not SHOWN the controls that would only refuse them', async () => {
    const get = async (cookie: string, url: string) =>
      (await app.inject({ method: 'GET', url: settingsHref(url), headers: { cookie } })).body;
    // Phase 9 — a screen per channel: writing first on WhatsApp's and e-mail's, the sending domain on e-mail's.
    const both = async (cookie: string) => (await get(cookie, '/app/settings/channels/whatsapp')) + (await get(cookie, '/app/settings/channels/email'));
    const owner = { factory: (await get(ownerCookie, '/app/settings/business'))+(await get(ownerCookie, '/app/assistant/go-live')), channels: await both(ownerCookie) };
    const staff = {
      factory: (await get(staffCookie, '/app/settings/business')) + (await get(staffCookie, '/app/assistant/go-live')),
      employee: await get(staffCookie, '/app/assistant/permissions'),
      channels: await both(staffCookie),
    };
    // The owner's pages carry them, so their absence below is the viewer, not the data.
    expect(owner.factory).toContain('href="/app/assistant/prices"');
    expect(owner.channels).toContain('action="/app/channels/outreach"');
    // Rule 104 — the sending domain is a field of the E-mail page's one Save.
    expect(owner.channels).toContain('action="/app/settings/channels/email"');

    expect(staff.factory).not.toContain('href="/app/business/prices"');
    expect(staff.factory).not.toContain('href="/app/assistant/prices"');
    expect(staff.factory).not.toMatch(/action="\/app\/business\/(activate|deactivate)"/);
    expect(staff.employee).not.toContain('/app/assistant/permissions/capability/');
    expect(staff.channels).not.toContain('action="/app/channels/outreach"');
    expect(staff.channels).not.toContain('action="/app/settings/channels/email"');
    expect(staff.channels).not.toContain('action="/app/channels/domain"');
    expect(staff.channels).not.toContain('action="/app/channels/whatsapp/connect"');
    // Where a control was, the reason is said instead. (A factory not yet
    // ready to go live has no switch to replace, so My factory is not listed.)
    for (const html of [staff.employee, staff.channels]) expect(html).toContain('The owner decides this.');
  });

  it('and MAY DO THE JOB — reply, hand back, teach, record an order: none of it is refused', async () => {
    for (const [url, payload] of [
      [`/app/inbox/${convId}/reply`, 'text=Thanks%2C%20checking%20now'],
      [`/app/inbox/${convId}/resume`, undefined],
      ['/app/knowledge/teach', 'kind=faq&label=Colours&content=Red%20and%20blue'],
      [`/app/orders/${randomUUID()}/update`, 'state=shipped'],
    ] as const) {
      const res = await post(staffCookie, url, payload);
      expect(res.statusCode, url).toBeLessThan(500);
      expect(flashSaid(res, SECRET), url).not.toContain('Only the owner');
    }
  });

  it('AND MAY DO THE JOB — takeover names WHICH human', async () => {
    const res = await post(staffCookie, `/app/inbox/${convId}/takeover`);
    expect(res.statusCode).toBe(302);

    const held = await tx((t) => sql<{ assigned_to: string | null }>`
      select assigned_to from conversations where id = ${convId}
    `.execute(t).then((r) => r.rows[0]!.assigned_to));
    expect(held).toBe(staffId);

    // The ownership model is unchanged: a person id still means a human holds
    // it, and the AI is still silent.
    const { ownershipOf, aiMaySpeak } = await import('../../src/core/conversation/ownership.js');
    expect(ownershipOf(held)).toBe('OWNER_CONTROLLED');
    expect(aiMaySpeak(ownershipOf(held))).toBe(false);
  });

  it('and Buyers says who is holding it', async () => {
    const res = await app.inject({ method: 'GET', url: '/app/inbox?filter=all', headers: { cookie: ownerCookie } });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('Xiao Chen');
  });

  it('G9b · the last action is NAMED — a colleague by name, the reader as "you", never an id', async () => {
    const owner = (await app.inject({ method: 'GET', url: `/app/inbox/${convId}`, headers: { cookie: ownerCookie } })).body;
    const staff = (await app.inject({ method: 'GET', url: `/app/inbox/${convId}`, headers: { cookie: staffCookie } })).body;
    expect(owner).toContain('Taken over by Xiao Chen');
    expect(staff).toContain('Taken over by you');
    // The internal holder ID validates unsent suggestion insertion; the visible action names the person.
    expect(owner).toContain(`data-copilot-holder="${staffId}"`);
    expect(owner.replace(/<[^>]*>/g, '')).not.toContain(staffId);
  });

  it('G9b · APPROVALS WORK FOR PEOPLE — the owner’s and a sales assistant’s, each named in the record', async () => {
    // `drafts.decided_by` is a foreign key to the legacy `agents` table. The
    // old guard passed any UUID through, so the first approval by someone
    // with a `people` row — the owner included — would have failed it.
    const ownerId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and is_owner limit 1
    `.execute(t).then((r) => r.rows[0]!.id));
    for (const [cookie, who] of [[ownerCookie, ownerId], [staffCookie, staffId]] as const) {
      const { conv, draft } = await tx(async (t) => {
        const client = (await sql<{ id: string }>`
          insert into clients (business_id, phone, display_name)
          values (${BIZ}, ${`+8614${randomUUID().slice(0, 8)}`}, 'Omar') returning id::text as id`.execute(t)).rows[0]!.id;
        const c = (await sql<{ id: string }>`
          insert into conversations (business_id, client_id, channel, phase)
          values (${BIZ}, ${client}::uuid, 'whatsapp', 'clarification') returning id::text as id`.execute(t)).rows[0]!.id;
        const d = (await sql<{ id: string }>`
          insert into drafts (business_id, conversation_id, capability, draft_text, turn_message_id, status)
          values (${BIZ}, ${c}::uuid, 'qualify', 'Which size do you need?', null, 'pending')
          returning id::text as id`.execute(t)).rows[0]!.id;
        return { conv: c, draft: d };
      });
      const res = await post(cookie, `/app/inbox/${conv}/act`, `draftId=${draft}&command=${encodeURIComponent('发送')}`);
      expect(res.statusCode).toBe(302);
      const row = await tx((t) => sql<{ status: string; decided_by: string | null; actor: string | null }>`
        select d.status, d.decided_by::text as decided_by,
               (select e.payload->>'actor' from conversation_events e
                 where e.conversation_id = d.conversation_id and e.type = 'draft_resolved') as actor
          from drafts d where d.id = ${draft}::uuid`.execute(t).then((r) => r.rows[0]!));
      expect(row).toEqual({ status: 'approved', decided_by: null, actor: who });
    }
  });

  it('G9b · every older write site names the person — not the word "owner"', async () => {
    const res = await post(staffCookie, `/app/orders/${randomUUID()}/update`, 'state=shipped');
    expect(res.statusCode).toBe(302);
    // An allowlist entry names its person too. Phase 4 made it the owner's to
    // add, so it is hers that is named — her id, never the word "owner".
    const ownerId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and is_owner limit 1
    `.execute(t).then((r) => r.rows[0]!.id));
    await post(ownerCookie, '/app/business/allowlist/add', 'phone=%2B971500009999&label=test');
    const added = await tx((t) => sql<{ added_by: string | null }>`
      select added_by from pilot_allowlist where business_id = ${BIZ} order by added_at desc limit 1
    `.execute(t).then((r) => r.rows[0]?.added_by ?? null));
    expect(added).toBe(ownerId);
  });

  let g12Conv = '';

  it('G12 · THE OWNER HANDS IT TO A COLLEAGUE — it lands on their list, with the hand-off in its history', async () => {
    g12Conv = await tx(async (t) => {
      const client = (await sql<{ id: string }>`
        insert into clients (business_id, phone, display_name)
        values (${BIZ}, ${`+8615${RUN}`}, 'Farid') returning id::text as id`.execute(t)).rows[0]!.id;
      return (await sql<{ id: string }>`
        insert into conversations (business_id, client_id, channel, phase)
        values (${BIZ}, ${client}::uuid, 'whatsapp', 'warm_intake') returning id::text as id
      `.execute(t)).rows[0]!.id;
    });
    // She takes a conversation she cannot answer, then passes it to Xiao Chen.
    expect((await post(ownerCookie, `/app/inbox/${g12Conv}/takeover`)).statusCode).toBe(302);
    const res = await post(ownerCookie, `/app/inbox/${g12Conv}/handto`, `personId=${staffId}`);
    expect(res.statusCode).toBe(302);
    expect(flashSaid(res, SECRET)).toContain('Handed to Xiao Chen');

    // The column names WHICH human, and the ownership model is unchanged.
    const held = await tx((t) => sql<{ assigned_to: string | null }>`
      select assigned_to from conversations where id = ${g12Conv}`.execute(t).then((r) => r.rows[0]!.assigned_to));
    expect(held).toBe(staffId);
    const { ownershipOf, aiMaySpeak } = await import('../../src/core/conversation/ownership.js');
    expect(aiMaySpeak(ownershipOf(held))).toBe(false);

    // It is on HIS list — the only way a staff member learns of it: no phone.
    // Jury fix C9 (DESK-4): with two people here, "Mine" is a view again, and it holds this one.
    // A conversation he holds is on HIS "Needs you" too (V1-163).
    const onMine = await app.inject({ method: 'GET', url: '/app/inbox?filter=mine', headers: { cookie: staffCookie } });
    expect(onMine.statusCode).toBe(200);
    expect(onMine.body).toContain('Farid');
    const mine = await app.inject({ method: 'GET', url: '/app/inbox?filter=pending', headers: { cookie: staffCookie } });
    expect(mine.statusCode).toBe(200);
    expect(mine.body).toContain('Farid');
    // And not on hers.
    const hers = await app.inject({ method: 'GET', url: '/app/inbox?filter=pending', headers: { cookie: ownerCookie } });
    expect(hers.body).not.toContain('Farid');

    // The conversation says who has it, and what happened last.
    const page = await app.inject({ method: 'GET', url: `/app/inbox/${g12Conv}`, headers: { cookie: ownerCookie } });
    expect(page.body).toContain('Held by Xiao Chen');
    expect(page.body).toContain('Handed to Xiao Chen');
    const his = await app.inject({ method: 'GET', url: `/app/inbox/${g12Conv}`, headers: { cookie: staffCookie } });
    expect(his.body).toContain('handling this');          // to him, it is his
  });

  it('G12 · nobody who does not work here can be handed one', async () => {
    const res = await post(ownerCookie, `/app/inbox/${g12Conv}/handto`, `personId=${randomUUID()}`);
    expect(flashSaid(res, SECRET)).toContain('Nobody by that name');
    const held = await tx((t) => sql<{ assigned_to: string | null }>`
      select assigned_to from conversations where id = ${g12Conv}`.execute(t).then((r) => r.rows[0]!.assigned_to));
    expect(held).toBe(staffId);                            // unchanged
  });

  it('G12 · a sales assistant may hand it back — passing work is the job', async () => {
    const ownerId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and is_owner limit 1
    `.execute(t).then((r) => r.rows[0]!.id));
    const res = await post(staffCookie, `/app/inbox/${g12Conv}/handto`, `personId=${ownerId}`);
    expect(res.statusCode).toBe(302);
    expect(decodeURIComponent(String(res.headers['location']))).not.toContain('Only the owner');
    expect(await tx((t) => sql<{ assigned_to: string | null }>`
      select assigned_to from conversations where id = ${g12Conv}`.execute(t).then((r) => r.rows[0]!.assigned_to))).toBe(ownerId);
  });

  it('REMOVING archives — the conversation they held still names them', async () => {
    expect((await post(ownerCookie, `/app/settings/people/${staffId}/remove`)).statusCode).toBe(302);

    const row = await tx((t) => sql<{ archived_at: Date | null }>`
      select archived_at from people where id = ${staffId}::uuid
    `.execute(t).then((r) => r.rows[0]!));
    expect(row.archived_at).not.toBeNull();

    // assigned_to is untouched: the record of who held it is not rewritten.
    expect(await tx((t) => sql<{ assigned_to: string | null }>`
      select assigned_to from conversations where id = ${convId}
    `.execute(t).then((r) => r.rows[0]!.assigned_to))).toBe(staffId);

    // and their e-mail and password no longer open the door
    expect((await signInWithEmail(STAFF_EMAIL, STAFF_PASSWORD)).status).not.toBe(302);
  });

  it('UI-PASS 5 · an owner called by the business\'s name is asked for their own — and it saves', async () => {
    const ownerId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and is_owner limit 1`.execute(t).then((r) => r.rows[0]!.id));
    const nameOf = () => tx((t) => sql<{ name: string }>`select name from people where id = ${ownerId}::uuid`
      .execute(t).then((r) => r.rows[0]!.name));
    const before = await nameOf();
    await tx((t) => sql`update people set name = (select name from businesses where id = ${BIZ}::uuid) where id = ${ownerId}::uuid`.execute(t));
    const asked = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: ownerCookie } });
    // Rule 104 — asked as a field of the page's one Save.
    expect(asked.body).toContain(`name="name_${ownerId}"`);
    expect(asked.body).toContain('action="/app/settings/team" class="set-form" data-save id="team-save"');
    // an empty name changes nothing and says why
    const empty = await post(ownerCookie, `/app/settings/people/${ownerId}/name`, 'name=%20');
    expect(flashSaid(empty, SECRET)).toContain('Type their name first');
    const saved = await post(ownerCookie, `/app/settings/people/${ownerId}/name`, 'name=Mrs%20Wang');
    expect(saved.statusCode).toBe(302);
    expect(flashSaid(saved, SECRET)).toContain('Mrs Wang');
    expect(await nameOf()).toBe('Mrs Wang');
    const after = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: ownerCookie } });
    expect(after.body).not.toContain(`/people/${ownerId}/name"`);   // (the Settings menu has its own ".../assistant/name")
    expect(after.body).not.toContain(`name="name_${ownerId}"`);
    // …and the page's own Save keeps the same rule: a name saves, and a person of another business is not reachable.
    await tx((t) => sql`update people set name = (select name from businesses where id = ${BIZ}::uuid) where id = ${ownerId}::uuid`.execute(t));
    const own = await post(ownerCookie, '/app/settings/team', `name_${ownerId}=Mrs%20Wang`);
    expect(own.statusCode).toBe(302);
    expect(await nameOf()).toBe('Mrs Wang');
    const other = randomUUID();
    expect(flashSaid(await post(ownerCookie, '/app/settings/team', `name_${other}=Nobody`), SECRET)).toContain('Not saved');
    // a person of another business is not reachable: nothing saves
    const stranger = await post(ownerCookie, `/app/settings/people/${randomUUID()}/name`, 'name=Nobody');
    expect(flashSaid(stranger, SECRET)).toContain('did not save');
    await tx((t) => sql`update people set name = ${before} where id = ${ownerId}::uuid`.execute(t));
  });

  it('UI-PASS 10 · the door is the e-mail; the access code keeps a card of its own, no longer linked (J2)', async () => {
    const door = await app.inject({ method: 'GET', url: '/login' });
    expect(door.body).toContain('name="email"');
    expect(door.body).not.toContain('name="code"');
    expect(door.body).not.toContain('href="/login?with=code"');
    const code = await app.inject({ method: 'GET', url: '/login?with=code' });
    expect(code.body).toContain('name="code"');
    expect(code.body).not.toContain('name="email"');
  });

  it('THE OWNER CANNOT BE REMOVED — a business with nobody who can grant is broken', async () => {
    const ownerId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and is_owner limit 1
    `.execute(t).then((r) => r.rows[0]!.id));
    await post(ownerCookie, `/app/settings/people/${ownerId}/remove`);
    expect(await tx((t) => sql<{ archived_at: Date | null }>`
      select archived_at from people where id = ${ownerId}::uuid
    `.execute(t).then((r) => r.rows[0]!.archived_at))).toBeNull();
  });

  it('HER ROW IS CREATED ON FIRST LOGIN — a business made after the migration has one', async () => {
    // The backfill covers businesses that existed when it ran. This one did
    // not, and the owner would otherwise have shown as a generic word on the
    // page that names who holds what.
    const owner = await tx((t) => sql<{ name: string }>`
      select name from people where business_id = ${BIZ} and is_owner and archived_at is null
    `.execute(t).then((r) => r.rows));
    expect(owner).toHaveLength(1);
    expect(owner[0]!.name).toBe('People Test Factory');
  });

  it('A4 · THE TEAM PAGE SAYS WHO IS HERE NOW — read off what people do, since no session store exists to ask', async () => {
    // The owner has been clicking through this whole file; the check wrote it down.
    const seen = await tx((t) => sql<{ name: string; last_seen_at: Date | null; is_owner: boolean }>`
      select name, last_seen_at, is_owner from people where business_id = ${BIZ} and archived_at is null order by is_owner desc
    `.execute(t).then((r) => r.rows));
    const owner = seen.find((p) => p.is_owner)!;
    expect(owner.last_seen_at).not.toBeNull();
    expect(Date.now() - owner.last_seen_at!.getTime()).toBeLessThan(5 * 60_000);

    const page = await app.inject({ method: 'GET', url: '/app/settings/team', headers: { cookie: ownerCookie } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain('Online now');
    expect(page.body).toContain('Signs in with an access code');
    // the text audit (2026-11-26): the count is said when there is more than one person to count
    if (seen.length > 1) expect(page.body).toMatch(/\d+ (person|people) here, \d+ online now\./);
    else expect(page.body).not.toMatch(/\d+ (person|people) here, \d+ online now\./);
  });

  it('S1 · REMOVING SOMEONE SIGNS THEM OUT NOW — the cookie they hold stops opening anything', async () => {
    // A colleague of her own, so the people the earlier tests rely on stay.
    const temp = await inviteTeammate(app, ownerCookie, 'Temp Hire');
    expect(temp.status).toBe(302);
    expect((await app.inject({ method: 'GET', url: '/app', headers: { cookie: temp.cookie } })).statusCode).toBe(200);

    const tempId = await tx((t) => sql<{ id: string }>`
      select id::text as id from people where business_id = ${BIZ} and name = 'Temp Hire' and archived_at is null
    `.execute(t).then((r) => r.rows[0]!.id));
    expect((await post(ownerCookie, `/app/settings/people/${tempId}/remove`, '')).statusCode).toBe(302);

    // The very next request, with the SAME cookie — not "within a minute".
    for (const url of ['/app', '/app/inbox', `/app/inbox/${convId}`]) {
      const r = await app.inject({ method: 'GET', url: settingsHref(url), headers: { cookie: temp.cookie } });
      expect([r.statusCode, r.headers['location']], url).toEqual([302, '/login']);
    }
    const out = await app.inject({ method: 'GET', url: '/app', headers: { cookie: temp.cookie } });
    expect(String(out.headers['set-cookie'] ?? ''), 'and the cookie is taken back').toMatch(/Max-Age=0/);
    const tried = await post(temp.cookie, `/app/inbox/${convId}/reply`, 'text=still%20here');
    expect([tried.statusCode, tried.headers['location']], 'nor can it write').toEqual([302, '/login']);
    expect((await signInWithEmail(temp.email, temp.password)).status, 'and the password no longer opens the door').not.toBe(302);

    // Everyone else is untouched.
    expect((await app.inject({ method: 'GET', url: '/app', headers: { cookie: ownerCookie } })).statusCode).toBe(200);
    // …and the colleague an earlier test in this file removed is out as well.
    // Before S1 that cookie went on opening the workspace for a week.
    const earlier = await app.inject({ method: 'GET', url: '/app', headers: { cookie: staffCookie } });
    expect([earlier.statusCode, earlier.headers['location']]).toEqual([302, '/login']);
  });

  it('and HER login never depended on any of it', async () => {
    // Her code is the environment's. This is the guarantee that a people table
    // cannot lock the owner out of her own business.
    expect((await login(CODE)).status).toBe(302);
  });
});
