import { randomBytes } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import { hashPassword } from '../dist/security/password.js';

const client = new pg.Client({
  host: '127.0.0.1', port: Number(process.env.PGPORT), user: 'postgres',
  database: 'showcase_university', ssl: false,
});
try {
  const expected = realpathSync(join(process.env.SK, 'pg'));
  if (!/^\/(private\/)?tmp\/nomi-demo\.[a-zA-Z0-9]+\/run\/pg$/.test(expected)) throw Error();
  await client.connect();
  const { rows } = await client.query('show data_directory');
  if (realpathSync(rows[0].data_directory) !== expected) throw Error();

  const email = readFileSync(join(homedir(), 'nomi-private/nomi-university-email.txt'), 'utf8').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error();
  const password = randomBytes(12).toString('base64url');
  const result = await client.query(
    `insert into logins (business_id, person_id, email, password_hash, email_verified_at)
     select b.id, p.id, $1, $2, now() from businesses b join people p on p.business_id = b.id
     where b.id = '2e5a0000-0000-4000-8000-b00000000001' and b.showcase
       and p.is_owner and p.archived_at is null`, [email, await hashPassword(password)]);
  if (result.rowCount !== 1) throw Error();
  console.log('Local email password for this run:', password);
} catch {
  console.error('Could not configure the local university login.');
  process.exitCode = 1;
} finally {
  await client.end();
}
