#!/usr/bin/env node
/**
 * Make the usability workspace ready, then check the script's own list line by line
 * (docs/operations/USABILITY-SCRIPT.md, "Before the session").
 *
 *   bash .claude/skills/run-nomi/smoke.sh                              # local instance (the beauty demo)
 *   MIGRATE_DATABASE_URL=postgresql://postgres@127.0.0.1:55440/nomi \
 *     node tools/seed-usability.mjs                                    # --factory: the old export-factory workspace
 *
 * The beauty brand (jury fix L3, 2026-12-01): Verbena Beauty, src/demo/beauty.ts — a catalogue with photos, sixty-eight
 * customers on Instagram and WhatsApp, a draft waiting, a complaint waiting for a person, a teammate. Then five
 * invitation codes for the sessions' sign-up task, made once and listed every time (an unused one stays unused).
 *
 * The codes are printed here and nowhere else: they live in this machine's database. Never paste them into the
 * repository, an issue or a doc (the repository is public).
 *
 * Idempotent: every write is guarded, so running it twice changes nothing. Exit 0 only when every line of the list
 * holds — "seeded" is not "ready".
 *
 * SQL and checks come from src/demo/*.ts (rendered via tsx so the fixture and the database can never drift apart).
 * Needs the MIGRATE role: invitations are made with admin access only, and RLS refuses the app role another
 * tenant's rows.
 *
 * LOCAL ONLY BY INTENT. It writes sixty-eight conversations into a demo business; the tool refuses a host that is not
 * this machine rather than trusting that.
 */
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { toolClient } from './lib/db.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.MIGRATE_DATABASE_URL ?? process.env.DATABASE_URL;
if (!url) {
  console.error('MIGRATE_DATABASE_URL or DATABASE_URL is required');
  process.exit(1);
}
const host = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
  console.error(`refusing: this seeds a test workspace and runs against local Postgres only (host is '${host || '?'}')`);
  process.exit(2);
}

const factory = process.argv.includes('--factory');
/** The sessions' invitations: how many, what their note says (never shown to anyone), how long each holds. */
const INVITES = 5;
const INVITE_NOTE = 'Usability session';
const INVITE_DAYS = 30;
const base = (process.env.PUBLIC_BASE_URL ?? '').trim().replace(/\/+$/, '') || `http://127.0.0.1:${process.env.PORT || 8787}`;

const tsx = (code) => execFileSync('npx', ['-y', 'tsx', '-e', code],
  { encoding: 'utf8', cwd: root, env: { ...process.env, DEMO_NAMESPACE: process.env.DEMO_NAMESPACE ?? '' }, maxBuffer: 64 * 1024 * 1024 });

const rendered = JSON.parse(factory ? tsx(`
  import { usabilitySeedSql, usabilityChecks, usabilityBusinessId } from '${root}/src/demo/usability.ts';
  const ns = process.env.DEMO_NAMESPACE || undefined;
  console.log(JSON.stringify({ sql: [usabilitySeedSql(ns)], checks: usabilityChecks(ns), business: usabilityBusinessId(ns) }));
`) : tsx(`
  import { readFileSync, readdirSync } from 'node:fs';
  import { beautySeedSql, beautyPhotoSql, beautyChecks, beautyBusinessId } from '${root}/src/demo/beauty.ts';
  const ns = process.env.DEMO_NAMESPACE || undefined;
  const dir = ${JSON.stringify(join(root, 'src', 'demo', 'photos'))};
  const files = new Map(readdirSync(dir).filter((f) => f.endsWith('.jpg')).map((f) => [f, readFileSync(dir + '/' + f)]));
  console.log(JSON.stringify({ sql: [beautySeedSql(ns), beautyPhotoSql(files, ns)], checks: beautyChecks(ns), business: beautyBusinessId(ns) }));
`));

const client = toolClient(url, { replyTimeoutMs: 60_000 });
await client.connect();
let failed = 0;
try {
  await client.query('begin');
  for (const text of rendered.sql) await client.query(text);
  // Five codes for task 1, made once: only as many as are missing among the unused, unexpired ones.
  if (!factory) {
    await client.query(
      `insert into signup_invites (note, expires_at)
       select $1 || ' ' || g, now() + ($2 || ' days')::interval
         from generate_series(1, greatest(0, $3 - (select count(*)::int from signup_invites
           where note like $1 || '%' and used_at is null and expires_at > now()))) g`,
      [INVITE_NOTE, String(INVITE_DAYS), INVITES]);
  }
  await client.query('commit');
  const n = (await client.query(
    `select (select count(*)::int from conversations where business_id = $1) as conversations,
            (select count(*)::int from clients where business_id = $1) as customers,
            (select count(*)::int from products where business_id = $1) as products,
            (select count(*)::int from drafts where business_id = $1 and status = 'pending') as drafts_waiting`,
    [rendered.business])).rows[0];
  console.log(`usability workspace ready on ${rendered.business}: ${JSON.stringify(n)}\n`);

  console.log('Before the session');
  for (const c of rendered.checks) {
    const ok = (await client.query(c.sql)).rows[0]?.ok === true;
    if (!ok) failed += 1;
    console.log(`  ${ok ? '✓' : '✗'} ${c.zh ? `${c.zh} · ` : ''}${c.en}`);
  }
  if (!factory) {
    const codes = (await client.query(
      `select id::text as id, expires_at from signup_invites
        where note like $1 || '%' and used_at is null and expires_at > now() order by created_at, id limit $2`,
      [INVITE_NOTE, INVITES])).rows;
    const ok = codes.length === INVITES;
    if (!ok) failed += 1;
    console.log(`  ${ok ? '✓' : '✗'} ${INVITES} unused invitation codes for task 1 (sign up)`);
    console.log('\nInvitation links for task 1 — one per person, each works once. Keep them off anything public:');
    for (const c of codes) console.log(`  ${base}/signup?invite=${c.id}   (until ${new Date(c.expires_at).toISOString().slice(0, 10)})`);
  }
  console.log(failed ? `\n${failed} line(s) do not hold — not ready.` : '\nReady.');
} catch (e) {
  try { await client.query('rollback'); } catch { /* the connection may already be gone */ }
  console.error('seed failed:', e.message);
  failed = 1;
} finally {
  await client.end();
}
process.exit(failed ? 1 : 0);
