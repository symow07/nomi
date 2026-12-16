#!/usr/bin/env node
/**
 * Rule 204 — SHOWCASE WORKSPACES: two invented businesses using every part of Nomi, for showing the product (the
 * owner, 2026-12-16). Halden Studio, a London clothing brand, and a university's student and applicant office.
 *
 *   build  <halden|university> [--template <db>]     LOCAL ONLY. Makes a fresh local database `showcase_<name>`,
 *                                                     migrates it and fills the workspace. Point a local server at it
 *                                                     to look at every page.
 *   setup  <halden|university> [--app <url>]          LOCAL ONLY. With a local server on that build (OWNER_ACCESS_CODE
 *                                                     set): the steps an owner takes in the app, then the books.
 *   export <halden|university> --out <file.json>      LOCAL ONLY. Every row of the built workspace, as JSON.
 *   import --file <file.json> --into <business uuid> --confirm "<its current name>" [--yes]
 *                                                     Replaces that workspace's content with the export's, keeps its
 *                                                     sign-ins, owner, billing and operator records, and marks it a
 *                                                     showcase (sends go nowhere, no outside service is asked).
 *                                                     Without --yes: a dry run that counts and changes nothing.
 *   copilot --into <business uuid> --confirm "<name>" [--yes]
 *                                                     Writes the owner's Copilot history, sealed with this
 *                                                     installation's ADVISOR_KEY (it must be set), from the stored
 *                                                     answers of the questions Copilot knows.
 *
 * Connection: MIGRATE_DATABASE_URL (the admin role). Invented data only; nothing here sends anything.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { toolClient } from './lib/db.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const cmd = args[0];
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const has = (name) => args.includes(`--${name}`);
const die = (msg, code = 2) => { console.error(msg); process.exit(code); };

const SHOWCASES = {
  halden: { module: 'tools/showcase/halden.ts', business: '5d0e0000-0000-4000-8000-b00000000001', owner: '5d0e0000-0000-4000-8000-f00000000001' },
  university: { module: 'tools/showcase/university.ts', business: '2e5a0000-0000-4000-8000-b00000000001', owner: '2e5a0000-0000-4000-8000-f00000000001' },
};

const adminUrl = process.env.MIGRATE_DATABASE_URL;
if (!adminUrl) die('MIGRATE_DATABASE_URL is required');
const local = (u) => ['127.0.0.1', 'localhost', '::1'].includes(new URL(u).hostname);
const withDb = (u, db) => { const x = new URL(u); x.pathname = `/${db}`; return x.toString(); };
const appUrlOf = (u) => { const x = new URL(u); x.username = 'nomi_app'; x.password = ''; return x.toString(); };

/** Renders a showcase's SQL from its TypeScript module (tsx). */
function render(name) {
  const s = SHOWCASES[name] ?? die(`unknown showcase '${name}'`);
  const dir = `${root}/tools/site-demo-photos`;
  return execFileSync('npx', ['-y', 'tsx', '-e', `
    import { readdirSync, readFileSync } from 'node:fs';
    import { showcaseSql } from '${root}/${s.module}';
    const files = new Map(readdirSync('${dir}').filter((f) => f.endsWith('.jpg')).map((f) => [f, readFileSync('${dir}/' + f)]));
    // The showcases' own photos (tools/showcase/photos/<name>/…), keyed by their path under that folder.
    const own = '${root}/tools/showcase/photos';
    for (const f of readdirSync(own, { recursive: true })) if (String(f).endsWith('.jpg')) files.set(String(f), readFileSync(own + '/' + f));
    process.stdout.write(showcaseSql(files));
  `], { encoding: 'utf8', cwd: root, maxBuffer: 256 * 1024 * 1024 });
}

