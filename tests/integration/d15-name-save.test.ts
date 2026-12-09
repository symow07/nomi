import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import Fastify from 'fastify';
import { sql } from 'kysely';
import { randomUUID } from 'node:crypto';
import { flashSaid } from './tenant.js';

/**
 * Jury fix D15 (SELLER-28), as rule 154 left it (the owner, 2026-12-09: "it is always Nomi"): the Identity and tone
 * page names nobody, over Postgres and the owner's route:
 *
 *   - the page has no name box and nothing to confirm;
 *   - Save writes Nomi on any assistant, whatever name is posted (a row still called something else becomes Nomi);
 *   - the old confirm address is gone.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const d = DATABASE_URL ? describe : describe.skip;

const RUN = randomUUID().slice(0, 8);
const BIZ = `dd15f000-0000-4000-8000-${RUN}0001`;
const MAIN = `dd15f000-0000-4000-8000-${RUN}00a1`;
const OTHER = `dd15f000-0000-4000-8000-${RUN}00a2`;
const SECRET = 'a-test-session-secret-of-sufficient-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

type Db = import('../../src/db/client.js').Db;
type Tx = import('../../src/db/client.js').Tx;

d('Jury fix D15 · rule 154: Identity and tone names nobody (requires DATABASE_URL)', () => {
  let db: Db;
  let app: import('fastify').FastifyInstance;
  let cookie = '';

  const tx = async <R>(fn: (x: Tx) => Promise<R>): Promise<R> => {
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const b = parseBusinessId(BIZ); if (!b.ok) throw new Error('fixture');
    return withTenantTx(db, b.value, fn);
  };
  const post = (url: string, fields: Record<string, string>) =>
    app.inject({ method: 'POST', url, headers: { cookie, ...FORM }, payload: new URLSearchParams(fields).toString() });
  const namedAt = () => tx((x) => sql<{ at: Date | null }>`select assistant_named_at as at from onboarding_state where business_id = ${BIZ}`
    .execute(x).then((r) => r.rows[0]?.at ?? null));
  const nameOf = (id: string) => tx((x) => sql<{ name: string }>`select name from assistants where id = ${id}::uuid`.execute(x).then((r) => r.rows[0]!.name));
  const voice = { role: 'sales', tone: 'warm', length: 'normal', emoji: 'never', note: '' };

  beforeAll(async () => {
    const { createDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    await tx(async (x) => {
      await sql`insert into businesses (id, name, owner_locale) values (${BIZ}, 'Name Save', 'en') on conflict (id) do nothing`.execute(x);
      await sql`insert into assistants (id, business_id, name, role, is_default) values (${MAIN}, ${BIZ}, 'Nomi', 'sales', true)`.execute(x);
      await sql`insert into assistants (id, business_id, name, role, is_default) values (${OTHER}, ${BIZ}, 'Noor', 'sales', false)`.execute(x);
    });
    app = Fastify({ logger: false });
    const code = `d15-${RUN}`;
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: code, sessionSecret: SECRET,
      employeeName: 'Lily', avatar: '👩‍💼', secureCookie: false, factsTtlMs: 0,
      provider: 'disabled', messagingEnabled: true,
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    cookie = String((await app.inject({ method: 'POST', url: '/login', payload: `code=${code}`, headers: FORM }))
      .headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(cookie).not.toBe('');
  }, 60_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); });

  it('rule 154 — the page has no name box, no Confirm button and nothing to confirm', async () => {
    const html = (await app.inject({ method: 'GET', url: '/app/assistant/name', headers: { cookie } })).body;
    expect(html).not.toContain('action="/app/onboarding/assistant-name"');
    expect(html).not.toContain('name="confirm_name"');
    expect(html).not.toContain('name="name"');
    expect(html).not.toContain('Lily');
  });

  it('Save on another assistant confirms nothing, and it is Nomi', async () => {
    const r = await post(`/app/settings/people/assistants/${OTHER}`, { ...voice, name: 'Noor', confirm_name: '1' });
    expect(r.statusCode).toBe(302);
    expect(await namedAt()).toBeNull();
    expect(await nameOf(OTHER)).toBe('Nomi');
  });

  it('Save on the main assistant keeps Nomi whatever name is posted, and confirms nothing', async () => {
    for (const name of ['   ', 'Mona']) {
      const r = await post(`/app/settings/people/assistants/${MAIN}`, { ...voice, name, confirm_name: '1' });
      expect(r.statusCode).toBe(302);
      expect(flashSaid(r, SECRET)).toContain('Saved');
      expect(await nameOf(MAIN)).toBe('Nomi');
    }
    expect(await namedAt()).toBeNull();
    const old = await app.inject({ method: 'POST', url: '/app/onboarding/assistant-name', headers: { cookie, ...FORM }, payload: 'name=Mona' });
    expect(old.statusCode).toBe(404);
  });
});
