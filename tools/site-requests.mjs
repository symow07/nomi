#!/usr/bin/env node
/**
 * Homepage V9 (0253) — the trial requests the site kept, for the operator.
 *
 * Each request is e-mailed to the operator when it arrives. Where that mail could not leave (no system mail, no
 * owner sign-in, a refusal) the request is still kept, marked untold, and the app records an error naming this tool.
 * This lists them: the untold first, then the rest, newest first. Requests go after 180 days.
 *
 *   MIGRATE_DATABASE_URL=… node tools/site-requests.mjs               # the latest 50
 *   MIGRATE_DATABASE_URL=… node tools/site-requests.mjs --untold      # only those never e-mailed
 *   MIGRATE_DATABASE_URL=… node tools/site-requests.mjs --limit 200
 *
 * On Railway (the value never passes through a shell history):
 *
 *   railway run --service Postgres -- sh -c 'MIGRATE_DATABASE_URL="$DATABASE_PUBLIC_URL" node tools/site-requests.mjs'
 *
 * Read-only. Exit 0 done · 1 failure · 2 bad usage.
 */
import { toolClient } from './lib/db.mjs';

const exit = (code) => new Promise(() => {
  let open = 2;
  const done = () => { if (--open === 0) process.exit(code); };
  process.stdout.write('', done);
  process.stderr.write('', done);
});

const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 && i + 1 < args.length ? args[i + 1] : null; };
const usage = async (msg) => {
  console.error(`${msg}\n\n  node tools/site-requests.mjs [--untold] [--limit <n>]\n`);
  await exit(2);
};

const url = process.env['MIGRATE_DATABASE_URL'];
if (!url) await usage('MIGRATE_DATABASE_URL is not set.');
const limitRaw = flag('limit');
const limit = limitRaw === null ? 50 : Number(limitRaw);
if (!Number.isInteger(limit) || limit < 1 || limit > 1000) await usage('--limit must be a whole number from 1 to 1000.');
const untoldOnly = args.includes('--untold');

const at = (d) => (d ? `${new Date(d).toISOString().slice(0, 16).replace('T', ' ')} UTC` : '—');

const client = toolClient(url, { replyTimeoutMs: 30_000 });
const connected = await client.connect().then(() => true, (e) => { console.error(`\n✗  ${e.message}\n`); return false; });
if (!connected) await exit(1);
try {
  const { rows } = await client.query(`
    select email, business, sells, channels, created_at, told_at
      from site_requests
     ${untoldOnly ? 'where told_at is null' : ''}
     order by (told_at is null) desc, created_at desc
     limit $1`, [limit]);
  if (rows.length === 0) {
    console.log(`\n  No ${untoldOnly ? 'untold ' : ''}trial requests kept.\n`);
  } else {
    console.log(`\n  ${rows.length} trial request(s), the untold first, newest first:\n`);
    for (const r of rows) {
      console.log(`  ${at(r.created_at)}  ${r.told_at ? `e-mailed ${at(r.told_at)}` : 'NOT E-MAILED'}`);
      console.log(`     ${r.business} · ${r.email}`);
      console.log(`     sells: ${r.sells ?? '—'} · customers write on: ${r.channels ?? '—'}`);
      console.log('');
    }
  }
} catch (e) {
  const why = e instanceof Error ? e.message : String(e);
  console.error(`\n✗  ${/relation "site_requests" does not exist/.test(why) ? 'site_requests does not exist here: this database is before migration 0253.' : why}\n`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
