import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import Fastify from 'fastify';
import pg from 'pg';
import type { AdvisorModel } from '../../src/llm/ports.js';
import type { Db } from '../../src/db/client.js';
import { noteCall, metered } from '../../src/llm/meter.js';
import { t } from '../../src/api/web/say.js';
import { esc } from '../../src/api/web/layout.js';

/**
 * Jury fix B11 (0262) — what a customer costs, through the real app and the real database:
 *   · a Copilot question's paid calls land on the ledger AND in `usage_calls`, by kind and engine, in the same write;
 *   · a Practice copy's turns (the analyser and the writer, noted as their adapters note them) and the customer they
 *     answered make the page's number: a cost a customer, for that copy and for the installation;
 *   · another workspace never reads this workspace's split calls (row security), and the month is a UTC month.
 */

const DATABASE_URL = process.env['DATABASE_URL'];
const MIGRATE_URL = process.env['MIGRATE_DATABASE_URL'];
const d = DATABASE_URL && MIGRATE_URL ? describe : describe.skip;
const RUN = randomUUID().slice(0, 8);
const BIZ = randomUUID();
const COPY = randomUUID();
const CODE = `cost-report-${RUN}`;
const SECRET = 'a-cost-report-session-secret-of-some-length';
const FORM = { 'content-type': 'application/x-www-form-urlencoded' };