async function build(name) {
  const s = SHOWCASES[name] ?? die(`unknown showcase '${name}'`);
  if (!local(adminUrl)) die('refusing: build runs on a local database only');
  const dbName = `showcase_${name}`;
  const server = toolClient(withDb(adminUrl, 'postgres'), { replyTimeoutMs: 120_000 });
  await server.connect();
  await server.query(`drop database if exists ${dbName} with (force)`);
  // A cluster holds one migrated database well (0026 renames a role cluster-wide): --template names an empty,
  // migrated one to copy, and the migrations then only add what is newer.
  const template = flag('template');
  await server.query(`create database ${dbName}${template ? ` template ${template}` : ''}`);
  await server.end();
  const url = withDb(adminUrl, dbName);
  execFileSync('node', ['tools/migrate.mjs'], { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, MIGRATE_DATABASE_URL: url } });
  const sql = render(name);
  const c = toolClient(url, { replyTimeoutMs: 300_000 });
  await c.connect();
  try {
    await c.query('begin');
    await c.query(sql);
    await c.query(`update businesses set showcase = true where id = $1`, [s.business]);   // rule 204, as the import marks it
    await c.query('commit');
  } catch (e) {
    await c.query('rollback').catch(() => undefined);
    die(`build failed: ${e.message}${e.where ? `\n  at ${e.where}` : ''}`, 1);
  } finally { await c.end(); }
  console.log(`built ${name} in ${dbName}: start a local server on it with PILOT_BUSINESS_ID=${s.business}, then run setup`);
}

/** The part an owner does in the app, against the local build and a local server signed in with the access code. */
async function setupLocal(name) {
  const s = SHOWCASES[name] ?? die(`unknown showcase '${name}'`);
  if (!local(adminUrl)) die('refusing: setup runs on a local build only');
  const url = withDb(adminUrl, `showcase_${name}`);
  const mod = await import(join(root, 'tools/showcase', `${name}-setup.mjs`));
  await mod.setup({ base: flag('app') ?? 'http://127.0.0.1:8787', code: process.env.OWNER_ACCESS_CODE ?? die('OWNER_ACCESS_CODE (the local server\'s) is required'),
    adminUrl: url, appUrl: appUrlOf(url), business: s.business, owner: s.owner, root });
  console.log(`set up ${name}`);
}

/** Tables a showcase never brings or takes: sign-ins, billing, the operator's and the platform's own records. */
const KEEP = new Set(['logins', 'login_codes', 'login_setups', 'deletion_requests', 'push_subscriptions', 'model_keys', 'signup_risk',
  'subscriptions', 'tenant_budgets', 'usage_calls', 'usage_ledger', 'workspace_billing', 'workspace_suspensions', 'ops_flags',
  'pgboss.job', 'signup_invites (unlinked, not deleted)', 'businesses', 'app_errors', 'stripe_events', 'stripe_event_inbox',
  'stripe_connections', 'stripe_oauth_states', 'allowance_alerts', 'deletion_chases', 'retention_notices', 'connection_approvals',
  'advisor_threads', 'advisor_turns', 'advisor_turn_subjects', 'advisor_consents', 'erasure_ledger', 'shadow.turn_decisions', 'people']);
/** Business columns the showcase does not set: who the workspace is, and what the operator decides. */
const BUSINESS_SKIP = new Set(['id', 'is_active', 'practice_of', 'practice_stopped_at', 'practice_day', 'practice_lines', 'practice_alone',
  'daily_send_ceiling', 'terms_version', 'terms_accepted_at', 'owner_adult_at', 'showcase', 'assistant_stopped_at', 'assistant_stopped_by']);

async function exportRows(name, out) {
  const s = SHOWCASES[name] ?? die(`unknown showcase '${name}'`);
  if (!local(adminUrl)) die('refusing: export reads a local showcase build only');
  const c = toolClient(withDb(adminUrl, `showcase_${name}`), { replyTimeoutMs: 120_000 });
  await c.connect();
  const steps = (await c.query(`select ord, label, count_sql from workspace_erasure_steps() order by ord desc`)).rows;
  const tables = [];
  for (const st of steps) {
    if (KEEP.has(st.label) && !['people', 'businesses', 'advisor_consents'].includes(st.label)) continue;
    // count_sql is "select count(*) from <table> where …": the same rows, whole.
    const rowsSql = st.count_sql.replace(/^select count\(\*\) from (\S+) where (\w+)/, 'select to_jsonb(t) as r from $1 t where t.$2');
    const rows = (await c.query(rowsSql, [s.business])).rows.map((x) => x.r);
    if (rows.length) tables.push({ table: st.label, rows });
  }
  await c.end();
  writeFileSync(out, JSON.stringify({ showcase: name, business: s.business, owner: s.owner, builtAt: new Date().toISOString(), tables }));
  console.log(`exported ${tables.reduce((n, t) => n + t.rows.length, 0)} rows in ${tables.length} tables to ${out}`);
}

