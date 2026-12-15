#!/usr/bin/env node
/**
 * Rule 195 (0287) — who may open the operator console at /operator. The ONLY writer of `operators`: the app role
 * cannot add anyone, so nothing that faces the internet can make an operator.
 *
 *   From a Mac, through the Postgres service's public address (the nomi service's own URL is Railway-internal):
 *   railway run --service Postgres -- sh -c 'MIGRATE_DATABASE_URL="$DATABASE_PUBLIC_URL" node tools/operators.mjs'
 *     … then the same with one of:
 *       add <sign-in e-mail> --by "<you>" --yes
 *       remove <sign-in e-mail> --by "<you>" --yes
 *       log [--all]                                                   # the console's log
 *   Inside Railway (a shell on the nomi service): node tools/operators.mjs <the same>
 *
 * An operator is a person with a Nomi sign-in (any workspace's; normally the installation's own owner). Being an
 * operator is not a workspace role: it opens the console only, after a code sent to that sign-in address. Removing
 * one ends their console sessions at once (the database checks the list on every request). Dry run unless --yes.
 * Reads MIGRATE_DATABASE_URL.
 */
import { toolClient } from './lib/db.mjs';

const arg = (name) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : undefined; };
const url = process.env['MIGRATE_DATABASE_URL'];
if (!url) { console.error('✗  MIGRATE_DATABASE_URL must be set. Nothing was changed.'); process.exit(2); }
const verb = process.argv[2];
const client = toolClient(url, { replyTimeoutMs: 30_000 });
await client.connect();
try {
  if (verb === 'add' || verb === 'remove') {
    const email = String(process.argv[3] ?? '').trim().toLowerCase();
    const by = String(arg('--by') ?? '').trim();
    if (!email.includes('@') || !by) { console.error(`Usage: ${verb} <sign-in e-mail> --by "<you>" --yes. Nothing was changed.`); process.exit(2); }
    const who = (await client.query(`select l.person_id::text as id, p.name, b.name as workspace from logins l
                                        join people p on p.id = l.person_id join businesses b on b.id = l.business_id
                                       where l.email = $1 and l.archived_at is null and p.archived_at is null`, [email])).rows[0];
    if (!who) { console.error('No live sign-in with that address. Nothing was changed.'); process.exit(2); }
    if (!process.argv.includes('--yes')) { console.log(`Dry run: would ${verb} ${who.name} (${who.workspace}). Add --yes.`); process.exit(0); }
    if (verb === 'add') {
      const r = await client.query(`insert into operators (person_id, added_by) values ($1::uuid, $2)
                                      on conflict (person_id) do update set removed_at = null, removed_by = null, added_by = excluded.added_by, added_at = now()
                                       where operators.removed_at is not null
                                    returning 1`, [who.id, by.slice(0, 120)]);
      console.log(r.rowCount ? `✓ ${who.name} (${who.workspace}) is an operator. They open /operator with a code sent to their sign-in address.`
        : `${who.name} is already an operator. Nothing was changed.`);
    } else {
      const r = await client.query(`update operators set removed_at = now(), removed_by = $2 where person_id = $1::uuid and removed_at is null`, [who.id, by.slice(0, 120)]);
      await client.query(`update operator_sessions set ended_at = now() where person_id = $1::uuid and ended_at is null`, [who.id]);
      console.log(r.rowCount ? `✓ ${who.name} is no longer an operator. Their console sessions are ended.` : `${who.name} was not an operator. Nothing was changed.`);
    }
  } else if (verb === 'log') {
    const rows = (await client.query(`select a.at, p.name as who, a.action, a.target_workspace::text as target, a.outcome
                                         from operator_audit a left join people p on p.id = a.person_id
                                        where $1::boolean or a.action not like 'read.%'
                                        order by a.at desc limit 200`, [process.argv.includes('--all')])).rows;
    if (rows.length === 0) console.log('Nothing logged yet.');
    for (const r of rows) console.log(`${new Date(r.at).toISOString().slice(0, 19)}  ${r.who ?? '—'}  ${r.action}${r.target ? `  ${r.target}` : ''}${r.outcome ? `  → ${r.outcome}` : ''}`);
  } else {
    const rows = (await client.query(`select p.name, b.name as workspace, o.added_by, o.added_at, o.removed_at
                                         from operators o join people p on p.id = o.person_id join businesses b on b.id = p.business_id
                                        order by o.removed_at nulls first, o.added_at`)).rows;
    if (rows.length === 0) console.log('No operator yet. Add one: node tools/operators.mjs add <sign-in e-mail> --by "<you>" --yes');
    for (const r of rows) console.log(`${r.removed_at ? '(removed) ' : ''}${r.name} (${r.workspace}), added by ${r.added_by} ${new Date(r.added_at).toISOString().slice(0, 10)}`);
  }
} finally {
  await client.end().catch(() => undefined);
}