d('B11 · what a customer costs (requires DATABASE_URL + MIGRATE_DATABASE_URL)', () => {
  let db: Db;
  let admin: pg.Client;
  let app: import('fastify').FastifyInstance;
  let owner = '';
  // The scripted Copilot notes its calls exactly as the real adapter does (src/llm/anthropic.ts).
  const model: AdvisorModel = {
    recognise: async () => {
      const usage = { inputTokens: 700, outputTokens: 40 };
      noteCall('copilot', 'gpt-6-luna', usage);
      return { pick: { id: 'A1', period: null, customer: null, product: null, reference: null }, usage };
    },
    phrase: async ({ facts }) => {
      const usage = { inputTokens: 300, outputTokens: 60 };
      noteCall('copilot', 'gpt-6-luna', usage);
      return { text: facts.join(' '), usage };
    },
  };
  const split = async (biz: string) => (await admin.query(
    `select kind, model, sum(calls)::int as calls, sum(input_tokens)::int as i, sum(output_tokens)::int as o
       from usage_calls where business_id = $1 group by kind, model order by kind`, [biz])).rows;

  beforeAll(async () => {
    admin = new pg.Client({ connectionString: MIGRATE_URL }); await admin.connect();
    await admin.query(`insert into businesses (id, name, owner_locale) values ($1, $2, 'en')`, [BIZ, `Cost Report ${RUN}`]);
    await admin.query(`insert into businesses (id, name, owner_locale, practice_of) values ($1, $2, 'en', $3)`, [COPY, `Cost Report ${RUN}`, BIZ]);
    const { createDb, createReadOnlyDb } = await import('../../src/db/client.js');
    const { registerWebApp } = await import('../../src/api/web/app.js');
    db = createDb(DATABASE_URL!);
    app = Fastify({ logger: false });
    registerWebApp(app, {
      db, businessId: BIZ, accessCode: CODE, sessionSecret: SECRET, employeeName: 'Lily', avatar: '👩‍💼', provider: 'disabled',
      secureCookie: false, messagingEnabled: false, kickOutbound: async () => {}, kickDrive: async () => {},
      advisorDb: createReadOnlyDb(DATABASE_URL!), advisorModel: model, advisorProvider: { name: 'OpenAI', model: 'scripted' },
    } as unknown as Parameters<typeof registerWebApp>[1]);
    await app.ready();
    const r = await app.inject({ method: 'POST', url: '/login', payload: `code=${encodeURIComponent(CODE)}`, headers: FORM });
    owner = String(r.headers['set-cookie'] ?? '').split(';')[0] ?? '';
    expect(owner).not.toBe('');
  }, 90_000);
  afterAll(async () => { await app?.close(); await db?.destroy(); await admin?.end(); });

  it('a Copilot question: its calls are on the ledger and split by kind and engine, in the same write', async () => {
    const r = await app.inject({ method: 'POST', url: '/app/advisor', headers: { cookie: owner, ...FORM }, payload: new URLSearchParams({ q: 'How many customers do I have?' }).toString() });
    expect(r.statusCode).toBe(200);
    const ledger = (await admin.query(`select coalesce(sum(llm_calls), 0)::int as calls from usage_ledger where business_id = $1`, [BIZ])).rows[0].calls as number;
    const rows = await split(BIZ);
    expect(ledger).toBeGreaterThan(0);
    expect(rows.map((x) => [x.kind, x.model])).toEqual([['copilot', 'gpt-6-luna']]);
    // Every call on the ledger is split: nothing is left "not split".
    expect(rows[0]!.calls).toBe(ledger);
  });

  it('Practice traffic makes the number: a cost a customer answered, for the copy and the installation', async () => {
    const { recordSpendAlone } = await import('../../src/db/usage.js');
    // One Practice turn, as the worker records it: the analyser's and the writer's calls noted, then the spend.
    await metered(async () => {
      noteCall('analyser', 'gpt-6-luna', { inputTokens: 2_000_000, outputTokens: 0, cachedInputTokens: 1_000_000 });
      noteCall('writer', 'gpt-6-luna', { inputTokens: 1_000_000, outputTokens: 200_000 });
      await recordSpendAlone(db, COPY, { llmCalls: 2, inputTokens: 3_000_000, outputTokens: 200_000, cachedInputTokens: 1_000_000 }, { turn: true });
    });
    // The customer it answered, in Practice.
    const client = (await admin.query(`insert into clients (business_id, display_name, phone) values ($1, 'Practice customer', $2) returning id::text as id`,
      [COPY, `+3361${Math.floor(Math.random() * 1e7)}`])).rows[0].id as string;
    const conv = (await admin.query(`insert into conversations (business_id, client_id, channel) values ($1, $2, 'whatsapp') returning id::text as id`, [COPY, client])).rows[0].id as string;
    await admin.query(`insert into outbound_messages (business_id, conversation_id, seq, body, status, origin, sent_at)
      values ($1, $2, 1, 'Happy to help.', 'sent', 'employee', now())`, [COPY, conv]);

    expect(await split(COPY)).toEqual([
      { kind: 'analyser', model: 'gpt-6-luna', calls: 1, i: 2_000_000, o: 0 },
      { kind: 'writer', model: 'gpt-6-luna', calls: 1, i: 1_000_000, o: 200_000 },
    ]);
    const { loadCostReport } = await import('../../src/db/costReport.js');
    const month = `${new Date().toISOString().slice(0, 7)}-01`;
    const report = await loadCostReport(db, month);
    const copy = report.workspaces.find((w) => w.businessId === COPY)!;
    // analyser 1M × 0.1 + 1M × 0.01 = 0.11; writer 1M × 0.1 + 0.2M × 0.5 = 0.2: 0.31 for one customer.
    expect(copy).toMatchObject({ practice: true, customersAnswered: 1, notSplit: 0, unpriced: 0 });
    expect(copy.cost.amount).toBe('0.31');
    expect(copy.perCustomer?.amount).toBe('0.31');

    const page = await app.inject({ method: 'GET', url: '/app/settings/channels/costs', headers: { cookie: owner } });
    expect(page.statusCode).toBe(200);
    expect(page.body).toContain(esc(t('en', 'b11.title')));
    expect(page.body).toContain(esc(t('en', 'b11.kind.writer')));
    expect(page.body).toContain(esc(t('en', 'b11.practice')));
    expect(page.body).toContain('$0.31');
    // The door is in the technical details.
    const channels = await app.inject({ method: 'GET', url: '/app/settings/channels?open=technical', headers: { cookie: owner } });
    expect(channels.body).toContain('href="/app/settings/channels/costs"');
  });

  it('a month that is not a month goes back to this one; another workspace reads none of these rows', async () => {
    const bad = await app.inject({ method: 'GET', url: "/app/settings/channels/costs?month=2026-13", headers: { cookie: owner } });
    expect(bad.statusCode).toBe(302);
    expect(bad.headers.location).toBe('/app/settings/channels/costs');
    const { withTenantTx } = await import('../../src/db/client.js');
    const { parseBusinessId } = await import('../../src/core/types/ids.js');
    const { sql } = await import('kysely');
    const other = parseBusinessId(COPY); if (!other.ok) throw new Error('fixture');
    const seen = await withTenantTx(db, other.value, (tx) => sql<{ n: number }>`select count(*)::int as n from usage_calls where business_id = ${BIZ}::uuid`.execute(tx));
    expect(seen.rows[0]!.n).toBe(0);
  });
});