async function importRows(file, into, confirm, yes) {
  const x = JSON.parse(readFileSync(file, 'utf8'));
  const c = toolClient(adminUrl, { replyTimeoutMs: 600_000 });
  await c.connect();
  try {
    const b = (await c.query(`select name from businesses where id = $1`, [into])).rows[0] ?? die(`no workspace ${into}`);
    if (b.name !== confirm && b.name !== `${x.tables.find((t) => t.table === 'businesses')?.rows[0]?.name}`) die(`refusing: --confirm must be the workspace's current name ('${b.name}')`);
    const owner = (await c.query(`select p.id::text as id from people p join logins l on l.person_id = p.id
                                   where p.business_id = $1 and p.is_owner and l.archived_at is null order by l.created_at limit 1`, [into])).rows[0]
      ?? die('refusing: that workspace has no owner who signs in');
    const keepPeople = (await c.query(`select distinct person_id::text as id from logins where business_id = $1 and person_id is not null`, [into])).rows.map((r) => r.id);
    const map = (s) => s.split(x.business).join(into).split(x.owner).join(owner.id);
    await c.query('begin');
    // Rows go in whole and in any order, without the triggers that guard ordinary use (append-only logs, counters):
    // they come from a build whose keys already hold, mapped one to one.
    await c.query(`set local session_replication_role = replica`);
    // 1. What the workspace holds now goes, but its sign-ins, billing and the operator's records stay.
    const steps = (await c.query(`select ord, label, run_sql from workspace_erasure_steps() order by ord`)).rows;
    let gone = 0;
    for (const st of steps) {
      if (KEEP.has(st.label)) continue;
      gone += (await c.query(st.run_sql, [into])).rowCount ?? 0;
    }
    gone += (await c.query(`delete from people where business_id = $1 and not (id::text = any($2))`, [into, keepPeople])).rowCount ?? 0;
    // 2. The showcase's rows, its ids kept, the workspace and its owner mapped to this one's.
    let put = 0;
    for (const t of x.tables) {
      if (t.table === 'businesses') {
        const r = JSON.parse(map(JSON.stringify(t.rows[0])));
        const cols = Object.keys(r).filter((k) => !BUSINESS_SKIP.has(k));
        await c.query(`update businesses b set (${cols.join(', ')}) = (select ${cols.map((k) => `j.${k}`).join(', ')} from jsonb_populate_record(null::businesses, $1) j), showcase = true where b.id = $2`, [r, into]);
        continue;
      }
      if (t.table === 'people') {
        for (const raw of t.rows) {
          const r = JSON.parse(map(JSON.stringify(raw)));
          if (r.id === owner.id) {
            await c.query(`update people p set (name, title, languages, kind, photo_type, photo_bytes, photo_at) = (select j.name, j.title, j.languages, 'team', j.photo_type, j.photo_bytes, j.photo_at from jsonb_populate_record(null::people, $1) j) where p.id = $2`, [r, owner.id]);
          } else {
            await c.query(`insert into people select * from jsonb_populate_record(null::people, $1)`, [r]);
            put += 1;
          }
        }
        continue;
      }
      const [schema, table] = t.table.includes('.') ? t.table.split('.') : ['public', t.table];
      // A counted id (identity or sequence) is left to this database's own counter: the build's numbers would meet
      // other workspaces' rows here.
      const gen = (await c.query(`select string_agg(quote_ident(column_name), ',') as g from information_schema.columns
                                   where table_schema = $1 and table_name = $2 and is_generated = 'NEVER' and is_identity = 'NO'
                                     and coalesce(column_default, '') not like 'nextval(%'`, [schema, table])).rows[0].g;
      const rows = JSON.parse(map(JSON.stringify(t.rows)));
      for (let i = 0; i < rows.length; i += 500) {
        const r = await c.query(`insert into ${schema}.${table} (${gen}) 
                                  select ${gen} from jsonb_populate_recordset(null::${schema}.${table}, $1)`, [JSON.stringify(rows.slice(i, i + 500))]);
        put += r.rowCount ?? 0;
      }
    }
    console.log(`${yes ? 'replaced' : 'dry run, would replace'}: ${gone} rows out, ${put} rows in, workspace '${b.name}' → showcase`);
    await c.query(yes ? 'commit' : 'rollback');
  } catch (e) {
    await c.query('rollback').catch(() => undefined);
    die(`import failed, nothing changed: ${e.message}`, 1);
  } finally { await c.end().catch(() => undefined); }
}

/**
 * The owner's Copilot history: the questions Copilot answers from the records alone (no model asked, nothing spent),
 * asked over the last weeks, each answered from the workspace's own figures as they stood that day, and kept the
 * way Copilot keeps them: sealed with this installation's ADVISOR_KEY (rule 0145's history). The workspace's switch
 * and the owner's yes are recorded first, as the page records them.
 */
async function copilot(into, confirm, yes) {
  const { advisorKeysFrom } = await import(join(root, 'dist/advisor/seal.js'));
  const keys = advisorKeysFrom(process.env);
  if (!keys.current) die(`ADVISOR_KEY is ${keys.problem}: Copilot history is sealed with it`);
  const { createDb } = await import(join(root, 'dist/db/client.js'));
  const { advisorMemory } = await import(join(root, 'dist/advisor/memory.js'));
  const { answerFromRecords, KNOWN_QUESTIONS } = await import(join(root, 'dist/advisor/answer.js'));
  const { t } = await import(join(root, 'dist/api/web/say.js'));
  const c = toolClient(adminUrl, { replyTimeoutMs: 60_000 });
  await c.connect();
  const b = (await c.query(`select name, showcase from businesses where id = $1`, [into])).rows[0] ?? die(`no workspace ${into}`);
  if (b.name !== confirm) die(`refusing: --confirm must be the workspace's current name ('${b.name}')`);
  if (!b.showcase) die('refusing: only a showcase workspace gets made-up history (import it first)');
  const owner = (await c.query(`select id::text as id from people where business_id = $1 and is_owner order by created_at limit 1`, [into])).rows[0]?.id ?? die('no owner');
  await c.end();
  if (!yes) { console.log(`dry run: would keep Copilot history for the owner of '${b.name}'`); return; }
  const db = createDb(adminUrl);
  const memory = advisorMemory(db, keys);
  await memory.workspace(into, owner, true);
  await memory.consent(into, owner, 'granted', 'en');
  const asks = [[26, 'advisor.example.2'], [26, 'advisor.example.4'], [19, 'advisor.example.3'], [12, 'advisor.example.2'], [12, 'advisor.example.5'],
    [5, 'advisor.example.1'], [5, 'advisor.example.4'], [1, 'advisor.example.3'], [0, 'advisor.example.1'], [0, 'advisor.example.2']];
  let thread = null, last = null, kept = 0;
  for (const [daysAgo, key] of asks) {
    const now = new Date(Date.now() - daysAgo * 86_400_000 - (kept % 2) * 120_000 - 3_600_000);
    if (last !== daysAgo) thread = null;
    const question = t('en', key);
    const r = await answerFromRecords({ db, businessId: into, viewerId: owner, locale: 'en', now }, KNOWN_QUESTIONS[key]);
    const a = r.answer;
    thread = await memory.keep(into, owner, thread, {
      question, entry: r.entry, params: r.params, kind: a.kind, text: a.text, lines: 'lines' in a ? a.lines : [], based: [],
      phrased: false, door: 'door' in a && a.door ? { href: a.door.href, label: a.door.label } : null,
      subjects: r.subjects, provider: null, model: null,
    }, now);
    last = daysAgo;
    if (thread) kept += 1;
  }
  await db.destroy();
  console.log(`kept ${kept} Copilot turns for the owner of '${b.name}'`);
}

if (cmd === 'build') await build(args[1]);
else if (cmd === 'setup') await setupLocal(args[1]);
else if (cmd === 'export') await exportRows(args[1], flag('out') ?? die('--out is required'));
else if (cmd === 'import') await importRows(flag('file') ?? die('--file is required'), flag('into') ?? die('--into is required'), flag('confirm') ?? die('--confirm is required'), has('yes'));
else if (cmd === 'copilot') await copilot(flag('into') ?? die('--into is required'), flag('confirm') ?? die('--confirm is required'), has('yes'));
else die('usage: node tools/showcase.mjs build|export|import … (see the header)');
